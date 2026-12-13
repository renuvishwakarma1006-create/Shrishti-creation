import { useEffect, useRef, useState } from 'react';
import type { DesignTemplate } from '@/lib/types';
import { graphicDataUrl } from '@/data/graphics';

/** Miniature, non-interactive preview of a built-in template drawn with plain DOM. */
export function TemplateThumb({ template, width: fixed }: { template: DesignTemplate; width?: number }) {
  const holder = useRef<HTMLDivElement | null>(null);
  const [measured, setMeasured] = useState(160);
  useEffect(() => {
    if (fixed || !holder.current) return;
    const el = holder.current;
    const update = () => setMeasured(el.clientWidth || 160);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fixed]);
  const width = fixed ?? measured;
  const scale = width / template.canvasWidth;
  const height = template.canvasHeight * scale;
  return (
    <div ref={holder} className="relative overflow-hidden rounded-md" style={{ width: fixed ?? '100%', height, background: template.backgroundColor }} aria-hidden="true">
      <div style={{ width: template.canvasWidth, height: template.canvasHeight, transform: `scale(${scale})`, transformOrigin: '0 0', position: 'absolute', left: 0, top: 0 }}>
        {template.elements.map((el) => {
          const base: React.CSSProperties = { position: 'absolute', left: el.left, top: el.top, opacity: el.opacity, transformOrigin: '0 0', transform: el.angle ? `rotate(${el.angle}deg)` : undefined };
          if (el.graphic) return <img key={el.id} src={graphicDataUrl(el.graphic, el.fill)} alt="" style={{ ...base, width: el.width, height: el.width }} />;
          if (el.kind === 'text') {
            return <div key={el.id} style={{ ...base, width: el.width, fontFamily: `'${el.fontFamily ?? 'DM Sans'}', sans-serif`, fontSize: el.fontSize, fontWeight: el.fontWeight, fontStyle: el.fontStyle, color: el.fill, textAlign: el.textAlign, lineHeight: el.lineHeight ?? 1.16, letterSpacing: el.charSpacing ? `${el.charSpacing / 1000}em` : undefined, whiteSpace: 'pre-wrap' }}>{el.text}</div>;
          }
          if (el.kind === 'image') return <div key={el.id} style={{ ...base, width: el.width, height: el.height, borderRadius: el.rx, background: el.fill ?? '#e5e0d8', border: '1px dashed rgba(0,0,0,0.25)', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.max(10, (el.width ?? 100) / 8), color: 'rgba(0,0,0,0.45)', fontFamily: 'DM Sans, sans-serif' }}>＋ Photo</div>;
          const bg = el.fillTo ? `linear-gradient(135deg, ${el.fill}, ${el.fillTo})` : el.fill;
          if (el.radius) return <div key={el.id} style={{ ...base, width: el.radius * 2, height: el.radius * 2, borderRadius: '50%', background: bg, border: el.stroke ? `${el.strokeWidth ?? 1}px solid ${el.stroke}` : undefined }} />;
          return <div key={el.id} style={{ ...base, width: el.width, height: el.height, borderRadius: el.rx, background: bg, boxSizing: 'border-box', border: el.stroke ? `${el.strokeWidth ?? 1}px solid ${el.stroke}` : undefined }} />;
        })}
      </div>
    </div>
  );
}
