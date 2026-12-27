"use client";

import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from "react";
import { ClawSlash } from "@/components/portfolio/claw-slash";
import type { HeroEvent, HeroId, HeroesStage } from "@/lib/heroes-stage";

export type StageControls = { view: (name: "free" | "front" | "side" | "back") => void };

const YAW = { free: 0, front: -0.3, side: Math.PI / 2 - 0.3, back: Math.PI - 0.3 };

/** La escena de cada personaje con su entrada, humo, fuego, nube y energía. Se gira arrastrando y se acerca con la rueda. */
export function ArmorStage({ hero, replay, paused, accent, background, ref }: { hero: HeroId; replay: number; paused: boolean; accent: string; background: string; ref?: Ref<StageControls> }) {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HeroesStage | null>(null), wanted = useRef(hero), still = useRef(paused);
  const [progress, setProgress] = useState<number | null>(0), [failed, setFailed] = useState(false), [slash, setSlash] = useState<{ side: "right" | "left"; key: number } | null>(null);

  useImperativeHandle(ref, () => ({ view: name => stage.current?.view(YAW[name]) }), []);
  useEffect(() => { still.current = paused; }, [paused]);

  useEffect(() => {
    let disposed = false; const node = canvas.current!, pointers = new Map<number, { x: number; y: number }>();
    const listen = (event: HeroEvent, _: HeroId, value = 0) => {
      if (disposed) return;
      if (event === "loading") { setProgress(value); setFailed(false); }
      if (event === "enter") { setProgress(null); setSlash(null); }
      if (event === "error") { setProgress(null); setFailed(true); }
      if (event === "slash-right" || event === "slash-left") setSlash({ side: event === "slash-right" ? "right" : "left", key: performance.now() });
    };
    import("@/lib/heroes-stage").then(({ HeroesStage }) => {
      if (disposed) return;
      // Aquí se entra a ver a los personajes: se mueven siempre, y PAUSAR los detiene.
      stage.current = new HeroesStage(node, () => still.current, listen, true); fit(); stage.current.start(); void stage.current.show(wanted.current);
    }).catch(() => { if (!disposed) { setProgress(null); setFailed(true); } });

    const spread = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const down = (event: PointerEvent) => { pointers.set(event.pointerId, { x: event.clientX, y: event.clientY }); node.setPointerCapture(event.pointerId); };
    const move = (event: PointerEvent) => {
      const before = pointers.get(event.pointerId); if (!before) return; const gap = pointers.size === 2 ? spread() : 0;
      if (pointers.size === 1) stage.current?.turn((event.clientX - before.x) * 0.008, (event.clientY - before.y) * 0.006);
      before.x = event.clientX; before.y = event.clientY; if (gap) stage.current?.zoom(gap / Math.max(spread(), 1));
    };
    const up = (event: PointerEvent) => { pointers.delete(event.pointerId); };
    const wheel = (event: WheelEvent) => { event.preventDefault(); stage.current?.zoom(Math.exp(event.deltaY * 0.0011)); };
    const visible = () => { if (document.hidden) stage.current?.stop(); else stage.current?.start(); };
    const panel = document.querySelector<HTMLElement>(".armor-controls");
    const fit = () => { stage.current?.cover(panel ? node.getBoundingClientRect().bottom - panel.getBoundingClientRect().top : 0); stage.current?.resize(); };
    const size = new ResizeObserver(fit); size.observe(node); if (panel) size.observe(panel);
    node.addEventListener("pointerdown", down); node.addEventListener("pointermove", move); node.addEventListener("pointerup", up); node.addEventListener("pointercancel", up); node.addEventListener("wheel", wheel, { passive: false }); document.addEventListener("visibilitychange", visible);
    return () => { disposed = true; size.disconnect(); node.removeEventListener("pointerdown", down); node.removeEventListener("pointermove", move); node.removeEventListener("pointerup", up); node.removeEventListener("pointercancel", up); node.removeEventListener("wheel", wheel); document.removeEventListener("visibilitychange", visible); stage.current?.dispose(); stage.current = null; };
  }, []);

  useEffect(() => { wanted.current = hero; void stage.current?.show(hero); }, [hero, replay]);

  return <div className="armor-live" style={{ "--live-accent": accent, "--live-background": background } as CSSProperties}>
    <style>{`
      .armor-live { position: absolute; inset: 0; background: radial-gradient(ellipse 62% 46% at 50% 58%, color-mix(in srgb, var(--live-accent) 34%, var(--live-background)), var(--live-background) 76%); }
      .armor-live canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; cursor: grab; }
      .armor-live canvas:active { cursor: grabbing; }
      .armor-live [role="status"] { position: absolute; left: 50%; top: 42%; translate: -50% -50%; color: #fff; font-size: 14px; }
      .armor-live [role="status"] button { min-height: 44px; margin-left: 10px; padding: 8px 16px; color: #fff; background: #ffffff1f; border: 1px solid #ffffff55; border-radius: 10px; }
    `}</style>
    <canvas ref={canvas} aria-label="Personaje 3D animado. Arrastra para girarlo."/>
    {slash && <ClawSlash key={slash.key} side={slash.side}/>}
    <div role="status">{failed ? <>No se pudo cargar el personaje. <button type="button" onClick={() => void stage.current?.show(hero)}>Reintentar</button></> : progress !== null ? `Cargando ${Math.round(progress * 100)} %` : null}</div>
  </div>;
}
