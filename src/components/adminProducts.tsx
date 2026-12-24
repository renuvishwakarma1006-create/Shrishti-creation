import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type DragEvent } from 'react';
import { Loader2, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Badge, Button, Select, StateMessage } from '@/components/ui';
import { summarize, type ItemState } from '@/lib/productUploadCore';
import { addFiles, cancel, clearFinished, remove, retry, selectAll, setCategory, startUploads, toggleSelect, uploadStore } from '@/lib/productUpload';

/**
 * Admin → Product Manager, stage 2: bulk upload. Every picture becomes a Draft product with no price, hidden from customers.
 * Approval, pricing and publishing are the owner's (enforced by the database), on the review screen of the next stage.
 */
type Cat = { id: string; name: string };
type Counts = { draft: number; pending: number; published: number; failed: number };

const STATE_LABEL: Record<ItemState, string> = { queued: 'Waiting', checking: 'Checking', uploading: 'Uploading', saving: 'Saving', done: 'Uploaded', duplicate: 'Duplicate (skipped)', failed: 'Failed', cancelled: 'Cancelled', invalid: 'Not allowed' };
const STATE_TONE: Record<ItemState, 'neutral' | 'green' | 'coral' | 'muted' | 'dark' | 'peach'> = { queued: 'neutral', checking: 'neutral', uploading: 'peach', saving: 'peach', done: 'green', duplicate: 'muted', failed: 'coral', cancelled: 'muted', invalid: 'coral' };
const mb = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(n > 10485760 ? 0 : 1)} MB`);

export function AdminProductManagerSection() {
  const list = useSyncExternalStore(uploadStore.subscribe, uploadStore.get);
  const running = useSyncExternalStore(uploadStore.subscribe, uploadStore.isRunning);
  const [cats, setCats] = useState<Cat[]>([]);
  const [defaultCat, setDefaultCat] = useState('');
  const [bulkCat, setBulkCat] = useState('');
  const [counts, setCounts] = useState<Counts | null>(null);
  const [note, setNote] = useState<{ tone: 'info' | 'error' | 'success'; text: string } | null>(null);
  const [over, setOver] = useState(false);
  const [adding, setAdding] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const loadCounts = useCallback(async () => {
    if (!supabase) return;
    const n = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;
    const svc = () => supabase!.from('services').select('id', { count: 'exact', head: true });
    const [draft, pending, published, failed] = await Promise.all([
      n(svc().eq('workflow_status', 'draft')), n(svc().eq('workflow_status', 'pending_approval')), n(svc().eq('workflow_status', 'published')),
      n(supabase.from('product_uploads').select('id', { count: 'exact', head: true }).eq('status', 'failed')),
    ]);
    setCounts({ draft, pending, published, failed });
  }, []);

  useEffect(() => {
    if (!supabase) return;
    void supabase.from('service_categories').select('id, name').order('sort_order').then(({ data }) => {
      const c = (data ?? []) as Cat[]; setCats(c); if (c[0]) { setDefaultCat((d) => d || c[0].id); setBulkCat((d) => d || c[0].id); }
    });
    void loadCounts();
  }, [loadCounts]);
  // Refresh the numbers when an upload run finishes.
  useEffect(() => { if (!running) void loadCounts(); }, [running, loadCounts]);

  const add = async (files: File[]) => {
    if (!files.length) return;
    if (!defaultCat) { setNote({ tone: 'error', text: 'Create a category first (Admin → Services).' }); return; }
    setAdding(true); setNote(null);
    try {
      const r = await addFiles(files, defaultCat);
      setNote({ tone: r.added ? 'info' : 'error', text: r.added ? `${r.added} picture(s) added. Check the categories, then press Upload.${r.skipped ? ` ${r.skipped} file(s) skipped (only JPG, PNG, WebP or ZIP).` : ''}` : 'No JPG, PNG or WebP pictures found.' });
    } catch (e) { setNote({ tone: 'error', text: e instanceof Error ? e.message : 'Could not read those files.' }); }
    finally { setAdding(false); }
  };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); void add([...e.dataTransfer.files]); };

  const s = summarize(list.map((i) => i.state));
  const selected = list.filter((i) => i.selected).map((i) => i.key);
  const queued = list.filter((i) => i.state === 'queued').length;
  const retryable = list.filter((i) => i.state === 'failed' || i.state === 'cancelled').length;

  return (
    <div className="space-y-5" data-testid="product-manager">
      <section className="rounded-2xl border border-[#e6e0d8] bg-white p-5 sm:p-6">
        <h2 className="font-display text-xl font-semibold tracking-[-0.03em]">Product Manager</h2>
        <p className="mt-1 text-xs leading-5 text-[#8a8b90]">Upload many product pictures at once. Each becomes a <strong>Draft</strong> with no price, hidden from customers. Only the owner can set prices, approve and publish.</p>
        {counts ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="pm-counts">
            {([['Drafts', counts.draft], ['Awaiting approval', counts.pending], ['Published', counts.published], ['Failed uploads', counts.failed]] as const).map(([label, v]) => (
              <div key={label} className="rounded-xl border border-[#f0ece6] p-3"><p className="text-2xl font-bold">{v}</p><p className="text-xs text-[#686a70]">{label}</p></div>
            ))}
          </div>
        ) : null}
      </section>

      <section className="rounded-2xl border border-[#e6e0d8] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-bold">Category for new pictures
            <Select value={defaultCat} onChange={(e) => setDefaultCat(e.target.value)} className="mt-1 !w-auto" aria-label="Category for new pictures">{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          </label>
        </div>
        <div
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}
          onClick={() => input.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') input.current?.click(); }}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition ${over ? 'border-[#e42b52] bg-[#fff3f5]' : 'border-[#e4ddd4] bg-[#faf8f5] hover:border-[#1e2024]'}`}
          data-testid="pm-dropzone"
        >
          {adding ? <Loader2 className="animate-spin" /> : <Upload size={26} />}
          <p className="text-sm font-bold">{adding ? 'Reading files…' : 'Drop pictures or a ZIP here, or click to choose'}</p>
          <p className="text-xs text-[#686a70]">JPG, JPEG, PNG or WebP, up to 25 MB each. ZIP files are opened here in your browser.</p>
        </div>
        <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp,.zip,application/zip" className="hidden" data-testid="pm-input"
          onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ''; }} />
        {note ? <div className="mt-4"><StateMessage tone={note.tone}>{note.text}</StateMessage></div> : null}
      </section>

      {list.length ? (
        <section className="rounded-2xl border border-[#e6e0d8] bg-white p-5 sm:p-6" data-testid="pm-list">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm font-bold" data-testid="pm-summary">{s.total} picture(s) · {s.done} uploaded · {s.duplicate} duplicate · {s.failed} failed · {s.waiting} waiting</p>
            <div className="ml-auto flex flex-wrap gap-2">
              <Button onClick={() => void startUploads()} disabled={running || !queued} data-testid="pm-start">{running ? <><Loader2 size={14} className="animate-spin" /> Uploading…</> : `Upload ${queued}`}</Button>
              {retryable ? <Button variant="outline" onClick={() => { retry(); void startUploads(); }}><RotateCcw size={14} /> Retry {retryable}</Button> : null}
              <Button variant="outline" onClick={() => clearFinished()}>Clear finished</Button>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-[#faf8f5] p-3 text-xs">
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={selected.length === list.length && list.length > 0} onChange={(e) => selectAll(e.target.checked)} /> Select all</label>
            <span className="text-[#686a70]">{selected.length} selected</span>
            <Select value={bulkCat} onChange={(e) => setBulkCat(e.target.value)} className="!w-auto" aria-label="Category for selected pictures">{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            <Button variant="outline" disabled={!selected.length} onClick={() => setCategory(selected, bulkCat)} data-testid="pm-assign">Set category for selected</Button>
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((i) => (
              <li key={i.key} className="flex gap-3 rounded-xl border border-[#f0ece6] p-3" data-testid="pm-item">
                <input type="checkbox" checked={i.selected} onChange={() => toggleSelect(i.key)} aria-label={`Select ${i.name}`} className="mt-1" />
                <img src={i.previewUrl} alt="" className="h-20 w-20 shrink-0 rounded-lg bg-[#f1ece6] object-cover" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="truncate text-xs font-bold" title={i.name}>{i.name}</p>
                  <p className="text-[11px] text-[#8a8b90]">{mb(i.size)}</p>
                  <Select value={i.categoryId} onChange={(e) => setCategory([i.key], e.target.value)} disabled={i.state !== 'queued' && i.state !== 'failed' && i.state !== 'cancelled'} className="!py-1.5 !text-xs" aria-label={`Category for ${i.name}`}>
                    {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                  <div className="flex items-center gap-2"><Badge tone={STATE_TONE[i.state]}>{STATE_LABEL[i.state]}</Badge>{i.error && i.state !== 'done' ? <span className="truncate text-[11px] text-[#8a8b90]" title={i.error}>{i.error}</span> : null}</div>
                  {i.state === 'uploading' || i.state === 'saving' ? <div className="h-1.5 overflow-hidden rounded-full bg-[#f1ece6]"><div className="h-full bg-[#e42b52] transition-all" style={{ width: `${i.progress}%` }} /></div> : null}
                  <div className="flex gap-2">
                    {i.state === 'queued' || i.state === 'uploading' ? <button type="button" onClick={() => cancel(i.key)} className="text-[11px] font-bold text-[#8a2a2a]"><X size={12} className="inline" /> Cancel</button> : null}
                    {i.state === 'failed' || i.state === 'cancelled' ? <button type="button" onClick={() => { retry([i.key]); void startUploads(); }} className="text-[11px] font-bold"><RotateCcw size={12} className="inline" /> Retry</button> : null}
                    {i.state !== 'uploading' && i.state !== 'saving' && i.state !== 'checking' ? <button type="button" onClick={() => remove(i.key)} className="text-[11px] font-bold text-[#686a70]" aria-label={`Remove ${i.name}`}><Trash2 size={12} className="inline" /> Remove</button> : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
