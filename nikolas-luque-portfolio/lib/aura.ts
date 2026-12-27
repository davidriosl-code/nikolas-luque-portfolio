import * as THREE from "three";
import type { HeroId } from "./heroes-stage";
import { Puffs } from "./thrusters";

type Look = { from: THREE.Color; to: THREE.Color; size: number; grow: number; alpha: number; lift: number; drag: number };
type Speck = { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; scale: number; look: Look };
const look = (from: string, to: string, size: number, grow: number, alpha: number, lift: number, drag: number): Look => ({ from: new THREE.Color(from), to: new THREE.Color(to), size, grow, alpha, lift, drag });

const LOOKS = {
  gold: look("#ffe9a8", "#ff9a3d", 0.07, 0, 1, 0.15, 0.9), staff: look("#fff2c4", "#ffae42", 0.22, -0.7, 0.55, 0, 3),
  spark: look("#fff6d8", "#ff9a2e", 0.055, -0.5, 1, -5.5, 0.6), claw: look("#fff0bd", "#ffb23d", 0.16, -0.6, 0.7, 0, 4),
  violet: look("#d9c2ff", "#6a35ff", 0.075, 0, 0.95, 0.7, 1), energy: look("#a27bff", "#4a1fd6", 0.42, 1.1, 0.34, 0.5, 1.6),
  ember: look("#ffd98a", "#ff3b16", 0.06, 0, 1, 0.9, 0.7), fire: look("#ffb648", "#e02408", 0.4, 0.5, 0.42, 1.7, 1.3),
  rune: look("#e2ccff", "#8a55ff", 0.07, 0, 1, 0.55, 1), mist: look("#5c4a8f", "#2b2352", 0.9, 1.2, 0.3, 0.05, 1.1), ash: look("#5d3a3a", "#2a1a20", 0.7, 1.2, 0.22, 0.3, 1.1),
};

class Pool {
  readonly puffs: Puffs; private list: Speck[]; private next = 0;
  constructor(private count: number, map: THREE.Texture, blending: THREE.Blending) {
    this.puffs = new Puffs(count, map, blending); this.puffs.mesh.renderOrder = blending === THREE.NormalBlending ? 2 : 3;
    this.list = Array.from({ length: count }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 1, max: 1, scale: 1, look: LOOKS.gold }));
  }
  add(style: Look, p: THREE.Vector3, vx: number, vy: number, vz: number, max: number, scale = 1) { const s = this.list[this.next]; this.next = (this.next + 1) % this.count; s.p.copy(p); s.v.set(vx, vy, vz); s.life = 0; s.max = max * (0.7 + Math.random() * 0.6); s.scale = scale * (0.7 + Math.random() * 0.6); s.look = style; }
  clear() { this.list.forEach(s => { s.life = s.max; }); }
  update(delta: number) {
    const { offset, look, tint } = this.puffs, color = new THREE.Color();
    this.list.forEach((s, i) => {
      if (s.life < s.max) { s.life = Math.min(s.life + delta, s.max); s.v.multiplyScalar(Math.exp(-delta * s.look.drag)); s.v.y += s.look.lift * delta; s.p.addScaledVector(s.v, delta); if (s.p.y < 0.03 && s.v.y < 0) { s.p.y = 0.03; s.v.y *= -0.35; } }
      const t = s.life / s.max; s.p.toArray(offset, i * 3); look[i * 2] = s.look.size * s.scale * Math.max(0.05, 1 + s.look.grow * t); look[i * 2 + 1] = t >= 1 ? 0 : s.look.alpha * Math.min(t * 12, 1) * (1 - t);
      color.copy(s.look.from).lerp(s.look.to, t).toArray(tint, i * 3);
    });
    this.puffs.update();
  }
}

/** Efectos propios de cada personaje: energía, fuego, chispas y niebla que salen de su cuerpo. */
export class Aura {
  readonly group = new THREE.Group();
  private glow: Pool; private body: Pool; private mist: Pool; private due: Record<string, number> = {}; private last = new Map<string, THREE.Vector3>(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private q = new THREE.Quaternion(); private pulse = 0;
  private beam: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>; private beamAge = 9;

  constructor(puff: THREE.Texture, halo: THREE.Texture) {
    this.glow = new Pool(260, halo, THREE.AdditiveBlending); this.body = new Pool(110, puff, THREE.AdditiveBlending); this.mist = new Pool(60, puff, THREE.NormalBlending);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 5, 28, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { power: { value: 0 }, time: { value: 0 } },
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec2 vUv;uniform float power,time;void main(){float r=.62+.38*sin(vUv.x*44.+time*3.)*sin(vUv.x*19.-time*2.);gl_FragColor=vec4(vec3(.62,.42,1.)*1.7,pow(1.-vUv.y,1.6)*r*power*.42);}" }));
    this.beam.position.y = 2.5; this.beam.visible = false; this.beam.renderOrder = 1; this.group.add(this.mist.puffs.mesh, this.beam, this.body.puffs.mesh, this.glow.puffs.mesh);
  }

  clear() { this.glow.clear(); this.body.clear(); this.mist.clear(); this.last.clear(); this.beamAge = 9; this.pulse = 0; }

  /** Cuántas partículas tocan en este cuadro para un ritmo por segundo. */
  private many(key: string, rate: number, delta: number) { const total = (this.due[key] ?? 0) + rate * delta, whole = Math.floor(total); this.due[key] = total - whole; return Math.min(whole, 24); }

  /** Estallido de energía en el golpe de la entrada. */
  burst(id: HeroId, x: number) {
    const spread = (pool: Pool, style: Look, count: number, speed: number, up: number, life: number, y = 0.3) => { for (let i = 0; i < count; i++) { const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8); pool.add(style, this.a.set(x + Math.cos(a) * 0.2, y + Math.random() * 0.4, Math.sin(a) * 0.2), Math.cos(a) * s, Math.random() * up, Math.sin(a) * s, life); } };
    if (id === "panther") { this.pulse = 1; spread(this.glow, LOOKS.violet, 90, 3.6, 2.2, 1.2); spread(this.body, LOOKS.energy, 34, 2.6, 1.1, 0.9); }
    if (id === "ember") { spread(this.glow, LOOKS.ember, 90, 2.6, 3.4, 1.5); spread(this.body, LOOKS.fire, 44, 1.9, 1.4, 0.9, 0.05); spread(this.mist, LOOKS.ash, 16, 1.6, 0.6, 1.8, 0.1); }
    if (id === "paladin") { this.beamAge = 0; spread(this.glow, LOOKS.rune, 80, 1.8, 3, 1.7); spread(this.mist, LOOKS.mist, 18, 1.8, 0.3, 2, 0.05); }
  }

  /** Devuelve la carga de energía del traje, de 0 a 1. */
  update(delta: number, clock: number, id: HeroId, frame: number, active: boolean, x: number, bone: (name: string) => THREE.Object3D | undefined) {
    const at = (name: string, target = this.a) => { const node = bone(name); if (!node) return false; node.getWorldPosition(target); return true; };
    const sweep = (key: string, name: string, step: number, emit: (p: THREE.Vector3) => void, reach?: number) => {
      const node = bone(name); if (!node) return; node.getWorldPosition(this.a); if (reach) { node.getWorldQuaternion(this.q); this.a.add(this.b.set(0, reach, 0).applyQuaternion(this.q)); }
      const before = this.last.get(key); if (before) { const count = Math.min(Math.floor(before.distanceTo(this.a) / step), 14); for (let i = 1; i <= count; i++) emit(this.b.copy(before).lerp(this.a, i / count)); if (count) before.copy(this.a); } else this.last.set(key, this.a.clone());
    };
    const near = (r: number) => (Math.random() - 0.5) * r;
    if (active) {
      if (id === "wukong") {
        for (let i = this.many("viento", frame < 120 ? 24 : 6, delta); i > 0; i--) if (at("Pelvis")) this.glow.add(LOOKS.gold, this.a.add(this.b.set(near(2.8), near(2.6) - 0.1, near(1.8))), -0.5 + near(0.5), 0.2 + near(0.3), near(0.4), 1.6);
        for (const reach of [1.42, -1.25]) sweep(`baston${reach}`, "Baston", 0.07, p => { this.glow.add(LOOKS.staff, p, 0, 0, 0, 0.5); if (Math.random() < 0.3) this.glow.add(LOOKS.gold, p, near(0.9), near(0.9), near(0.9), 0.8); }, reach);
      }
      if (id === "killmonger") {
        for (const [side, from, to] of [["R", 55, 66], ["L", 81, 92]] as const) if (frame > from && frame < to) sweep(`garra${side}`, `Fingers_${side}`, 0.05, p => { this.glow.add(LOOKS.claw, p, 0, 0, 0, 0.45); for (let i = 0; i < 2; i++) this.glow.add(LOOKS.spark, p, near(3.4), Math.random() * 2.6, 0.8 + near(3), 0.7); }); else this.last.delete(`garra${side}`);
        for (let i = this.many("oro", 9, delta); i > 0; i--) if (at("Chest")) this.glow.add(LOOKS.gold, this.a.add(this.b.set(near(0.9), near(1.6) - 0.3, near(0.7))), near(0.2), 0.25, near(0.2), 1.4, 0.7);
      }
      if (id === "panther") {
        for (const name of ["Hand_L", "Hand_R", "Foot_L", "Foot_R", "Chest"]) for (let i = this.many(name, 7 + this.pulse * 26, delta); i > 0; i--) if (at(name)) { this.glow.add(LOOKS.violet, this.a.add(this.b.set(near(0.24), near(0.24), near(0.24))), near(0.4), 0.3, near(0.4), 1.1); if (this.pulse > 0.15) this.body.add(LOOKS.energy, this.a, near(0.5), 0.4, near(0.5), 0.6, 0.6); }
        if (frame < 18) sweep("salto", "Pelvis", 0.12, p => this.body.add(LOOKS.energy, p, 0, 0, 0, 0.6, 0.8));
      }
      if (id === "ember") {
        for (const name of ["Ala2_L", "Ala2_R", "Hand_L", "Hand_R"]) for (let i = this.many(name, 13, delta); i > 0; i--) if (at(name)) { this.glow.add(LOOKS.ember, this.a.add(this.b.set(near(0.5), near(0.5), near(0.3))), near(0.6), 0.2, near(0.6), 1.6); if (Math.random() < 0.45) this.body.add(LOOKS.fire, this.a, near(0.2), 0.3, near(0.2), 0.7, 0.55); }
        if (frame > 48) for (let i = this.many("suelo", 16, delta); i > 0; i--) { const a = Math.random() * 6.3, r = 0.35 + Math.random() * 0.5; if (at("Pelvis")) this.body.add(LOOKS.fire, this.a.set(this.a.x + Math.cos(a) * r, 0.06, this.a.z + Math.sin(a) * r), 0, 0.25, 0, 0.8, 0.7); }
      }
      if (id === "paladin") {
        for (let i = this.many("niebla", 9, delta); i > 0; i--) { const a = Math.random() * 6.3, r = 0.3 + Math.random() * 0.9; this.mist.add(LOOKS.mist, this.a.set(x + Math.cos(a) * r, 0.12, Math.sin(a) * r), Math.cos(a) * 0.25, 0.04, Math.sin(a) * 0.25, 2.6); }
        for (let i = this.many("runas", 20, delta); i > 0; i--) if (at("Hand_L")) this.glow.add(LOOKS.rune, this.a.add(this.b.set(near(0.5), near(1.1), near(0.5))), near(0.2), 0.35, near(0.2), 1.5);
      }
    }
    this.pulse *= Math.exp(-delta * 0.9); this.beamAge += delta;
    const beam = this.beamAge < 3 ? Math.min(this.beamAge * 5, 1) * Math.max(0, 1 - this.beamAge / 2.8) : 0; this.beam.visible = beam > 0.01; this.beam.position.x = x; this.beam.material.uniforms.power.value = beam; this.beam.material.uniforms.time.value = clock;
    this.glow.update(delta); this.body.update(delta); this.mist.update(delta); return this.pulse;
  }

  dispose() { this.group.traverse(object => { const mesh = object as THREE.Mesh; mesh.geometry?.dispose(); [mesh.material ?? []].flat().forEach(material => material.dispose()); }); }
}
