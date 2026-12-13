/**
 * Built-in vector graphics. Every shape is drawn in code for this studio (original artwork, no
 * licence needed) on a 100 x 100 grid and takes one colour, so customers can recolour them.
 */

export type GraphicCategory = 'Floral' | 'Celebrate' | 'Decor' | 'Icons' | 'Shapes';
export type Graphic = { id: string; label: string; category: GraphicCategory; body: string; stroke?: boolean };

const petals = (n: number, cx: number, cy: number, rx: number, ry: number, offset: number) =>
  Array.from({ length: n }, (_, i) => `<ellipse cx="${cx}" cy="${cy - offset}" rx="${rx}" ry="${ry}" transform="rotate(${(360 / n) * i} ${cx} ${cy})"/>`).join('');

export const GRAPHICS: Graphic[] = [
  { id: 'rosette', label: 'Rosette flower', category: 'Floral', body: `${petals(8, 50, 50, 9, 19, 24)}<circle cx="50" cy="50" r="9"/>` },
  { id: 'lotus', label: 'Lotus', category: 'Floral', body: '<path d="M50 88 C30 80 14 62 12 40 C28 44 40 56 50 74 C60 56 72 44 88 40 C86 62 70 80 50 88Z"/><path d="M50 74 C40 56 38 34 50 12 C62 34 60 56 50 74Z"/><path d="M50 74 C34 66 22 50 20 30 C34 36 46 54 50 74Z" opacity=".8"/><path d="M50 74 C66 66 78 50 80 30 C66 36 54 54 50 74Z" opacity=".8"/>' },
  { id: 'mandala', label: 'Mandala', category: 'Floral', body: `${petals(12, 50, 50, 5, 14, 30)}${petals(12, 50, 50, 4, 9, 17)}<circle cx="50" cy="50" r="8"/>` },
  { id: 'marigold', label: 'Marigold', category: 'Floral', body: `${petals(16, 50, 50, 5, 12, 30)}${petals(10, 50, 50, 6, 11, 20)}<circle cx="50" cy="50" r="11"/>` },
  { id: 'branch', label: 'Leaf branch', category: 'Floral', body: '<path d="M10 90 C30 70 55 45 90 14" fill="none" stroke="currentColor" stroke-width="2.5"/>' + [ [24,76,-35],[36,64,-35],[48,52,-35],[60,40,-35],[72,28,-35],[30,66,55],[42,54,55],[54,42,55],[66,30,55] ].map(([x,y,r])=>`<ellipse cx="${x}" cy="${y}" rx="5" ry="11" transform="rotate(${r} ${x} ${y})"/>`).join(''), stroke: true },
  { id: 'leaf', label: 'Leaf', category: 'Floral', body: '<path d="M50 92 C20 70 18 30 50 8 C82 30 80 70 50 92Z"/><path d="M50 92 L50 22" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none"/>' },
  { id: 'sparkle', label: 'Sparkle', category: 'Decor', body: '<path d="M50 4 L58 42 L96 50 L58 58 L50 96 L42 58 L4 50 L42 42Z"/>' },
  { id: 'sparkles', label: 'Sparkle trio', category: 'Decor', body: '<path d="M38 18 L43 38 L63 43 L43 48 L38 68 L33 48 L13 43 L33 38Z"/><path d="M74 46 L77 60 L91 63 L77 66 L74 80 L71 66 L57 63 L71 60Z"/><path d="M78 10 L80 18 L88 20 L80 22 L78 30 L76 22 L68 20 L76 18Z"/>' },
  { id: 'burst', label: 'Starburst', category: 'Shapes', body: `<polygon points="${Array.from({ length: 32 }, (_, i) => { const a = (Math.PI / 16) * i - Math.PI / 2; const r = i % 2 === 0 ? 48 : 40; return `${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`; }).join(' ')}"/>` },
  { id: 'crown', label: 'Crown', category: 'Celebrate', body: '<path d="M10 78 L6 30 L30 52 L50 20 L70 52 L94 30 L90 78Z"/><rect x="10" y="82" width="80" height="10" rx="3"/>' },
  { id: 'diya', label: 'Diya lamp', category: 'Celebrate', body: '<path d="M10 56 C10 76 28 88 50 88 C72 88 90 76 90 56Z"/><path d="M50 12 C62 28 64 38 50 50 C36 38 38 28 50 12Z"/>' },
  { id: 'balloons', label: 'Balloons', category: 'Celebrate', body: '<ellipse cx="34" cy="34" rx="20" ry="25"/><ellipse cx="66" cy="38" rx="20" ry="25" opacity=".85"/><path d="M34 59 L30 66 L38 66Z"/><path d="M66 63 L62 70 L70 70Z"/><path d="M34 66 C40 80 56 80 50 96 M66 70 C60 82 52 84 50 96" fill="none" stroke="currentColor" stroke-width="1.8"/>', stroke: true },
  { id: 'gift', label: 'Gift box', category: 'Celebrate', body: '<rect x="12" y="38" width="76" height="52" rx="4"/><rect x="8" y="26" width="84" height="16" rx="4" opacity=".85"/><path d="M50 26 C36 4 14 12 26 24 Z M50 26 C64 4 86 12 74 24Z"/><rect x="45" y="26" width="10" height="64" fill="#fff" fill-opacity=".45"/>' },
  { id: 'cake', label: 'Cake', category: 'Celebrate', body: '<rect x="14" y="56" width="72" height="30" rx="5"/><rect x="24" y="36" width="52" height="22" rx="5" opacity=".85"/><rect x="47" y="18" width="6" height="20" rx="2"/><path d="M50 6 C56 12 56 16 50 18 C44 16 44 12 50 6Z"/>' },
  { id: 'rings', label: 'Wedding rings', category: 'Celebrate', body: '<circle cx="38" cy="56" r="24" fill="none" stroke="currentColor" stroke-width="6"/><circle cx="62" cy="56" r="24" fill="none" stroke="currentColor" stroke-width="6"/><path d="M50 14 L58 24 L50 34 L42 24Z"/>', stroke: true },
  { id: 'heart', label: 'Heart', category: 'Shapes', body: '<path d="M50 90 C-10 46 24 6 50 34 C76 6 110 46 50 90Z"/>' },
  { id: 'star', label: 'Star', category: 'Shapes', body: '<path d="M50 6 L62 38 L96 40 L69 61 L79 94 L50 75 L21 94 L31 61 L4 40 L38 38Z"/>' },
  { id: 'wave', label: 'Wave', category: 'Decor', body: '<path d="M0 50 C12 30 25 30 37 50 S62 70 75 50 S92 30 100 40 V80 H0Z"/>' },
  { id: 'swirl', label: 'Swirl', category: 'Decor', body: '<path d="M16 70 C16 30 70 18 80 48 C88 72 52 84 44 62 C38 46 60 40 62 52" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>', stroke: true },
  { id: 'divider', label: 'Ornate divider', category: 'Decor', body: '<path d="M2 50 H38 M62 50 H98" stroke="currentColor" stroke-width="2.5" fill="none"/><path d="M50 36 L60 50 L50 64 L40 50Z"/><circle cx="30" cy="50" r="3"/><circle cx="70" cy="50" r="3"/>', stroke: true },
  { id: 'corner', label: 'Corner flourish', category: 'Decor', body: '<path d="M4 96 V30 C4 14 14 4 30 4 H96" fill="none" stroke="currentColor" stroke-width="4"/><path d="M14 96 V34 C14 22 22 14 34 14 H96" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="30" cy="30" r="6"/>', stroke: true },
  { id: 'ribbon', label: 'Ribbon banner', category: 'Shapes', body: '<path d="M2 30 H20 V70 H2 L12 50Z" opacity=".75"/><path d="M98 30 H80 V70 H98 L88 50Z" opacity=".75"/><rect x="16" y="22" width="68" height="48" rx="3"/>' },
  { id: 'pin', label: 'Location pin', category: 'Icons', body: '<path d="M50 94 C26 62 20 50 20 38 C20 20 34 6 50 6 C66 6 80 20 80 38 C80 50 74 62 50 94Z"/><circle cx="50" cy="38" r="12" fill="#fff"/>' },
  { id: 'phone', label: 'Phone', category: 'Icons', body: '<path d="M22 6 L38 12 L42 30 L32 38 C38 52 48 62 62 68 L70 58 L88 62 L94 78 C90 90 80 96 66 92 C36 84 14 62 8 32 C6 20 12 10 22 6Z"/>' },
  { id: 'mail', label: 'Mail', category: 'Icons', body: '<rect x="6" y="20" width="88" height="62" rx="8"/><path d="M10 26 L50 56 L90 26" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>' },
  { id: 'globe', label: 'Website', category: 'Icons', body: '<circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" stroke-width="5"/><ellipse cx="50" cy="50" rx="18" ry="42" fill="none" stroke="currentColor" stroke-width="4"/><path d="M8 50 H92 M14 28 H86 M14 72 H86" stroke="currentColor" stroke-width="3.5" fill="none"/>', stroke: true },
  { id: 'chat', label: 'Chat bubble', category: 'Icons', body: '<path d="M14 10 H86 Q94 10 94 18 V62 Q94 70 86 70 H44 L22 92 V70 H14 Q6 70 6 62 V18 Q6 10 14 10Z"/>' },
  { id: 'camera', label: 'Camera', category: 'Icons', body: '<path d="M10 26 H30 L36 14 H64 L70 26 H90 Q96 26 96 32 V78 Q96 84 90 84 H10 Q4 84 4 78 V32 Q4 26 10 26Z"/><circle cx="50" cy="54" r="19" fill="#fff"/><circle cx="50" cy="54" r="11"/>' },
  { id: 'check', label: 'Tick badge', category: 'Icons', body: '<circle cx="50" cy="50" r="44"/><path d="M28 52 L44 68 L74 34" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>' },
  { id: 'arrow', label: 'Curved arrow', category: 'Shapes', body: '<path d="M10 80 C20 30 60 20 84 34" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M92 38 L66 24 L70 46Z"/>', stroke: true },
  { id: 'blob', label: 'Soft blob', category: 'Shapes', body: '<path d="M70 12 C92 18 96 46 84 66 C72 88 40 96 22 78 C4 60 12 30 32 18 C46 10 58 8 70 12Z"/>' },
  { id: 'cap', label: 'Graduation cap', category: 'Icons', body: '<path d="M50 14 L98 38 L50 62 L2 38Z"/><path d="M22 54 V72 C34 84 66 84 78 72 V54 L50 68Z" opacity=".85"/><rect x="90" y="40" width="4" height="30" rx="2"/>' },
];

export const graphicById = (id: string) => GRAPHICS.find((g) => g.id === id);

/** An SVG document with one colour applied to every filled and stroked part. */
export function graphicSvg(id: string, colour = '#e42b52'): string {
  const g = graphicById(id);
  if (!g) return '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><g fill="${colour}" color="${colour}">${g.body.replace(/currentColor/g, colour)}</g></svg>`;
}

export const graphicDataUrl = (id: string, colour?: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(graphicSvg(id, colour))}`;
