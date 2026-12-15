import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Coins, Heart, Pause, Play, RotateCcw, Timer, Trophy, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { useLang } from '@/lib/i18n';
import { findGame } from '@/games/catalog';
import { DrivingGame, GAME_CONFIG, type GameInput, type Hud, type RunResult } from '@/games/engine';
import { cleanName, getPlayerName, recordRun, setPlayerName } from '@/games/scores';
import { LeaderboardTable } from '@/pages/GameZonePage';

type Phase = 'ready' | 'countdown' | 'playing' | 'paused' | 'over' | 'error';

const EMPTY_HUD: Hud = { score: 0, speed: 0, lives: 3, time: 0, coins: 0, load: 0, loadMax: 3, nitro: 0, message: '', progress: 0 };

/** Full-screen player for one Game Zone game: canvas, HUD, mobile controls and the result screen. */
export default function GamePlayPage({ gameId }: { gameId: string }) {
  const info = findGame(gameId);
  const { lang } = useLang();
  const { navigate } = useRouter();
  const hi = lang === 'hi';
  const tx = (en: string, h: string) => (hi ? h : en);

  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<DrivingGame | null>(null);
  const [phase, setPhase] = useState<Phase>('ready');
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [count, setCount] = useState(3);
  const [result, setResult] = useState<(RunResult & { points: number; newBest: boolean; name: string }) | null>(null);
  const [muted, setMuted] = useState(false);
  const [name, setName] = useState(getPlayerName);
  const nameRef = useRef(name);
  nameRef.current = name;
  const [touch, setTouch] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const sync = () => setTouch(mq.matches || window.innerWidth < 820);
    sync();
    mq.addEventListener('change', sync);
    window.addEventListener('resize', sync);
    return () => { mq.removeEventListener('change', sync); window.removeEventListener('resize', sync); };
  }, []);

  useEffect(() => {
    const el = host.current;
    if (!el || !info) return undefined;
    let game: DrivingGame;
    try {
      game = new DrivingGame(el, info.id, {
        onHud: setHud,
        onCountdown: (n) => { setCount(n); if (n === 0) setPhase('playing'); },
        onOver: (r) => {
          setPhase('over');
          const player = cleanName(nameRef.current) || 'Player';
          void recordRun(info.id, r.score, player).then((saved) => setResult({ ...r, ...saved, name: player }));
        },
      });
    } catch {
      setPhase('error');
      return undefined;
    }
    engine.current = game;
    setMuted(game.sound.muted);
    return () => { game.dispose(); engine.current = null; };
  }, [info]);

  const start = useCallback(() => {
    if (!engine.current) return;
    setPlayerName(nameRef.current);
    setResult(null);
    setPhase('countdown');
    setCount(3);
    engine.current.start();
  }, []);

  const togglePause = useCallback(() => {
    const g = engine.current;
    if (!g) return;
    if (g.status === 'paused') { g.resume(); setPhase('playing'); }
    else if (g.status === 'running' || g.status === 'countdown') { g.pause(); setPhase('paused'); }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
      if (e.code === 'Enter' && (phase === 'ready' || phase === 'over') && !(e.target instanceof HTMLInputElement)) start();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePause, start, phase]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  if (!info) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0f1115] p-6 text-center text-white">
        <p className="text-lg font-bold">{tx('That game does not exist.', 'यह गेम मौजूद नहीं है।')}</p>
        <Link to="/games" className="button-coral">{tx('Back to Game Zone', 'गेम ज़ोन पर वापस')}</Link>
      </div>
    );
  }

  const cfg = GAME_CONFIG[info.id];
  const field = cfg.mode === 'field';
  const toggleMute = () => { const g = engine.current; if (!g) return; g.sound.unlock(); g.sound.setMuted(!g.sound.muted); setMuted(g.sound.muted); };
  const showHud = phase === 'playing' || phase === 'paused' || phase === 'countdown';

  return (
    <div className="fixed inset-0 select-none overflow-hidden bg-black text-white" data-testid="game-play">
      <div ref={host} className="absolute inset-0" />

      {/* top bar */}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 sm:p-4">
        <div className="flex items-center gap-2">
          <button type="button" aria-label={tx('Exit game', 'गेम से बाहर')} onClick={() => navigate('/games')} className="game-chip"><X size={18} /></button>
          {showHud && (
            <button type="button" aria-label={phase === 'paused' ? 'Resume' : 'Pause'} onClick={togglePause} className="game-chip" data-testid="pause-button">
              {phase === 'paused' ? <Play size={18} /> : <Pause size={18} />}
            </button>
          )}
          <button type="button" aria-label={muted ? 'Unmute' : 'Mute'} onClick={toggleMute} className="game-chip">{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
        </div>
        {showHud && (
          <div className="flex flex-wrap items-center justify-end gap-2 text-sm font-bold" data-testid="game-hud">
            <span className="game-chip !px-3 text-base"><Trophy size={15} className="text-[#ffc531]" /> <span data-testid="hud-score">{hud.score.toLocaleString('en-IN')}</span></span>
            {field ? (
              <span className={`game-chip !px-3 ${hud.time <= 10 ? 'text-[#ff6b6b]' : ''}`}><Timer size={15} /> {hud.time}s</span>
            ) : (
              <span className="game-chip !px-3">{Array.from({ length: cfg.lives }, (_, i) => <Heart key={i} size={15} className={i < hud.lives ? 'fill-[#e42b52] text-[#e42b52]' : 'text-white/30'} />)}</span>
            )}
            {info.id === 'jcb' && <span className="game-chip !px-3">🪣 {hud.load}/{hud.loadMax}</span>}
            {info.id === 'tractor' && <span className="game-chip !px-3">🌾 {Math.round(hud.progress * 100)}%</span>}
            <span className="game-chip !px-3"><Coins size={15} className="text-[#ffc531]" /> {hud.coins}</span>
          </div>
        )}
      </div>

      {/* speedometer + nitro */}
      {showHud && (
        <div className={`pointer-events-none absolute left-1/2 -translate-x-1/2 text-center ${touch ? 'bottom-[150px]' : 'bottom-6'}`}>
          <p className="font-display text-4xl font-semibold leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,.7)]">{hud.speed}</p>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">km/h</p>
          {!field && (
            <div className="mx-auto mt-2 h-2 w-32 overflow-hidden rounded-full bg-black/40 ring-1 ring-white/20">
              <div className="h-full rounded-full bg-gradient-to-r from-[#2b8cff] to-[#7fd3ff] transition-[width]" style={{ width: `${Math.round(hud.nitro * 100)}%` }} />
            </div>
          )}
        </div>
      )}

      {/* flash message */}
      {showHud && hud.message && (
        <div className="pointer-events-none absolute inset-x-0 top-[22%] text-center">
          <span className="font-display text-3xl font-semibold tracking-wide text-[#ffd23f] drop-shadow-[0_3px_8px_rgba(0,0,0,.7)] sm:text-5xl">{hud.message}</span>
        </div>
      )}

      {/* countdown */}
      {phase === 'countdown' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span key={count} className="animate-[ping_0.9s_ease-out_1] font-display text-8xl font-semibold text-white drop-shadow-[0_6px_16px_rgba(0,0,0,.6)]">{count > 0 ? count : tx('GO!', 'चलो!')}</span>
        </div>
      )}

      {/* mobile controls */}
      {touch && (phase === 'playing' || phase === 'countdown') && (
        <MobileControls field={field} actionLabel={hi ? info.actionHi : info.action} onInput={(next) => engine.current?.setTouchInput(next)} />
      )}

      {/* start screen */}
      {phase === 'ready' && (
        <Overlay>
          <p className="text-6xl" aria-hidden>{info.emoji}</p>
          <h1 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">{hi ? info.titleHi : info.title}</h1>
          <p className="mt-2 text-sm text-white/70">{hi ? info.taglineHi : info.tagline}</p>
          <p className="mt-3 rounded-xl bg-white/5 p-3 text-xs leading-5 text-white/60">{hi ? info.goalHi : info.goal}</p>
          <label className="mt-4 block text-left text-xs font-bold uppercase tracking-wider text-white/60" htmlFor="game-name">{tx('Your name', 'आपका नाम')}</label>
          <input id="game-name" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder={tx('Player', 'खिलाड़ी')} className="mt-2 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2.5 text-sm outline-none focus:border-[#ffaf70]" />
          <button type="button" onClick={start} className="button-coral mt-5 w-full justify-center !py-4 !text-base" data-testid="play-now">
            <Play size={18} fill="currentColor" /> {tx('Play Now', 'अभी खेलें')}
          </button>
          <p className="mt-3 text-[11px] text-white/45">
            {touch ? tx('Use the buttons on screen to drive.', 'चलाने के लिए स्क्रीन के बटन इस्तेमाल करें।') : tx('Arrows / WASD to drive · Space = ', 'Arrow / WASD से चलाएँ · Space = ') + (hi ? info.actionHi : info.action) + tx(' · P = pause', ' · P = रोकें')}
          </p>
        </Overlay>
      )}

      {phase === 'paused' && (
        <Overlay>
          <h2 className="font-display text-3xl font-semibold">{tx('Paused', 'रुका हुआ')}</h2>
          <button type="button" onClick={togglePause} className="button-coral mt-6 w-full justify-center !py-4 !text-base"><Play size={18} fill="currentColor" /> {tx('Resume', 'जारी रखें')}</button>
          <button type="button" onClick={start} className="mt-3 w-full rounded-full border border-white/20 py-3 text-sm font-bold hover:bg-white/10"><RotateCcw size={15} className="mr-2 inline" />{tx('Restart', 'फिर से शुरू')}</button>
          <Link to="/games" className="mt-3 block w-full rounded-full py-3 text-sm font-bold text-white/70 hover:text-white">{tx('Back to Game Zone', 'गेम ज़ोन पर वापस')}</Link>
        </Overlay>
      )}

      {phase === 'over' && (
        <Overlay>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ffaf70]">
            {result?.reason === 'time' || (!result && field) ? tx("Time's up!", 'समय खत्म!') : tx('Game over', 'गेम खत्म')}
          </p>
          <p className="mt-2 font-display text-6xl font-semibold" data-testid="final-score">{(result?.score ?? hud.score).toLocaleString('en-IN')}</p>
          {result?.newBest && <p className="mt-1 text-sm font-bold text-[#ffd23f]">🏆 {tx('New personal best!', 'नया पर्सनल बेस्ट!')}</p>}
          <div className="mt-4 grid grid-cols-2 gap-2 text-left text-sm">
            <div className="rounded-xl bg-white/5 p-3"><p className="text-[11px] text-white/50">{tx('Points earned', 'मिले पॉइंट्स')}</p><p className="text-xl font-bold text-[#ffc531]">+{result?.points ?? 0}</p></div>
            <div className="rounded-xl bg-white/5 p-3"><p className="text-[11px] text-white/50">{field ? (info.id === 'jcb' ? tx('Scoops delivered', 'पहुँचाई मिट्टी') : tx('Hay bales', 'गट्ठर')) : tx('Distance', 'दूरी')}</p><p className="text-xl font-bold">{field ? result?.coins ?? hud.coins : `${((result?.distance ?? 0) / 1000).toFixed(2)} km`}</p></div>
          </div>
          <LeaderboardTable game={info.id} highlight={result ? { name: result.name, score: result.score } : undefined} compact />
          <button type="button" onClick={start} className="button-coral mt-5 w-full justify-center !py-4 !text-base" data-testid="play-again"><RotateCcw size={17} /> {tx('Play again', 'फिर से खेलें')}</button>
          <Link to="/games" className="mt-3 block w-full rounded-full border border-white/20 py-3 text-sm font-bold hover:bg-white/10">{tx('Back to Game Zone', 'गेम ज़ोन पर वापस')}</Link>
        </Overlay>
      )}

      {phase === 'error' && (
        <Overlay>
          <h2 className="font-display text-2xl font-semibold">{tx('3D is not available on this device', 'इस डिवाइस पर 3D उपलब्ध नहीं है')}</h2>
          <p className="mt-2 text-sm text-white/60">{tx('Your browser could not start WebGL. Try Chrome or another up-to-date browser.', 'आपका ब्राउज़र WebGL शुरू नहीं कर सका। Chrome या कोई नया ब्राउज़र आज़माएँ।')}</p>
          <Link to="/games" className="button-coral mt-5 w-full justify-center">{tx('Back to Game Zone', 'गेम ज़ोन पर वापस')}</Link>
        </Overlay>
      )}
    </div>
  );
}

function Overlay({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-[2px]">
      <div className="my-auto w-full max-w-sm rounded-3xl border border-white/10 bg-[#15181e]/95 p-6 text-center shadow-2xl">{children}</div>
    </div>
  );
}

/** Hold-to-press touch buttons. Each button tracks its own pointer so several can be held at once. */
function MobileControls({ field, actionLabel, onInput }: { field: boolean; actionLabel: string; onInput: (next: Partial<GameInput>) => void }) {
  return (
    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" data-testid="mobile-controls">
      <div className="flex gap-3">
        <PadButton label="Left" onChange={(v) => onInput({ left: v })}><ArrowLeft size={30} /></PadButton>
        <PadButton label="Right" onChange={(v) => onInput({ right: v })}><ArrowRight size={30} /></PadButton>
      </div>
      <div className="flex items-end gap-3">
        <PadButton label={actionLabel} small accent onChange={(v) => onInput({ action: v })}>
          <span className="flex flex-col items-center text-[10px] font-bold uppercase leading-tight"><Zap size={20} />{actionLabel}</span>
        </PadButton>
        <div className="flex flex-col gap-3">
          <PadButton label={field ? 'Forward' : 'Gas'} onChange={(v) => onInput({ gas: v })} tone="go"><ChevronUp size={32} /></PadButton>
          <PadButton label={field ? 'Reverse' : 'Brake'} small onChange={(v) => onInput({ brake: v })} tone="stop"><ChevronDown size={28} /></PadButton>
        </div>
      </div>
    </div>
  );
}

function PadButton({ label, children, onChange, small = false, accent = false, tone }: { label: string; children: ReactNode; onChange: (pressed: boolean) => void; small?: boolean; accent?: boolean; tone?: 'go' | 'stop' }) {
  const [down, setDown] = useState(false);
  const set = (v: boolean) => { setDown(v); onChange(v); };
  const color = accent ? 'bg-[#2b8cff]/70' : tone === 'go' ? 'bg-[#2bb673]/70' : tone === 'stop' ? 'bg-[#e42b52]/70' : 'bg-white/20';
  return (
    <button
      type="button"
      aria-label={label}
      className={`${small ? 'h-16 w-16' : 'h-20 w-20'} flex touch-none items-center justify-center rounded-full border-2 border-white/40 text-white shadow-lg backdrop-blur ${color} ${down ? 'scale-95 brightness-125' : ''} transition-transform`}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); set(true); }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onLostPointerCapture={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}
