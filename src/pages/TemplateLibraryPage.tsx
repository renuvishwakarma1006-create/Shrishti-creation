import { useEffect, useMemo, useState } from 'react';
import { Film, Heart, Image as ImageIcon, Play, Search, Star } from 'lucide-react';
import { useRouter } from '@/lib/router';
import { Container } from '@/components/ui';
import { TemplateThumb } from '@/components/TemplateThumb';
import { DESIGN_LIBRARY, LIBRARY_CATEGORIES } from '@/data/designLibrary';
import { VIDEO_TEMPLATES, type VideoTemplate } from '@/lib/videoTemplates';

type Kind = 'all' | 'design' | 'video';
type Item =
  | { kind: 'design'; id: string; name: string; category: string; size: string; ratio: number; search: string; node: (props: object) => JSX.Element }
  | { kind: 'video'; id: string; name: string; category: string; size: string; ratio: number; search: string; video: VideoTemplate };

const ASPECT_RATIO: Record<string, number> = { '9:16': 16 / 9, '1:1': 1, '16:9': 9 / 16, '4:5': 5 / 4 };

const TILES: { label: string; match: (i: Item) => boolean; tint: string }[] = [
  { label: 'Invitation', tint: 'from-[#ffd9e2] to-[#ffb3c6]', match: (i) => i.kind === 'design' && /invit|wedding|engage|baby|birthday|festival/i.test(i.name + i.id) },
  { label: 'Poster', tint: 'from-[#ffe2b8] to-[#ffb36b]', match: (i) => i.kind === 'design' && /poster|flyer|admission|event/i.test(i.id) },
  { label: 'Instagram post', tint: 'from-[#e6dcff] to-[#c4adff]', match: (i) => i.kind === 'design' && /-ig-/.test(i.id) },
  { label: 'Story', tint: 'from-[#cfeaff] to-[#8ecbff]', match: (i) => i.kind === 'design' && /-story-/.test(i.id) },
  { label: 'YouTube thumbnail', tint: 'from-[#ffd0d0] to-[#ff9a9a]', match: (i) => i.kind === 'design' && /-yt-/.test(i.id) },
  { label: 'Visiting card', tint: 'from-[#d8f2e2] to-[#9fddb8]', match: (i) => i.kind === 'design' && /-card-/.test(i.id) },
  { label: 'Certificate', tint: 'from-[#fff3c4] to-[#e6c27a]', match: (i) => i.kind === 'design' && i.category === 'Certificate' },
  { label: 'Photo cards & collage', tint: 'from-[#ffe0f0] to-[#f3a0c8]', match: (i) => i.kind === 'design' && i.category === 'Photo' },
  { label: 'Resume / CV', tint: 'from-[#dbe4ff] to-[#9fb5f0]', match: (i) => i.kind === 'design' && i.category === 'Resume' },
  { label: 'Banner', tint: 'from-[#fff1b8] to-[#ffd54a]', match: (i) => i.kind === 'design' && /banner/.test(i.id) },
  { label: 'Reel / Mobile video', tint: 'from-[#f0d4ff] to-[#d38bff]', match: (i) => i.kind === 'video' && i.size === '9:16' },
  { label: 'Landscape video', tint: 'from-[#d4f0ff] to-[#7fd0ff]', match: (i) => i.kind === 'video' && i.size === '16:9' },
];

function VideoPreview({ video }: { video: VideoTemplate }) {
  const slide = video.slides[Math.min(1, video.slides.length - 1)];
  return (
    <div className="relative h-full w-full overflow-hidden" style={{ background: `linear-gradient(135deg, ${slide.bg1}, ${slide.bg2})` }} aria-hidden="true">
      {slide.texts.slice(0, 3).map((t, i) => (
        <div key={i} className="absolute left-0 right-0 px-3 text-center leading-tight" style={{ top: `${t.y * 100}%`, transform: 'translateY(-50%)', color: t.color, fontSize: `${Math.max(9, Math.min(26, t.size * 1.6))}px`, fontWeight: t.font === 'serif' ? 400 : 800, fontFamily: t.font === 'serif' ? '"DM Serif Display", Georgia, serif' : 'DM Sans, sans-serif', whiteSpace: 'pre-line' }}>{t.text}</div>
      ))}
    </div>
  );
}

export function TemplateLibraryPage() {
  const { navigate } = useRouter();
  const [kind, setKind] = useState<Kind>('all');
  const [category, setCategory] = useState('All');
  const [term, setTerm] = useState('');
  const [tile, setTile] = useState<string | null>(null);
  const [onlyFav, setOnlyFav] = useState(false);
  const [sort, setSort] = useState<'featured' | 'az' | 'new'>('featured');
  const [favs, setFavs] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('scp-fav-templates') ?? '[]') as string[]; } catch { return []; }
  });
  useEffect(() => { try { localStorage.setItem('scp-fav-templates', JSON.stringify(favs)); } catch { /* storage unavailable */ } }, [favs]);

  const items = useMemo<Item[]>(() => {
    const design: Item[] = DESIGN_LIBRARY.map((t) => ({
      kind: 'design', id: t.id, name: t.name, category: t.category, size: `${t.printWidthMm} × ${t.printHeightMm} mm`, ratio: t.canvasHeight / t.canvasWidth,
      search: `${t.name} ${t.category} design`.toLowerCase(), node: () => <TemplateThumb template={t} />,
    }));
    const video: Item[] = VIDEO_TEMPLATES.map((v) => ({
      kind: 'video', id: v.id, name: v.name, category: v.category, size: v.aspect ?? '9:16', ratio: ASPECT_RATIO[v.aspect ?? '9:16'] ?? 16 / 9,
      search: `${v.name} ${v.category} ${v.blurb} video`.toLowerCase(), video: v,
    }));
    return [...design, ...video];
  }, []);

  const activeTile = TILES.find((t) => t.label === tile);
  let list = items.filter((i) => (kind === 'all' || i.kind === kind) && (category === 'All' || i.category === category) && (!term || i.search.includes(term.toLowerCase())) && (!activeTile || activeTile.match(i)) && (!onlyFav || favs.includes(i.id)));
  if (sort === 'az') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'new') list = [...list].reverse();

  const open = (i: Item) => navigate(i.kind === 'design' ? `/editor/${i.id}` : `/video-studio?template=${i.id}`);
  const toggleFav = (id: string) => setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  return (
    <div className="bg-[#fbfaf8] pb-20">
      <Container className="pt-10 sm:pt-14">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#e42b52]">Template library</p>
        <h1 className="mt-2 max-w-3xl font-display text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">What will you create today?</h1>
        <label className="mt-6 flex max-w-2xl items-center gap-3 rounded-full border border-[#1e2024]/10 bg-white px-5 py-3.5 shadow-sm focus-within:border-[#e42b52]">
          <Search size={18} className="text-[#1e2024]/45" />
          <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search templates: wedding, sale, reel, visiting card…" aria-label="Search templates" className="w-full bg-transparent text-sm outline-none placeholder:text-[#1e2024]/40" />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          {([['all', 'All', null], ['design', 'Designs', ImageIcon], ['video', 'Videos', Film]] as const).map(([id, label, Icon]) => (
            <button key={id} type="button" onClick={() => setKind(id)} aria-pressed={kind === id} className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold ${kind === id ? 'border-[#1e2024] bg-[#1e2024] text-white' : 'border-[#1e2024]/10 bg-white text-[#1e2024]/70 hover:border-[#1e2024]/30'}`}>{Icon ? <Icon size={14} /> : null}{label}</button>
          ))}
        </div>

        <h2 className="mt-10 font-display text-xl font-semibold">Explore by type</h2>
        <div className="mt-3 flex gap-3 overflow-x-auto pb-2" data-testid="type-tiles">
          {TILES.map((t) => (
            <button key={t.label} type="button" onClick={() => setTile(tile === t.label ? null : t.label)} aria-pressed={tile === t.label} className={`flex h-20 w-44 shrink-0 items-center rounded-2xl bg-gradient-to-br ${t.tint} px-4 text-left text-sm font-bold text-[#1e2024] transition hover:-translate-y-0.5 hover:shadow-lg ${tile === t.label ? 'ring-2 ring-[#1e2024]' : ''}`}>{t.label}</button>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-[#1e2024]/10 pt-5">
          {['All', ...LIBRARY_CATEGORIES].map((c) => (
            <button key={c} type="button" onClick={() => setCategory(c)} className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${category === c ? 'bg-[#e42b52] text-white' : 'bg-[#1e2024]/5 text-[#1e2024]/70 hover:bg-[#1e2024]/10'}`}>{c}</button>
          ))}
          <span className="mx-1 hidden h-5 w-px bg-[#1e2024]/15 sm:block" />
          <button type="button" onClick={() => setOnlyFav(!onlyFav)} aria-pressed={onlyFav} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${onlyFav ? 'bg-[#1e2024] text-white' : 'bg-[#1e2024]/5 text-[#1e2024]/70'}`}><Heart size={13} /> Favourites ({favs.length})</button>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort" className="ml-auto rounded-full border border-[#1e2024]/10 bg-white px-3 py-1.5 text-xs font-bold">
            <option value="featured">Featured</option><option value="az">A to Z</option><option value="new">Newest first</option>
          </select>
        </div>
        <p className="mt-3 text-xs text-[#1e2024]/50" data-testid="result-count">{list.length} template{list.length === 1 ? '' : 's'}. All are free to customise; every template opens in the matching editor and saves as your own project. Looking for print-product templates? <a href="/templates" className="font-bold text-[#e42b52] underline">See printing templates</a>.</p>

        <div className="mt-4 columns-2 gap-4 sm:columns-3 lg:columns-4 xl:columns-5" data-testid="template-grid">
          {list.map((i) => (
            <div key={i.id} className="group relative mb-4 break-inside-avoid">
              <button type="button" onClick={() => open(i)} aria-label={`Use ${i.name}`} className="block w-full overflow-hidden rounded-xl border border-[#1e2024]/8 bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
                <div style={i.kind === 'video' ? { aspectRatio: `1 / ${i.ratio}` } : undefined} className="relative">
                  {i.kind === 'design' ? i.node({}) : <VideoPreview video={i.video} />}
                  {i.kind === 'video' ? <span className="absolute bottom-2 left-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"><Play size={11} fill="currentColor" /></span> : null}
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="truncate text-xs font-bold">{i.name}</span>
                  <span className="shrink-0 text-[10px] text-[#1e2024]/45">{i.kind === 'video' ? i.size : i.category}</span>
                </div>
              </button>
              <button type="button" onClick={() => toggleFav(i.id)} aria-label={favs.includes(i.id) ? `Remove ${i.name} from favourites` : `Save ${i.name} to favourites`} className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-[#1e2024] opacity-0 shadow transition group-hover:opacity-100 focus:opacity-100" style={favs.includes(i.id) ? { opacity: 1 } : undefined}><Star size={15} fill={favs.includes(i.id) ? '#e42b52' : 'none'} color={favs.includes(i.id) ? '#e42b52' : 'currentColor'} /></button>
            </div>
          ))}
        </div>
        {!list.length ? <p className="rounded-2xl border border-dashed border-[#1e2024]/15 p-10 text-center text-sm text-[#1e2024]/50">No templates match. Try a different word or clear a filter.</p> : null}
      </Container>
    </div>
  );
}
