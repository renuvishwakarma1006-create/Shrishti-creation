import { useState } from 'react';
import { ArrowRight, Check, Copy, ExternalLink } from 'lucide-react';
import { useRouter } from '@/lib/router';
import { Button, LinkButton, Modal } from '@/components/ui';
import type { Service } from '@/data/services';

/**
 * "Edit in Canva" without any Shrishti login. The customer designs in Canva with their own Canva account and sends us the share link.
 *
 * - Default: a short guide with the exact size to type into Canva's "Custom size", then a link into the enquiry form with the service chosen.
 * - If `VITE_CANVA_BUTTON_API_KEY` is set (a public Canva Button key from the Canva developer portal; it is meant for browser code),
 *   the Canva editor opens at the right size and hands the finished design link back to the enquiry form. Any failure falls back to the guide.
 * Nothing about the customer is stored by this website.
 */
type CanvaButtonApi = { createDesign: (options: { design: { type: 'Custom'; dimensions: { width: number; height: number; units: 'px' } }; editor?: { publishLabel?: string }; onDesignPublish?: (result: { exportUrl?: string }) => void }) => void };
type CanvaGlobal = { DesignButton?: { initialize: (options: { apiKey: string }) => Promise<CanvaButtonApi> } };

const SDK_URL = 'https://sdk.canva.com/designbutton/v2/api.js';
const API_KEY = (import.meta.env.VITE_CANVA_BUTTON_API_KEY as string | undefined)?.trim() || '';

function loadCanvaButton(): Promise<CanvaButtonApi> {
  return new Promise((resolve, reject) => {
    const start = () => {
      const canva = (window as unknown as { Canva?: CanvaGlobal }).Canva;
      if (!canva?.DesignButton) { reject(new Error('Canva button unavailable')); return; }
      canva.DesignButton.initialize({ apiKey: API_KEY }).then(resolve, reject);
    };
    if ((window as unknown as { Canva?: CanvaGlobal }).Canva?.DesignButton) { start(); return; }
    const script = document.createElement('script');
    script.src = SDK_URL; script.async = true; script.onload = start; script.onerror = () => reject(new Error('Canva script blocked'));
    document.head.appendChild(script);
  });
}

export function EditInCanvaButton({ service, label = 'Edit in Canva', title }: { service: Service; label?: string; title?: string }) {
  const { navigate } = useRouter();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const spec = service.canva;
  if (!spec || spec.kind !== 'custom') return null;
  const size = `${spec.width} × ${spec.height} px`;
  const quoteHref = `/quote?service=${encodeURIComponent(service.id)}`;

  const start = async () => {
    if (!API_KEY) { setOpen(true); return; }
    try {
      const api = await loadCanvaButton();
      api.createDesign({
        design: { type: 'Custom', dimensions: { width: spec.width, height: spec.height, units: 'px' } },
        editor: { publishLabel: 'Send to the studio' },
        onDesignPublish: (result) => {
          const url = result.exportUrl ?? '';
          navigate(url.startsWith('https://') ? `${quoteHref}&link=${encodeURIComponent(url)}` : quoteHref);
        },
      });
    } catch { setOpen(true); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${spec.width} x ${spec.height}`); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* clipboard not available */ }
  };

  return (
    <>
      <Button variant="dark" onClick={() => void start()} className="justify-center" data-testid="design-in-canva">{label} <ArrowRight size={15} /></Button>
      <Modal open={open} onClose={() => setOpen(false)} maxWidth="max-w-lg" labelledBy="canva-guide-title">
        <div className="p-7 sm:p-8" data-testid="canva-guide">
          <h2 id="canva-guide-title" className="pr-10 font-display text-2xl font-semibold tracking-[-0.02em]">Design it in Canva</h2>
          <p className="mt-2 text-sm leading-6 text-[#686a70]">{title ?? service.title}. You use your own free Canva account; nothing is saved on this website.</p>
          <ol className="mt-5 space-y-3 text-sm leading-6 text-[#3c3e43]">
            <li className="flex gap-3"><b className="text-[#e42b52]">1</b><span>Open Canva and choose <b>Create a design</b>, then <b>Custom size</b>.</span></li>
            <li className="flex gap-3"><b className="text-[#e42b52]">2</b><span>Type this size: <b data-testid="canva-size">{size}</b></span></li>
            <li className="flex gap-3"><b className="text-[#e42b52]">3</b><span>Design it, then press <b>Share</b> and <b>Copy link</b> (anyone with the link can view).</span></li>
            <li className="flex gap-3"><b className="text-[#e42b52]">4</b><span>Come back here and paste the link in your enquiry. We check it, polish it and print it.</span></li>
          </ol>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button variant="outline" onClick={() => void copy()} className="justify-center">{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Size copied' : 'Copy size'}</Button>
            <LinkButton variant="coral" href="https://www.canva.com/" external className="justify-center"><ExternalLink size={15} /> Open Canva</LinkButton>
            <LinkButton variant="dark" href={quoteHref} className="justify-center">I have my design link <ArrowRight size={15} /></LinkButton>
          </div>
        </div>
      </Modal>
    </>
  );
}
