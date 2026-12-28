import type { CSSProperties } from "react";
import "./claw-slash.css";

/** Cuatro garras que abren la pantalla: cada una es una tira que se afina en las puntas. */
const claws = [0, 1, 2, 3].map(i => {
  const x = 210 + i * 175, top = 40 + Math.abs(i - 1.4) * 55, bottom = 960 - Math.abs(i - 1.7) * 70, wide = 17 - Math.abs(i - 1.5) * 3.5, left: string[] = [], right: string[] = [];
  for (let k = 0; k <= 14; k++) { const t = k / 14, y = top + (bottom - top) * t, cx = x + 210 - t * 330 + Math.sin(t * Math.PI) * 60, w = Math.sin(Math.PI * Math.pow(t, 0.8)) * wide, j = ((k * 37 + i * 53) % 11) - 5; left.push(`${(cx - w + j * 0.9).toFixed(1)},${y.toFixed(1)}`); right.unshift(`${(cx + w - j * 0.7).toFixed(1)},${(y + j).toFixed(1)}`); }
  return `M${left.join("L")}L${right.join("L")}Z`;
});

export function ClawSlash({ side }: { side: "right" | "left" }) {
  return <svg className={`heroes-slash slash-${side}`} viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="slash-light" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#fff"/><stop offset=".5" stopColor="#f3eafd"/><stop offset="1" stopColor="#ffd88a"/></linearGradient></defs>{claws.map((d, i) => <g key={i} style={{ "--i": i } as CSSProperties}><path d={d} className="slash-edge"/><path d={d} className="slash-open"/></g>)}</svg>;
}
