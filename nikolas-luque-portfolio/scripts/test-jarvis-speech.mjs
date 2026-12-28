import test from "node:test";
import assert from "node:assert/strict";
import { pickVoice, speechChunks, textForSpeech } from "../lib/jarvis/speech.ts";

const cases = {
  "Cuesta S/350.": "Cuesta 350 soles.",
  "Desde S/ 1,250.50 al mes": "Desde 1250 soles con 50 céntimos al mes.",
  "S/. 1 o S/1.250": "un sol o 1250 soles.",
  "S/350 - S/500": "350 soles a 500 soles.",
  "Son US$ 100 o $1": "Son 100 dólares o un dólar.",
  "50% de adelanto": "50 por ciento de adelanto.",
  "Escríbeme al +51 974 988 237.": "Escríbeme al 9 7 4, 9 8 8, 2 3 7.",
  "Correo: ana.paz@gmail.com": "Correo: ana punto paz arroba gmail punto com.",
  "Diseño y/o soporte web/móvil": "Diseño o soporte web o móvil.",
  "• **CRM**\n• IA ✨": "ce erre eme. inteligencia artificial.",
  "Mira [mi web](https://nl.dev) o https://x.com/a": "Mira mi web o el enlace que ves en pantalla.",
  "Soy J.A.R.V.I.S. Hola": "Soy Yarvis Hola.",
  "```js\nlet a = 1/2;\n```": "Te dejo el código en pantalla.",
  "El 28/12/2026 a las 14:30": "El 28/12/2026 a las 14:30.",
};
for (const [input, expected] of Object.entries(cases)) test(`lee: ${input.slice(0, 30)}`, () => assert.equal(textForSpeech(input), expected));

test("parte textos largos sin perder palabras ni cortar decimales", () => {
  const text = `${"Una frase de prueba con varias palabras. ".repeat(12)}Mide 3.5 metros.`;
  const chunks = speechChunks(text);
  assert.ok(chunks.length > 1 && chunks.every(chunk => chunk.length <= 200));
  assert.equal(chunks.join(" "), text);
});
test("prefiere voz de hombre en español latino", () => {
  const list = [["Google español", "es-ES"], ["Microsoft Sabina - Spanish (Mexico)", "es-MX"], ["Microsoft Raul - Spanish (Mexico)", "es-MX"], ["Daniel", "en-GB"]].map(([name, lang]) => ({ name, lang }));
  assert.match(pickVoice(list).voice.name, /Raul/);
  assert.match(pickVoice([...list, { name: "Microsoft Alex Online (Natural) - Spanish (Peru)", lang: "es-PE" }]).voice.name, /Alex/);
  assert.equal(pickVoice(list.slice(0, 1)).male, false);
  assert.equal(pickVoice([]).voice, undefined);
});
