// Convierte el texto de la pantalla en frases que la voz del navegador lee con naturalidad.
const spelled: [RegExp, string][] = [
  [/J\.\s?A\.\s?R\.\s?V\.\s?I\.\s?S\.?/g, "Yarvis"], [/\bJarvis\b/gi, "Yarvis"],
  [/\bCRMs?\b/g, "ce erre eme"], [/\bAPIs?\b/g, "a pe i"], [/\bPHP\b/g, "pe hache pe"], [/\bSQL\b/g, "ese cu ele"],
  [/\bHTML\b/g, "hache te eme ele"], [/\bCSS\b/g, "ce ese ese"], [/\bCI\/CD\b/g, "integración continua"],
  [/\bIA\b/g, "inteligencia artificial"], [/\b3D\b/gi, "tres de"], [/\bNode\.js\b/gi, "Node"],
  [/\bAMPARA\b/g, "Ampara"], [/\bTECKEY\b/g, "Téki"], [/\bNOVA TECH\b/g, "Nova Tec"], [/\bPRO\b/g, "Pro"],
  [/\bGitHub\b/gi, "guit jab"], [/\bWhatsApp\b/gi, "guasap"],
];

function money(raw: string, one: string, many: string, cents: string): string {
  // 1,250.50 y 1.250,50 son el mismo monto: el último separador con dos cifras es el decimal.
  const match = /^(.*?)(?:[.,](\d{2}))?$/.exec(raw)!;
  const whole = Number(match[1].replace(/[.,\s]/g, "")), part = Number(match[2] ?? 0);
  return `${whole === 1 ? `un ${one}` : `${whole} ${many}`}${part ? ` con ${part} ${cents}` : ""}`;
}
const amount = "(\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{2})?|\\d+(?:[.,]\\d{2})?)(?![\\d])";

export function textForSpeech(input: string): string {
  let text = input
    .replace(/```[\s\S]*?(?:```|$)/g, "\nTe dejo el código en pantalla.\n")
    .replace(/!?\[([^\]]+)\]\((?:https?:|mailto:)[^)]*\)/g, "$1")
    .replace(/https?:\/\/[^\s)]+/g, "el enlace que ves en pantalla")
    .replace(/\b([\w.+-]+)@([\w-]+(?:\.[\w-]+)+)/g, (_, user: string, host: string) => `${user.replace(/\./g, " punto ")} arroba ${host.replace(/\./g, " punto ")}`)
    .replace(/(?:\+\s?51[\s-]?)?\b(9\d{2})[\s-]?(\d{3})[\s-]?(\d{3})\b/g, (_, ...parts: string[]) => parts.slice(0, 3).map(part => [...part].join(" ")).join(", "))
    .replace(new RegExp(`\\bS\\/\\.?\\s?${amount}`, "gi"), (_, value: string) => money(value, "sol", "soles", "céntimos"))
    .replace(new RegExp(`(?:\\bUS\\s?\\$|\\bUSD\\s?|\\$)\\s?${amount}`, "gi"), (_, value: string) => money(value, "dólar", "dólares", "centavos"));
  for (const [pattern, spoken] of spelled) text = text.replace(pattern, spoken);
  return text
    .replace(/(\d)\s?%/g, "$1 por ciento").replace(/(\d)\s?°\s?C?\b/g, "$1 grados").replace(/\bkm\/h\b/gi, "kilómetros por hora")
    .replace(/\b24\/7\b/g, "a toda hora").replace(/\by\/o\b/gi, "o").replace(/([\p{L})])\s?\/\s?([\p{L}(])/gu, "$1 o $2")
    .replace(/(\d)\s?[×x*]\s?(\d)/g, "$1 por $2").replace(/\s=\s/g, " es igual a ").replace(/(\d)\s\+\s(\d)/g, "$1 más $2").replace(/&/g, " y ")
    .replace(/(\d+ (?:soles|dólares))\s?[-–—]\s?(\d)/g, "$1 a $2")
    .replace(/^\s*(?:[-*•▪]|\d+[.)])\s+/gm, "").replace(/[*_`#~|<>{}[\]«»"“”•]/g, "").replace(/\s[-–—]\s/g, ", ")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "")
    .split(/\n+/).map(line => line.trim()).filter(Boolean).map(line => /[.!?:;,…]$/.test(line) ? line : `${line}.`).join(" ")
    .replace(/\s+([.,;:!?])/g, "$1").replace(/\s{2,}/g, " ").trim();
}

// Chrome corta las lecturas largas: se habla por frases, sin partir palabras.
export function speechChunks(text: string, size = 200): string[] {
  const chunks: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = chunks.length - 1;
    const pause = last >= 0 && /[.!?…]$/.test(chunks[last]) && chunks[last].length > size / 2;
    if (last >= 0 && !pause && chunks[last].length + word.length + 1 <= size) chunks[last] += ` ${word}`;
    else chunks.push(word);
  }
  return chunks;
}

type VoiceInfo = { name: string; lang: string };
const male = /\b(alex|raul|raúl|jorge|pablo|alvaro|álvaro|gonzalo|tomas|tomás|diego|enrique|carlos|juan|miguel|andres|andrés|lorenzo|emilio|cecilio|luciano|male|hombre)\b/i;
const maleOf = (name: string) => male.test(name.replace(/([a-záéíóú])(Neural|Online|Multilingual)/g, "$1 $2"));

// Voz de hombre y en español latino si existe; las de tipo «Natural» suenan mejor.
export function pickVoice<T extends VoiceInfo>(voices: T[]): { voice?: T; male: boolean } {
  const score = (voice: T) => (maleOf(voice.name) ? 100 : 0) + (/natural|neural|premium|enhanced/i.test(voice.name) ? 20 : 0) + (/es[-_]PE/i.test(voice.lang) ? 8 : /es[-_](MX|US|419|CO|CL|AR|EC|BO)/i.test(voice.lang) ? 5 : 0);
  const voice = voices.filter(item => /^es\b|^es[-_]/i.test(item.lang)).sort((a, b) => score(b) - score(a))[0];
  return { voice, male: Boolean(voice && maleOf(voice.name)) };
}
