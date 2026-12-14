/**
 * Procedural, brand-free product illustrations for DEMO data only (so the storefront can be reviewed
 * before real photos are uploaded). Rendered from SVG to transparent WebP with sharp.
 */
import sharp from "sharp";

const shade = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return "#" + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, "0")).join("");
};
const defs = (id: string, c: string) => `
  <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(c, 0.28)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.45)}"/></linearGradient>
  <radialGradient id="${id}r" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${shade(c, 0.45)}"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.55)}"/></radialGradient>`;
const wrap = (body: string, d: string, rot = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><defs>${d}
  <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="18" stdDeviation="16" flood-opacity=".28"/></filter></defs>
  <g filter="url(#sh)" transform="rotate(${rot} 400 400)">${body}</g></svg>`;

export const ART = {
  boot: (c: string, a: string, angle = -8) => wrap(`
    <path d="M120 470 C120 400 170 360 230 350 L330 330 C360 300 380 250 420 240 L500 236 C520 236 530 250 540 268 L560 300 C600 330 660 350 700 380 C730 400 735 450 700 470 Z" fill="url(#g)"/>
    <path d="M330 330 C360 300 380 250 420 240 L500 236 C520 236 530 250 540 268 L555 296 C500 300 420 320 330 330Z" fill="${shade(c, 0.15)}" opacity=".7"/>
    <path d="M110 470 L712 470 C716 490 700 500 680 500 L140 500 C118 500 108 488 110 470Z" fill="${shade(a, -0.2)}"/>
    ${[170, 250, 330, 470, 560, 640].map((x) => `<rect x="${x}" y="496" width="26" height="40" rx="8" fill="${shade(a, -0.35)}"/>`).join("")}
    <path d="M250 420 C360 360 470 380 600 330" stroke="${a}" stroke-width="26" fill="none" stroke-linecap="round"/>
    <path d="M420 250 L470 330 M445 246 L500 325 M472 242 L525 318" stroke="${shade(c, 0.55)}" stroke-width="7" stroke-linecap="round"/>
    <path d="M140 440 C300 450 500 455 690 440" stroke="${shade(c, 0.4)}" stroke-width="3" opacity=".5" fill="none"/>`, defs("g", c), angle),

  ball: (c: string, a: string) => {
    const pent = (cx: number, cy: number, r: number, rot: number) => {
      const p = Array.from({ length: 5 }, (_, i) => { const t = (Math.PI * 2 * i) / 5 + rot; return `${cx + r * Math.sin(t)},${cy - r * Math.cos(t)}`; }).join(" ");
      return `<polygon points="${p}" fill="${a}"/>`;
    };
    return wrap(`<circle cx="400" cy="400" r="250" fill="url(#gr)"/>
      ${pent(400, 400, 70, 0)}${pent(400, 215, 55, Math.PI)}${pent(575, 345, 52, 0.6)}${pent(510, 560, 52, 1.2)}${pent(290, 560, 52, -1.2)}${pent(225, 345, 52, -0.6)}
      <g stroke="${shade(c, -0.35)}" stroke-width="4" opacity=".6"><path d="M400 330 L400 270 M467 378 L525 360 M441 457 L480 515 M359 457 L320 515 M333 378 L275 360"/></g>
      <circle cx="400" cy="400" r="250" fill="url(#glare)"/>`,
      defs("g", c).replace('id="gr"', "") + `<radialGradient id="gr" cx=".38" cy=".32" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.4)}"/></radialGradient>
      <radialGradient id="glare" cx=".3" cy=".25" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`);
  },

  dumbbell: (c: string, a: string) => wrap(`
    <rect x="250" y="375" width="300" height="50" rx="14" fill="url(#h)"/>
    ${[[150, 70, 260], [215, 50, 210], [525, 50, 210], [565, 70, 260]].map(([x, w, h]) => `<rect x="${x}" y="${400 - h / 2}" width="${w}" height="${h}" rx="20" fill="url(#g)"/><rect x="${x + 8}" y="${400 - h / 2 + 10}" width="${w * 0.25}" height="${h - 20}" rx="8" fill="${shade(c, 0.35)}" opacity=".45"/>`).join("")}
    <rect x="320" y="380" width="160" height="40" rx="10" fill="${a}" opacity=".9"/>
    ${Array.from({ length: 9 }, (_, i) => `<line x1="${332 + i * 17}" y1="383" x2="${332 + i * 17}" y2="417" stroke="${shade(a, -0.3)}" stroke-width="3"/>`).join("")}`,
    defs("g", c) + `<linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eee"/><stop offset=".5" stop-color="#9a9a9a"/><stop offset="1" stop-color="#555"/></linearGradient>`, -12),

  bottle: (c: string, a: string) => wrap(`
    <rect x="345" y="120" width="110" height="60" rx="16" fill="${shade(a, -0.1)}"/>
    <rect x="370" y="90" width="60" height="40" rx="12" fill="${a}"/>
    <path d="M330 180 L470 180 C500 200 510 230 510 260 L510 640 C510 680 490 700 450 700 L350 700 C310 700 290 680 290 640 L290 260 C290 230 300 200 330 180Z" fill="url(#g)"/>
    <rect x="290" y="380" width="220" height="140" fill="${a}" opacity=".95"/>
    <path d="M320 250 L320 640" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity=".35"/>
    <path d="M400 420 l-30 60 h30 l-10 40 40-60 h-30 l10-40z" fill="#fff" opacity=".9"/>`, defs("g", c), 6),

  goggles: (c: string, a: string) => wrap(`
    <path d="M120 400 C160 300 260 330 300 330" stroke="${shade(c, -0.25)}" stroke-width="26" fill="none" stroke-linecap="round"/>
    <path d="M680 400 C640 300 540 330 500 330" stroke="${shade(c, -0.25)}" stroke-width="26" fill="none" stroke-linecap="round"/>
    <ellipse cx="300" cy="400" rx="120" ry="92" fill="url(#g)"/><ellipse cx="500" cy="400" rx="120" ry="92" fill="url(#g)"/>
    <ellipse cx="300" cy="400" rx="96" ry="70" fill="url(#lens)"/><ellipse cx="500" cy="400" rx="96" ry="70" fill="url(#lens)"/>
    <rect x="385" y="385" width="30" height="24" rx="10" fill="${shade(c, -0.3)}"/>
    <path d="M240 360 C270 340 310 340 330 350" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".6" fill="none"/>
    <path d="M440 360 C470 340 510 340 530 350" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".6" fill="none"/>`,
    defs("g", c) + `<linearGradient id="lens" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(a, 0.4)}"/><stop offset=".5" stop-color="${a}"/><stop offset="1" stop-color="${shade(a, -0.6)}"/></linearGradient>`, -6),

  glove: (c: string, a: string) => wrap(`
    <path d="M300 620 L300 520 C220 500 200 430 210 360 C220 260 280 180 400 175 C520 170 590 240 590 340 L590 470 C590 520 560 545 520 550 L520 620Z" fill="url(#g)"/>
    <path d="M230 420 C190 400 180 340 220 320 C260 300 300 330 300 380 C300 420 270 440 230 420Z" fill="url(#g)" stroke="${shade(c, -0.4)}" stroke-width="4"/>
    <rect x="290" y="600" width="240" height="110" rx="22" fill="${a}"/>
    <rect x="290" y="630" width="240" height="18" fill="${shade(a, -0.3)}"/>
    <path d="M330 230 C420 200 520 230 560 300" stroke="#fff" stroke-width="14" stroke-linecap="round" opacity=".35" fill="none"/>
    <path d="M360 400 C420 420 500 420 560 400" stroke="${shade(c, -0.4)}" stroke-width="5" fill="none" opacity=".6"/>`, defs("g", c), 8),

  mat: (c: string, a: string) => wrap(`
    <rect x="150" y="330" width="420" height="180" rx="20" fill="url(#g)"/>
    <ellipse cx="570" cy="420" rx="70" ry="90" fill="${shade(c, -0.15)}"/>
    <ellipse cx="570" cy="420" rx="52" ry="70" fill="${shade(c, -0.4)}"/>
    <ellipse cx="570" cy="420" rx="34" ry="46" fill="${shade(c, -0.15)}"/>
    <ellipse cx="570" cy="420" rx="16" ry="22" fill="${shade(c, -0.55)}"/>
    <rect x="280" y="320" width="40" height="200" rx="8" fill="${a}"/><rect x="430" y="320" width="40" height="200" rx="8" fill="${a}"/>
    <rect x="160" y="350" width="400" height="18" rx="9" fill="#fff" opacity=".25"/>`, defs("g", c), -10),

  racket: (c: string, a: string) => wrap(`
    <ellipse cx="400" cy="300" rx="170" ry="210" fill="none" stroke="url(#g)" stroke-width="34"/>
    <g clip-path="url(#rc)" stroke="${shade(a, 0.2)}" stroke-width="4" opacity=".85">${Array.from({ length: 11 }, (_, i) => `<line x1="${270 + i * 26}" y1="110" x2="${270 + i * 26}" y2="490"/>`).join("")}${Array.from({ length: 13 }, (_, i) => `<line x1="240" y1="${130 + i * 28}" x2="560" y2="${130 + i * 28}"/>`).join("")}</g>
    <ellipse cx="400" cy="300" rx="153" ry="193" fill="none" stroke="${shade(c, -0.4)}" stroke-width="6"/>
    <path d="M360 500 L380 640 L420 640 L440 500Z" fill="url(#g)"/>
    <rect x="375" y="620" width="50" height="150" rx="14" fill="${a}"/>
    ${Array.from({ length: 6 }, (_, i) => `<line x1="375" y1="${640 + i * 22}" x2="425" y2="${652 + i * 22}" stroke="${shade(a, -0.35)}" stroke-width="4"/>`).join("")}`,
    defs("g", c) + `<clipPath id="rc"><ellipse cx="400" cy="300" rx="153" ry="193"/></clipPath>`, 18),

  treadmill: (c: string, a: string) => wrap(`
    <path d="M140 600 L620 560 L660 600 L180 640Z" fill="${shade(c, -0.5)}"/>
    <path d="M130 560 L620 520 L640 560 L150 600Z" fill="url(#g)"/>
    <path d="M160 556 L600 520 L612 545 L172 582Z" fill="#2b2b2b"/>
    <path d="M600 520 L560 230 L600 225 L650 540Z" fill="url(#g)"/>
    <rect x="470" y="180" width="200" height="80" rx="18" fill="#222" transform="rotate(-6 570 220)"/>
    <rect x="490" y="195" width="120" height="44" rx="8" fill="${a}" opacity=".9" transform="rotate(-6 570 220)"/>
    <path d="M560 260 L420 300" stroke="${shade(c, -0.3)}" stroke-width="18" stroke-linecap="round"/>`, defs("g", c), 0),

  basketball: (c: string) => wrap(`<circle cx="400" cy="400" r="240" fill="url(#gr2)"/>
    <g stroke="#2a1408" stroke-width="10" fill="none"><path d="M160 400 H640 M400 160 V640"/><path d="M230 230 C320 330 320 470 230 570"/><path d="M570 230 C480 330 480 470 570 570"/></g>`,
    `<radialGradient id="gr2" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="${shade(c, 0.35)}"/><stop offset=".6" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.5)}"/></radialGradient>`, 0),
};

export async function renderWebp(svg: string) {
  return sharp(Buffer.from(svg), { density: 144 }).resize(1000, 1000).webp({ quality: 88, alphaQuality: 100 }).toBuffer();
}
