const NAMES = ['Carte haute', 'Paire', 'Double paire', 'Brelan', 'Suite', 'Couleur', 'Full', 'Carré', 'Quinte flush'];
const P5 = 13 ** 5;

export const rankOf = c => c % 13;
export const suitOf = c => Math.floor(c / 13);
export const makeDeck = () => Array.from({ length: 52 }, (_, i) => i);

export function shuffle(a, rng = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const pack = (cat, k) => {
  let s = cat;
  for (let i = 0; i < 5; i++) s = s * 13 + (k[i] || 0);
  return s;
};

function straightTop(has) {
  for (let t = 12; t >= 4; t--) {
    let ok = true;
    for (let i = 0; i < 5; i++) if (!has[t - i]) { ok = false; break; }
    if (ok) return t;
  }
  return has[12] && has[0] && has[1] && has[2] && has[3] ? 3 : -1;
}

function kick(cnt, excl, n) {
  const out = [];
  for (let r = 12; r >= 0 && out.length < n; r--) if (cnt[r] > 0 && !excl.includes(r)) out.push(r);
  return out;
}

export function evaluate(cards) {
  const cnt = new Array(13).fill(0);
  const suits = [[], [], [], []];
  for (const c of cards) {
    const r = c % 13;
    cnt[r]++;
    suits[Math.floor(c / 13)].push(r);
  }
  let fl = null;
  for (const s of suits) if (s.length >= 5) fl = s.slice().sort((a, b) => b - a);
  if (fl) {
    const has = new Array(13).fill(false);
    for (const r of fl) has[r] = true;
    const t = straightTop(has);
    if (t >= 0) return pack(8, [t]);
  }
  let quad = -1;
  const tr = [], pr = [];
  for (let r = 12; r >= 0; r--) {
    const c = cnt[r];
    if (c === 4) { if (quad < 0) quad = r; }
    else if (c === 3) tr.push(r);
    else if (c === 2) pr.push(r);
  }
  if (quad >= 0) return pack(7, [quad, ...kick(cnt, [quad], 1)]);
  if (tr.length && (tr.length > 1 || pr.length)) {
    const pair = Math.max(tr.length > 1 ? tr[1] : -1, pr.length ? pr[0] : -1);
    return pack(6, [tr[0], pair]);
  }
  if (fl) return pack(5, fl.slice(0, 5));
  const has = cnt.map(c => c > 0);
  const st = straightTop(has);
  if (st >= 0) return pack(4, [st]);
  if (tr.length) return pack(3, [tr[0], ...kick(cnt, [tr[0]], 2)]);
  if (pr.length >= 2) return pack(2, [pr[0], pr[1], ...kick(cnt, [pr[0], pr[1]], 1)]);
  if (pr.length) return pack(1, [pr[0], ...kick(cnt, [pr[0]], 3)]);
  return pack(0, kick(cnt, [], 5));
}

export function bestFive(cards) {
  if (cards.length <= 5) return cards.slice();
  const n = cards.length, pick = [];
  let best = -1, out = null;
  (function rec(s) {
    if (pick.length === 5) {
      const sc = evaluate(pick);
      if (sc > best) { best = sc; out = pick.slice(); }
      return;
    }
    for (let i = s; i < n; i++) { pick.push(cards[i]); rec(i + 1); pick.pop(); }
  })(0);
  return out;
}

export const category = s => Math.floor(s / P5);
export const handName = s => (category(s) === 8 && Math.floor((s % P5) / 13 ** 4) === 12 ? 'Quinte flush royale' : NAMES[category(s)]);

export function createGame({ names, ids, stack, smallBlind, bigBlind }) {
  return {
    n: names.length, sb: smallBlind, bb: bigBlind, button: names.length - 1, handNo: 0,
    street: 'idle', board: [], deck: [], currentBet: 0, minRaise: bigBlind, toAct: -1,
    sbSeat: -1, bbSeat: -1, result: null, over: false,
    players: names.map((name, i) => ({
      id: ids[i], name, stack, bet: 0, total: 0, hole: [], folded: false, allIn: false,
      inHand: false, acted: false, last: null, showdown: false, dead: false,
    })),
  };
}

export const blankSeat = () => ({
  id: null, name: '', stack: 0, bet: 0, total: 0, hole: [], folded: false, allIn: false,
  inHand: false, acted: false, last: null, showdown: false, dead: false,
  ep: 0, sn: 0, out: false, left: false, settled: false,
});

export function createTable({ n, smallBlind, bigBlind }) {
  return {
    n, sb: smallBlind, bb: bigBlind, button: n - 1, handNo: 0,
    street: 'idle', board: [], deck: [], currentBet: 0, minRaise: bigBlind, toAct: -1,
    sbSeat: -1, bbSeat: -1, result: null, over: false, seq: 0, sn: 0, te: 0,
    players: Array.from({ length: n }, blankSeat),
  };
}

export const aliveCount = g => g.players.reduce((n, p) => n + (p.stack > 0 ? 1 : 0), 0);

export function potTotal(g) {
  if (g.street === 'done' || g.street === 'idle') return 0;
  let t = 0;
  for (const p of g.players) t += p.total;
  return t;
}

const activeCount = g => g.players.reduce((n, p) => n + (p.inHand && !p.folded && !p.allIn ? 1 : 0), 0);

function seatAfter(g, from, pred) {
  for (let k = 1; k <= g.n; k++) {
    const s = (from + k) % g.n;
    if (pred(g.players[s], s)) return s;
  }
  return -1;
}

function commit(p, amt) {
  const a = Math.min(amt, p.stack);
  p.stack -= a;
  p.bet += a;
  p.total += a;
  if (p.stack === 0) p.allIn = true;
}

function needsAction(g, s) {
  const p = g.players[s];
  if (!p.inHand || p.folded || p.allIn) return false;
  if (p.bet < g.currentBet) return true;
  return !p.acted && activeCount(g) >= 2;
}

const findNext = (g, from) => seatAfter(g, from, (p, s) => needsAction(g, s));

export function startHand(g, rng = Math.random, elig = null) {
  const can = (p, i) => p.stack > 0 && (!elig || !!elig[i]);
  if (g.players.reduce((a, p, i) => a + (can(p, i) ? 1 : 0), 0) < 2) {
    if (!elig) {
      g.over = true;
      g.street = 'over';
      g.toAct = -1;
    }
    return false;
  }
  g.handNo++;
  g.result = null;
  g.board = [];
  g.deck = shuffle(makeDeck(), rng);
  g.players.forEach((p, i) => {
    p.bet = 0; p.total = 0; p.hole = []; p.folded = false; p.allIn = false;
    p.acted = false; p.last = null; p.showdown = false; p.inHand = can(p, i); p.dead = false;
  });
  const inHand = p => p.inHand;
  g.button = seatAfter(g, g.button, inHand);
  const heads = g.players.filter(inHand).length === 2;
  const sbSeat = heads ? g.button : seatAfter(g, g.button, inHand);
  const bbSeat = seatAfter(g, sbSeat, inHand);
  g.sbSeat = sbSeat;
  g.bbSeat = bbSeat;
  commit(g.players[sbSeat], g.sb);
  commit(g.players[bbSeat], g.bb);
  g.currentBet = Math.max(g.players[sbSeat].bet, g.players[bbSeat].bet);
  g.minRaise = g.bb;
  for (let r = 0; r < 2; r++) {
    let s = g.button;
    for (let k = 0; k < g.n; k++) {
      s = (s + 1) % g.n;
      if (g.players[s].inHand) g.players[s].hole.push(g.deck.pop());
    }
  }
  g.street = 'preflop';
  g.toAct = findNext(g, bbSeat);
  if (g.toAct < 0) advance(g);
  return true;
}

export function legal(g, s) {
  if (g.toAct !== s) return null;
  const p = g.players[s];
  const toCall = Math.max(0, g.currentBet - p.bet);
  const maxTo = p.bet + p.stack;
  const minTo = g.currentBet + g.minRaise;
  const others = g.players.some((q, i) => i !== s && q.inHand && !q.folded && !q.allIn);
  const open = !p.acted && others && maxTo > g.currentBet;
  const out = {
    fold: true, check: toCall === 0, call: toCall > 0 && toCall < p.stack ? toCall : 0,
    toCall, pot: potTotal(g), currentBet: g.currentBet, minTo, maxTo, raise: false, allIn: 0,
  };
  if (open && maxTo > minTo) out.raise = true;
  if (p.stack > 0 && (toCall >= p.stack || open)) out.allIn = p.stack;
  return out;
}

export function viewFor(g, s) {
  const L = legal(g, s);
  if (!L) return null;
  const p = g.players[s];
  let opps = 0;
  g.players.forEach((q, i) => { if (i !== s && q.inHand && !q.folded) opps++; });
  return {
    hole: p.hole.slice(), board: g.board.slice(), pot: L.pot, bb: g.bb, stack: p.stack, bet: p.bet,
    currentBet: g.currentBet, toCall: L.toCall, callAmt: Math.min(L.toCall, p.stack),
    canCheck: L.check, canCall: L.call > 0, canRaise: L.raise, canAllIn: L.allIn > 0,
    minTo: L.minTo, maxTo: L.maxTo, opps, street: g.street,
  };
}

export function act(g, s, type, amount) {
  const L = legal(g, s);
  if (!L) return false;
  const p = g.players[s];
  if (type === 'fold') {
    p.folded = true;
    p.last = { t: 'fold' };
  } else if (type === 'check') {
    if (!L.check) return false;
    p.acted = true;
    p.last = { t: 'check' };
  } else if (type === 'call') {
    if (!L.call) return false;
    commit(p, L.call);
    p.acted = true;
    p.last = { t: 'call', a: L.call };
  } else if (type === 'raise' || type === 'allin') {
    let to;
    if (type === 'allin') {
      if (!L.allIn) return false;
      to = L.maxTo;
    } else {
      if (!L.raise) return false;
      to = Math.floor(Number(amount));
      if (!(to >= L.minTo && to <= L.maxTo)) return false;
    }
    commit(p, to - p.bet);
    if (to > g.currentBet) {
      const size = to - g.currentBet;
      if (size >= g.minRaise) {
        g.minRaise = size;
        g.players.forEach((q, i) => { if (i !== s) q.acted = false; });
      }
      g.currentBet = to;
    }
    p.acted = true;
    p.last = { t: type === 'allin' ? 'allin' : L.toCall > 0 ? 'raise' : 'bet', a: to };
  } else return false;
  const live = g.players.filter(q => q.inHand && !q.folded).length;
  if (live === 1) {
    finish(g);
    return true;
  }
  const nx = findNext(g, s);
  if (nx >= 0) g.toAct = nx;
  else advance(g);
  return true;
}

export function foldOut(g, s) {
  const p = g.players[s];
  if (g.street === 'done' || g.street === 'idle' || g.street === 'over' || !p.inHand || p.folded || p.allIn) return false;
  p.folded = true;
  p.last = { t: 'fold' };
  const live = g.players.filter(q => q.inHand && !q.folded).length;
  if (live === 1) {
    finish(g);
    return true;
  }
  const from = g.toAct;
  if (from === s || (from >= 0 && !needsAction(g, from))) {
    const nx = findNext(g, from);
    if (nx >= 0) g.toAct = nx;
    else advance(g);
  }
  return true;
}

function advance(g) {
  for (;;) {
    if (g.street === 'river') {
      finish(g);
      return;
    }
    g.deck.pop();
    if (g.street === 'preflop') {
      g.street = 'flop';
      g.board.push(g.deck.pop(), g.deck.pop(), g.deck.pop());
    } else {
      g.street = g.street === 'flop' ? 'turn' : 'river';
      g.board.push(g.deck.pop());
    }
    for (const p of g.players) { p.bet = 0; p.acted = false; p.last = null; }
    g.currentBet = 0;
    g.minRaise = g.bb;
    if (activeCount(g) >= 2) {
      const nx = findNext(g, g.button);
      if (nx >= 0) {
        g.toAct = nx;
        return;
      }
    }
  }
}

function sameSet(a, b) {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

function buildPots(g) {
  const levels = [...new Set(g.players.map(p => p.total).filter(t => t > 0))].sort((a, b) => a - b);
  const pots = [];
  let prev = 0;
  for (const L of levels) {
    let amt = 0;
    g.players.forEach(p => { amt += Math.min(p.total, L) - Math.min(p.total, prev); });
    const el = [];
    g.players.forEach((p, i) => { if (p.inHand && !p.folded && p.total >= L) el.push(i); });
    prev = L;
    if (!el.length) {
      if (pots.length) pots[pots.length - 1].amount += amt;
      continue;
    }
    const last = pots[pots.length - 1];
    if (last && sameSet(last.eligible, el)) last.amount += amt;
    else pots.push({ amount: amt, eligible: el });
  }
  return pots;
}

function finish(g) {
  const n = g.n;
  const live = [];
  g.players.forEach((p, i) => { if (p.inHand && !p.folded) live.push(i); });
  const won = new Array(n).fill(0);
  const hands = {};
  const pots = [];
  const total = g.players.reduce((a, p) => a + p.total, 0);
  const showdown = live.length > 1;
  if (!showdown) {
    won[live[0]] = total;
    const all = g.players[live[0]].hole.concat(g.board);
    if (all.length >= 5) {
      const sc = evaluate(all);
      hands[live[0]] = { score: sc, name: handName(sc), cards: bestFive(all) };
    }
    pots.push({ amount: total, winners: [live[0]], hand: null });
  } else {
    for (const i of live) {
      const sc = evaluate(g.players[i].hole.concat(g.board));
      hands[i] = { score: sc, name: handName(sc), cards: bestFive(g.players[i].hole.concat(g.board)) };
      g.players[i].showdown = true;
    }
    for (const pot of buildPots(g)) {
      let best = -1;
      let w = [];
      for (const i of pot.eligible) {
        const sc = hands[i].score;
        if (sc > best) { best = sc; w = [i]; }
        else if (sc === best) w.push(i);
      }
      w.sort((a, b) => ((a - g.button - 1 + n) % n) - ((b - g.button - 1 + n) % n));
      const share = Math.floor(pot.amount / w.length);
      const rem = pot.amount - share * w.length;
      w.forEach((i, k) => { won[i] += share + (k < rem ? 1 : 0); });
      pots.push({ amount: pot.amount, winners: w, hand: hands[w[0]].name });
    }
  }
  g.players.forEach((p, i) => {
    p.stack += won[i];
    p.bet = 0;
    p.dead = p.stack === 0;
  });
  g.street = 'done';
  g.toAct = -1;
  g.result = { showdown, pots, won, hands, total };
}
