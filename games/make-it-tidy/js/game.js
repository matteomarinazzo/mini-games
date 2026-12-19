import { KINDS, CATEGORIES, ROOMS, FURN, DECOR, svgFor, roomSvg, boxOf } from './core/objects.js';
import { loadKind, artOf, artKey, validPose, newCanvas } from './core/poses.js';
import { TIERS, TRAY, placesOf, Field, generate, applyPick, openExtra, canOpenExtra, newState, catOf, kindsOf, worldSize, pickEnv, isValid, halfSize } from './core/generator.js';

const SLUG = 'make-it-tidy', FB_GAME = 'make_it_tidy';
const ABANDON_CONFIRM_MS = 3000, MESSAGE_MAX = 50, MAX_TENTHS = 24 * 3600 * 10;
const SAVE_V = 2, TIER_IDS = Object.keys(TIERS), MODALS = ['rules', 'records'];
const MAX_DPR = 2.5, FLY_MS = 400, NEXT_MS = 620, STEP_MS = 110, GUIDE_MS = 2600, TOUCH_TOL = 13, MOUSE_TOL = 3;
const DUST_MS = 320, WAVE_AT = 400, WAVE_MS = 1300, TITLE_AT = 820, LETTER_MS = 55, PARTY_MS = 3700, PARTY_CALM_MS = 1800, SKIP_MS = 600;
const HERO_START = ['soccer', 'bear', 'gift'], HERO_WIN = ['star', 'trophy', 'tulips'], HERO_LOSE = ['carton', 'laundry', 'socks'];

const $ = (id) => document.getElementById(id);
const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const validTime = (t) => int(t, 1, MAX_TENTHS);
const fmt = (t) => `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`;
const worldKey = (tier) => `time_${tier}`;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let store = null;
try { store = window.localStorage; } catch { store = null; }

/* ---------- Save ---------- */
function parseLayout(l) {
    const env = l && Object.hasOwn(ROOMS, l.env) ? ROOMS[l.env] : null;
    if (!env || !int(l.pal, 0, env.pals.length - 1) || !env.walls.includes(l.wall) || !env.floors.includes(l.floor) || !num(l.ax, 0, 2000) || !num(l.ay, 0, 2000)) return null;
    const list = (v) => (Array.isArray(v) ? v : []), onWall = (x) => (x.s === 'R' || x.s === 'L') && num(x.at, 0, 4000);
    const furn = list(l.furn), decor = list(l.decor), mids = list(l.mids), r = l.rug || null;
    if (!furn.every((f) => Object.hasOwn(FURN, f.k) && onWall(f)) || !decor.every((d) => Object.hasOwn(DECOR, d.k) && onWall(d) && num(d.z, 0, 2000)) || !mids.every((m) => Object.hasOwn(FURN, m.k) && num(m.u, -4000, 4000) && num(m.v, -4000, 4000))) return null;
    if (r && !(num(r.u, -4000, 4000) && num(r.v, -4000, 4000) && num(r.r, 1, 2000) && int(r.c, 0, 2))) return null;
    return { env: l.env, pal: l.pal, wall: l.wall, floor: l.floor, ax: l.ax, ay: l.ay, furn, decor, mids, rug: r && { u: r.u, v: r.v, r: r.r, round: !!r.round, c: r.c } };
}
function parseGame(s) {
    try {
        if (!s || s.status !== 'play' || !TIER_IDS.includes(s.tier) || !int(s.level, 1, 1e6) || !int(s.seed, 0, 4294967295) || !int(s.W, 900, 2000) || !int(s.H, 900, 2000) || !num(s.ms, 0, 1e10)) return null;
        const layout = parseLayout(s.layout);
        if (!layout || !Array.isArray(s.objs) || !int(s.objs.length, 10, 200)) return null;
        const objs = s.objs.map(([k, x, y, r, sc, f, z, p = '']) => ({ k, p, x, y, r, s: sc, f, z })), n = objs.length;
        if (!objs.every((o) => Object.hasOwn(KINDS, o.k) && validPose(o.k, o.p) && num(o.x, -50, s.W + 50) && num(o.y, -50, s.H + 50) && num(o.r, -180, 180) && num(o.s, .3, 4) && int(o.f, 0, 1) && int(o.z, 0, n - 1)) || new Set(objs.map((o) => o.z)).size !== n) return null;
        const goals = s.goals, ids = (a, max) => Array.isArray(a) && a.every((i) => int(i, 0, max - 1)) && new Set(a).size === a.length;
        if (!Array.isArray(goals) || !goals.length || !goals.every((x) => Object.hasOwn(CATEGORIES, x.c) && int(x.n, 1, 200)) || !isValid(objs, goals)) return null;
        const gone = s.gone || [], tray = s.tray || [], queue = s.queue || [], extra = !!s.extra, more = !!s.more, slots = (Array.isArray(s.slots) ? s.slots : []).map((x) => (Array.isArray(x) ? { i: x[0], v: x[1] } : null));
        if (!ids(gone, n) || !ids(tray, n) || tray.length > placesOf({ more }) || !tray.every((i) => gone.includes(i)) || !ids(queue, goals.length) || slots.length !== (extra ? 3 : 2)) return null;
        const on = slots.filter(Boolean);
        if (!on.length || !ids(on.map((x) => x.i), goals.length) || !on.every((x) => !queue.includes(x.i) && int(x.v, 0, goals[x.i].n - 1))) return null;
        const got = {};
        goals.forEach((x, i) => { const live = on.find((y) => y.i === i); got[x.c] = (got[x.c] || 0) + (live ? live.v : queue.includes(i) ? 0 : x.n); });
        gone.forEach((i) => { if (!tray.includes(i)) got[catOf(objs[i])]--; });
        if (Object.values(got).some((v) => v !== 0)) return null;
        return { tier: s.tier, level: s.level, seed: s.seed, W: s.W, H: s.H, layout, objs, goals, gone, ms: s.ms, st: { slots, queue, tray, extra, more }, status: 'play', sent: false, modal: MODALS.includes(s.modal) ? s.modal : '' };
    } catch { return null; }
}
function load() {
    const d = { tier: 'easy', rooms: { easy: 0, medium: 0, hard: 0 }, last: '', best: {}, world: {}, game: null };
    try {
        const raw = JSON.parse(store.getItem(SLUG));
        if (raw && typeof raw === 'object' && raw.v === SAVE_V) {
            if (TIER_IDS.includes(raw.tier)) d.tier = raw.tier;
            if (Object.hasOwn(ROOMS, raw.last)) d.last = raw.last;
            for (const t of TIER_IDS) {
                if (raw.rooms && int(raw.rooms[t], 0, 1e6)) d.rooms[t] = raw.rooms[t];
                if (raw.best && validTime(raw.best[t])) d.best[t] = raw.best[t];
                const w = raw.world && raw.world[t];
                if (w && typeof w === 'object' && validTime(w.value)) d.world[t] = { value: w.value, message: typeof w.message === 'string' ? w.message.slice(0, MESSAGE_MAX) : '' };
            }
            d.game = parseGame(raw.game);
        }
    } catch { }
    return d;
}

let state = 'menu';
let g = null, recTab = 'easy';
let abandonTimer = 0, resumeAfterInfo = false, pendingWorld = null, fb = null, net = null, shownTime = '', genToken = 0, navigating = false;
const data = load();

const startOverlay = $('startOverlay'), pauseOverlay = $('pauseOverlay'), winOverlay = $('winOverlay'), genOverlay = $('genOverlay');
const rulesOverlay = $('rulesOverlay'), recordsOverlay = $('recordsOverlay'), recordPopup = $('recordMessagePopup');
const abandonBtn = $('abandonBtn'), recordMsgInput = $('recordMsgInput'), saveRecordBtn = $('saveRecordMsgBtn');
const canvas = $('objects'), ctx = canvas.getContext('2d'), roomEl = $('room'), fx = $('fx');
const goalsEl = $('goals'), goalEls = [...goalsEl.querySelectorAll('[data-g]')], extraBtn = goalEls[2], trayEl = $('tray'), slotsEl = $('slots'), guideEl = $('guide');

function currentModal() {
    return rulesOverlay.classList.contains('open') ? 'rules' : recordsOverlay.classList.contains('open') ? 'records' : '';
}
function save() {
    if (!store) return;
    try {
        const game = g && g.status === 'play' ? {
            status: 'play', tier: g.tier, level: g.level, seed: g.seed, W: g.W, H: g.H, layout: g.layout, goals: g.goals, gone: g.gone, ms: Math.floor(g.ms), modal: currentModal(),
            objs: g.objs.map((o) => [o.k, o.x, o.y, o.r, o.s, o.f, o.z, o.p]), slots: g.st.slots.map((x) => (x ? [x.i, x.v] : 0)), queue: g.st.queue, tray: g.st.tray, extra: g.st.extra, more: g.st.more,
        } : null;
        store.setItem(SLUG, JSON.stringify({ v: SAVE_V, tier: data.tier, rooms: data.rooms, last: data.last, best: data.best, world: data.world, game }));
    } catch { }
}

/* ---------- Sprites: each SVG is drawn once, lit, then reused ---------- */
const sprites = new Map(), icons = new Map();
const loadKinds = (ids) => Promise.all(ids.map(loadKind));
const envKinds = (env) => ROOMS[env].cats.flatMap(kindsOf);

/** unit = canvas pixels per drawing unit. The light always comes from the top left, so the turn is baked in. */
function buildSprite(o, turn, unit) {
    const b = artOf(o, unit), img = b.src, ca = Math.abs(Math.cos(turn)), sa = Math.abs(Math.sin(turn)), m = 10 * unit;
    const w = (b.w * ca + b.h * sa) * unit + m * 2, h = (b.w * sa + b.h * ca) * unit + m * 2;
    const base = newCanvas(w, h), bc = base.getContext('2d'), stamp = (x, ox = 0) => x.drawImage(base, ox, 0);
    bc.translate(w / 2, h / 2); bc.rotate(turn); bc.scale(o.f ? -unit : unit, unit); bc.drawImage(img, -b.w / 2, -b.h / 2, b.w, b.h); bc.resetTransform();

    const inv = newCanvas(w, h), ic = inv.getContext('2d');
    ic.fillRect(0, 0, inv.width, inv.height); ic.globalCompositeOperation = 'destination-out'; stamp(ic);
    const relief = newCanvas(w, h), rc = relief.getContext('2d');
    const cast = (color, blur, dx, dy) => { rc.shadowColor = color; rc.shadowBlur = blur * unit; rc.shadowOffsetX = dx * unit; rc.shadowOffsetY = dy * unit; rc.drawImage(inv, 0, 0); };
    cast('rgba(255,255,255,.75)', 9, 5, 6); cast('rgba(40,8,60,.9)', 13, -6, -9);
    rc.shadowColor = 'transparent'; rc.globalCompositeOperation = 'destination-in'; stamp(rc);
    bc.globalCompositeOperation = 'overlay'; bc.globalAlpha = o.p ? .34 : .62; bc.drawImage(relief, 0, 0);

    const sh = newCanvas(w / 2, h / 2), sc = sh.getContext('2d');
    sc.scale(.5, .5); sc.shadowColor = 'rgba(52,18,62,.62)'; sc.shadowBlur = 5 * unit; sc.shadowOffsetX = w; stamp(sc, -w * 2);
    sc.clearRect(-w * 4, 0, w * 3, h);
    return { lit: base, shadow: sh, w, h };
}
const TURN = Math.PI / 4;
function spriteOf(o) {
    const q = KINDS[o.k].rot >= 90 ? Math.round(o.r / 45) : 0, key = `${artKey(o)}|${o.f}|${q}`;
    let s = sprites.get(key);
    if (!s) { s = buildSprite(o, q * TURN, view.unit * KINDS[o.k].scale); s.turn = q * TURN; s.size = KINDS[o.k].scale; sprites.set(key, s); }
    return s;
}
function icon(id, css) {
    const px = Math.round(css * view.dpr), key = `${id}|${px}`;
    if (!icons.has(key)) { const b = boxOf(id), s = buildSprite({ k: id, p: '', s: 1, f: 0 }, 0, px / (Math.max(b.w, b.h) + 6)); icons.set(key, s.lit); }
    const src = icons.get(key), c = newCanvas(px, px), z = Math.min(1, px / Math.max(src.width, src.height) * 1.16);
    c.getContext('2d').drawImage(src, (px - src.width * z) / 2, (px - src.height * z) / 2, src.width * z, src.height * z);
    return c;
}

/* ---------- Scene ---------- */
const view = { k: 1, x: 0, y: 0, dpr: 1, unit: 1 };
let scene = null, boxes = [], field = null, dirty = null, hover = -1, shake = null;
const ALL = { x0: -1e5, y0: -1e5, x1: 1e5, y1: 1e5 }, EDGE = 34;

/** Free room between the goals and the tray: stacked in portrait and on desktop, side by side on a low landscape phone. */
function stageRect() {
    const a = goalsEl.getBoundingClientRect(), b = slotsEl.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    if (getComputedStyle(goalsEl).flexDirection === 'column') return { x: a.right + 6, y: a.top - 4, w: b.left - a.right - 12, h: vh - a.top };
    return { x: 0, y: a.bottom + 8, w: vw, h: b.top - a.bottom - 14 };
}
function fitView() {
    if (!scene) return;
    const vw = window.innerWidth, vh = window.innerHeight, s = stageRect(), dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const k = Math.max(.05, Math.min(s.w / scene.W, s.h / scene.H)), x = s.x + (s.w - scene.W * k) / 2, y = s.y + (s.h - scene.H * k) / 2;
    Object.assign(view, { k, x, y });
    const big = scene.objs.reduce((m, o) => Math.max(m, o.s / KINDS[o.k].scale), 0), unit = k * dpr * big;
    if (Math.abs(unit - view.unit) > .001 || dpr !== view.dpr) { view.unit = unit; view.dpr = dpr; sprites.clear(); icons.clear(); }
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    roomEl.setAttribute('viewBox', `${-x / k} ${-y / k} ${vw / k} ${vh / k}`);
    dirty = ALL;
}
/** Only the part of the scene around the objects that changed is repainted, the shadow they cast included. */
const boxAround = (i) => { const o = scene.objs[i], { hw, hh } = halfSize(o); return { x0: o.x - hw - EDGE, y0: o.y - hh - EDGE, x1: o.x + hw + EDGE + (o.p ? 0 : hh * 1.8), y1: o.y + hh + EDGE + (o.p ? 6 : hh * .6) }; };
function mark(i) {
    if (i < 0) return;
    const b = boxes[i], d = dirty;
    dirty = d ? { x0: Math.min(d.x0, b.x0), y0: Math.min(d.y0, b.y0), x1: Math.max(d.x1, b.x1), y1: Math.max(d.y1, b.y1) } : b;
}

function setScene(s, gone = []) {
    scene = s;
    sprites.clear();
    field = new Field(s.W, s.H, s.objs, gone);
    hover = -1; shake = null;
    boxes = s.objs.map((_, i) => boxAround(i));
    roomEl.innerHTML = roomSvg({ ...s.layout, W: s.W });
    fitView();
}
/** Shadow of each pose: offset and strength. Standing objects also cast one on the ground, to the right, away from the light. */
const SHADE = { '': [3, 4, .5], e: [4, 6, .85], b: [4, 6, .85], r: [5, 6, .85], a: [4, 6, .85], h: [4, 4, .85], g: [5, 5, .95], f: [4, 4, .85], l: [8, 5, .9], w: [9, 4, .9] };
function draw(now, area) {
    const d = view.dpr, k = view.k * d, px = (v, o, max) => Math.max(0, Math.min(max, Math.round((o + v * view.k) * d)));
    const ax = px(area.x0, view.x, canvas.width), ay = px(area.y0, view.y, canvas.height), aw = px(area.x1, view.x, canvas.width) - ax, ah = px(area.y1, view.y, canvas.height) - ay;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(ax, ay, aw, ah); ctx.clip();
    ctx.clearRect(ax, ay, aw, ah);
    const jolt = shake ? Math.sin((now - shake.t) / 28) * 5 * (1 - (now - shake.t) / 420) : 0;
    for (let n = field.order.length - 1; n >= 0; n--) {
        const i = field.order[n];
        if (!field.here[i]) continue;
        const b = boxes[i];
        if (b.x1 < area.x0 || b.x0 > area.x1 || b.y1 < area.y0 || b.y0 > area.y1) continue;
        const o = scene.objs[i], s = spriteOf(o), z = o.s / s.size / view.unit * k, hot = i === hover, a = o.r * Math.PI / 180 - s.turn;
        const x = (view.x + o.x * view.k) * d + (shake && shake.i === i ? jolt * d : 0), y = (view.y + o.y * view.k) * d, w = s.w * z, h = s.h * z, up = hot ? 1.06 : 1;
        const c = Math.cos(a) * up, q = Math.sin(a) * up, [sx, sy, sa] = SHADE[o.p ? o.p[0] : ''];
        const cast = (skew, flat, alpha) => { const y0 = y + halfSize(o).hh * .9 * k, v = y - y0; ctx.globalAlpha = alpha; ctx.setTransform(c + skew * q, flat * q, skew * c - q, flat * c, x + skew * v, y0 + flat * v); ctx.drawImage(s.shadow, -w / 2, -h / 2, w, h); };
        if (!o.p && !hot) { cast(-.75, -.24, .3); cast(-.12, .16, .62); }
        ctx.globalAlpha = hot ? .8 : sa;
        ctx.setTransform(c, q, -q, c, x + sx * k, y + (hot ? sy + 6 : sy) * k);
        ctx.drawImage(s.shadow, -w / 2, -h / 2, w, h);
        ctx.globalAlpha = 1;
        ctx.setTransform(c, q, -q, c, x, y - (hot ? 4 * k : 0));
        if (hot || (shake && shake.over.includes(i))) { ctx.shadowColor = hot ? 'rgba(255,255,255,.95)' : 'rgba(255,96,70,1)'; ctx.shadowBlur = 11 * d; }
        ctx.drawImage(s.lit, -w / 2, -h / 2, w, h);
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
    }
    ctx.restore();
}

/* ---------- Goals, guide and tray ---------- */
const goalIcon = (cat, css) => {
    const px = Math.round(css * view.dpr), c = newCanvas(px, px), x = c.getContext('2d'), [a, b] = kindsOf(cat);
    x.globalAlpha = .95; x.drawImage(icon(b, css * .62), px * .4, px * .02);
    x.globalAlpha = 1; x.drawImage(icon(a, css * .8), -px * .02, px * .2);
    return c;
};
const countHtml = (v, n) => `<span class="goal-count"><b>${v}</b><small>/${n}</small></span>`;
function fillGoal(el, cat, v, n) {
    el.innerHTML = `<span class="goal-txt"><span class="goal-name">${CATEGORIES[cat]}</span>${countHtml(v, n)}</span>`;
    el.prepend(goalIcon(cat, 50));
    el.dataset.cat = cat; el.dataset.n = n;
    el.classList.toggle('ok', v >= n);
    el.setAttribute('aria-label', `${CATEGORIES[cat]} : ${v} sur ${n}`);
}
function setCount(n, goal, v) {
    const el = goalEls[n];
    if (el.dataset.goal !== String(goal)) return;
    el.querySelector('.goal-count b').textContent = v;
    el.classList.toggle('ok', v >= Number(el.dataset.n));
    el.setAttribute('aria-label', `${CATEGORIES[el.dataset.cat]} : ${v} sur ${el.dataset.n}`);
    replay(el, 'bump');
}
function replay(el, cls) { el.classList.remove('in', 'bump', 'shake', 'born', cls); void el.offsetWidth; el.classList.add(cls); }
/** Draws one slot: a category, the button that opens the third slot, or nothing once no category is waiting. */
function renderSlot(n, i, v, enter) {
    const el = goalEls[n], plus = n === 2 && !g.st.extra, show = i !== null || (plus && canOpenExtra(g.goals, g.st));
    el.classList.toggle('goal-bonus', plus); el.classList.toggle('off', !show);
    if (n === 2) goalsEl.classList.toggle('three', i !== null);
    if (i !== null) { const x = g.goals[i]; fillGoal(el, x.c, v, x.n); el.dataset.goal = i; if (enter) replay(el, 'in'); return; }
    delete el.dataset.goal; delete el.dataset.cat; el.classList.remove('ok');
    if (!plus) return;
    el.innerHTML = '<i class="ad-icon" aria-hidden="true">🎬</i><span class="goal-txt"><span class="goal-name">+1 catégorie</span><small>Regarder une vidéo</small></span>';
    el.setAttribute('aria-label', 'Regarder une vidéo pour ouvrir une troisième catégorie, une fois par pièce');
}
function renderGoals() {
    goalEls.forEach((_, n) => { const s = g.st.slots[n]; renderSlot(n, s ? s.i : null, s ? s.v : 0, false); });
    refreshHud();
}
let guideTimer = 0;
function showGuide(cat) {
    clearTimeout(guideTimer);
    guideEl.replaceChildren(...kindsOf(cat).map((id) => icon(id, 54)));
    guideEl.hidden = false;
    guideTimer = setTimeout(() => { guideEl.hidden = true; }, GUIDE_MS);
}

slotsEl.innerHTML = `${'<i class="slot"></i>'.repeat(TRAY)}<button class="slot" type="button"></button>`;
const moreBtn = slotsEl.lastElementChild;
/** Eighth place: a button as long as it is locked, then a place like the others. */
function renderMore() {
    const locked = !g || !g.st.more;
    if (moreBtn.classList.contains('slot-ad') === locked) return;
    moreBtn.classList.toggle('slot-ad', locked); moreBtn.disabled = !locked;
    moreBtn.innerHTML = locked ? '<i class="ad-icon" aria-hidden="true">🎬</i><b>+1</b>' : '';
    moreBtn.setAttribute('aria-label', locked ? 'Regarder une vidéo pour débloquer une huitième place, une fois par pièce' : 'Huitième place');
}
moreBtn.addEventListener('click', () => { if (state === 'play') { flushSteps(); watchAd(ADS.slot); } });
const trayItem = (id) => slotsEl.querySelector(`[data-id="${id}"]`);
/** keep = objects already credited whose flight has not been shown yet. */
function renderTray(hidden = -1, keep = []) {
    const list = g ? g.st.tray : [], places = g ? placesOf(g.st) : TRAY;
    renderMore();
    slotsEl.querySelectorAll('.tray-item').forEach((el) => { const id = Number(el.dataset.id); if (!list.includes(id) && !keep.includes(id)) el.remove(); });
    list.forEach((id, i) => {
        let el = trayItem(id);
        if (!el) { el = document.createElement('div'); el.className = 'tray-item'; el.dataset.id = id; el.append(icon(g.objs[id].k, 60)); slotsEl.append(el); if (id === hidden) el.classList.add('wait'); }
        el.style.setProperty('--i', i);
    });
    trayEl.classList.toggle('warn', list.length === places - 2 || list.length === places - 1);
    trayEl.classList.toggle('full', list.length >= places);
}

/* ---------- Flights ---------- */
const centerOf = (el) => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, s: Math.min(b.width, b.height) }; };
function fly(src, from, to, delay, done) {
    const c = newCanvas(src.width, src.height), w = src.width / view.dpr, h = src.height / view.dpr;
    c.getContext('2d').drawImage(src, 0, 0);
    c.style.width = `${w}px`; c.style.height = `${h}px`;
    fx.append(c);
    const at = (x, y, r, s) => `translate(${x - w / 2}px, ${y - h / 2}px) rotate(${r}deg) scale(${s})`, end = to.s / Math.max(w, h), mx = (from.x + to.x) / 2, my = Math.min(from.y, to.y) + Math.abs(from.y - to.y) * .35;
    const finish = () => { if (c.isConnected) { c.remove(); done(); } };
    const an = c.animate([{ transform: at(from.x, from.y, from.r, from.s) }, { transform: at(from.x, from.y - 14, from.r * .7, from.s * 1.18), offset: .22 }, { transform: at(mx, my, from.r * .3, (from.s + end) / 2 * 1.1), offset: .62 }, { transform: at(to.x, to.y, 0, end) }],
        { duration: calm ? 60 : FLY_MS, delay, easing: 'ease-in-out', fill: 'both' });
    an.onfinish = finish; an.oncancel = finish;
}
const clearFx = () => { [...fx.children].forEach((c) => { c.getAnimations().forEach((a) => { a.onfinish = a.oncancel = null; a.cancel(); }); c.remove(); }); };

/* What follows a pick (category replaced, tray swept) is shown step by step; a new pick jumps straight to the result. */
let steps = [], stepTimer = 0;
function flushSteps() { if (!steps.length) return; clearTimeout(stepTimer); steps = []; renderGoals(); renderTray(); }
function queueSteps(ev, delay) {
    steps = [];
    for (const e of ev) {
        const last = steps[steps.length - 1];
        if (e.t === 'goal') { if (last) last.fly.push(e); else steps.push({ turn: [], fly: [e] }); }
        else if (e.t !== 'win') { if (!last || last.fly.length) steps.push({ turn: [e], fly: [] }); else last.turn.push(e); }
    }
    if (steps.length) stepTimer = setTimeout(nextStep, calm ? 80 : delay);
}
function nextStep() {
    const s = steps.shift();
    if (!s || !g) return;
    const last = new Map(s.turn.map((e) => [e.g, e]));
    last.forEach((e, n) => { if (e.t === 'next') renderSlot(n, e.i, 0, true); else if (g.status === 'play') renderSlot(n, null, 0, false); });
    if (goalEls[2].classList.contains('goal-bonus')) renderSlot(2, null, 0, false);
    flyFromTray(s.fly, steps.flatMap((x) => x.fly.map((e) => e.id)));
    if (steps.length) stepTimer = setTimeout(nextStep, calm ? 80 : s.fly.length * STEP_MS + NEXT_MS);
}
function flyFromTray(list, keep) {
    list.forEach((e, n) => {
        const el = trayItem(e.id), to = centerOf(goalEls[e.g]), from = el ? centerOf(el) : to;
        if (el) el.remove();
        const src = icon(g.objs[e.id].k, 60);
        fly(src, { x: from.x, y: from.y, r: 0, s: from.s / (src.width / view.dpr) }, { x: to.x, y: to.y, s: 34 }, n * STEP_MS, () => setCount(e.g, e.i, e.v));
    });
    renderTray(-1, keep);
}
function showEvents(ev, i) {
    const first = ev[0], o = g.objs[i], s = spriteOf(o), z = o.s / s.size / view.unit * view.k * view.dpr;
    const from = { x: view.x + o.x * view.k, y: view.y + o.y * view.k, r: o.r - s.turn * 180 / Math.PI, s: z };
    refreshHud();
    if (first.t === 'tray') {
        renderTray(i);
        const n = g.st.tray.indexOf(i), to = centerOf(slotsEl.children[n]);
        fly(s.lit, from, to, 0, () => { const el = trayItem(i); if (el) { el.classList.remove('wait'); el.classList.add('land'); } });
        return;
    }
    const to = centerOf(goalEls[first.g]);
    fly(s.lit, from, { x: to.x, y: to.y, s: 34 }, 0, () => setCount(first.g, first.i, first.v));
    queueSteps(ev.slice(1), NEXT_MS);
}

/* ---------- Playing ---------- */
function pick(i) {
    flushSteps();
    const ev = applyPick(g.goals, g.st, g.objs, i);
    if (ev[0].t === 'lose') { replay(trayEl, 'shake'); lose(); return; }
    mark(i); mark(hover);
    field.remove(i); g.gone.push(i); hover = -1;
    showEvents(ev, i);
    if (ev.some((e) => e.t === 'win')) win(); else save();
}
function blockedFeedback(i, now) { if (shake) [shake.i, ...shake.over].forEach(mark); shake = { i, t: now, over: field.covers(i).slice(0, 3) }; }
function probe(px, py, tol) {
    const x = (px - view.x) / view.k, y = (py - view.y) / view.k, i = field.hit(x, y);
    if (i >= 0) return i;
    for (const r of [tol * .5, tol]) for (let n = 0; n < 10; n++) {
        const j = field.hit(x + Math.cos(n * .628) * r / view.k, y + Math.sin(n * .628) * r / view.k);
        if (j >= 0 && field.free(j)) return j;
    }
    return i;
}
let press = null;
canvas.addEventListener('pointerdown', (e) => { if (e.isPrimary && (e.pointerType !== 'mouse' || e.button === 0)) press = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', (e) => {
    const p = press; press = null;
    if (state !== 'play' || !p || p.id !== e.pointerId || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 18) return;
    const i = probe(p.x, p.y, e.pointerType === 'mouse' ? MOUSE_TOL : TOUCH_TOL);
    if (i < 0) return;
    if (field.free(i)) pick(i); else blockedFeedback(i, performance.now());
});
canvas.addEventListener('pointercancel', () => { press = null; });
function setHover(i) { if (i !== hover) { mark(hover); hover = i; mark(i); canvas.classList.toggle('can', i >= 0); } }
canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || state !== 'play') return;
    const i = probe(e.clientX, e.clientY, MOUSE_TOL);
    setHover(i >= 0 && field.free(i) ? i : -1);
});
canvas.addEventListener('pointerleave', () => setHover(-1));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

goalEls.forEach((el) => el.addEventListener('click', () => {
    if (state !== 'play') return;
    if (el.dataset.cat) { showGuide(el.dataset.cat); return; }
    flushSteps();
    if (el === extraBtn) watchAd(ADS.goal);
}));

/* ---------- Bonuses: the rewarded video of the platform (js/utils/ads.js) ---------- */
function grantExtra() {
    const ev = openExtra(g.goals, g.st, g.objs, field);
    save(); refreshHud();
    queueSteps(ev, 0);
}
function grantPlace() {
    g.st.more = true;
    save(); renderTray();
    replay(moreBtn, 'born');
}
/** Each one opens once per room. */
const ADS = {
    goal: { title: 'Make it Tidy : 3e catégorie', rewardText: 'Regarde la vidéo jusqu’à la fin pour ouvrir une 3e catégorie dans cette pièce.', can: () => canOpenExtra(g.goals, g.st), grant: grantExtra },
    slot: { title: 'Make it Tidy : 8e place', rewardText: 'Regarde la vidéo jusqu’à la fin pour débloquer une 8e place dans ta file.', can: () => !g.st.more, grant: grantPlace },
};
/** The module itself can be blocked or unreachable: same message and same toast as the platform. */
function adToast() {
    const el = document.createElement('div');
    el.className = 'toast'; el.setAttribute('role', 'status');
    el.textContent = navigator.onLine ? 'Publicité indisponible (vérifie ton bloqueur de pub).' : 'Connexion internet requise pour regarder une publicité.';
    document.body.append(el);
    setTimeout(() => el.remove(), 3500);
}
/** The clock stops during the video. The bonus is only given from onReward, which the platform calls once the video is complete. */
async function watchAd(ad) {
    if (!ad.can()) return;
    const run = g;
    let closed = false;
    const back = (rewarded) => {
        if (closed) return;
        closed = true;
        if (state !== 'ad' || g !== run) return;
        state = 'play';
        if (rewarded) ad.grant();
        if (document.hidden) pauseGame();
    };
    state = 'ad'; setHover(-1); guideEl.hidden = true; document.activeElement?.blur();
    save();
    let ads = null;
    try { ads = await import('../../../js/utils/ads.js'); } catch { adToast(); back(false); return; }
    const started = await ads.showRewardedAd({
        title: ad.title,
        rewardText: ad.rewardText,
        onReward: () => back(true),
        onClose: () => back(false),
    }).catch(() => false);
    if (!started) back(false);
}

function updateTime(force) {
    const s = fmt(g ? Math.floor(g.ms / 100) : 0);
    if (force || s !== shownTime) { shownTime = s; $('timeValue').textContent = s; }
}
function refreshHud() {
    $('modeLine').textContent = g ? `${TIERS[g.tier].label} · Reste ${g.objs.length - g.gone.length + g.st.tray.length}` : 'Make it Tidy';
}

/* ---------- Flow, same states as the other puzzle games ---------- */
const infoOpen = () => rulesOverlay.classList.contains('open') || recordsOverlay.classList.contains('open');
function closeOverlays() {
    [startOverlay, pauseOverlay, winOverlay, genOverlay, rulesOverlay, recordsOverlay, recordPopup].forEach((o) => o.classList.remove('open'));
    resetAbandon();
}
function resetAbandon() {
    clearTimeout(abandonTimer);
    abandonBtn.classList.remove('confirm');
    abandonBtn.textContent = 'Abandonner';
}
function clearPlay() {
    clearTimeout(stepTimer); steps = []; clearFx(); endParty();
    guideEl.hidden = true; slotsEl.querySelectorAll('.tray-item').forEach((el) => el.remove());
    trayEl.classList.remove('warn', 'full', 'shake');
}
function showGame() {
    clearPlay();
    goalsEl.classList.remove('hidden'); trayEl.classList.remove('hidden');
    setScene(g, g.gone);
    renderGoals(); renderTray(); updateTime(true);
}

async function makeRoom(tier, level, token) {
    const seed = Math.floor(Math.random() * 4294967296), env = pickEnv(seed, data.last), a = stageRect();
    await loadKinds(envKinds(env));
    const r = await generate({ seed, tier, level, env, ...worldSize(a.w, a.h) }, () => token === genToken);
    if (r) data.last = env;
    return r;
}
async function startGame() {
    closeOverlays(); clearPlay();
    resumeAfterInfo = false; pendingWorld = null;
    state = 'gen';
    const token = ++genToken, tier = data.tier;
    genOverlay.classList.add('open');
    const r = await makeRoom(tier, data.rooms[tier] + 1, token).catch(() => null);
    if (token !== genToken || state !== 'gen') return;
    if (!r) { showReady(); return; }
    g = { tier, level: data.rooms[tier] + 1, seed: r.seed, W: r.W, H: r.H, layout: r.layout, objs: r.objs, goals: r.goals, gone: [], st: newState(r.goals), ms: 0, status: 'play', sent: false, modal: '' };
    genOverlay.classList.remove('open');
    state = 'play';
    showGame(); save();
}
function showReady() {
    closeOverlays(); clearPlay();
    genToken++; resumeAfterInfo = false; pendingWorld = null;
    g = null; state = 'menu';
    goalsEl.classList.add('hidden'); trayEl.classList.add('hidden');
    selectTier(data.tier); updateTime(true);
    startOverlay.classList.add('open');
}
function selectTier(t) {
    data.tier = t;
    document.querySelectorAll('#diffRow .diff-btn').forEach((b) => { const s = b.dataset.tier === t; b.classList.toggle('selected', s); b.setAttribute('aria-pressed', s); });
    refreshHud();
}

function pauseGame(openModal = true) {
    if (navigating || state !== 'play') return;
    state = 'paused'; setHover(-1); guideEl.hidden = true;
    if (openModal) { resetAbandon(); pauseOverlay.classList.add('open'); }
    save();
}
function resumeGame() {
    if (state !== 'paused') return;
    closeOverlays();
    resumeAfterInfo = false;
    state = 'play';
    save();
}

function hero(el, ids) { el.innerHTML = ids.map((id) => `<img alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgFor(id, 240))}">`).join(''); }
function fillEnd(tenths, won) {
    const total = g.objs.length, got = g.gone.length - g.st.tray.length;
    $('winTime').textContent = fmt(tenths);
    $('winCount').textContent = `${got}/${total}`;
    $('winRecTime').textContent = data.best[g.tier] ? fmt(data.best[g.tier]) : '–';
    $('winMode').textContent = `${ROOMS[g.layout.env].name} · ${TIERS[g.tier].label} n° ${g.level}`;
    $('winRecord').hidden = true; $('winNote').hidden = true;
    $('winAgainBtn').textContent = won ? 'Rejouer' : 'Recommencer';
    hero($('endHero'), won ? HERO_WIN : HERO_LOSE);
    showWorldStat(g.tier, won ? tenths : 0);
}
function showEndNote(t) { $('winNote').textContent = t; $('winNote').hidden = false; }
const tenthsOf = () => Math.max(1, Math.floor(g.ms / 100));

async function win() {
    state = 'won';
    g.status = 'won'; setHover(-1);
    import('../../../js/utils/dailyChallenge.js').then((m) => m.checkDailyChallenge({ gameId: SLUG, wins: 1 })).catch(() => { });
    const run = g, t = g.tier, tenths = tenthsOf(), isRecord = !data.best[t] || tenths < data.best[t];
    if (isRecord) data.best[t] = tenths;
    data.rooms[t]++;
    save();
    $('winTitle').textContent = 'Pièce rangée !';
    fillEnd(tenths, true);
    $('winRecord').textContent = '🏆 Nouveau record !';
    $('winRecord').hidden = !isRecord;
    const shown = celebrate();

    pendingWorld = null;
    if (fb && await Promise.race([isOnline(), wait(2500, false)]) && state === 'won') {
        const w = await Promise.race([fetchWorld(fb, t), wait(2500, null)]);
        if (w && w.ok && g === run) {
            setWorldCache(t, w.value === null ? null : { value: w.value, message: w.message });
            showWorldStat(t, tenths);
            if (w.value === null || tenths < w.value) pendingWorld = { tier: t, tenths };
        }
    }
    await shown;
    if (state !== 'won' || g !== run) return;
    cheerEl.classList.add('out');
    if (pendingWorld) openWorldPopup(); else winOverlay.classList.add('open');
}
/* ---------- The room is tidy: a wave of light crosses it, then the title rises letter by letter ---------- */
const waveEl = $('wave'), cheerEl = $('cheer');
let party = null;

/** Picture of the furniture alone, lit up. A soft-edged window slides over it with the wave while the picture stays still. */
async function bakeGleam(owner, run) {
    const svg = roomEl.cloneNode(true), vw = window.innerWidth, vh = window.innerHeight, z = Math.min(view.dpr, 1.5);
    const trim = (el) => [...el.children].forEach((c) => { if (c.classList.contains('piece')) return; if (c.querySelector('.piece')) trim(c); else c.remove(); });
    [...svg.children].forEach((c) => { if (c.tagName === 'g') trim(c); else if (c.tagName !== 'defs') c.remove(); });
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', vw * z); svg.setAttribute('height', vh * z);
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    await img.decode();
    if (party !== owner) return;
    const c = newCanvas(vw * z, vh * z), x = c.getContext('2d'), band = document.createElement('div');
    x.drawImage(img, 0, 0, c.width, c.height);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,244,204,.56)'; x.fillRect(0, 0, c.width, c.height);
    band.className = 'gleam'; c.style.cssText = `width:${vw}px;height:${vh}px`;
    band.append(c); waveEl.append(band);
    const w = band.offsetWidth, left = band.offsetLeft, slide = (el, from, to) => { el.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], run).currentTime = owner.wave.currentTime; };
    slide(band, -w, vw); slide(c, w - left, -vw - left);
}
/** Four-pointed sparkles on the furniture and where objects used to be, lit as the wave goes by. */
function sparkle() {
    const vw = window.innerWidth, spots = [...roomEl.querySelectorAll('.piece')].map((el) => { const b = el.getBoundingClientRect(); return [b.left + b.width * (.2 + Math.random() * .6), b.top + b.height * (.08 + Math.random() * .3)]; });
    for (let n = 0; n < 9; n++) { const o = g.objs[Math.floor((n + Math.random()) * g.objs.length / 9)]; spots.push([view.x + o.x * view.k, view.y + o.y * view.k]); }
    spots.filter(([x, y]) => x > 10 && x < vw - 10 && y > 60).slice(0, 22).forEach(([x, y], n) => {
        const el = document.createElement('i'), size = 22 + (n * 7) % 23;
        el.className = 'spark'; el.style.cssText = `width:${size}px;height:${size}px;left:${x - size / 2}px;top:${y - size / 2}px`;
        waveEl.append(el);
        el.animate([{ transform: 'scale(0) rotate(-40deg)', opacity: 0 }, { transform: 'scale(1) rotate(0)', opacity: 1, offset: .35 }, { transform: 'scale(.82) rotate(12deg)', opacity: .95, offset: .6 }, { transform: 'scale(0) rotate(50deg)', opacity: 0 }],
            { duration: 820 + (n % 4) * 110, delay: WAVE_AT + 90 + WAVE_MS * (.12 + .7 * x / vw), easing: 'ease-in-out', fill: 'both' });
    });
}
function showTitle(text) {
    const deep = window.innerHeight * .62;
    cheerEl.setAttribute('aria-label', text);
    cheerEl.innerHTML = [...text].map((c) => (c === ' ' ? '<i> </i>' : `<b aria-hidden="true">${c}</b>`)).join('');
    cheerEl.hidden = false;
    cheerEl.querySelectorAll('b').forEach((el, n) => {
        const tilt = (n % 2 ? 1 : -1) * 9, at = (y, r, sx, sy) => `translateY(${y}) rotate(${r}deg) scale(${sx}, ${sy})`;
        if (calm) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'both' }); return; }
        el.animate([
            { transform: at(`${deep}px`, tilt * 2, .7, .8), opacity: 0, easing: 'cubic-bezier(.16, .8, .35, 1)' },
            { transform: at(`${deep * .5}px`, tilt, .9, 1.1), opacity: 1, offset: .2, easing: 'cubic-bezier(.2, .75, .4, 1)' },
            { transform: at('-.42em', tilt * -.5, .96, 1.08), offset: .5, easing: 'cubic-bezier(.5, 0, .7, .6)' },
            { transform: at('.05em', tilt * .2, 1.08, .9), offset: .68, easing: 'ease-out' },
            { transform: at('-.13em', 0, .99, 1.03), offset: .81, easing: 'ease-in-out' },
            { transform: at('.02em', 0, 1.02, .98), offset: .91, easing: 'ease-in-out' },
            { transform: at('0', 0, 1, 1) },
        ], { duration: 1080, delay: TITLE_AT + n * LETTER_MS, fill: 'both' });
    });
}
/** Runs beside the end of the game: time and record are already saved, and a touch goes straight to the result. */
function celebrate() {
    endParty();
    return new Promise((resolve) => {
        const me = { t: performance.now(), wave: null, timer: 0, end: () => { if (party !== me) return; clearTimeout(me.timer); party = null; resolve(); } };
        party = me;
        me.timer = setTimeout(me.end, calm ? PARTY_CALM_MS : PARTY_MS);
        showTitle('PIÈCE RANGÉE !');
        goalsEl.classList.add('away'); trayEl.classList.add('away');
        if (calm) return;
        waveEl.innerHTML = '<div class="dust"></div><div class="shine"></div><div class="fresh"></div>';
        const [dust, shine, fresh] = waveEl.children, run = { delay: WAVE_AT, duration: WAVE_MS, easing: 'cubic-bezier(.42, .05, .45, 1)', fill: 'both' };
        dust.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUST_MS, easing: 'ease-out', fill: 'both' });
        dust.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(76%)' }], run);
        me.wave = shine.animate([{ transform: `translateX(${-shine.offsetWidth}px)` }, { transform: `translateX(${window.innerWidth}px)` }], run);
        fresh.animate([{ opacity: 0 }, { opacity: 1, offset: .7 }, { opacity: .55 }], { ...run, duration: WAVE_MS + 700 });
        roomEl.classList.add('party');
        sparkle();
        bakeGleam(me, run).catch(() => { });
    });
}
/** Back to a plain room: called before each new scene. */
function endParty() {
    if (party) party.end();
    waveEl.replaceChildren(); cheerEl.replaceChildren(); cheerEl.hidden = true; cheerEl.classList.remove('out');
    roomEl.classList.remove('party'); goalsEl.classList.remove('away'); trayEl.classList.remove('away');
}
const skipParty = () => { if (party && performance.now() - party.t > SKIP_MS) party.end(); };
document.addEventListener('pointerdown', skipParty);

async function endLost(title, note, delay) {
    const run = g;
    state = 'over'; resumeAfterInfo = false; pendingWorld = null;
    g.status = 'over'; setHover(-1); save();
    $('winTitle').textContent = title;
    fillEnd(tenthsOf(), false);
    showEndNote(note);
    await wait(delay);
    if (state !== 'over' || g !== run) return;
    closeOverlays();
    winOverlay.classList.add('open');
}
const lose = () => endLost('File pleine !', `Les ${placesOf(g.st)} places étaient prises et un objet de plus devait y entrer.`, 650);
const giveUp = () => { if (state === 'paused') endLost('Partie abandonnée', 'Partie abandonnée : aucun temps enregistré.', 0); };
const toMenu = () => { navigating = true; save(); window.location.href = '../../index.html'; };

document.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
        if (infoOpen()) closeInfo();
        else if (state === 'play') pauseGame();
        else if (state === 'paused') resumeGame();
        else skipParty();
    } else if (party && (k === 'enter' || k === ' ')) skipParty();
    else if (k === 'enter' && state === 'menu' && startOverlay.classList.contains('open') && !infoOpen() && !(e.target.closest && e.target.closest('button'))) startGame();
});
['touchmove', 'gesturestart'].forEach((ev) =>
    document.addEventListener(ev, (e) => { if (!e.target.closest('.modal')) e.preventDefault(); }, { passive: false }));

document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame(); save(); } });
let blurReady = false;
window.addEventListener('load', () => { setTimeout(() => { blurReady = true; }, 500); });
window.addEventListener('blur', () => { if (blurReady) pauseGame(); });
window.addEventListener('pagehide', save);
let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { fitView(); if (g && state !== 'won' && state !== 'over') { flushSteps(); renderGoals(); slotsEl.querySelectorAll('.tray-item').forEach((el) => el.remove()); renderTray(); } }, 120); });

$('playBtn').addEventListener('click', startGame);
$('startRulesBtn').addEventListener('click', () => openRules());
$('pauseBtn').addEventListener('click', () => pauseGame());
$('resumeBtn').addEventListener('click', resumeGame);
$('restartBtn').addEventListener('click', startGame);
abandonBtn.addEventListener('click', () => {
    if (abandonBtn.classList.contains('confirm')) { giveUp(); return; }
    abandonBtn.classList.add('confirm');
    abandonBtn.textContent = 'Confirmer l\'abandon ?';
    abandonTimer = setTimeout(resetAbandon, ABANDON_CONFIRM_MS);
});
$('menuPauseBtn').addEventListener('click', toMenu);
$('winAgainBtn').addEventListener('click', startGame);
$('winLevelBtn').addEventListener('click', showReady);
$('winMenuBtn').addEventListener('click', toMenu);

function openInfo(el) {
    if (state === 'play') { pauseGame(false); resumeAfterInfo = true; }
    el.classList.add('open');
    save();
}
function closeInfo() {
    rulesOverlay.classList.remove('open'); recordsOverlay.classList.remove('open');
    if (resumeAfterInfo) { resumeAfterInfo = false; resumeGame(); } else save();
}
function openRules() {
    const cats = g ? Object.keys(CATEGORIES).filter((c) => g.objs.some((o) => catOf(o) === c)) : Object.keys(CATEGORIES);
    $('catalog').innerHTML = cats.map((c) => `<div class="cat-row"><b>${CATEGORIES[c]}</b><span>${kindsOf(c).map((id) => `<img alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgFor(id, 80))}">`).join('')}</span></div>`).join('');
    openInfo(rulesOverlay);
}
function fillRecords() {
    document.querySelectorAll('#recTabs .diff-btn').forEach((o) => {
        const s = o.dataset.tier === recTab;
        o.classList.toggle('selected', s); o.setAttribute('aria-pressed', s);
    });
    $('recBest').textContent = data.best[recTab] ? fmt(data.best[recTab]) : '–';
    $('recRooms').textContent = data.rooms[recTab];
    renderWorldCard($('recWorld'), data.world[recTab]);
}
function openRecords() { recTab = g ? g.tier : data.tier; fillRecords(); openInfo(recordsOverlay); fillWorldRecord(); }
const tierButton = (t, fn, sub) => {
    const b = document.createElement('button');
    b.className = 'diff-btn'; b.dataset.tier = t; b.type = 'button'; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = TIERS[t].label + (sub ? `<span>${TIERS[t].total} objets</span>` : '');
    b.addEventListener('click', () => fn(t));
    return b;
};
TIER_IDS.forEach((t) => {
    $('diffRow').append(tierButton(t, (x) => { selectTier(x); save(); syncWorld(x); }, true));
    $('recTabs').append(tierButton(t, (x) => { recTab = x; fillRecords(); fillWorldRecord(); }, false));
});
$('rulesBtn').addEventListener('click', openRules);
$('rulesClose').addEventListener('click', closeInfo);
$('recordsBtn').addEventListener('click', openRecords);
$('recordsClose').addEventListener('click', closeInfo);
[rulesOverlay, recordsOverlay].forEach((o) => o.addEventListener('click', (e) => { if (e.target === o) closeInfo(); }));

/* ---------- World record (shared Firebase module, same schema as Kings and Aires) ---------- */
async function isOnline() {
    try { return net ? !!(await Promise.resolve(net.checkRealConnection())) : false; } catch { return false; }
}
async function initOnline() {
    try {
        [fb, net] = await Promise.all([import('../../../js/firebaseWrk.js'), import('../../../js/network.js')]);
        syncWorld(g ? g.tier : data.tier);
    } catch { fb = net = null; }
}
function parseWorld(raw) {
    let value = raw, message = '';
    if (raw && typeof raw === 'object') { value = raw.value; if (typeof raw.message === 'string') message = raw.message.slice(0, MESSAGE_MAX); }
    return { value: validTime(value) ? value : null, message };
}
async function fetchWorld(f, t) {
    if (!f || !TIER_IDS.includes(t)) return { ok: false, value: null, message: '' };
    try { return { ok: true, ...parseWorld(await f.getFirebaseRecordData(FB_GAME, worldKey(t))) }; } catch { return { ok: false, value: null, message: '' }; }
}
async function submitWorld(f, t, tenths, message = '') {
    const fail = { written: false, beaten: false, value: null, message: '' };
    if (!f || !TIER_IDS.includes(t) || !validTime(tenths)) return fail;
    const cur = await fetchWorld(f, t);
    if (!cur.ok) return fail;
    if (cur.value !== null && tenths >= cur.value) return { written: false, beaten: true, value: cur.value, message: cur.message };
    const msg = String(message || '').trim().slice(0, MESSAGE_MAX);
    try {
        const ok = (await f.setFirebaseLeaderboard(FB_GAME, worldKey(t), { value: tenths, message: msg, timestamp: Date.now() })) === true;
        return ok ? { written: true, beaten: false, value: tenths, message: msg } : { ...fail, value: cur.value, message: cur.message };
    } catch { return { ...fail, value: cur.value, message: cur.message }; }
}
function setWorldCache(t, rec) {
    if (rec) data.world[t] = rec; else delete data.world[t];
    save(); refreshHud();
}
async function syncWorld(t) {
    if (!fb || !(await isOnline())) return null;
    const r = await Promise.race([fetchWorld(fb, t), wait(4000, null)]);
    if (r && r.ok) setWorldCache(t, r.value === null ? null : { value: r.value, message: r.message });
    return r;
}
function renderWorldCard(valueEl, rec) {
    valueEl.textContent = rec ? fmt(rec.value) : '–';
    const card = valueEl.closest('.record-card');
    card.querySelectorAll('.rc-message').forEach((m) => m.remove());
    if (rec && rec.message) { const m = document.createElement('span'); m.className = 'rc-message'; m.textContent = `« ${rec.message} »`; card.appendChild(m); }
}
function showWorldStat(t, tenths) {
    const w = data.world[t], gap = w && tenths ? tenths - w.value : null;
    $('winWorld').textContent = w ? fmt(w.value) : '–';
    $('rowGap').hidden = gap === null;
    if (gap !== null) $('winGap').textContent = gap > 0 ? `+${fmt(gap)}` : gap < 0 ? `−${fmt(-gap)}` : 'Égalité';
}
async function fillWorldRecord() {
    const tab = recTab, status = $('recStatus');
    status.textContent = 'Synchronisation...';
    if (!fb || !(await isOnline())) { if (tab === recTab) status.textContent = 'Hors ligne (dernier record connu)'; return; }
    const r = await syncWorld(tab);
    if (tab !== recTab) return;
    if (!r || !r.ok) { status.textContent = 'Erreur de connexion'; return; }
    renderWorldCard($('recWorld'), data.world[tab]);
    status.textContent = 'À jour (Cloud)';
}

function openWorldPopup() {
    recordMsgInput.value = ''; $('recordCharCounter').textContent = `0/${MESSAGE_MAX}`;
    saveRecordBtn.disabled = false; saveRecordBtn.textContent = 'Sauvegarder';
    recordPopup.classList.add('open');
    setTimeout(() => recordMsgInput.focus(), 100);
}
async function saveWorldRecord() {
    if (!pendingWorld || saveRecordBtn.disabled) return;
    const p = pendingWorld;
    if (!g || g.sent || g.status !== 'won' || g.gone.length < g.objs.length || g.st.tray.length) { pendingWorld = null; recordPopup.classList.remove('open'); winOverlay.classList.add('open'); return; }
    g.sent = true;
    saveRecordBtn.disabled = true; saveRecordBtn.textContent = 'Enregistrement...';
    const r = await Promise.race([submitWorld(fb, p.tier, p.tenths, recordMsgInput.value), wait(6000, null)]);
    pendingWorld = null;
    recordPopup.classList.remove('open');
    if (r && r.written) {
        setWorldCache(p.tier, { value: r.value, message: r.message });
        $('winRecord').textContent = '🌍 Record mondial !'; $('winRecord').hidden = false;
    } else if (r && r.beaten) {
        setWorldCache(p.tier, { value: r.value, message: r.message });
        showEndNote('Un meilleur record mondial vient d\'être enregistré.');
    } else showEndNote('Record mondial non enregistré (connexion ?).');
    showWorldStat(p.tier, p.tenths);
    if (r && r.written) $('winGap').textContent = 'C\'est toi !';
    if (state === 'won') winOverlay.classList.add('open');
}
saveRecordBtn.addEventListener('click', saveWorldRecord);
recordMsgInput.addEventListener('input', () => { $('recordCharCounter').textContent = `${recordMsgInput.value.length}/${MESSAGE_MAX}`; });
recordMsgInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveWorldRecord(); });

/* ---------- Loop: the scene is only repainted when something changed ---------- */
let lastT = performance.now(), lastSec = -1;
function loop(now) {
    const dt = Math.min(now - lastT, 250);
    lastT = now;
    if (state === 'play') {
        g.ms += dt; updateTime(false);
        const sec = Math.floor(g.ms / 1000);
        if (sec !== lastSec) { lastSec = sec; save(); }
    }
    if (shake) { [shake.i, ...shake.over].forEach(mark); if (now - shake.t > 420) shake = null; }
    if (dirty && scene) { const area = dirty; dirty = null; draw(now, area); }
    requestAnimationFrame(loop);
}

async function boot() {
    hero($('startHero'), HERO_START);
    selectTier(data.tier); updateTime(true);
    if (data.game) {
        const saved = data.game;
        try {
            startOverlay.classList.remove('open'); genOverlay.classList.add('open');
            await loadKinds([...new Set([...saved.objs.map((o) => o.k), ...saved.goals.flatMap((x) => kindsOf(x.c))])]);
            g = saved;
            showGame();
            state = 'paused';
            genOverlay.classList.remove('open'); pauseOverlay.classList.add('open');
            if (g.modal === 'rules') openRules();
            if (g.modal === 'records') openRecords();
        } catch { data.game = null; save(); showReady(); }
    } else {
        const token = ++genToken, r = await makeRoom('easy', 1, token).catch(() => null);
        if (r && state === 'menu') { setScene(r); refreshHud(); }
    }
}
boot();
initOnline();
requestAnimationFrame(loop);
