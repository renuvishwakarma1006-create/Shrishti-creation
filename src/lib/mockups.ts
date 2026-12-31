import { realDesignFor } from '@/lib/realDesigns';
/**
 * Self-hosted design mockups.
 *
 * Every product, template and portfolio image on the site is generated here as an inline SVG, so the
 * showcase never depends on a third-party image service, loads instantly, stays sharp at any size and
 * cannot taint the editor canvas. Each "kind" draws a believable studio scene (a printed card on a
 * soft backdrop, a poster on a wall, a packaging box...) in one of several brand-aware palettes.
 *
 * Pure functions only (no DOM, no imports) so they can also be unit-tested under Node.
 */

export type MockupKind =
  | 'invite' | 'digital-invite' | 'envelope' | 'card' | 'id-card' | 'stationery' | 'billbook' | 'stamp'
  | 'poster' | 'flyer' | 'brochure' | 'coupon' | 'banner' | 'standee' | 'signboard' | 'vehicle'
  | 'box' | 'bag' | 'label' | 'tag' | 'book' | 'magazine' | 'calendar' | 'notebook'
  | 'certificate' | 'form' | 'medical' | 'social' | 'story' | 'logo' | 'brand' | 'festival'
  | 'print' | 'merch' | 'shopfront' | 'greeting' | 'presentation' | 'newspaper' | 'photo';

type Palette = { bg1: string; bg2: string; ink: string; accent: string; accent2: string; paper: string; soft: string };

export const PALETTES: Record<string, Palette> = {
  coral: { bg1: '#f6ece2', bg2: '#ead9c8', ink: '#1e2024', accent: '#e42b52', accent2: '#ffaf70', paper: '#fffaf4', soft: '#f3dccb' },
  gold: { bg1: '#f1e6d3', bg2: '#dcc7a4', ink: '#3b1d1d', accent: '#b8862f', accent2: '#7a1f2b', paper: '#fff8ea', soft: '#ecd9b5' },
  emerald: { bg1: '#e4ede6', bg2: '#c9dccd', ink: '#10281d', accent: '#1f7a55', accent2: '#e8b04b', paper: '#fbfdf9', soft: '#d3e6d8' },
  navy: { bg1: '#e6e9f0', bg2: '#ccd3e2', ink: '#14203d', accent: '#2f4f9d', accent2: '#ff9a62', paper: '#fbfcff', soft: '#d8dff0' },
  plum: { bg1: '#f1e4ea', bg2: '#e0c8d3', ink: '#3a1730', accent: '#9c2f6b', accent2: '#f2b36d', paper: '#fff8fb', soft: '#ecd3df' },
  teal: { bg1: '#e1eeee', bg2: '#c4dcdc', ink: '#0f2d33', accent: '#13808c', accent2: '#ff8f5e', paper: '#fafefe', soft: '#cfe5e6' },
  ruby: { bg1: '#f3e2de', bg2: '#e4c3bc', ink: '#2b1313', accent: '#c4291f', accent2: '#f5b94a', paper: '#fff7f4', soft: '#f1d3cc' },
  slate: { bg1: '#e9eaec', bg2: '#d0d3d8', ink: '#1e2024', accent: '#4c5563', accent2: '#e42b52', paper: '#fdfdfd', soft: '#dcdfe4' },
};
const PALETTE_ORDER = ['coral', 'gold', 'emerald', 'navy', 'plum', 'teal', 'ruby', 'slate'];

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "Helvetica, Arial, sans-serif";

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const n = (v: number) => Math.round(v * 10) / 10;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type Extra = { stroke?: string; sw?: number; rx?: number; op?: number; filter?: string; tf?: string; dash?: string };

const rect = (x: number, y: number, w: number, h: number, fill: string, o: Extra = {}) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${o.rx ? ` rx="${o.rx}"` : ''}${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw ?? 1}"` : ''}${o.op !== undefined ? ` opacity="${o.op}"` : ''}${o.filter ? ` filter="url(#${o.filter})"` : ''}${o.tf ? ` transform="${o.tf}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
const circle = (cx: number, cy: number, r: number, fill: string, o: Extra = {}) =>
  `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw ?? 1}"` : ''}${o.op !== undefined ? ` opacity="${o.op}"` : ''}${o.filter ? ` filter="url(#${o.filter})"` : ''}/>`;
const text = (x: number, y: number, s: string, size: number, fill: string, o: { anchor?: 'start' | 'middle' | 'end'; font?: string; weight?: string | number; italic?: boolean; ls?: number; op?: number; tf?: string } = {}) =>
  `<text x="${n(x)}" y="${n(y)}" font-size="${size}" fill="${fill}" font-family="${o.font ?? SANS}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.weight ? ` font-weight="${o.weight}"` : ''}${o.italic ? ' font-style="italic"' : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.op !== undefined ? ` opacity="${o.op}"` : ''}${o.tf ? ` transform="${o.tf}"` : ''}>${esc(s)}</text>`;
const g = (inner: string, tf = '', filter = '') => `<g${tf ? ` transform="${tf}"` : ''}${filter ? ` filter="url(#${filter})"` : ''}>${inner}</g>`;
const path = (d: string, fill: string, o: Extra = {}) =>
  `<path d="${d}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw ?? 1}"` : ''}${o.op !== undefined ? ` opacity="${o.op}"` : ''}${o.filter ? ` filter="url(#${o.filter})"` : ''}/>`;

/** Rows of "text" (rounded bars) used for body copy. */
function bars(x: number, y: number, w: number, count: number, gap: number, fill: string, op = 0.5, h = 4): string {
  let out = '';
  for (let i = 0; i < count; i += 1) {
    const width = i === count - 1 ? w * 0.6 : w * (0.92 + ((i * 7) % 8) / 100);
    out += rect(x, y + i * gap, Math.min(width, w), h, fill, { rx: h / 2, op });
  }
  return out;
}

/** Flower ornament: n petals around a centre. */
function bloom(cx: number, cy: number, r: number, count: number, fill: string, centre: string, op = 1): string {
  let out = '';
  for (let i = 0; i < count; i += 1) {
    const a = (360 / count) * i;
    out += `<ellipse cx="${n(cx)}" cy="${n(cy - r * 0.62)}" rx="${n(r * 0.3)}" ry="${n(r * 0.62)}" fill="${fill}" opacity="${op}" transform="rotate(${a} ${n(cx)} ${n(cy)})"/>`;
  }
  return out + circle(cx, cy, r * 0.22, centre);
}

/** A sprig of leaves along a curve. */
function leaves(x: number, y: number, len: number, fill: string, flip = 1, op = 0.9): string {
  let out = `<path d="M${n(x)} ${n(y)} q${n(len * 0.5 * flip)} ${n(-len * 0.35)} ${n(len * flip)} ${n(-len * 0.15)}" fill="none" stroke="${fill}" stroke-width="2" opacity="${op}"/>`;
  for (let i = 1; i <= 5; i += 1) {
    const px = x + (len * flip * i) / 6;
    const py = y - Math.sin((i / 6) * Math.PI) * len * 0.2;
    out += `<ellipse cx="${n(px)}" cy="${n(py - 9)}" rx="4" ry="11" fill="${fill}" opacity="${op}" transform="rotate(${-30 * flip} ${n(px)} ${n(py)})"/>`;
    out += `<ellipse cx="${n(px)}" cy="${n(py + 9)}" rx="4" ry="11" fill="${fill}" opacity="${op}" transform="rotate(${30 * flip} ${n(px)} ${n(py)})"/>`;
  }
  return out;
}

const DEFS = (p: Palette) => `<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.bg1}"/><stop offset="1" stop-color="${p.bg2}"/></linearGradient>
<radialGradient id="vig" cx=".5" cy=".42" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></radialGradient>
<linearGradient id="gloss" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5d98a"/><stop offset=".5" stop-color="#c9973a"/><stop offset="1" stop-color="#f0cf7e"/></linearGradient>
<filter id="sh" x="-30%" y="-30%" width="170%" height="180%"><feDropShadow dx="0" dy="16" stdDeviation="14" flood-color="#2a1d12" flood-opacity=".28"/></filter>
<filter id="sh2" x="-30%" y="-30%" width="170%" height="180%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#2a1d12" flood-opacity=".22"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .22  0 0 0 0 .15  0 0 0 .07 0"/></filter>
</defs>`;

function scene(w: number, h: number, p: Palette, body: string, dark = false): string {
  const bg = dark ? `<rect width="${w}" height="${h}" fill="${p.ink}"/><rect width="${w}" height="${h}" fill="url(#vig)"/>` : `<rect width="${w}" height="${h}" fill="url(#bg)"/><rect width="${w}" height="${h}" filter="url(#grain)"/><rect width="${w}" height="${h}" fill="url(#vig)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">${DEFS(p)}${bg}${body}</svg>`;
}

/* ------------------------------------------------------------------ the scenes (800 × 600) */

type Ctx = { p: Palette; name: string; seed: number };

const SCENES: Record<MockupKind, (c: Ctx) => { body: string; dark?: boolean }> = {
  invite: ({ p, name }) => {
    const card = (x: number, y: number, rot: number, scale = 1) => g(
      rect(0, 0, 290, 410, p.paper, { rx: 6, filter: 'sh' }) +
      rect(14, 14, 262, 382, 'none', { rx: 3, stroke: p.accent, sw: 1.2, op: 0.7 }) +
      bloom(145, 78, 46, 12, p.accent2, p.accent) + bloom(78, 62, 22, 9, p.accent, p.accent2, 0.85) + bloom(212, 62, 22, 9, p.accent, p.accent2, 0.85) +
      leaves(60, 120, 80, p.accent, 1, 0.55) + leaves(230, 120, 80, p.accent, -1, 0.55) +
      text(145, 184, 'THE WEDDING OF', 10, p.ink, { anchor: 'middle', ls: 4, weight: 700, op: 0.65 }) +
      text(145, 232, name.includes('Engagement') ? 'Aarav & Meera' : 'Riya & Kabir', 34, p.accent, { anchor: 'middle', font: SERIF, italic: true }) +
      rect(112, 250, 66, 2, p.accent2) +
      text(145, 286, 'Saturday, 12 December', 13, p.ink, { anchor: 'middle', font: SERIF }) +
      text(145, 306, '7:00 in the evening', 11, p.ink, { anchor: 'middle', op: 0.6 }) +
      bars(70, 338, 150, 3, 12, p.ink, 0.22) +
      text(145, 388, 'SHRISHTI CREATION POINT', 7, p.ink, { anchor: 'middle', ls: 3, op: 0.4 }),
      `translate(${x} ${y}) rotate(${rot}) scale(${scale})`);
    return { body: card(420, 74, 6, 0.86) + card(150, 96, -5, 0.96) + circle(262, 400, 24, p.accent, { filter: 'sh2' }) + circle(262, 400, 14, p.accent2, { op: 0.5 }) };
  },
  'digital-invite': ({ p }) => ({
    body:
      g(rect(0, 0, 250, 355, p.paper, { rx: 6, filter: 'sh' }) + bloom(125, 70, 38, 10, p.accent2, p.accent) + text(125, 160, 'Riya & Kabir', 30, p.accent, { anchor: 'middle', font: SERIF, italic: true }) + bars(60, 190, 130, 3, 12, p.ink, 0.25), 'translate(120 120) rotate(-7)') +
      g(rect(0, 0, 232, 470, p.ink, { rx: 38, filter: 'sh' }) + rect(10, 10, 212, 450, p.paper, { rx: 30 }) + rect(80, 18, 72, 16, p.ink, { rx: 8 }) +
        rect(24, 50, 184, 210, p.soft, { rx: 14 }) + bloom(116, 112, 34, 10, p.accent2, p.accent) + text(116, 190, 'Save the date', 20, p.accent, { anchor: 'middle', font: SERIF, italic: true }) + text(116, 214, '12 · 12 · 2026', 11, p.ink, { anchor: 'middle', ls: 2, op: 0.6 }) +
        bars(30, 284, 170, 4, 12, p.ink, 0.22) + rect(42, 360, 148, 38, p.accent, { rx: 19 }) + text(116, 384, 'RSVP now', 12, '#fff', { anchor: 'middle', weight: 700 }), 'translate(430 62) rotate(3)'),
  }),
  envelope: ({ p }) => ({
    body:
      g(rect(0, 0, 470, 310, p.soft, { rx: 8, filter: 'sh' }) + path('M0 8 L235 175 L470 8', p.paper, { op: 0.65 }) + path('M0 302 L200 150 M470 302 L270 150', 'none', { stroke: p.ink, sw: 1 }), 'translate(150 200) rotate(-3)') +
      g(rect(0, 0, 330, 220, p.paper, { rx: 6, filter: 'sh' }) + bloom(165, 70, 36, 10, p.accent2, p.accent) + text(165, 142, 'With love & blessings', 18, p.accent, { anchor: 'middle', font: SERIF, italic: true }) + bars(80, 164, 170, 3, 11, p.ink, 0.25), 'translate(220 70) rotate(4)') +
      circle(385, 345, 26, p.accent, { filter: 'sh2' }) + circle(385, 345, 15, p.accent2, { op: 0.45 }),
  }),
  card: ({ p, seed }) => {
    const dark = (seed & 1) === 0;
    const front = g(rect(0, 0, 360, 210, dark ? p.ink : p.paper, { rx: 10, filter: 'sh' }) + rect(0, 0, 360, 210, 'url(#gloss)', { rx: 10, op: 0.35 }) +
      circle(70, 70, 28, p.accent) + circle(86, 70, 28, p.accent2, { op: 0.9 }) +
      text(36, 150, 'SHRISHTI', 22, dark ? p.paper : p.ink, { weight: 800, ls: 4 }) + text(36, 172, 'CREATION POINT', 10, dark ? p.accent2 : p.accent, { weight: 700, ls: 5 }), 'translate(90 110) rotate(-8)');
    const back = g(rect(0, 0, 360, 210, dark ? p.paper : p.ink, { rx: 10, filter: 'sh' }) +
      text(32, 56, 'Manoj Vishwakarma', 20, dark ? p.ink : p.paper, { font: SERIF }) + text(32, 78, 'Proprietor', 11, p.accent, { weight: 700, ls: 2 }) +
      bars(32, 112, 170, 4, 15, dark ? p.ink : p.paper, 0.35) + rect(300, 150, 30, 30, p.accent, { rx: 6 }) + circle(315, 165, 7, p.accent2), 'translate(330 290) rotate(5)');
    return { body: front + back };
  },
  'id-card': ({ p }) => ({
    body:
      rect(398, -10, 6, 130, p.accent, { op: 0.9 }) +
      g(rect(0, 0, 250, 390, p.paper, { rx: 16, filter: 'sh' }) + rect(0, 0, 250, 110, p.accent, { rx: 16 }) + rect(0, 70, 250, 40, p.accent) +
        rect(105, 8, 40, 10, p.paper, { rx: 5, op: 0.9 }) + circle(125, 128, 52, p.soft, { stroke: p.paper, sw: 6 }) + circle(125, 114, 18, p.ink, { op: 0.65 }) + path('M85 168 Q125 120 165 168 L165 176 L85 176Z', p.ink, { op: 0.65 }) +
        text(125, 216, 'AANYA SHARMA', 17, p.ink, { anchor: 'middle', weight: 800, ls: 1 }) + text(125, 236, 'STUDENT · CLASS X', 10, p.accent, { anchor: 'middle', weight: 700, ls: 2 }) +
        bars(50, 262, 150, 3, 13, p.ink, 0.25) + rect(50, 320, 150, 34, p.ink, { rx: 4, op: 0.9 }) + bars(58, 328, 134, 1, 8, p.paper, 0.7, 18), 'translate(275 105) rotate(2)'),
  }),
  stationery: ({ p }) => ({
    body:
      g(rect(0, 0, 330, 440, p.paper, { rx: 4, filter: 'sh' }) + rect(0, 0, 330, 64, p.ink, { rx: 4 }) + rect(0, 52, 330, 12, p.accent) + circle(38, 32, 14, p.accent2) + text(62, 38, 'SHRISHTI', 15, p.paper, { weight: 800, ls: 3 }) +
        bars(36, 130, 250, 3, 13, p.ink, 0.2) + bars(36, 190, 258, 9, 15, p.ink, 0.28) + text(36, 410, 'Design · Print · Create', 9, p.ink, { op: 0.45, ls: 2 }), 'translate(110 64) rotate(-4)') +
      g(rect(0, 0, 250, 140, p.ink, { rx: 8, filter: 'sh' }) + circle(40, 40, 18, p.accent) + text(24, 100, 'SHRISHTI', 15, p.paper, { weight: 800, ls: 3 }) + text(24, 118, 'CREATION POINT', 8, p.accent2, { ls: 3 }), 'translate(430 330) rotate(8)') +
      g(rect(0, 0, 300, 160, p.soft, { rx: 6, filter: 'sh2' }) + path('M0 4 L150 90 L300 4', p.paper, { op: 0.75 }), 'translate(430 120) rotate(3)'),
  }),
  billbook: ({ p }) => {
    const book = (x: number, y: number, rot: number, fill: string, label: string) => g(
      rect(0, 0, 250, 340, fill, { rx: 6, filter: 'sh' }) + rect(0, 0, 22, 340, '#000', { op: 0.18 }) + rect(0, 0, 250, 340, 'url(#gloss)', { op: 0.3 }) +
      rect(52, 40, 160, 60, p.paper, { rx: 4 }) + text(132, 66, label, 15, p.ink, { anchor: 'middle', weight: 800, ls: 2 }) + text(132, 86, 'No. 0001 – 0100', 9, p.ink, { anchor: 'middle', op: 0.55 }) +
      bars(52, 140, 160, 7, 20, p.paper, 0.35) + rect(52, 296, 160, 18, p.accent2, { rx: 3, op: 0.9 }), `translate(${x} ${y}) rotate(${rot})`);
    return { body: book(420, 96, 5, p.accent, 'INVOICE') + book(130, 120, -6, p.ink, 'BILL BOOK') };
  },
  stamp: ({ p }) => ({
    body:
      g(rect(0, 0, 360, 260, p.paper, { rx: 4, filter: 'sh' }) + bars(36, 60, 280, 8, 18, p.ink, 0.2) + circle(250, 170, 58, 'none', { stroke: p.accent, sw: 4 }) + circle(250, 170, 44, 'none', { stroke: p.accent, sw: 1.5 }) + text(250, 176, 'SHRISHTI', 16, p.accent, { anchor: 'middle', weight: 800, ls: 2 }), 'translate(300 170) rotate(-4)') +
      g(rect(0, 28, 150, 28, p.ink, { rx: 6 }) + rect(34, 0, 82, 34, p.accent, { rx: 10 }) + rect(14, 56, 122, 80, p.ink, { rx: 8, filter: 'sh' }), 'translate(120 250) rotate(-6)'),
  }),
  poster: ({ p, name }) => {
    const pos = (x: number, y: number, rot: number, scale: number, variant: number) => g(
      rect(0, 0, 300, 420, variant ? p.ink : p.paper, { rx: 3, filter: 'sh' }) +
      rect(0, 0, 300, 210, variant ? p.accent : p.accent, { rx: 3 }) + circle(240, 70, 70, p.accent2, { op: 0.9 }) + circle(70, 190, 42, variant ? p.paper : p.ink, { op: 0.15 }) +
      text(28, 80, name.toUpperCase().slice(0, 14), 26, variant ? p.paper : p.paper, { weight: 800, ls: 1 }) + text(28, 112, 'GRAND OFFER', 12, p.paper, { ls: 4, weight: 700, op: 0.85 }) +
      text(28, 270, 'Flat 30% off', 38, variant ? p.paper : p.ink, { font: SERIF, italic: true }) + bars(28, 300, 220, 4, 14, variant ? p.paper : p.ink, 0.3) + rect(28, 370, 130, 32, variant ? p.accent2 : p.accent, { rx: 16 }) + text(93, 391, 'CALL NOW', 11, variant ? p.ink : '#fff', { anchor: 'middle', weight: 800, ls: 2 }),
      `translate(${x} ${y}) rotate(${rot}) scale(${scale})`);
    return { body: pos(440, 70, 5, 0.9, 1) + pos(130, 96, -5, 0.95, 0) };
  },
  flyer: ({ p }) => {
    const fl = (x: number, y: number, rot: number, fill: string, ink: string) => g(
      rect(0, 0, 270, 380, fill, { rx: 3, filter: 'sh' }) + rect(0, 0, 270, 120, p.accent, { rx: 3 }) + circle(220, 60, 52, p.accent2, { op: 0.85 }) + text(24, 56, 'GRAND', 26, '#fff', { weight: 800 }) + text(24, 86, 'OPENING', 26, '#fff', { weight: 800 }) +
      bars(24, 150, 210, 5, 15, ink, 0.28) + rect(24, 250, 100, 70, p.soft, { rx: 6 }) + circle(174, 285, 35, p.accent, { op: 0.85 }) + rect(24, 336, 120, 26, ink, { rx: 13 }), `translate(${x} ${y}) rotate(${rot})`);
    return { body: fl(430, 100, 7, p.paper, p.ink) + fl(150, 110, -6, p.ink, p.paper) };
  },
  brochure: ({ p }) => {
    const panel = (x: number, fill: string, inner: string) => g(rect(0, 0, 200, 400, fill, { filter: 'sh2' }) + inner, `translate(${x} 100)`);
    return {
      body: g(
        panel(0, p.ink, circle(100, 120, 60, p.accent) + circle(130, 150, 46, p.accent2, { op: 0.9 }) + text(100, 270, 'Our', 20, p.paper, { anchor: 'middle', font: SERIF, italic: true }) + text(100, 300, 'COMPANY', 22, p.paper, { anchor: 'middle', weight: 800, ls: 3 })) +
        panel(200, p.paper, text(24, 56, 'About us', 20, p.ink, { font: SERIF }) + rect(24, 70, 40, 3, p.accent) + bars(24, 100, 152, 9, 15, p.ink, 0.25) + rect(24, 262, 152, 110, p.soft, { rx: 6 })) +
        panel(400, p.accent, text(24, 56, 'Services', 20, p.paper, { font: SERIF }) + rect(24, 70, 40, 3, p.accent2) + bars(24, 100, 152, 6, 15, p.paper, 0.5) + circle(100, 300, 46, p.paper, { op: 0.25 }) + rect(24, 360, 100, 22, p.paper, { rx: 11 })),
        'translate(-0 0) rotate(-2 400 300) translate(100 -10)'),
    };
  },
  coupon: ({ p }) => {
    const cp = (x: number, y: number, rot: number, fill: string, ink: string) => g(
      rect(0, 0, 420, 170, fill, { rx: 12, filter: 'sh' }) + rect(300, 0, 2, 170, 'none', { stroke: ink, sw: 2, dash: '6 6', op: 0.5 }) + circle(301, 0, 12, p.bg1) + circle(301, 170, 12, p.bg1) +
      text(30, 62, '20% OFF', 40, ink, { weight: 800 }) + text(30, 92, 'On your next purchase', 13, ink, { op: 0.7 }) + rect(30, 114, 120, 28, p.accent, { rx: 14 }) + text(90, 133, 'CODE: SAVE20', 10, '#fff', { anchor: 'middle', weight: 700, ls: 1 }) + text(360, 96, 'GIFT', 18, p.accent, { anchor: 'middle', weight: 800, ls: 2, tf: `rotate(-90 360 90)` }),
      `translate(${x} ${y}) rotate(${rot})`);
    return { body: cp(180, 90, -5, p.paper, p.ink) + cp(220, 300, 4, p.ink, p.paper) };
  },
  banner: ({ p }) => ({
    body:
      rect(0, 430, 800, 170, p.soft, { op: 0.6 }) +
      g(rect(0, 0, 640, 280, p.accent, { rx: 6, filter: 'sh' }) + rect(0, 0, 640, 280, 'url(#gloss)', { op: 0.25 }) + circle(560, 70, 120, p.accent2, { op: 0.8 }) + circle(60, 250, 80, p.ink, { op: 0.2 }) +
        text(48, 100, 'GRAND OPENING', 18, p.paper, { ls: 8, weight: 700, op: 0.9 }) + text(48, 170, 'Everything for your', 46, p.paper, { font: SERIF, italic: true }) + text(48, 222, 'celebration.', 46, p.paper, { font: SERIF, italic: true }) + rect(48, 242, 150, 3, p.accent2) +
        [20, 320, 620].map((cx) => circle(cx, 14, 5, p.ink, { op: 0.6 }) + circle(cx, 266, 5, p.ink, { op: 0.6 })).join(''), 'translate(80 90)') +
      rect(120, 370, 8, 110, p.ink, { op: 0.8 }) + rect(672, 370, 8, 110, p.ink, { op: 0.8 }),
  }),
  standee: ({ p }) => {
    const st = (x: number, y: number, fill: string, ink: string, tilt: number) => g(
      rect(0, 0, 210, 480, fill, { rx: 6, filter: 'sh' }) + rect(-8, 480, 226, 22, p.ink, { rx: 6 }) + rect(0, 0, 210, 200, p.accent, { rx: 6 }) + circle(150, 70, 50, p.accent2, { op: 0.85 }) +
      text(22, 70, 'SALE', 38, '#fff', { weight: 800 }) + text(22, 100, 'SEASON', 12, '#fff', { ls: 5, weight: 700 }) + text(22, 256, 'Up to 50%', 28, ink, { font: SERIF, italic: true }) + bars(22, 286, 150, 5, 14, ink, 0.28) + rect(22, 400, 110, 30, ink, { rx: 15 }), `translate(${x} ${y}) rotate(${tilt})`);
    return { body: st(520, 40, p.paper, p.ink, 3) + st(210, 70, p.ink, p.paper, -3) };
  },
  signboard: ({ p }) => ({
    body:
      rect(0, 0, 800, 600, p.ink, { op: 0.12 }) + rect(0, 380, 800, 220, p.ink, { op: 0.22 }) +
      g(rect(0, 0, 640, 150, p.ink, { rx: 8, filter: 'sh' }) + rect(10, 10, 620, 130, 'none', { rx: 5, stroke: p.accent2, sw: 2, op: 0.8 }) + text(320, 82, 'SHRISHTI', 54, p.paper, { anchor: 'middle', weight: 800, ls: 8 }) + text(320, 120, 'CREATION POINT · DESIGN & PRINT', 14, p.accent2, { anchor: 'middle', ls: 6, weight: 700 }), 'translate(80 90)') +
      g(rect(0, 0, 640, 230, p.paper, { rx: 4 }) + rect(30, 40, 250, 150, p.soft, { rx: 4 }) + rect(330, 40, 280, 150, p.soft, { rx: 4 }) + rect(300, 0, 6, 230, p.ink, { op: 0.35 }), 'translate(80 270)'),
  }),
  vehicle: ({ p }) => ({
    body:
      rect(0, 410, 800, 190, p.ink, { op: 0.2 }) +
      g(path('M30 190 Q60 90 190 80 L420 80 Q520 84 570 150 L640 160 Q690 170 690 215 L690 250 L30 250Z', p.paper, { filter: 'sh' }) + rect(30, 215, 660, 28, p.accent, { op: 0.95 }) + path('M210 96 L410 96 Q480 98 520 150 L210 150Z', p.soft) +
        text(60, 205, 'SHRISHTI CREATION POINT', 18, p.ink, { weight: 800, ls: 3 }) + circle(170, 262, 38, p.ink) + circle(170, 262, 16, p.soft) + circle(540, 262, 38, p.ink) + circle(540, 262, 16, p.soft), 'translate(50 130) scale(1.05)'),
  }),
  box: ({ p }) => ({
    body:
      g(path('M0 70 L190 0 L380 70 L190 140Z', p.accent2) + path('M0 70 L190 140 L190 340 L0 270Z', p.accent) + path('M380 70 L190 140 L190 340 L380 270Z', p.ink) +
        circle(95, 205, 38, p.paper, { op: 0.9 }) + text(95, 212, 'SH', 20, p.accent, { anchor: 'middle', weight: 800 }) + bars(215, 190, 130, 3, 14, p.paper, 0.45) + text(285, 270, 'Handmade', 16, p.paper, { anchor: 'middle', font: SERIF, italic: true, tf: 'skewY(0)' }), 'translate(120 170)', 'sh') +
      g(path('M0 40 L110 0 L220 40 L110 80Z', p.paper) + path('M0 40 L110 80 L110 230 L0 190Z', p.soft) + path('M220 40 L110 80 L110 230 L220 190Z', p.accent2, { op: 0.9 }) + text(55, 150, 'SWEETS', 11, p.ink, { anchor: 'middle', weight: 800, ls: 2 }), 'translate(520 250)', 'sh2'),
  }),
  bag: ({ p }) => {
    const bagShape = (x: number, y: number, w: number, h: number, fill: string, ink: string) => g(
      path(`M${w * 0.28} 8 Q${w * 0.28} -60 ${w * 0.5} -60 Q${w * 0.72} -60 ${w * 0.72} 8`, 'none', { stroke: ink, sw: 5 }) +
      rect(0, 0, w, h, fill, { rx: 4, filter: 'sh' }) + rect(0, 0, w, 22, ink, { op: 0.12 }) + circle(w / 2, h * 0.42, 44, p.accent2, { op: 0.9 }) + circle(w / 2 + 14, h * 0.42 + 10, 30, p.accent, { op: 0.9 }) +
      text(w / 2, h * 0.78, 'SHRISHTI', 22, ink, { anchor: 'middle', weight: 800, ls: 4 }) + text(w / 2, h * 0.85, 'CREATION POINT', 9, ink, { anchor: 'middle', ls: 4, op: 0.6 }), `translate(${x} ${y})`);
    return { body: bagShape(120, 160, 270, 360, p.paper, p.ink) + bagShape(430, 220, 230, 300, p.accent, p.paper) };
  },
  label: ({ p }) => ({
    body:
      g(rect(0, 0, 150, 350, p.soft, { rx: 18, filter: 'sh' }) + rect(50, -34, 50, 44, p.ink, { rx: 8 }) + rect(0, 110, 150, 150, p.paper) + text(75, 172, 'PURE', 14, p.accent, { anchor: 'middle', weight: 800, ls: 4 }) + text(75, 200, 'Honey', 26, p.ink, { anchor: 'middle', font: SERIF, italic: true }) + bars(30, 222, 90, 2, 10, p.ink, 0.3), 'translate(160 160) rotate(-4)') +
      circle(470, 300, 130, p.paper, { filter: 'sh' }) + circle(470, 300, 112, 'none', { stroke: p.accent, sw: 3 }) + circle(470, 300, 100, p.accent, { op: 0.12 }) + text(470, 290, 'ORIGINAL', 18, p.accent, { anchor: 'middle', weight: 800, ls: 5 }) + text(470, 330, 'Quality', 34, p.ink, { anchor: 'middle', font: SERIF, italic: true }) +
      circle(640, 440, 62, p.accent2, { filter: 'sh2' }) + text(640, 448, 'NEW', 20, p.ink, { anchor: 'middle', weight: 800, ls: 2 }),
  }),
  tag: ({ p }) => {
    const tg = (x: number, y: number, rot: number, fill: string, ink: string) => g(
      `<path d="M0 50 L50 0 L200 0 Q220 0 220 20 L220 300 Q220 320 200 320 L20 320 Q0 320 0 300Z" fill="${fill}" filter="url(#sh)"/>` + circle(50, 50, 10, p.bg1) + path('M50 50 Q60 -70 150 -90', 'none', { stroke: p.accent2, sw: 3 }) +
      text(110, 150, 'HAND', 16, ink, { anchor: 'middle', weight: 800, ls: 4 }) + text(110, 190, 'made', 36, p.accent, { anchor: 'middle', font: SERIF, italic: true }) + bars(50, 230, 120, 3, 13, ink, 0.3), `translate(${x} ${y}) rotate(${rot})`);
    return { body: tg(170, 150, -8, p.paper, p.ink) + tg(430, 190, 6, p.ink, p.paper) };
  },
  book: ({ p, name }) => ({
    body:
      g(rect(0, 0, 330, 450, p.ink, { rx: 6, filter: 'sh' }) + rect(0, 0, 24, 450, '#000', { op: 0.25 }) + circle(220, 120, 80, p.accent, { op: 0.95 }) + circle(170, 170, 54, p.accent2, { op: 0.9 }) +
        text(52, 300, name.replace(/ cover.*/i, '').slice(0, 16) || 'The Story', 30, p.paper, { font: SERIF, italic: true }) + rect(52, 320, 60, 3, p.accent2) + text(52, 420, 'SHRISHTI PRESS', 10, p.paper, { ls: 4, op: 0.6, weight: 700 }), 'translate(150 80) rotate(-5)') +
      g(rect(0, 0, 300, 420, p.paper, { rx: 6, filter: 'sh' }) + rect(0, 0, 20, 420, '#000', { op: 0.1 }) + rect(40, 50, 220, 140, p.soft, { rx: 4 }) + circle(210, 100, 40, p.accent, { op: 0.8 }) + bars(40, 230, 200, 8, 16, p.ink, 0.25), 'translate(460 130) rotate(6)'),
  }),
  magazine: ({ p }) => ({
    body:
      g(rect(0, 0, 320, 430, p.paper, { rx: 3, filter: 'sh' }) + rect(0, 0, 320, 430, p.accent, { op: 0.9 }) + circle(160, 270, 130, p.accent2, { op: 0.8 }) + path('M60 430 Q160 190 260 430Z', p.ink, { op: 0.7 }) + text(160, 76, 'STUDIO', 52, p.paper, { anchor: 'middle', weight: 800, ls: 3 }) + text(160, 104, 'DESIGN · PRINT · LIFE', 9, p.paper, { anchor: 'middle', ls: 5 }) + text(30, 390, 'The Colour', 22, p.paper, { font: SERIF, italic: true }) + text(30, 412, 'Issue', 22, p.paper, { font: SERIF, italic: true }), 'translate(140 85) rotate(-5)') +
      g(rect(0, 0, 320, 430, p.paper, { rx: 3, filter: 'sh' }) + rect(26, 30, 268, 170, p.soft) + text(30, 240, 'Feature', 28, p.ink, { font: SERIF, italic: true }) + bars(30, 268, 260, 9, 15, p.ink, 0.22), 'translate(430 105) rotate(6)'),
  }),
  calendar: ({ p }) => {
    let grid = '';
    for (let r = 0; r < 5; r += 1) for (let c = 0; c < 7; c += 1) grid += text(26 + c * 40, 262 + r * 34, String(r * 7 + c + 1 > 31 ? '' : r * 7 + c + 1), 13, (c === 6 ? p.accent : p.ink), { op: c === 6 ? 1 : 0.65 });
    return {
      body: g(rect(0, 0, 320, 430, p.paper, { rx: 6, filter: 'sh' }) + rect(0, 0, 320, 190, p.accent, { rx: 6 }) + circle(240, 80, 70, p.accent2, { op: 0.9 }) + circle(70, 150, 40, p.ink, { op: 0.2 }) + text(26, 80, '2027', 36, p.paper, { font: SERIF, italic: true }) + text(26, 108, 'JANUARY', 12, p.paper, { ls: 6, weight: 700 }) + grid +
        [60, 160, 260].map((x) => rect(x - 4, -14, 8, 34, p.ink, { rx: 4 })).join(''), 'translate(250 80) rotate(-3)') + rect(90, 520, 620, 8, p.ink, { op: 0.12, rx: 4 }),
    };
  },
  notebook: ({ p }) => ({
    body:
      g(rect(0, 0, 300, 420, p.accent, { rx: 6, filter: 'sh' }) + rect(0, 0, 26, 420, p.ink, { op: 0.8 }) + [40, 90, 140, 190, 240, 290, 340, 390].map((y) => rect(6, y - 8, 14, 16, p.paper, { rx: 7, op: 0.9 })).join('') + rect(60, 60, 200, 100, p.paper, { rx: 4, op: 0.95 }) + text(160, 104, 'NOTEBOOK', 20, p.ink, { anchor: 'middle', weight: 800, ls: 4 }) + text(160, 134, 'Ideas live here', 13, p.accent, { anchor: 'middle', font: SERIF, italic: true }), 'translate(160 90) rotate(-5)') +
      g(rect(0, 0, 280, 400, p.paper, { rx: 6, filter: 'sh' }) + rect(0, 0, 22, 400, p.ink, { op: 0.08 }) + bars(50, 70, 200, 14, 22, p.ink, 0.18, 2), 'translate(450 120) rotate(7)'),
  }),
  certificate: ({ p }) => ({
    body: g(rect(0, 0, 560, 400, p.paper, { rx: 4, filter: 'sh' }) + rect(14, 14, 532, 372, 'none', { stroke: p.accent2, sw: 3 }) + rect(24, 24, 512, 352, 'none', { stroke: p.accent, sw: 1 }) +
      text(280, 100, 'CERTIFICATE', 34, p.ink, { anchor: 'middle', font: SERIF, ls: 6 }) + text(280, 128, 'OF EXCELLENCE', 12, p.accent, { anchor: 'middle', ls: 8, weight: 700 }) + text(280, 188, 'Presented to', 12, p.ink, { anchor: 'middle', op: 0.5 }) + text(280, 238, 'Aanya Sharma', 38, p.accent, { anchor: 'middle', font: SERIF, italic: true }) + rect(150, 252, 260, 1.5, p.ink, { op: 0.4 }) + bars(170, 274, 220, 2, 13, p.ink, 0.25) +
      circle(280, 340, 30, 'url(#gold)') + circle(280, 340, 22, 'none', { stroke: '#fff', sw: 1.5, op: 0.6 }) + rect(80, 346, 110, 1.5, p.ink, { op: 0.5 }) + rect(370, 346, 110, 1.5, p.ink, { op: 0.5 }), 'translate(120 100) rotate(-2)'),
  }),
  form: ({ p }) => ({
    body:
      g(rect(0, 0, 330, 440, p.paper, { rx: 4, filter: 'sh' }) + rect(0, 0, 330, 56, p.accent, { rx: 4 }) + text(24, 36, 'ADMISSION FORM', 16, p.paper, { weight: 800, ls: 3 }) +
        [0, 1, 2, 3, 4, 5, 6].map((i) => rect(24, 90 + i * 46, 282, 28, 'none', { stroke: p.ink, sw: 1, op: 0.3, rx: 3 }) + bars(32, 100 + i * 46, 100, 1, 10, p.ink, 0.3)).join('') + rect(24, 410, 110, 12, p.ink, { rx: 6, op: 0.3 }), 'translate(130 70) rotate(-4)') +
      g(rect(0, 0, 300, 400, p.soft, { rx: 4, filter: 'sh' }) + bars(24, 40, 250, 14, 24, p.ink, 0.2), 'translate(440 130) rotate(6)'),
  }),
  medical: ({ p }) => ({
    body:
      g(rect(0, 0, 340, 460, p.paper, { rx: 6, filter: 'sh' }) + rect(0, 0, 340, 8, p.accent) + path('M60 60 h24 v-24 h24 v24 h24 v24 h-24 v24 h-24 v-24 h-24z', p.accent) + text(150, 70, 'Dr. A. Sharma', 20, p.ink, { font: SERIF }) + text(150, 90, 'MBBS · General Physician', 10, p.accent, { weight: 700, ls: 1 }) +
        rect(24, 132, 292, 1.5, p.ink, { op: 0.2 }) + text(24, 170, 'Rx', 36, p.accent, { font: SERIF, italic: true }) + bars(70, 190, 230, 8, 20, p.ink, 0.2) + rect(24, 410, 292, 1.5, p.ink, { op: 0.2 }) + text(24, 436, 'Clinic hours  10 am – 6 pm', 10, p.ink, { op: 0.5 }), 'translate(150 70) rotate(-3)') +
      g(rect(0, 0, 250, 150, p.accent, { rx: 10, filter: 'sh' }) + path('M30 40 h18 v-18 h18 v18 h18 v18 h-18 v18 h-18 v-18 h-18z', p.paper) + text(30, 120, 'APPOINTMENT CARD', 11, p.paper, { weight: 800, ls: 3 }), 'translate(480 340) rotate(6)'),
  }),
  social: ({ p, name }) => ({
    body:
      g(rect(0, 0, 400, 400, p.accent, { rx: 10, filter: 'sh' }) + circle(320, 80, 110, p.accent2, { op: 0.85 }) + circle(60, 360, 90, p.ink, { op: 0.18 }) + text(36, 120, name.toUpperCase().slice(0, 12), 16, p.paper, { ls: 6, weight: 700 }) + text(36, 200, 'Make it', 54, p.paper, { font: SERIF, italic: true }) + text(36, 262, 'unforgettable', 54, p.paper, { font: SERIF, italic: true }) + rect(36, 300, 130, 34, p.paper, { rx: 17 }) + text(101, 322, 'LEARN MORE', 11, p.accent, { anchor: 'middle', weight: 800, ls: 2 }), 'translate(110 90) rotate(-4)') +
      g(rect(0, 0, 360, 360, p.paper, { rx: 10, filter: 'sh' }) + circle(180, 130, 70, p.accent2, { op: 0.8 }) + bars(40, 250, 280, 4, 16, p.ink, 0.3), 'translate(380 210) rotate(5)'),
  }),
  story: ({ p }) => ({
    body:
      g(rect(0, 0, 232, 460, p.ink, { rx: 36, filter: 'sh' }) + rect(10, 10, 212, 440, p.accent, { rx: 28 }) + circle(160, 110, 80, p.accent2, { op: 0.85 }) + rect(24, 24, 184, 5, p.paper, { rx: 3, op: 0.6 }) + text(30, 260, 'Festive', 42, p.paper, { font: SERIF, italic: true }) + text(30, 304, 'Sale', 42, p.paper, { font: SERIF, italic: true }) + rect(30, 340, 110, 30, p.paper, { rx: 15 }) + text(85, 360, 'SWIPE UP', 10, p.accent, { anchor: 'middle', weight: 800, ls: 2 }), 'translate(160 70) rotate(-5)') +
      g(rect(0, 0, 232, 460, p.ink, { rx: 36, filter: 'sh' }) + rect(10, 10, 212, 440, p.paper, { rx: 28 }) + rect(24, 40, 184, 190, p.soft, { rx: 14 }) + circle(116, 120, 40, p.accent, { op: 0.85 }) + bars(30, 260, 170, 5, 16, p.ink, 0.25), 'translate(420 100) rotate(5)'),
  }),
  logo: ({ p }) => ({
    body: g(rect(0, 0, 420, 420, p.paper, { rx: 18, filter: 'sh' }) + circle(210, 170, 84, p.accent) + circle(244, 190, 66, p.accent2, { op: 0.92 }) + text(210, 190, 'S', 96, p.paper, { anchor: 'middle', font: SERIF, italic: true, op: 0.95 }) + text(210, 330, 'SHRISHTI', 30, p.ink, { anchor: 'middle', weight: 800, ls: 8 }) + text(210, 358, 'CREATION POINT', 11, p.accent, { anchor: 'middle', ls: 7, weight: 700 }), 'translate(190 90) rotate(-3)'),
  }),
  brand: ({ p }) => ({
    body:
      g(rect(0, 0, 520, 380, p.paper, { rx: 12, filter: 'sh' }) + circle(110, 110, 56, p.accent) + circle(140, 126, 42, p.accent2, { op: 0.9 }) + text(210, 110, 'BRAND', 26, p.ink, { weight: 800, ls: 6 }) + text(210, 136, 'GUIDELINES', 12, p.accent, { ls: 6, weight: 700 }) +
        [p.accent, p.accent2, p.ink, p.soft, p.bg2].map((c, i) => rect(40 + i * 92, 220, 80, 80, c, { rx: 8, stroke: '#0001' })).join('') + text(40, 340, 'Aa', 40, p.ink, { font: SERIF, italic: true }) + text(110, 340, 'Typography', 11, p.ink, { op: 0.55, ls: 3 }), 'translate(140 70) rotate(-3)') +
      g(rect(0, 0, 230, 140, p.ink, { rx: 10, filter: 'sh' }) + circle(50, 50, 24, p.accent) + circle(66, 56, 18, p.accent2, { op: 0.9 }) + text(24, 118, 'SHRISHTI', 15, p.paper, { weight: 800, ls: 4 }), 'translate(520 380) rotate(7)'),
  }),
  festival: ({ p }) => {
    let rays = '';
    for (let i = 0; i < 16; i += 1) rays += `<path d="M0 0 L16 -120 L-16 -120Z" fill="${p.accent2}" opacity=".16" transform="rotate(${i * 22.5})"/>`;
    return {
      dark: true,
      body: g(rect(0, 0, 340, 460, p.accent, { rx: 6, filter: 'sh' }) + g(rays, 'translate(170 230)') + circle(170, 230, 92, p.accent2, { op: 0.14 }) +
        bloom(170, 230, 70, 14, p.accent2, p.accent) + bloom(170, 230, 36, 10, p.paper, p.accent2, 0.9) + text(170, 78, 'Happy', 20, p.paper, { anchor: 'middle', font: SERIF, italic: true }) + text(170, 118, 'FESTIVAL', 34, p.paper, { anchor: 'middle', weight: 800, ls: 6 }) + text(170, 396, 'Wishing you light, joy &', 12, p.paper, { anchor: 'middle', op: 0.85 }) + text(170, 414, 'prosperity', 12, p.paper, { anchor: 'middle', op: 0.85 }) + rect(110, 428, 120, 2, p.accent2) +
        [60, 280].map((x) => `<path d="M${x - 16} 430 q16 -26 32 0z" fill="${p.accent2}"/>` + circle(x, 410, 6, '#fff7c2', { op: 0.95 })).join(''), 'translate(230 70) rotate(-2)'),
    };
  },
  print: ({ p }) => ({
    body:
      [0, 1, 2, 3, 4, 5].map((i) => rect(0, 0, 330, 430, i % 2 ? p.paper : '#fff', { rx: 3, filter: i === 5 ? 'sh' : 'sh2', tf: `translate(${300 - i * 6} ${90 - i * 5}) rotate(${-9 + i * 3})` })).join('') +
      g(rect(0, 0, 330, 430, p.paper, { rx: 3 }) + circle(90, 100, 46, '#00AEEF', { op: 0.88 }) + circle(150, 100, 46, '#EC008C', { op: 0.82 }) + circle(120, 140, 46, '#FFF200', { op: 0.82 }) + circle(120, 100, 12, p.ink, { op: 0.5 }) + bars(34, 230, 260, 7, 18, p.ink, 0.2) + [p.accent, p.accent2, p.ink, p.soft].map((c, i) => rect(34 + i * 72, 370, 60, 28, c, { rx: 4 })).join(''), 'translate(335 70) rotate(0)'),
  }),
  merch: ({ p }) => ({
    body:
      g(path('M60 0 L130 24 Q170 44 210 24 L280 0 L350 60 L304 100 L280 82 L280 330 L60 330 L60 82 L36 100 L-10 60Z', p.paper, { filter: 'sh' }) + circle(170, 170, 62, p.accent) + circle(196, 186, 46, p.accent2, { op: 0.9 }) + text(170, 280, 'CREATE', 20, p.ink, { anchor: 'middle', weight: 800, ls: 6 }), 'translate(90 120) rotate(-5)') +
      g(rect(0, 0, 190, 200, p.paper, { rx: 20, filter: 'sh' }) + `<path d="M190 40 q64 0 64 60 q0 60 -64 60" fill="none" stroke="${p.paper}" stroke-width="22"/>` + rect(0, 0, 190, 200, 'url(#gloss)', { rx: 20, op: 0.5 }) + circle(95, 100, 44, p.accent) + circle(112, 110, 32, p.accent2, { op: 0.9 }), 'translate(470 270) rotate(4)'),
  }),
  shopfront: ({ p }) => ({
    body:
      rect(0, 0, 800, 600, p.ink, { op: 0.16 }) + rect(0, 440, 800, 160, p.ink, { op: 0.3 }) +
      g(rect(0, 0, 680, 130, p.accent, { rx: 6, filter: 'sh' }) + rect(0, 0, 680, 130, 'url(#gloss)', { op: 0.25 }) + text(340, 80, 'SHRISHTI CREATION POINT', 40, p.paper, { anchor: 'middle', weight: 800, ls: 4 }) + text(340, 112, 'DESIGN · PRINT · CREATE', 13, p.accent2, { anchor: 'middle', ls: 10, weight: 700 }), 'translate(60 80)') +
      g(rect(0, 0, 680, 270, p.paper, { rx: 2 }) + rect(24, 24, 290, 222, p.soft) + rect(366, 24, 290, 222, p.soft) + rect(330, 0, 20, 270, p.ink, { op: 0.4 }) + circle(170, 120, 40, p.accent, { op: 0.8 }) + rect(400, 60, 220, 120, p.accent2, { op: 0.7, rx: 6 }), 'translate(60 220)') +
      [100, 700].map((x) => circle(x, 60, 8, '#fff7c2', { op: 0.95 })).join(''),
  }),
  greeting: ({ p }) => ({
    body:
      g(rect(0, 0, 300, 400, p.accent, { rx: 6, filter: 'sh' }) + bloom(150, 150, 76, 14, p.accent2, p.paper) + bloom(150, 150, 38, 10, p.paper, p.accent, 0.9) + text(150, 300, 'With best wishes', 20, p.paper, { anchor: 'middle', font: SERIF, italic: true }) + bars(80, 326, 140, 2, 12, p.paper, 0.45), 'translate(120 100) rotate(-6)') +
      g(rect(0, 0, 300, 400, p.paper, { rx: 6, filter: 'sh' }) + bloom(150, 130, 54, 12, p.accent, p.accent2, 0.9) + text(150, 260, 'Thank you', 30, p.accent, { anchor: 'middle', font: SERIF, italic: true }) + bars(70, 290, 160, 3, 13, p.ink, 0.25), 'translate(400 90) rotate(5)'),
  }),
  presentation: ({ p }) => ({
    body:
      g(rect(0, 0, 560, 340, p.ink, { rx: 10, filter: 'sh' }) + rect(10, 10, 540, 320, p.paper, { rx: 6 }) + rect(10, 10, 220, 320, p.accent, { rx: 6 }) + circle(120, 110, 52, p.accent2, { op: 0.9 }) + text(30, 250, 'Company', 20, p.paper, { font: SERIF, italic: true }) + text(30, 278, 'PROFILE', 22, p.paper, { weight: 800, ls: 3 }) + bars(260, 60, 260, 8, 20, p.ink, 0.22) + rect(260, 240, 120, 60, p.soft, { rx: 6 }) + rect(400, 240, 120, 60, p.soft, { rx: 6 }), 'translate(120 100) rotate(-3)') +
      rect(380, 450, 60, 22, p.ink, { op: 0.35, rx: 4 }),
  }),
  newspaper: ({ p }) => ({
    body: g(rect(0, 0, 420, 480, p.paper, { rx: 3, filter: 'sh' }) + text(210, 56, 'THE DAILY', 38, p.ink, { anchor: 'middle', font: SERIF, weight: 800 }) + rect(24, 70, 372, 2, p.ink) +
      rect(24, 90, 180, 130, p.soft) + bars(216, 94, 180, 7, 17, p.ink, 0.28) + bars(24, 238, 180, 8, 16, p.ink, 0.22) + bars(216, 238, 180, 8, 16, p.ink, 0.22) + rect(24, 380, 372, 70, p.accent, { op: 0.9 }) + text(40, 424, 'ADVERTISEMENT', 20, p.paper, { weight: 800, ls: 4 }), 'translate(190 70) rotate(-4)'),
  }),
  photo: ({ p }) => ({
    body:
      path('M0 600 L0 380 Q200 250 400 340 Q600 430 800 300 L800 600Z', p.accent, { op: 0.85 }) + path('M0 600 L0 470 Q260 360 460 450 Q640 520 800 420 L800 600Z', p.ink, { op: 0.45 }) + circle(590, 150, 70, p.accent2, { op: 0.95 }) + circle(590, 150, 110, p.accent2, { op: 0.2 }),
  }),
};

/* ------------------------------------------------------------------ keyword routing */

const RULES: Array<[RegExp, MockupKind]> = [
  [/logo|monogram|mark\b|emblem/, 'logo'],
  [/brand (identity|guideline)|identity design|guideline/, 'brand'],
  [/digital (wedding )?invit|e-?invite|whatsapp invit/, 'digital-invite'],
  [/envelope/, 'envelope'],
  [/id card|identity card|lanyard/, 'id-card'],
  [/certificate/, 'certificate'],
  [/prescription|appointment card|hospital|medical|medicine|patient|health/, 'medical'],
  [/mark ?sheet|admission form|forms?$|office forms|worksheet|question paper|examination/, 'form'],
  [/bill book|invoice|receipt|quotation|cash memo/, 'billbook'],
  [/stamp/, 'stamp'],
  [/letterhead|stationery|notepad|folder/, 'stationery'],
  [/business card|visiting card|loyalty card|appointment/, 'card'],
  [/coupon|promotional card/, 'coupon'],
  [/brochure|booklet|prospectus|leaflet|pamphlet|catalogue|manual/, 'brochure'],
  [/flyer/, 'flyer'],
  [/roll-?up|x-banner|standee/, 'standee'],
  [/vehicle|car wrap/, 'vehicle'],
  [/signage|signboard|sign board|direction board|sunboard|promotional board|hoarding/, 'signboard'],
  [/storefront|shop front|shop-front|shopfront/, 'shopfront'],
  [/banner|flex|vinyl|backdrop|large format/, 'banner'],
  [/sweet box|box|packaging sleeve|packaging/, 'box'],
  [/bag/, 'bag'],
  [/bottle label|label|sticker|barcode/, 'label'],
  [/hang tag|tag\b/, 'tag'],
  [/magazine/, 'magazine'],
  [/newspaper/, 'newspaper'],
  [/calendar/, 'calendar'],
  [/notebook|diary/, 'notebook'],
  [/book|e-book|ebook|educational|school/, 'book'],
  [/story|stories|thumbnail|status/, 'story'],
  [/social|instagram|facebook|youtube|post\b|posts\b|advertisement|campaign|creative/, 'social'],
  [/presentation|company profile|slide/, 'presentation'],
  [/diwali|holi|eid|christmas|new year|independence|republic|raksha|navratri|ganesh|durga|festival|festive|diya/, 'festival'],
  [/greeting|thank you|thanks/, 'greeting'],
  [/mug|t-?shirt|cap\b|merch|gift/, 'merch'],
  [/wedding|invitation|invite|engagement|reception|save the date|ceremony|baby shower|naming|housewarming|anniversary|birthday|itinerary|welcome board/, 'invite'],
  [/poster|promotion|offer|sale/, 'poster'],
  [/offset|digital printing|screen printing|colour|multi-colour|photocop|black and white|printing/, 'print'],
  [/photo|portrait|illustration|food|flowers?|sweets|floral/, 'photo'],
];

export function mockupKindFor(description: string, fallback: MockupKind = 'poster'): MockupKind {
  const text = description.toLowerCase();
  for (const [pattern, kind] of RULES) if (pattern.test(text)) return kind;
  return fallback;
}

const CATEGORY_FALLBACK: Record<string, MockupKind> = {
  weddings: 'invite', business: 'card', marketing: 'poster', outdoor: 'banner', packaging: 'box', publishing: 'book',
  education: 'certificate', medical: 'medical', digital: 'social', festivals: 'festival', printing: 'print', custom: 'merch',
};
const CATEGORY_PALETTE: Record<string, string> = {
  weddings: 'coral', business: 'navy', marketing: 'ruby', outdoor: 'teal', packaging: 'gold', publishing: 'plum',
  education: 'emerald', medical: 'teal', digital: 'coral', festivals: 'ruby', printing: 'slate', custom: 'plum',
};

export type MockupOptions = { kind?: MockupKind; palette?: string; width?: number; height?: number; title?: string };

export function renderMockup(description: string, options: MockupOptions = {}): string {
  const kind = options.kind ?? mockupKindFor(description);
  const seed = hash(description);
  const paletteKey = options.palette && PALETTES[options.palette] ? options.palette : PALETTE_ORDER[seed % PALETTE_ORDER.length];
  const p = PALETTES[paletteKey];
  const out = SCENES[kind]({ p, name: options.title ?? description.split(/[.,]/)[0], seed });
  return scene(options.width ?? 800, options.height ?? 600, p, out.body, out.dark);
}

export function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function mockupDataUri(description: string, options: MockupOptions = {}): string {
  // Real studio work instead of a drawn placeholder (see realDesigns.ts).
  return realDesignFor(description, options.title);
}

/** The drawn SVG placeholder, kept only for tools that need an offline picture. */
export function drawnMockupDataUri(description: string, options: MockupOptions = {}): string {
  return svgToDataUri(renderMockup(description, options));
}

/** A catalogue product: routed by the product name first, then by its category. */
export function productMockup(name: string, categoryId: string): string {
  const kind = mockupKindFor(name, CATEGORY_FALLBACK[categoryId] ?? 'poster');
  const palette = CATEGORY_PALETTE[categoryId] ?? PALETTE_ORDER[hash(name) % PALETTE_ORDER.length];
  return mockupDataUri(`${categoryId}:${name}`, { kind, palette, title: name });
}

/* ------------------------------------------------------------------ real template previews */

export type PreviewElement = {
  kind: 'text' | 'shape' | 'image';
  left: number;
  top: number;
  width?: number;
  height?: number;
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  fontStyle?: string;
  textAlign?: 'left' | 'center' | 'right';
  lineHeight?: number;
  charSpacing?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  radius?: number;
  rx?: number;
  role?: 'logo' | 'photo';
  angle?: number;
};

function wrap(textValue: string, width: number | undefined, size: number): string[] {
  const out: string[] = [];
  for (const raw of textValue.split('\n')) {
    if (!width) {
      out.push(raw);
      continue;
    }
    const maxChars = Math.max(4, Math.floor(width / (size * 0.52)));
    let line = '';
    for (const word of raw.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (next.length > maxChars && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

/**
 * Renders a real template (its actual elements) as a flat, print-style preview on a soft backdrop.
 * What the gallery shows is therefore exactly what the editor opens.
 */
export function renderTemplatePreview(canvasWidth: number, canvasHeight: number, background: string, elements: PreviewElement[], palette = 'coral'): string {
  const p = PALETTES[palette] ?? PALETTES.coral;
  const pad = Math.round(Math.max(canvasWidth, canvasHeight) * 0.07);
  const W = canvasWidth + pad * 2;
  const H = canvasHeight + pad * 2;
  let body = '';
  for (const el of elements) {
    const x = el.left;
    const y = el.top;
    if (el.kind === 'shape') {
      const stroke = el.stroke ? ` stroke="${el.stroke}" stroke-width="${el.strokeWidth ?? 1}"` : '';
      if (el.radius) body += `<circle cx="${n(x + el.radius)}" cy="${n(y + el.radius)}" r="${el.radius}" fill="${el.fill ?? '#000'}"${stroke}/>`;
      else body += `<rect x="${n(x)}" y="${n(y)}" width="${el.width ?? 0}" height="${el.height ?? 0}" fill="${el.fill ?? '#000'}"${el.rx ? ` rx="${el.rx}"` : ''}${stroke}/>`;
    } else if (el.kind === 'text') {
      const size = el.fontSize ?? 16;
      const lh = (el.lineHeight ?? 1.16) * size;
      const family = /serif/i.test(el.fontFamily ?? '') || /georgia/i.test(el.fontFamily ?? '') ? SERIF : SANS;
      const lines = wrap(el.text ?? '', el.width, size);
      const ls = el.charSpacing ? (el.charSpacing / 1000) * size : 0;
      const anchor = el.textAlign === 'center' ? 'middle' : el.textAlign === 'right' ? 'end' : 'start';
      const ax = el.textAlign === 'center' ? x + (el.width ?? 0) / 2 : el.textAlign === 'right' ? x + (el.width ?? 0) : x;
      body += lines
        .map((line, i) => `<text x="${n(ax)}" y="${n(y + size * 0.88 + i * lh)}" font-size="${size}" fill="${el.fill ?? '#1e2024'}" font-family="${family}"${el.fontWeight && el.fontWeight !== 'normal' ? ` font-weight="${/^\d+$/.test(el.fontWeight) ? el.fontWeight : 700}"` : ''}${el.fontStyle === 'italic' ? ' font-style="italic"' : ''}${ls ? ` letter-spacing="${n(ls)}"` : ''} text-anchor="${anchor}">${esc(line)}</text>`)
        .join('');
    } else {
      const w = el.width ?? 90;
      const h = el.height ?? 90;
      const art = el.role === 'logo' ? 'logo' : 'photo';
      const inner = renderMockup(art === 'logo' ? 'logo monogram' : 'floral photo', { kind: art === 'logo' ? 'logo' : 'photo', palette, width: 400, height: 300 });
      body += `<image x="${n(x)}" y="${n(y)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" href="${svgToDataUri(inner)}"/>`;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice">${DEFS(p)}
<rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" filter="url(#grain)"/><rect width="${W}" height="${H}" fill="url(#vig)"/>
<g transform="translate(${pad} ${pad})"><rect x="0" y="0" width="${canvasWidth}" height="${canvasHeight}" fill="${background}" filter="url(#sh)"/>
<svg x="0" y="0" width="${canvasWidth}" height="${canvasHeight}" viewBox="0 0 ${canvasWidth} ${canvasHeight}" overflow="hidden">${body}</svg></g></svg>`;
  return svg;
}
