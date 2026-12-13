import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, ChevronDown, ImagePlus, MessageCircle, Package, PenTool, Search, SlidersHorizontal } from 'lucide-react';
import { activeProducts, useCatalog } from '@/lib/store';
import type { Enquiry } from '@/lib/types';

/** Studio overview: KPI cards, activity charts and a searchable recent-enquiries table, all from real catalogue data. */

const DAY = 86_400_000;
const RANGES = [
  { id: 7, label: 'Last 7 days', buckets: 7 },
  { id: 30, label: 'Last 30 days', buckets: 10 },
  { id: 90, label: 'Last 90 days', buckets: 12 },
] as const;

const STATUS_STYLE: Record<Enquiry['status'], string> = {
  new: 'bg-[#fff0e6] text-[#df3453]',
  review: 'bg-[#fff4e5] text-[#b8741a]',
  quoted: 'bg-[#e8f0ff] text-[#3b63c4]',
  closed: 'bg-[#e7f7ee] text-[#1f8a52]',
};

const hatch = {
  backgroundImage: 'repeating-linear-gradient(135deg, rgba(255,255,255,0.18) 0 2px, transparent 2px 5px)',
};

function inRange(iso: string, from: number, to: number) {
  const t = Date.parse(iso);
  return Number.isFinite(t) && t >= from && t < to;
}

function Delta({ now, before }: { now: number; before: number }) {
  if (before === 0 && now === 0) return <span className="rounded-full bg-[#f1efeb] px-2 py-0.5 text-[11px] font-bold text-[#8a8b90]">no change</span>;
  if (before === 0) return <span className="rounded-full bg-[#e7f7ee] px-2 py-0.5 text-[11px] font-bold text-[#1f8a52]">new</span>;
  const pct = Math.round(((now - before) / before) * 1000) / 10;
  const up = pct >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${up ? 'bg-[#e7f7ee] text-[#1f8a52]' : 'bg-[#fdecef] text-[#d12a4a]'}`}>
      {up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {Math.abs(pct)}%
    </span>
  );
}

export function OverviewDashboard({ onOpen }: { onOpen: (section: 'enquiries' | 'products' | 'designs' | 'portfolio') => void }) {
  const { database } = useCatalog();
  const [rangeId, setRangeId] = useState<(typeof RANGES)[number]['id']>(7);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'name'>('newest');
  const [sortOpen, setSortOpen] = useState(false);
  const range = RANGES.find((item) => item.id === rangeId)!;

  const stats = useMemo(() => {
    const now = Date.now();
    const from = now - range.id * DAY;
    const prev = from - range.id * DAY;
    const enquiries = database.enquiries;
    const designs = database.projects;
    const bucketMs = (range.id * DAY) / range.buckets;
    const bars = Array.from({ length: range.buckets }, (_, i) => {
      const start = from + i * bucketMs;
      const end = start + bucketMs;
      return { start, count: enquiries.filter((e) => inRange(e.createdAt, start, end)).length };
    });
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setDate(1);
      d.setHours(0, 0, 0, 0);
      d.setMonth(d.getMonth() - (5 - i));
      const next = new Date(d);
      next.setMonth(next.getMonth() + 1);
      const list = enquiries.filter((e) => inRange(e.createdAt, d.getTime(), next.getTime()));
      const closed = list.filter((e) => e.status === 'closed').length;
      return { label: d.toLocaleString('en', { month: 'short' }), open: list.length - closed, closed };
    });
    return {
      enquiriesNow: enquiries.filter((e) => inRange(e.createdAt, from, now + 1)).length,
      enquiriesPrev: enquiries.filter((e) => inRange(e.createdAt, prev, from)).length,
      designsNow: designs.filter((p) => inRange(p.createdAt, from, now + 1)).length,
      designsPrev: designs.filter((p) => inRange(p.createdAt, prev, from)).length,
      open: enquiries.filter((e) => e.status !== 'closed').length,
      closedPeriod: enquiries.filter((e) => e.status === 'closed' && inRange(e.createdAt, from, now + 1)).length,
      bars,
      months,
    };
  }, [database.enquiries, database.projects, range]);

  const active = activeProducts(database).length;
  const peak = Math.max(1, ...stats.bars.map((b) => b.count));
  const peakIndex = stats.bars.findIndex((b) => b.count === peak && peak > 0 && b.count > 0);
  const monthPeak = Math.max(1, ...stats.months.map((m) => m.open + m.closed));
  const fmt = (t: number) => new Date(t).toLocaleDateString('en', { month: 'short', day: 'numeric' });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = database.enquiries.filter((e) => !q || `${e.customerName} ${e.productName} ${e.status} ${e.id}`.toLowerCase().includes(q));
    const sorted = [...list].sort((a, b) =>
      sort === 'name' ? (a.customerName || 'zzz').localeCompare(b.customerName || 'zzz') : sort === 'oldest' ? Date.parse(a.createdAt) - Date.parse(b.createdAt) : Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
    return sorted.slice(0, 8);
  }, [database.enquiries, query, sort]);

  const cards = [
    { label: 'New enquiries', value: stats.enquiriesNow, now: stats.enquiriesNow, before: stats.enquiriesPrev, last: stats.enquiriesPrev, icon: MessageCircle, go: 'enquiries' as const },
    { label: 'Designs saved', value: stats.designsNow, now: stats.designsNow, before: stats.designsPrev, last: stats.designsPrev, icon: PenTool, go: 'designs' as const },
    { label: 'Open enquiries', value: stats.open, now: null, before: 0, last: null, icon: MessageCircle, go: 'enquiries' as const },
    { label: 'Active products', value: active, now: null, before: 0, last: null, icon: Package, go: 'products' as const },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Studio overview</h1>
          <p className="mt-1 text-xs text-[#8a8b90]">Live numbers from your enquiries, saved designs and catalogue.</p>
        </div>
        <div className="relative">
          <button type="button" onClick={() => setRangeOpen((v) => !v)} className="flex items-center gap-2 rounded-full border border-[#e6e0d8] bg-white px-4 py-2.5 text-xs font-bold">
            {range.label} <ChevronDown size={14} />
          </button>
          {rangeOpen ? (
            <div className="absolute right-0 z-20 mt-2 w-44 rounded-2xl border border-[#e6e0d8] bg-white p-1.5 shadow-[0_18px_40px_rgba(30,32,36,0.12)]">
              {RANGES.map((item) => (
                <button key={item.id} type="button" onClick={() => { setRangeId(item.id); setRangeOpen(false); }} className={`block w-full rounded-xl px-3 py-2 text-left text-xs font-bold ${item.id === rangeId ? 'bg-[#fff0e6] text-[#df3453]' : 'hover:bg-[#f5f1eb]'}`}>
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <button key={card.label} type="button" onClick={() => onOpen(card.go)} className="rounded-3xl border border-[#ece6de] bg-white p-5 text-left transition hover:-translate-y-0.5 hover:shadow-[0_16px_34px_rgba(30,32,36,0.08)]">
            <div className="flex items-start justify-between">
              <p className="text-sm text-[#62646b]">{card.label}</p>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f5f1eb] text-[#1e2024]"><card.icon size={17} /></span>
            </div>
            <div className="mt-3 flex items-center gap-2.5">
              <p className="font-display text-4xl font-semibold tracking-[-0.04em]">{card.value}</p>
              {card.now !== null ? <Delta now={card.now} before={card.before} /> : null}
            </div>
            <p className="mt-4 text-xs text-[#8a8b90]">
              {card.last !== null ? <>Previous period: <span className="font-bold text-[#1e2024]">{card.last}</span></> : card.label === 'Open enquiries' ? 'Waiting for a reply or quote' : `${database.products.length} products in total`}
            </p>
          </button>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <section className="rounded-3xl border border-[#ece6de] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold tracking-[-0.03em]">Enquiry activity</h2>
            <span className="text-xs text-[#8a8b90]">{stats.enquiriesNow} in {range.label.toLowerCase()}</span>
          </div>
          <div className="mt-6 flex h-56 items-end gap-2 sm:gap-3" role="img" aria-label={`Enquiries over ${range.label.toLowerCase()}`}>
            {stats.bars.map((bar, i) => {
              const height = bar.count === 0 ? 4 : Math.max(12, (bar.count / peak) * 100);
              const isPeak = i === peakIndex;
              return (
                <div key={bar.start} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                  <span className={`mb-2 rounded-lg bg-[#e42b52] px-2 py-1 text-[10px] font-bold text-white ${isPeak ? '' : 'pointer-events-none opacity-0 transition group-hover:opacity-100'}`}>{bar.count}</span>
                  <div className={`w-full max-w-[44px] rounded-full ${bar.count === 0 ? 'bg-[#ebe5de]' : 'bg-[#e42b52]'}`} style={{ height: `${height}%`, ...(bar.count ? hatch : {}), minHeight: 6 }} />
                  <span className="mt-2 text-[10px] text-[#8a8b90]">{fmt(bar.start)}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-[#ece6de] bg-white p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold tracking-[-0.03em]">Enquiry pipeline</h2>
          <p className="mt-1 text-xs text-[#8a8b90]">Open and closed enquiries by month.</p>
          <div className="mt-4 rounded-2xl bg-[#faf8f5] p-4">
            <div className="mb-3 flex justify-end gap-4 text-[11px] font-semibold">
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[#e42b52]" />Open</span>
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[#1e2024]" />Closed</span>
            </div>
            <div className="flex h-40 items-end gap-2">
              {stats.months.map((m) => (
                <div key={m.label} className="flex h-full flex-1 flex-col items-center justify-end" title={`${m.label}: ${m.open} open, ${m.closed} closed`}>
                  <div className="flex w-full max-w-[30px] flex-col justify-end overflow-hidden rounded-lg" style={{ height: `${((m.open + m.closed) / monthPeak) * 100}%`, minHeight: m.open + m.closed ? 8 : 3, background: m.open + m.closed ? undefined : '#ebe5de' }}>
                    <div className="bg-[#e42b52]" style={{ flex: m.open, ...hatch }} />
                    <div className="bg-[#1e2024]" style={{ flex: m.closed }} />
                  </div>
                  <span className="mt-2 text-[10px] text-[#8a8b90]">{m.label}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <button type="button" onClick={() => onOpen('portfolio')} className="flex items-center gap-2 rounded-2xl bg-[#faf8f5] px-3 py-2.5 font-bold hover:bg-[#f5f1eb]"><ImagePlus size={14} className="text-[#e42b52]" />{database.portfolio.length} portfolio</button>
            <span className="flex items-center gap-2 rounded-2xl bg-[#faf8f5] px-3 py-2.5 font-bold"><MessageCircle size={14} className="text-[#e42b52]" />{stats.closedPeriod} closed</span>
          </div>
        </section>
      </div>

      <section className="rounded-3xl border border-[#ece6de] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold tracking-[-0.03em]">Recent enquiries</h2>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 rounded-full border border-[#e6e0d8] px-4 py-2 text-xs">
              <Search size={14} className="text-[#8a8b90]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label="Search enquiries" className="w-28 bg-transparent outline-none sm:w-40" />
            </label>
            <div className="relative">
              <button type="button" onClick={() => setSortOpen((v) => !v)} className="flex items-center gap-2 rounded-full border border-[#e6e0d8] px-4 py-2 text-xs font-bold"><SlidersHorizontal size={14} />Sort by<ChevronDown size={13} /></button>
              {sortOpen ? (
                <div className="absolute right-0 z-20 mt-2 w-40 rounded-2xl border border-[#e6e0d8] bg-white p-1.5 shadow-[0_18px_40px_rgba(30,32,36,0.12)]">
                  {([['newest', 'Newest first'], ['oldest', 'Oldest first'], ['name', 'Customer A–Z']] as const).map(([id, label]) => (
                    <button key={id} type="button" onClick={() => { setSort(id); setSortOpen(false); }} className={`block w-full rounded-xl px-3 py-2 text-left text-xs font-bold ${sort === id ? 'bg-[#fff0e6] text-[#df3453]' : 'hover:bg-[#f5f1eb]'}`}>{label}</button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
        {rows.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-[#faf8f5] px-4 py-6 text-center text-sm text-[#8a8b90]">{database.enquiries.length ? 'No enquiries match your search.' : 'No enquiries yet. They appear here as soon as a customer sends one.'}</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead>
                <tr className="bg-[#f7f4ef] text-xs text-[#62646b]">
                  {['Ref', 'Date', 'Customer', 'Product', 'Status', 'Quantity'].map((h, i) => (
                    <th key={h} className={`px-4 py-3 font-semibold ${i === 0 ? 'rounded-l-xl' : ''} ${i === 5 ? 'rounded-r-xl' : ''}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id} onClick={() => onOpen('enquiries')} className="cursor-pointer border-b border-[#f1ece5] last:border-0 hover:bg-[#faf8f5]">
                    <td className="px-4 py-3.5 font-mono text-xs text-[#62646b]">#{e.id.slice(0, 6).toUpperCase()}</td>
                    <td className="px-4 py-3.5 text-[#4b4d53]">{new Date(e.createdAt).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="px-4 py-3.5 font-semibold">{e.customerName || 'Unnamed customer'}</td>
                    <td className="max-w-[220px] truncate px-4 py-3.5 text-[#4b4d53]">{e.productName}</td>
                    <td className="px-4 py-3.5"><span className={`rounded-full px-3 py-1 text-[11px] font-bold capitalize ${STATUS_STYLE[e.status]}`}>{e.status}</span></td>
                    <td className="px-4 py-3.5 text-[#4b4d53]">{e.quantity || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
