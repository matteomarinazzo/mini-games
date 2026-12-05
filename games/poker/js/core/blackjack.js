const DECKS = 6, CUT = 234, DEAL = 120, DEALER = 600;
export const BOTS = ['Léa', 'Hugo', 'Emma', 'Louis', 'Chloé', 'Jules'];

const HARD = {
  9: 'HDDDDHHHHH', 10: 'DDDDDDDDHH', 11: 'DDDDDDDDDH', 12: 'HHSSSHHHHH',
  13: 'SSSSSHHHHH', 14: 'SSSSSHHHHH', 15: 'SSSSSHHHHH', 16: 'SSSSSHHHHH',
};
const SOFT = {
  13: 'HHHDDHHHHH', 14: 'HHHDDHHHHH', 15: 'HHDDDHHHHH', 16: 'HHDDDHHHHH',
  17: 'HDDDDHHHHH', 18: 'SEEEESSHHH',
};
const PAIR = [
  'PPPPPPHHHH', 'PPPPPPHHHH', 'HHHPPHHHHH', 'DDDDDDDDHH', 'PPPPPHHHHH', 'PPPPPPHHHH', 'PPPPPPPPPP',
  'PPPPPSPPSS', 'SSSSSSSSSS', 'SSSSSSSSSS', 'SSSSSSSSSS', 'SSSSSSSSSS', 'PPPPPPPPPP',
];

export const rankOf = c => c % 13;
export const pts = c => {
  const r = c % 13;
  return r === 12 ? 11 : r >= 8 ? 10 : r + 2;
};

export function total(cards) {
  let t = 0, a = 0;
  for (const c of cards) {
    const r = c % 13;
    if (r === 12) { a++; t += 11; } else t += r >= 8 ? 10 : r + 2;
  }
  while (t > 21 && a > 0) { t -= 10; a--; }
  return { t, soft: a > 0 };
}

function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const x = a[i];
    a[i] = a[j];
    a[j] = x;
  }
  return a;
}

const fresh = () => {
  const d = [];
  for (let k = 0; k < DECKS; k++) for (let c = 0; c < 52; c++) d.push(c);
  return d;
};

export const newHand = bet => ({ cards: [], bet, split: false, aceSplit: false, fresh: false, done: false, nat: false, res: null });

export function minBetOf(stack) {
  return Math.max(1, Math.floor(stack / 100));
}

export function createTable({ bots, stack, rng = Math.random }) {
  const n = Math.max(0, Math.min(6, bots)) + 1;
  const me = Math.floor(n / 2);
  const seats = [];
  let b = 0;
  for (let i = 0; i < n; i++) {
    const isMe = i === me;
    seats.push({
      id: isMe ? 'toi' : 'robot-' + (b + 1), name: isMe ? 'Toi' : BOTS[b++], me: isMe, stack,
      hands: [], ins: 0, insRes: '', act: '', broke: false,
    });
  }
  return {
    n, me, seats, minBet: minBetOf(stack), rng, round: 0, over: false, phase: 'idle', turn: null,
    dealer: { cards: [], hole: false }, shoe: shuffle(fresh(), rng), discard: [], used: 0, cut: false,
  };
}

function draw(T) {
  if (!T.cut && T.used >= CUT) T.cut = true;
  if (!T.shoe.length) {
    T.shoe = T.discard.length ? shuffle(T.discard.splice(0), T.rng) : shuffle(fresh(), T.rng);
    T.cut = true;
  }
  T.used++;
  return T.shoe.pop();
}

export function legal(s, h) {
  const two = h.cards.length === 2 && !h.aceSplit;
  return {
    hit: true,
    stand: true,
    double: two && s.stack >= h.bet,
    split: two && h.cards[0] % 13 === h.cards[1] % 13 && s.hands.length < 4 && s.stack >= h.bet,
  };
}

export function botMove(cards, up, L) {
  const col = up === 11 ? 9 : up - 2;
  const { t, soft } = total(cards);
  let a = '';
  if (cards.length === 2 && cards[0] % 13 === cards[1] % 13) {
    const r = cards[0] % 13;
    a = PAIR[r][col];
    if (a === 'P' && !L.split) a = r === 12 ? 'H' : '';
  }
  if (!a) {
    if (soft) a = t >= 19 ? 'S' : (SOFT[t] || 'HHHHHHHHHH')[col];
    else a = t <= 8 ? 'H' : t >= 17 ? 'S' : HARD[t][col];
  }
  if (a === 'P') return 'split';
  if (a === 'D') return L.double ? 'double' : 'hit';
  if (a === 'E') return L.double ? 'double' : 'stand';
  return a === 'S' ? 'stand' : 'hit';
}

const LABEL = { hit: 'Carte', stand: 'Rester', double: 'Doubler', split: 'Séparer' };

function sweep(T) {
  for (const s of T.seats) for (const h of s.hands) T.discard.push(...h.cards);
  T.discard.push(...T.dealer.cards);
  for (const s of T.seats) { s.hands = []; s.ins = 0; s.insRes = ''; s.act = ''; }
  T.dealer.cards = [];
  T.dealer.hole = false;
  if (T.cut) {
    T.shoe = shuffle(fresh(), T.rng);
    T.discard = [];
    T.used = 0;
    T.cut = false;
  }
}

export const setRes = (h, k, d) => { h.res = { k, d }; h.done = true; };

export async function playRound(T, io) {
  T.round++;
  T.turn = null;
  sweep(T);
  T.phase = 'bet';
  const me = T.seats[T.me];
  for (const s of T.seats) {
    if (s.me) continue;
    if (s.stack < T.minBet) { s.broke = true; continue; }
    s.stack -= T.minBet;
    s.hands = [newHand(T.minBet)];
  }
  await io.step(0);
  const bet = await io.bet({ min: T.minBet, max: Math.min(me.stack, 20 * T.minBet) });
  me.stack -= bet;
  me.hands = [newHand(bet)];

  const idx = [];
  T.seats.forEach((s, i) => { if (s.hands.length) idx.push(i); });
  const D = T.dealer;
  T.phase = 'deal';
  D.hole = true;
  for (let r = 0; r < 2; r++) {
    for (const i of idx) {
      T.seats[i].hands[0].cards.push(draw(T));
      await io.step(DEAL);
    }
    D.cards.push(draw(T));
    await io.step(DEAL);
  }
  for (const i of idx) {
    const h = T.seats[i].hands[0];
    h.nat = total(h.cards).t === 21;
  }

  const up = pts(D.cards[0]);
  if (up === 11) {
    T.phase = 'insurance';
    for (const i of idx) {
      const s = T.seats[i];
      T.turn = { s: i, h: 0 };
      if (s.me) {
        const cap = Math.min(Math.floor(s.hands[0].bet / 2), s.stack);
        await io.step(0);
        const v = Math.max(0, Math.min(cap, Math.floor(await io.insurance({ max: cap }))));
        if (v > 0) { s.stack -= v; s.ins = v; s.act = 'Assure'; } else s.act = 'Refuse';
      } else {
        s.act = 'Refuse';
        await io.step(300);
      }
    }
    T.turn = null;
  }
  let dbj = false;
  if (up === 11 || up === 10) {
    T.phase = 'peek';
    await io.step(DEALER);
    dbj = total(D.cards).t === 21;
  }
  for (const s of T.seats) if (up !== 11) s.act = '';

  if (dbj) {
    D.hole = false;
    for (const i of idx) {
      const s = T.seats[i];
      if (s.ins > 0) { s.stack += 3 * s.ins; s.insRes = 'win'; }
      for (const h of s.hands) {
        if (h.nat) { s.stack += h.bet; setRes(h, 'push', 0); } else setRes(h, 'lose', -h.bet);
      }
      s.act = '';
    }
    T.phase = 'end';
    T.over = me.stack < T.minBet;
    await io.step(DEALER);
    return;
  }
  for (const i of idx) {
    const s = T.seats[i];
    if (s.ins > 0) s.insRes = 'lose';
    s.act = '';
    for (const h of s.hands) {
      if (h.nat) {
        const gain = Math.ceil((h.bet * 3) / 2);
        s.stack += h.bet + gain;
        setRes(h, 'bj', gain);
      }
    }
  }
  await io.step(0);

  T.phase = 'play';
  for (const i of idx) {
    const s = T.seats[i];
    for (let hi = 0; hi < s.hands.length; hi++) {
      const h = s.hands[hi];
      if (h.done) continue;
      T.turn = { s: i, h: hi };
      if (h.fresh) {
        h.fresh = false;
        h.cards.push(draw(T));
        await io.step(DEAL);
      }
      for (;;) {
        const L = legal(s, h);
        let a;
        if (s.me) {
          s.act = '';
          a = await io.action(L);
        } else {
          await io.step(700 + Math.floor(T.rng() * 401));
          a = botMove(h.cards, up, L);
          s.act = LABEL[a];
          await io.step(350);
        }
        if (s.me) s.act = LABEL[a];
        if (a === 'stand') { h.done = true; break; }
        if (a === 'hit') {
          h.cards.push(draw(T));
          await io.step(DEAL);
        } else if (a === 'double') {
          s.stack -= h.bet;
          h.bet *= 2;
          h.cards.push(draw(T));
          await io.step(DEAL);
          h.done = true;
        } else if (a === 'split') {
          s.stack -= h.bet;
          const c2 = h.cards.pop();
          const nh = newHand(h.bet);
          nh.cards = [c2];
          nh.split = h.split = true;
          const aces = c2 % 13 === 12;
          s.hands.splice(hi + 1, 0, nh);
          h.cards.push(draw(T));
          await io.step(DEAL);
          if (aces) {
            h.aceSplit = nh.aceSplit = true;
            nh.cards.push(draw(T));
            await io.step(DEAL);
            h.done = nh.done = true;
          } else nh.fresh = true;
        } else continue;
        if (total(h.cards).t > 21) { setRes(h, 'bust', -h.bet); break; }
        if (h.done) break;
      }
      await io.step(0);
    }
  }
  T.turn = null;

  T.phase = 'dealer';
  for (const s of T.seats) s.act = '';
  const live = T.seats.some(s => s.hands.some(h => !h.res));
  D.hole = false;
  await io.step(DEALER);
  if (live) {
    while (total(D.cards).t < 17) {
      D.cards.push(draw(T));
      await io.step(DEALER);
    }
  }
  const dt = total(D.cards).t;
  for (const s of T.seats) {
    for (const h of s.hands) {
      if (h.res) continue;
      const ht = total(h.cards).t;
      if (dt > 21 || ht > dt) { s.stack += 2 * h.bet; setRes(h, 'win', h.bet); }
      else if (ht === dt) { s.stack += h.bet; setRes(h, 'push', 0); }
      else setRes(h, 'lose', -h.bet);
    }
  }
  T.phase = 'end';
  T.over = me.stack < T.minBet;
  await io.step(0);
}

export function tutorialTable() {
  const seat = (id, name, me) => ({ id, name, me, stack: 1000, hands: [], ins: 0, insRes: '', act: '', broke: false });
  return {
    n: 2, me: 0, seats: [seat('toi', 'Toi', true), seat('robot-1', 'Léa', false)], minBet: 10, rng: Math.random,
    round: 0, over: false, phase: 'idle', turn: null, dealer: { cards: [], hole: false },
    shoe: [], discard: [], used: 0, cut: false,
  };
}

const ROOM_TURN = 30000, ROOM_GRACE = 1500;

export const blankBjSeat = () => ({
  id: null, name: '', stack: 0, ep: 0, sn: 0, out: false, settled: false,
  hands: [], cb: 0, ins: 0, insRes: '', ask: false, act: '',
});

export function createRoomTable({ n, minBet, rng = Math.random }) {
  return {
    v: 1, n, min: minBet, rd: 0, hn: 0, tk: 0, sn: 0, ph: 'idle', bw: false, te: 0, turn: null, msg: '',
    shoe: shuffle(fresh(), rng), used: 0, dealer: { cards: [], hole: false },
    seats: Array.from({ length: n }, blankBjSeat),
  };
}

export const betCount = g => g.seats.reduce((n, p) => n + (p.id && !p.out && p.cb > 0 ? 1 : 0), 0);

function pull(g, rng) {
  if (!g.shoe.length) {
    g.shoe = shuffle(fresh(), rng);
    g.used = Math.max(g.used, CUT);
  }
  g.used++;
  return g.shoe.pop();
}

function finish(g) {
  g.ph = 'end';
  g.turn = null;
  g.te = 0;
  g.bw = false;
  for (const p of g.seats) if (p.id && p.stack === 0) p.out = true;
}

export function openBets(g, t, rng = Math.random) {
  if (g.ph !== 'idle' && g.ph !== 'end') return false;
  for (const p of g.seats) {
    p.hands = [];
    p.cb = 0;
    p.ins = 0;
    p.insRes = '';
    p.ask = false;
    p.act = '';
  }
  g.dealer = { cards: [], hole: false };
  g.turn = null;
  if (g.used >= CUT) {
    g.shoe = shuffle(fresh(), rng);
    g.used = 0;
  }
  g.rd++;
  g.tk++;
  g.ph = 'bet';
  g.bw = true;
  g.te = t + ROOM_TURN + ROOM_GRACE;
  g.msg = '';
  return true;
}

export function betLimits(g, p) {
  return { lo: Math.min(g.min, p.stack), hi: Math.min(20 * g.min, p.stack) };
}

export function placeBet(g, s, a) {
  const p = g.seats[s];
  if (!p || !p.id || p.out || g.ph !== 'bet' || !g.bw || p.cb > 0 || !(p.stack > 0)) return false;
  const n = Math.floor(Number(a)), L = betLimits(g, p);
  if (!(n >= L.lo && n <= L.hi)) return false;
  p.stack -= n;
  p.cb = n;
  return true;
}

export function closeBets(g) {
  if (g.ph !== 'bet') return;
  g.bw = false;
  if (!betCount(g)) {
    g.ph = 'idle';
    g.msg = 'Aucune mise.';
    g.te = 0;
  }
}

function dealerTurn(g, rng) {
  const D = g.dealer;
  D.hole = false;
  if (g.seats.some(p => p.hands.some(h => !h.res))) {
    while (total(D.cards).t < 17) D.cards.push(pull(g, rng));
  }
  const dt = total(D.cards).t;
  for (const p of g.seats) {
    for (const h of p.hands) {
      if (h.res) continue;
      const ht = total(h.cards).t;
      if (dt > 21 || ht > dt) { p.stack += 2 * h.bet; setRes(h, 'win', h.bet); }
      else if (ht === dt) { p.stack += h.bet; setRes(h, 'push', 0); }
      else setRes(h, 'lose', -h.bet);
    }
  }
  finish(g);
}

function step(g, t, si, hi, anim, rng) {
  for (let i = si; i < g.n; i++) {
    const p = g.seats[i];
    for (let k = i === si ? hi : 0; k < p.hands.length; k++) {
      const h = p.hands[k];
      if (h.done) continue;
      if (h.fresh) {
        h.fresh = false;
        h.cards.push(pull(g, rng));
      }
      const tt = total(h.cards).t;
      if (tt > 21) { setRes(h, 'bust', -h.bet); continue; }
      if (tt === 21) { h.done = true; continue; }
      g.turn = { s: i, h: k };
      g.tk++;
      g.te = t + anim + ROOM_TURN + ROOM_GRACE;
      return;
    }
  }
  g.turn = null;
  dealerTurn(g, rng);
}

function resolve(g, t, anim, rng) {
  const D = g.dealer, up = pts(D.cards[0]);
  if ((up === 11 || up === 10) && total(D.cards).t === 21) {
    D.hole = false;
    for (const p of g.seats) {
      if (!p.hands.length) continue;
      if (p.ins > 0) { p.stack += 3 * p.ins; p.insRes = 'win'; }
      for (const h of p.hands) {
        if (h.nat) { p.stack += h.bet; setRes(h, 'push', 0); } else setRes(h, 'lose', -h.bet);
      }
    }
    finish(g);
    return;
  }
  for (const p of g.seats) {
    if (!p.hands.length) continue;
    if (p.ins > 0) p.insRes = 'lose';
    for (const h of p.hands) {
      if (h.nat) {
        const gain = Math.floor((h.bet * 3) / 2);
        p.stack += h.bet + gain;
        setRes(h, 'bj', gain);
      }
    }
  }
  g.ph = 'play';
  step(g, t, 0, 0, anim, rng);
}

export function deal(g, t, rng = Math.random) {
  if (g.ph !== 'bet') return false;
  const idx = [];
  g.seats.forEach((p, i) => { if (p.id && !p.out && p.cb > 0) idx.push(i); });
  if (!idx.length) return false;
  g.bw = false;
  g.msg = '';
  for (const p of g.seats) { p.hands = []; p.ins = 0; p.insRes = ''; p.ask = false; p.act = ''; }
  for (const i of idx) {
    const p = g.seats[i];
    p.hands = [newHand(p.cb)];
    p.cb = 0;
  }
  const D = g.dealer;
  D.cards = [];
  D.hole = true;
  for (let r = 0; r < 2; r++) {
    for (const i of idx) g.seats[i].hands[0].cards.push(pull(g, rng));
    D.cards.push(pull(g, rng));
  }
  g.hn++;
  for (const i of idx) {
    const h = g.seats[i].hands[0];
    h.nat = total(h.cards).t === 21;
  }
  const anim = (idx.length * 2 + 2) * DEAL + DEALER;
  if (pts(D.cards[0]) === 11) {
    let any = false;
    for (const i of idx) {
      const p = g.seats[i], v = Math.floor(p.hands[0].bet / 2);
      if (v >= 1 && p.stack >= v) { p.ask = true; any = true; }
    }
    if (any) {
      g.ph = 'ins';
      g.tk++;
      g.te = t + anim + ROOM_TURN + ROOM_GRACE;
      return true;
    }
  }
  resolve(g, t, anim, rng);
  return true;
}

export function answerIns(g, s, take, t, rng = Math.random) {
  const p = g.seats[s];
  if (g.ph !== 'ins' || !p || !p.ask) return false;
  p.ask = false;
  const v = Math.floor(p.hands[0].bet / 2);
  if (take && v >= 1 && p.stack >= v) {
    p.stack -= v;
    p.ins = v;
    p.act = 'Assure';
  } else p.act = 'Refuse';
  if (!g.seats.some(q => q.ask)) resolve(g, t, 0, rng);
  return true;
}

export function playAct(g, s, type, t, rng = Math.random) {
  if (g.ph !== 'play' || !g.turn || g.turn.s !== s) return false;
  const p = g.seats[s], k = g.turn.h, h = p.hands[k];
  if (!h || h.done) return false;
  const L = legal(p, h);
  if (type === 'stand') {
    h.done = true;
    p.act = 'Rester';
  } else if (type === 'hit') {
    h.cards.push(pull(g, rng));
    p.act = 'Carte';
  } else if (type === 'double') {
    if (!L.double) return false;
    p.stack -= h.bet;
    h.bet *= 2;
    h.cards.push(pull(g, rng));
    h.done = true;
    p.act = 'Double';
  } else if (type === 'split') {
    if (!L.split) return false;
    p.stack -= h.bet;
    const c2 = h.cards.pop();
    const nh = newHand(h.bet);
    nh.cards = [c2];
    nh.split = h.split = true;
    p.hands.splice(k + 1, 0, nh);
    h.cards.push(pull(g, rng));
    p.act = 'Sépare';
    if (c2 % 13 === 12) {
      h.aceSplit = nh.aceSplit = true;
      nh.cards.push(pull(g, rng));
      h.done = nh.done = true;
    } else nh.fresh = true;
  } else return false;
  if (!h.res && total(h.cards).t > 21) setRes(h, 'bust', -h.bet);
  step(g, t, s, k, 0, rng);
  return true;
}

export function recheck(g, t, rng = Math.random) {
  if (g.ph === 'ins' && !g.seats.some(p => p.ask)) resolve(g, t, 0, rng);
  else if (g.ph === 'play') {
    const k = g.turn, cur = k && g.seats[k.s].hands[k.h];
    if (!cur || cur.done) step(g, t, k ? k.s : 0, k ? k.h : 0, 0, rng);
  } else if (g.ph === 'bet' && !g.bw) closeBets(g);
}

export function expire(g, t, rng = Math.random) {
  if (g.ph === 'bet' && g.bw && t >= g.te) {
    closeBets(g);
    return true;
  }
  if (g.ph === 'ins' && t >= g.te) {
    for (const p of g.seats) if (p.ask) { p.ask = false; p.act = 'Refuse'; }
    resolve(g, t, 0, rng);
    return true;
  }
  if (g.ph === 'play' && g.turn && t >= g.te) return playAct(g, g.turn.s, 'stand', t, rng);
  return false;
}
