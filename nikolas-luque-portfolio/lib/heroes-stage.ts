import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Aura } from "./aura";
import { Puffs, Thrusters, haloTexture, puffTexture, thrusterPower } from "./thrusters";

export type HeroId = "wukong" | "mark85" | "classic" | "killmonger" | "panther" | "ember" | "paladin";
export type HeroEvent = "loading" | "enter" | "slash-right" | "slash-left" | "impact" | "ready" | "error";
type Listener = (event: HeroEvent, id: HeroId, value?: number) => void;

/** Momentos de cada entrada, en segundos (los clips se animaron a 24 cuadros). */
const CUES: Record<HeroId, { at: number; event: HeroEvent; color: string; power: number }[]> = {
  wukong: [],
  mark85: [{ at: 140 / 24, event: "impact", color: "#ffb27a", power: 1 }],
  classic: [
    { at: 60 / 24, event: "ready", color: "#8fdcff", power: 0.4 },
    { at: 138 / 24, event: "impact", color: "#9be4ff", power: 0.5 },
  ],
  killmonger: [
    { at: 37 / 24, event: "slash-right", color: "#ffd88a", power: 0.5 },
    { at: 53 / 24, event: "slash-left", color: "#ffd88a", power: 0.5 },
  ],
  panther: [
    { at: 18 / 24, event: "impact", color: "#a789ff", power: 0.8 },
    { at: 68 / 24, event: "ready", color: "#c6b2ff", power: 0.35 },
  ],
  ember: [{ at: 50 / 24, event: "impact", color: "#ff784e", power: 0.7 }],
  paladin: [{ at: 76 / 24, event: "ready", color: "#d5c2ff", power: 0.5 }],
};
const ACCENT: Record<HeroId, [string, string]> = {
  wukong: ["#ffd58c", "#c48bff"], mark85: ["#ff9b68", "#69cfff"], classic: ["#ffb08a", "#7fdcff"], killmonger: ["#ffd77d", "#b98bff"],
  panther: ["#a58cff", "#6fe0ff"], ember: ["#ff6e4e", "#ffb27a"], paladin: ["#c0abff", "#8fb4ff"],
};

const VIOLET = new THREE.Color("#7a45ff");
type Loaded = { root: THREE.Group; mixer: THREE.AnimationMixer; enter?: THREE.AnimationAction; idle: THREE.AnimationAction; extra?: THREE.AnimationAction; materials: THREE.MeshStandardMaterial[]; bones: Map<string, THREE.Object3D> };

const ease = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);

export class HeroesStage {
  private renderer: THREE.WebGLRenderer; private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
  private place = new THREE.Group(); private flight = new THREE.Group(); private key = new THREE.DirectionalLight("#fff", 3); private rim = new THREE.PointLight("#fff", 60); private fill = new THREE.PointLight("#fff", 26);
  private cloud: Puffs; private cloudBase: { p: THREE.Vector3; s: number; a: number; seed: number }[] = []; private dust: Puffs; private dustState: { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; s: number }[] = [];
  private thrusters: Thrusters; private aura: Aura; private grid?: THREE.GridHelper; private orbit = { yaw: 0, pitch: 0, zoom: 1, y: 0 }; private act = 0; private covered = 0; private palm: THREE.Sprite; private lit = false; private ring: THREE.Mesh; private floor: THREE.Mesh; private ringAge = 9; private ringPower = 0;
  private cache = new Map<HeroId, Promise<Loaded>>(); private current?: { id: HeroId; hero: Loaded; time: number; cue: number; settled: boolean };
  private frame = 0; private last = 0; private shake = 0; private flip = 9; private wanted: HeroId = "wukong"; private running = false; private narrow = false; private tight = false; private pointer = new THREE.Vector2(); private disposed = false;
  private loader = new GLTFLoader(); private vector = new THREE.Vector3(); private quaternion = new THREE.Quaternion();

  constructor(private canvas: HTMLCanvasElement, private still: () => boolean, private listen: Listener, private lab = false, private base = "/models/personajes/") {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.15;
    const pmrem = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.55; pmrem.dispose();
    this.key.position.set(-3, 5, 6); this.rim.position.set(3.4, 3.4, -3.2); this.fill.position.set(-3.6, 1.2, 2.4);
    this.place.add(this.key, this.key.target, this.rim, this.fill, this.flight); this.key.target.position.set(0, 1, 0); this.scene.add(this.place);
    const puff = puffTexture(), halo = haloTexture();

    // Nube: cuerpo ancho, crestas y una estela que se queda atrás.
    this.cloud = new Puffs(130, puff);
    const warm = new THREE.Color("#fff3d6"), gold = new THREE.Color("#ffc97a"), shade = new THREE.Color("#7f5fb8"), color = new THREE.Color();
    for (let i = 0; i < 130; i++) {
      const tail = i > 84, a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random());
      const p = tail ? new THREE.Vector3(-0.9 - Math.random() * 2.9, -0.2 + (Math.random() - 0.5) * 0.22, (Math.random() - 0.5) * 0.8) : new THREE.Vector3(Math.cos(a) * r * 1.25, -0.2 + (1 - r) * 0.12 + (Math.random() - 0.5) * 0.34, Math.sin(a) * r * 0.85);
      this.cloudBase.push({ p, s: tail ? 0.35 + Math.random() * 0.5 : 0.45 + Math.random() * 0.55, a: tail ? 0.5 : 0.82, seed: Math.random() });
    }
    this.cloudBase.sort((a, b) => a.p.y - b.p.y);
    this.cloudBase.forEach(({ p }, i) => { const h = THREE.MathUtils.smoothstep(p.y, -0.36, 0.06); color.copy(shade).lerp(gold, Math.min(h * 1.6, 1)).lerp(warm, Math.max(h * 1.7 - 0.7, 0)); color.toArray(this.cloud.tint, i * 3); });
    this.flight.add(this.cloud.mesh);

    this.dust = new Puffs(70, puff, THREE.AdditiveBlending); this.place.add(this.dust.mesh);
    for (let i = 0; i < 70; i++) this.dustState.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 1, max: 1, s: 0 });

    this.thrusters = new Thrusters(puff, halo); this.aura = new Aura(puff, halo); this.scene.add(this.thrusters.group, this.aura.group);
    if (lab) { this.grid = new THREE.GridHelper(18, 30, "#ffffff", "#ffffff"); this.grid.position.y = 0.004; const lines = this.grid.material as THREE.LineBasicMaterial; lines.transparent = true; lines.opacity = 0.13; lines.depthWrite = false; this.scene.add(this.grid); }
    this.palm = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: "#8fd8ff", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); this.palm.visible = false; this.scene.add(this.palm);
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { age: { value: 9 }, power: { value: 1 }, color: { value: new THREE.Color() } },
      vertexShader: "varying vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec2 vUv;uniform float age,power;uniform vec3 color;void main(){float d=length(vUv);float r=1.-pow(1.-clamp(age/1.1,0.,1.),3.);float w=smoothstep(.12,0.,abs(d-r*.95))*(1.-age/1.1);float an=atan(vUv.y,vUv.x);float c=step(.93,fract(sin(floor(an*9.)*17.3)*43.7+.4))*smoothstep(.5,.0,d)*exp(-age*1.1);float g=exp(-d*7.)*exp(-age*2.2);float a=(w+c+g)*power;if(age>4.||a<.003)discard;gl_FragColor=vec4(color*1.6,a);}" }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.012; this.ring.scale.setScalar(3.4); this.place.add(this.ring);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: halo, color: "#05020a", transparent: true, opacity: 0.62, depthWrite: false })); this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = 0.005; this.place.add(this.floor);
    this.resize();
  }

  resize() {
    const box = { width: this.canvas.clientWidth, height: this.canvas.clientHeight }; if (!box.width || !box.height) return;
    this.narrow = box.width < 780; this.tight = box.width < 1380; this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.narrow ? 1.5 : 1.75)); this.renderer.setSize(box.width, box.height, false);
    this.camera.aspect = box.width / box.height; this.place.position.x = this.narrow || this.lab ? 0 : Math.min(1.75, 0.95 * this.camera.aspect); this.camera.updateProjectionMatrix(); if (!this.running) this.draw(0);
  }

  look(x: number, y: number) { this.pointer.set(x, y); }

  /** Giro y acercamiento libres del Armor Lab. */
  turn(x: number, y: number) { this.orbit.yaw -= x; this.orbit.pitch = THREE.MathUtils.clamp(this.orbit.pitch + y, -0.12, 1.25); }
  zoom(by: number) { this.orbit.zoom = THREE.MathUtils.clamp(this.orbit.zoom * by, 0.4, 1.9); }
  /** Alto en píxeles que tapa el panel de controles: la escena se encuadra en lo que queda libre. */
  cover(pixels: number) { this.covered = pixels; }
  view(yaw: number) { this.orbit.yaw = yaw; this.orbit.pitch = 0; this.orbit.zoom = 1; }

  load(id: HeroId) {
    let hero = this.cache.get(id);
    if (!hero) {
      hero = new Promise<Loaded>((resolve, reject) => this.loader.load(`${this.base}${id}.glb`, ({ scene, animations }) => {
        const root = new THREE.Group(), materials: THREE.MeshStandardMaterial[] = []; root.add(scene); root.rotation.y = -Math.PI / 2 - (id === "wukong" ? 0.42 : 0.3); const bones = new Map<string, THREE.Object3D>();
        scene.traverse(object => { object.frustumCulled = false; if ((object as THREE.Bone).isBone) bones.set(object.name, object);
          const mesh = object as THREE.Mesh; if (mesh.isMesh) for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[]) { materials.push(m); if (id === "panther" || id === "killmonger") { m.envMapIntensity = 2.4; m.emissive?.set(id === "panther" ? "#241a48" : "#4a3208"); m.emissiveIntensity = 0.5; if (m.metalness < 0.4 && m.roughness > 0.5) m.roughness = 0.46; } if (m.transparent) { m.alphaTest = 0.35; m.transparent = false; m.depthWrite = true; } } });
        const mixer = new THREE.AnimationMixer(scene), clip = (name: string) => animations.find(item => item.name.startsWith(name));
        const idle = mixer.clipAction(clip("Idle") ?? clip("Vuelo") ?? animations[0]), enterClip = clip("Entrada"); const enter = enterClip && mixer.clipAction(enterClip);
        const extraClip = clip("Giro"), extra = extraClip && mixer.clipAction(extraClip); if (extra) { extra.setLoop(THREE.LoopOnce, 1); extra.clampWhenFinished = true; }
        if (enter) { enter.setLoop(THREE.LoopOnce, 1); enter.clampWhenFinished = true; }
        root.visible = false; this.flight.add(root); this.renderer.compileAsync(root, this.camera, this.scene).catch(() => null).then(() => resolve({ root, mixer, enter, idle, extra, materials, bones }));
      }, event => { if (this.wanted === id && event.total) this.listen("loading", id, event.loaded / event.total); }, reject));
      hero.catch(() => this.cache.delete(id)); this.cache.set(id, hero);
    }
    return hero;
  }

  async show(id: HeroId) {
    this.wanted = id; this.listen("loading", id, 0);
    let hero: Loaded; try { hero = await this.load(id); } catch { if (!this.disposed && this.wanted === id) this.listen("error", id); return; }
    if (this.disposed || this.wanted !== id) return;
    if (this.current) this.current.hero.root.visible = false;
    hero.mixer.stopAllAction(); hero.root.visible = true; const still = this.still();
    if (hero.enter && !still) hero.enter.reset().play(); else hero.idle.reset().play();
    this.current = { id, hero, time: still ? 99 : 0, cue: 0, settled: still || !hero.enter }; if (still) this.current.cue = 9;
    hero.mixer.update(0); this.ringAge = 9; this.flip = 9; this.shake = 0; this.dustState.forEach(d => { d.life = d.max; }); this.thrusters.clear(); this.aura.clear(); this.lit = false; this.act = 0;
    const [a, b] = ACCENT[id]; this.key.intensity = id === "killmonger" || id === "panther" ? 6.5 : 3; this.key.color.set("#fff4e6").lerp(new THREE.Color(a), 0.25); this.rim.color.set(b); this.fill.color.set(a); if (this.grid) (this.grid.material as THREE.LineBasicMaterial).color.set(a);
    this.listen("enter", id); if (still) this.draw(0);
  }

  /** La voltereta de la nube: 筋斗雲 significa justamente eso. */
  somersault() { if (this.current?.id === "wukong" && this.flip > 1.3 && !this.still()) { this.flip = 0; }  else if (this.current && this.current.id !== "wukong") void this.show(this.current.id); }

  private burst(color: string, power: number) {
    const tint = new THREE.Color(color); (this.ring.material as THREE.ShaderMaterial).uniforms.color.value.copy(tint); this.ringAge = 0; this.ringPower = power; this.shake = power;
    this.dustState.forEach((d, i) => { const a = Math.random() * Math.PI * 2, s = 0.7 + Math.random() * 2.1; d.p.set(Math.cos(a) * 0.3, 0.06 + Math.random() * 0.1, Math.sin(a) * 0.3); d.v.set(Math.cos(a) * s, 0.25 + Math.random() * 1.1 * power, Math.sin(a) * s); d.life = 0; d.max = 0.7 + Math.random() * 1.1; d.s = i % 3 ? 0.03 + Math.random() * 0.03 : 0.3 + Math.random() * 0.4; tint.toArray(this.dust.tint, i * 3); });
  }

  private draw(delta: number) {
    const now = this.current, still = this.still(), clock = performance.now() / 1000;
    if (now) {
      now.time += delta; now.hero.mixer.update(delta); const wukong = now.id === "wukong";
      const cue = CUES[now.id][now.cue]; if (cue && now.time >= cue.at) { now.cue++; if (!cue.event.startsWith("slash")) { this.burst(cue.color, cue.power); if (now.id !== "panther" || cue.event === "impact") this.aura.burst(now.id, this.place.position.x); if (now.id === "mark85") this.thrusters.blast(this.place.position.x, 0, 60, 1.25); } this.listen(cue.event, now.id); }
      if (!now.settled && now.hero.enter && now.time >= now.hero.enter.getClip().duration) { now.settled = true; now.hero.idle.reset().play(); now.hero.idle.crossFadeFrom(now.hero.enter, 0.45, false); }
      this.cloud.mesh.visible = wukong; this.floor.visible = !wukong;
      if (wukong) {
        // Llega desde lejos, frena con un giro y se queda flotando.
        const t = still ? 1 : ease(now.time / 3.1), far = 1 - t, free = still ? 0 : THREE.MathUtils.smoothstep(now.time, 2.6, 4.6), c = now.time * 0.85, bob = still ? 0 : Math.sin(clock * 1.7) * 0.07; this.flip += delta;
        // Ya en escena no se queda quieto: surfea en ocho, gira el bastón y de vez en cuando da su voltereta.
        if (!still && now.time > 3.6 && this.flip > 1.3) { const turnNow = Math.floor((now.time - 3.6) / 5.2); if (turnNow >= this.act) { this.act = turnNow + 1; const extra = now.hero.extra; if (extra && turnNow % 2 === 0) { extra.reset().play(); extra.crossFadeFrom(now.hero.idle, 0.22, false); } else if (turnNow % 2) this.flip = 0; } }
        const extra = now.hero.extra; if (extra && extra.isRunning() && extra.time > extra.getClip().duration - 0.32 && !now.hero.idle.isRunning()) { now.hero.idle.reset().play(); now.hero.idle.crossFadeFrom(extra, 0.3, false); }
        const wander = this.narrow ? 0.4 : 1, wx = Math.sin(c) * 0.42 * wander * free, wz = Math.sin(c * 2) * 0.55 * free, bank = Math.cos(c) * -0.2 * free;
        const f = Math.min(this.flip / 1.25, 1), turn = f < 1 ? (f * f * (3 - 2 * f)) * Math.PI * 2 : 0;
        this.flight.position.set(far * -4.4 + Math.sin(t * Math.PI) * 1.2 + wx, 0.16 + bob + Math.sin(c * 2 + 1) * 0.09 * free + far * 2.6 + Math.sin(turn / 2) * 0.55, far * -17 + wz); this.flight.rotation.set(Math.sin(c * 2) * 0.07 * free, Math.sin(t * Math.PI) * 0.5 + Math.cos(c) * 0.28 * free, Math.sin(t * Math.PI) * -0.38 + bank);
        now.hero.root.position.y = 0.02; now.hero.root.children[0].rotation.z = 0;
        if (turn) { this.vector.set(0, 1.15, 0); now.hero.root.children[0].rotation.z = turn; now.hero.root.children[0].position.copy(this.vector).sub(this.vector.applyAxisAngle(new THREE.Vector3(0, 0, 1), turn)); } else now.hero.root.children[0].position.set(0, 0, 0);
        this.cloud.mesh.rotation.y = now.hero.root.rotation.y;
        this.cloudBase.forEach(({ p, s, a, seed }, i) => {
          const tail = p.x < -0.9, flow = tail && !still ? ((clock * (0.28 + far) + seed) % 1) : 0.4, wave = Math.sin(clock * 0.9 + seed * 20);
          this.cloud.offset[i * 3] = tail ? -0.8 - flow * 3.1 : p.x + wave * 0.03; this.cloud.offset[i * 3 + 1] = p.y + wave * 0.022 + (tail ? flow * 0.12 : 0); this.cloud.offset[i * 3 + 2] = p.z * (tail ? 1 - flow * 0.5 : 1);
          this.cloud.look[i * 2] = s * (tail ? 1.15 - flow * 0.55 : 1 + wave * 0.04); this.cloud.look[i * 2 + 1] = a * (tail ? Math.min(flow * 6, 1) * (1 - flow) : 1);
        }); this.cloud.update();
      } else { this.flight.position.set(0, 0, 0); this.flight.rotation.set(0, 0, 0); }
      const body = now.hero.bones.get("Pelvis"); if (body && !wukong) { this.place.updateWorldMatrix(true, true); body.getWorldPosition(this.vector); this.floor.position.x = this.vector.x - this.place.position.x; this.floor.position.z = this.vector.z; (this.floor.material as THREE.MeshBasicMaterial).opacity = 0.62 * Math.max(0, 1 - Math.max(0, this.vector.y - 1.1) / 1.6); }

      // Propulsores: encienden en el suelo, lo sostienen en el aire y se cortan antes de caer.
      const power = still ? 0 : thrusterPower(now.id, now.time), f = now.time * 24; this.scene.updateMatrixWorld();
      if (power > 0 && !this.lit) this.thrusters.blast(this.place.position.x, 0, 34, 0.8); this.lit = power > 0;
      this.thrusters.update(delta, clock, power, name => now.hero.bones.get(name), now.id === "classic" && f > 122 && f < 154 ? "Hand_R" : ""); this.shake = Math.max(this.shake, power * 0.16);
      const charge = this.aura.update(delta, clock, now.id, now.settled ? 999 : f, !still, this.place.position.x, name => now.hero.bones.get(name));
      if (now.id === "panther") now.hero.materials.forEach(m => { m.emissive?.set("#241a48").lerp(VIOLET, charge); m.emissiveIntensity = 0.5 + charge * 0.7; });
      // El clásico carga el repulsor de la palma derecha, dispara en el aire y se apaga.
      const palm = now.id === "classic" && !still && f > 124 && f < 156 ? now.hero.bones.get("Hand_R") : undefined; this.palm.visible = !!palm;
      if (palm) { const force = f < 138 ? Math.pow((f - 124) / 14, 2) * 0.55 : Math.exp((138 - f) / 5) * 2.4; palm.getWorldPosition(this.palm.position); this.camera.getWorldPosition(this.vector).sub(this.palm.position).normalize(); this.palm.position.addScaledVector(this.vector, 0.16); this.palm.scale.setScalar(Math.max(0.001, force * (1 + Math.sin(clock * 60) * 0.06))); }
    }
    this.ringAge += delta; const ring = (this.ring.material as THREE.ShaderMaterial).uniforms; ring.age.value = this.ringAge; ring.power.value = this.ringPower; this.ring.visible = this.ringAge < 4;
    this.dustState.forEach((d, i) => { d.life = Math.min(d.life + delta, d.max); d.v.multiplyScalar(Math.exp(-delta * 1.8)); d.v.y -= delta * (d.s < 0.1 ? 1.2 : 0); d.p.addScaledVector(d.v, delta); d.p.toArray(this.dust.offset, i * 3); const k = 1 - d.life / d.max; this.dust.look[i * 2] = d.s * (d.s < 0.1 ? 1 : 1.8 - k); this.dust.look[i * 2 + 1] = k * (d.s < 0.1 ? 1 : 0.16); }); this.dust.update();
    this.shake *= Math.exp(-delta * 5.5); const s = this.shake * 0.07, sx = Math.sin(clock * 71) * s, sy = Math.cos(clock * 83) * s;
    // En el celular el lienzo ocupa solo la parte alta y el texto queda libre debajo.
    const wide = now?.id === "wukong" || now?.id === "ember" || now?.id === "paladin", reach = this.narrow ? (wide ? 8.7 : 7.4) / Math.min(1, this.camera.aspect * 1.05) : (now?.id === "wukong" ? 8.9 : 7.7) + (this.tight ? 0.9 : 0), target = (now?.id === "wukong" ? 1.3 : this.narrow ? 1.2 : 1.05) - (this.tight && !this.narrow ? 0.28 : 0);
    if (this.lab) {
      // El panel tapa la parte baja: la escena se centra en el espacio libre y sigue al personaje cuando sube.
      const body = now && now.id !== "wukong" ? now.hero.bones.get("Pelvis") : undefined; if (body) body.getWorldPosition(this.vector); const rise = body ? THREE.MathUtils.clamp(this.vector.y - 1.15, 0, 1.1) * 0.55 : 0, { yaw, pitch, zoom } = this.orbit; this.orbit.y += (rise - this.orbit.y) * (1 - Math.exp(-delta * 3));
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight, open = Math.max(h - this.covered - 40, 220), far = Math.max((wide ? 7.3 : 6.7) * h / open, (wide ? 8.4 : 6.6) / this.camera.aspect) * zoom, up = 0.1 + pitch, y = (now?.id === "wukong" ? 1.45 : 1.1) + this.orbit.y;
      this.camera.position.set(Math.sin(yaw) * Math.cos(up) * far + sx, y + Math.sin(up) * far + sy, Math.cos(yaw) * Math.cos(up) * far); this.camera.lookAt(sx, y + sy, 0); if (w && h) this.camera.setViewOffset(w, h, 0, (this.covered - 20) / 2, w, h);
    } else { this.camera.position.set(this.pointer.x * 0.35 + sx, 1.55 + this.pointer.y * -0.16 + sy, reach); this.camera.lookAt(sx, target + sy, 0); }
    this.renderer.render(this.scene, this.camera);
  }

  start() { if (this.running || this.disposed) return; this.running = true; this.last = performance.now(); const loop = (now: number) => { if (!this.running) return; const delta = Math.min((now - this.last) / 1000, 0.05); this.last = now; this.draw(this.still() ? 0 : delta); this.frame = requestAnimationFrame(loop); }; this.frame = requestAnimationFrame(loop); }
  stop() { this.running = false; cancelAnimationFrame(this.frame); }
  dispose() {
    this.disposed = true; this.stop();
    // Se libera cuando termina de prepararse lo que estaba en camino: antes, Three.js falla.
    void Promise.allSettled([...this.cache.values()]).then(() => { this.thrusters.dispose(); this.aura.dispose(); this.scene.traverse(object => { const mesh = object as THREE.Mesh; mesh.geometry?.dispose(); for (const m of [mesh.material ?? []].flat() as THREE.Material[]) { for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose(); m.dispose(); } }); this.scene.environment?.dispose(); this.renderer.dispose();
    });
  }
}
