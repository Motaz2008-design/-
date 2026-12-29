import React, { useEffect, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { sfx } from '../../lib/sound';
import type { Language } from '../../types';

interface JackarooGameProps {
  lang: Language;
}

type Suit = '♠' | '♥' | '♦' | '♣';
interface Card {
  id: string;
  rank: 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';
  suit: Suit;
}

interface Marble {
  id: string;
  player: number; // 0=You(Blue), 1=Red, 2=Green, 3=Purple
  zone: 'base' | 'track' | 'home';
  pos: number; // track: 0..51, home: 0..3, base: 0..3
}

const TRACK_LEN = 52;
const START_POS = [0, 13, 26, 39];
const PLAYER_COLORS = ['#38BDF8', '#EF4444', '#22C55E', '#D4AF37'];
const PLAYER_NAMES_AR = ['أنت (الأزرق)', 'الأحمر', 'الأخضر', 'البنفسجي'];
const PLAYER_NAMES_EN = ['You (Blue)', 'Red', 'Green', 'Purple'];
const STATS_KEY = 'tafran_jackaroo_wins';

function createCardDeck(): Card[] {
  const suits: Suit[] = ['♠', '♥', '♦', '♣'];
  const ranks: Card['rank'][] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const deck: Card[] = [];
  for (const s of suits) {
    for (const r of ranks) {
      deck.push({ id: `${r}${s}_${Math.random().toString(36).slice(2, 6)}`, rank: r, suit: s });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[k]] = [deck[k], deck[i]];
  }
  return deck;
}

function createInitialMarbles(): Marble[] {
  const list: Marble[] = [];
  for (let p = 0; p < 4; p++) {
    for (let i = 0; i < 4; i++) {
      list.push({ id: `m_${p}_${i}`, player: p, zone: 'base', pos: i });
    }
  }
  return list;
}

function cardSteps(rank: Card['rank']): number {
  if (rank === 'A') return 1;
  if (rank === '4') return -4;
  if (rank === 'Q') return 12;
  if (rank === 'K') return 13;
  if (rank === 'J') return 0; // swap
  return Number(rank);
}

function computeDistanceFromStart(player: number, trackPos: number): number {
  return (trackPos - START_POS[player] + TRACK_LEN) % TRACK_LEN;
}

function trackPoint(index: number): [number, number] {
  const angle = (index / TRACK_LEN) * Math.PI * 2 - Math.PI / 2;
  const r = 165;
  return [210 + Math.cos(angle) * r, 210 + Math.sin(angle) * r];
}

function homePoint(player: number, slot: number): [number, number] {
  const entryAngle = (START_POS[player] / TRACK_LEN) * Math.PI * 2 - Math.PI / 2;
  const r = 132 - slot * 24;
  return [210 + Math.cos(entryAngle) * r, 210 + Math.sin(entryAngle) * r];
}

function basePoint(player: number, slot: number): [number, number] {
  const corners: Array<[number, number]> = [
    [210, 12],
    [408, 210],
    [210, 408],
    [12, 210],
  ];
  const offsets: Array<[number, number]> = [
    [-16, 0],
    [16, 0],
    [0, -16],
    [0, 16],
  ];
  return [corners[player][0] + offsets[slot][0] * 0.55, corners[player][1] + offsets[slot][1] * 0.55];
}

function getCardRuleAr(rank: Card['rank']): string {
  if (rank === 'A') return 'خروج من البيت أو +1';
  if (rank === 'K') return 'خروج من البيت أو +13';
  if (rank === 'Q') return '+12 خطوة';
  if (rank === 'J') return 'تبديل مع خصم';
  if (rank === '4') return 'رجوع -4 خطوات';
  return `+${rank}`;
}

export const JackarooGame: React.FC<JackarooGameProps> = ({ lang }) => {
  const isAr = lang === 'ar';
  const [marbles, setMarbles] = useState<Marble[]>(createInitialMarbles);
  const [deck, setDeck] = useState<Card[]>([]);
  const [hands, setHands] = useState<Card[][]>([[], [], [], []]);
  const [turn, setTurn] = useState<number>(0);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [swapSourceId, setSwapSourceId] = useState<string | null>(null);
  const [status, setStatus] = useState(isAr ? 'اختر ورقة من يدك ثم انقر على كرة للتحريك!' : 'Select a card and click a marble!');
  const [winner, setWinner] = useState<number | null>(null);
  const [wins, setWins] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STATS_KEY) || 0) || 0;
    } catch {
      return 0;
    }
  });

  const dealNewHands = (currentDeck: Card[]) => {
    let d = currentDeck.length >= 16 ? [...currentDeck] : createCardDeck();
    const nextHands: Card[][] = [[], [], [], []];
    for (let i = 0; i < 4; i++) {
      for (let p = 0; p < 4; p++) {
        nextHands[p].push(d.pop()!);
      }
    }
    setDeck(d);
    setHands(nextHands);
  };

  const resetGame = () => {
    setMarbles(createInitialMarbles());
    setTurn(0);
    setSelectedCardId(null);
    setSwapSourceId(null);
    setWinner(null);
    dealNewHands(createCardDeck());
    setStatus(isAr ? 'جولة جديدة! اختر A أو K لإخراج كرة من البيت.' : 'New game! Use A or K to exit base.');
    sfx.tap();
  };

  useEffect(() => {
    resetGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canMoveMarbleWithCard = (m: Marble, card: Card, allMarbles: Marble[], player: number): boolean => {
    if (m.player !== player) return false;
    if (card.rank === 'J') {
      if (m.zone !== 'track') return false;
      return allMarbles.some((o) => o.player !== player && o.zone === 'track');
    }
    if (m.zone === 'base') {
      if (card.rank !== 'A' && card.rank !== 'K') return false;
      const start = START_POS[player];
      return !allMarbles.some((o) => o.player === player && o.zone === 'track' && o.pos === start);
    }
    if (m.zone === 'home') {
      const steps = cardSteps(card.rank);
      if (steps <= 0) return false;
      const target = m.pos + steps;
      return target < 4 && !allMarbles.some((o) => o.player === player && o.zone === 'home' && o.pos === target);
    }
    const steps = cardSteps(card.rank);
    if (steps === -4) return true;
    const dist = computeDistanceFromStart(player, m.pos);
    const nextDist = dist + steps;
    if (nextDist < TRACK_LEN) return true;
    const homeSlot = nextDist - TRACK_LEN;
    return homeSlot >= 0 && homeSlot < 4 && !allMarbles.some((o) => o.player === player && o.zone === 'home' && o.pos === homeSlot);
  };

  const applyCardMove = (player: number, card: Card, marbleId: string, swapTargetId?: string) => {
    let captureText = '';
    const nextMarbles = marbles.map((m) => ({ ...m }));
    const src = nextMarbles.find((m) => m.id === marbleId);
    if (!src) return;

    if (card.rank === 'J' && swapTargetId) {
      const tgt = nextMarbles.find((m) => m.id === swapTargetId);
      if (tgt) {
        const tmp = src.pos;
        src.pos = tgt.pos;
        tgt.pos = tmp;
        captureText = isAr ? ' · تبديل ذكي!' : ' · Swapped!';
      }
    } else if (src.zone === 'base') {
      src.zone = 'track';
      src.pos = START_POS[player];
      const victim = nextMarbles.find((o) => o.id !== src.id && o.zone === 'track' && o.pos === src.pos && o.player !== player);
      if (victim) {
        victim.zone = 'base';
        victim.pos = 0;
        captureText = isAr ? ' · أُكلت كرة خصم!' : ' · Captured!';
      }
    } else if (src.zone === 'home') {
      src.pos += cardSteps(card.rank);
    } else {
      const steps = cardSteps(card.rank);
      if (steps < 0) {
        src.pos = (src.pos + steps + TRACK_LEN) % TRACK_LEN;
      } else {
        const dist = computeDistanceFromStart(player, src.pos);
        const nextDist = dist + steps;
        if (nextDist >= TRACK_LEN) {
          src.zone = 'home';
          src.pos = Math.min(3, nextDist - TRACK_LEN);
        } else {
          src.pos = (src.pos + steps) % TRACK_LEN;
        }
      }
      if (src.zone === 'track') {
        const victim = nextMarbles.find((o) => o.id !== src.id && o.zone === 'track' && o.pos === src.pos && o.player !== player);
        if (victim) {
          victim.zone = 'base';
          victim.pos = 0;
          captureText = isAr ? ' · تم إرجاع كرة خصم لبيتها!' : ' · Sent opponent home!';
        }
      }
    }

    sfx.tap();
    setMarbles(nextMarbles);

    const nextHands = hands.map((h, idx) => (idx === player ? h.filter((c) => c.id !== card.id) : h));
    setHands(nextHands);
    setSelectedCardId(null);
    setSwapSourceId(null);

    const homeCount = nextMarbles.filter((m) => m.player === player && m.zone === 'home').length;
    if (homeCount === 4) {
      setWinner(player);
      if (player === 0) {
        sfx.bigWin();
        setWins((w) => {
          const nw = w + 1;
          try {
            localStorage.setItem(STATS_KEY, String(nw));
          } catch {
            // ignore
          }
          return nw;
        });
      }
      setStatus(isAr ? `انتهت اللعبة! الفائز: ${PLAYER_NAMES_AR[player]}` : `${PLAYER_NAMES_EN[player]} wins!`);
      return;
    }

    const nextTurn = (player + 1) % 4;
    if (nextHands.every((h) => h.length === 0)) {
      dealNewHands(deck);
    }
    setTurn(nextTurn);
    setStatus(
      isAr
        ? `${PLAYER_NAMES_AR[player]} لعب ${card.rank}${card.suit}${captureText} · الدور: ${PLAYER_NAMES_AR[nextTurn]}`
        : `${PLAYER_NAMES_EN[player]} played ${card.rank}${card.suit}${captureText}`,
    );
  };

  const handleDiscardTurn = (cardId: string) => {
    if (turn !== 0 || winner) return;
    const card = hands[0].find((c) => c.id === cardId);
    if (!card) return;
    const nextHands = hands.map((h, idx) => (idx === 0 ? h.filter((c) => c.id !== cardId) : h));
    setHands(nextHands);
    setSelectedCardId(null);
    setSwapSourceId(null);
    if (nextHands.every((h) => h.length === 0)) dealNewHands(deck);
    setTurn(1);
    setStatus(isAr ? `تم حرق الورقة ${card.rank}${card.suit} — دور الخصوم.` : 'Card discarded.');
  };

  // AI Bots turns
  useEffect(() => {
    if (turn === 0 || winner) return;
    const timer = window.setTimeout(() => {
      const botHand = hands[turn] || [];
      if (botHand.length === 0) {
        dealNewHands(deck);
        return;
      }
      for (const card of botHand) {
        const movable = marbles.filter((m) => canMoveMarbleWithCard(m, card, marbles, turn));
        if (movable.length > 0) {
          const picked = movable[0];
          if (card.rank === 'J') {
            const target = marbles.find((o) => o.player !== turn && o.zone === 'track');
            if (target) {
              applyCardMove(turn, card, picked.id, target.id);
              return;
            }
          } else {
            applyCardMove(turn, card, picked.id);
            return;
          }
        }
      }
      // No move → discard first card
      const disc = botHand[0];
      const nextHands = hands.map((h, idx) => (idx === turn ? h.slice(1) : h));
      setHands(nextHands);
      if (nextHands.every((h) => h.length === 0)) dealNewHands(deck);
      setTurn((turn + 1) % 4);
      setStatus(isAr ? `${PLAYER_NAMES_AR[turn]} تخطى دوره (${disc.rank}${disc.suit})` : `Bot ${turn} discarded`);
    }, 550);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, winner, hands]);

  const selectedCard = hands[0]?.find((c) => c.id === selectedCardId) || null;
  const movableIds = selectedCard
    ? marbles.filter((m) => canMoveMarbleWithCard(m, selectedCard, marbles, 0)).map((m) => m.id)
    : [];

  const handleMarbleClick = (m: Marble) => {
    if (turn !== 0 || winner || !selectedCard) return;
    if (selectedCard.rank === 'J') {
      if (!swapSourceId) {
        if (m.player === 0 && m.zone === 'track') {
          setSwapSourceId(m.id);
          setStatus(isAr ? 'الآن اضغط على كرة الخصم للتبديل معها!' : 'Click an opponent marble to swap!');
        }
      } else if (m.player !== 0 && m.zone === 'track') {
        applyCardMove(0, selectedCard, swapSourceId, m.id);
      }
      return;
    }
    if (movableIds.includes(m.id)) {
      applyCardMove(0, selectedCard, m.id);
    }
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white">{isAr ? 'لعبة الجاكرو' : 'Jackaroo'}</h2>
          <p className="text-xs text-slate-400">{status}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-xl border border-[#D4AF37]/30 bg-[#120E09] px-3 py-1.5 text-xs font-bold text-[#FDE68A] inline-flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5" />
            <span className="font-mono tabular-nums">{wins}</span>
          </div>
          <button
            onClick={resetGame}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/12 px-4 text-xs font-bold text-[#FDE68A] hover:bg-[#D4AF37]/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isAr ? 'لعبة جديدة' : 'New Game'}
          </button>
        </div>
      </div>

      {/* Players Status */}
      <div className="grid grid-cols-4 gap-2 text-center">
        {[0, 1, 2, 3].map((p) => {
          const homeCount = marbles.filter((m) => m.player === p && m.zone === 'home').length;
          return (
            <div
              key={p}
              className={`rounded-2xl border p-2.5 text-xs ${
                turn === p ? 'border-[#D4AF37] bg-[#21180D]' : 'border-white/10 bg-[#120E09]'
              }`}
            >
              <div className="font-bold text-white truncate flex items-center justify-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: PLAYER_COLORS[p] }} />
                <span className="truncate">{isAr ? PLAYER_NAMES_AR[p].split(' ')[0] : PLAYER_NAMES_EN[p].split(' ')[0]}</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-300 tabular-nums">{homeCount}/4</div>
            </div>
          );
        })}
      </div>

      {/* Jackaroo Circular Wooden Board */}
      <div className="rounded-3xl border border-[#C89B3C]/40 bg-[#19110D] p-3 flex justify-center">
        <svg viewBox="0 0 420 420" className="w-full max-w-[400px] h-auto select-none">
          <circle cx="210" cy="210" r="196" fill="#3B2114" stroke="#C89B3C" strokeWidth="4" />
          <circle cx="210" cy="210" r="180" fill="#2A160E" />
          <circle cx="210" cy="210" r="34" fill="#180D1F" stroke="#C89B3C" strokeWidth="2" />
          <text x="210" y="215" textAnchor="middle" fill="#FDE68A" fontSize="12" fontWeight="bold">
            جاكرو
          </text>

          {/* Outer 52 track sockets */}
          {Array.from({ length: TRACK_LEN }).map((_, i) => {
            const [x, y] = trackPoint(i);
            const startIdx = START_POS.indexOf(i);
            return (
              <circle
                key={`t_${i}`}
                cx={x}
                cy={y}
                r={startIdx >= 0 ? 9 : 6.5}
                fill={startIdx >= 0 ? `${PLAYER_COLORS[startIdx]}33` : '#140B08'}
                stroke={startIdx >= 0 ? PLAYER_COLORS[startIdx] : '#9B7542'}
                strokeWidth={startIdx >= 0 ? 2 : 1.2}
              />
            );
          })}

          {/* Home lanes */}
          {[0, 1, 2, 3].map((p) =>
            [0, 1, 2, 3].map((slot) => {
              const [x, y] = homePoint(p, slot);
              return (
                <circle
                  key={`h_${p}_${slot}`}
                  cx={x}
                  cy={y}
                  r={7}
                  fill={`${PLAYER_COLORS[p]}22`}
                  stroke={PLAYER_COLORS[p]}
                  strokeWidth="1.5"
                />
              );
            }),
          )}

          {/* Marbles */}
          {marbles.map((m) => {
            const [x, y] =
              m.zone === 'track'
                ? trackPoint(m.pos)
                : m.zone === 'home'
                  ? homePoint(m.player, m.pos)
                  : basePoint(m.player, m.pos);
            const isMovable =
              turn === 0 &&
              selectedCard &&
              ((selectedCard.rank === 'J' && !swapSourceId && m.player === 0 && m.zone === 'track') ||
                (selectedCard.rank === 'J' && swapSourceId && m.player !== 0 && m.zone === 'track') ||
                (selectedCard.rank !== 'J' && movableIds.includes(m.id)));
            const isSwapPicked = swapSourceId === m.id;
            return (
              <g
                key={m.id}
                onClick={() => handleMarbleClick(m)}
                className={isMovable ? 'cursor-pointer' : ''}
              >
                {isMovable && (
                  <circle cx={x} cy={y} r={13} fill="none" stroke="#FDE68A" strokeWidth="2.5" strokeDasharray="3 2" />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isSwapPicked ? 11 : 8.5}
                  fill={PLAYER_COLORS[m.player]}
                  stroke={isSwapPicked ? '#FFFFFF' : '#060504'}
                  strokeWidth="2"
                />
                <circle cx={x - 2.5} cy={y - 2.5} r={2.2} fill="rgba(255,255,255,0.65)" />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Player Hand */}
      <div className="rounded-3xl border border-white/10 bg-[#120E09] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-white">
            {turn === 0 ? (isAr ? 'أوراقك — اختر ورقة للعب:' : 'Your cards:') : (isAr ? 'انتظر دور الخصوم...' : 'Waiting for opponents...')}
          </span>
          {selectedCard && turn === 0 && movableIds.length === 0 && (
            <button
              onClick={() => handleDiscardTurn(selectedCard.id)}
              className="min-h-[36px] rounded-xl bg-rose-600/80 px-3.5 text-xs font-bold text-white"
            >
              {isAr ? 'حرق الورقة وتخطي الدور' : 'Discard & Pass'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {(hands[0] || []).map((c) => {
            const isRed = c.suit === '♥' || c.suit === '♦';
            const active = selectedCardId === c.id;
            const hasPlay = turn === 0 && marbles.some((m) => canMoveMarbleWithCard(m, c, marbles, 0));
            return (
              <button
                key={c.id}
                disabled={turn !== 0 || Boolean(winner)}
                onClick={() => {
                  setSelectedCardId(c.id);
                  setSwapSourceId(null);
                  sfx.tap();
                  if (!hasPlay) {
                    setStatus(isAr ? `لا توجد حركة متاحة للورقة ${c.rank} — يمكنك حرقها.` : 'No valid move for this card.');
                  } else if (c.rank === 'J') {
                    setStatus(isAr ? 'اضغط على كرتك في المسار ثم كرة الخصم للتبديل.' : 'Click your marble then opponent marble.');
                  } else {
                    setStatus(isAr ? `اضغط على إحدى كراتك المضيئة لتطبيق (${getCardRuleAr(c.rank)})` : 'Click a highlighted marble.');
                  }
                }}
                className={`rounded-2xl border-2 p-3 text-center transition min-h-[82px] ${
                  active
                    ? 'border-[#D4AF37] bg-[#FFFFFF] -translate-y-1 shadow-lg'
                    : hasPlay
                      ? 'border-[#D4AF37]/50 bg-[#FAF7F2] hover:-translate-y-0.5'
                      : 'border-white/15 bg-[#1B1328]/70 text-slate-400'
                }`}
              >
                <div className={`text-xl font-extrabold font-mono ${hasPlay || active ? (isRed ? 'text-rose-600' : 'text-slate-900') : 'text-slate-400'}`}>
                  {c.rank} {c.suit}
                </div>
                <div className={`mt-1 text-[10px] font-semibold ${hasPlay || active ? 'text-slate-600' : 'text-slate-500'}`}>
                  {getCardRuleAr(c.rank)}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {winner !== null && (
        <div className="rounded-2xl border border-[#D4AF37] bg-[#1B122B] p-5 text-center space-y-3">
          <p className="text-lg font-extrabold text-[#FDE68A]">{status}</p>
          <button
            onClick={resetGame}
            className="min-h-[44px] rounded-xl bg-gradient-to-l from-[#9A6B16] to-[#D4AF37] px-6 text-sm font-bold text-white"
          >
            {isAr ? 'لعبة جديدة' : 'Play Again'}
          </button>
        </div>
      )}
    </div>
  );
};
