import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  ArrowLeft, ChevronLeft, ChevronRight, Download, Eye, EyeOff, Film, ImagePlus, Lock, Maximize2, Music2, Pause, Play, Redo2,
  Rewind, FastForward, Scissors, Search, Trash2, Type, Undo2, Unlock, Volume2, VolumeX, X, Square,
} from 'lucide-react';
import { useRouter } from '@/lib/router';
import { GRAPHICS, graphicDataUrl } from '@/data/graphics';
import { CATEGORIES, VIDEO_TEMPLATES, type Category, type Decor, type VideoTemplate } from '@/lib/videoTemplates';

/**
 * In-browser video studio. Preview, mixing and export run on the customer's device with built-in
 * browser APIs (canvas, Web Audio, MediaRecorder): no upload, no server rendering, no cost.
 * Media is never uploaded or stored by this page.
 */

type Adjust = { brightness: number; contrast: number; saturate: number; hue: number; blur: number };
const NEUTRAL: Adjust = { brightness: 100, contrast: 100, saturate: 100, hue: 0, blur: 0 };

type Clip = {
  id: string;
  binId: string; // media bin item this clip uses ('' for generated slides)
  kind: 'video' | 'image' | 'slide';
  name: string;
  url: string;
  sourceDuration: number;
  start: number;
  end: number;
  fit: 'cover' | 'contain';
  muted: boolean;
  look: 'none' | 'warm' | 'mono' | 'vivid' | 'cool';
  adjust: Adjust;
  motion: 'none' | 'zoomIn' | 'zoomOut';
  transition: 'none' | 'fade' | 'slide' | 'zoom' | 'wipe';
  volume: number;
  bg1: string;
  bg2: string;
  decor: Decor;
  accent: string;
};

type Overlay = {
  id: string;
  text: string;
  at: number;
  length: number;
  size: number;
  color: string;
  y: number;
  style: 'bold' | 'outline' | 'box';
  font: 'sans' | 'serif';
  anim: 'fade' | 'slideUp' | 'zoom' | 'type' | 'none';
  /** Built-in sticker (src/data/graphics.ts); when set, drawn instead of text. */
  graphic?: string;
};

const graphicImages = new Map<string, HTMLImageElement>();
function graphicImage(id: string, colour: string, onLoad: () => void): HTMLImageElement | null {
  const key = `${id}|${colour}`;
  const cached = graphicImages.get(key);
  if (cached) return cached.complete && cached.naturalWidth ? cached : null;
  const img = new Image();
  img.onload = onLoad;
  img.src = graphicDataUrl(id, colour);
  graphicImages.set(key, img);
  return null;
}

type BinItem = { id: string; kind: 'video' | 'image'; name: string; url: string; duration: number; thumb: string; peaks: number[] };
type TrackId = 'text' | 'video' | 'music';

const ASPECTS = {
  '9:16': { label: 'Reel / Story 9:16', width: 720, height: 1280 },
  '4:5': { label: 'Instagram 4:5', width: 720, height: 900 },
  '1:1': { label: 'Post 1:1', width: 720, height: 720 },
  '16:9': { label: 'YouTube 16:9', width: 1280, height: 720 },
} as const;
type AspectId = keyof typeof ASPECTS;

const LOOKS: Record<Clip['look'], string> = {
  none: '',
  warm: 'sepia(0.35) saturate(1.3) brightness(1.05)',
  mono: 'grayscale(1) contrast(1.1)',
  vivid: 'saturate(1.6) contrast(1.1)',
  cool: 'hue-rotate(185deg) saturate(0.9) brightness(1.05)',
};

const MAX_FILE_BYTES = 300 * 1024 * 1024;
const WAVE_LIMIT_BYTES = 80 * 1024 * 1024;
const uid = () => Math.random().toString(36).slice(2, 10);
const clipLength = (clip: Clip) => Math.max(0.2, clip.end - clip.start);
const fmt = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}.${Math.floor((seconds % 1) * 10)}`;
const filterFor = (clip: Clip) => {
  const a = clip.adjust;
  const parts = [LOOKS[clip.look], `brightness(${a.brightness}%)`, `contrast(${a.contrast}%)`, `saturate(${a.saturate}%)`, a.hue ? `hue-rotate(${a.hue}deg)` : '', a.blur ? `blur(${a.blur}px)` : ''];
  return parts.filter(Boolean).join(' ');
};
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

/** Animated slide decoration drawn with canvas primitives (no images, so nothing to license). */
function drawDecor(ctx: CanvasRenderingContext2D, kind: Decor, w: number, h: number, t: number, accent: string) {
  if (kind === 'none') return;
  ctx.save();
  ctx.fillStyle = accent;
  ctx.strokeStyle = accent;
  const rand = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  if (kind === 'frame') {
    const m = w * 0.05;
    ctx.lineWidth = Math.max(2, w * 0.004);
    ctx.strokeRect(m, m, w - m * 2, h - m * 2);
    ctx.lineWidth = Math.max(1, w * 0.0018);
    ctx.strokeRect(m * 1.6, m * 1.6, w - m * 3.2, h - m * 3.2);
  } else if (kind === 'circles') {
    [[0.1, 0.12, 0.34], [0.95, 0.3, 0.22], [0.2, 0.92, 0.3], [0.88, 0.88, 0.26]].forEach(([x, y, r], i) => {
      ctx.beginPath();
      ctx.arc(x * w + Math.sin(t * 0.6 + i) * w * 0.015, y * h + Math.cos(t * 0.5 + i) * h * 0.01, r * Math.min(w, h), 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (kind === 'confetti') {
    const colours = ['#ffffff', '#ffd23f', '#ff7a90', '#3bb2f6', '#7cf0b0'];
    for (let i = 0; i < 48; i++) {
      const x = rand(i) * w;
      const y = ((rand(i + 50) * h + t * (60 + rand(i + 9) * 90) * (h / 700)) % (h + 40)) - 20;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * (1 + rand(i + 3)) + i);
      ctx.fillStyle = colours[i % colours.length];
      ctx.globalAlpha = 0.85;
      ctx.fillRect(-w * 0.008, -w * 0.016, w * 0.016, w * 0.032);
      ctx.restore();
    }
  } else if (kind === 'rays') {
    ctx.translate(w / 2, h / 2);
    ctx.rotate(t * 0.08);
    for (let i = 0; i < 14; i++) {
      ctx.rotate((Math.PI * 2) / 14);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.max(w, h), -Math.max(w, h) * 0.08);
      ctx.lineTo(Math.max(w, h), Math.max(w, h) * 0.08);
      ctx.closePath();
      if (i % 2 === 0) ctx.fill();
    }
  } else if (kind === 'stripes') {
    ctx.rotate(-0.35);
    const gap = w * 0.16;
    for (let i = -10; i < 20; i++) ctx.fillRect(i * gap + ((t * 40) % gap), -h, gap * 0.4, h * 3);
  } else if (kind === 'sparkles') {
    for (let i = 0; i < 22; i++) {
      const x = rand(i) * w, y = rand(i + 30) * h;
      const size = (0.5 + 0.5 * Math.sin(t * 2 + i * 1.7)) * w * 0.018 + w * 0.004;
      ctx.beginPath();
      ctx.moveTo(x, y - size * 2); ctx.lineTo(x + size * 0.5, y - size * 0.5); ctx.lineTo(x + size * 2, y); ctx.lineTo(x + size * 0.5, y + size * 0.5);
      ctx.lineTo(x, y + size * 2); ctx.lineTo(x - size * 0.5, y + size * 0.5); ctx.lineTo(x - size * 2, y); ctx.lineTo(x - size * 0.5, y - size * 0.5);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'arch') {
    const mx = w * 0.12, top = h * 0.1, bottom = h * 0.9, r = (w - mx * 2) / 2;
    const arch = (inset: number) => {
      ctx.beginPath();
      ctx.moveTo(mx + inset, bottom - inset);
      ctx.lineTo(mx + inset, top + r + inset * 0.2);
      ctx.bezierCurveTo(mx + inset, top + r * 0.3, w / 2 - r * 0.35, top + inset * 0.2, w / 2, top - r * 0.1 + inset);
      ctx.bezierCurveTo(w / 2 + r * 0.35, top + inset * 0.2, w - mx - inset, top + r * 0.3, w - mx - inset, top + r + inset * 0.2);
      ctx.lineTo(w - mx - inset, bottom - inset);
      ctx.closePath();
    };
    arch(0); ctx.fillStyle = 'rgba(255,244,222,0.96)'; ctx.fill();
    ctx.lineWidth = w * 0.014; ctx.strokeStyle = accent; ctx.stroke();
    arch(w * 0.03); ctx.lineWidth = w * 0.004; ctx.stroke();
    for (let i = 0; i < 26; i++) {
      const y = top + r + ((bottom - top - r) * i) / 25;
      const pulse = 0.6 + 0.4 * Math.sin(t * 2 + i * 0.5);
      ctx.fillStyle = accent; ctx.globalAlpha = pulse;
      [mx - w * 0.04, w - mx + w * 0.04].forEach((x) => { ctx.beginPath(); ctx.arc(x, y, w * 0.007, 0, Math.PI * 2); ctx.fill(); });
    }
    ctx.globalAlpha = 1;
  } else if (kind === 'mandala') {
    const R = Math.min(w, h) * 0.62;
    ctx.translate(w / 2, h / 2);
    [[1, 0.1, 16], [0.72, -0.14, 12], [0.46, 0.2, 8]].forEach(([scale, speed, petals]) => {
      ctx.save(); ctx.rotate(t * speed);
      for (let i = 0; i < petals; i++) {
        ctx.rotate((Math.PI * 2) / petals);
        ctx.beginPath();
        ctx.ellipse(0, -R * scale * 0.7, R * scale * 0.09, R * scale * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
    ctx.beginPath(); ctx.arc(0, 0, R * 0.12, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'paisley') {
    for (let i = 0; i < 9; i++) {
      const x = (((rand(i) * w + t * 14 * (0.5 + rand(i + 4))) % (w + 100)) - 50);
      const y = rand(i + 20) * h;
      const s = w * (0.05 + rand(i + 7) * 0.05);
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6 + Math.sin(t + i) * 0.15);
      ctx.beginPath();
      ctx.moveTo(0, -s * 2);
      ctx.bezierCurveTo(s * 1.6, -s * 1.2, s * 1.4, s * 1.4, -s * 0.2, s * 1.6);
      ctx.bezierCurveTo(-s * 1.6, s * 1.5, -s * 1.3, -s * 0.2, -s * 0.2, -s * 0.5);
      ctx.bezierCurveTo(s * 0.5, -s * 0.8, s * 0.4, -s * 1.2, 0, -s * 2);
      ctx.fill(); ctx.restore();
    }
  }
  ctx.restore();
}

async function computePeaks(url: string, buckets = 160): Promise<number[]> {
  try {
    const response = await fetch(url);
    const data = await response.arrayBuffer();
    const ctx = new AudioContext();
    const buffer = await ctx.decodeAudioData(data);
    void ctx.close();
    const channel = buffer.getChannelData(0);
    const size = Math.max(1, Math.floor(channel.length / buckets));
    return Array.from({ length: buckets }, (_, i) => {
      let max = 0;
      for (let j = i * size; j < Math.min(channel.length, (i + 1) * size); j += Math.max(1, Math.floor(size / 40))) max = Math.max(max, Math.abs(channel[j]));
      return Math.min(1, max);
    });
  } catch {
    return [];
  }
}

function Wave({ peaks, className = '' }: { peaks: number[]; className?: string }) {
  if (!peaks.length) return null;
  return (
    <svg viewBox={`0 0 ${peaks.length} 20`} preserveAspectRatio="none" className={`h-full w-full ${className}`} aria-hidden>
      {peaks.map((p, i) => <rect key={i} x={i} y={10 - Math.max(0.5, p * 10)} width={0.7} height={Math.max(1, p * 20)} rx={0.3} fill="currentColor" />)}
    </svg>
  );
}

function Slider({ label, value, min, max, step = 1, unit = '', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <div className="mt-3">
      <div className="mb-1 flex justify-between text-[10px] font-bold uppercase tracking-[0.14em] text-white/45"><span>{label}</span><span>{Number.isInteger(value) ? value : value.toFixed(1)}{unit}</span></div>
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[#3b8cff]" />
    </div>
  );
}

export default function VideoStudioPage() {
  const { navigate, query } = useRouter();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRef = useRef(new Map<string, HTMLVideoElement | HTMLImageElement>());
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const audioRef = useRef<{ ctx: AudioContext; dest: MediaStreamAudioDestinationNode; speakers: GainNode; clipGains: Map<string, GainNode>; musicGain?: GainNode; wired: Set<string>; musicWired: boolean } | null>(null);
  const rafRef = useRef(0);
  const playStartRef = useRef({ wall: 0, at: 0 });
  const timeRef = useRef(0);
  const activeClipRef = useRef('');
  const exportRef = useRef<{ recorder: MediaRecorder } | null>(null);
  const undoRef = useRef<{ clips: Clip[]; overlays: Overlay[] }[]>([]);
  const redoRef = useRef<{ clips: Clip[]; overlays: Overlay[] }[]>([]);
  const lastPushRef = useRef(0);

  const [aspect, setAspect] = useState<AspectId>(() => {
    const wanted = query.get('format');
    return wanted && wanted in ASPECTS ? (wanted as AspectId) : '9:16';
  });
  const [clips, setClips] = useState<Clip[]>([]);
  const [overlays, setOverlays] = useState<Overlay[]>([]);
  const [imgTick, setImgTick] = useState(0);
  const [stickerCat, setStickerCat] = useState('All');
  const [bin, setBin] = useState<BinItem[]>([]);
  const [binQuery, setBinQuery] = useState('');
  const [sideTab, setSideTab] = useState<'media' | 'templates' | 'stickers'>('templates');
  const [category, setCategory] = useState<Category | 'All'>('All');
  const [pendingTemplate, setPendingTemplate] = useState<VideoTemplate | null>(null);
  const [selected, setSelected] = useState<{ type: 'clip' | 'text'; id: string } | null>(null);
  const [tab, setTab] = useState<'edit' | 'animation' | 'adjust'>('edit');
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [music, setMusic] = useState<{ name: string; duration: number; peaks: number[] } | null>(null);
  const [musicVolume, setMusicVolume] = useState(0.75);
  const [locked, setLocked] = useState<Record<TrackId, boolean>>({ text: false, video: false, music: false });
  const [muted, setMuted] = useState<Record<TrackId, boolean>>({ text: false, video: false, music: false });
  const [hidden, setHidden] = useState<Record<TrackId, boolean>>({ text: false, video: false, music: false });
  const [message, setMessage] = useState('');
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState<{ url: string; ext: string } | null>(null);
  const [, setHistoryTick] = useState(0);

  const total = useMemo(() => clips.reduce((sum, clip) => sum + clipLength(clip), 0), [clips]);
  const live = useRef({ clips, overlays, total, aspect, hidden, muted, musicVolume });
  live.current = { clips, overlays, total, aspect, hidden, muted, musicVolume };

  const spec = ASPECTS[aspect];
  const selectedClip = selected?.type === 'clip' ? clips.find((c) => c.id === selected.id) : undefined;
  const selectedText = selected?.type === 'text' ? overlays.find((o) => o.id === selected.id) : undefined;

  const note = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage((current) => (current === text ? '' : current)), 4000);
  };

  /* ---------------------------------------------------------- undo / redo */

  const pushHistory = (force = false) => {
    const now = Date.now();
    if (!force && now - lastPushRef.current < 700) return;
    lastPushRef.current = now;
    undoRef.current.push({ clips: live.current.clips, overlays: live.current.overlays });
    if (undoRef.current.length > 60) undoRef.current.shift();
    redoRef.current = [];
    setHistoryTick((v) => v + 1);
  };
  const undo = () => {
    const previous = undoRef.current.pop();
    if (!previous) return;
    redoRef.current.push({ clips: live.current.clips, overlays: live.current.overlays });
    setClips(previous.clips);
    setOverlays(previous.overlays);
    setHistoryTick((v) => v + 1);
  };
  const redo = () => {
    const next = redoRef.current.pop();
    if (!next) return;
    undoRef.current.push({ clips: live.current.clips, overlays: live.current.overlays });
    setClips(next.clips);
    setOverlays(next.overlays);
    setHistoryTick((v) => v + 1);
  };

  /* ---------------------------------------------------------- audio graph (created on a user gesture) */

  const applyGains = useCallback(() => {
    const graph = audioRef.current;
    if (!graph) return;
    const { clips: list, muted: m, musicVolume: volume } = live.current;
    list.forEach((clip) => {
      const gain = graph.clipGains.get(clip.id);
      if (gain) gain.gain.value = clip.muted || m.video ? 0 : clip.volume;
    });
    if (graph.musicGain) graph.musicGain.gain.value = m.music ? 0 : volume;
  }, []);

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
    live.current.clips.forEach((clip) => {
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
    applyGains();
    return graph;
  }, [applyGains]);

  useEffect(applyGains, [clips, muted, musicVolume, applyGains]);

  /* ---------------------------------------------------------- drawing */

  const locate = (t: number) => {
    let offset = 0;
    const list = live.current.clips;
    for (const clip of list) {
      const length = clipLength(clip);
      if (t < offset + length || clip === list[list.length - 1]) return { clip, local: Math.min(length, Math.max(0, t - offset)) };
      offset += length;
    }
    return null;
  };

  const draw = useCallback((t: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { width, height } = ASPECTS[live.current.aspect];
    ctx.filter = 'none';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0c0b10';
    ctx.fillRect(0, 0, width, height);
    const found = locate(t);
    if (!found) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = `600 ${Math.round(width / 24)}px DM Sans, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('Add media or pick a template to begin', width / 2, height / 2);
    } else if (!live.current.hidden.video) {
      const { clip, local } = found;
      const progress = local / clipLength(clip);
      const zoom = clip.motion === 'zoomIn' ? 1 + 0.12 * progress : clip.motion === 'zoomOut' ? 1.12 - 0.12 * progress : 1;
      ctx.save();
      const tp = Math.min(1, local / 0.6);
      if (clip.transition === 'fade') ctx.globalAlpha = tp;
      if (clip.transition === 'wipe' && tp < 1) {
        ctx.beginPath();
        ctx.rect(0, 0, width * ease(tp), height);
        ctx.clip();
      }
      ctx.translate(width / 2, height / 2);
      if (clip.transition === 'slide' && tp < 1) ctx.translate((1 - ease(tp)) * width, 0);
      if (clip.transition === 'zoom' && tp < 1) { ctx.globalAlpha = tp; ctx.scale(1 + (1 - ease(tp)) * 0.3, 1 + (1 - ease(tp)) * 0.3); }
      ctx.scale(zoom, zoom);
      ctx.translate(-width / 2, -height / 2);
      if (clip.kind === 'slide') {
        const gradient = ctx.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, clip.bg1);
        gradient.addColorStop(1, clip.bg2);
        ctx.fillStyle = gradient;
        ctx.fillRect(-width, -height, width * 3, height * 3);
        drawDecor(ctx, clip.decor, width, height, t, clip.accent);
      } else {
        const element = mediaRef.current.get(clip.id);
        const w = element instanceof HTMLVideoElement ? element.videoWidth : element?.naturalWidth ?? 0;
        const h = element instanceof HTMLVideoElement ? element.videoHeight : element?.naturalHeight ?? 0;
        if (element && w && h) {
          const scale = clip.fit === 'cover' ? Math.max(width / w, height / h) : Math.min(width / w, height / h);
          ctx.filter = filterFor(clip);
          ctx.drawImage(element, (width - w * scale) / 2, (height - h * scale) / 2, w * scale, h * scale);
        }
      }
      ctx.restore();
      ctx.filter = 'none';
    }
    if (live.current.hidden.text) return;
    live.current.overlays.forEach((overlay) => {
      const age = t - overlay.at;
      if (age < 0 || age > overlay.length) return;
      const fadeOut = Math.min(1, (overlay.length - age) / 0.25);
      const fadeIn = overlay.anim === 'none' ? 1 : Math.min(1, age / 0.3);
      const size = Math.round((overlay.size / 100) * width);
      if (overlay.graphic) {
        const img = graphicImage(overlay.graphic, overlay.color, () => setImgTick((n) => n + 1));
        if (!img) return;
        const pop = overlay.anim === 'zoom' ? 0.5 + 0.5 * ease(age / 0.5) : 1;
        const bob = overlay.anim === 'slideUp' ? Math.sin(age * 2.2) * size * 0.06 : 0;
        const side = size * 2.4 * pop;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(fadeIn, fadeOut));
        ctx.drawImage(img, width / 2 - side / 2, overlay.y * height - side / 2 + bob, side, side);
        ctx.restore();
        return;
      }
      const family = overlay.font === 'serif' ? '"DM Serif Display", Georgia, serif' : 'DM Sans, Arial, sans-serif';
      let text = overlay.text;
      if (overlay.anim === 'type') text = text.slice(0, Math.max(0, Math.floor(age / 0.06)));
      const lines = text.split('\n');
      const y = overlay.y * height;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(fadeIn, fadeOut));
      ctx.translate(width / 2, y);
      if (overlay.anim === 'slideUp') ctx.translate(0, (1 - ease(age / 0.6)) * size * 1.2);
      if (overlay.anim === 'zoom') {
        const s = 0.6 + 0.4 * ease(age / 0.6);
        ctx.scale(s, s);
      }
      ctx.font = `${overlay.font === 'serif' ? 400 : 800} ${size}px ${family}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((line, index) => {
        const ly = (index - (overlay.text.split('\n').length - 1) / 2) * size * 1.18;
        if (overlay.style === 'box' && line) {
          const metrics = ctx.measureText(line);
          ctx.fillStyle = 'rgba(15,16,19,0.72)';
          ctx.fillRect(-metrics.width / 2 - size * 0.4, ly - size * 0.62, metrics.width + size * 0.8, size * 1.24);
        }
        if (overlay.style === 'outline') {
          ctx.lineWidth = Math.max(3, size / 8);
          ctx.strokeStyle = '#0f1013';
          ctx.lineJoin = 'round';
          ctx.strokeText(line, 0, ly);
        }
        ctx.fillStyle = overlay.color;
        ctx.fillText(line, 0, ly);
      });
      ctx.restore();
    });
  }, []);

  useEffect(() => {
    draw(time);
  }, [draw, time, clips, overlays, aspect, hidden, imgTick]);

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
    if (t >= live.current.total) {
      timeRef.current = live.current.total;
      setTime(live.current.total);
      draw(live.current.total);
      stop();
      finishExport();
      return;
    }
    timeRef.current = t;
    const found = locate(t);
    if (found && found.clip.kind !== 'slide') {
      const element = mediaRef.current.get(found.clip.id);
      if (found.clip.id !== activeClipRef.current) {
        pauseAllMedia();
        activeClipRef.current = found.clip.id;
        if (element instanceof HTMLVideoElement) {
          element.currentTime = found.clip.start + found.local;
          void element.play().catch(() => undefined);
        }
        if (musicRef.current?.src && musicRef.current.paused) void musicRef.current.play().catch(() => undefined);
      } else if (element instanceof HTMLVideoElement && Math.abs(element.currentTime - (found.clip.start + found.local)) > 0.35) {
        element.currentTime = found.clip.start + found.local;
      }
    } else if (found && found.clip.id !== activeClipRef.current) {
      pauseAllMedia();
      activeClipRef.current = found.clip.id;
      if (musicRef.current?.src) void musicRef.current.play().catch(() => undefined);
    }
    draw(t);
    setTime(t);
    rafRef.current = requestAnimationFrame(tick);
  }, [draw, finishExport, stop]);

  const play = useCallback(() => {
    if (!live.current.clips.length) return;
    ensureAudio();
    const from = timeRef.current >= live.current.total - 0.05 ? 0 : timeRef.current;
    timeRef.current = from;
    playStartRef.current = { wall: performance.now(), at: from };
    if (musicRef.current?.src) musicRef.current.currentTime = from;
    activeClipRef.current = '';
    setPlaying(true);
    rafRef.current = requestAnimationFrame(tick);
  }, [ensureAudio, tick]);

  const seek = (t: number) => {
    const value = Math.min(live.current.total, Math.max(0, t));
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
    void audioRef.current?.ctx.close();
  }, []);

  /* ---------------------------------------------------------- media in */

  const newClip = (partial: Partial<Clip> & Pick<Clip, 'kind' | 'name'>): Clip => ({
    id: uid(), binId: '', url: '', sourceDuration: 4, start: 0, end: 4, fit: 'cover', muted: false, look: 'none', adjust: { ...NEUTRAL }, motion: 'none', transition: 'none', volume: 1, bg1: '#e42b52', bg2: '#ffaf70', decor: 'none', accent: 'rgba(255,255,255,0.4)', ...partial,
  });

  const loadElement = async (kind: 'video' | 'image', url: string): Promise<HTMLVideoElement | HTMLImageElement> => {
    if (kind === 'image') {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    }
    const video = document.createElement('video');
    video.src = url;
    video.preload = 'auto';
    video.playsInline = true;
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error('unreadable'));
    });
    return video;
  };

  const videoThumb = (video: HTMLVideoElement) =>
    new Promise<string>((resolve) => {
      const done = () => {
        try {
          const c = document.createElement('canvas');
          c.width = 240;
          c.height = Math.round((240 * (video.videoHeight || 9)) / (video.videoWidth || 16));
          c.getContext('2d')?.drawImage(video, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.7));
        } catch {
          resolve('');
        }
      };
      video.onseeked = done;
      video.currentTime = Math.min(0.2, (video.duration || 1) / 2);
    });

  const addToTimeline = async (item: BinItem) => {
    try {
      const element = await loadElement(item.kind, item.url);
      const clip = newClip({
        binId: item.id, kind: item.kind, name: item.name, url: item.url,
        sourceDuration: item.kind === 'video' ? item.duration : 30, end: item.kind === 'video' ? item.duration : 4, muted: item.kind === 'image',
        motion: item.kind === 'image' ? 'zoomIn' : 'none',
      });
      pushHistory(true);
      mediaRef.current.set(clip.id, element);
      setClips((list) => [...list, clip]);
      setSelected({ type: 'clip', id: clip.id });
      setTab('edit');
    } catch {
      note(`${item.name} could not be opened in this browser.`);
    }
  };

  const addFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) { note(`${file.name} is larger than 300 MB. Please choose a smaller file.`); continue; }
      const isVideo = file.type.startsWith('video/');
      if (!isVideo && !file.type.startsWith('image/')) { note(`${file.name} is not a video or image.`); continue; }
      const url = URL.createObjectURL(file);
      try {
        const element = await loadElement(isVideo ? 'video' : 'image', url);
        const item: BinItem = {
          id: uid(), kind: isVideo ? 'video' : 'image', name: file.name, url,
          duration: element instanceof HTMLVideoElement && Number.isFinite(element.duration) ? element.duration : 4,
          thumb: element instanceof HTMLVideoElement ? await videoThumb(element) : url, peaks: [],
        };
        setBin((list) => [...list, item]);
        setSideTab('media');
        await addToTimeline(item);
        if (isVideo && file.size < WAVE_LIMIT_BYTES) void computePeaks(url).then((peaks) => setBin((list) => list.map((b) => (b.id === item.id ? { ...b, peaks } : b))));
      } catch {
        URL.revokeObjectURL(url);
        note(`${file.name} could not be opened in this browser.`);
      }
    }
  };

  const addMusic = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('audio/')) return note('Please choose an audio file.');
    if (musicRef.current?.src) URL.revokeObjectURL(musicRef.current.src);
    const audio = musicRef.current ?? new Audio();
    const url = URL.createObjectURL(file);
    audio.src = url;
    musicRef.current = audio;
    await new Promise<void>((resolve) => { audio.onloadedmetadata = () => resolve(); audio.onerror = () => resolve(); });
    setMusic({ name: file.name, duration: Number.isFinite(audio.duration) ? audio.duration : 0, peaks: [] });
    void computePeaks(url).then((peaks) => setMusic((m) => (m ? { ...m, peaks } : m)));
    note('Music added. Only use music you own or are licensed to use.');
  };

  const removeBin = (id: string) => {
    const item = bin.find((b) => b.id === id);
    if (!item) return;
    pushHistory(true);
    setClips((list) => list.filter((c) => c.binId !== id));
    setBin((list) => list.filter((b) => b.id !== id));
    setSelected(null);
  };

  /* ---------------------------------------------------------- editing */

  const guard = (track: TrackId) => {
    if (locked[track]) { note(`The ${track} track is locked. Unlock it to edit.`); return false; }
    return true;
  };
  const patchClip = (id: string, patch: Partial<Clip>) => { if (!guard('video')) return; pushHistory(); setClips((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c))); };
  const patchText = (id: string, patch: Partial<Overlay>) => { if (!guard('text')) return; pushHistory(); setOverlays((list) => list.map((o) => (o.id === id ? { ...o, ...patch } : o))); };

  const moveClip = (id: string, direction: -1 | 1) => {
    if (!guard('video')) return;
    pushHistory(true);
    setClips((list) => {
      const index = list.findIndex((c) => c.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= list.length) return list;
      const copy = [...list];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const removeClip = (id: string) => { if (!guard('video')) return; pushHistory(true); setClips((list) => list.filter((c) => c.id !== id)); setSelected(null); };

  const splitAtPlayhead = () => {
    if (!guard('video')) return;
    const found = locate(timeRef.current);
    if (!found || found.local < 0.3 || clipLength(found.clip) - found.local < 0.3) return note('Move the playhead inside a clip (not at its very edge) to split it.');
    const at = found.clip.start + found.local;
    const id = uid();
    const source = mediaRef.current.get(found.clip.id);
    if (found.clip.kind !== 'slide') {
      if (!source) return;
      let twin: HTMLVideoElement | HTMLImageElement = source;
      if (source instanceof HTMLVideoElement) {
        twin = document.createElement('video');
        twin.src = found.clip.url;
        twin.preload = 'auto';
        twin.playsInline = true;
      }
      mediaRef.current.set(id, twin);
    }
    pushHistory(true);
    setClips((list) => list.flatMap((c) => (c.id === found.clip.id ? [{ ...c, end: at }, { ...c, id, start: at, transition: 'none', name: `${c.name} (part 2)` }] : [c])));
  };

  const addText = () => {
    if (!guard('text')) return;
    pushHistory(true);
    const id = uid();
    setOverlays((list) => [...list, { id, text: 'Your text', at: Math.min(timeRef.current, Math.max(0, live.current.total - 0.5)), length: Math.min(3, Math.max(1, live.current.total || 3)), size: 9, color: '#ffffff', y: 0.84, style: 'outline', font: 'sans', anim: 'fade' }]);
    setSelected({ type: 'text', id });
    setTab('edit');
  };

  const addSticker = (graphic: string, label: string) => {
    if (!guard('text')) return;
    pushHistory(true);
    const id = uid();
    setOverlays((list) => [...list, { id, text: label, graphic, at: Math.min(timeRef.current, Math.max(0, live.current.total - 0.5)), length: Math.min(4, Math.max(1, live.current.total || 4)), size: 14, color: '#ffd23f', y: 0.5, style: 'bold', font: 'sans', anim: 'zoom' }]);
    setSelected({ type: 'text', id });
    setTab('edit');
  };

  const [captionText, setCaptionText] = useState('');
  const addCaptions = () => {
    if (!guard('text')) return;
    const lines = captionText.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return note('Type one caption per line first.');
    pushHistory(true);
    const each = Math.max(1, Math.min(4, live.current.total ? live.current.total / lines.length : 3));
    const start = timeRef.current;
    setOverlays((list) => [...list, ...lines.map((text, i) => ({ id: uid(), text, at: start + i * each, length: each, size: 6, color: '#ffffff', y: 0.86, style: 'box' as const, font: 'sans' as const, anim: 'fade' as const }))]);
    setCaptionText('');
    note(`${lines.length} captions added from the playhead. Select one on the timeline to restyle it.`);
  };

  const addSlide = (bg1 = '#e42b52', bg2 = '#ffaf70') => {
    if (!guard('video')) return;
    pushHistory(true);
    const clip = newClip({ kind: 'slide', name: 'Colour slide', end: 4, bg1, bg2, muted: true });
    setClips((list) => [...list, clip]);
    setSelected({ type: 'clip', id: clip.id });
    setTab('edit');
  };

  const applyTemplate = (template: VideoTemplate, mode: 'replace' | 'append') => {
    pushHistory(true);
    const base = mode === 'replace' ? [] : live.current.clips;
    let cursor = mode === 'replace' ? 0 : live.current.total;
    const newClips: Clip[] = [];
    const newOverlays: Overlay[] = [];
    template.slides.forEach((slide, index) => {
      newClips.push(newClip({ kind: 'slide', name: `${template.name} ${index + 1}`, end: slide.length, bg1: slide.bg1, bg2: slide.bg2, decor: slide.decor ?? 'none', accent: slide.accent ?? 'rgba(255,255,255,0.4)', muted: true, transition: 'fade' }));
      slide.texts.forEach((t) => newOverlays.push({ id: uid(), text: t.text, at: cursor + 0.3 + (t.delay ?? 0), length: Math.max(1, slide.length - 0.6 - (t.delay ?? 0)), size: t.size, color: t.color, y: t.y, style: t.style, font: t.font, anim: t.anim }));
      cursor += slide.length;
    });
    if (mode === 'replace') {
      setOverlays(newOverlays);
      if (template.aspect) setAspect(template.aspect);
      seek(0);
    } else {
      setOverlays((list) => [...list, ...newOverlays]);
    }
    setClips([...base, ...newClips]);
    setSelected({ type: 'clip', id: newClips[0].id });
    setTab('edit');
    setPendingTemplate(null);
    note(`${template.name} added. Select any text on the timeline to put in your own wording.`);
  };

  const chooseTemplate = (template: VideoTemplate) => {
    if (!live.current.clips.length && !live.current.overlays.length) applyTemplate(template, 'replace');
    else setPendingTemplate(template);
  };

  /* ---------------------------------------------------------- export */

  const runExport = () => {
    const canvas = canvasRef.current;
    if (!canvas || !clips.length) return;
    if (typeof MediaRecorder === 'undefined') return note('This browser cannot export video. Please use a recent Chrome, Edge or Firefox.');
    const graph = ensureAudio();
    graph.speakers.gain.value = 0;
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
      setResult((previous) => { if (previous) URL.revokeObjectURL(previous.url); return { url, ext: type.includes('mp4') ? 'mp4' : 'webm' }; });
      setExporting(false);
      exportRef.current = null;
      note('Your video is ready to download.');
    };
    exportRef.current = { recorder };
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

  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const wanted = query.get('template');
    const template = wanted ? VIDEO_TEMPLATES.find((t) => t.id === wanted) : undefined;
    if (template) applyTemplate(template, 'replace');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------------------------------------------------- keyboard */

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) && !(target as HTMLInputElement).type?.match(/range|color/)) return;
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); }
      else if (mod && event.key.toLowerCase() === 'y') { event.preventDefault(); redo(); }
      else if (event.key === ' ' && target?.tagName !== 'BUTTON') { event.preventDefault(); if (exporting) return; if (playing) stop(); else play(); }
      else if ((event.key === 'Delete' || event.key === 'Backspace') && selected) {
        event.preventDefault();
        if (selected.type === 'clip') removeClip(selected.id);
        else if (guard('text')) { pushHistory(true); setOverlays((list) => list.filter((o) => o.id !== selected.id)); setSelected(null); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* ---------------------------------------------------------- ui */

  const glass = 'rounded-xl border border-white/[0.06] bg-[#1b1c21]';
  const button = 'inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-bold text-white/80 transition hover:border-[#3b8cff] hover:text-white disabled:opacity-40';
  const on = '!border-[#3b8cff] !bg-[#3b8cff]/15 !text-[#cfe2ff]';
  const pxPerSecond = Math.max(36, Math.min(110, 760 / Math.max(total, 1)));
  const timelineWidth = Math.max(total * pxPerSecond, 320);
  const filteredBin = bin.filter((b) => b.name.toLowerCase().includes(binQuery.toLowerCase()));
  const lanes = (() => {
    const ends: number[] = [];
    const map = new Map<string, number>();
    [...overlays].sort((a, b) => a.at - b.at).forEach((o) => {
      let lane = ends.findIndex((end) => end <= o.at + 0.01);
      if (lane < 0) { lane = ends.length; ends.push(0); }
      ends[lane] = o.at + Math.max(o.length, 34 / pxPerSecond);
      map.set(o.id, lane);
    });
    return { map, count: Math.max(1, ends.length) };
  })();
  const textTrackHeight = Math.max(48, lanes.count * 28 + 12);
  const ruleStep = total > 40 ? 10 : total > 15 ? 5 : 1;

  const TrackHeader = ({ id, icon, height = 48 }: { id: TrackId; icon: ReactNode; height?: number }) => (
    <div style={{ height }} className="flex items-center gap-1.5 rounded-xl bg-white/[0.04] px-2 text-white/60">
      <span className="text-white/40">{icon}</span>
      <button type="button" aria-label={`${locked[id] ? 'Unlock' : 'Lock'} ${id} track`} onClick={() => setLocked((s) => ({ ...s, [id]: !s[id] }))} className={locked[id] ? 'text-[#3b8cff]' : 'hover:text-white'}>{locked[id] ? <Lock size={13} /> : <Unlock size={13} />}</button>
      {id !== 'text' ? <button type="button" aria-label={`${muted[id] ? 'Unmute' : 'Mute'} ${id} track`} onClick={() => setMuted((s) => ({ ...s, [id]: !s[id] }))} className={muted[id] ? 'text-[#3b8cff]' : 'hover:text-white'}>{muted[id] ? <VolumeX size={13} /> : <Volume2 size={13} />}</button> : null}
      {id !== 'music' ? <button type="button" aria-label={`${hidden[id] ? 'Show' : 'Hide'} ${id} track`} onClick={() => setHidden((s) => ({ ...s, [id]: !s[id] }))} className={hidden[id] ? 'text-[#3b8cff]' : 'hover:text-white'}>{hidden[id] ? <EyeOff size={13} /> : <Eye size={13} />}</button> : null}
    </div>
  );

  const tabs: { id: typeof tab; label: string }[] = [
    { id: 'edit', label: selectedText ? 'Text' : 'Video' },
    { id: 'animation', label: 'Animation' },
    { id: 'adjust', label: 'Adjust' },
  ];

  return (
    <div className="flex h-screen flex-col bg-[#121316] text-white" data-testid="video-studio">
      <header className={`${glass} m-3 mb-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5`}>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate('/')} className={button}><ArrowLeft size={15} /> Back</button>
          <button type="button" onClick={undo} disabled={!undoRef.current.length} aria-label="Undo" className={button}><Undo2 size={15} /></button>
          <button type="button" onClick={redo} disabled={!redoRef.current.length} aria-label="Redo" className={button}><Redo2 size={15} /></button>
        </div>
        <div className="flex items-center gap-2">
          <select value={aspect} onChange={(e) => setAspect(e.target.value as AspectId)} aria-label="Video format" className="rounded-xl border border-white/10 bg-[#1a1520] px-3 py-2 text-xs font-bold text-white/80">
            {(Object.keys(ASPECTS) as AspectId[]).map((id) => <option key={id} value={id}>{ASPECTS[id].label}</option>)}
          </select>
          {result ? <a href={result.url} download={`shrishti-video.${result.ext}`} className="inline-flex items-center gap-2 rounded-xl bg-[#63d39b] px-4 py-2 text-xs font-bold text-[#14151a]"><Download size={15} /> Download .{result.ext}</a> : null}
          {exporting ? <button type="button" onClick={cancelExport} className={button}>Cancel export</button> : <button type="button" onClick={runExport} disabled={!clips.length} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#3b8cff] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"><Film size={15} /> Export video</button>}
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 lg:grid-cols-[72px_230px_minmax(0,1fr)_280px] lg:overflow-hidden">
        {/* ------------------------------------------------ icon rail + side panel */}
        <nav className={`${glass} flex flex-row items-center gap-1 p-2 lg:flex-col lg:py-3`} aria-label="Video tools">
          <label className="mb-1 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#2563eb] text-white shadow-lg hover:bg-[#3b8cff]" title="Add video or photo" aria-label="Add video or photo"><span className="text-xl leading-none">+</span><input type="file" accept="video/*,image/*" multiple onChange={(e) => void addFiles(e)} className="hidden" /></label>
          {([['templates', 'Templates', Film], ['stickers', 'Elements', Square], ['media', `Media${bin.length ? ` (${bin.length})` : ''}`, ImagePlus]] as const).map(([id, label, Icon]) => (
            <button key={id} type="button" onClick={() => setSideTab(id)} aria-pressed={sideTab === id} className={`flex w-14 shrink-0 flex-col items-center gap-0.5 rounded-lg py-2 text-[9px] font-semibold ${sideTab === id ? 'bg-white/10 text-white' : 'text-white/45 hover:text-white'}`}><Icon size={18} />{label}</button>
          ))}
          <button type="button" onClick={addText} className="flex w-14 shrink-0 flex-col items-center gap-0.5 rounded-lg py-2 text-[9px] font-semibold text-white/45 hover:text-white"><Type size={18} />Text</button>
          <label className="flex w-14 shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded-lg py-2 text-[9px] font-semibold text-white/45 hover:text-white"><Music2 size={18} />Audio<input type="file" accept="audio/*" onChange={(e) => void addMusic(e)} className="hidden" aria-label="Add music" /></label>
          <button type="button" onClick={() => addSlide()} className="flex w-14 shrink-0 flex-col items-center gap-0.5 rounded-lg py-2 text-[9px] font-semibold text-white/45 hover:text-white"><Square size={18} />Slide</button>
        </nav>
        <aside className={`${glass} flex min-h-[260px] flex-col p-3 lg:overflow-hidden`}>
          <h2 className="font-display text-lg font-semibold"><Film size={15} className="mr-1.5 inline text-[#3b8cff]" />Video studio</h2>


          {sideTab === 'stickers' ? (
            <div className="p-3" data-testid="video-stickers">
              <p className="mb-2 text-[11px] text-white/50">Built-in graphics — click to add on top of your video. Recolour and resize on the right.</p>
              <div className="mb-2 flex flex-wrap gap-1">{['All', ...Array.from(new Set(GRAPHICS.map((g) => g.category)))].map((c) => <button key={c} type="button" onClick={() => setStickerCat(c)} className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${stickerCat === c ? 'border-[#3b8cff] bg-[#3b8cff]/20 text-[#cfe2ff]' : 'border-white/10 text-white/50'}`}>{c}</button>)}</div>
              <div className="grid grid-cols-4 gap-1.5">{GRAPHICS.filter((g) => stickerCat === 'All' || g.category === stickerCat).map((g) => (
                <button key={g.id} type="button" title={g.label} aria-label={`Add ${g.label}`} onClick={() => addSticker(g.id, g.label)} className="flex aspect-square shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 p-1.5 transition hover:border-[#3b8cff] hover:bg-white/10"><img src={graphicDataUrl(g.id, '#ffd23f')} alt="" className="h-full w-full" /></button>))}</div>
            </div>
          ) : null}
          {sideTab === 'templates' ? (
            <div className="mt-3 flex min-h-0 flex-1 flex-col" data-testid="video-templates">
              <div className="flex flex-wrap gap-1.5">
                {(['All', ...CATEGORIES] as const).map((c) => <button key={c} type="button" onClick={() => setCategory(c)} className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${category === c ? 'border-[#3b8cff] bg-[#3b8cff]/20 text-[#cfe2ff]' : 'border-white/10 text-white/55 hover:text-white'}`}>{c}</button>)}
              </div>
              {pendingTemplate ? (
                <div className="mt-3 rounded-xl border border-[#3b8cff]/40 bg-[#3b8cff]/10 p-3 text-xs">
                  <p className="font-semibold">Use “{pendingTemplate.name}”?</p>
                  <p className="mt-1 text-[11px] leading-4 text-white/55">You already have clips on the timeline.</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => applyTemplate(pendingTemplate, 'replace')} className={`${button} !bg-[#3b8cff]/25`}>Start fresh</button>
                    <button type="button" onClick={() => applyTemplate(pendingTemplate, 'append')} className={button}>Add to end</button>
                  </div>
                  <button type="button" onClick={() => setPendingTemplate(null)} className="mt-2 w-full text-[11px] text-white/45 hover:text-white">Cancel</button>
                </div>
              ) : null}
              <div className="mt-3 grid min-h-0 flex-1 auto-rows-min grid-cols-2 content-start gap-2.5 overflow-y-auto pr-1">
                {VIDEO_TEMPLATES.filter((t) => category === 'All' || t.category === category).map((template) => {
                  const first = template.slides[0].texts[0];
                  return (
                    <button key={template.id} type="button" onClick={() => chooseTemplate(template)} aria-label={`Use template ${template.name}`} className="group flex shrink-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-black/30 text-left transition hover:-translate-y-0.5 hover:border-[#3b8cff]">
                      <span className="relative flex aspect-[3/4] w-full shrink-0 items-center justify-center overflow-hidden p-2 text-center" style={{ background: `linear-gradient(135deg, ${template.slides[0].bg1}, ${template.slides[0].bg2})` }}>
                        <span className="absolute left-1.5 top-1.5 rounded bg-black/50 px-1.5 py-0.5 text-[8px] font-bold text-white/90">{template.aspect ?? '9:16'} · {template.slides.length} scenes</span>
                        <span className="text-[13px] font-bold leading-tight [text-shadow:0_1px_2px_rgba(0,0,0,0.25)]" style={{ color: first.color, fontFamily: first.font === 'serif' ? 'Georgia, serif' : undefined }}>{first.text.split('\n')[0]}</span>
                      </span>
                      <span className="block px-2 py-1.5"><span className="block truncate text-[11px] font-bold">{template.name}</span><span className="block truncate text-[9px] text-white/40">{template.category}</span></span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[10px] leading-4 text-white/30">Every template uses placeholder wording. Replace it with your own names, dates and details.</p>
            </div>
          ) : (
            <>
              <label className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs"><Search size={13} className="text-white/40" /><input value={binQuery} onChange={(e) => setBinQuery(e.target.value)} placeholder="Search" aria-label="Search media" className="w-full bg-transparent outline-none placeholder:text-white/30" /></label>
              <div className="mt-3 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1" data-testid="media-bin">
                {filteredBin.map((item) => (
                  <div key={item.id} className="group relative overflow-hidden rounded-xl border border-white/10 bg-black/30">
                    <button type="button" onClick={() => void addToTimeline(item)} className="block w-full text-left" aria-label={`Add ${item.name} to timeline`}>
                      <div className="relative aspect-video bg-black/40">{item.thumb ? <img src={item.thumb} alt="" className="h-full w-full object-cover" /> : null}<span className="absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-semibold">{item.kind === 'video' ? fmt(item.duration).slice(0, 5) : 'Photo'}</span></div>
                      <p className="truncate px-2 py-1.5 text-[10px] text-white/70">{item.name}</p>
                    </button>
                    <button type="button" onClick={() => removeBin(item.id)} aria-label={`Remove ${item.name}`} className="absolute right-1 top-1 hidden rounded-full bg-black/70 p-1 text-white/80 group-hover:block"><X size={11} /></button>
                  </div>
                ))}
                {!bin.length ? <p className="rounded-xl border border-dashed border-white/15 p-4 text-center text-[11px] leading-5 text-white/40">Add videos or photos from your device with the “Video or photo” button. Click a thumbnail to place it on the timeline again.</p> : null}
              </div>
              <p className="mt-2 text-[10px] leading-4 text-white/30">Files stay on your device. Use only media and music you own or may use.</p>
            </>
          )}
        </aside>

        {/* ------------------------------------------------ preview */}
        <main className="flex min-h-[380px] min-w-0 flex-col gap-3">
          <div ref={stageRef} className={`${glass} relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3 pb-[72px]`}>
            <canvas ref={canvasRef} width={spec.width} height={spec.height} className="max-h-full max-w-full rounded-xl bg-black shadow-[0_20px_60px_rgba(0,0,0,0.55)]" style={{ aspectRatio: `${spec.width} / ${spec.height}`, maxHeight: '100%' }} aria-label="Video preview" />
            <div className="absolute inset-x-4 bottom-4 flex items-center gap-2 rounded-2xl border border-white/10 bg-black/55 px-3 py-2 backdrop-blur-md">
              <button type="button" onClick={() => (playing ? stop() : play())} disabled={!clips.length || exporting} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40" aria-label={playing ? 'Pause' : 'Play'}>{playing ? <Pause size={14} /> : <Play size={14} />}</button>
              <button type="button" onClick={() => seek(time - 5)} disabled={exporting} aria-label="Back 5 seconds" className="text-white/60 hover:text-white"><Rewind size={15} /></button>
              <button type="button" onClick={() => seek(time + 5)} disabled={exporting} aria-label="Forward 5 seconds" className="text-white/60 hover:text-white"><FastForward size={15} /></button>
              <span className="font-mono text-[11px] text-white/70">{fmt(time)}<span className="text-white/35"> / {fmt(total)}</span></span>
              <input type="range" min={0} max={Math.max(total, 0.1)} step={0.05} value={time} onChange={(e) => seek(Number(e.target.value))} disabled={exporting} className="min-w-0 flex-1 accent-[#3b8cff]" aria-label="Playhead" />
              <button type="button" onClick={() => void stageRef.current?.requestFullscreen?.()} aria-label="Full screen" className="text-white/60 hover:text-white"><Maximize2 size={15} /></button>
            </div>
          </div>
        </main>

        {/* ------------------------------------------------ right panel */}
        <aside className={`${glass} flex min-h-[260px] flex-col p-3 lg:overflow-y-auto`} data-testid="video-properties">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/30 p-1 text-[11px] font-bold">
            {tabs.map((t) => <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`rounded-lg px-1 py-2 ${tab === t.id ? 'bg-white/12 text-white' : 'text-white/45 hover:text-white'}`}>{t.label}</button>)}
          </div>

          {tab === 'edit' ? (
            <div className="mt-2">
              <div className="rounded-xl bg-black/25 p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/40">Music</p>
                <p className="flex items-end justify-between font-display text-2xl"><span>Volume</span><span>{Math.round(musicVolume * 100)}%</span></p>
                <input type="range" min={0} max={1} step={0.05} value={musicVolume} onChange={(e) => setMusicVolume(Number(e.target.value))} aria-label="Music volume" className="mt-1 w-full accent-[#3b8cff]" />
                <p className="mt-1 truncate text-[11px] text-white/45">{music ? music.name : 'No music yet. Use the Music button above.'}</p>
              </div>
              {selectedClip ? (
                <div>
                  <p className="mt-4 truncate text-sm font-semibold">{selectedClip.name}</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => moveClip(selectedClip.id, -1)} className={button} aria-label="Move earlier"><ChevronLeft size={14} /></button>
                    <button type="button" onClick={() => moveClip(selectedClip.id, 1)} className={button} aria-label="Move later"><ChevronRight size={14} /></button>
                    <button type="button" onClick={() => removeClip(selectedClip.id)} className={`${button} flex-1 !text-[#3b8cff]`}><Trash2 size={14} /> Remove</button>
                  </div>
                  {selectedClip.kind === 'video' ? (
                    <>
                      <Slider label="Trim start" value={selectedClip.start} min={0} max={Math.max(0, selectedClip.end - 0.3)} step={0.1} unit="s" onChange={(v) => patchClip(selectedClip.id, { start: v })} />
                      <Slider label="Trim end" value={selectedClip.end} min={selectedClip.start + 0.3} max={selectedClip.sourceDuration} step={0.1} unit="s" onChange={(v) => patchClip(selectedClip.id, { end: v })} />
                      <Slider label="Clip volume" value={Math.round(selectedClip.volume * 100)} min={0} max={100} unit="%" onChange={(val) => patchClip(selectedClip.id, { volume: val / 100 })} />
                      <button type="button" onClick={() => patchClip(selectedClip.id, { muted: !selectedClip.muted })} className={`${button} mt-3 w-full`}>{selectedClip.muted ? <VolumeX size={14} /> : <Volume2 size={14} />} {selectedClip.muted ? 'Sound off' : 'Sound on'}</button>
                    </>
                  ) : (
                    <Slider label="Show for" value={selectedClip.end} min={1} max={30} step={0.5} unit="s" onChange={(v) => patchClip(selectedClip.id, { end: v })} />
                  )}
                  {selectedClip.kind === 'slide' ? (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">Colour 1<input type="color" aria-label="Slide colour 1" value={selectedClip.bg1} onChange={(e) => patchClip(selectedClip.id, { bg1: e.target.value })} className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-transparent" /></label>
                      <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">Colour 2<input type="color" aria-label="Slide colour 2" value={selectedClip.bg2} onChange={(e) => patchClip(selectedClip.id, { bg2: e.target.value })} className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-transparent" /></label>
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {(['cover', 'contain'] as const).map((fit) => <button key={fit} type="button" onClick={() => patchClip(selectedClip.id, { fit })} className={`${button} ${selectedClip.fit === fit ? on : ''}`}>{fit === 'cover' ? 'Fill frame' : 'Fit inside'}</button>)}
                    </div>
                  )}
                </div>
              ) : null}
              {selectedText ? (
                <div>
                  <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">Text</p>
                  <textarea value={selectedText.text} onChange={(e) => patchText(selectedText.id, { text: e.target.value })} rows={3} aria-label="Overlay text" className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs outline-none focus:border-[#3b8cff]" />
                  <Slider label="Starts at" value={selectedText.at} min={0} max={Math.max(total, 1)} step={0.1} unit="s" onChange={(v) => patchText(selectedText.id, { at: v })} />
                  <Slider label="Visible for" value={selectedText.length} min={0.5} max={Math.max(total, 5)} step={0.1} unit="s" onChange={(v) => patchText(selectedText.id, { length: v })} />
                  <Slider label="Size" value={selectedText.size} min={3} max={20} step={0.5} onChange={(v) => patchText(selectedText.id, { size: v })} />
                  <Slider label="Vertical position" value={Math.round(selectedText.y * 100)} min={5} max={95} unit="%" onChange={(v) => patchText(selectedText.id, { y: v / 100 })} />
                  <div className="mt-3 grid grid-cols-2 gap-2">{(['sans', 'serif'] as const).map((f) => <button key={f} type="button" onClick={() => patchText(selectedText.id, { font: f })} className={`${button} ${selectedText.font === f ? on : ''}`}>{f === 'sans' ? 'Modern' : 'Elegant'}</button>)}</div>
                  <div className="mt-2 grid grid-cols-3 gap-2">{(['bold', 'outline', 'box'] as const).map((s) => <button key={s} type="button" onClick={() => patchText(selectedText.id, { style: s })} className={`${button} capitalize ${selectedText.style === s ? on : ''}`}>{s}</button>)}</div>
                  <input type="color" aria-label="Text colour" value={selectedText.color} onChange={(e) => patchText(selectedText.id, { color: e.target.value })} className="mt-3 h-9 w-full rounded-lg border border-white/10 bg-transparent" />
                  <button type="button" onClick={() => { if (!guard('text')) return; pushHistory(true); setOverlays((list) => list.filter((o) => o.id !== selectedText.id)); setSelected(null); }} className={`${button} mt-3 w-full !text-[#3b8cff]`}><Trash2 size={14} /> Remove text</button>
                </div>
              ) : null}
              {!selectedClip && !selectedText ? <p className="mt-4 text-xs leading-5 text-white/40">Select a clip or a text on the timeline to edit it, or pick a template from the left.</p> : null}
              <div className="mt-4 rounded-xl bg-black/25 p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">Quick captions</p>
                <textarea value={captionText} onChange={(e) => setCaptionText(e.target.value)} rows={3} placeholder={'One caption per line'} aria-label="Captions" className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs outline-none placeholder:text-white/30 focus:border-[#3b8cff]" />
                <button type="button" onClick={addCaptions} className={`${button} mt-2 w-full`}><Type size={13} /> Add captions at playhead</button>
              </div>
            </div>
          ) : null}

          {tab === 'animation' ? (
            <div className="mt-3">
              {selectedText ? (
                <>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">Text animation</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">{([['none', 'None'], ['fade', 'Fade'], ['slideUp', 'Slide up'], ['zoom', 'Pop in'], ['type', 'Typewriter']] as const).map(([id, label]) => <button key={id} type="button" onClick={() => patchText(selectedText.id, { anim: id })} className={`${button} ${selectedText.anim === id ? on : ''}`}>{label}</button>)}</div>
                </>
              ) : selectedClip ? (
                <>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">Motion</p>
                  <div className="mt-2 grid grid-cols-3 gap-2">{([['none', 'None'], ['zoomIn', 'Zoom in'], ['zoomOut', 'Zoom out']] as const).map(([id, label]) => <button key={id} type="button" onClick={() => patchClip(selectedClip.id, { motion: id })} className={`${button} ${selectedClip.motion === id ? on : ''}`}>{label}</button>)}</div>
                  <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">Entrance</p>
                  <div className="mt-2 grid grid-cols-3 gap-2">{([['none', 'None'], ['fade', 'Fade'], ['slide', 'Slide'], ['zoom', 'Zoom'], ['wipe', 'Wipe']] as const).map(([id, label]) => <button key={id} type="button" onClick={() => patchClip(selectedClip.id, { transition: id })} className={`${button} ${selectedClip.transition === id ? on : ''}`}>{label}</button>)}</div>
                </>
              ) : <p className="text-xs leading-5 text-white/40">Select a clip or a text on the timeline to animate it.</p>}
            </div>
          ) : null}

          {tab === 'adjust' ? (
            <div className="mt-3">
              {selectedClip && selectedClip.kind !== 'slide' ? (
                <>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">Look</p>
                  <div className="mt-2 grid grid-cols-3 gap-2">{(Object.keys(LOOKS) as Clip['look'][]).map((name) => <button key={name} type="button" onClick={() => patchClip(selectedClip.id, { look: name })} className={`${button} capitalize ${selectedClip.look === name ? on : ''}`}>{name === 'none' ? 'Original' : name}</button>)}</div>
                  <Slider label="Brightness" value={selectedClip.adjust.brightness} min={50} max={150} unit="%" onChange={(v) => patchClip(selectedClip.id, { adjust: { ...selectedClip.adjust, brightness: v } })} />
                  <Slider label="Contrast" value={selectedClip.adjust.contrast} min={50} max={150} unit="%" onChange={(v) => patchClip(selectedClip.id, { adjust: { ...selectedClip.adjust, contrast: v } })} />
                  <Slider label="Saturation" value={selectedClip.adjust.saturate} min={0} max={200} unit="%" onChange={(v) => patchClip(selectedClip.id, { adjust: { ...selectedClip.adjust, saturate: v } })} />
                  <Slider label="Hue" value={selectedClip.adjust.hue} min={-180} max={180} unit="°" onChange={(v) => patchClip(selectedClip.id, { adjust: { ...selectedClip.adjust, hue: v } })} />
                  <Slider label="Blur" value={selectedClip.adjust.blur} min={0} max={12} unit="px" onChange={(v) => patchClip(selectedClip.id, { adjust: { ...selectedClip.adjust, blur: v } })} />
                  <button type="button" onClick={() => patchClip(selectedClip.id, { adjust: { ...NEUTRAL }, look: 'none' })} className={`${button} mt-3 w-full`}>Reset adjustments</button>
                  <p className="mt-2 text-[10px] text-white/30">Colour adjustments need a recent Chrome, Edge or Firefox; Safari may ignore them in export.</p>
                </>
              ) : <p className="text-xs leading-5 text-white/40">Select a video or photo clip on the timeline to adjust its colour.</p>}
            </div>
          ) : null}

        </aside>
      </div>

      {/* ---------------------------------------------------- timeline */}
      <section className={`${glass} m-3 mt-0 grid grid-cols-[88px_minmax(0,1fr)] gap-2 p-2`} data-testid="timeline">
        <div className="space-y-1.5 pt-[26px]">
          <TrackHeader id="text" icon={<Type size={13} />} height={textTrackHeight} />
          <TrackHeader id="video" icon={<Film size={13} />} />
          <TrackHeader id="music" icon={<Music2 size={13} />} />
        </div>
        <div className="overflow-x-auto">
          <div className="relative" style={{ width: timelineWidth }}>
            <div className="relative h-6 text-[10px] text-white/35" aria-hidden>
              {Array.from({ length: Math.floor(total / ruleStep) + 1 }, (_, i) => i * ruleStep).map((s) => <span key={s} className="absolute top-1" style={{ left: s * pxPerSecond }}>{fmt(s).slice(0, 5)}</span>)}
            </div>
            <div className="space-y-1.5">
              <div className="relative rounded-xl bg-white/[0.03]" style={{ height: textTrackHeight }}>
                {overlays.map((overlay) => (
                  <button key={overlay.id} type="button" onClick={() => { setSelected({ type: 'text', id: overlay.id }); setTab('edit'); }} style={{ left: overlay.at * pxPerSecond, width: Math.max(34, overlay.length * pxPerSecond), top: 6 + (lanes.map.get(overlay.id) ?? 0) * 28 }} className={`absolute flex h-6 items-center gap-1 truncate rounded-lg border px-2 text-left text-[10px] font-semibold ${hidden.text ? 'opacity-40' : ''} ${selected?.type === 'text' && selected.id === overlay.id ? 'border-white bg-[#3b8cff]/35' : 'border-white/15 bg-white/10'}`}><Type size={11} className="shrink-0" /><span className="truncate">{overlay.graphic ? `Sticker · ${overlay.text}` : overlay.text.split('\n')[0]}</span></button>
                ))}
              </div>
              <div className="flex h-12 gap-0.5 rounded-xl bg-white/[0.03]" role="list">
                {clips.map((clip) => {
                  const active = selected?.type === 'clip' && selected.id === clip.id;
                  const peaks = bin.find((b) => b.id === clip.binId)?.peaks ?? [];
                  const thumb = bin.find((b) => b.id === clip.binId)?.thumb;
                  return (
                    <button key={clip.id} role="listitem" type="button" onClick={() => { setSelected({ type: 'clip', id: clip.id }); setTab('edit'); }} style={{ width: clipLength(clip) * pxPerSecond, background: clip.kind === 'slide' ? `linear-gradient(135deg, ${clip.bg1}, ${clip.bg2})` : undefined }} className={`relative h-12 shrink-0 overflow-hidden rounded-xl border text-left text-[10px] font-semibold ${hidden.video ? 'opacity-40' : ''} ${active ? 'border-[#facc15] shadow-[0_0_0_2px_#facc15]' : 'border-white/15 bg-white/10'}`}>
                      {thumb ? <span className="absolute inset-0 opacity-80" style={{ backgroundImage: `url(${thumb})`, backgroundSize: 'auto 100%', backgroundRepeat: 'repeat-x' }} /> : null}
                      {clip.kind === 'video' && peaks.length ? <span className="absolute inset-x-0 bottom-0 h-5 text-[#cfe2ff]/80"><Wave peaks={peaks} /></span> : null}
                      <span className="relative block truncate px-2 pt-1 [text-shadow:0_1px_3px_rgba(0,0,0,0.7)]">{clip.kind === 'video' ? '▶ ' : clip.kind === 'image' ? '▣ ' : '■ '}{clip.name}</span>
                      <span className="relative block px-2 text-white/80 [text-shadow:0_1px_3px_rgba(0,0,0,0.7)]">{clipLength(clip).toFixed(1)}s</span>
                    </button>
                  );
                })}
                {!clips.length ? <p className="px-3 py-3.5 text-xs text-white/35">Your clips appear here in order.</p> : null}
              </div>
              <div className="relative h-12 rounded-xl bg-white/[0.03]">
                {music ? (
                  <div className={`absolute left-0 top-1.5 h-9 overflow-hidden rounded-lg border border-white/15 bg-[#3b8cff]/15 px-2 text-[#9cc4ff] ${hidden.music ? 'opacity-40' : ''}`} style={{ width: Math.min(Math.max(music.duration || total, 1), Math.max(total, 1)) * pxPerSecond }}>
                    <span className="absolute left-2 top-0.5 z-10 truncate text-[10px] font-semibold text-white/80">♪ {music.name}</span>
                    <span className="absolute inset-x-0 bottom-0 top-3"><Wave peaks={music.peaks} /></span>
                  </div>
                ) : <p className="px-3 py-3.5 text-xs text-white/30">Add music with the Music button.</p>}
              </div>
            </div>
            <div className="pointer-events-none absolute bottom-0 top-0 w-0.5 bg-[#3b8cff]" style={{ left: time * pxPerSecond }} />
          </div>
        </div>
        <div className="col-span-2 flex items-center justify-between gap-3 px-1 text-[11px] text-white/55" role="status">
          <span>{exporting ? `Exporting in real time. Keep this tab open (${fmt(time)} / ${fmt(total)})` : message || 'Pick a template or add media, trim, add text and music, then export. Space plays, Delete removes, Ctrl+Z undoes.'}</span>
          <button type="button" onClick={splitAtPlayhead} disabled={!clips.length || exporting} className={`${button} shrink-0`}><Scissors size={13} /> Split at playhead</button>
        </div>
      </section>
    </div>
  );
}
