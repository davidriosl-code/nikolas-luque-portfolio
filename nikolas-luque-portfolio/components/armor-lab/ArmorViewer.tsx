"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Bounds,
  OrbitControls,
  useGLTF,
} from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneRigged } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { HeroId } from "@/lib/heroes-stage";
import { ArmorStage, type StageControls } from "./ArmorStage";

type ModelConfig = {
  id: string;
  name: string;
  /** Personaje de la escena con su entrada y sus efectos. */
  hero: HeroId;
  /** Archivo por piezas, solo en las armaduras que se desarman. */
  armor?: string;
  subtitle: string;
  accent: string;
  background: string;
  light: string;
  /** El Iron Man clásico viene acostado en su archivo original. */
  pitch?: number;
  /** Autoría del modelo base (licencia CC BY 4.0: el crédito es obligatorio). */
  credit: { author: string; source: string };
};

const MODELS: ModelConfig[] = [
  {
    id: "iron-man",
    hero: "classic",
    name: "IRON MAN",
    armor: "iron-man.glb",
    pitch: -90,
    subtitle: "STARK INDUSTRIES / ARMOR LAB",
    accent: "#55dcff",
    background: "#030c19",
    light: "#69cfff",
    credit: { author: "pradnyan", source: "https://sketchfab.com/3d-models/iron-man-e4550520156746dfad2c2347118f2bf8" },
  },
  {
    id: "mark-85",
    hero: "mark85",
    name: "IRON MAN MARK 85",
    armor: "mark85-disassembly-animated.glb",
    subtitle: "NANOTECH ARMOR / MARK LXXXV",
    accent: "#ff624d",
    background: "#170a0e",
    light: "#ff9b68",
    credit: { author: "LLIypuk", source: "https://sketchfab.com/3d-models/iron-man-mark-85-8da781aa74024366844b36444c650d69" },
  },
  {
    id: "wukong",
    hero: "wukong",
    name: "WUKONG",
    subtitle: "CELESTIAL TEMPLE / LEGEND",
    accent: "#ffc46a",
    background: "#19100a",
    light: "#ffd58c",
    credit: { author: "Beerus", source: "https://sketchfab.com/3d-models/wukong-1f2bfe1c59a04731b3ce6995621f169e" },
  },
  {
    id: "killmonger",
    hero: "killmonger",
    name: "KILLMONGER",
    subtitle: "GOLDEN ARMOR / TACTICAL DISPLAY",
    accent: "#f1c765",
    background: "#110f0b",
    light: "#ffd77d",
    credit: { author: "Lil_CJ", source: "https://sketchfab.com/3d-models/killmonger-852260b6b2ca4939b3ef75cca7866aeb" },
  },
  {
    id: "ember",
    hero: "ember",
    name: "EMBER",
    subtitle: "FALLEN ANGEL / INFERNAL REALM",
    accent: "#ff784e",
    background: "#1a090b",
    light: "#ff6e4e",
    credit: { author: "Pigcraft", source: "https://sketchfab.com/3d-models/ember-winged-fallen-angel-warrior-a47e02e8f82640deb483c97cca81bb67" },
  },
  {
    id: "paladin",
    hero: "paladin",
    name: "FALLEN PALADIN",
    subtitle: "CORRUPTED CITADEL / DARK FANTASY",
    accent: "#bc9aff",
    background: "#100c1b",
    light: "#a58aff",
    credit: { author: "Pigcraft", source: "https://sketchfab.com/3d-models/fallen-paladin-in-corrupted-black-plate-armor-df3056caff7e4f079bd4eec0fa9bcd54" },
  },
  {
    id: "panther",
    hero: "panther",
    name: "BLACK PANTHER",
    subtitle: "WAKANDAN TECHNOLOGY / VIBRANIUM",
    accent: "#a789ff",
    background: "#0e0b1c",
    light: "#a58cff",
    credit: { author: "Lil_CJ", source: "https://sketchfab.com/3d-models/black-panther-e73e355bdafa4fbeae0e42fca8c34bcc" },
  },
];

type View = "free" | "front" | "side" | "back";

type ExplodingPart = {
  object: THREE.Object3D;
  original: THREE.Vector3;
  offset: THREE.Vector3;
};

function Mark85Animation({
  scene,
  animations,
  exploded,
  replay,
}: {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  exploded: boolean;
  replay: number;
}) {
  const mixer = useMemo(
    () => new THREE.AnimationMixer(scene),
    [scene]
  );

  const actions = useMemo(() => {
    return animations.map((clip) => {
      const action = mixer.clipAction(clip);
      action.play();
      action.paused = true;
      return action;
    });
  }, [animations, mixer]);

  const progress = useRef(0);

  // Al abrir el modelo o pedir la entrada, la armadura parte abierta y se arma.
  useEffect(() => {
    if (replay) progress.current = 1;
  }, [replay]);

  useEffect(() => {
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer]);

  useFrame((_, delta) => {
    const target = exploded ? 1 : 0;
    const smoothing = 1 - Math.exp(-Math.min(delta, 0.05) * 1.9);

    progress.current = THREE.MathUtils.lerp(
      progress.current,
      target,
      smoothing
    );

    for (const action of actions) {
      const duration = action.getClip().duration;

      action.time = duration * 0.5 * progress.current;
      action.paused = false;
    }

    mixer.update(0);

    for (const action of actions) {
      action.paused = true;
    }
  });

  return null;
}
function Character({
  model,
  exploded,
  replay,
}: {
  model: ModelConfig;
  exploded: boolean;
  replay: number;
}) {
  const { scene, animations } = useGLTF(`/models/armor-lab/${model.armor}`);
  const instance = useMemo(() => {
    // Copia que respeta el esqueleto. Sus huesos se actualizan antes de medirlo:
    // si no, Bounds encuadra una caja vacía y la cámara termina bajo los pies.
    const copy = cloneRigged(scene) as THREE.Group;
    copy.updateMatrixWorld(true);
    copy.traverse((object) => {
      if (object instanceof THREE.SkinnedMesh) {
        object.skeleton.update();
        object.computeBoundingBox();
        object.computeBoundingSphere();
      }
    });
    return copy;
  }, [scene]);
  const ground = useMemo(() => {
    const box = new THREE.Box3()
      .setFromObject(instance)
      .applyMatrix4(
        new THREE.Matrix4().makeRotationX(
          THREE.MathUtils.degToRad(model.pitch ?? 0)
        )
      );
    const center = box.getCenter(new THREE.Vector3());
    const scale = 2.2 / Math.max(box.max.y - box.min.y, 0.001);

    return {
      scale,
      position: [
        -center.x * scale,
        -box.min.y * scale,
        -center.z * scale,
      ] as [number, number, number],
    };
  }, [instance, model.pitch]);
  const progress = useRef(0);

  const isIronMan =
    model.id === "iron-man";

  const parts = useMemo<ExplodingPart[]>(() => {
    if (!isIronMan) return [];

    instance.updateMatrixWorld(true);

    const modelBox = new THREE.Box3().setFromObject(instance);
    const center = modelBox.getCenter(new THREE.Vector3());
    const size = modelBox.getSize(new THREE.Vector3());
    const distance = Math.max(size.length() * 0.22, 0.1);

    const candidates: THREE.Mesh[] = [];

    instance.traverse((object) => {
      if (
        object instanceof THREE.Mesh &&
        !(object instanceof THREE.SkinnedMesh)
      ) {
        candidates.push(object);
      }
    });

    return candidates.map((object, index) => {
      const partBox = new THREE.Box3().setFromObject(object);
      const partCenter = partBox.getCenter(new THREE.Vector3());

      const direction = partCenter.sub(center);

      if (direction.lengthSq() < 0.000001) {
        const angle =
          (index / Math.max(candidates.length, 1)) * Math.PI * 2;

        direction.set(
          Math.cos(angle),
          Math.sin(angle * 1.5) * 0.4,
          Math.sin(angle)
        );
      }

      direction.normalize();

      const worldOffset = direction.multiplyScalar(distance);

      if (object.parent) {
        object.parent.updateWorldMatrix(true, false);

        const parentRotation = new THREE.Quaternion();
        const parentScale = new THREE.Vector3();

        object.parent.matrixWorld.decompose(
          new THREE.Vector3(),
          parentRotation,
          parentScale
        );

        worldOffset.applyQuaternion(parentRotation.invert());

        worldOffset.set(
          worldOffset.x / (parentScale.x || 1),
          worldOffset.y / (parentScale.y || 1),
          worldOffset.z / (parentScale.z || 1)
        );
      }

      return {
        object,
        original: object.position.clone(),
        offset: worldOffset,
      };
    });
  }, [instance, isIronMan]);
  useEffect(() => {
    instance.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }, [instance]);

  useEffect(() => {
    if (isIronMan && replay) progress.current = 1;
  }, [isIronMan, replay]);

  useFrame((_, delta) => {
    if (!isIronMan) return;

    const target = exploded ? 1 : 0;
    const smoothing = 1 - Math.exp(-Math.min(delta, 0.05) * 1.9);

    progress.current = THREE.MathUtils.lerp(
      progress.current,
      target,
      smoothing
    );

    for (const part of parts) {
      part.object.position
        .copy(part.original)
        .addScaledVector(part.offset, progress.current);
    }
  });

  return (
    <Bounds fit clip margin={1.9}>
      {/* Cada archivo trae otra escala y otro origen: aquí mide 2,2 y sus pies tocan la cuadrícula. */}
      <group scale={ground.scale} position={ground.position}>
        <group rotation={[THREE.MathUtils.degToRad(model.pitch ?? 0), 0, 0]}>
          <primitive object={instance} />
        </group>
      </group>
      {model.id === "mark-85" && (
        <Mark85Animation
          scene={instance}
          animations={animations}
          exploded={exploded}
          replay={replay}
        />
      )}
    </Bounds>
  );
}
function CameraPreset({
  view,
  modelId,
}: {
  view: View;
  modelId: string;
}) {
  const { camera, controls } = useThree();

  useEffect(() => {
    if (view === "free") return;

    const target = new THREE.Vector3();

    const orbit = controls as unknown as
      | {
          target: THREE.Vector3;
          update: () => void;
        }
      | null;

    if (orbit) target.copy(orbit.target);

    const distance = Math.max(
      camera.position.distanceTo(target),
      3
    );

    const direction =
      view === "front"
        ? new THREE.Vector3(0, 0, 1)
        : view === "side"
          ? new THREE.Vector3(1, 0, 0)
          : new THREE.Vector3(0, 0, -1);

    camera.position.copy(
      target.clone().addScaledVector(direction, distance)
    );
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    orbit?.update();
  }, [camera, controls, view, modelId]);

  return null;
}



/** Sube el encuadre: el panel de controles tapa la parte baja de la pantalla. */
function ClearOfPanel() {
  const { camera, size } = useThree();

  useEffect(() => {
    const view = camera as THREE.PerspectiveCamera;
    const panel = document.querySelector<HTMLElement>(".armor-controls");
    const covered = panel ? size.height - panel.offsetTop : 0;
    view.setViewOffset(size.width, size.height, 0, covered / 2, size.width, size.height);
    return () => view.clearViewOffset();
  }, [camera, size]);

  return null;
}

function Scene({
  model,
  view,
  exploded,
  replay,
}: {
  model: ModelConfig;
  view: View;
  exploded: boolean;
  replay: number;
}) {
  return (
    <Canvas
      shadows
      camera={{ position: [0, 1.5, 6], fov: 42 }}
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: false }}
      style={{ background: model.background }}
    >
      <color attach="background" args={[model.background]} />
      <ambientLight intensity={1.7} />
      <hemisphereLight
        args={[model.light, "#101018", 2.2]}
      />
      <directionalLight
        position={[5, 8, 6]}
        intensity={3.5}
        color={model.light}
        castShadow
      />
      <pointLight
        position={[-5, 3, -4]}
        intensity={40}
        color={model.accent}
      />
      <pointLight
        position={[4, -2, 4]}
        intensity={18}
        color="#ffffff"
      />

      <gridHelper
        args={[18, 30, model.accent, "#303040"]}
        position={[0, 0, 0]}
      />

      <Suspense fallback={null}>
        <Character key={model.id} model={model} exploded={exploded} replay={replay} />
      </Suspense>

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.07}
        minDistance={0.2}
        maxDistance={200}
        enablePan={false}
      />

      <CameraPreset view={view} modelId={model.id} />
      <ClearOfPanel />
    </Canvas>
  );
}

export default function ArmorViewer({ initialModel }: { initialModel?: string } = {}) {
  const [selected, setSelected] = useState(0);

  // Permite abrir un personaje directo: /iron-man?model=wukong
  useEffect(() => {
    const wanted = initialModel ?? new URLSearchParams(window.location.search).get("model");
    const index = MODELS.findIndex((item) => item.id === wanted);
    if (index > 0) setSelected(index);
  }, [initialModel]);

  const [view, setView] = useState<View>("free");
  const [exploded, setExploded] = useState(false);
  // La escena con vuelo, humo y efectos es la vista principal; desarmar abre el modelo por piezas.
  const [taken, setTaken] = useState(false);
  const [replay, setReplay] = useState(1);
  const [paused, setPaused] = useState(false);
  const stage = useRef<StageControls>(null);

  const model = MODELS[selected];

  const selectModel = (index: number) => {
    setSelected(index);
    setExploded(false);
    setTaken(false);
    setPaused(false);
    setView("free");
  };

  const selectView = (next: View) => {
    setView(next);
    stage.current?.view(next);
  };

  const play = () => {
    setExploded(false);
    setTaken(false);
    setPaused(false);
    setReplay((value) => value + 1);
  };

  return (
    <main
      className="armor-app"
      style={
        {
          "--armor-accent": model.accent,
          "--armor-background": model.background,
        } as React.CSSProperties
      }
    >
      <style>{`
        .armor-app {
          min-height: 100dvh;
          color: #f2f7ff;
          background: var(--armor-background);
          font-family: Arial, Helvetica, sans-serif;
          position: relative;
          overflow: hidden;
        }
        .armor-app * { box-sizing: border-box; }
        .armor-app button { cursor: pointer; }
        .armor-header {
          position: absolute;
          z-index: 10;
          top: 0;
          left: 0;
          right: 0;
          padding: 26px clamp(20px, 4vw, 64px);
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          pointer-events: none;
        }
        .armor-header a, .armor-header button {
          pointer-events: auto;
        }
        .armor-brand {
          font-size: 13px;
          font-weight: 800;
          letter-spacing: 0.3em;
          color: var(--armor-accent);
        }
        .armor-back {
          text-decoration: none;
          color: #dbe7fa;
          border: 1px solid #ffffff33;
          border-radius: 999px;
          padding: 11px 18px;
          font-size: 12px;
          background: #07101a99;
        }
        .armor-stage {
          height: 100dvh;
          min-height: 650px;
          width: 100%;
          position: relative;
        }
        .armor-stage::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          background:
            radial-gradient(ellipse at 50% 40%, transparent 30%, #0008 100%),
            linear-gradient(90deg, #0008, transparent 35%, transparent 65%, #0008);
        }
        .armor-title {
          position: absolute;
          z-index: 5;
          top: 15%;
          left: clamp(20px, 4vw, 64px);
          pointer-events: none;
          max-width: 480px;
        }
        .armor-eyebrow {
          color: var(--armor-accent);
          letter-spacing: .3em;
          font-size: 11px;
          font-weight: 700;
        }
        .armor-title h1 {
          margin: 15px 0;
          font-size: clamp(34px, 5vw, 78px);
          line-height: .95;
          letter-spacing: -.06em;
          font-weight: 900;
          text-shadow: 0 5px 25px #000b;
        }
        .armor-subtitle {
          font-size: 12px;
          letter-spacing: .16em;
          color: #c1c9d6;
        }
        .armor-controls {
          position: absolute;
          z-index: 10;
          left: 50%;
          bottom: 24px;
          transform: translateX(-50%);
          width: min(1080px, calc(100% - 32px));
          padding: 18px;
          border: 1px solid #ffffff30;
          border-radius: 20px;
          background: #060a13df;
          backdrop-filter: blur(20px);
          box-shadow: 0 16px 60px #0009;
        }
        .armor-control-label {
          color: #9aa9bb;
          font-size: 10px;
          letter-spacing: .22em;
          margin-bottom: 10px;
        }
        .armor-models {
          display: flex;
          gap: 8px;
          overflow-x: auto;
          padding-bottom: 12px;
        }
        .armor-models button,
        .armor-views button {
          background: #ffffff0c;
          color: #e3eaf5;
          border: 1px solid #ffffff22;
          border-radius: 9px;
          padding: 11px 13px;
          font-size: 11px;
          white-space: nowrap;
          letter-spacing: .06em;
        }
        .armor-models button.active,
        .armor-views button.active {
          color: #fff;
          border-color: var(--armor-accent);
          background: color-mix(in srgb, var(--armor-accent) 22%, transparent);
        }
        .armor-bottom {
          display: flex;
          align-items: end;
          justify-content: space-between;
          gap: 20px;
          border-top: 1px solid #ffffff20;
          padding-top: 13px;
        }
        .armor-views {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }
        .armor-hint {
          color: #8995a6;
          font-size: 11px;
          text-align: right;
        }
        .armor-credit { color: var(--armor-accent); }
        .armor-loading {
          background: #030712eb;
          border: 1px solid #ffffff33;
          padding: 18px 24px;
          border-radius: 12px;
          color: #b8eaff;
          font-size: 12px;
          letter-spacing: .2em;
          white-space: nowrap;
        }
        @media (max-width: 700px) {
          .armor-header { padding: 18px; }
          .armor-brand { font-size: 10px; }
          .armor-title { top: 9%; }
          .armor-title h1 { font-size: 26px; }
          .armor-controls { bottom: 10px; padding: 12px; }
          .armor-bottom { align-items: start; flex-direction: column; }
          .armor-hint { text-align: left; }
          .armor-stage { min-height: 600px; }
        }
      `}</style>

      <header className="armor-header">
        <div className="armor-brand">
          J.A.R.V.I.S. / ARMOR LAB
        </div>
        <a className="armor-back" href="/">
          ← BACK TO PORTFOLIO
        </a>
      </header>

      <section className="armor-stage">
        {taken && model.armor ? (
          <Scene key={model.id} model={model} view={view} exploded={exploded} replay={0} />
        ) : (
          <ArmorStage
            ref={stage}
            hero={model.hero}
            replay={replay}
            paused={paused}
            accent={model.accent}
            background={model.background}
          />
        )}

        <div className="armor-title">
          <div className="armor-eyebrow">
            3D INTERACTIVE EXPERIENCE
          </div>
          <h1>{model.name}</h1>
          <div className="armor-subtitle">
            {model.subtitle}
          </div>
        </div>

        <div className="armor-controls">
          <div className="armor-control-label">
            CHANGE MODEL / {selected + 1} OF {MODELS.length}
          </div>

          <div className="armor-models">
            {MODELS.map((item, index) => (
              <button
                key={item.id}
                className={selected === index ? "active" : ""}
                onClick={() => selectModel(index)}
                aria-pressed={selected === index}
              >
                {item.name}
              </button>
            ))}
          </div>

          <div className="armor-bottom">
            <div>
              <div className="armor-control-label">
                CHANGE VIEW
              </div>
              <div className="armor-views">
                {(
                  ["free", "front", "side", "back"] as View[]
                ).map((item) => (
                  <button
                    key={item}
                    className={view === item ? "active" : ""}
                    onClick={() => selectView(item)}
                    aria-pressed={view === item}
                  >
                    {item.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="armor-control-label">ANIMATION</div>
              <div className="armor-views">
                <button
                  className="active"
                  onClick={play}
                >
                  ▶ VER ANIMACIÓN
                </button>
                {!taken && (
                  <button onClick={() => setPaused((value) => !value)} aria-pressed={paused}>
                    {paused ? "CONTINUAR" : "PAUSAR"}
                  </button>
                )}
              </div>
            </div>

            {model.armor && (
              <div className="armor-assembly">
                <div className="armor-control-label">
                  ARMOR SYSTEM
                </div>
                <div className="armor-views">
                  <button
                    className={taken && !exploded ? "active" : ""}
                    onClick={() => { setTaken(true); setExploded(false); }}
                    aria-pressed={taken && !exploded}
                  >
                    ASSEMBLE
                  </button>
                  <button
                    className={exploded ? "active" : ""}
                    onClick={() => { setTaken(true); setExploded(true); }}
                    aria-pressed={exploded}
                  >
                    DISASSEMBLE
                  </button>
                </div>
              </div>
            )}
            <div className="armor-hint">
              DRAG TO ROTATE · SCROLL TO ZOOM
              <br />
              SELECT A MODEL TO CHANGE ENVIRONMENT
              <br />
              BASE MODEL:{" "}
              <a className="armor-credit" href={model.credit.source} target="_blank" rel="noopener noreferrer">
                {model.credit.author} / SKETCHFAB
              </a>{" "}
              (<a className="armor-credit" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, MODIFIED)
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

