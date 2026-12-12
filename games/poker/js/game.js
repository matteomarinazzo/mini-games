import * as H from './core/holdem.js';
import { decide } from './core/ai.js';
import { TUTORIAL as TU, TUTORIAL_BJ as TB } from './core/tutorial.js';
import * as B from './core/blackjack.js';

const BOTS = ['Léa', 'Hugo', 'Emma', 'Louis', 'Chloé', 'Jules', 'Zoé', 'Adam', 'Inès'];
const TURN_MS = 30000, DEAL_MS = 120, HOLD_MS = 600, TUT_MS = 800, RX = 44, RY = 37;
const SAVE_KEY = 'poker/table', TUTO_KEY = 'poker/tutorialDone', MENU = 'index.html';
const FELTS = ['classic', 'burgundy', 'midnight', 'gold'];
const PHASES = ['deal', 'board', 'hold', 'think', 'human', 'result', 'tut'];
const SUIT_SVG = [
  '<svg viewBox="0 0 24 24"><path d="M12 2c3 4 8 7 8 11a4.5 4.5 0 0 1-7.5 3.3c.3 2 1 3.6 2.5 5.7H9c1.5-2.1 2.2-3.7 2.5-5.7A4.5 4.5 0 0 1 4 13c0-4 5-7 8-11z"/></svg>',
  '<svg viewBox="0 0 24 24"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.6A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/></svg>',
  '<svg viewBox="0 0 24 24"><path d="M12 2l7 10-7 10-7-10z"/></svg>',
  '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="4.6"/><circle cx="6.6" cy="14.4" r="4.6"/><circle cx="17.4" cy="14.4" r="4.6"/><path d="M10.8 14h2.4l1.6 8H9.2z"/></svg>',
];
const RANK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

const $ = id => document.getElementById(id);
const fmt = n => Number(n).toLocaleString('fr-CH');
const unit = n => (n > 1 ? 'jetons' : 'jeton');
const money = n => `${fmt(n)} ${unit(n)}`;
const num = (v, d) => (Number.isFinite(v) ? v : d);

let G = null, C = null, mode = 'free', running = false, phase = 'idle', wait = 0, left = 0, last = 0, loopId = 0, saveAcc = 0, lastSec = -1;
let paused = false, rulesOpen = false, quitOpen = false, raiseOpen = false, raiseVal = 0, rlim = null;
let bluffed = [], seats = [], dPos = [], betPos = [], ro = null;
let shown = 0, dealt = 0, order = [], fi = 0, page = 0, bound = false;
let online = false, Net = null, RM = null, code = '', uidv = '', meS = -1, base = 0, lastGv = -1, built = false, builtN = 0;
let bjo = false, leading = false, committing = false, sitting = false, sentSeq = -1, quitting = false, unsub = null, hbT = 0, leadT = 0, pubT = 0, electT = 0;
const EXPIRE = 120000, seenPid = new Set();

const frozen = () => !online && (paused || rulesOpen || quitOpen);
const ms = () => (online ? meS : 0);
const rs = i => (online ? (base + i) % G.n : i);
const vi = s => (online ? (s - base + G.n) % G.n : s);
const humanOk = () => (online ? phase === 'live' : phase === 'human');
const showRes = () => !!G && G.street === 'done' && (phase === 'result' || phase === 'tut');
const canAct = () => (online
  ? !!G && meS >= 0 && G.toAct === meS && G.street !== 'done' && phase === 'live' && sentSeq !== G.seq
  : !!G && G.toAct === 0 && G.street !== 'done' && (phase === 'human' || (mode === 'tut' && phase === 'tut')));

function persist() {
  if (!G || online) return;
  const snap = { v: 1, mode, cfg: C, G, phase, wait, left, shown, dealt, order, bluffed, raiseOpen, raiseVal, fi, page, paused };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(snap)); } catch { }
}

function cardHtml(c, dim, ring) {
  const s = Math.floor(c / 13);
  return `<div class="pc${s === 1 || s === 2 ? ' r' : ''}${dim ? ' dim' : ''}${ring ? ' win' : ''}"><span>${RANK[c % 13]}</span>${SUIT_SVG[s]}</div>`;
}
const backHtml = dim => `<div class="pc back${dim ? ' dim' : ''}"></div>`;

function build() {
  const box = $('tvSeats');
  box.replaceChildren();
  seats = []; dPos = []; betPos = [];
  const n = G.n, hm = !online || meS >= 0;
  for (let i = 0; i < n; i++) {
    const a = ((90 + (i * 360) / n) * Math.PI) / 180;
    const el = document.createElement('div');
    const mine = i === 0 && hm;
    el.className = 'tv-seat' + (mine ? ' me' : '');
    el.style.left = 50 + RX * Math.cos(a) + '%';
    el.style.top = mine ? '99%' : 50 + RY * Math.sin(a) + '%';
    el.innerHTML = '<div class="tv-cards"></div><div class="tv-tag"><div class="tv-tm"></div><div class="tv-nm"></div><div class="tv-st"></div><div class="tv-act"></div></div><div class="tv-badge"></div><div class="tv-hint"></div>';
    const bet = document.createElement('div');
    bet.className = 'tv-bet';
    bet.hidden = true;
    const ab = a - 0.2, ad = a + 0.28;
    betPos.push([50 + RX * 0.58 * Math.cos(ab), 50 + RY * 0.58 * Math.sin(ab)]);
    dPos.push([50 + RX * 0.8 * Math.cos(ad), 50 + RY * 0.8 * Math.sin(ad)]);
    bet.style.left = betPos[i][0] + '%';
    bet.style.top = betPos[i][1] + '%';
    box.append(el, bet);
    seats.push({
      el, cards: el.querySelector('.tv-cards'), tm: el.querySelector('.tv-tm'), nm: el.querySelector('.tv-nm'),
      st: el.querySelector('.tv-st'), act: el.querySelector('.tv-act'), badge: el.querySelector('.tv-badge'),
      hint: el.querySelector('.tv-hint'), bet,
    });
  }
  const d = document.createElement('div');
  d.className = 'tv-d';
  d.textContent = 'D';
  d.hidden = true;
  box.append(d);
  seats.d = d;
}

function fit() {
  const st = $('tvStage');
  const w = st.clientWidth, h = st.clientHeight;
  if (!w || !h) return;
  const u = Math.max(0.5, Math.min(1.35, Math.min(w / 760, h / 300)));
  $('tableView').style.setProperty('--u', u.toFixed(3));
  paintTut();
}

const lastText = p => {
  const l = p.last;
  if (!l) return p.allIn ? 'Tapis' : '';
  if (l.t === 'fold') return 'Couché';
  if (l.t === 'check') return 'Parole';
  if (l.t === 'call') return `Suit ${fmt(l.a)}`;
  if (l.t === 'bet') return `Mise ${fmt(l.a)}`;
  if (l.t === 'raise') return `Relance ${fmt(l.a)}`;
  return `Tapis ${fmt(l.a)}`;
};

function resultLines() {
  const R = G.result;
  if (!R) return [];
  const multi = R.pots.length > 1;
  return R.pots.map((pot, k) => {
    const who = pot.winners.map(i => (R.nm ? R.nm[i] : G.players[i].name)).join(', ');
    const tail = pot.hand ? ` · ${pot.hand}` : R.showdown ? '' : ' · tous les autres couchés';
    if (!multi) return `${pot.winners.length > 1 ? 'Gagnants' : 'Gagnant'} : ${who} · ${money(pot.amount)}${tail}`;
    return `${k === 0 ? 'Pot principal' : 'Pot secondaire ' + k} ${fmt(pot.amount)} : ${who}${tail}`;
  });
}

function ringSet() {
  const set = new Set(), R = G.result;
  if (!showRes() || !R) return set;
  if (online && !R.showdown) return set;
  G.players.forEach((_, i) => {
    const h = R.hands[i];
    if (R.won[i] > 0 && h && h.cards) h.cards.forEach(c => set.add(c));
  });
  return set;
}

function seatState(p, s) {
  const mem = online && p.id ? (RM.players || {})[p.id] : null;
  const absent = online && !!p.id && !p.out && p.id !== uidv && !Net.here(mem);
  const waiting = online && !!p.id && !p.out && !p.inHand && G.street !== 'done' && G.street !== 'idle';
  return { absent, waiting };
}

function paintSeat(i, dc, ring) {
  const s = rs(i), p = G.players[s], r = seats[i], R = G.result, res = showRes();
  const mine = online ? s === meS : i === 0;
  const has = p.hole.length > 0;
  const won = res && R && (!online || (!!p.id && p.inHand)) ? R.won[s] : 0;
  let out, bust;
  if (online) {
    out = !p.id || p.out;
    bust = !p.id;
  } else {
    out = p.stack === 0 && (res ? !(won > 0) : !p.inHand);
    bust = out && !has;
  }
  const { absent, waiting } = seatState(p, s);
  const turn = online
    ? phase === 'live' && G.toAct === s && G.street !== 'done'
    : ['think', 'human', 'tut'].includes(phase) && G.toAct === i && G.street !== 'done';
  r.el.classList.toggle('turn', turn);
  r.el.classList.toggle('show', res);
  r.el.classList.toggle('fold', p.folded && (!online || !!p.id));
  r.el.classList.toggle('dead', bust);
  r.el.classList.toggle('abs', absent);
  r.el.classList.toggle('wt', waiting);
  r.el.classList.toggle('win', won > 0);
  r.nm.textContent = online && !p.id ? 'Libre' : p.name;
  r.st.textContent = online && !p.id ? '' : fmt(p.stack);
  if (online) r.act.textContent = !p.id ? '' : p.out ? 'Éliminé' : absent ? 'Absent' : waiting ? 'En attente' : p.folded ? 'Couché' : lastText(p);
  else r.act.textContent = p.folded ? 'Couché' : out ? 'Éliminé' : lastText(p);
  let html = '';
  if (online) {
    const k = res ? p.hole.length : Math.min(dc[s], p.hole.length);
    if (k > 0 && p.id) {
      const up = mine || (res && !!R && R.showdown && p.showdown && !p.folded);
      if (up) html = p.hole.slice(0, k).map(c => cardHtml(c, p.folded, ring.has(c))).join('');
      else if (!p.folded || res) html = p.hole.slice(0, k).map(() => backHtml(p.folded)).join('');
    }
  } else {
    const n = res ? p.hole.length : Math.min(dc[i], p.hole.length);
    if (n > 0 && !(!res && p.folded && i !== 0)) {
      const up = res || i === 0;
      html = p.hole.slice(0, n).map(c => (up ? cardHtml(c, p.folded, ring.has(c)) : backHtml())).join('');
    }
  }
  r.cards.innerHTML = html;
  let hint = '';
  if (res) {
    const seeable = !online || mine || (!!R && R.showdown && p.showdown);
    if (!p.folded && R && R.hands[s] && seeable && (!online || p.inHand)) hint = R.hands[s].name;
  } else if (mine && p.inHand && !p.folded && shown >= 3) {
    hint = H.handName(H.evaluate(p.hole.concat(G.board.slice(0, shown))));
  }
  r.hint.textContent = hint;
  r.badge.textContent = won > 0 ? `Gagnant +${fmt(won)}` : '';
  r.bet.hidden = !(p.bet > 0 && G.street !== 'done');
  r.bet.textContent = fmt(p.bet);
  if (online) r.tm.textContent = phase === 'live' && G.toAct === s && !res ? String(Math.max(0, Math.ceil(left / 1000))) : '';
  else r.tm.textContent = phase === 'human' && G.toAct === i && !res ? String(Math.max(0, Math.ceil(left / 1000))) : '';
}

function paintTable() {
  const pot = H.potTotal(G), me = online ? (meS >= 0 ? G.players[meS] : null) : G.players[0];
  const mst = me ? me.stack : 0;
  $('hudPot').textContent = fmt(pot);
  $('hudPotUnit').textContent = unit(pot);
  $('hudStack').textContent = fmt(mst);
  $('hudStackUnit').textContent = unit(mst);
  $('tvPot').textContent = pot > 0 ? `Pot ${fmt(pot)}` : '';
  const ring = ringSet();
  let b = '';
  for (let k = 0; k < 5; k++) b += G.board[k] !== undefined && k < shown ? cardHtml(G.board[k], false, ring.has(G.board[k])) : '<div class="pc empty"></div>';
  $('tvBoard').innerHTML = b;
  const lines = showRes() ? resultLines() : [];
  const msg = $('tvMsg');
  msg.hidden = !lines.length;
  document.querySelectorAll('.tv-kpi').forEach(k => { k.hidden = !!lines.length; });
  msg.replaceChildren(...lines.map(t => { const d = document.createElement('div'); d.textContent = t; return d; }));
  const dc = new Array(G.n).fill(0);
  for (let k = 0; k < dealt && k < order.length; k++) dc[order[k]]++;
  for (let i = 0; i < G.n; i++) paintSeat(i, dc, ring);
  const dp = dPos[vi(G.button)];
  seats.d.hidden = G.handNo < 1;
  if (dp) { seats.d.style.left = dp[0] + '%'; seats.d.style.top = dp[1] + '%'; }
}

function setBtn(id, text) {
  const b = $(id);
  b.hidden = !text;
  if (text) b.textContent = text;
}

function paintActions() {
  if (online) {
    paintActionsOnline();
    return;
  }
  const me = G.players[0];
  const res = showRes();
  const L = canAct() ? H.legal(G, 0) : null;
  if (!L) raiseOpen = false;
  $('tvRaise').hidden = !raiseOpen;
  $('tableView').classList.toggle('raising', raiseOpen);
  setBtn('btnFold', L ? 'Se coucher' : '');
  setBtn('btnCheck', L ? (L.check ? 'Parole' : L.call ? `Suivre ${fmt(L.call)}` : '') : '');
  setBtn('btnRaise', L && L.raise ? (L.currentBet > 0 ? 'Relancer' : 'Miser') : '');
  setBtn('btnAll', L && L.allIn ? `Tapis ${fmt(L.allIn)}` : '');
  const final = H.aliveCount(G) < 2;
  setBtn('btnNext', res ? (final ? 'Menu' : 'Main suivante') : '');
  const bar = !!L && phase === 'human';
  $('tvBarWrap').hidden = !bar;
  if (bar) {
    $('tvSt2').textContent = L.toCall > 0 ? `À suivre : ${money(L.toCall)}` : 'Rien à suivre';
    lastSec = -1;
    updateTimer();
  } else if (L) {
    $('tvSt1').textContent = 'Didacticiel';
    $('tvSt2').textContent = L.toCall > 0 ? `À suivre : ${money(L.toCall)}` : 'Rien à suivre';
  } else if (res) {
    $('tvSt1').textContent = final ? (me.stack > 0 ? 'Victoire' : 'Éliminé') : 'Main terminée';
    $('tvSt2').textContent = final ? 'Rien n’est crédité.' : mode === 'tut' ? '' : 'Appuie sur Main suivante.';
  } else if (phase === 'think') {
    $('tvSt1').textContent = mode === 'tut' ? 'Didacticiel' : `Tour de ${G.players[G.toAct].name}…`;
    $('tvSt2').textContent = '';
  } else if (phase === 'tut') {
    $('tvSt1').textContent = 'Didacticiel';
    $('tvSt2').textContent = '';
  } else if (phase === 'deal') {
    $('tvSt1').textContent = 'Distribution…';
    $('tvSt2').textContent = '';
  } else {
    $('tvSt1').textContent = me.stack === 0 ? 'Éliminé' : '';
    $('tvSt2').textContent = me.stack === 0 ? 'Tu regardes la fin de la partie.' : '';
  }
}

function updateTimer() {
  if (online || phase !== 'human') return;
  const sec = Math.max(0, Math.ceil(left / 1000));
  if (sec !== lastSec) {
    lastSec = sec;
    $('tvSt1').textContent = `À toi · ${sec} s`;
    seats[0].tm.textContent = String(sec);
  }
  $('tvBar').style.width = Math.max(0, Math.min(100, (left / TURN_MS) * 100)) + '%';
}

function render() {
  if (!G) return;
  paintTable();
  paintActions();
  paintTut();
}

const lrect = el => {
  const t = $('tableView').getBoundingClientRect(), r = el.getBoundingClientRect();
  return matchMedia('(orientation:portrait)').matches
    ? { l: r.top - t.top, t: t.right - r.right, w: r.height, h: r.width }
    : { l: r.left - t.left, t: r.top - t.top, w: r.width, h: r.height };
};
const ov = (a, b) => Math.max(0, Math.min(a.l + a.w, b.l + b.w) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.t + a.h, b.t + b.h) - Math.max(a.t, b.t));
const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function tutTarget(k) {
  if (k && k.nodeType) return k;
  if (k === 'cards') return seats[0].cards;
  if (k === 'dealer') return seats.d;
  if (k === 'hud') return document.querySelector('.tv-hud-c');
  if (k === 'board') return $('tvBoard');
  if (k === 'board3') return $('tvBoard').children[3];
  if (k === 'board4') return $('tvBoard').children[4];
  if (k === 'msg') return $('tvMsg');
  return $(k);
}

function tutPressId() {
  if (mode !== 'tut' || phase !== 'tut') return null;
  const b = TU.flow[fi];
  if (!b || !b.s) return null;
  const st = TU.steps[b.s], pg = st.pages[page];
  return page === st.pages.length - 1 ? pg.press || st.press || null : null;
}

function paintTut() {
  if (bjTutMode) {
    bjTutPaint();
    return;
  }
  const box = $('tvTut');
  const on = !!G && mode === 'tut' && phase === 'tut' && !paused && !!TU.flow[fi] && !!TU.flow[fi].s;
  box.hidden = !on;
  if (!on) return;
  const st = TU.steps[TU.flow[fi].s], pg = st.pages[page];
  $('tutText').textContent = pg.t;
  $('tutCount').textContent = st.pages.length > 1 ? `${page + 1}/${st.pages.length}` : '';
  $('tutNext').hidden = !!tutPressId();
  placeTut(pg.target || st.target);
}

function placeTut(key) {
  const tv = $('tableView'), W = tv.clientWidth, Hh = tv.clientHeight;
  const bub = $('tutBubble'), ring = $('tutRing'), svg = $('tutTail'), poly = $('tutPoly');
  svg.setAttribute('width', W);
  svg.setAttribute('height', Hh);
  const bw = bub.offsetWidth, bh = bub.offsetHeight, m = 8, g = 18, pad = 5;
  const el = tutTarget(key);
  if (!el || !el.getClientRects().length) {
    ring.hidden = true;
    poly.setAttribute('points', '');
    bub.style.left = cl((W - bw) / 2, m, W) + 'px';
    bub.style.top = cl((Hh - bh) / 2, m, Hh) + 'px';
    return;
  }
  const r = lrect(el), cx = r.l + r.w / 2, cy = r.t + r.h / 2;
  const tr = { l: r.l - pad, t: r.t - pad, w: r.w + 2 * pad, h: r.h + 2 * pad };
  ring.hidden = false;
  ring.style.left = tr.l + 'px';
  ring.style.top = tr.t + 'px';
  ring.style.width = tr.w + 'px';
  ring.style.height = tr.h + 'px';
  const cards = [...tv.querySelectorAll('.pc')].filter(c => !el.contains(c) && c.getClientRects().length).map(lrect);
  const spots = [
    [cx - bw / 2, tr.t - g - bh],
    [cx - bw / 2, tr.t + tr.h + g],
    [tr.l - g - bw, cy - bh / 2],
    [tr.l + tr.w + g, cy - bh / 2],
  ];
  for (const gx of [m, (W - bw) / 2, W - bw - m]) for (const gy of [m, (Hh - bh) / 2, Hh - bh - m]) spots.push([gx, gy]);
  let best = null;
  for (const [sx, sy] of spots) {
    const x = cl(sx, m, W - bw - m), y = cl(sy, m, Hh - bh - m);
    const b = { l: x, t: y, w: bw, h: bh };
    let sc = (Math.abs(x - sx) + Math.abs(y - sy)) * 20 + ov(b, tr) * 50 + Math.hypot(x + bw / 2 - cx, y + bh / 2 - cy) * 0.3;
    for (const c of cards) sc += ov(b, c) * 3;
    if (!best || sc < best.sc) best = { x, y, sc };
  }
  bub.style.left = best.x + 'px';
  bub.style.top = best.y + 'px';
  const x = best.x, y = best.y, k = 11;
  if (cx > x && cx < x + bw && cy > y && cy < y + bh) {
    poly.setAttribute('points', '');
    return;
  }
  let pts;
  if (cy <= y || cy >= y + bh) {
    const bx = cl(cx, x + 22, x + bw - 22), ey = cy <= y ? y + 2 : y + bh - 2;
    pts = [[bx - k, ey], [bx + k, ey], [cx, cy]];
  } else {
    const by = cl(cy, y + 18, y + bh - 18), ex = cx <= x ? x + 2 : x + bw - 2;
    pts = [[ex, by - k], [ex, by + k], [cx, cy]];
  }
  poly.setAttribute('points', pts.map(q => q.join(',')).join(' '));
}

function dealOrder() {
  const out = [];
  for (let r = 0; r < 2; r++) {
    let s = G.button;
    for (let k = 0; k < G.n; k++) {
      s = (s + 1) % G.n;
      if (G.players[s].hole.length > r) out.push(s);
    }
  }
  return out;
}

function begin() {
  shown = 0;
  dealt = 0;
  order = dealOrder();
  phase = 'deal';
  wait = DEAL_MS;
  render();
  persist();
}

function newHand() {
  raiseOpen = false;
  if (!H.startHand(G)) return;
  bluffed = G.players.map(() => false);
  begin();
}

function settle() {
  if (online) {
    if (G.board.length > shown) {
      phase = 'board';
      wait = 0;
    } else phase = G.street === 'done' ? 'result' : 'live';
    lastSec = -1;
    render();
    return;
  }
  if (mode === 'tut') {
    runFlow();
    return;
  }
  if (G.street === 'done') phase = 'result';
  else if (G.toAct === 0) {
    phase = 'human';
    left = TURN_MS;
    lastSec = -1;
  } else {
    phase = 'think';
    wait = 900 + Math.random() * 700;
  }
  render();
  persist();
}

function afterAct() {
  raiseOpen = false;
  if (G.board.length > shown) {
    phase = 'board';
    wait = 0;
    render();
    persist();
  } else settle();
}

function apply(s, type, amount) {
  let ok = H.act(G, s, type, amount);
  if (!ok) {
    for (const t of ['check', 'call', 'allin', 'fold']) if (H.act(G, s, t)) { ok = true; break; }
  }
  afterAct();
}

function botAct() {
  const s = G.toAct;
  const d = decide({ id: G.players[s].id, view: H.viewFor(G, s), bluffed: bluffed[s] });
  if (d.bluff) bluffed[s] = true;
  apply(s, d.type, d.amount);
}

function timeout() {
  const L = H.legal(G, 0);
  apply(0, L && L.check ? 'check' : 'fold');
}

function runFlow() {
  const b = TU.flow[fi];
  if (!b) {
    phase = 'result';
  } else if (b.s) {
    phase = 'tut';
    page = 0;
  } else {
    phase = 'think';
    wait = TUT_MS;
  }
  render();
  persist();
}

function runAct() {
  const [s, t, a] = TU.flow[fi].a;
  fi++;
  apply(s, t, a);
}

function tutPress(id) {
  if (paused || id !== tutPressId()) return;
  const b = TU.flow[fi], st = TU.steps[b.s];
  if (id === 'btnNext') {
    finishTutorial();
    return;
  }
  if (!st.real) {
    fi++;
    runFlow();
    return;
  }
  if (id === 'btnCheck') {
    fi++;
    const L = H.legal(G, 0);
    apply(0, L && L.check ? 'check' : 'call');
  } else if (id === 'btnRaise') {
    fi++;
    openRaise();
    runFlow();
  } else if (id === 'rOk') {
    fi++;
    apply(0, 'raise', TU.raiseTo);
  }
}

function tutNext() {
  if (phase !== 'tut' || paused) return;
  const st = TU.steps[TU.flow[fi].s];
  if (page < st.pages.length - 1) {
    page++;
    render();
    persist();
    return;
  }
  if (tutPressId()) return;
  fi++;
  runFlow();
}

function markTutorialDone() {
  try { localStorage.setItem(TUTO_KEY, '1'); } catch { }
}

function skipTutorial() {
  if (paused || quitOpen) return;
  markTutorialDone();
  exit();
}

function finishTutorial() {
  markTutorialDone();
  mode = 'free';
  fi = 0;
  page = 0;
  raiseOpen = false;
  createFree();
  setupTable();
  newHand();
}

function createFree() {
  const names = ['Toi', ...BOTS.slice(0, C.opponents)];
  const ids = ['toi', ...names.slice(1).map((_, i) => 'robot-' + (i + 1))];
  G = H.createGame({ names, ids, stack: C.buyIn, smallBlind: C.smallBlind, bigBlind: C.bigBlind });
}

function createTut() {
  G = H.createGame({ names: TU.names, ids: TU.ids, stack: TU.stack, smallBlind: TU.sb, bigBlind: TU.bb });
  G.button = TU.button;
  H.startHand(G);
  G.players.forEach((p, i) => { p.hole = TU.hole[i].slice(); });
  G.deck = TU.deck.slice().reverse();
  bluffed = G.players.map(() => false);
}

function setupTable() {
  $('tableView').classList.toggle('dense', G.n >= 8);
  build();
  fit();
}

function clampTo(v) {
  return Math.max(rlim.minTo, Math.min(rlim.maxTo, Math.round(v)));
}

function paintRaise() {
  const lock = mode === 'tut';
  $('rSlider').value = raiseVal;
  $('rSlider').disabled = lock;
  $('rVal').textContent = fmt(raiseVal);
  $('rMinus').disabled = lock || raiseVal <= rlim.minTo;
  $('rPlus').disabled = lock || raiseVal >= rlim.maxTo;
  for (const id of ['rMin', 'rPot', 'rAll', 'rCancel']) $(id).disabled = lock;
  $('rOk').textContent = rlim.currentBet > 0 ? 'Relancer' : 'Miser';
}

function doAct(type, amount) {
  if (online) sendAct(type, amount);
  else apply(0, type, amount);
}

function openRaise() {
  if (raiseOpen) {
    if (mode === 'tut') return;
    raiseOpen = false;
    $('tvRaise').hidden = true;
    $('tableView').classList.remove('raising');
    persist();
    return;
  }
  const L = canAct() ? H.legal(G, ms()) : null;
  if (!L || !L.raise) return;
  rlim = L;
  const s = $('rSlider');
  s.min = L.minTo;
  s.max = L.maxTo;
  raiseVal = mode === 'tut' ? clampTo(TU.raiseTo) : L.minTo;
  raiseOpen = true;
  $('tvRaise').hidden = false;
  $('tableView').classList.add('raising');
  paintRaise();
  persist();
}

function setRaise(v) {
  if (mode === 'tut') return;
  raiseVal = clampTo(v);
  paintRaise();
  persist();
}

function openPause() {
  if (online || paused || !running) return;
  paused = true;
  $('tvPauseOv').hidden = false;
  paintTut();
  persist();
}
function resume() {
  paused = false;
  $('tvPauseOv').hidden = true;
  last = performance.now();
  render();
  persist();
}
function openRules() {
  if (mode === 'tut') return;
  rulesOpen = true;
  $('tvRulesOv').hidden = false;
}
function closeRules() {
  rulesOpen = false;
  $('tvRulesOv').hidden = true;
  last = performance.now();
}
function openQuit() {
  quitOpen = true;
  $('tvQuitOv').hidden = false;
}
function closeQuit() {
  quitOpen = false;
  $('tvQuitOv').hidden = true;
  last = performance.now();
}

function exit() {
  const back = bjo ? MENU + '#online' : MENU;
  stop();
  try { localStorage.removeItem(SAVE_KEY); } catch { }
  location.replace(back);
}

function onKey(e) {
  if (e.key !== 'Escape') return;
  if (quitOpen) closeQuit();
  else if (rulesOpen) closeRules();
  else if (paused) resume();
  else openPause();
}
function onVis() {
  if (online || bjo) {
    if (!document.hidden && RM) Net.beat(code, RM, true);
    return;
  }
  if (document.hidden) openPause();
}

function tick() {
  const t = performance.now();
  const dt = Math.min(250, t - last);
  last = t;
  if (!running || frozen() || !G) return;
  if (phase === 'deal') {
    wait -= dt;
    let ch = false;
    while (wait <= 0 && dealt < order.length) { dealt++; wait += DEAL_MS; ch = true; }
    if (dealt >= order.length) {
      phase = 'hold';
      wait = HOLD_MS;
      render();
      persist();
    } else if (ch) render();
  } else if (phase === 'board') {
    wait -= dt;
    let ch = false;
    while (wait <= 0 && shown < G.board.length) { shown++; wait += DEAL_MS; ch = true; }
    if (shown >= G.board.length) {
      phase = 'hold';
      wait = HOLD_MS;
      render();
      persist();
    } else if (ch) render();
  } else if (phase === 'hold') {
    wait -= dt;
    if (wait <= 0) settle();
  } else if (phase === 'think') {
    wait -= dt;
    if (wait <= 0) {
      if (mode === 'tut') runAct();
      else botAct();
    }
  } else if (phase === 'live') {
    liveTick();
  } else if (phase === 'human') {
    left -= dt;
    if (left <= 0) timeout();
    else {
      updateTimer();
      saveAcc += dt;
      if (saveAcc >= 500) {
        saveAcc = 0;
        persist();
      }
    }
  }
}

function press(id, fn) {
  if (mode === 'tut') {
    tutPress(id);
    return;
  }
  if (online) {
    if (canAct()) fn();
    return;
  }
  if (phase === 'human' && !paused) fn();
}

function bind() {
  if (bound) return;
  bound = true;
  $('tvBack').onclick = openQuit;
  $('tvRules').onclick = openRules;
  $('tvPause').onclick = openPause;
  $('tvRulesClose').onclick = closeRules;
  $('tvRulesOv').onclick = e => { if (e.target === e.currentTarget) closeRules(); };
  $('pauseResume').onclick = resume;
  $('pauseMenu').onclick = openQuit;
  $('quitNo').onclick = closeQuit;
  $('quitYes').onclick = () => (online ? quitRoom() : exit());
  $('btnSit').onclick = sit;
  $('btnFold').onclick = () => press('btnFold', () => doAct('fold'));
  $('btnCheck').onclick = () => press('btnCheck', () => {
    const L = H.legal(G, ms());
    doAct(L && L.check ? 'check' : 'call');
  });
  $('btnRaise').onclick = () => press('btnRaise', openRaise);
  $('btnAll').onclick = () => press('btnAll', () => doAct('allin'));
  $('btnNext').onclick = () => {
    if (online) {
      launch();
      return;
    }
    if (mode === 'tut') {
      tutPress('btnNext');
      return;
    }
    if (phase !== 'result' || paused) return;
    if (H.aliveCount(G) < 2) exit();
    else newHand();
  };
  $('rSlider').oninput = e => setRaise(Number(e.target.value));
  $('rMinus').onclick = () => setRaise(raiseVal - G.bb);
  $('rPlus').onclick = () => setRaise(raiseVal + G.bb);
  $('rMin').onclick = () => setRaise(rlim.minTo);
  $('rPot').onclick = () => setRaise(rlim.currentBet + rlim.pot + rlim.toCall);
  $('rAll').onclick = () => setRaise(rlim.maxTo);
  $('rCancel').onclick = () => {
    if (mode === 'tut') return;
    raiseOpen = false;
    $('tvRaise').hidden = true;
    $('tableView').classList.remove('raising');
    persist();
  };
  $('rOk').onclick = () => {
    if (mode === 'tut') {
      tutPress('rOk');
      return;
    }
    if (online) {
      if (canAct() && raiseOpen) doAct('raise', raiseVal);
      return;
    }
    if (phase === 'human' && raiseOpen && !paused) apply(0, 'raise', raiseVal);
  };
  $('tutNext').onclick = tutNext;
  $('tutSkip').onclick = skipTutorial;
}

function listen() {
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(fit);
    ro.observe($('tvStage'));
  }
  addEventListener('resize', fit);
  addEventListener('pagehide', persist);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVis);
  last = performance.now();
  loopId = setInterval(tick, 30);
}

function stop() {
  running = false;
  clearInterval(loopId);
  loopId = 0;
  clearInterval(hbT);
  clearInterval(leadT);
  clearInterval(pubT);
  if (unsub) {
    try { unsub(); } catch { }
    unsub = null;
  }
  if (ro) ro.disconnect();
  ro = null;
  removeEventListener('resize', fit);
  removeEventListener('pagehide', persist);
  document.removeEventListener('keydown', onKey);
  document.removeEventListener('visibilitychange', onVis);
  document.removeEventListener('keydown', bjoKey);
  phase = 'idle';
  G = null;
  BG = null;
}

function cleanCfg(c) {
  const x = c && typeof c === 'object' ? c : {};
  const buyIn = Math.min(100000, Math.max(100, Math.floor(num(x.buyIn, 1000))));
  const small = Math.max(1, Math.floor(num(x.smallBlind, Math.max(1, Math.floor(buyIn / 200)))));
  return {
    opponents: Math.min(9, Math.max(1, Math.floor(num(x.opponents, 3)))),
    buyIn, smallBlind: small, bigBlind: small * 2,
    felt: FELTS.includes(x.felt) ? x.felt : 'classic',
  };
}

function validSave(sv) {
  const g = sv && sv.G;
  return !!g && Array.isArray(g.players) && g.players.length >= 2 && Array.isArray(g.board) && Array.isArray(g.deck)
    && PHASES.includes(sv.phase) && (sv.mode === 'tut' || sv.mode === 'free') && !!sv.cfg
    && (sv.mode === 'tut' || sv.phase !== 'tut') && Array.isArray(sv.order);
}

function restore(sv) {
  C = cleanCfg(sv.cfg);
  mode = sv.mode;
  G = sv.G;
  phase = sv.phase;
  wait = num(sv.wait, 0);
  left = num(sv.left, TURN_MS);
  shown = Math.min(G.board.length, Math.max(0, num(sv.shown, 0)));
  dealt = Math.max(0, num(sv.dealt, 0));
  order = sv.order.filter(i => Number.isInteger(i) && i >= 0 && i < G.n);
  bluffed = Array.isArray(sv.bluffed) ? sv.bluffed : G.players.map(() => false);
  fi = Math.max(0, num(sv.fi, 0));
  page = Math.max(0, num(sv.page, 0));
  if (mode === 'tut') {
    const b = TU.flow[fi];
    if (b && b.s && page >= TU.steps[b.s].pages.length) page = 0;
  }
  $('tableView').dataset.felt = C.felt;
  running = true;
  bind();
  setupTable();
  listen();
  paused = true;
  $('tvPauseOv').hidden = false;
  const L = sv.raiseOpen === true && canAct() ? H.legal(G, 0) : null;
  if (L && L.raise) {
    rlim = L;
    const s = $('rSlider');
    s.min = L.minTo;
    s.max = L.maxTo;
    raiseVal = mode === 'tut' ? clampTo(TU.raiseTo) : clampTo(num(sv.raiseVal, L.minTo));
    raiseOpen = true;
    paintRaise();
  }
  render();
  persist();
}

const owns = p => !!p.id && !p.out && !!RM.players && !!RM.players[p.id] && RM.players[p.id].at === p.ep;
const hereUid = id => id === uidv || Net.here((RM.players || {})[id]);

function canLaunch() {
  if (!G || !RM || (G.street !== 'idle' && G.street !== 'done')) return false;
  let n = 0;
  for (const p of G.players) if (owns(p) && p.stack > 0 && hereUid(p.id)) n++;
  return n >= 2;
}

function sitState() {
  const mem = RM.players && RM.players[uidv];
  const mp = meS >= 0 ? G.players[meS] : null;
  if (!mem || (mp && !mp.out)) return null;
  const buy = Number(RM.buyIn) || 1000, bank = RM.moneyMode === 'bank';
  if (RM.req && RM.req[uidv]) return { t: 'S’asseoir', off: true };
  if (!G.players.some(p => !p.id || p.out)) return { t: 'Table pleine', off: true };
  if (bank) {
    const miss = buy - Net.balance();
    if (miss > 0) return { t: `Il manque ${fmt(miss)} ${unit(miss)}`, off: true };
  }
  return { t: 'S’asseoir', off: false };
}

function paintActionsOnline() {
  const res = showRes(), idle = G.street === 'idle' || res, lead = RM.leaderId === uidv;
  const L = canAct() ? H.legal(G, meS) : null;
  if (!L) raiseOpen = false;
  $('tvRaise').hidden = !raiseOpen;
  $('tableView').classList.toggle('raising', raiseOpen);
  setBtn('btnFold', L ? 'Se coucher' : '');
  setBtn('btnCheck', L ? (L.check ? 'Parole' : L.call ? `Suivre ${fmt(L.call)}` : '') : '');
  setBtn('btnRaise', L && L.raise ? (L.currentBet > 0 ? 'Relancer' : 'Miser') : '');
  setBtn('btnAll', L && L.allIn ? `Tapis ${fmt(L.allIn)}` : '');
  setBtn('btnNext', idle && lead ? 'Lancer la main' : '');
  $('btnNext').disabled = !canLaunch();
  const st = sitState();
  setBtn('btnSit', st ? st.t : '');
  $('btnSit').disabled = !!st && st.off;
  const live = phase === 'live' && G.toAct >= 0 && G.street !== 'done';
  $('tvBarWrap').hidden = !live;
  const mp = meS >= 0 ? G.players[meS] : null;
  let a = '', b = '';
  if (phase === 'deal') a = 'Distribution…';
  else if (live) {
    const sec = Math.max(0, Math.ceil(left / 1000));
    if (G.toAct === meS) {
      a = `À toi · ${sec} s`;
      b = L ? (L.toCall > 0 ? `À suivre : ${money(L.toCall)}` : 'Rien à suivre') : '';
    } else a = `Tour de ${G.players[G.toAct].name} · ${sec} s`;
  } else if (idle) {
    a = lead ? (res ? 'Main terminée' : 'Table ouverte') : 'En attente';
    b = lead ? (canLaunch() ? '' : 'Il faut 2 joueurs présents avec des jetons.') : (res ? 'Main terminée' : '');
  }
  if (!b) {
    if (!mp) b = 'Tu regardes la table.';
    else if (mp.out) b = 'Éliminé. Reprends une place pour rejouer.';
    else if (!mp.inHand && live) b = 'Tu joues à la prochaine main.';
  }
  $('tvSt1').textContent = a;
  $('tvSt2').textContent = b;
}

function liveTick() {
  if (!G || !RM || G.toAct < 0 || G.street === 'done') return;
  left = Math.max(0, num(G.te, 0) - Net.now());
  const sec = Math.ceil(left / 1000);
  if (sec !== lastSec) {
    lastSec = sec;
    render();
  }
  $('tvBar').style.width = Math.max(0, Math.min(100, (left / TURN_MS) * 100)) + '%';
}

function parseG() {
  try {
    const g = JSON.parse(RM.g);
    return g && (Array.isArray(g.players) || Array.isArray(g.seats)) ? g : null;
  } catch { return null; }
}

function commit(g, ex) {
  const b = `poker_${code}/`, raw = JSON.stringify(g), gv = (RM.gv || 0) + 1;
  const u = { [b + 'g']: raw, [b + 'gv']: gv };
  for (const k in ex || {}) {
    u[k.startsWith('led/') ? 'poker_' + k : b + k] = ex[k];
    if (ex[k] === null && k.startsWith('req/') && RM.req) delete RM.req[k.slice(4)];
    if (ex[k] === null && k.startsWith('act/') && RM.act) delete RM.act[k.slice(4)];
  }
  RM.g = raw; RM.gv = gv;
  committing = true;
  return Net.update('rooms', u).catch(() => { }).finally(() => { committing = false; });
}

function credit(p, ex) {
  if (!p.id || p.settled) return;
  p.settled = true;
  if (RM.moneyMode === 'bank' && p.stack > 0) ex[`led/${p.id}/${code}-${p.sn}`] = { a: p.stack, r: code };
  p.stack = 0;
}

function clearSeat(g, s) {
  const p = g.players[s], live = g.street !== 'done' && g.street !== 'idle';
  const keep = live ? { bet: p.bet, total: p.total, last: p.last, inHand: p.inHand, folded: true } : {};
  Object.assign(p, H.blankSeat(), keep);
}

function fin(g, ex) {
  if (!g.result || g.result.nm) return;
  g.result.nm = g.players.map(p => p.name);
  g.players.forEach(p => {
    if (!p.id || p.out) return;
    if (p.left || p.stack === 0) {
      credit(p, ex);
      p.out = true;
    }
  });
}

function after(g, ex, t) {
  g.seq++;
  if (g.street === 'done') fin(g, ex);
  else if (g.toAct >= 0) g.te = t + TURN_MS + 1500;
}

function release(g, s, ex, t) {
  const p = g.players[s];
  if (!p.id || p.out) return false;
  const live = g.street !== 'done' && g.street !== 'idle';
  if (live && p.inHand && !p.folded && p.allIn) {
    if (p.left) return false;
    p.left = true;
    return true;
  }
  if (live && p.inHand && !p.folded) {
    H.foldOut(g, s);
    after(g, ex, t);
  }
  credit(p, ex);
  clearSeat(g, s);
  return true;
}

function freeSeat(g) {
  let s = g.players.findIndex(p => !p.id);
  if (s < 0) s = g.players.findIndex(p => p.out);
  return s;
}

function take(g, s, uid, m, buy) {
  const p = g.players[s], live = g.street !== 'done' && g.street !== 'idle';
  const keep = live ? { bet: p.bet, total: p.total, last: p.last, folded: p.folded } : {};
  Object.assign(p, H.blankSeat(), keep, { id: uid, name: m.name || 'Joueur', stack: buy, ep: m.at, sn: ++g.sn });
}

function lead() {
  if (!online || !running || !RM || RM.leaderId !== uidv || leading || committing || quitting) return;
  leading = true;
  try {
    const t = Net.now(), mem = RM.players || {}, ex = {};
    let ch = false, g = RM.g ? parseG() : null;
    if (!g) {
      const sb = Math.max(1, Number(RM.smallBlind) || 5);
      g = H.createTable({ n: Math.max(2, Math.min(10, Number(RM.maxPlayers) || 6)), smallBlind: sb, bigBlind: Number(RM.bigBlind) || sb * 2 });
      ch = true;
    }
    if (RM.status !== 'play') {
      ex.status = 'play';
      ch = true;
    }
    for (let s = 0; s < g.n; s++) {
      const p = g.players[s];
      if (!p.id || p.out) continue;
      const m = mem[p.id];
      if (!m || m.at !== p.ep) {
        if (release(g, s, ex, t)) ch = true;
        continue;
      }
      if (p.id === uidv || Net.here(m)) continue;
      if (t - (Number(m.seen) || 0) > EXPIRE) {
        if (release(g, s, ex, t)) ch = true;
      } else if (g.street !== 'done' && g.street !== 'idle' && p.inHand && !p.folded && !p.allIn) {
        if (H.foldOut(g, s)) {
          after(g, ex, t);
          ch = true;
        }
      }
    }
    for (const id in mem) {
      const m = mem[id];
      if (!m || id === uidv || Net.here(m) || t - (Number(m.seen) || 0) <= EXPIRE) continue;
      ex[`players/${id}`] = null;
      ch = true;
    }
    const acts = RM.act || {};
    for (const uid in acts) {
      const a = acts[uid];
      ex[`act/${uid}`] = null;
      ch = true;
      const s = g.players.findIndex(p => p.id === uid && owns(p));
      if (s < 0 || !a || g.toAct !== s || g.street === 'done' || a.s !== g.seq) continue;
      if (H.act(g, s, String(a.t), a.a)) after(g, ex, t);
    }
    const reqs = RM.req || {};
    for (const uid in reqs) {
      const q = reqs[uid];
      ex[`req/${uid}`] = null;
      ch = true;
      if (!q || q.t !== 'sit') continue;
      if (q.pid && seenPid.has(q.pid)) continue;
      if (q.pid) seenPid.add(q.pid);
      const m = mem[uid], buy = Number(RM.buyIn) || 1000, bank = RM.moneyMode === 'bank';
      const paid = bank ? Math.floor(Number(q.b)) || 0 : 0;
      const old = g.players.findIndex(p => p.id === uid && p.out);
      if (old >= 0) clearSeat(g, old);
      const free = old >= 0 ? old : freeSeat(g);
      if (!m || m.at !== q.ep || free < 0 || g.players.some(p => p.id === uid && owns(p)) || (bank && paid !== buy)) {
        if (bank && paid > 0 && q.pid) ex[`led/${uid}/${q.pid}`] = { a: paid, r: code };
        continue;
      }
      take(g, free, uid, m, buy);
    }
    if (g.toAct >= 0 && g.street !== 'done' && g.street !== 'idle' && g.te && t > g.te) {
      const L = H.legal(g, g.toAct);
      if (H.act(g, g.toAct, L && L.check ? 'check' : 'fold')) {
        after(g, ex, t);
        ch = true;
      }
    }
    if (ch) commit(g, ex);
  } finally {
    leading = false;
  }
}

function launch() {
  if (!online || !RM || RM.leaderId !== uidv || leading || committing || !canLaunch()) return;
  leading = true;
  try {
    const g = parseG();
    if (!g || (g.street !== 'idle' && g.street !== 'done')) return;
    const t = Net.now(), ex = {};
    g.players.forEach((p, s) => {
      if (p.id && p.out) {
        credit(p, ex);
        clearSeat(g, s);
      }
    });
    const elig = g.players.map(p => !!p.id && p.stack > 0 && owns(p) && hereUid(p.id));
    if (!H.startHand(g, Math.random, elig)) return;
    g.seq++;
    g.te = t + TURN_MS + 2500;
    if (g.street === 'done') fin(g, ex);
    commit(g, ex);
  } finally {
    leading = false;
  }
}

function leaderAct(s, seq, type, amount) {
  if (leading || committing || !RM) return;
  leading = true;
  try {
    const g = parseG();
    if (!g || g.seq !== seq || g.toAct !== s || g.street === 'done') return;
    if (!H.act(g, s, type, amount)) return;
    const ex = {};
    after(g, ex, Net.now());
    commit(g, ex);
  } finally {
    leading = false;
  }
}

function sendAct(type, amount) {
  if (!RM || !G || meS < 0) return;
  raiseOpen = false;
  const s = G.seq;
  if (RM.leaderId === uidv) {
    leaderAct(meS, s, type, amount);
    render();
    return;
  }
  sentSeq = s;
  Net.update(Net.path(code), { [`act/${uidv}`]: { s, t: type, a: Number(amount) || 0 } }).catch(() => { sentSeq = -1; });
  setTimeout(() => {
    if (sentSeq === s) {
      sentSeq = -1;
      render();
    }
  }, 5000);
  render();
}

function sit() {
  if (!online || !RM || !G || sitting) return;
  const st = sitState();
  if (!st || st.off) return;
  const mem = RM.players[uidv], buy = Number(RM.buyIn) || 1000, bank = RM.moneyMode === 'bank';
  if (bank && !Net.debit(buy)) return;
  sitting = true;
  const pid = `${code}-${mem.at}-${Net.now()}`;
  Net.update(Net.path(code), { [`req/${uidv}`]: { t: 'sit', ep: mem.at, pid, b: bank ? buy : 0 } })
    .catch(() => { if (bank) Net.credit(buy, 'F' + pid); })
    .finally(() => { sitting = false; });
  render();
  lead();
}

async function quitRoom() {
  if (quitting) return;
  quitting = true;
  $('tvQuitOv').hidden = true;
  try {
    if (RM && RM.g && meS >= 0) {
      const others = Object.keys(RM.players || {}).filter(id => id !== uidv);
      if (RM.leaderId === uidv || !others.some(hereUid)) {
        const g = parseG();
        const ex = {};
        if (g && g.players[meS] && g.players[meS].id === uidv && release(g, meS, ex, Net.now())) await commit(g, ex);
      }
    }
  } catch { }
  stop();
  try { await Net.leave(code); } catch { }
  try { localStorage.removeItem(SAVE_KEY); } catch { }
  location.replace(MENU);
}

function elect() {
  const mem = RM.players || {}, cur = mem[RM.leaderId];
  if (cur && (cur.id === uidv || Net.here(cur))) return;
  const c = Object.values(mem)
    .filter(m => m && m.id && (m.id === uidv || Net.here(m)))
    .sort((a, b) => (a.at || 0) - (b.at || 0) || (a.id < b.id ? -1 : 1))[0];
  if (c && c.id === uidv && Net.now() - electT > 1500) {
    electT = Net.now();
    Net.update(Net.path(code), { leaderId: uidv }).catch(() => { });
  }
}

function pushPubGame() {
  if (!online || !RM || RM.leaderId !== uidv) return;
  const mem = RM.players || {}, n = Object.keys(mem).length, max = Number(RM.maxPlayers) || 6;
  const host = mem[Net.hostOf(RM)];
  Net.setPublic(code, RM.public === true && n < max
    ? { host: (host && host.name) || 'Joueur', mode: RM.mode === 'blackjack' ? 'blackjack' : 'holdem', moneyMode: RM.moneyMode, buyIn: Number(RM.buyIn) || 1000, felt: RM.felt, count: n, max }
    : null);
}

function loadG(gv) {
  const g = parseG();
  if (!g) return;
  const prev = G;
  G = g;
  lastGv = gv;
  if (!prev || prev.n !== g.n) {
    order = dealOrder();
    dealt = order.length;
    shown = g.board.length;
    phase = g.street === 'done' ? 'result' : 'live';
    lastSec = -1;
  } else if (prev.handNo !== g.handNo) {
    raiseOpen = false;
    begin();
  } else if (g.board.length > shown) {
    if (phase === 'live' || phase === 'result') {
      phase = 'board';
      wait = 0;
    }
  } else if (g.board.length < shown) shown = g.board.length;
  else if (phase === 'result' && g.street !== 'done') phase = 'live';
  else if (phase === 'live' && g.street === 'done') phase = 'result';
}

function layout() {
  let ms2 = -1;
  const mem = RM.players && RM.players[uidv];
  G.players.forEach((p, i) => { if (p.id === uidv && mem && mem.at === p.ep) ms2 = i; });
  if (!built || ms2 !== meS || builtN !== G.n) {
    meS = ms2;
    base = ms2 >= 0 ? ms2 : 0;
    builtN = G.n;
    built = true;
    setupTable();
  }
}

function onRoom(d) {
  if (!running || quitting) return;
  if (!d || !d.players || !d.players[uidv]) {
    exit();
    return;
  }
  RM = d;
  elect();
  if (!d.g) {
    if (!G) {
      $('tvSt1').textContent = 'Table en préparation…';
      $('tvSt2').textContent = '';
    }
    lead();
    return;
  }
  const gv = d.gv || 0;
  if (!G || gv !== lastGv) loadG(gv);
  if (!G) return;
  layout();
  render();
  lead();
}

let slow = 0;
function slowTick() {
  lead();
  slow++;
  if (G && RM && slow % 3 === 0) render();
}

async function bootRoom(c) {
  code = c;
  const tv = $('tableView');
  $('tvSt1').textContent = 'Connexion…';
  try {
    Net = await import('./net.js');
    if (!(await Net.init())) {
      exit();
      return;
    }
    uidv = Net.F.uid;
    const d = await Net.get(c);
    if (!d || (d.mode !== 'holdem' && d.mode !== 'blackjack') || !d.players || !d.players[uidv]) {
      exit();
      return;
    }
    if (d.mode === 'blackjack') {
      await bjoBoot(c, d);
      return;
    }
    online = true;
    tv.classList.add('online');
    $('ruPlayers').textContent = 'Tu joues contre d’autres joueurs. Chaque siège reçoit le même tas de départ.';
    $('ruNext').textContent = 'Le leader de la table lance chaque main, tant qu’au moins 2 joueurs présents ont des jetons.';
    $('ruShow').textContent = 'À l’abattage, seules les mains encore en jeu sont montrées. Un joueur couché reste face cachée.';
    $('quitMsg').textContent = 'Ton siège est libéré tout de suite. En banque, ton tas te revient. En plaisir, il disparaît.';
    if (Net.expired(d.players[uidv])) await Net.join(c, d.players[uidv].name);
    tv.dataset.felt = FELTS.includes(d.felt) ? d.felt : 'classic';
    running = true;
    bind();
    await Net.table(c);
    listen();
    unsub = Net.watch(c, onRoom);
    Net.claim();
    hbT = setInterval(() => { if (RM) Net.beat(code, RM, true); }, 9000);
    leadT = setInterval(slowTick, 400);
    pubT = setInterval(pushPubGame, 15000);
  } catch {
    exit();
  }
}

function boot() {
  let sv = null;
  try { sv = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { }
  if (!sv || typeof sv !== 'object') {
    location.replace(MENU);
    return;
  }
  if (typeof sv.room === 'string') {
    bootRoom(sv.room);
    return;
  }
  if (sv.fresh === true && sv.game === 'blackjack') {
    bjBoot(sv);
    return;
  }
  if (sv.fresh === true) {
    C = cleanCfg(sv.cfg);
    $('tableView').dataset.felt = C.felt;
    running = true;
    bind();
    mode = sv.tutorial === true ? 'tut' : 'free';
    fi = 0;
    page = 0;
    if (mode === 'tut') createTut();
    else createFree();
    setupTable();
    listen();
    if (mode === 'tut') begin();
    else newHand();
    return;
  }
  if (validSave(sv)) {
    try {
      restore(sv);
      return;
    } catch {
      stop();
    }
  }
  try { localStorage.removeItem(SAVE_KEY); } catch { }
  location.replace(MENU);
}

let BJ = null, bjS = [], bjD = null, bjAlive = false, bjPn = null, bjAct = null, bjNext = null, bjTut = null, bjTutMode = false, bjCfg = { bots: 2, buy: 1000 };
const bjSleep = t => new Promise(r => setTimeout(r, t));
const bjOk = () => { if (!bjAlive) throw new Error('stop'); };

const bjIo = {
  async step(t) {
    bjOk();
    bjRender();
    if (t > 0) await bjSleep(t);
    while (paused && bjAlive) await bjSleep(60);
    bjOk();
  },
  bet: o => bjPanel({ min: o.min, max: o.max, val: o.min, step: BJ.minBet, mid: true, hideMin: false, ok: 'Confirmer', okMin: o.min, cancel: '' }),
  insurance: o => bjPanel({ min: 0, max: o.max, val: 0, step: 1, mid: false, hideMin: true, ok: 'Assurance', okMin: 1, cancel: 'Refuser' }),
  action: L => new Promise(res => {
    bjAct = { L, res };
    bjRender();
  }),
};

function bjPanel(o) {
  return new Promise(res => {
    bjPn = { o, res, val: o.val };
    const sl = $('rSlider');
    sl.min = o.min;
    sl.max = o.max;
    bjRender();
  });
}

function bjSet(v) {
  if (!bjPn || bjPn.o.lock) return;
  bjPn.val = Math.max(bjPn.o.min, Math.min(bjPn.o.max, Math.round(v)));
  bjRender();
}

function bjDone(v) {
  const p = bjPn;
  if (!p) return;
  bjPn = null;
  bjRender();
  p.res(v);
}

function bjDo(a) {
  if (!bjAct) return;
  const r = bjAct.res;
  bjAct = null;
  bjRender();
  r(a);
}

const bjHl = h => {
  if (!h.cards.length) return '';
  if (h.res && h.res.k === 'bj') return 'Blackjack';
  const { t, soft } = B.total(h.cards);
  if (t > 21) return `Dépasse ${t}`;
  return soft ? `Souple ${t}` : String(t);
};

const bjHm = h => {
  const r = h.res;
  if (!r) return h.cards.length ? `Mise ${fmt(h.bet)}` : '';
  if (r.k === 'push') return 'Égalité';
  if (r.k === 'win' || r.k === 'bj') return `Gagné +${fmt(r.d)}`;
  return `Perdu −${fmt(-r.d)}`;
};

const bjCls = h => {
  const k = h.res && h.res.k;
  return k === 'win' || k === 'bj' ? 'w' : k === 'push' ? 'p' : k ? 'l' : '';
};

function bjHtml(h, act) {
  const won = h.res && (h.res.k === 'win' || h.res.k === 'bj');
  return `<div class="bj-h${act ? ' act' : ''}${won ? ' won' : ''}"><div class="bj-c">${h.cards.map(c => cardHtml(c, false, false)).join('')}</div><div class="bj-l">${bjHl(h)}</div><div class="bj-m ${bjCls(h)}">${bjHm(h)}</div></div>`;
}

function bjBuild() {
  const T = BJ, box = $('tvSeats');
  box.replaceChildren();
  bjS = [];
  const n = T.n, k = T.me, step = n <= 3 ? 55 : n <= 5 ? 42 : 32;
  const mk = (x, y, cls) => {
    const el = document.createElement('div');
    el.className = 'tv-seat bj-seat' + cls;
    el.style.left = x + '%';
    el.style.top = y + '%';
    el.innerHTML = '<div class="bj-hands"></div><div class="tv-tag"><div class="tv-nm"></div><div class="tv-st"></div><div class="tv-act"></div></div>';
    box.append(el);
    return { el, hands: el.querySelector('.bj-hands'), nm: el.querySelector('.tv-nm'), st: el.querySelector('.tv-st'), act: el.querySelector('.tv-act') };
  };
  for (let i = 0; i < n; i++) {
    const a = ((90 + (i - k) * step) * Math.PI) / 180;
    const me = i === k;
    bjS.push(mk(50 + RX * Math.cos(a), me ? 99 : 50 + RY * Math.sin(a), me ? ' me' : ''));
  }
  bjD = mk(50, 22, ' bj-dealer');
}

function bjSeat(r, s, i) {
  const T = BJ;
  const turn = !!T.turn && T.turn.s === i && (T.phase === 'play' || T.phase === 'insurance');
  r.el.classList.toggle('turn', turn);
  r.el.classList.toggle('abs', s.broke);
  r.nm.textContent = s.name;
  r.st.textContent = fmt(s.stack);
  const parts = [];
  if (s.broke) parts.push('Plus de jetons');
  else {
    if (s.insRes === 'win') parts.push(`Assurance +${fmt(2 * s.ins)}`);
    else if (s.insRes === 'lose') parts.push(`Assurance −${fmt(s.ins)}`);
    if (s.act && !(s.insRes && (s.act === 'Assure' || s.act === 'Refuse'))) parts.push(s.act);
  }
  r.act.textContent = parts.join(' · ');
  r.hands.innerHTML = s.hands.map((h, hi) => bjHtml(h, turn && T.phase === 'play' && T.turn.h === hi && s.hands.length > 1)).join('');
}

function bjPaintPn() {
  const p = bjPn, o = p.o;
  $('rSlider').value = p.val;
  $('rSlider').disabled = !!o.lock || o.max <= o.min;
  $('rVal').textContent = fmt(p.val);
  $('rMinus').disabled = !!o.lock || p.val <= o.min;
  $('rPlus').disabled = !!o.lock || p.val >= o.max;
  $('rMin').hidden = o.hideMin;
  $('rMin').textContent = 'Min';
  $('rPot').hidden = !o.mid;
  $('rPot').textContent = 'Moitié';
  $('rAll').textContent = 'Max';
  $('rAll').disabled = !!o.lock || o.max <= o.min;
  $('rCancel').hidden = !o.cancel;
  $('rCancel').textContent = o.cancel;
  $('rOk').textContent = o.ok;
  $('rOk').disabled = p.val < o.okMin;
}

function bjRender() {
  const T = BJ;
  if (!T) return;
  const me = T.seats[T.me], D = T.dealer;
  $('hudStack').textContent = fmt(me.stack);
  $('hudStackUnit').textContent = unit(me.stack);
  $('tvPot').textContent = T.cut ? 'Carte de coupe sortie' : '';
  T.seats.forEach((s, i) => bjSeat(bjS[i], s, i));
  bjD.nm.textContent = 'Croupier';
  bjD.st.textContent = '';
  bjD.act.textContent = '';
  const nat = D.cards.length === 2 && B.total(D.cards).t === 21;
  const dh = { cards: D.cards.map(c => c), bet: 0, res: nat && !D.hole ? { k: 'bj', d: 0 } : null };
  bjD.hands.innerHTML = D.cards.length
    ? `<div class="bj-h"><div class="bj-c">${D.cards.map((c, i) => (i === 1 && D.hole ? backHtml() : cardHtml(c, false, false))).join('')}</div><div class="bj-l">${D.hole ? '' : bjHl(dh)}</div></div>`
    : '';
  $('tvRaise').hidden = !bjPn;
  $('tableView').classList.toggle('raising', !!bjPn);
  if (bjPn) bjPaintPn();
  const L = bjAct && bjAct.L;
  for (const [id, on, dead] of [['bjHit', !!L, false], ['bjStand', !!L, false], ['bjDouble', !!L, L && !L.double], ['bjSplit', !!L, L && !L.split]]) {
    $(id).hidden = !on;
    $(id).disabled = !!dead;
  }
  const end = T.phase === 'end' && !!bjNext;
  setBtn('btnNext', end ? (T.over ? 'Menu' : 'Main suivante') : '');
  $('tvBarWrap').hidden = true;
  let a = '', b = '';
  if (T.phase === 'bet') {
    a = bjPn ? 'Ta mise' : 'Mises…';
    b = bjPn ? `De ${fmt(bjPn.o.min)} à ${fmt(bjPn.o.max)}` : '';
  } else if (T.phase === 'deal') a = 'Distribution…';
  else if (T.phase === 'insurance') {
    a = T.turn && T.turn.s === T.me ? 'Assurance ?' : 'Assurance…';
    b = T.turn && T.turn.s === T.me ? 'Le croupier montre un As.' : '';
  } else if (T.phase === 'peek') a = 'Le croupier regarde…';
  else if (T.phase === 'play') {
    a = T.turn && T.turn.s === T.me ? 'À toi' : `Tour de ${T.turn ? T.seats[T.turn.s].name : ''}…`;
  } else if (T.phase === 'dealer') a = 'Tour du croupier…';
  else if (T.phase === 'end') {
    a = T.over ? 'Partie terminée' : 'Main terminée';
    b = T.over ? (me.stack > 0 ? 'Il ne te reste pas la mise minimale.' : 'Plus de jetons.') : 'Appuie sur Main suivante.';
  }
  if (bjTutMode) {
    a = 'Didacticiel';
    b = '';
  }
  $('tvSt1').textContent = a;
  $('tvSt2').textContent = b;
}

function bjRules() {
  const T = BJ, lo = T.minBet, hi = 20 * lo;
  const sec = [
    ['Valeurs', [
      '2 à 10 : valeur nominale. Valet, Dame, Roi : 10. La couleur ne compte pas.',
      'As : 1 ou 11, choisi seul, au meilleur total sans dépasser 21.',
      'Blackjack : un As et une carte à 10, en deux cartes, sur la donne de départ. Un 21 en trois cartes ou plus, ou après une séparation, paie 1 pour 1.',
    ]],
    ['Donne', [
      '6 jeux de 52 cartes, battus. Quand la carte de coupe sort, la main finit, puis le sabot est rebattu.',
      `Chacun mise d’abord. Mise minimale : ${fmt(lo)}. Mise de départ maximale : 20 fois le minimum, ou ton tas s’il est plus petit. Doubler et séparer peuvent la dépasser.`,
      'Tant que tu n’as pas confirmé ta mise, rien n’est distribué. Chaque joueur reçoit deux cartes visibles. Le croupier en a une visible et une cachée.',
      'Les robots misent toujours le minimum. Un robot sans la mise minimale reste assis et ne joue pas. Si tu n’as plus la mise minimale, la partie s’arrête après la main.',
    ]],
    ['Regard', [
      'Si le croupier montre un As, chacun peut assurer, jusqu’à la moitié de sa mise, avant le regard. L’assurance gagnante rend 3 fois son montant. Perdue, elle reste à la maison.',
      'Si le croupier montre un 10, un Valet, une Dame ou un Roi, il regarde sa carte cachée tout de suite, sans assurance.',
      'Blackjack du croupier : la main s’arrête, personne ne tire. Ton blackjack contre le sien est une égalité. Les autres perdent leur mise.',
      'Sinon on joue. Ton blackjack est payé tout de suite 3 pour 2, arrondi au-dessus.',
    ]],
    ['Actions', [
      '<strong>Carte</strong> : autant de fois que tu veux, tant que tu ne dépasses pas. Dépasser perd la mise tout de suite.',
      '<strong>Rester</strong> : tu gardes ton total.',
      '<strong>Doubler</strong> : sur les deux premières cartes d’une main, même après une séparation. La mise de la main est doublée en entier, tu reçois une seule carte, puis la main est fermée.',
      '<strong>Séparer</strong> : deux cartes de même rang seulement. Roi et Dame, ou Roi et 10, ne se séparent pas. Il faut la même mise. Trois séparations au plus, donc quatre mains.',
      'Le croupier tire à 16 ou moins et s’arrête à 17 ou plus, y compris As-6. Si toutes les mains ont dépassé, il ne tire pas.',
    ]],
    ['Séparation des As', [
      'Une seule carte par As. Pas de seconde séparation, pas de double, pas de carte demandée.',
      'Un As et un 10 obtenus après séparation font 21, payé 1 pour 1, pas un blackjack.',
    ]],
    ['Gains', [
      'Blackjack : tu reprends ta mise plus 3 pour 2, arrondi au-dessus. Mise 5 : gain 8.',
      'Tu bats le croupier, ou il dépasse : tu reprends 2 fois la mise. Égalité : tu reprends la mise.',
      'Tu dépasses ou tu es en dessous : la mise reste à la maison. Chaque main séparée se solde seule.',
      'Pas d’abandon. Le compte ne bouge pas : ce sont des jetons de plaisir.',
    ]],
  ];
  const box = document.querySelector('.tv-rules');
  box.querySelectorAll('section').forEach(e => e.remove());
  box.querySelector('h2').textContent = 'Livret du blackjack';
  for (const [t, items] of sec) {
    const el = document.createElement('section');
    const h = document.createElement('h3');
    const ul = document.createElement('ul');
    h.textContent = t;
    for (const x of items) {
      const li = document.createElement('li');
      li.innerHTML = x;
      ul.append(li);
    }
    el.append(h, ul);
    box.append(el);
  }
}

function bjKey(e) {
  if (e.key !== 'Escape') return;
  if (quitOpen) closeQuit();
  else if (rulesOpen) closeRules();
  else if (bjTutMode) {
    if (paused) bjResume();
    else openPause();
  } else openQuit();
}

function bjLeave() {
  bjAlive = false;
  document.removeEventListener('keydown', bjKey);
  stop();
  try { localStorage.removeItem(SAVE_KEY); } catch { }
  location.replace('index.html#blackjack');
}

function bjTutDone() {
  try { localStorage.setItem('poker/blackjackTutorialDone', '1'); } catch { }
}

function bjResume() {
  resume();
  bjTutPaint();
}

function bjTarget(k) {
  if (k === 'mine') return bjS[0].hands;
  if (k === 'dealer') return bjD.hands;
  if (k === 'robot') return bjS[1].el;
  return $(k);
}

function bjTutPaint() {
  const box = $('tvTut'), t = bjTut;
  if (!t || paused) {
    box.hidden = true;
    return;
  }
  const st = t.st, pg = st.pages[t.page], last = t.page === st.pages.length - 1;
  box.hidden = false;
  $('tutText').textContent = pg.t;
  $('tutCount').textContent = st.pages.length > 1 ? `${t.page + 1}/${st.pages.length}` : '';
  $('tutNext').hidden = last && !!st.press;
  placeTut(bjTarget(pg.target || st.target));
}

function bjSay(k) {
  return new Promise(res => {
    bjTut = { st: TB.steps[k], page: 0, res };
    bjTutPaint();
  });
}

function bjTutNext() {
  const t = bjTut;
  if (!t || paused) return;
  if (t.page < t.st.pages.length - 1) {
    t.page++;
    bjTutPaint();
    return;
  }
  if (t.st.press) return;
  bjTut = null;
  $('tvTut').hidden = true;
  t.res();
}

function bjTutSkip() {
  if (paused || quitOpen) return;
  bjTutDone();
  bjLeave();
}

function bjGate(id) {
  if (!bjTutMode) return 2;
  const t = bjTut;
  if (!t || t.st.press !== id || t.page < t.st.pages.length - 1) return 0;
  bjTut = null;
  $('tvTut').hidden = true;
  t.res();
  return t.st.real === false ? 1 : 2;
}

function bjBind() {
  $('tvBack').onclick = openQuit;
  $('tvRules').onclick = openRules;
  $('tvRulesClose').onclick = closeRules;
  $('tvRulesOv').onclick = e => { if (e.target === e.currentTarget) closeRules(); };
  $('quitNo').onclick = closeQuit;
  $('quitYes').onclick = bjLeave;
  $('tvPause').onclick = openPause;
  $('pauseResume').onclick = bjResume;
  $('pauseMenu').onclick = openQuit;
  $('tutNext').onclick = bjTutNext;
  $('tutSkip').onclick = bjTutSkip;
  $('bjHit').onclick = () => bjGate('bjHit') === 2 && bjDo('hit');
  $('bjStand').onclick = () => bjGate('bjStand') === 2 && bjDo('stand');
  $('bjDouble').onclick = () => bjAct && bjAct.L.double && bjGate('bjDouble') === 2 && bjDo('double');
  $('bjSplit').onclick = () => bjAct && bjAct.L.split && bjGate('bjSplit') === 2 && bjDo('split');
  $('btnNext').onclick = () => {
    if (!bjNext || bjGate('btnNext') !== 2) return;
    const r = bjNext;
    bjNext = null;
    if (BJ.over) bjLeave();
    else r();
  };
  $('rSlider').oninput = e => bjSet(Number(e.target.value));
  $('rMinus').onclick = () => bjPn && bjSet(bjPn.val - bjPn.o.step);
  $('rPlus').onclick = () => bjPn && bjSet(bjPn.val + bjPn.o.step);
  $('rMin').onclick = () => bjPn && bjSet(bjPn.o.min);
  $('rPot').onclick = () => bjPn && bjSet(Math.floor(bjPn.o.max / 2));
  $('rAll').onclick = () => bjPn && bjSet(bjPn.o.max);
  $('rCancel').onclick = () => bjPn && bjGate('rCancel') === 2 && bjDone(0);
  $('rOk').onclick = () => {
    if (!bjPn || bjPn.val < bjPn.o.okMin || bjGate('rOk') !== 2) return;
    bjDone(bjPn.val);
  };
}

async function bjRun() {
  try {
    for (; ;) {
      await B.playRound(BJ, bjIo);
      bjOk();
      await new Promise(r => { bjNext = r; bjRender(); });
    }
  } catch { }
}

const bjWait = () => bjIo.step(120);

async function bjTutRun() {
  try {
    const T = BJ, me = T.seats[0], bt = T.seats[1], D = T.dealer, bet = TB.bet;
    const lock = o => Object.assign({ lock: true, hideMin: false, cancel: '', step: bet }, o);
    const start = async () => {
      for (const s of T.seats) { s.hands = []; s.ins = 0; s.insRes = ''; s.act = ''; }
      D.cards = [];
      D.hole = false;
      T.turn = null;
      T.phase = 'bet';
      bt.stack -= bet;
      bt.hands = [B.newHand(bet)];
      await bjIo.step(0);
    };
    const mise = async k => {
      const p = bjPanel(lock({ min: bet, max: bet, val: bet, mid: true, ok: 'Confirmer', okMin: bet }));
      await bjSay(k);
      await p;
      me.stack -= bet;
      me.hands = [B.newHand(bet)];
      await bjWait();
    };
    const give = async (target, c) => {
      target.cards.push(c);
      await bjWait();
    };
    const deal = async X => {
      T.phase = 'deal';
      D.hole = true;
      await give(me.hands[0], X.me[0]);
      await give(bt.hands[0], X.bot[0]);
      await give(D, X.up);
      await give(me.hands[0], X.me[1]);
      await give(bt.hands[0], X.bot[1]);
      await give(D, X.hole);
      T.phase = 'play';
      T.turn = { s: 0, h: 0 };
    };
    const ask = async (L, k) => {
      const a = bjIo.action(L);
      await bjSay(k);
      await a;
    };
    const robot = async k => {
      T.turn = { s: 1, h: 0 };
      await bjWait();
      if (k) await bjSay(k);
      bt.act = 'Rester';
      bt.hands[0].done = true;
      await bjWait();
      T.turn = null;
    };
    const next = async k => {
      T.phase = 'end';
      const w = new Promise(r => { bjNext = r; bjRender(); });
      await bjSay(k);
      await w;
    };
    const dealerTurn = async () => {
      T.phase = 'dealer';
      T.turn = null;
      for (const s of T.seats) s.act = '';
      await bjWait();
    };
    const win = (s, h) => {
      s.stack += 2 * h.bet;
      B.setRes(h, 'win', h.bet);
    };

    const X1 = TB.h1;
    await start();
    await mise('c1');
    await deal(X1);
    await bjSay('mine');
    await bjSay('up');
    let h = me.hands[0];
    await ask({ hit: true, stand: true, double: true, split: false }, 'hit');
    await give(h, X1.hit);
    await bjSay('total');
    await ask({ hit: true, stand: true, double: false, split: false }, 'stand');
    h.done = true;
    await robot('robot');
    await dealerTurn();
    await bjSay('hole1');
    D.hole = false;
    await bjWait();
    await give(D, X1.draw);
    win(me, h);
    win(bt, bt.hands[0]);
    await bjSay('win1');
    await next('next1');

    const X2 = TB.h2;
    await start();
    await mise('c2');
    await deal(X2);
    h = me.hands[0];
    await ask({ hit: true, stand: true, double: true, split: false }, 'dbl');
    me.stack -= h.bet;
    h.bet *= 2;
    await give(h, X2.dbl);
    h.done = true;
    await robot();
    await dealerTurn();
    await bjSay('d2');
    D.hole = false;
    await bjWait();
    await give(D, X2.draw);
    win(me, h);
    win(bt, bt.hands[0]);
    await bjSay('win2');
    await next('next2');

    const X3 = TB.h3;
    await start();
    await mise('c3');
    await deal(X3);
    h = me.hands[0];
    await ask({ hit: true, stand: true, double: true, split: true }, 'split');
    me.stack -= h.bet;
    const h2 = B.newHand(bet);
    h2.cards = [h.cards.pop()];
    h.split = h2.split = true;
    me.hands.push(h2);
    await give(h, X3.s1);
    await ask({ hit: true, stand: true, double: true, split: false }, 's1');
    h.done = true;
    T.turn = { s: 0, h: 1 };
    await give(h2, X3.s2);
    await ask({ hit: true, stand: true, double: true, split: false }, 's2');
    h2.done = true;
    await robot();
    await dealerTurn();
    await bjSay('d3');
    D.hole = false;
    await bjWait();
    await give(D, X3.draw);
    win(me, h);
    win(me, h2);
    win(bt, bt.hands[0]);
    await bjSay('win3');
    await next('next3');

    const X4 = TB.h4;
    await start();
    await mise('c4');
    await deal(X4);
    h = me.hands[0];
    h.nat = true;
    T.phase = 'insurance';
    const p = bjPanel(lock({ min: 0, max: bet / 2, val: bet / 2, mid: false, hideMin: true, ok: 'Assurance', okMin: 1, cancel: 'Refuser' }));
    await bjSay('ins');
    await bjSay('refuse');
    await p;
    me.act = 'Refuse';
    bt.act = 'Refuse';
    await bjWait();
    T.turn = null;
    T.phase = 'peek';
    await bjWait();
    me.act = '';
    bt.act = '';
    const gain = Math.ceil((h.bet * 3) / 2);
    me.stack += h.bet + gain;
    B.setRes(h, 'bj', gain);
    await bjSay('bj');
    T.phase = 'play';
    bt.hands[0].done = true;
    bt.act = 'Rester';
    await bjWait();
    await dealerTurn();
    D.hole = false;
    await bjWait();
    bt.stack += bt.hands[0].bet;
    B.setRes(bt.hands[0], 'push', 0);
    await bjWait();
    await bjSay('tie');
    await next('end');
    bjTutDone();
    bjTutMode = false;
    document.removeEventListener('visibilitychange', onVis);
    $('tableView').classList.remove('bjt');
    $('quitMsg').textContent = 'La main s’arrête. Les jetons de plaisir disparaissent. Rien n’est crédité.';
    BJ = B.createTable({ bots: bjCfg.bots, stack: bjCfg.buy });
    $('tableView').classList.toggle('tight', BJ.n >= 6);
    bjRules();
    bjBuild();
    fit();
    bjRun();
  } catch { }
}

function bjBoot(sv) {
  const x = sv.cfg && typeof sv.cfg === 'object' ? sv.cfg : {};
  const bots = Math.min(6, Math.max(0, Math.floor(num(x.bots, 2))));
  const buy = Math.min(100000, Math.max(100, Math.floor(num(x.buyIn, 1000))));
  const felt = FELTS.includes(x.felt) ? x.felt : 'classic';
  bjCfg = { bots, buy };
  bjTutMode = sv.tutorial === true;
  BJ = bjTutMode ? B.tutorialTable() : B.createTable({ bots, stack: buy });
  const tv = $('tableView');
  tv.dataset.felt = felt;
  tv.classList.add('bj');
  tv.classList.toggle('bjt', bjTutMode);
  tv.classList.toggle('tight', BJ.n >= 6);
  if (bjTutMode) $('quitMsg').textContent = 'Le didacticiel s’arrête. Il ne sera pas marqué comme terminé.';
  else bjRules();
  bjAlive = true;
  running = true;
  bjBuild();
  bjBind();
  fit();
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(fit);
    ro.observe($('tvStage'));
  }
  addEventListener('resize', fit);
  document.addEventListener('keydown', bjKey);
  if (bjTutMode) {
    document.addEventListener('visibilitychange', onVis);
    bjTutRun();
  } else bjRun();
}

let BG = null, bSeats = [], bDlr = null, bMe = -1, bBuilt = false, bBuiltN = 0, bGv = -1, bLeft = 0, bLastSec = -1, bSent = '', bPn = null, bSlow = 0;
const bA = { order: [], dealt: 0, wait: 0, dv: 0, dwait: 0 };
const DLR_MS = 600;

const bjoDealing = () => !!BG && bA.dealt < bA.order.length;
const bjoRevealing = () => !!BG && !bjoDealing() && !BG.dealer.hole && bA.dv < BG.dealer.cards.length;
const bjoBusy = () => bjoDealing() || bjoRevealing();
const bjoLeft = () => (BG && BG.te ? Math.max(0, BG.te - Net.now()) : 0);
const bjoKeyOf = () => `${BG.rd}|${BG.ph}|${BG.tk}`;

function bjoOrder(g) {
  const idx = [];
  g.seats.forEach((p, i) => { if (p.hands.length) idx.push(i); });
  const out = [];
  for (let r = 0; r < 2; r++) {
    for (const i of idx) out.push(['s', i]);
    out.push(['d']);
  }
  return out;
}

function bjoVis(i, h, hi) {
  if (hi > 0 || !bjoDealing()) return h.cards.length;
  let k = 0;
  for (let j = 0; j < bA.dealt; j++) if (bA.order[j][0] === 's' && bA.order[j][1] === i) k++;
  return Math.min(k, h.cards.length);
}

function bjoDvis() {
  const n = BG.dealer.cards.length;
  if (bjoDealing()) {
    let k = 0;
    for (let j = 0; j < bA.dealt; j++) if (bA.order[j][0] === 'd') k++;
    return Math.min(k, n);
  }
  return Math.min(bA.dv, n);
}

function bjoLabel(cards) {
  if (!cards.length) return '';
  const { t, soft } = B.total(cards);
  if (t > 21) return `Dépasse ${t}`;
  return soft ? `Souple ${t}` : String(t);
}

function bjoMsg(r) {
  if (r.k === 'push') return 'Égalité';
  if (r.k === 'win' || r.k === 'bj') return `Gagné +${fmt(r.d)}`;
  return `Perdu −${fmt(-r.d)}`;
}

function bjoHandHtml(h, i, hi, act) {
  const vis = bjoVis(i, h, hi), cards = h.cards.slice(0, vis);
  const full = vis === h.cards.length && !bjoDealing();
  const hold = bjoRevealing();
  const r = full && h.res && !(hold && h.res.k !== 'bj' && h.res.k !== 'bust') ? h.res : null;
  const won = !!r && (r.k === 'win' || r.k === 'bj');
  const lab = r && r.k === 'bj' ? 'Blackjack' : bjoLabel(cards);
  const msg = r ? bjoMsg(r) : full && h.cards.length ? `Mise ${fmt(h.bet)}` : '';
  const cls = r ? (won ? 'w' : r.k === 'push' ? 'p' : 'l') : '';
  return `<div class="bj-h${act ? ' act' : ''}${won ? ' won' : ''}"><div class="bj-c">${cards.map(c => cardHtml(c, false, false)).join('')}</div><div class="bj-l">${lab}</div><div class="bj-m ${cls}">${msg}</div></div>`;
}

function bjoBuild() {
  const g = BG, box = $('tvSeats'), n = g.n, step = n <= 3 ? 55 : n <= 5 ? 42 : 32;
  box.replaceChildren();
  bSeats = [];
  const mk = (x, y, cls) => {
    const el = document.createElement('div');
    el.className = 'tv-seat bj-seat' + cls;
    el.style.left = x + '%';
    el.style.top = y + '%';
    el.innerHTML = '<div class="bj-hands"></div><div class="tv-tag"><div class="tv-tm"></div><div class="tv-nm"></div><div class="tv-st"></div><div class="tv-act"></div></div>';
    box.append(el);
    return { el, hands: el.querySelector('.bj-hands'), tm: el.querySelector('.tv-tm'), nm: el.querySelector('.tv-nm'), st: el.querySelector('.tv-st'), act: el.querySelector('.tv-act') };
  };
  for (let i = 0; i < n; i++) {
    let o;
    if (bMe >= 0) {
      const j = (i - bMe + n) % n;
      o = j <= n / 2 ? j : j - n;
    } else o = (n - 1) / 2 - i;
    const a = ((90 + o * step) * Math.PI) / 180, me = i === bMe;
    const y = me ? 99 : bMe >= 0 ? 50 + RY * Math.sin(a) : Math.min(78, 50 + RY * Math.sin(a));
    bSeats.push(mk(50 + RX * Math.cos(a), y, me ? ' me' : ''));
  }
  bDlr = mk(50, 22, ' bj-dealer');
}

function bjoLayout() {
  const mem = RM.players && RM.players[uidv];
  let m = -1;
  BG.seats.forEach((p, i) => { if (p.id === uidv && mem && mem.at === p.ep) m = i; });
  if (!bBuilt || m !== bMe || bBuiltN !== BG.n) {
    bMe = m;
    bBuiltN = BG.n;
    bBuilt = true;
    $('tableView').classList.toggle('tight', BG.n >= 5);
    bjoBuild();
    fit();
  }
}

function bjoSeatPaint(r, p, i) {
  const g = BG, mem = (RM.players || {})[p.id];
  const absent = !!p.id && !p.out && p.id !== uidv && !Net.here(mem);
  const busy = bjoBusy();
  const turn = !busy && g.ph === 'play' && !!g.turn && g.turn.s === i;
  const ask = !busy && g.ph === 'ins' && p.ask;
  const waiting = !!p.id && !p.out && !absent && !p.hands.length && (g.ph === 'ins' || g.ph === 'play' || g.ph === 'end');
  r.el.classList.toggle('turn', turn || ask);
  r.el.classList.toggle('abs', absent);
  r.el.classList.toggle('wt', waiting);
  r.el.classList.toggle('dead', !p.id);
  r.nm.textContent = p.id ? p.name : 'Libre';
  r.st.textContent = p.id ? fmt(p.stack) : '';
  const parts = [];
  if (!p.id) parts.push('');
  else if (p.out) parts.push('Éliminé');
  else if (absent) parts.push('Absent');
  else if (g.ph === 'bet') parts.push(p.cb > 0 ? `Mise ${fmt(p.cb)}` : g.bw ? 'Mise…' : 'Passe');
  else if (waiting) parts.push('En attente');
  else {
    if (p.insRes === 'win') parts.push(`Assurance +${fmt(2 * p.ins)}`);
    else if (p.insRes === 'lose') parts.push(`Assurance −${fmt(p.ins)}`);
    if (ask) parts.push('Assurance ?');
    else if (p.act && !(p.insRes && (p.act === 'Assure' || p.act === 'Refuse'))) parts.push(p.act);
  }
  r.act.textContent = parts.join(' · ');
  r.tm.textContent = turn || ask ? String(Math.min(30, Math.max(0, Math.ceil(bLeft / 1000)))) : '';
  r.hands.innerHTML = p.hands.map((h, hi) => bjoHandHtml(h, i, hi, turn && g.turn.h === hi && p.hands.length > 1)).join('');
}

function bjoDealerPaint() {
  const D = BG.dealer, n = bjoDvis(), cards = D.cards.slice(0, n);
  bDlr.nm.textContent = 'Croupier';
  bDlr.st.textContent = '';
  bDlr.act.textContent = '';
  const html = cards.map((c, i) => (i === 1 && D.hole ? backHtml() : cardHtml(c, false, false))).join('');
  let lab = '';
  if (!D.hole && cards.length) lab = cards.length === 2 && n === D.cards.length && B.total(cards).t === 21 ? 'Blackjack' : bjoLabel(cards);
  bDlr.hands.innerHTML = cards.length ? `<div class="bj-h"><div class="bj-c">${html}</div><div class="bj-l">${lab}</div></div>` : '';
}

function bjoSitState() {
  const mem = RM.players && RM.players[uidv];
  const mp = bMe >= 0 ? BG.seats[bMe] : null;
  if (!mem || (mp && !mp.out)) return null;
  const buy = Number(RM.buyIn) || 1000, bank = RM.moneyMode === 'bank';
  if (RM.req && RM.req[uidv]) return { t: 'S’asseoir', off: true };
  if (!BG.seats.some(p => !p.id || p.out)) return { t: 'Table pleine', off: true };
  if (bank) {
    const miss = buy - Net.balance();
    if (miss > 0) return { t: `Il manque ${fmt(miss)} ${unit(miss)}`, off: true };
  }
  return { t: 'S’asseoir', off: false };
}

function bjoRender() {
  const g = BG;
  if (!g || !RM || !bBuilt) return;
  const me = bMe >= 0 ? g.seats[bMe] : null, lead = RM.leaderId === uidv;
  const dealing = bjoDealing(), revealing = bjoRevealing(), busy = dealing || revealing;
  bLeft = bjoLeft();
  const sec = Math.min(30, Math.max(0, Math.ceil(bLeft / 1000)));
  const key = bjoKeyOf(), sentNow = bSent === key;
  $('hudStack').textContent = fmt(me ? me.stack : 0);
  $('hudStackUnit').textContent = unit(me ? me.stack : 0);
  $('tvPot').textContent = `Mises ${fmt(g.min)} à ${fmt(20 * g.min)}`;
  g.seats.forEach((p, i) => bjoSeatPaint(bSeats[i], p, i));
  bjoDealerPaint();

  const canBet = !!me && !me.out && me.stack > 0 && g.ph === 'bet' && g.bw && me.cb === 0 && !sentNow;
  if (canBet) {
    const L = B.betLimits(g, me);
    if (!bPn || bPn.lo !== L.lo || bPn.hi !== L.hi) bPn = { lo: L.lo, hi: L.hi, val: bPn ? Math.max(L.lo, Math.min(L.hi, bPn.val)) : L.lo };
  } else bPn = null;
  $('tvRaise').hidden = !bPn;
  $('tableView').classList.toggle('raising', !!bPn);
  if (bPn) {
    const sl = $('rSlider'), flat = bPn.hi <= bPn.lo;
    sl.min = bPn.lo;
    sl.max = bPn.hi;
    sl.value = bPn.val;
    sl.disabled = flat;
    $('rVal').textContent = fmt(bPn.val);
    $('rMinus').disabled = bPn.val <= bPn.lo;
    $('rPlus').disabled = bPn.val >= bPn.hi;
    $('rMin').hidden = false;
    $('rMin').textContent = 'Min';
    $('rMin').disabled = flat;
    $('rPot').hidden = false;
    $('rPot').textContent = 'Moitié';
    $('rPot').disabled = flat;
    $('rAll').textContent = 'Max';
    $('rAll').disabled = flat;
    $('rCancel').hidden = true;
    $('rOk').textContent = 'Confirmer';
    $('rOk').disabled = false;
  }

  const canIns = !!me && !busy && g.ph === 'ins' && me.ask && !sentNow;
  const hand = me && g.turn && g.turn.s === bMe ? me.hands[g.turn.h] : null;
  const canTurn = !!hand && !busy && g.ph === 'play' && !sentNow;
  const L = canTurn ? B.legal(me, hand) : null;
  $('bjHit').hidden = !L;
  $('bjStand').hidden = !L;
  $('bjDouble').hidden = !(L && L.double);
  $('bjSplit').hidden = !(L && L.split);
  $('bjHit').disabled = false;
  $('bjStand').disabled = false;
  setBtn('bjIns', canIns ? `Assurance ${fmt(Math.floor(me.hands[0].bet / 2))}` : '');
  setBtn('bjRefuse', canIns ? 'Refuser' : '');
  setBtn('bjOpen', lead && !busy && (g.ph === 'idle' || g.ph === 'end') ? 'Ouvrir les mises' : '');
  setBtn('bjDeal', lead && !busy && g.ph === 'bet' && B.betCount(g) > 0 ? 'Distribuer' : '');
  const st = bjoSitState();
  setBtn('btnSit', st ? st.t : '');
  $('btnSit').disabled = !!st && st.off;

  const timed = !busy && ((g.ph === 'bet' && g.bw) || g.ph === 'ins' || (g.ph === 'play' && !!g.turn));
  $('tvBarWrap').hidden = !timed;
  let a = '', b = '';
  if (dealing) a = 'Distribution…';
  else if (revealing) a = 'Tour du croupier…';
  else if (g.ph === 'bet' && g.bw) {
    a = `${canBet ? 'Ta mise' : 'Mises'} · ${sec} s`;
    if (canBet) b = `De ${fmt(bPn.lo)} à ${fmt(bPn.hi)}`;
    else if (me && me.cb > 0) b = `Mise confirmée : ${fmt(me.cb)}`;
  } else if (g.ph === 'bet') {
    a = lead ? 'Mises closes' : 'En attente';
    b = lead ? 'Appuie sur Distribuer.' : '';
  } else if (g.ph === 'ins') {
    a = `${canIns ? 'Assurance ?' : 'Assurance'} · ${sec} s`;
    b = canIns ? 'Le croupier montre un As.' : '';
  } else if (g.ph === 'play' && g.turn) {
    a = g.turn.s === bMe ? `À toi · ${sec} s` : `Tour de ${g.seats[g.turn.s].name} · ${sec} s`;
  } else if (g.ph === 'end') {
    a = lead ? 'Main terminée' : 'En attente';
    b = lead ? 'Appuie sur Ouvrir les mises.' : '';
  } else {
    a = lead ? 'Table ouverte' : 'En attente';
    b = g.msg || (lead ? 'Appuie sur Ouvrir les mises.' : '');
  }
  if (!b) {
    if (!me) b = 'Tu regardes la table.';
    else if (me.out) b = 'Éliminé. Reprends une place pour rejouer.';
    else if (!me.hands.length && (g.ph === 'ins' || g.ph === 'play')) b = 'Tu joues à la prochaine main.';
  }
  $('tvSt1').textContent = a;
  $('tvSt2').textContent = b;
}

function bjoLoad(gv) {
  const g = parseG();
  if (!g || !Array.isArray(g.seats)) return;
  const prev = BG;
  BG = g;
  bGv = gv;
  bSent = '';
  if (!prev) {
    bA.order = bjoOrder(g);
    bA.dealt = bA.order.length;
    bA.dv = g.dealer.cards.length;
  } else if (prev.hn !== g.hn) {
    bA.order = bjoOrder(g);
    bA.dealt = 0;
    bA.wait = DEAL_MS;
    bA.dv = 0;
  } else if (prev.dealer.hole && !g.dealer.hole) {
    bA.dv = Math.min(2, g.dealer.cards.length);
    bA.dwait = DLR_MS;
  }
  bLastSec = -1;
}

function bjoTick() {
  const t = performance.now(), dt = Math.min(250, t - last);
  last = t;
  if (!running || !BG || !RM || !bBuilt) return;
  let ch = false;
  if (bjoDealing()) {
    bA.wait -= dt;
    while (bA.wait <= 0 && bA.dealt < bA.order.length) {
      bA.dealt++;
      bA.wait += DEAL_MS;
      ch = true;
    }
    if (bA.dealt >= bA.order.length) {
      bA.dv = Math.min(2, BG.dealer.cards.length);
      bA.dwait = DLR_MS;
    }
  } else if (!BG.dealer.hole && bA.dv < BG.dealer.cards.length) {
    bA.dwait -= dt;
    if (bA.dwait <= 0) {
      bA.dv++;
      bA.dwait += DLR_MS;
      ch = true;
    }
  }
  const left = bjoLeft(), sec = Math.min(30, Math.ceil(left / 1000));
  if (sec !== bLastSec) {
    bLastSec = sec;
    ch = true;
  }
  $('tvBar').style.width = Math.max(0, Math.min(100, (left / TURN_MS) * 100)) + '%';
  if (ch) bjoRender();
}

function bjoApply(g, s, a, t) {
  if (!a || a.r !== g.rd) return false;
  const k = String(a.t);
  if (g.ph === 'bet') return k === 'bet' && B.placeBet(g, s, a.a);
  if (g.ph === 'ins') return (k === 'ins' || k === 'no') && B.answerIns(g, s, k === 'ins', t);
  if (g.ph === 'play') return a.s === g.tk && B.playAct(g, s, k, t);
  return false;
}

function bjRelease(g, s, ex, t) {
  const p = g.seats[s];
  if (!p || !p.id) return false;
  if (g.ph === 'bet' && p.cb > 0) {
    p.stack += p.cb;
    p.cb = 0;
  }
  credit(p, ex);
  Object.assign(p, B.blankBjSeat());
  B.recheck(g, t);
  return true;
}

function bjoLead() {
  if (!bjo || !running || !RM || RM.leaderId !== uidv || leading || committing || quitting) return;
  leading = true;
  try {
    const t = Net.now(), mem = RM.players || {}, ex = {};
    let ch = false, g = RM.g ? parseG() : null;
    if (!g) {
      g = B.createRoomTable({ n: Math.max(2, Math.min(7, Number(RM.maxPlayers) || 5)), minBet: B.minBetOf(Number(RM.buyIn) || 1000) });
      ch = true;
    }
    if (!Array.isArray(g.seats)) return;
    if (RM.status !== 'play') {
      ex.status = 'play';
      ch = true;
    }
    const away = id => id !== uidv && !Net.here(mem[id]);
    for (let s = 0; s < g.n; s++) {
      const p = g.seats[s];
      if (!p.id) continue;
      const m = mem[p.id];
      if (!m || m.at !== p.ep) {
        if (bjRelease(g, s, ex, t)) ch = true;
        continue;
      }
      if (p.id === uidv || Net.here(m)) continue;
      if (t - (Number(m.seen) || 0) > EXPIRE && bjRelease(g, s, ex, t)) ch = true;
    }
    for (const id in mem) {
      const m = mem[id];
      if (!m || id === uidv || Net.here(m) || t - (Number(m.seen) || 0) <= EXPIRE) continue;
      ex[`players/${id}`] = null;
      ch = true;
    }
    const acts = RM.act || {};
    for (const uid in acts) {
      ex[`act/${uid}`] = null;
      ch = true;
      const s = g.seats.findIndex(p => p.id === uid && owns(p));
      if (s >= 0) bjoApply(g, s, acts[uid], t);
    }
    const reqs = RM.req || {};
    for (const uid in reqs) {
      const q = reqs[uid];
      ex[`req/${uid}`] = null;
      ch = true;
      if (!q || q.t !== 'sit') continue;
      if (q.pid && seenPid.has(q.pid)) continue;
      if (q.pid) seenPid.add(q.pid);
      const m = mem[uid], buy = Number(RM.buyIn) || 1000, bank = RM.moneyMode === 'bank';
      const paid = bank ? Math.floor(Number(q.b)) || 0 : 0;
      const old = g.seats.findIndex(p => p.id === uid && p.out);
      if (old >= 0) Object.assign(g.seats[old], B.blankBjSeat());
      let free = old;
      if (free < 0) free = g.seats.findIndex(p => !p.id);
      if (free < 0) free = g.seats.findIndex(p => p.out);
      if (!m || m.at !== q.ep || free < 0 || g.seats.some(p => p.id === uid && owns(p)) || (bank && paid !== buy)) {
        if (bank && paid > 0 && q.pid) ex[`led/${uid}/${q.pid}`] = { a: paid, r: code };
        continue;
      }
      Object.assign(g.seats[free], B.blankBjSeat(), { id: uid, name: m.name || 'Joueur', stack: buy, ep: m.at, sn: ++g.sn });
    }
    for (let k = 0; k < 40; k++) {
      let did = false;
      if (g.ph === 'ins') {
        g.seats.forEach((p, s) => {
          if (p.id && p.ask && away(p.id) && B.answerIns(g, s, false, t)) did = true;
        });
      }
      if (g.ph === 'play' && g.turn) {
        const s = g.turn.s, p = g.seats[s];
        if (p.id && away(p.id) && B.playAct(g, s, 'stand', t)) did = true;
      }
      if (!did) break;
      ch = true;
    }
    if (B.expire(g, t)) ch = true;
    if (ch) commit(g, ex);
  } finally {
    leading = false;
  }
}

function bjoLeaderAct(s, a) {
  if (leading || committing || !RM) return;
  leading = true;
  try {
    const g = parseG();
    if (g && Array.isArray(g.seats) && bjoApply(g, s, a, Net.now())) commit(g, {});
  } finally {
    leading = false;
  }
}

function bjoSend(type, amount) {
  if (!RM || !BG || bMe < 0 || bjoBusy()) return;
  const a = { r: BG.rd, s: BG.tk, t: type, a: Math.floor(Number(amount)) || 0 };
  if (RM.leaderId === uidv) {
    bjoLeaderAct(bMe, a);
    return;
  }
  const key = bjoKeyOf();
  bSent = key;
  Net.update(Net.path(code), { [`act/${uidv}`]: a }).catch(() => { bSent = ''; });
  setTimeout(() => {
    if (bSent === key) {
      bSent = '';
      bjoRender();
    }
  }, 5000);
  bjoRender();
}

function bjoOpen() {
  if (!bjo || !RM || RM.leaderId !== uidv || leading || committing || bjoBusy()) return;
  leading = true;
  try {
    const g = parseG();
    if (!g || !Array.isArray(g.seats) || (g.ph !== 'idle' && g.ph !== 'end')) return;
    const ex = {};
    g.seats.forEach(p => {
      if (p.id && p.out) {
        credit(p, ex);
        Object.assign(p, B.blankBjSeat());
      }
    });
    if (B.openBets(g, Net.now())) commit(g, ex);
  } finally {
    leading = false;
  }
}

function bjoDeal() {
  if (!bjo || !RM || RM.leaderId !== uidv || leading || committing || bjoBusy()) return;
  leading = true;
  try {
    const g = parseG();
    if (g && Array.isArray(g.seats) && B.deal(g, Net.now())) commit(g, {});
  } finally {
    leading = false;
  }
}

function bjoSet(v) {
  if (!bPn) return;
  bPn.val = Math.max(bPn.lo, Math.min(bPn.hi, Math.round(v)));
  bjoRender();
}

function bjoSit() {
  if (!bjo || !RM || !BG || sitting) return;
  const st = bjoSitState();
  if (!st || st.off) return;
  const mem = RM.players[uidv], buy = Number(RM.buyIn) || 1000, bank = RM.moneyMode === 'bank';
  if (bank && !Net.debit(buy)) return;
  sitting = true;
  const pid = `${code}-${mem.at}-${Net.now()}`;
  Net.update(Net.path(code), { [`req/${uidv}`]: { t: 'sit', ep: mem.at, pid, b: bank ? buy : 0 } })
    .catch(() => { if (bank) Net.credit(buy, 'F' + pid); })
    .finally(() => { sitting = false; });
  bjoRender();
  bjoLead();
}

async function bjoQuit() {
  if (quitting) return;
  quitting = true;
  $('tvQuitOv').hidden = true;
  try {
    if (RM && RM.g && bMe >= 0) {
      const others = Object.keys(RM.players || {}).filter(id => id !== uidv);
      if (RM.leaderId === uidv || !others.some(hereUid)) {
        const g = parseG(), ex = {};
        if (g && Array.isArray(g.seats) && g.seats[bMe] && g.seats[bMe].id === uidv && bjRelease(g, bMe, ex, Net.now())) await commit(g, ex);
      }
    }
  } catch { }
  stop();
  try { await Net.leave(code); } catch { }
  try { localStorage.removeItem(SAVE_KEY); } catch { }
  location.replace(MENU + '#online');
}

function bjoRoom(d) {
  if (!running || quitting) return;
  if (!d || !d.players || !d.players[uidv]) {
    exit();
    return;
  }
  RM = d;
  elect();
  if (!d.g) {
    if (!BG) {
      $('tvSt1').textContent = 'Table en préparation…';
      $('tvSt2').textContent = '';
    }
    bjoLead();
    return;
  }
  const gv = d.gv || 0;
  if (!BG || gv !== bGv) bjoLoad(gv);
  if (!BG) return;
  bjoLayout();
  bjoRender();
  bjoLead();
}

function bjoSlow() {
  bjoLead();
  bSlow++;
  if (BG && RM && bSlow % 3 === 0) bjoRender();
}

function bjoKey(e) {
  if (e.key !== 'Escape') return;
  if (quitOpen) closeQuit();
  else if (rulesOpen) closeRules();
  else openQuit();
}

function bjoBind() {
  $('tvBack').onclick = openQuit;
  $('tvRules').onclick = openRules;
  $('tvRulesClose').onclick = closeRules;
  $('tvRulesOv').onclick = e => { if (e.target === e.currentTarget) closeRules(); };
  $('quitNo').onclick = closeQuit;
  $('quitYes').onclick = bjoQuit;
  $('btnSit').onclick = bjoSit;
  $('bjHit').onclick = () => bjoSend('hit');
  $('bjStand').onclick = () => bjoSend('stand');
  $('bjDouble').onclick = () => bjoSend('double');
  $('bjSplit').onclick = () => bjoSend('split');
  $('bjIns').onclick = () => bjoSend('ins');
  $('bjRefuse').onclick = () => bjoSend('no');
  $('bjOpen').onclick = bjoOpen;
  $('bjDeal').onclick = bjoDeal;
  $('rSlider').oninput = e => bjoSet(Number(e.target.value));
  $('rMinus').onclick = () => bPn && bjoSet(bPn.val - BG.min);
  $('rPlus').onclick = () => bPn && bjoSet(bPn.val + BG.min);
  $('rMin').onclick = () => bPn && bjoSet(bPn.lo);
  $('rPot').onclick = () => bPn && bjoSet(Math.floor((bPn.lo + bPn.hi) / 2));
  $('rAll').onclick = () => bPn && bjoSet(bPn.hi);
  $('rOk').onclick = () => { if (bPn) bjoSend('bet', bPn.val); };
}

function bjoListen() {
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(fit);
    ro.observe($('tvStage'));
  }
  addEventListener('resize', fit);
  document.addEventListener('keydown', bjoKey);
  document.addEventListener('visibilitychange', onVis);
  last = performance.now();
  loopId = setInterval(bjoTick, 30);
}

function bjoRules() {
  const lo = B.minBetOf(Number(RM.buyIn) || 1000);
  const sec = [
    ['Table', [
      'Salon de 2 à 7 joueurs. Le croupier est automatique et n’occupe pas de siège. Tu joues contre la maison, pas contre les autres.',
      '6 jeux de 52 cartes, sans carte brûlée. Le leader de la table tient le sabot et le rebat entre deux mains quand au moins 234 cartes sont sorties.',
      'Toutes les cartes des joueurs sont visibles. Seule la carte cachée du croupier reste cachée, jusqu’à son regard ou son tour.',
    ]],
    ['Mises', [
      'Entre les mains, rien ne part seul. Le leader clique Ouvrir les mises. Chacun confirme sa mise en 30 secondes.',
      `Mise minimale : ${fmt(lo)}. Mise de départ maximale : 20 fois le minimum, ou ton tas s’il est plus petit. Doubler et séparer peuvent la dépasser, jamais ton tas.`,
      'Sans confirmation, tu passes la main sans rien perdre. Le leader clique Distribuer dès qu’au moins une mise est confirmée.',
    ]],
    ['Valeurs', [
      '2 à 10 : valeur nominale. Valet, Dame, Roi : 10. As : 1 ou 11, au meilleur total sans dépasser 21. Souple : l’As vaut 11.',
      'Blackjack : un As et une carte à 10 sur la donne de départ. Un 21 en trois cartes ou plus, ou après une séparation, paie 1 pour 1.',
    ]],
    ['Regard', [
      'As visible : assurance, exactement la moitié de la mise, arrondie en dessous. Payée 2 pour 1 s’il a blackjack, perdue sinon. Mise de 1 : pas d’assurance. 30 secondes, sans réponse : refus.',
      'Carte visible de valeur 10 : il regarde, sans assurance. Blackjack du croupier : la main s’arrête. Ton blackjack contre le sien est une égalité, les autres perdent.',
    ]],
    ['Actions', [
      '<strong>Carte</strong>, <strong>Rester</strong>, <strong>Doubler</strong> : seconde mise égale, une seule carte, puis la main est finie.',
      '<strong>Séparer</strong> : même rang seulement, seconde mise égale, quatre mains au plus. Doubler après séparation : oui, sauf les As.',
      'Deux As : une carte chacun, pas de double, pas de nouvelle séparation, et 21 n’est pas un blackjack.',
      'Tu as 30 secondes par action. Sans réponse, ou si tu es absent : Rester.',
      'Le croupier s’arrête à tout 17, y compris 17 souple, et tire à 16 ou moins.',
    ]],
    ['Gains', [
      'Blackjack : 3 pour 2, le demi-jeton d’une mise impaire ne sort pas. Mains battues : 1 pour 1.',
      'Égalité : la mise revient. Tu dépasses : la mise est perdue. Si le croupier dépasse, il paie les mains encore en jeu.',
      'Pas d’abandon, pas de mise annexe, pas de rachat.',
    ]],
    ['Siège', [
      'Banque : le prix est débité quand tu prends un siège, et ton tas te revient une seule fois en partant. Plaisir : le prix devient le tas, le compte ne bouge pas.',
      'Un tas à 0 libère le siège. Reprendre une place paie à nouveau le prix. Absent, tu gardes ton siège et ton tas 2 minutes.',
    ]],
  ];
  const box = document.querySelector('.tv-rules');
  box.querySelectorAll('section').forEach(e => e.remove());
  box.querySelector('h2').textContent = 'Règles du blackjack';
  for (const [t, items] of sec) {
    const el = document.createElement('section');
    const h = document.createElement('h3');
    const ul = document.createElement('ul');
    h.textContent = t;
    for (const x of items) {
      const li = document.createElement('li');
      li.innerHTML = x;
      ul.append(li);
    }
    el.append(h, ul);
    box.append(el);
  }
}

async function bjoBoot(c, d) {
  bjo = true;
  const tv = $('tableView');
  tv.classList.add('bj', 'bjo', 'online');
  tv.dataset.felt = FELTS.includes(d.felt) ? d.felt : 'classic';
  $('quitMsg').textContent = 'Ton siège est libéré tout de suite. En banque, ton tas te revient. En plaisir, il disparaît.';
  if (Net.expired(d.players[uidv])) await Net.join(c, d.players[uidv].name);
  RM = d;
  bjoRules();
  running = true;
  bjoBind();
  await Net.table(c);
  bjoListen();
  unsub = Net.watch(c, bjoRoom);
  Net.claim();
  hbT = setInterval(() => { if (RM) Net.beat(code, RM, true); }, 9000);
  leadT = setInterval(bjoSlow, 400);
  pubT = setInterval(pushPubGame, 15000);
}

boot();
