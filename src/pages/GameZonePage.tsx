import { useState } from 'react';
import { Coins, Gamepad2, Keyboard, Medal, Play, Smartphone, Trophy, Volume2 } from 'lucide-react';
import { Container } from '@/components/ui';
import { Link } from '@/lib/router';
import { useLang } from '@/lib/i18n';
import { GAMES } from '@/games/catalog';
import { getPlayerName, levelFor, setPlayerName, useLeaderboard, useWallet, LEVELS, type GameId } from '@/games/scores';

/** The Game Zone hub: game cards with Play Now, the player's points and level, and the leaderboards. */
export default function GameZonePage() {
  const { lang } = useLang();
  const hi = lang === 'hi';
  const tx = (en: string, h: string) => (hi ? h : en);
  const wallet = useWallet();
  const level = levelFor(wallet.points);
  const [name, setName] = useState(getPlayerName);

  return (
    <div className="bg-[#0f1115] text-white">
      {/* hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(228,43,82,.35),transparent_45%),radial-gradient(circle_at_85%_30%,rgba(255,175,112,.25),transparent_40%)]" />
        <Container className="relative py-14 sm:py-20">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#ffaf70]">
            <Gamepad2 size={14} /> Game Zone
          </p>
          <h1 className="mt-4 font-display text-4xl font-semibold tracking-[-0.03em] sm:text-6xl">
            {tx('Play, score, top the leaderboard.', 'खेलें, स्कोर करें, लीडरबोर्ड में सबसे ऊपर आएँ।')}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-white/70 sm:text-base">
            {tx('Four free 3D driving games that run right in your browser, on phone or computer. Every run earns points.', 'चार मुफ़्त 3D ड्राइविंग गेम जो फ़ोन या कंप्यूटर पर सीधे ब्राउज़र में चलते हैं। हर गेम पर पॉइंट्स मिलते हैं।')}
          </p>

          {/* points wallet */}
          <div className="mt-8 grid gap-4 sm:grid-cols-3" data-testid="points-wallet">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/60"><Coins size={15} className="text-[#ffc531]" /> {tx('Your points', 'आपके पॉइंट्स')}</p>
              <p className="mt-2 font-display text-4xl font-semibold" data-testid="points-total">{wallet.points.toLocaleString('en-IN')}</p>
              <p className="mt-1 text-xs text-white/50">{tx(`${wallet.games} games played`, `${wallet.games} गेम खेले`)}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/60"><Medal size={15} className="text-[#ffaf70]" /> {tx('Level', 'लेवल')}</p>
              <p className="mt-2 font-display text-2xl font-semibold">{hi ? level.hi : level.name}</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#e42b52] to-[#ffaf70]" style={{ width: `${Math.round(level.progress * 100)}%` }} /></div>
              <p className="mt-2 text-xs text-white/50">{level.next ? tx(`${level.next.min - wallet.points} points to ${level.next.name}`, `${hi ? level.next.hi : level.next.name} तक ${level.next.min - wallet.points} पॉइंट्स`) : tx('Top level reached!', 'सबसे ऊँचा लेवल!')}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <label htmlFor="player-name" className="text-xs font-bold uppercase tracking-wider text-white/60">{tx('Your name on the leaderboard', 'लीडरबोर्ड पर आपका नाम')}</label>
              <input
                id="player-name"
                value={name}
                maxLength={24}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => setPlayerName(name)}
                placeholder={tx('Enter a name', 'नाम लिखें')}
                className="mt-3 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-white outline-none placeholder:text-white/30 focus:border-[#ffaf70]"
              />
              <p className="mt-2 text-xs text-white/50">{tx('Points: 1 point for every 10 score.', 'पॉइंट्स: हर 10 स्कोर पर 1 पॉइंट।')}</p>
            </div>
          </div>
        </Container>
      </section>

      {/* games */}
      <Container className="py-10 sm:py-14">
        <div className="grid gap-5 sm:grid-cols-2">
          {GAMES.map((g) => (
            <article key={g.id} className="group overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] transition hover:-translate-y-1 hover:border-white/25" data-testid={`game-card-${g.id}`}>
              <div className={`relative flex h-40 items-center justify-center bg-gradient-to-br ${g.gradient}`}>
                <span className="text-7xl drop-shadow-[0_10px_20px_rgba(0,0,0,.35)] transition group-hover:scale-110" aria-hidden>{g.emoji}</span>
                {wallet.best[g.id] ? (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-bold"><Trophy size={12} /> {tx('Best', 'बेस्ट')} {wallet.best[g.id]?.toLocaleString('en-IN')}</span>
                ) : null}
              </div>
              <div className="p-5">
                <h2 className="font-display text-xl font-semibold">{hi ? g.titleHi : g.title}</h2>
                <p className="mt-1.5 text-sm text-white/70">{hi ? g.taglineHi : g.tagline}</p>
                <p className="mt-3 text-xs leading-5 text-white/50">{hi ? g.goalHi : g.goal}</p>
                <Link to={`/games/${g.id}`} className="button-coral mt-5 !px-6" >
                  <Play size={15} fill="currentColor" /> {tx('Play Now', 'अभी खेलें')}
                </Link>
              </div>
            </article>
          ))}
        </div>

        {/* how to play */}
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <Tip icon={<Keyboard size={18} />} title={tx('Computer', 'कंप्यूटर')} text={tx('Arrow keys or W A S D to drive, Space for Nitro / Dig, H for the horn, P or Esc to pause.', 'चलाने के लिए Arrow keys या W A S D, नाइट्रो / खुदाई के लिए Space, हॉर्न के लिए H, रोकने के लिए P या Esc।')} />
          <Tip icon={<Smartphone size={18} />} title={tx('Mobile', 'मोबाइल')} text={tx('Big on-screen buttons: steer on the left, gas and brake on the right, plus the action button. Turn your phone sideways for the best view.', 'स्क्रीन पर बड़े बटन: बाईं तरफ़ स्टीयरिंग, दाईं तरफ़ गैस और ब्रेक, साथ में एक्शन बटन। बेहतर व्यू के लिए फ़ोन को आड़ा करें।')} />
          <Tip icon={<Volume2 size={18} />} title={tx('Sound', 'आवाज़')} text={tx('Engine, coins, crashes and digging all have sound effects. Use the speaker button in the game to mute.', 'इंजन, सिक्के, टक्कर और खुदाई सबकी आवाज़ है। गेम में स्पीकर बटन से आवाज़ बंद करें।')} />
        </div>

        <Leaderboards />

        <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-white/60">{tx('Levels', 'लेवल')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {LEVELS.map((l, i) => (
              <span key={l.name} className={`rounded-full px-3 py-1.5 text-xs font-bold ${i <= level.index ? 'bg-[#e42b52] text-white' : 'bg-white/10 text-white/50'}`}>
                {hi ? l.hi : l.name} · {l.min.toLocaleString('en-IN')}+
              </span>
            ))}
          </div>
        </div>
      </Container>
    </div>
  );
}

function Tip({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <p className="flex items-center gap-2 text-sm font-bold text-[#ffaf70]">{icon} {title}</p>
      <p className="mt-2 text-xs leading-5 text-white/60">{text}</p>
    </div>
  );
}

function Leaderboards() {
  const { lang } = useLang();
  const hi = lang === 'hi';
  const [game, setGame] = useState<GameId>('car-racing');
  return (
    <section className="mt-12" id="leaderboard" data-testid="leaderboard">
      <h2 className="flex items-center gap-2 font-display text-2xl font-semibold sm:text-3xl"><Trophy className="text-[#ffc531]" /> {hi ? 'लीडरबोर्ड' : 'Leaderboard'}</h2>
      <div className="mt-4 flex flex-wrap gap-2" role="tablist">
        {GAMES.map((g) => (
          <button key={g.id} type="button" role="tab" aria-selected={game === g.id} onClick={() => setGame(g.id)} className={`rounded-full px-4 py-2 text-xs font-bold transition ${game === g.id ? 'bg-white text-[#0f1115]' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}>
            {g.emoji} {hi ? g.titleHi : g.title}
          </button>
        ))}
      </div>
      <LeaderboardTable game={game} />
    </section>
  );
}

export function LeaderboardTable({ game, highlight, compact = false }: { game: GameId; highlight?: { name: string; score: number }; compact?: boolean }) {
  const { lang } = useLang();
  const hi = lang === 'hi';
  const { state } = useLeaderboard(game);
  const medals = ['🥇', '🥈', '🥉'];
  return (
    <div className={`mt-4 overflow-hidden rounded-2xl border border-white/10 ${compact ? 'bg-black/30' : 'bg-white/[0.03]'}`}>
      {state.status === 'loading' ? (
        <p className="p-5 text-sm text-white/50">{hi ? 'लोड हो रहा है…' : 'Loading…'}</p>
      ) : state.entries.length === 0 ? (
        <p className="p-5 text-sm text-white/50">{hi ? 'अभी कोई स्कोर नहीं। पहले नंबर पर आने का मौका!' : 'No scores yet. Be the first on the board!'}</p>
      ) : (
        <ol>
          {state.entries.slice(0, compact ? 5 : 10).map((e, i) => {
            const mine = highlight && e.name === highlight.name && e.score === highlight.score;
            return (
              <li key={`${e.name}-${e.score}-${e.at}`} className={`flex items-center gap-3 border-b border-white/5 px-4 py-2.5 text-sm last:border-0 ${mine ? 'bg-[#e42b52]/25' : ''}`}>
                <span className="w-7 text-center font-bold text-white/60">{medals[i] ?? i + 1}</span>
                <span className="flex-1 truncate font-semibold">{e.name}</span>
                <span className="font-mono font-bold text-[#ffc531]">{e.score.toLocaleString('en-IN')}</span>
              </li>
            );
          })}
        </ol>
      )}
      <p className="border-t border-white/5 px-4 py-2 text-[11px] text-white/40">
        {state.status === 'online' ? (hi ? 'सभी खिलाड़ियों के टॉप स्कोर' : 'Top scores from all players') : (hi ? 'इस डिवाइस पर खेले गए टॉप स्कोर' : 'Top scores played on this device')}
      </p>
    </div>
  );
}
