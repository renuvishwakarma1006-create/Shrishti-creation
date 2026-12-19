import { useEffect, useRef } from 'react';
import { useLang } from '@/lib/i18n';

/**
 * A laptop that starts tilted in 3D and levels out as it scrolls into view, like the opening and
 * closing shots of the reference video. Pure CSS 3D driven by one scroll variable; static when the
 * visitor prefers reduced motion.
 */
export function LaptopShowcase({ images, title = 'Shrishti' }: { images: string[]; title?: string }) {
  const { tr } = useLang();
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stage.current;
    if (!el) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { el.style.setProperty('--p', '1'); return undefined; }
    let frame = 0;
    const update = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.9 + r.height * 0.3)));
      el.style.setProperty('--p', p.toFixed(3));
    };
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);

  return (
    <div ref={stage} className="laptop-stage" data-testid="laptop-showcase" aria-hidden="true">
      <div className="laptop">
        <div className="laptop-screen">
          <div className="laptop-bar"><span>{title}</span><span className="laptop-links"><i>{tr('Services')}</i><i>{tr('Designs')}</i><i>{tr('Pricing')}</i><i>{tr('Contact')}</i></span></div>
          <p className="laptop-word">SHRISHTI</p>
          <div className="laptop-cards">{images.slice(0, 3).map((src, i) => <img key={i} src={src} alt="" />)}</div>
        </div>
        <div className="laptop-base" />
      </div>
    </div>
  );
}
