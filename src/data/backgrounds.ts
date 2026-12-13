/**
 * Built-in page backgrounds and ornamental frames, inspired by Indian decorative traditions
 * (mehrab arches, mandalas, paisley, jali lattice, lotus, parchment). Every one is generated in
 * code as SVG, so there are no licensing concerns and each one can be recoloured with a palette.
 */

export type Palette = { id: string; name: string; bg1: string; bg2: string; ink: string; accent: string; light: string };

export const PALETTES: Palette[] = [
  { id: 'royal', name: 'Royal maroon', bg1: '#5a0f24', bg2: '#8a1c3a', ink: '#e6c27a', accent: '#ffd98a', light: '#fff1d6' },
  { id: 'saffron', name: 'Saffron', bg1: '#ffcf8a', bg2: '#ff9f3d', ink: '#a8321a', accent: '#e42b52', light: '#fff6e5' },
  { id: 'peacock', name: 'Peacock teal', bg1: '#0e5a6a', bg2: '#073a47', ink: '#e6c27a', accent: '#3fd1c4', light: '#e6fbff' },
  { id: 'blush', name: 'Blush rose', bg1: '#fde6ec', bg2: '#f6c3d0', ink: '#b0305a', accent: '#e0457b', light: '#ffffff' },
  { id: 'indigo', name: 'Indigo & gold', bg1: '#16243f', bg2: '#2c4a85', ink: '#e6c27a', accent: '#ffb703', light: '#eef3ff' },
  { id: 'ivory', name: 'Ivory', bg1: '#fbf4ec', bg2: '#ecd9bf', ink: '#b98a3e', accent: '#8a1c3a', light: '#ffffff' },
];

export type Backdrop = { id: string; label: string; render: (w: number, h: number, p: Palette) => string };
const f = (n: number) => Number(n.toFixed(1));
const rad = (d: number) => (d * Math.PI) / 180;

const petalRing = (cx: number, cy: number, n: number, rx: number, ry: number, off: number, fill: string, opacity = 1, startAngle = 0) =>
  Array.from({ length: n }, (_, i) => `<ellipse cx="${f(cx)}" cy="${f(cy - off)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" opacity="${opacity}" transform="rotate(${f(startAngle + (360 / n) * i)} ${f(cx)} ${f(cy)})"/>`).join('');

const mandala = (cx: number, cy: number, r: number, p: Palette, opacity = 1) =>
  `<g opacity="${opacity}">` +
  petalRing(cx, cy, 24, r * 0.05, r * 0.12, r * 0.9, p.ink, 0.9) +
  `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.82)}" fill="none" stroke="${p.ink}" stroke-width="${f(Math.max(1, r * 0.012))}"/>` +
  petalRing(cx, cy, 16, r * 0.08, r * 0.2, r * 0.62, p.accent, 0.85) +
  `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.5)}" fill="none" stroke="${p.ink}" stroke-width="${f(Math.max(1, r * 0.012))}" stroke-dasharray="${f(r * 0.03)} ${f(r * 0.05)}"/>` +
  petalRing(cx, cy, 12, r * 0.07, r * 0.16, r * 0.34, p.ink, 0.9) +
  petalRing(cx, cy, 8, r * 0.05, r * 0.1, r * 0.17, p.accent, 0.9) +
  `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.06)}" fill="${p.ink}"/></g>`;

const base = (w: number, h: number, p: Palette, extra = '', defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.bg1}"/><stop offset="1" stop-color="${p.bg2}"/></linearGradient>${defs}</defs><rect width="${w}" height="${h}" fill="url(#bg)"/>${extra}</svg>`;

const frameLines = (w: number, h: number, p: Palette, inset = 18) =>
  `<rect x="${inset}" y="${inset}" width="${w - inset * 2}" height="${h - inset * 2}" fill="none" stroke="${p.ink}" stroke-width="2"/><rect x="${inset + 7}" y="${inset + 7}" width="${w - inset * 2 - 14}" height="${h - inset * 2 - 14}" fill="none" stroke="${p.ink}" stroke-width="0.8"/>`;

const archPath = (x: number, top: number, w: number, bottom: number) => {
  const r = w / 2;
  return `M${f(x)} ${f(bottom)} V${f(top + r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(top + r)} V${f(bottom)}Z`;
};

export const BACKDROPS: Backdrop[] = [
  {
    id: 'parchment', label: 'Vintage parchment',
    render: (w, h, p) => base(w, h, p,
      `<rect width="${w}" height="${h}" filter="url(#grain)" opacity="0.5"/><rect width="${w}" height="${h}" fill="url(#vig)"/>${frameLines(w, h, p, 22)}`,
      `<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 ${0.45} 0 0 0 0 ${0.3} 0 0 0 0 ${0.15} 0 0 0 0.55 0"/></filter><radialGradient id="vig" cx="0.5" cy="0.5" r="0.75"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.28"/></radialGradient>`),
  },
  {
    id: 'mehrab-arch', label: 'Mehrab arch panel',
    render: (w, h, p) => {
      const m = w * 0.09; const aw = w - m * 2; const top = h * 0.05; const bottom = h - m;
      const dots = archPath(m, top, aw, bottom);
      const inner = archPath(m + 26, top + 26, aw - 52, bottom - 26);
      const crown = petalRing(w / 2, top + aw / 2, 18, 9, 22, aw / 2 + 4, p.accent, 0.95, -85).split('</ellipse>').join('');
      return base(w, h, p,
        `<path d="${dots}" fill="${p.ink}" opacity="0.95"/><path d="${dots}" fill="none" stroke="${p.accent}" stroke-width="8" stroke-dasharray="1 15" stroke-linecap="round" transform="translate(0 0)" opacity="0.9"/><path d="${archPath(m + 12, top + 12, aw - 24, bottom - 12)}" fill="${p.accent}" opacity="0.9"/><path d="${inner}" fill="${p.light}"/><path d="${archPath(m + 34, top + 34, aw - 68, bottom - 34)}" fill="none" stroke="${p.ink}" stroke-width="1.5"/>${petalRing(w / 2, top + 18, 9, 6, 15, 0, p.bg2, 0.9, -80)}<circle cx="${f(w / 2)}" cy="${f(top + 18)}" r="6" fill="${p.accent}"/>${crown ? '' : ''}`);
    },
  },
  {
    id: 'mandala-corners', label: 'Mandala corners',
    render: (w, h, p) => {
      const r = Math.min(w, h) * 0.34;
      return base(w, h, p, `${mandala(0, 0, r, p, 0.9)}${mandala(w, 0, r, p, 0.9)}${mandala(0, h, r, p, 0.9)}${mandala(w, h, r, p, 0.9)}${frameLines(w, h, p, 16)}`);
    },
  },
  {
    id: 'paisley-pattern', label: 'Paisley pattern',
    render: (w, h, p) => {
      const tile = Math.max(70, Math.round(Math.min(w, h) / 6));
      const paisley = (rot: number, cx: number, cy: number, s: number) => `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${s})"><path fill="${p.ink}" opacity="0.5" fill-rule="evenodd" d="M0 -40 C28 -26 38 6 22 28 C8 44 -18 42 -26 24 C-31 10 -20 -2 -8 3 C2 7 3 20 -6 22 C-12 23 -16 17 -12 13 C-19 14 -19 26 -9 28 C6 30 17 18 14 4 C12 -8 6 -22 0 -40Z"/><circle cx="12" cy="-4" r="3" fill="${p.bg1}"/></g>`;
      const defs = `<pattern id="pz" width="${tile}" height="${tile}" patternUnits="userSpaceOnUse">${paisley(20, tile * 0.3, tile * 0.45, tile / 120)}${paisley(200, tile * 0.78, tile * 0.6, tile / 130)}<circle cx="${tile * 0.6}" cy="${tile * 0.2}" r="${tile * 0.025}" fill="${p.ink}" opacity="0.6"/></pattern>`;
      return base(w, h, p, `<rect width="${w}" height="${h}" fill="url(#pz)"/>`, defs);
    },
  },
  {
    id: 'mandala-radial', label: 'Grand mandala',
    render: (w, h, p) => base(w, h, p, `${mandala(w / 2, h / 2, Math.max(w, h) * 0.62, p, 0.55)}${mandala(w / 2, h / 2, Math.min(w, h) * 0.3, p, 0.9)}`),
  },
  {
    id: 'lotus-border', label: 'Lotus border',
    render: (w, h, p) => {
      const lotus = (cx: number, cy: number, s: number, flip = 1) => `<g transform="translate(${cx} ${cy}) scale(${s} ${s * flip})">${[-70, -40, -15, 15, 40, 70].map((a) => `<ellipse cx="0" cy="-34" rx="10" ry="32" fill="${p.accent}" opacity="0.85" transform="rotate(${a})"/>`).join('')}<ellipse cx="0" cy="-34" rx="11" ry="34" fill="${p.ink}" opacity="0.9"/></g>`;
      return base(w, h, p, `${[0.18, 0.5, 0.82].map((x) => lotus(w * x, h - 10, w / 650 + 0.5)).join('')}${[0.3, 0.7].map((x) => lotus(w * x, 10, w / 800 + 0.4, -1)).join('')}${frameLines(w, h, p, 14)}`);
    },
  },
  {
    id: 'ornate-frame', label: 'Ornate frame',
    render: (w, h, p) => {
      const corner = (x: number, y: number, sx: number, sy: number) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><path d="M0 70 C0 30 30 0 70 0" fill="none" stroke="${p.ink}" stroke-width="5"/><path d="M12 70 C12 38 38 12 70 12" fill="none" stroke="${p.accent}" stroke-width="2.5"/><circle cx="22" cy="22" r="9" fill="${p.ink}"/><circle cx="22" cy="22" r="4" fill="${p.bg1}"/>${petalRing(40, 40, 8, 4, 10, 18, p.accent, 0.9)}</g>`;
      return base(w, h, p, `${frameLines(w, h, p, 26)}${corner(14, 14, 1, 1)}${corner(w - 14, 14, -1, 1)}${corner(14, h - 14, 1, -1)}${corner(w - 14, h - 14, -1, -1)}`);
    },
  },
  {
    id: 'temple-skyline', label: 'Temple skyline',
    render: (w, h, p) => {
      const y = h * 0.78; const u = w / 10;
      const dome = (cx: number, base0: number, r: number) => `<path d="M${f(cx - r)} ${f(base0)} A${f(r)} ${f(r)} 0 0 1 ${f(cx + r)} ${f(base0)}Z"/><rect x="${f(cx - 1.5)}" y="${f(base0 - r - r * 0.5)}" width="3" height="${f(r * 0.5)}"/>`;
      const tower = (cx: number, hh: number) => `<rect x="${f(cx - u * 0.2)}" y="${f(y - hh)}" width="${f(u * 0.4)}" height="${f(hh + h)}"/><path d="M${f(cx - u * 0.3)} ${f(y - hh)} L${f(cx)} ${f(y - hh - u * 0.7)} L${f(cx + u * 0.3)} ${f(y - hh)}Z"/>`;
      return base(w, h, p, `<g fill="${p.ink}" opacity="0.55"><rect x="0" y="${f(y)}" width="${w}" height="${h - y}"/>${tower(u * 0.8, u * 1.6)}${tower(u * 9.2, u * 1.6)}<rect x="${f(u * 3)}" y="${f(y - u * 1.1)}" width="${f(u * 4)}" height="${f(u * 1.1)}"/>${dome(w / 2, y - u * 1.1, u * 1.4)}${dome(u * 3.4, y - u * 1.1, u * 0.5)}${dome(u * 6.6, y - u * 1.1, u * 0.5)}${[1.6, 2.2].map((k) => `<path d="M${f(u * k * 1.2)} ${f(y)} V${f(y - u * 0.5)} A${f(u * 0.25)} ${f(u * 0.25)} 0 0 1 ${f(u * k * 1.2 + u * 0.5)} ${f(y - u * 0.5)} V${f(y)}Z" fill="${p.bg1}"/>`).join('')}</g>${petalRing(w / 2, y * 0.35, 12, 4, 10, 26, p.accent, 0.5)}<circle cx="${f(w / 2)}" cy="${f(y * 0.35)}" r="14" fill="${p.accent}" opacity="0.55"/>`);
    },
  },
  {
    id: 'jali-lattice', label: 'Jali lattice',
    render: (w, h, p) => {
      const t = Math.max(48, Math.round(Math.min(w, h) / 9));
      const defs = `<pattern id="jl" width="${t}" height="${t}" patternUnits="userSpaceOnUse"><path d="M${t / 2} 0 L${t} ${t / 2} L${t / 2} ${t} L0 ${t / 2}Z" fill="none" stroke="${p.ink}" stroke-width="1.6" opacity="0.7"/><circle cx="${t / 2}" cy="${t / 2}" r="${t * 0.14}" fill="none" stroke="${p.ink}" stroke-width="1.4" opacity="0.7"/><circle cx="0" cy="0" r="${t * 0.06}" fill="${p.accent}" opacity="0.8"/><circle cx="${t}" cy="0" r="${t * 0.06}" fill="${p.accent}" opacity="0.8"/><circle cx="0" cy="${t}" r="${t * 0.06}" fill="${p.accent}" opacity="0.8"/><circle cx="${t}" cy="${t}" r="${t * 0.06}" fill="${p.accent}" opacity="0.8"/></pattern>`;
      return base(w, h, p, `<rect width="${w}" height="${h}" fill="url(#jl)"/>`, defs);
    },
  },
  {
    id: 'marigold-garlands', label: 'Marigold garlands',
    render: (w, h, p) => {
      const row = (y: number, dir: number) => Array.from({ length: 11 }, (_, i) => {
        const x = (w / 10) * i; const yy = y + dir * Math.sin((i / 10) * Math.PI) * 26;
        return `<circle cx="${f(x)}" cy="${f(yy)}" r="${f(w / 40)}" fill="${i % 2 ? p.accent : p.ink}"/><circle cx="${f(x)}" cy="${f(yy)}" r="${f(w / 110)}" fill="${p.bg1}" opacity="0.5"/>`;
      }).join('');
      return base(w, h, p, `<path d="M0 30 Q${w / 2} 90 ${w} 30" fill="none" stroke="${p.ink}" stroke-width="2" opacity="0.7"/>${row(30, 1)}${row(h - 40, -1)}${frameLines(w, h, p, 60)}`);
    },
  },
  {
    id: 'rangoli-dots', label: 'Rangoli dots',
    render: (w, h, p) => {
      const t = Math.max(34, Math.round(Math.min(w, h) / 12));
      const defs = `<pattern id="rd" width="${t}" height="${t}" patternUnits="userSpaceOnUse"><circle cx="${t / 2}" cy="${t / 2}" r="${t * 0.08}" fill="${p.ink}" opacity="0.8"/><path d="M0 ${t / 2} L${t / 2} 0 L${t} ${t / 2} L${t / 2} ${t}Z" fill="none" stroke="${p.accent}" stroke-width="1" opacity="0.45"/></pattern>`;
      return base(w, h, p, `<rect width="${w}" height="${h}" fill="url(#rd)"/>${mandala(w / 2, h / 2, Math.min(w, h) * 0.26, p, 0.95)}`, defs);
    },
  },
  {
    id: 'border-bands', label: 'Kalamkari border bands',
    render: (w, h, p) => {
      const band = (x: number) => `<rect x="${x}" y="0" width="34" height="${h}" fill="${p.ink}" opacity="0.28"/>${Array.from({ length: Math.ceil(h / 40) }, (_, i) => `<g transform="translate(${x + 17} ${20 + i * 40})">${petalRing(0, 0, 6, 3, 8, 8, p.accent, 0.9)}<circle r="3.5" fill="${p.ink}"/></g>`).join('')}`;
      return base(w, h, p, `${band(16)}${band(w - 50)}<rect x="0" y="0" width="${w}" height="10" fill="${p.ink}" opacity="0.7"/><rect x="0" y="${h - 10}" width="${w}" height="10" fill="${p.ink}" opacity="0.7"/>`);
    },
  },
];

export const backdropById = (id: string) => BACKDROPS.find((b) => b.id === id);
export const paletteById = (id: string) => PALETTES.find((p) => p.id === id) ?? PALETTES[0];

export function backdropSvg(id: string, paletteId: string, w: number, h: number): string {
  const b = backdropById(id);
  return b ? b.render(Math.round(w), Math.round(h), paletteById(paletteId)) : '';
}

export const backdropDataUrl = (id: string, paletteId: string, w: number, h: number) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(backdropSvg(id, paletteId, w, h))}`;
