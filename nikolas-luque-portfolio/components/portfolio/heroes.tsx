"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowDown, MessageCircle, Orbit, Play, RotateCcw } from "lucide-react";
import type { HeroEvent, HeroId, HeroesStage } from "@/lib/heroes-stage";
import "./heroes.css";

type Hero = { id: HeroId; name: string; title: [string, string]; text: string; sky: [string, string, string]; model: string; author: string; source: string };
const sketchfab = "https://sketchfab.com/3d-models/";
const heroes: Hero[] = [
  { id: "wukong", name: "Sun Wukong", title: ["Tu idea puede", "llegar más lejos."], text: "Dame el destino. Yo pongo la nube, el código y la forma de llegar.", sky: ["#2a1845", "#8a4f9e", "#f0b678"], model: "wukong", author: "Beerus", source: `${sketchfab}wukong-1f2bfe1c59a04731b3ce6995621f169e` },
  { id: "mark85", name: "Iron Man", title: ["Las ideas,", "aterrizadas."], text: "De una conversación a un sistema que funciona, con los pies en tu negocio.", sky: ["#101a33", "#4a2036", "#d9703f"], model: "mark-85", author: "LLIypuk", source: `${sketchfab}iron-man-mark-85-8da781aa74024366844b36444c650d69` },
  { id: "classic", name: "Iron Man clásico", title: ["Pieza por pieza,", "a tu medida."], text: "Cada parte de tu sistema se diseña por separado y encaja con las demás.", sky: ["#0d1830", "#5a2234", "#e0a24a"], model: "iron-man", author: "pradnyan", source: `${sketchfab}iron-man-e4550520156746dfad2c2347118f2bf8` },
  { id: "killmonger", name: "Killmonger", title: ["Rompo con", "lo genérico."], text: "Si tu web se parece a todas, nadie la recuerda. Hagamos una que deje marca.", sky: ["#120d16", "#3c2550", "#a57a37"], model: "killmonger", author: "Lil_CJ", source: `${sketchfab}killmonger-852260b6b2ca4939b3ef75cca7866aeb` },
  { id: "panther", name: "Black Panther", title: ["Precisión en", "cada movimiento."], text: "Pantallas claras y rápidas de entender. Cada detalle está ahí por algo.", sky: ["#0c0a1c", "#33236e", "#7b5bd6"], model: "panther", author: "Lil_CJ", source: `${sketchfab}black-panther-e73e355bdafa4fbeae0e42fca8c34bcc` },
  { id: "ember", name: "Ember", title: ["Dale alas", "a tu marca."], text: "Movimiento, 3D y carácter para que quien entre quiera quedarse.", sky: ["#1b0a12", "#6a1f2b", "#f0713f"], model: "ember", author: "Pigcraft", source: `${sketchfab}ember-winged-fallen-angel-warrior-a47e02e8f82640deb483c97cca81bb67` },
  { id: "paladin", name: "Fallen Paladin", title: ["Construyo para", "que resista."], text: "Accesos, permisos y datos ordenados desde el primer día.", sky: ["#0f1022", "#34355f", "#8f86c9"], model: "paladin", author: "Pigcraft", source: `${sketchfab}fallen-paladin-in-corrupted-black-plate-armor-df3056caff7e4f079bd4eec0fa9bcd54` },
];
const whatsapp = "https://wa.me/51974988237?text=Hola%20Nikolas%2C%20vi%20tu%20portafolio%20y%20quiero%20contarte%20mi%20idea.";

/** Cuatro garras que abren la pantalla: cada una es una tira que se afina en las puntas. */
const claws = [0, 1, 2, 3].map(i => {
  const x = 210 + i * 175, top = 40 + Math.abs(i - 1.4) * 55, bottom = 960 - Math.abs(i - 1.7) * 70, wide = 17 - Math.abs(i - 1.5) * 3.5, left: string[] = [], right: string[] = [];
  for (let k = 0; k <= 14; k++) { const t = k / 14, y = top + (bottom - top) * t, cx = x + 210 - t * 330 + Math.sin(t * Math.PI) * 60, w = Math.sin(Math.PI * Math.pow(t, 0.8)) * wide, j = ((k * 37 + i * 53) % 11) - 5; left.push(`${(cx - w + j * 0.9).toFixed(1)},${y.toFixed(1)}`); right.unshift(`${(cx + w - j * 0.7).toFixed(1)},${(y + j).toFixed(1)}`); }
  return `M${left.join("L")}L${right.join("L")}Z`;
});

export function PortfolioHeroes() {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HeroesStage | null>(null), touched = useRef(false), forced = useRef(false);
  const [quiet, setQuiet] = useState(false);
  const [selected, setSelected] = useState(0), [progress, setProgress] = useState<number | null>(0), [failed, setFailed] = useState(false), [slash, setSlash] = useState<{ side: "right" | "left"; key: number } | null>(null), [hit, setHit] = useState(0), [text, setText] = useState(0);
  const hero = heroes[selected], shown = useRef(0);

  useEffect(() => {
    const section = root.current!, reduced = matchMedia("(prefers-reduced-motion: reduce)"); let disposed = false, visible = false, timer = 0;
    // Manda el control de movimiento del portafolio, que ya parte de la preferencia del sistema.
    const paused = () => { const value = document.documentElement.dataset.motionPaused; return value ? value === "true" : reduced.matches; };
    const still = () => !forced.current && paused();
    const light = matchMedia("(pointer: coarse)").matches || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const listen = (event: HeroEvent, id: HeroId, value = 0) => {
      if (disposed) return;
      if (event === "loading") setProgress(value);
      if (event === "error") { setProgress(null); setFailed(true); }
      if (event === "enter") {
        setProgress(null); setText(value => value + 1); clearTimeout(timer);
        // En computadora el desfile sigue solo hasta que alguien elige; en el celular no gasta datos sin permiso.
        if (!light && !still()) { const next = (shown.current + 1) % heroes.length; void stage.current?.load(heroes[next].id).catch(() => null); timer = window.setTimeout(() => { if (visible && !touched.current && !document.hidden) pick(next); }, id === "wukong" ? 9500 : 8500); }
      }
      if (event === "impact") setHit(value => value + 1);
      if (event === "slash-right" || event === "slash-left") { setSlash({ side: event === "slash-right" ? "right" : "left", key: performance.now() }); setHit(value => value + 1); }
    };
    const pick = (index: number) => { shown.current = index; setSelected(index); setFailed(false); setSlash(null); void stage.current?.show(heroes[index].id); };
    const near = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting || stage.current) return; near.disconnect();
      try {
        const { HeroesStage } = await import("@/lib/heroes-stage"); if (disposed) return;
        stage.current = new HeroesStage(canvas.current!, still, listen); if (visible) { stage.current.start(); pick(shown.current); } else void stage.current.load(heroes[0].id).catch(() => null);
        section.dataset.stage = "ready";
      } catch { setProgress(null); setFailed(true); }
    }, { rootMargin: "60% 0px" });
    // La entrada empieza cuando la sección ya se ve, no antes.
    const view = new IntersectionObserver(([entry]) => {
      const now = entry.intersectionRatio > 0.35; if (now && !visible) { visible = true; if (stage.current) { stage.current.start(); pick(shown.current); } } else if (entry.intersectionRatio < 0.02 && visible) { visible = false; clearTimeout(timer); stage.current?.stop(); }
    }, { threshold: [0, 0.02, 0.35, 0.6] });
    const motion = () => { forced.current = false; const now = paused(); setQuiet(before => { if (before && !now && visible) queueMicrotask(() => { if (!disposed) pick(shown.current); }); return now; }); };
    motion(); addEventListener("portfolio-motion-change", motion); reduced.addEventListener("change", motion);
    const size = new ResizeObserver(() => stage.current?.resize()); size.observe(section); near.observe(section); view.observe(section);
    const move = (event: PointerEvent) => { if (event.pointerType === "mouse" && visible) stage.current?.look((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1); };
    addEventListener("pointermove", move, { passive: true });
    return () => { disposed = true; clearTimeout(timer); near.disconnect(); view.disconnect(); size.disconnect(); removeEventListener("pointermove", move); removeEventListener("portfolio-motion-change", motion); reduced.removeEventListener("change", motion); stage.current?.dispose(); stage.current = null; };
  }, []);

  const choose = useCallback((index: number) => { touched.current = true; shown.current = index; setSelected(index); setFailed(false); setSlash(null); void stage.current?.show(heroes[index].id); }, []);

  /** Quien pide ver la animación la ve, aunque el sistema o la página estén en modo sin movimiento. */
  const play = () => { forced.current = true; setQuiet(false); choose(shown.current); };

  return <section id="personajes" ref={root} className="heroes" data-quiet={quiet} aria-labelledby="heroes-title" style={{ "--sky-1": hero.sky[0], "--sky-2": hero.sky[1], "--sky-3": hero.sky[2] } as CSSProperties}>
    <div className={`heroes-window ${hit ? `hit-${hit % 2}` : ""}`}>
      <div className="heroes-sky" key={hero.id} aria-hidden="true"/><div className="heroes-haze" aria-hidden="true"/>
      <canvas ref={canvas} aria-hidden="true"/>
      <button type="button" className="heroes-touch" onClick={() => { if (quiet) { play(); return; } touched.current = true; stage.current?.somersault(); }} aria-label={selected === 0 ? "Hacer que Sun Wukong dé una voltereta en su nube" : `Repetir la entrada de ${hero.name}`}/>
      {slash && <svg key={slash.key} className={`heroes-slash slash-${slash.side}`} viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="slash-light" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#fff"/><stop offset=".5" stopColor="#f3eafd"/><stop offset="1" stopColor="#ffd88a"/></linearGradient></defs>{claws.map((d, i) => <g key={i} style={{ "--i": i } as CSSProperties}><path d={d} className="slash-edge"/><path d={d} className="slash-open"/></g>)}</svg>}
      <div className="heroes-copy" key={`${hero.id}-${text}`}>
        <h2 id="heroes-title">{hero.title[0]}<br/><em>{hero.title[1]}</em></h2>
        <p>{hero.text}</p>
        <div className="heroes-actions"><a className="button button-lime" href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={19}/> Cuéntame tu idea</a><a className="heroes-works" href="#trabajos">Ver mis trabajos <ArrowDown size={17}/></a></div>
      </div>
      {!failed && progress === null && <button type="button" className={`heroes-play ${quiet ? "is-quiet" : ""}`} onClick={play}>{quiet ? <Play size={20} fill="currentColor"/> : <RotateCcw size={16}/>} {quiet ? "Ver animación" : "Repetir animación"}</button>}
      <div className="heroes-status" role="status">{failed ? <>No se pudo cargar el personaje. <button type="button" onClick={() => choose(selected)}><RotateCcw size={15}/> Reintentar</button></> : progress !== null ? <><i style={{ transform: `scaleX(${Math.max(progress, 0.04)})` }}/><span>{hero.name} viene en camino</span></> : null}</div>
      <div className="heroes-dock">
        <div className="heroes-picker" role="group" aria-label="Elige un personaje">{heroes.map((item, i) => <button key={item.id} type="button" aria-pressed={i === selected} onClick={event => { choose(i); const bar = event.currentTarget.parentElement!; bar.scrollTo({ left: event.currentTarget.offsetLeft - (bar.clientWidth - event.currentTarget.offsetWidth) / 2, behavior: "smooth" }); }}>{item.name}</button>)}</div>
        <p>Animación, efectos y escena: Nikolas Luque. Modelo base: <a href={hero.source} target="_blank" rel="noopener noreferrer">{hero.author}</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, modificado. <a href={`/iron-man?model=${hero.model}`}>Verlo en Armor Lab <Orbit size={14}/></a></p>
      </div>
    </div>
  </section>;
}
