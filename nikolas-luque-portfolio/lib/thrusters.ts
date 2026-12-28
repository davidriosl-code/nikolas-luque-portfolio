import * as THREE from "three";

/** Copo suave con ruido: la base de la nube, el polvo y el humo. */
export function puffTexture() {
  const size = 128, canvas = document.createElement("canvas"); canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!; const image = context.createImageData(size, size);
  const grid = Array.from({ length: 4 }, (_, o) => { const n = 4 << o; return { n, v: Float32Array.from({ length: n * n }, () => Math.random()) }; });
  const noise = (x: number, y: number) => grid.reduce((sum, { n, v }, o) => {
    const fx = x * n, fy = y * n, ix = Math.floor(fx), iy = Math.floor(fy), s = (t: number) => t * t * (3 - 2 * t), u = s(fx - ix), w = s(fy - iy);
    const at = (a: number, b: number) => v[((b + n) % n) * n + ((a + n) % n)];
    return sum + THREE.MathUtils.lerp(THREE.MathUtils.lerp(at(ix, iy), at(ix + 1, iy), u), THREE.MathUtils.lerp(at(ix, iy + 1), at(ix + 1, iy + 1), u), w) / (2 << o);
  }, 0);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x / size - 0.5, y / size - 0.5) * 2, n = noise(x / size, y / size);
    const a = THREE.MathUtils.smoothstep(1 - d + (n - 0.5) * 0.75, 0.05, 0.62), i = (y * size + x) * 4;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = 200 + n * 55; image.data[i + 3] = a * 255;
  }
  context.putImageData(image, 0, 0);
  return new THREE.CanvasTexture(canvas);
}

/** Halo liso para sombras y brillos. */
export function haloTexture() {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 128; const context = canvas.getContext("2d")!, g = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#fff"); g.addColorStop(0.35, "#ffffff8c"); g.addColorStop(0.7, "#ffffff24"); g.addColorStop(1, "#fff0"); context.fillStyle = g; context.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(canvas);
}

const puffVertex = `
attribute vec3 offset; attribute vec3 tint; attribute vec2 look; varying vec2 vUv; varying vec3 vTint; varying float vAlpha;
void main(){ vUv=uv; vTint=tint; vAlpha=look.y; float c=cos(offset.x*3.),s=sin(offset.x*3.);
 vec4 p=modelViewMatrix*vec4(offset,1.); float k=length(modelMatrix[0].xyz); p.xy+=mat2(c,-s,s,c)*position.xy*look.x*k; gl_Position=projectionMatrix*p; }`;
const puffFragment = `
uniform sampler2D map; varying vec2 vUv; varying vec3 vTint; varying float vAlpha;
void main(){ vec4 t=texture2D(map,vUv); gl_FragColor=vec4(vTint*t.rgb,t.a*vAlpha); if(gl_FragColor.a<.004)discard;
 #include <colorspace_fragment>
}`;

export class Puffs {
  mesh: THREE.InstancedMesh; offset: Float32Array; tint: Float32Array; look: Float32Array;
  constructor(public count: number, map: THREE.Texture, blending: THREE.Blending = THREE.NormalBlending) {
    const geometry = new THREE.PlaneGeometry(1, 1);
    this.offset = new Float32Array(count * 3); this.tint = new Float32Array(count * 3).fill(1); this.look = new Float32Array(count * 2);
    geometry.setAttribute("offset", new THREE.InstancedBufferAttribute(this.offset, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("tint", new THREE.InstancedBufferAttribute(this.tint, 3));
    geometry.setAttribute("look", new THREE.InstancedBufferAttribute(this.look, 2).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({ uniforms: { map: { value: map } }, vertexShader: puffVertex, fragmentShader: puffFragment, transparent: true, depthWrite: false, blending }), count);
    this.mesh.frustumCulled = false;
  }
  update() { const a = this.mesh.geometry.attributes; a.offset.needsUpdate = true; a.look.needsUpdate = true; a.tint.needsUpdate = true; }
}

/** Potencia de los propulsores en cada cuadro de la entrada (24 por segundo), de 0 a 1. */
const POWER: Record<string, [number, number][]> = {
  mark85: [[14, 0], [22, 0.55], [28, 0.8], [42, 0.9], [62, 0.8], [68, 1.25], [108, 1.25], [126, 0.85], [131, 0]],
  classic: [[80, 0], [88, 0.55], [94, 0.85], [110, 1], [122, 0.8], [160, 0.8], [178, 0.55], [186, 0]],
};
export function thrusterPower(id: string, seconds: number) {
  const keys = POWER[id], frame = seconds * 24;
  if (!keys || frame <= keys[0][0]) return 0;
  for (let i = 1; i < keys.length; i++) if (frame < keys[i][0]) { const [a, from] = keys[i - 1], [b, to] = keys[i]; return THREE.MathUtils.lerp(from, to, (frame - a) / (b - a)); }
  return 0;
}

const SMOKE = 420;
const NOZZLES = [
  { bone: "Foot_L", from: "Shin_L", size: 1.45, length: 1, rate: 62 }, { bone: "Foot_R", from: "Shin_R", size: 1.45, length: 1, rate: 62 },
  { bone: "Hand_L", from: "", size: 0.85, length: 0.5, rate: 20 }, { bone: "Hand_R", from: "", size: 0.85, length: 0.5, rate: 20 },
];
type Smoke = { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number; heat: number; dense: number };

/** Fuego y humo de botas y palmas. El humo baja con el chorro, choca con el suelo y se abre hacia los lados. */
export class Thrusters {
  readonly group = new THREE.Group();
  private flames: THREE.Mesh[] = []; private glows: THREE.Sprite[] = []; private light = new THREE.PointLight("#9fdcff", 0, 9);
  private smoke: Puffs; private state: Smoke[] = []; private next = 0; private due = [0, 0, 0, 0]; private before = NOZZLES.map(() => new THREE.Vector3(0, -9, 0)); private flat = new THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>();
  private flameMaterial: THREE.ShaderMaterial;
  private at = new THREE.Vector3(); private axis = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0); private hot = new THREE.Color("#ffd2a1"); private cold = new THREE.Color("#d9d6e2"); private tint = new THREE.Color();

  constructor(puff: THREE.Texture, halo: THREE.Texture) {
    this.flameMaterial = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, power: { value: 0 } },
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec2 vUv;uniform float time,power;void main(){float y=1.-vUv.y;float f=.8+.2*sin(time*70.+y*24.)*sin(time*43.+vUv.x*12.);float a=pow(1.-y,1.45)*f*min(power,1.);vec3 c=mix(vec3(1.,.5,.2),vec3(.45,.78,1.),smoothstep(.95,.45,y));c=mix(c,vec3(1.),smoothstep(.42,0.,y));gl_FragColor=vec4(c*2.1,a);}" });
    const geometry = new THREE.CylinderGeometry(0.052, 0.012, 1, 20, 8, true); geometry.translate(0, -0.5, 0);
    for (let i = 0; i < 4; i++) {
      const flame = new THREE.Mesh(geometry, this.flameMaterial), glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: "#a6e0ff", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      flame.frustumCulled = false; flame.visible = glow.visible = false; flame.renderOrder = 3; glow.renderOrder = 4; this.flames.push(flame); this.glows.push(glow); this.group.add(flame, glow);
    }
    this.flat.geometry = new THREE.PlaneGeometry(1, 1); this.flat.material = new THREE.MeshBasicMaterial({ map: halo, color: "#ffbf87", blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }); this.flat.rotation.x = -Math.PI / 2; this.flat.visible = false;
    this.smoke = new Puffs(SMOKE, puff); this.smoke.mesh.renderOrder = 2; this.group.add(this.light, this.flat, this.smoke.mesh);
    for (let i = 0; i < SMOKE; i++) this.state.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 1, max: 1, size: 0, heat: 0, dense: 0 });
  }

  /** Borra el humo al cambiar de personaje. */
  clear() { this.state.forEach(s => { s.life = s.max; }); this.due.fill(0); this.before.forEach(p => p.setY(-9)); }

  /** Corona de humo a ras del suelo: encendido y aterrizaje. */
  blast(x: number, z: number, count = 46, force = 1) {
    for (let i = 0; i < count; i++) { const a = Math.random() * Math.PI * 2, speed = (1.2 + Math.random() * 2.2) * force; this.spawn(x + Math.cos(a) * 0.18, 0.08 + Math.random() * 0.1, z + Math.sin(a) * 0.18, Math.cos(a) * speed, 0.1 + Math.random() * 0.35, Math.sin(a) * speed, 0.4, 0.5); }
  }

  private spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, heat: number, dense: number) {
    const s = this.state[this.next]; this.next = (this.next + 1) % SMOKE; s.p.set(x, y, z); s.v.set(vx, vy, vz); s.life = 0; s.max = 1.3 + Math.random() * 1.5; s.size = 0.5 + Math.random() * 0.6; s.heat = heat; s.dense = dense;
  }

  update(delta: number, clock: number, power: number, bone: (name: string) => THREE.Object3D | undefined, busy = "") {
    this.flameMaterial.uniforms.time.value = clock; this.flameMaterial.uniforms.power.value = power; let low = 9, lx = 0, lz = 0;
    NOZZLES.forEach((nozzle, i) => {
      const flame = this.flames[i], glow = this.glows[i], node = power > 0.01 && nozzle.bone !== busy ? bone(nozzle.bone) : undefined, before = this.before[i]; flame.visible = glow.visible = !!node; if (!node) { before.y = -9; return; }
      node.getWorldPosition(this.at); const source = nozzle.from && bone(nozzle.from);
      if (source) { source.getWorldPosition(this.axis).sub(this.at).normalize().lerp(this.up, 0.45).normalize(); this.at.addScaledVector(this.axis, -0.07); } else this.axis.set(i === 2 ? -0.16 : 0.16, 1, 0).normalize();
      const beat = 1 + Math.sin(clock * 57 + i * 2) * 0.1 + Math.sin(clock * 91 + i) * 0.05, height = Math.max(this.at.y, 0.03);
      // Cerca del suelo la llama se corta ahí: lo que sigue es humo.
      const length = Math.min(nozzle.length * (0.35 + power * 0.75) * beat, height / Math.max(this.axis.y, 0.3) + 0.02);
      flame.position.copy(this.at); flame.quaternion.setFromUnitVectors(this.up, this.axis); flame.scale.set(nozzle.size * beat, length, nozzle.size * beat);
      glow.position.copy(this.at); glow.scale.setScalar((i < 2 ? 0.62 : 0.4) * Math.min(power, 1.1) * beat);
      if (this.at.y < low) low = this.at.y; if (i < 2) { lx += this.at.x / 2; lz += this.at.z / 2; }
      // Cuando vuela rápido deja una estela continua, no copos sueltos.
      const path = before.y < -5 ? 0 : before.distanceTo(this.at); if (before.y < -5) before.copy(this.at);
      this.due[i] += delta * nozzle.rate * Math.min(power, 1.1) + Math.min(path / (i < 2 ? 0.13 : 0.24), 9) * (path > 0.09 ? 1 : 0);
      while (this.due[i] >= 1) {
        this.due[i]--; const back = Math.random() * (path > 0.09 ? 1 : 0), bx = (before.x - this.at.x) * back, by = (before.y - this.at.y) * back, bz = (before.z - this.at.z) * back, speed = 2.6 + Math.random() * 1.6, along = Math.random() * length * 0.9, wide = 0.3;
        this.spawn(this.at.x + bx - this.axis.x * along, Math.max(this.at.y + by - this.axis.y * along, 0.04), this.at.z + bz - this.axis.z * along, -this.axis.x * speed + (Math.random() - 0.5) * wide, -this.axis.y * speed, -this.axis.z * speed + (Math.random() - 0.5) * wide, 1, i < 2 ? 0.46 : 0.26);
      }
      before.copy(this.at);
    });
    const on = power > 0.01; this.light.intensity = on ? power * 16 * (1 + Math.sin(clock * 63) * 0.15) : 0; this.light.position.set(lx, Math.max(low, 0.1), lz + 0.3);
    this.flat.visible = on && low < 1.6; if (this.flat.visible) { const near = 1 - low / 1.6; this.flat.position.set(lx, 0.015, lz); this.flat.scale.setScalar(1.3 + near * 0.9); this.flat.material.opacity = near * 0.65 * Math.min(power, 1); }
    const { offset, look, tint } = this.smoke, drag = Math.exp(-delta * 1.5), rise = delta * 0.28;
    this.state.forEach((s, i) => {
      if (s.life < s.max) {
        s.life = Math.min(s.life + delta, s.max); s.p.addScaledVector(s.v, delta);
        if (s.p.y < 0.07 && s.v.y < 0) { const a = Math.random() * Math.PI * 2, push = -s.v.y * (0.35 + Math.random() * 0.5); s.p.y = 0.07; s.v.set(s.v.x * 0.4 + Math.cos(a) * push, 0.12 + Math.random() * 0.4, s.v.z * 0.4 + Math.sin(a) * push); }
        s.v.multiplyScalar(drag); s.v.y += rise;
      }
      const t = s.life / s.max, grow = 1 - Math.pow(1 - t, 2.2);
      s.p.toArray(offset, i * 3); look[i * 2] = s.size * (0.16 + grow * 1.05); look[i * 2 + 1] = t >= 1 ? 0 : s.dense * Math.min(t * 9, 1) * Math.pow(1 - t, 1.25);
      this.tint.copy(this.cold).lerp(this.hot, s.heat * Math.max(0, 1 - t * 4.5)).toArray(tint, i * 3);
    });
    this.smoke.update();
  }

  dispose() { this.group.traverse(object => { const mesh = object as THREE.Mesh; mesh.geometry?.dispose(); [mesh.material ?? []].flat().forEach(material => material.dispose()); }); }
}
