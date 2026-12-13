import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Film, ImagePlus, Music2, Pause, Play, Scissors, Trash2, Type, Volume2, VolumeX } from 'lucide-react';
import { useRouter } from '@/lib/router';

/**
 * In-browser video studio. Everything (preview, mixing, export) runs on the customer's device with
 * built-in browser APIs (canvas, Web Audio, MediaRecorder): no upload, no server rendering, no cost.
 * Media is never uploaded or stored by this page.
 */

type Clip = {
  id: string;
  kind: 'video' | 'image';
  name: string;
  url: string;
  sourceDuration: number; // seconds (images: 30 = maximum on-screen time)
  start: number; // trim in (video only)
  end: number; // trim out; for images start is 0 and end is the on-screen time
  fit: 'cover' | 'contain';
  muted: boolean;
  filter: 'none' | 'warm' | 'mono' | 'vivid';
};

type Overlay = {
  id: string;
  text: string;
  at: number;
  length: number;
  size: number;
  color: string;
  position: 'top' | 'center' | 'bottom';
  style: 'bold' | 'outline' | 'box';
};

const ASPECTS = {
  '9:16': { label: 'Reel / Story 9:16', width: 720, height: 1280 },
  '1:1': { label: 'Post 1:1', width: 720, height: 720 },
  '16:9': { label: 'YouTube 16:9', width: 1280, height: 720 },
} as const;
type AspectId = keyof typeof ASPECTS;

const FILTERS: Record<Clip['filter'], string> = {
  none: 'none',
  warm: 'sepia(0.35) saturate(1.3) brightness(1.05)',
  mono: 'grayscale(1) contrast(1.1)',
  vivid: 'saturate(1.6) contrast(1.1)',
};

const MAX_FILE_BYTES = 300 * 1024 * 1024;
const uid = () => Math.random().toString(36).slice(2, 10);
const clipLength = (clip: Clip) => Math.max(0.2, clip.end - clip.start);
const fmt = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}.${Math.floor((seconds % 1) * 10)}`;

export default function VideoStudioPage() {
  const { navigate } = useRouter();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRef = useRef(new Map<string, HTMLVideoElement | HTMLImageElement>());
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const audioRef = useRef<{ ctx: AudioContext; dest: MediaStreamAudioDestinationNode; speakers: GainNode; clipGains: Map<string, GainNode>; musicGain?: GainNode; wired: Set<string>; musicWired: boolean } | null>(null);
  const rafRef = useRef(0);
  const playStartRef = useRef({ wall: 0, at: 0 });
  const timeRef = useRef(0);
  const activeClipRef = useRef<string>('');
  const exportRef = useRef<{ recorder: MediaRecorder; chunks: Blob[] } | null>(null);

  const [aspect, setAspect] = useState<AspectId>('9:16');
  const [clips, setClips] = useState<Clip[]>([]);
  const [overlays, setOverlays] = useState<Overlay[]>([]);
  const [selected, setSelected] = useState<{ type: 'clip' | 'text'; id: string } | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [musicName, setMusicName] = useState('');
  const [musicVolume, setMusicVolume] = useState(0.6);
  const [message, setMessage] = useState('');
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState<{ url: string; ext: string } | null>(null);

  const total = useMemo(() => clips.reduce((sum, clip) => sum + clipLength(clip), 0), [clips]);
  const totalRef = useRef(0);
  totalRef.current = total;
  const clipsRef = useRef(clips);
  clipsRef.current = clips;
  const overlaysRef = useRef(overlays);
  overlaysRef.current = overlays;
  const aspectRef = useRef(aspect);
  aspectRef.current = aspect;

  const spec = ASPECTS[aspect];
  const selectedClip = selected?.type === 'clip' ? clips.find((c) => c.id === selected.id) : undefined;
  const selectedText = selected?.type === 'text' ? overlays.find((o) => o.id === selected.id) : undefined;

  const note = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage((current) => (current === text ? '' : current)), 3500);
  };

  /* ---------------------------------------------------------- audio graph (created on a user gesture) */

  const ensureAudio = useCallback(() => {
    if (!audioRef.current) {
      const ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();
      const speakers = ctx.createGain();
      speakers.connect(ctx.destination);
      audioRef.current = { ctx, dest, speakers, clipGains: new Map(), wired: new Set(), musicWired: false };
    }
    const graph = audioRef.current;
    if (graph.ctx.state === 'suspended') void graph.ctx.resume();
    clipsRef.current.forEach((clip) => {
      const element = mediaRef.current.get(clip.id);
      if (clip.kind !== 'video' || !(element instanceof HTMLVideoElement) || graph.wired.has(clip.id)) return;
      const source = graph.ctx.createMediaElementSource(element);
      const gain = graph.ctx.createGain();
      source.connect(gain);
      gain.connect(graph.dest);
      gain.connect(graph.speakers);
      graph.clipGains.set(clip.id, gain);
      graph.wired.add(clip.id);
    });
    if (musicRef.current && !graph.musicWired) {
      const source = graph.ctx.createMediaElementSource(musicRef.current);
      const gain = graph.ctx.createGain();
      source.connect(gain);
      gain.connect(graph.dest);
      gain.connect(graph.speakers);
      graph.musicGain = gain;
      graph.musicWired = true;
    }
    clipsRef.current.forEach((clip) => {
      const gain = graph.clipGains.get(clip.id);
      if (gain) gain.gain.value = clip.muted ? 0 : 1;
    });
    if (graph.musicGain) graph.musicGain.gain.value = musicVolume;
    return graph;
  }, [musicVolume]);

  useEffect(() => {
    const graph = audioRef.current;
    if (!graph) return;
    clips.forEach((clip) => {
      const gain = graph.clipGains.get(clip.id);
      if (gain) gain.gain.value = clip.muted ? 0 : 1;
    });
    if (graph.musicGain) graph.musicGain.gain.value = musicVolume;
  }, [clips, musicVolume]);

  /* ---------------------------------------------------------- drawing */

  const locate = (t: number) => {
    let offset = 0;
    for (const clip of clipsRef.current) {
      const length = clipLength(clip);
      if (t < offset + length || clip === clipsRef.current[clipsRef.current.length - 1]) return { clip, local: Math.min(length, Math.max(0, t - offset)) };
      offset += length;
    }
    return null;
  };

  const draw = useCallback((t: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { width, height } = ASPECTS[aspectRef.current];
    ctx.filter = 'none';
    ctx.fillStyle = '#0f1013';
    ctx.fillRect(0, 0, width, height);
    const found = locate(t);
    if (found) {
      const element = mediaRef.current.get(found.clip.id);
      const w = element instanceof HTMLVideoElement ? element.videoWidth : element?.naturalWidth ?? 0;
      const h = element instanceof HTMLVideoElement ? element.videoHeight : element?.naturalHeight ?? 0;
      if (element && w && h) {
        const scale = found.clip.fit === 'cover' ? Math.max(width / w, height / h) : Math.min(width / w, height / h);
        ctx.filter = FILTERS[found.clip.filter];
        ctx.drawImage(element, (width - w * scale) / 2, (height - h * scale) / 2, w * scale, h * scale);
        ctx.filter = 'none';
      }
    } else {
      ctx.fillStyle = '#8a8b90';
      ctx.font = `600 ${Math.round(width / 22)}px DM Sans, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('Add a video or photo to begin', width / 2, height / 2);
    }
    overlaysRef.current.forEach((overlay) => {
      if (t < overlay.at || t > overlay.at + overlay.length) return;
      const fade = Math.min(1, (t - overlay.at) / 0.25, (overlay.at + overlay.length - t) / 0.25);
      const size = Math.round((overlay.size / 100) * width);
      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.font = `800 ${size}px DM Sans, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const y = overlay.position === 'top' ? height * 0.14 : overlay.position === 'center' ? height / 2 : height * 0.84;
      const lines = overlay.text.split('\n');
      lines.forEach((line, index) => {
        const ly = y + (index - (lines.length - 1) / 2) * size * 1.15;
        if (overlay.style === 'box') {
          const metrics = ctx.measureText(line);
          ctx.fillStyle = 'rgba(15,16,19,0.72)';
          ctx.fillRect(width / 2 - metrics.width / 2 - size * 0.4, ly - size * 0.62, metrics.width + size * 0.8, size * 1.24);
        }
        if (overlay.style === 'outline') {
          ctx.lineWidth = Math.max(3, size / 8);
          ctx.strokeStyle = '#0f1013';
          ctx.lineJoin = 'round';
          ctx.strokeText(line, width / 2, ly);
        }
        ctx.fillStyle = overlay.color;
        ctx.fillText(line, width / 2, ly);
      });
      ctx.restore();
    });
  }, []);

  useEffect(() => {
    draw(time);
  }, [draw, time, clips, overlays, aspect]);

  /* ---------------------------------------------------------- playback */

  const pauseAllMedia = () => {
    mediaRef.current.forEach((element) => {
      if (element instanceof HTMLVideoElement) element.pause();
    });
    musicRef.current?.pause();
    activeClipRef.current = '';
  };

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    pauseAllMedia();
    setPlaying(false);
  }, []);

  const finishExport = useCallback(() => {
    const job = exportRef.current;
    if (job && job.recorder.state !== 'inactive') job.recorder.stop();
  }, []);

  const tick = useCallback(() => {
    const { wall, at } = playStartRef.current;
    const t = at + (performance.now() - wall) / 1000;
    if (t >= totalRef.current) {
      timeRef.current = totalRef.current;
      setTime(totalRef.current);
      draw(totalRef.current);
      stop();
      finishExport();
      return;
    }
    timeRef.current = t;
    const found = locate(t);
    if (found) {
      const element = mediaRef.current.get(found.clip.id);
      if (found.clip.id !== activeClipRef.current) {
        pauseAllMedia();
        activeClipRef.current = found.clip.id;
        if (element instanceof HTMLVideoElement) {
          element.currentTime = found.clip.start + found.local;
          void element.play().catch(() => undefined);
        }
        if (musicRef.current && musicRef.current.paused && musicRef.current.src) void musicRef.current.play().catch(() => undefined);
      } else if (element instanceof HTMLVideoElement && Math.abs(element.currentTime - (found.clip.start + found.local)) > 0.35) {
        element.currentTime = found.clip.start + found.local;
      }
    }
    draw(t);
    setTime(t);
    rafRef.current = requestAnimationFrame(tick);
  }, [draw, finishExport, stop]);

  const play = useCallback(() => {
    if (!clipsRef.current.length) return;
    ensureAudio();
    const from = timeRef.current >= totalRef.current - 0.05 ? 0 : timeRef.current;
    timeRef.current = from;
    playStartRef.current = { wall: performance.now(), at: from };
    if (musicRef.current && musicRef.current.src) musicRef.current.currentTime = from;
    activeClipRef.current = '';
    setPlaying(true);
    rafRef.current = requestAnimationFrame(tick);
  }, [ensureAudio, tick]);

  const seek = (t: number) => {
    const value = Math.min(totalRef.current, Math.max(0, t));
    if (playing) stop();
    timeRef.current = value;
    setTime(value);
    const found = locate(value);
    const element = found ? mediaRef.current.get(found.clip.id) : undefined;
    if (found && element instanceof HTMLVideoElement) {
      element.currentTime = found.clip.start + found.local;
      element.onseeked = () => draw(timeRef.current);
    }
  };

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current);
    mediaRef.current.forEach((_, id) => {
      const clip = clipsRef.current.find((c) => c.id === id);
      if (clip) URL.revokeObjectURL(clip.url);
    });
    void audioRef.current?.ctx.close();
  }, []);

  /* ---------------------------------------------------------- media in */

  const addFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) {
        note(`${file.name} is larger than 300 MB. Please choose a smaller file.`);
        continue;
      }
      const isVideo = file.type.startsWith('video/');
      if (!isVideo && !file.type.startsWith('image/')) {
        note(`${file.name} is not a video or image.`);
        continue;
      }
      const url = URL.createObjectURL(file);
      const id = uid();
      try {
        if (isVideo) {
          const video = document.createElement('video');
          video.src = url;
          video.preload = 'auto';
          video.playsInline = true;
          await new Promise<void>((resolve, reject) => {
            video.onloadeddata = () => resolve();
            video.onerror = () => reject(new Error('unreadable'));
          });
          mediaRef.current.set(id, video);
          const duration = Number.isFinite(video.duration) ? video.duration : 5;
          setClips((list) => [...list, { id, kind: 'video', name: file.name, url, sourceDuration: duration, start: 0, end: duration, fit: 'cover', muted: false, filter: 'none' }]);
        } else {
          const image = new Image();
          image.src = url;
          await image.decode();
          mediaRef.current.set(id, image);
          setClips((list) => [...list, { id, kind: 'image', name: file.name, url, sourceDuration: 30, start: 0, end: 4, fit: 'cover', muted: true, filter: 'none' }]);
        }
        setSelected({ type: 'clip', id });
      } catch {
        URL.revokeObjectURL(url);
        note(`${file.name} could not be opened in this browser.`);
      }
    }
  };

  const addMusic = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('audio/')) return note('Please choose an audio file.');
    if (musicRef.current?.src) URL.revokeObjectURL(musicRef.current.src);
    const audio = musicRef.current ?? new Audio();
    audio.src = URL.createObjectURL(file);
    audio.loop = false;
    musicRef.current = audio;
    setMusicName(file.name);
    note('Music added. Only use music you own or are licensed to use.');
  };

  /* ---------------------------------------------------------- editing */

  const patchClip = (id: string, patch: Partial<Clip>) => setClips((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const patchText = (id: string, patch: Partial<Overlay>) => setOverlays((list) => list.map((o) => (o.id === id ? { ...o, ...patch } : o)));

  const moveClip = (id: string, direction: -1 | 1) =>
    setClips((list) => {
      const index = list.findIndex((c) => c.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= list.length) return list;
      const copy = [...list];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });

  const removeClip = (id: string) => {
    setClips((list) => list.filter((c) => c.id !== id));
    const clip = clips.find((c) => c.id === id);
    if (clip) URL.revokeObjectURL(clip.url);
    mediaRef.current.delete(id);
    setSelected(null);
  };

  const splitAtPlayhead = () => {
    const found = locate(timeRef.current);
    if (!found || found.local < 0.3 || clipLength(found.clip) - found.local < 0.3) return note('Move the playhead inside a clip (not at its very edge) to split it.');
    const at = found.clip.start + found.local;
    const id = uid();
    const source = mediaRef.current.get(found.clip.id);
    if (!source) return;
    // A second element lets both halves play independently from the same file.
    let twin: HTMLVideoElement | HTMLImageElement;
    if (source instanceof HTMLVideoElement) {
      twin = document.createElement('video');
      twin.src = found.clip.url;
      twin.preload = 'auto';
      twin.playsInline = true;
    } else {
      twin = source;
    }
    mediaRef.current.set(id, twin);
    setClips((list) => list.flatMap((c) => (c.id === found.clip.id ? [{ ...c, end: at }, { ...c, id, start: at, name: `${c.name} (part 2)` }] : [c])));
  };

  const addText = () => {
    const id = uid();
    setOverlays((list) => [...list, { id, text: 'Your text', at: Math.min(timeRef.current, Math.max(0, totalRef.current - 0.5)), length: Math.min(3, Math.max(1, totalRef.current || 3)), size: 9, color: '#ffffff', position: 'bottom', style: 'outline' }]);
    setSelected({ type: 'text', id });
  };

  /* ---------------------------------------------------------- export */

  const runExport = () => {
    const canvas = canvasRef.current;
    if (!canvas || !clips.length) return;
    if (typeof MediaRecorder === 'undefined') return note('This browser cannot export video. Please use a recent Chrome, Edge or Firefox.');
    const graph = ensureAudio();
    graph.speakers.gain.value = 0; // record silently
    const stream = canvas.captureStream(30);
    graph.dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
    const types = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mime = types.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
    const recorder = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 6_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
    recorder.onstop = () => {
      graph.speakers.gain.value = 1;
      const type = recorder.mimeType || 'video/webm';
      const url = URL.createObjectURL(new Blob(chunks, { type }));
      setResult((previous) => {
        if (previous) URL.revokeObjectURL(previous.url);
        return { url, ext: type.includes('mp4') ? 'mp4' : 'webm' };
      });
      setExporting(false);
      exportRef.current = null;
      note('Your video is ready to download.');
    };
    exportRef.current = { recorder, chunks };
    setResult(null);
    setExporting(true);
    timeRef.current = 0;
    setTime(0);
    recorder.start(250);
    play();
  };

  const cancelExport = () => {
    const job = exportRef.current;
    if (job) {
      job.recorder.ondataavailable = null;
      job.recorder.onstop = () => undefined;
      if (job.recorder.state !== 'inactive') job.recorder.stop();
      exportRef.current = null;
      if (audioRef.current) audioRef.current.speakers.gain.value = 1;
    }
    stop();
    setExporting(false);
  };

  /* ---------------------------------------------------------- ui */

  const field = 'w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none focus:border-[#ffaf70]';
  const label = 'mb-1 mt-3 flex justify-between text-[10px] font-bold uppercase tracking-[0.14em] text-white/45';
  const button = 'inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-white/80 transition hover:border-[#ffaf70] hover:text-white disabled:opacity-40';
  const pxPerSecond = Math.max(40, Math.min(120, 900 / Math.max(total, 1)));

  return (
    <div className="flex h-screen flex-col bg-[#14151a] text-white" data-testid="video-studio">
      <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => navigate('/')} className={button}><ArrowLeft size={15} /> Back</button>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ffaf70]">Video studio</p>
            <h1 className="font-display text-lg font-semibold">Make a reel, ad or invitation video</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {result ? <a href={result.url} download={`shrishti-video.${result.ext}`} className="inline-flex items-center gap-2 rounded-xl bg-[#63d39b] px-4 py-2 text-xs font-bold text-[#14151a]"><Download size={15} /> Download .{result.ext}</a> : null}
          {exporting ? <button type="button" onClick={cancelExport} className={button}>Cancel export</button> : <button type="button" onClick={runExport} disabled={!clips.length} className="inline-flex items-center gap-2 rounded-xl bg-[#e42b52] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"><Film size={15} /> Export video</button>}
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[220px_minmax(0,1fr)_260px] lg:overflow-hidden">
        <aside className="space-y-2 border-white/10 p-4 lg:overflow-y-auto lg:border-r">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">Add</p>
          <label className={`${button} w-full cursor-pointer`}><ImagePlus size={15} /> Video or photo<input type="file" accept="video/*,image/*" multiple onChange={(e) => void addFiles(e)} className="hidden" aria-label="Add video or photo" /></label>
          <button type="button" onClick={addText} className={`${button} w-full`}><Type size={15} /> Text</button>
          <label className={`${button} w-full cursor-pointer`}><Music2 size={15} /> Music<input type="file" accept="audio/*" onChange={addMusic} className="hidden" aria-label="Add music" /></label>
          {musicName ? <p className="truncate text-[10px] text-white/50">{musicName}</p> : null}
          {musicName ? (<><p className={label}><span>Music volume</span><span>{Math.round(musicVolume * 100)}%</span></p><input type="range" min={0} max={1} step={0.05} value={musicVolume} onChange={(e) => setMusicVolume(Number(e.target.value))} className="w-full accent-[#ffaf70]" /></>) : null}
          <p className="pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">Format</p>
          <div className="space-y-1.5">
            {(Object.keys(ASPECTS) as AspectId[]).map((id) => (
              <button key={id} type="button" onClick={() => setAspect(id)} className={`${button} w-full justify-start ${aspect === id ? '!border-[#ffaf70] !text-[#ffaf70]' : ''}`}>{ASPECTS[id].label}</button>
            ))}
          </div>
          <p className="pt-3 text-[10px] leading-4 text-white/35">Your files stay on your device. Use only photos, video and music you own or have permission to use. Best for clips up to about 60 seconds.</p>
        </aside>

        <main className="flex min-h-[360px] min-w-0 flex-col">
          <div className="flex min-h-0 flex-1 items-center justify-center p-4">
            <canvas ref={canvasRef} width={spec.width} height={spec.height} className="max-h-full max-w-full rounded-xl bg-black shadow-[0_20px_60px_rgba(0,0,0,0.5)]" style={{ aspectRatio: `${spec.width} / ${spec.height}`, maxHeight: '52vh' }} aria-label="Video preview" />
          </div>
          <div className="flex items-center gap-3 border-t border-white/10 px-4 py-2.5">
            <button type="button" onClick={() => (playing ? stop() : play())} disabled={!clips.length || exporting} className={`${button} !px-3`} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <Pause size={15} /> : <Play size={15} />}</button>
            <input type="range" min={0} max={Math.max(total, 0.1)} step={0.05} value={time} onChange={(e) => seek(Number(e.target.value))} disabled={exporting} className="flex-1 accent-[#e42b52]" aria-label="Playhead" />
            <span className="w-28 text-right font-mono text-[11px] text-white/60">{fmt(time)} / {fmt(total)}</span>
            <button type="button" onClick={splitAtPlayhead} disabled={!clips.length || exporting} className={button}><Scissors size={14} /> Split</button>
          </div>
          <div className="overflow-x-auto border-t border-white/10 bg-[#101115] px-4 py-3" data-testid="timeline">
            <div className="relative" style={{ width: Math.max(total * pxPerSecond, 300), minHeight: 112 }}>
              <div className="flex gap-0.5">
                {clips.map((clip) => {
                  const width = clipLength(clip) * pxPerSecond;
                  const active = selected?.type === 'clip' && selected.id === clip.id;
                  return (
                    <button key={clip.id} type="button" onClick={() => setSelected({ type: 'clip', id: clip.id })} style={{ width }} className={`h-12 shrink-0 overflow-hidden rounded-lg border px-2 text-left text-[10px] font-semibold ${active ? 'border-[#ffaf70] bg-[#ffaf70]/20' : 'border-white/10 bg-white/10'}`}>
                      <span className="block truncate">{clip.kind === 'video' ? '▶ ' : '▣ '}{clip.name}</span><span className="text-white/45">{clipLength(clip).toFixed(1)}s</span>
                    </button>
                  );
                })}
                {!clips.length ? <p className="py-3 text-xs text-white/35">Your clips appear here in order.</p> : null}
              </div>
              <div className="relative mt-2 h-8">
                {overlays.map((overlay) => (
                  <button key={overlay.id} type="button" onClick={() => setSelected({ type: 'text', id: overlay.id })} style={{ left: overlay.at * pxPerSecond, width: Math.max(30, overlay.length * pxPerSecond) }} className={`absolute top-0 h-7 truncate rounded-md border px-2 text-left text-[10px] font-semibold ${selected?.type === 'text' && selected.id === overlay.id ? 'border-[#e42b52] bg-[#e42b52]/30' : 'border-white/10 bg-[#e42b52]/15'}`}>T {overlay.text.split('\n')[0]}</button>
                ))}
              </div>
              <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#e42b52]" style={{ left: time * pxPerSecond }} />
            </div>
          </div>
        </main>

        <aside className="border-white/10 p-4 lg:overflow-y-auto lg:border-l" data-testid="video-properties">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">Properties</p>
          {!selectedClip && !selectedText ? <p className="mt-4 text-xs leading-5 text-white/40">Select a clip or text on the timeline to change it.</p> : null}
          {selectedClip ? (
            <div>
              <p className="mt-3 truncate text-sm font-semibold">{selectedClip.name}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => moveClip(selectedClip.id, -1)} className={button} aria-label="Move earlier"><ChevronLeft size={14} /></button>
                <button type="button" onClick={() => moveClip(selectedClip.id, 1)} className={button} aria-label="Move later"><ChevronRight size={14} /></button>
                <button type="button" onClick={() => removeClip(selectedClip.id)} className={`${button} flex-1 !text-[#ff7a90]`}><Trash2 size={14} /> Remove</button>
              </div>
              {selectedClip.kind === 'video' ? (
                <>
                  <p className={label}><span>Trim start</span><span>{selectedClip.start.toFixed(1)}s</span></p>
                  <input type="range" min={0} max={Math.max(0, selectedClip.end - 0.3)} step={0.1} value={selectedClip.start} onChange={(e) => patchClip(selectedClip.id, { start: Number(e.target.value) })} className="w-full accent-[#ffaf70]" aria-label="Trim start" />
                  <p className={label}><span>Trim end</span><span>{selectedClip.end.toFixed(1)}s</span></p>
                  <input type="range" min={selectedClip.start + 0.3} max={selectedClip.sourceDuration} step={0.1} value={selectedClip.end} onChange={(e) => patchClip(selectedClip.id, { end: Number(e.target.value) })} className="w-full accent-[#ffaf70]" aria-label="Trim end" />
                  <button type="button" onClick={() => patchClip(selectedClip.id, { muted: !selectedClip.muted })} className={`${button} mt-3 w-full`}>{selectedClip.muted ? <VolumeX size={14} /> : <Volume2 size={14} />} {selectedClip.muted ? 'Sound off' : 'Sound on'}</button>
                </>
              ) : (
                <>
                  <p className={label}><span>Show for</span><span>{selectedClip.end.toFixed(1)}s</span></p>
                  <input type="range" min={1} max={20} step={0.5} value={selectedClip.end} onChange={(e) => patchClip(selectedClip.id, { end: Number(e.target.value) })} className="w-full accent-[#ffaf70]" aria-label="Photo duration" />
                </>
              )}
              <p className={label}><span>Fit</span></p>
              <div className="grid grid-cols-2 gap-2">
                {(['cover', 'contain'] as const).map((fit) => <button key={fit} type="button" onClick={() => patchClip(selectedClip.id, { fit })} className={`${button} capitalize ${selectedClip.fit === fit ? '!border-[#ffaf70] !text-[#ffaf70]' : ''}`}>{fit === 'cover' ? 'Fill' : 'Fit'}</button>)}
              </div>
              <p className={label}><span>Look</span></p>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(FILTERS) as Clip['filter'][]).map((name) => <button key={name} type="button" onClick={() => patchClip(selectedClip.id, { filter: name })} className={`${button} capitalize ${selectedClip.filter === name ? '!border-[#ffaf70] !text-[#ffaf70]' : ''}`}>{name === 'none' ? 'Original' : name}</button>)}
              </div>
            </div>
          ) : null}
          {selectedText ? (
            <div>
              <p className={label}><span>Text</span></p>
              <textarea value={selectedText.text} onChange={(e) => patchText(selectedText.id, { text: e.target.value })} rows={3} className={field} aria-label="Overlay text" />
              <p className={label}><span>Starts at</span><span>{selectedText.at.toFixed(1)}s</span></p>
              <input type="range" min={0} max={Math.max(total, 1)} step={0.1} value={selectedText.at} onChange={(e) => patchText(selectedText.id, { at: Number(e.target.value) })} className="w-full accent-[#ffaf70]" aria-label="Text start" />
              <p className={label}><span>Visible for</span><span>{selectedText.length.toFixed(1)}s</span></p>
              <input type="range" min={0.5} max={Math.max(total, 5)} step={0.1} value={selectedText.length} onChange={(e) => patchText(selectedText.id, { length: Number(e.target.value) })} className="w-full accent-[#ffaf70]" aria-label="Text length" />
              <p className={label}><span>Size</span><span>{selectedText.size}</span></p>
              <input type="range" min={3} max={20} step={0.5} value={selectedText.size} onChange={(e) => patchText(selectedText.id, { size: Number(e.target.value) })} className="w-full accent-[#ffaf70]" aria-label="Text size" />
              <p className={label}><span>Position</span></p>
              <div className="grid grid-cols-3 gap-2">
                {(['top', 'center', 'bottom'] as const).map((p) => <button key={p} type="button" onClick={() => patchText(selectedText.id, { position: p })} className={`${button} capitalize ${selectedText.position === p ? '!border-[#ffaf70] !text-[#ffaf70]' : ''}`}>{p}</button>)}
              </div>
              <p className={label}><span>Style</span></p>
              <div className="grid grid-cols-3 gap-2">
                {(['bold', 'outline', 'box'] as const).map((s) => <button key={s} type="button" onClick={() => patchText(selectedText.id, { style: s })} className={`${button} capitalize ${selectedText.style === s ? '!border-[#ffaf70] !text-[#ffaf70]' : ''}`}>{s}</button>)}
              </div>
              <p className={label}><span>Colour</span></p>
              <input type="color" value={selectedText.color} onChange={(e) => patchText(selectedText.id, { color: e.target.value })} className="h-9 w-full rounded-lg border border-white/10 bg-transparent" aria-label="Text colour" />
              <button type="button" onClick={() => { setOverlays((list) => list.filter((o) => o.id !== selectedText.id)); setSelected(null); }} className={`${button} mt-4 w-full !text-[#ff7a90]`}><Trash2 size={14} /> Remove text</button>
            </div>
          ) : null}
        </aside>
      </div>

      <footer className="flex min-h-[44px] items-center gap-3 border-t border-white/10 px-4 py-2 text-xs text-white/60" role="status">
        {exporting ? <><span className="h-2 w-2 animate-pulse rounded-full bg-[#e42b52]" /> Exporting in real time — keep this tab open ({fmt(time)} / {fmt(total)})</> : message || 'Add clips, trim them, add text and music, then export. Everything stays on your device.'}
      </footer>
    </div>
  );
}
