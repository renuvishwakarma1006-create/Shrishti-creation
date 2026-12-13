import { useState } from 'react';
import { ArrowRight, Clapperboard, Film, LayoutTemplate, PenTool, Sparkles, Wand2 } from 'lucide-react';
import { Link } from '@/lib/router';
import { BLANK_SPECS } from '@/data/blankTemplates';
import { CATEGORIES, VIDEO_TEMPLATES } from '@/lib/videoTemplates';

/** "Create" hub for the landing page: a Canva-style start screen for the design and video studios. */

const VIDEO_FORMATS = [
  { id: '9:16', label: 'Reel / Story', hint: '9:16 vertical', w: 36, h: 64 },
  { id: '4:5', label: 'Instagram', hint: '4:5 portrait', w: 48, h: 60 },
  { id: '1:1', label: 'Square post', hint: '1:1', w: 56, h: 56 },
  { id: '16:9', label: 'YouTube / TV', hint: '16:9 wide', w: 72, h: 40 },
] as const;

function Frame({ w, h, children }: { w: number; h: number; children?: React.ReactNode }) {
  const scale = 64 / Math.max(w, h);
  return (
    <span className="flex h-20 items-center justify-center">
      <span className="flex items-center justify-center rounded-md bg-gradient-to-br from-[#e42b52] to-[#ffaf70] text-white shadow-[0_10px_20px_rgba(228,43,82,0.28)]" style={{ width: w * scale, height: h * scale }}>{children}</span>
    </span>
  );
}

export function StudioHub() {
  const [tab, setTab] = useState<'design' | 'video'>('design');
  const printSpecs = BLANK_SPECS.filter((s) => s.group === 'Print');
  const socialSpecs = BLANK_SPECS.filter((s) => s.group === 'Social');
  const scale = (w: number, h: number) => { const f = 64 / Math.max(w, h); return { w: w * f, h: h * f }; };

  return (
    <section id="create" className="scroll-mt-24 px-5 pb-6 sm:px-8 lg:px-10" aria-label="Create your own design or video">
      <div className="mx-auto max-w-[1280px] overflow-hidden rounded-[2rem] bg-[#1e2024] p-6 text-white sm:p-10 lg:rounded-[2.5rem]" data-scene>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#ffaf70]">Create in your browser</p>
            <h2 className="mt-3 max-w-xl font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">
              Design it. <em className="font-serif font-normal text-[#ffaf70]">Animate it.</em> Send it to print.
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-6 text-white/60">
              Start from a blank canvas or a ready-made template in our design and video studios. Nothing to install, no account needed. Your files stay on your device until you choose to save.
            </p>
          </div>
          <div className="flex gap-1 rounded-full bg-white/10 p-1 text-xs font-bold" role="tablist" aria-label="Choose a studio">
            <button type="button" role="tab" aria-selected={tab === 'design'} onClick={() => setTab('design')} className={`flex items-center gap-2 rounded-full px-5 py-2.5 transition ${tab === 'design' ? 'bg-white text-[#1e2024]' : 'text-white/70 hover:text-white'}`}><PenTool size={14} /> Design studio</button>
            <button type="button" role="tab" aria-selected={tab === 'video'} onClick={() => setTab('video')} className={`flex items-center gap-2 rounded-full px-5 py-2.5 transition ${tab === 'video' ? 'bg-white text-[#1e2024]' : 'text-white/70 hover:text-white'}`}><Film size={14} /> Video studio</button>
          </div>
        </div>

        {tab === 'design' ? (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]" role="tabpanel">
            <div>
              <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">Blank canvas</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[...printSpecs, ...socialSpecs].map((spec) => {
                  const box = scale(spec.canvasWidth, spec.canvasHeight);
                  return (
                    <Link key={spec.id} to={`/editor/${spec.id}`} data-tilt className="group block rounded-2xl border border-white/10 bg-white/[0.05] p-3 text-center transition-colors hover:border-[#ffaf70] hover:bg-white/10">
                      <span className="flex h-20 items-center justify-center"><span className="rounded-md bg-white shadow-[0_10px_22px_rgba(0,0,0,0.35)]" style={{ width: box.w, height: box.h }} /></span>
                      <span className="mt-2 block text-xs font-bold">{spec.label}</span>
                      <span className="block text-[10px] text-white/45">{spec.hint}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.05] p-5">
              <div>
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#e42b52]"><LayoutTemplate size={20} /></span>
                <h3 className="mt-4 font-display text-2xl font-semibold tracking-[-0.02em]">Start from a template</h3>
                <p className="mt-2 text-sm leading-6 text-white/55">Wedding cards, visiting cards, posters and more, ready to edit: swap the names, dates, photos and colours.</p>
              </div>
              <ul className="mt-5 grid grid-cols-2 gap-2 text-xs text-white/70">
                {['Layers & arrange', 'Shapes & badges', 'Text styles', 'Gradients & colours', 'Undo / redo', 'Print-ready PNG'].map((f) => <li key={f} className="flex items-center gap-2"><Sparkles size={12} className="text-[#ffaf70]" />{f}</li>)}
              </ul>
              <Link to="/templates" className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-[#ffaf70] px-5 py-3 text-sm font-bold text-[#1e2024] transition hover:bg-white">Browse templates <ArrowRight size={15} /></Link>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]" role="tabpanel">
            <div>
              <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">Pick a format</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {VIDEO_FORMATS.map((f) => (
                  <Link key={f.id} to={`/video-studio?format=${encodeURIComponent(f.id)}`} data-tilt className="group block rounded-2xl border border-white/10 bg-white/[0.05] p-3 text-center transition-colors hover:border-[#ffaf70] hover:bg-white/10">
                    <Frame w={f.w} h={f.h}><Clapperboard size={14} /></Frame>
                    <span className="mt-2 block text-xs font-bold">{f.label}</span>
                    <span className="block text-[10px] text-white/45">{f.hint}</span>
                  </Link>
                ))}
              </div>
              <p className="mb-3 mt-6 text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">Or start from a template</p>
              <div className="flex flex-wrap gap-2">
                {VIDEO_TEMPLATES.slice(0, 8).map((t) => (
                  <Link key={t.id} to={`/video-studio?template=${t.id}`} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] py-1.5 pl-1.5 pr-3 text-xs font-semibold transition hover:border-[#ffaf70]">
                    <span className="h-5 w-5 rounded-full" style={{ background: `linear-gradient(135deg, ${t.swatch[0]}, ${t.swatch[1]})` }} />{t.name}
                  </Link>
                ))}
              </div>
            </div>
            <div className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.05] p-5">
              <div>
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#7c3aed]"><Wand2 size={20} /></span>
                <h3 className="mt-4 font-display text-2xl font-semibold tracking-[-0.02em]">{VIDEO_TEMPLATES.length} video templates</h3>
                <p className="mt-2 text-sm leading-6 text-white/55">{CATEGORIES.join(', ')}. Add your clips, text, captions and music, then export an MP4 right in the browser.</p>
              </div>
              <ul className="mt-5 grid grid-cols-2 gap-2 text-xs text-white/70">
                {['Trim & split', 'Transitions', 'Text animation', 'Captions', 'Music & volume', 'MP4 export'].map((f) => <li key={f} className="flex items-center gap-2"><Sparkles size={12} className="text-[#a78bfa]" />{f}</li>)}
              </ul>
              <Link to="/video-studio" className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-[#1e2024] transition hover:bg-[#ffaf70]">Open video studio <ArrowRight size={15} /></Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
