import { EM, GLYPHS } from "./seal-glyphs";

/*
 * Small hanko seals drawn in SVG. The kanji are real paths (see scripts/make-seals.py), and a noise
 * filter eats a little of the ink, so a stamp looks pressed onto paper rather than printed by a screen.
 */

type Glyph = keyof typeof GLYPHS;
let uid = 0;

function glyph(name: Glyph, x: number, y: number, size: number, fill: string): string {
  const k = size / EM;
  return `<path d="${GLYPHS[name]}" transform="translate(${x} ${y}) scale(${k})" fill="${fill}"/>`;
}

function inkFilter(id: string, seed: number): string {
  // alpha = 2.6 - 3 * noise: mostly solid ink, with a few pale patches where the stamp missed
  return `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${seed}" result="noise"/>
    <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3 0 0 0 2.6" result="mask"/>
    <feComposite in="SourceGraphic" in2="mask" operator="in"/>
  </filter>`;
}

/** The logo: 道場 (dōjō) in white on a red square, the way a name seal is carved. */
export function logoSeal(): string {
  const id = `ink-${uid++}`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${inkFilter(id, 4)}
    <g filter="url(#${id})">
      <rect x="3" y="3" width="94" height="94" rx="6" fill="var(--seal)"/>
      ${glyph("dou", 27, 5, 46, "var(--seal-paper)")}
      ${glyph("jou", 27, 49, 46, "var(--seal-paper)")}
    </g></svg>`;
}

/** 済, "done", the mark stamped on paperwork that has been dealt with. */
export function doneSeal(): string {
  const id = `ink-${uid++}`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${inkFilter(id, uid)}
    <g filter="url(#${id})">
      <rect x="7" y="7" width="86" height="86" rx="10" fill="none" stroke="var(--seal)" stroke-width="9"/>
      ${glyph("sumi", 17, 17, 66, "var(--seal)")}
    </g></svg>`;
}

/** 正解, "correct answer", in a round stamp, set at a slight angle as if pressed by hand. */
export function correctStamp(): string {
  const id = `ink-${uid++}`;
  return `<svg viewBox="0 0 120 120" aria-hidden="true">${inkFilter(id, 7)}
    <g filter="url(#${id})" transform="rotate(-9 60 60)">
      <circle cx="60" cy="60" r="54" fill="none" stroke="var(--seal)" stroke-width="5"/>
      <circle cx="60" cy="60" r="47" fill="none" stroke="var(--seal)" stroke-width="1.5"/>
      ${glyph("sei", 19, 39, 41, "var(--seal)")}
      ${glyph("kai", 60, 39, 41, "var(--seal)")}
    </g></svg>`;
}
