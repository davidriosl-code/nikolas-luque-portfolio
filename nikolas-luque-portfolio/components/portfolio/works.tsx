"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, AudioLines, Backpack, Check, Home, Map as MapIcon, Maximize2, MessageCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import "./works.css";

type Screen = { src: string; alt: string; label: string };
type Work = {
  id: string; name: string; kind: string; title: string; summary: string; role: string;
  steps: { title: string; text: string }[]; tags: string[]; screens: Screen[]; note: string;
  links: { label: string; href: string }[]; render?: string; phone?: boolean; jarvis?: boolean;
};

const base = "trabajos/";
const works: Work[] = [
  { id: "business", name: "Business Solutions", kind: "Servicios para empresas",
    title: "CRM, Notion y automatizaciones.",
    summary: "La página donde ofrezco mis servicios, con una demo interactiva y un CRM privado para atender cada solicitud.",
    role: "Diseñé y programé la página pública, el formulario y el panel privado.",
    steps: [
      { title: "Diseñé la demo", text: "Un CRM de cristal que cambia entre ventas, clientes y flujos, con movimiento suave." },
      { title: "Conecté el formulario", text: "Cada solicitud se valida en el servidor y se guarda en PostgreSQL." },
      { title: "Hice el CRM", text: "Lista, busca y filtra clientes, cambia su estado y abre la conversación por WhatsApp." },
      { title: "Protegí el acceso", text: "El panel pide iniciar sesión y limita los intentos fallidos." },
    ],
    tags: ["Next.js", "TypeScript", "Motion", "PostgreSQL"],
    screens: [
      { src: `${base}business-demo.webp`, alt: "Demo interactiva del CRM con ingresos y gráfico de ventas", label: "Demo" },
      { src: `${base}business-crm.webp`, alt: "Panel privado con solicitudes de clientes de ejemplo", label: "CRM privado" },
      { src: `${base}business-inicio.webp`, alt: "Portada de Business Solutions", label: "Portada" },
    ],
    note: "Pantallas reales de la página y del CRM, con datos de ejemplo.",
    links: [{ label: "Abrir Business Solutions", href: "/business" }] },
  { id: "ampara", name: "AMPARA", kind: "App Android", phone: true, render: `${base}proyecto-ampara-3d.webp`,
    title: "Prepararse antes de la emergencia.",
    summary: "Clima, mapas, mochila de emergencia, avisos y un asistente que también orienta sin internet.",
    role: "Lideré un equipo de cuatro. Hice la base de la app, la identidad visual, la navegación, el Liquid Glass, el asistente y la integración final.",
    steps: [
      { title: "Armé la base", text: "Configuré el proyecto Android y la navegación con Kotlin y Jetpack Compose." },
      { title: "Diseñé el Liquid Glass", text: "Creé el menú translúcido con burbuja animada, los reflejos suaves y las tarjetas de clima con video." },
      { title: "Uní los módulos", text: "Integré clima, GPS, mapas, mochila y reportes del equipo en una sola experiencia." },
      { title: "Sumé el asistente", text: "Responde sin internet con orientación local y puede conectarse a una IA desde un servidor." },
    ],
    tags: ["Kotlin", "Jetpack Compose", "Room", "Firebase", "Node.js"], screens: [],
    note: "La intro y el fondo del clima son los videos originales de la app. La pantalla de clima está recreada a partir de su código.",
    links: [{ label: "Ver el video", href: "https://youtu.be/FrTR5n6hk24" }, { label: "Ficha en Vitrina Tecsup", href: "https://vitrina.xrlabs.lat/proyectos/ampara---sistema-de-control-y-prevencion-de-riesgos-naturales" }, { label: "Código", href: "https://github.com/davidriosl-code/Ampara" }] },
  { id: "agroconecta", name: "AgroConecta PRO", kind: "Plataforma web", render: `${base}proyecto-agroconecta-3d.webp`,
    title: "Del campo al restaurante.",
    summary: "Un mercado para agricultores y restaurantes de Arequipa, con productos, pedidos, entregas y administración.",
    role: "En un equipo de cuatro, me encargué de la arquitectura, el backend y la integración entre Django y React.",
    steps: [
      { title: "Modelé los datos", text: "Definí usuarios, productos, pedidos y sus relaciones en Django." },
      { title: "Construí la API", text: "Preparé el registro, el ingreso, los permisos y los servicios de productos y pedidos." },
      { title: "Conecté la interfaz", text: "Configuré React con Vite y el manejo de sesiones contra la API." },
      { title: "Lo probé", text: "Escribí pruebas de seguridad y funcionamiento, y preparé el sistema para publicarse." },
    ],
    tags: ["React", "Django", "Django REST Framework", "Python"],
    screens: [
      { src: `${base}agro-inicio.webp`, alt: "Portada de AgroConecta con agricultores en el campo", label: "Portada" },
      { src: `${base}agro-productos.webp`, alt: "Panel del agricultor con sus productos, precios y stock", label: "Agricultor" },
      { src: `${base}agro-restaurante.webp`, alt: "Panel del restaurante con proveedores disponibles", label: "Restaurante" },
      { src: `${base}agro-admin.webp`, alt: "Panel de administración con totales y pedidos por estado", label: "Administrador" },
    ],
    note: "Pantallas reales del sistema, con datos de demostración.",
    links: [{ label: "Código", href: "https://github.com/davidriosl-code/AgroConecta-PRO" }] },
  { id: "teckey", name: "TECKEY", kind: "Sistema web + ESP32",
    title: "Menos llaves, más tiempo para enseñar.",
    summary: "Control de acceso a aulas con horarios, docentes, solicitudes y registro de ingresos.",
    role: "En un equipo de cinco, hice la arquitectura inicial, el acceso de usuarios, la activación de cuentas y la recuperación de contraseña.",
    steps: [
      { title: "Ordené la arquitectura", text: "Separé el sistema en modelos, vistas y controladores, con su propio enrutador en PHP." },
      { title: "Protegí las cuentas", text: "Integré ingreso, activación, sesiones y límites a los intentos fallidos." },
      { title: "Añadí el correo", text: "Incorporé el envío de enlaces para activar y recuperar cuentas." },
      { title: "Diseñé el ingreso", text: "Preparé las pantallas de inicio de sesión y recuperación, y probé el flujo." },
    ],
    tags: ["PHP", "PostgreSQL", "JavaScript", "ESP32"],
    screens: [
      { src: `${base}teckey-panel.webp`, alt: "Panel general de TECKEY con la ocupación por pabellón", label: "Panel" },
      { src: `${base}teckey-aulas.webp`, alt: "Aulas y pabellones con su ocupación", label: "Aulas" },
      { src: `${base}teckey-ingreso.webp`, alt: "Pantalla de ingreso de TECKEY", label: "Ingreso" },
    ],
    note: "Pantallas reales del sistema, con nombres de demostración.", links: [] },
  { id: "novatech", name: "NOVA TECH", kind: "Tienda web",
    title: "Un catálogo que da ganas de explorar.",
    summary: "Tienda de accesorios con buscador, categorías y productos que llegan desde una API.",
    role: "Laboratorio de TECSUP. Hice la interfaz, la API y la conexión entre ambas.",
    steps: [
      { title: "Definí el catálogo", text: "Modelé categorías y productos en Django, con su panel para editarlos." },
      { title: "Creé componentes", text: "Armé el encabezado, las tarjetas, la lista y los filtros en React." },
      { title: "Uní las piezas", text: "El catálogo lee la API y muestra los estados de carga y error." },
    ],
    tags: ["React", "TypeScript", "Tailwind CSS", "Django"],
    screens: [
      { src: `${base}nova-inicio.webp`, alt: "Portada de NOVA TECH con audífonos sobre fondo violeta", label: "Portada" },
      { src: `${base}nova-catalogo.webp`, alt: "Catálogo de NOVA TECH con buscador y categorías", label: "Catálogo" },
    ],
    note: "Pantallas reales del proyecto, con productos de demostración.",
    links: [{ label: "Código", href: "https://github.com/davidriosl-code/LAB13-NOVA-TECH" }] },
  { id: "nl", name: "nl. y J.A.R.V.I.S.", kind: "Este portafolio", jarvis: true,
    title: "Mi propia marca, hecha interfaz.",
    summary: "La página que estás viendo: escena 3D, cristal, movimiento con física y un asistente por texto y voz.",
    role: "Diseño, marca y desarrollo de este sitio.",
    steps: [
      { title: "Construí la escena", text: "El cromo y el cristal se dibujan en vivo con Three.js y cambian con el recorrido." },
      { title: "Le di física", text: "Tarjetas, botones y retrato responden al cursor con resortes." },
      { title: "Creé a J.A.R.V.I.S.", text: "Una consola que entiende comandos, navega por la página y usa la voz del navegador." },
      { title: "Cuidé el acceso", text: "Se puede usar con teclado y pausar todo el movimiento." },
    ],
    tags: ["Next.js", "TypeScript", "Three.js", "Web Speech API"],
    screens: [
      { src: `${base}nl-portada.webp`, alt: "Portada de este portafolio con el retrato y el nudo cromado", label: "Portada" },
      { src: `${base}nl-jarvis.webp`, alt: "Consola de J.A.R.V.I.S.", label: "J.A.R.V.I.S." },
    ],
    note: "Capturas de este mismo sitio.", links: [{ label: "Código", href: "https://github.com/davidriosl-code/nikolas-luque-portfolio" }] },
];

/** Follows the site's own "Pausar movimiento" control and the system preference. */
function useStill() {
  const [still, setStill] = useState(false);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => { const value = document.documentElement.dataset.motionPaused; setStill(value ? value === "true" : reduced.matches); };
    read(); reduced.addEventListener("change", read); window.addEventListener("portfolio-motion-change", read);
    return () => { reduced.removeEventListener("change", read); window.removeEventListener("portfolio-motion-change", read); };
  }, []);
  return still;
}

function Clip({ src, still, label }: { src: string; still: boolean; label: string }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const node = video.current; if (!node) return;
    if (still) { node.pause(); return; }
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) void node.play().catch(() => {}); else node.pause(); }, { threshold: .1 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [still]);
  return <video ref={video} src={src} poster={src.replace(".mp4", ".webp")} muted loop playsInline preload="metadata" aria-label={label}/>;
}

const dock = [{ label: "Inicio", icon: Home }, { label: "Mapa", icon: MapIcon }, { label: "Mochila", icon: Backpack }, { label: "Asistente", icon: MessageCircle }];
function Phones({ still }: { still: boolean }) {
  return <div className="work-phones">
    <div className="work-phone phone-back"><Clip src={`${base}ampara-intro.mp4`} still={still} label="Animación de inicio original de AMPARA"/></div>
    <div className="work-phone phone-front"><div className="ampara-home">
      <strong>Clima actual</strong><div className="ampara-cities"><span>Arequipa</span><span>Lima</span></div>
      <div className="ampara-weather"><Clip src={`${base}ampara-clima.mp4`} still={still} label="Video de clima original de AMPARA"/><i aria-hidden="true">☁</i><div><small>AMPARA · CLIMA</small><b>Arequipa</b><em>18.0 °C</em><small>Dato de ejemplo</small></div></div><span className="ampara-refresh">Actualizar clima</span>
      <div className="ampara-dock" aria-hidden="true"><span className="ampara-bubble"/>{dock.map(item => <span key={item.label}><item.icon size={15}/>{item.label}</span>)}</div>
    </div></div>
  </div>;
}

function Screens({ work, still, large = false }: { work: Work; still: boolean; large?: boolean }) {
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (still || held || work.screens.length < 2) return;
    const timer = setInterval(() => { if (!document.hidden) setIndex(value => (value + 1) % work.screens.length); }, 3800);
    return () => clearInterval(timer);
  }, [still, held, work.screens.length]);
  return <div className={`work-window ${large ? "is-large" : ""}`}>
    <div className="work-window-bar" aria-hidden="true"><i/><i/><i/><span>{work.name}</span></div>
    <div className="work-window-view">{work.screens.map((screen, i) => <img key={screen.src} src={screen.src} alt={i === index ? screen.alt : ""} aria-hidden={i !== index} className={i === index ? "is-current" : ""} width="1200" height="750" loading="lazy"/>)}</div>
    <div className="work-window-tabs">{work.screens.map((screen, i) => <button key={screen.src} type="button" aria-pressed={i === index} onClick={() => { setIndex(i); setHeld(true); }}>{screen.label}</button>)}</div>
  </div>;
}

export function PortfolioWorks({ onJarvis }: { onJarvis: () => void }) {
  const still = useStill();
  const [selected, setSelected] = useState<Work | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const preview = (work: Work, large = false) => work.phone ? <Phones still={still}/> : <Screens work={work} still={still} large={large}/>;
  return <>
    <div className="works-list">{works.map(work => <article key={work.id} className={`work-card work-${work.id} reveal`}>
      <div className="work-media">{preview(work)}</div>
      <div className="work-copy"><span className="work-kind">{work.kind}</span><h3>{work.name}</h3><strong>{work.title}</strong><p>{work.summary}</p>
        <div className="card-tags">{work.tags.slice(0, 4).map(tag => <span key={tag}>{tag}</span>)}</div>
        <Button variant="ghost" className="work-open" onClick={event => { opener.current = event.currentTarget; setSelected(work); }}>Ver cómo lo hice <Maximize2 size={17}/></Button></div>
    </article>)}</div>
    <Dialog open={selected !== null} onOpenChange={open => { if (!open) setSelected(null); }}>
      <DialogContent className="portfolio-dialog work-dialog" showCloseButton={false} onCloseAutoFocus={event => { event.preventDefault(); opener.current?.focus({ preventScroll: true }); }}>
        <DialogClose asChild><Button variant="ghost" size="icon" className="portfolio-dialog-close" aria-label="Cerrar trabajo"><X size={20}/></Button></DialogClose>
        {selected && <>
          <span className="detail-eyebrow">{selected.kind}</span>
          <DialogTitle>{selected.name}</DialogTitle>
          <DialogDescription>{selected.summary}</DialogDescription>
          <div className={`work-dialog-media ${selected.phone ? "with-phones" : ""}`}>{preview(selected, true)}</div>
          <p className="work-note">{selected.note}</p>
          <div className="work-role"><div><h4>Mi parte</h4><p>{selected.role}</p></div>{selected.render && <img src={selected.render} alt={`${selected.name} en una escena 3D hecha con Blender`} loading="lazy"/>}</div>
          <h4>Cómo lo hice</h4>
          <ol className="work-steps">{selected.steps.map(step => <li key={step.title}><Check size={18}/><div><strong>{step.title}</strong><p>{step.text}</p></div></li>)}</ol>
          <div className="detail-tags">{selected.tags.map(tag => <span key={tag}>{tag}</span>)}</div>
          <div className="work-links">{selected.jarvis && <Button className="button button-lime" onClick={() => { setSelected(null); onJarvis(); }}><AudioLines size={18}/> Hablar con J.A.R.V.I.S.</Button>}{selected.links.map(link => <a key={link.href} className="button button-outline" href={link.href} onClick={() => { if (link.href.startsWith("/")) setSelected(null); }} target={link.href.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer">{link.label} <ArrowUpRight size={17}/></a>)}</div>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}
