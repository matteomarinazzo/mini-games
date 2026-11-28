import { K, newFlight, launch, step, tankOf } from './core/physics.js';
import { cost, earn, perMeterText, offlineRate, effectText, fmt } from './core/upgrades.js';
import * as store from './core/storage.js';
import * as off from './core/offline.js';
import * as rec from './core/records.js';
import * as R from './core/render.js';
import { drawPlane } from './core/plane.js';
import { CATS, EQ, isOwned, palOf, modelOf } from './core/shop.js';

const $ = (id) => document.getElementById(id);
const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
const st = store.load();
const f = newFlight();
const pull = { on: false, id: -1, y0: 0, px: 0, ratio: 0 };
const stage = $('stage'), ups = $('ups'), upBtns = Array.from(ups.querySelectorAll('.up'));
const endOv = $('endOverlay'), offOv = $('offOverlay'), rulesOv = $('rulesOverlay'), rankOv = $('rankOverlay'), shopOv = $('shopOverlay');
const wrBox = $('wrBox'), msgIn = $('recordMsgInput'), saveBtn = $('saveRecordMsgBtn'), note = $('eNote');
const hudLabel = $('hudLabel'), hudValue = $('hudValue'), coinsEl = $('coins'), gaugeFill = $('gaugeFill');

let phase = st.phase, cam = 0, last = performance.now(), auto = 0, hold = false, holdId = -1, keyHold = false, ignoreId = -1;
let cLabel = '', cValue = '', cCoins = '', cGauge = -1, tab = 'planes', shopMsg = '';

if (!st.pid) st.pid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const ready = rec.init();

const frozen = () => offOv.classList.contains('open') || rulesOv.classList.contains('open') || rankOv.classList.contains('open') || shopOv.classList.contains('open');

function save() {
    st.phase = phase;
    st.f = phase === 'vol' || phase === 'glisse'
        ? { x: f.x, alt: f.alt, vx: f.vx, vy: f.vy, fuel: f.fuel } : null;
    store.save(st);
}

function ui() {
    document.body.dataset.phase = phase;
    ups.inert = phase !== 'base';
    ups.setAttribute('aria-hidden', phase !== 'base' ? 'true' : 'false');
}

function refreshUps() {
    for (let i = 0; i < 4; i++) {
        const b = upBtns[i], lv = st.lv[i], c = cost(i, lv);
        b.querySelector('.lv').textContent = `Niv ${lv} · ${effectText(i, lv)}`;
        b.querySelector('.co').textContent = `🪙 ${fmt(c)}`;
        b.setAttribute('aria-disabled', st.coins < c || phase !== 'base' ? 'true' : 'false');
    }
}

function hud() {
    const fl = phase === 'vol' || phase === 'glisse' || phase === 'traction';
    const lab = fl ? 'Distance' : 'Meilleure distance';
    const val = `${fmt(fl ? Math.floor(f.x) : st.best)} m`;
    if (lab !== cLabel) { cLabel = lab; hudLabel.textContent = lab; }
    if (val !== cValue) { cValue = val; hudValue.textContent = val; }
    const c = fmt(st.coins);
    if (c !== cCoins) { cCoins = c; coinsEl.textContent = c; }
    const g = phase === 'traction' ? 1 : f.air ? Math.max(0, Math.min(1, f.fuel / tankOf(st.lv[1]))) : 0;
    if (Math.abs(g - cGauge) > .002) { cGauge = g; gaugeFill.style.transform = `scaleX(${g})`; }
}

function arrive() {
    const had = st.ts, r = off.settle(st, offlineRate(st.lv[3]));
    if (!r) { if (!had) save(); return; }
    save(); refreshUps(); hud();
    $('oAway').textContent = off.duration(r.away);
    $('oMax').textContent = `${off.MAX_MS / 3600000} h`;
    $('oRate').textContent = `${fmt(r.rate)}`;
    $('oCoins').textContent = `+${fmt(r.coins)}`;
    hold = false; keyHold = false;
    offOv.classList.add('open');
}
$('offClose').addEventListener('click', () => { offOv.classList.remove('open'); last = performance.now(); });

function arm() { phase = 'traction'; pull.on = false; pull.px = 0; pull.ratio = 0; ui(); refreshUps(); save(); }
function cancel() { pull.on = false; pull.px = 0; pull.ratio = 0; phase = 'base'; ui(); refreshUps(); save(); }

function doLaunch() {
    launch(f, pull.ratio, st.lv[0], st.lv[1]);
    pull.on = false; pull.px = 0; pull.ratio = 0; hold = false; holdId = -1; auto = 0;
    phase = 'vol'; ui(); save();
}

function resetFlight() { f.x = 0; f.alt = 0; f.vx = 0; f.vy = 0; f.fuel = 0; f.air = false; f.thr = false; cam = 0; }

function finish() {
    const dist = Math.floor(f.x), lvR = st.lv[2], earned = earn(dist, lvR), prev = st.best, isRec = dist > prev;
    import('../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'horizon', score: dist })).catch(() => {});
    st.coins += earned;
    if (isRec) st.best = dist;
    st.res = { dist, lvR, earned, rec: isRec, prev, rank: 0, wr: false, sent: false, draft: '', msg: '' };
    msgIn.value = ''; phase = 'modale'; hold = false; keyHold = false; save(); ui(); refreshUps(); showEnd();
    if (isRec) worldCheck(dist, prev);
}

const wrLabel = (rank) => rank === 1 ? 'Tu as battu le record mondial. Laisse un message pour l’histoire :' : `Tu entres au classement (n°${rank}). Laisse un message :`;

function showEnd() {
    const r = st.res;
    $('eDist').textContent = `${fmt(r.dist)} m`;
    $('eRate').textContent = `${perMeterText(r.lvR)} pièce/m`;
    $('eEarn').textContent = `+${fmt(r.earned)}`;
    $('eRecord').hidden = !r.rec;
    note.hidden = !r.msg; note.textContent = r.msg;
    wrBox.hidden = !(r.wr && !r.sent);
    if (r.wr) { $('wrText').textContent = wrLabel(r.rank); msgIn.value = r.draft; $('recordCharCounter').textContent = `${r.draft.length}/50`; }
    saveBtn.disabled = false; saveBtn.textContent = 'Sauvegarder';
    endOv.classList.add('open');
}

async function worldCheck(dist, prev) {
    await ready;
    if (!(await Promise.race([rec.isOnline(), wait(2500, false)]))) return;
    const t = await Promise.race([rec.loadTop(), wait(4000, null)]);
    if (!t || !t.ok || phase !== 'modale' || !st.res || st.res.dist !== dist) return;
    const rank = rec.rankFor(t.rows, dist, st.pid, prev);
    if (rank > 10) return;
    st.res.wr = true; st.res.rank = rank; save();
    const mine = t.rows.find((r) => rec.isMine(r, st.pid, prev));
    if (!msgIn.value) { st.res.draft = mine && mine.message ? mine.message.slice(0, 50) : ''; msgIn.value = st.res.draft; }
    $('recordCharCounter').textContent = `${msgIn.value.length}/50`;
    $('wrText').textContent = wrLabel(rank);
    wrBox.hidden = false; saveBtn.disabled = false; saveBtn.textContent = 'Sauvegarder';
}

async function sendWorld() {
    const r = st.res;
    if (!r || !r.wr || r.sent || saveBtn.disabled) return;
    r.sent = true; save();
    saveBtn.disabled = true; saveBtn.textContent = 'Enregistrement...';
    const x = await Promise.race([rec.submitTop(r.dist, msgIn.value, st.pid, r.prev), wait(8000, null)]);
    if (x && x.written) r.msg = x.rank === 1 ? '🌍 Record mondial !' : `🏆 Classement mondial : n°${x.rank}`;
    else if (x && x.rank > 10) r.msg = 'Un meilleur classement vient d’être enregistré.';
    else r.msg = 'Classement non enregistré (connexion ?).';
    save();
    if (phase === 'modale') { wrBox.hidden = true; note.textContent = r.msg; note.hidden = false; }
}

function closeEnd() {
    if (phase !== 'modale') return;
    const r = st.res;
    if (r && r.wr && !r.sent) { r.sent = true; rec.submitTop(r.dist, msgIn.value, st.pid, r.prev).catch(() => {}); }
    endOv.classList.remove('open');
    st.res = null; resetFlight(); phase = 'base';
    ui(); refreshUps(); save();
}

const rankList = $('rankList'), rankMe = $('rankMe'), rankSep = $('rankSep'), rankStatus = $('rankStatus');
function mkRow(parent) {
    const row = document.createElement('div'); row.className = 'rank-row';
    const a = document.createElement('span'), b = document.createElement('span'), c = document.createElement('span');
    a.className = 'rk'; b.className = 'rv'; c.className = 'rm';
    row.append(a, b, c); parent.appendChild(row); return row;
}
const rows = Array.from({ length: 10 }, () => mkRow(rankList)), meRow = mkRow(rankMe);
function setRow(row, rank, value, message, mine) {
    const [a, b, c] = row.children;
    a.textContent = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : String(rank);
    b.textContent = value === null ? '-' : `${fmt(value)} m`;
    c.textContent = message ? `« ${message} »` : '-'; c.title = message || '';
    row.classList.toggle('me', !!mine);
}
function fillRank(list, ok) {
    let found = false;
    for (let i = 0; i < 10; i++) {
        const r = list ? list[i] : null, mine = !!r && rec.isMine(r, st.pid, st.best);
        if (mine) found = true;
        setRow(rows[i], i + 1, r ? r.value : null, r ? r.message : null, mine);
    }
    rankSep.hidden = rankMe.hidden = found;
    if (!found) { setRow(meRow, '-', st.best > 0 ? st.best : null, null, true); }
    rankStatus.textContent = ok === null ? 'Synchronisation...' : ok ? 'À jour (Cloud)' : 'Hors ligne ou indisponible';
}
async function openRank() {
    fillRank(null, null);
    rankOv.classList.add('open');
    await ready;
    if (!(await Promise.race([rec.isOnline(), wait(2500, false)]))) { if (rankOv.classList.contains('open')) fillRank(null, false); return; }
    const t = await Promise.race([rec.loadTop(), wait(5000, null)]);
    if (!rankOv.classList.contains('open')) return;
    if (!t || !t.ok) { fillRank(null, false); return; }
    fillRank(t.rows, true);
}
function closeInfo() { rankOv.classList.remove('open'); rulesOv.classList.remove('open'); shopOv.classList.remove('open'); last = performance.now(); }
$('rankBtn').addEventListener('click', openRank);
$('rulesBtn').addEventListener('click', () => rulesOv.classList.add('open'));
$('rankClose').addEventListener('click', closeInfo);
$('rulesClose').addEventListener('click', closeInfo);
[rankOv, rulesOv].forEach((o) => o.addEventListener('click', (e) => { if (e.target === o) closeInfo(); }));

function applySkin() {
    const m = modelOf(st.equip.plane);
    R.setSkin(m, palOf(m, st.equip.livery));
}

function pvCanvas(m, pal) {
    const c = document.createElement('canvas');
    c.className = 'pvc'; c.width = 208; c.height = 144;
    const g = c.getContext('2d');
    g.scale(2, 2);
    drawPlane(g, m, pal, 52, 38, 34, { yaw: .75, pitch: .22 });
    return c;
}

function renderShop() {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    $('shopCoins').textContent = fmt(st.coins);
    const grid = $('shopGrid'), eq = st.equip[EQ[tab]], cur = modelOf(st.equip.plane);
    grid.textContent = '';
    for (const it of CATS[tab]) {
        const owned = isOwned(st, tab, it), on = eq === it.id;
        const card = document.createElement('div'), box = document.createElement('div'), name = document.createElement('span'), btn = document.createElement('button');
        card.className = 'shop-item' + (on ? ' eq' : '');
        box.className = 'pvbox';
        const m = tab === 'planes' ? modelOf(it.id) : cur;
        box.append(pvCanvas(m, tab === 'planes' ? palOf(m, st.equip.livery) : palOf(m, it.id)));
        name.className = 'shop-name'; name.textContent = it.name;
        btn.className = 'btn-sky' + (on ? ' on' : owned ? ' secondary' : ' gold');
        btn.textContent = on ? 'Équipé' : owned ? 'Équiper' : `🪙 ${fmt(it.price)}`;
        btn.disabled = on;
        btn.addEventListener('click', () => shopAct(it));
        card.append(box, name, btn);
        grid.append(card);
    }
    $('shopMsg').textContent = shopMsg;
}

function shopAct(it) {
    if (!isOwned(st, tab, it)) {
        if (st.coins < it.price) { shopMsg = `Il te manque ${fmt(it.price - st.coins)} pièces.`; renderShop(); return; }
        st.coins -= it.price; st.owned[tab].push(it.id);
        shopMsg = `${it.name} acheté et équipé !`;
    } else shopMsg = `${it.name} équipé.`;
    st.equip[EQ[tab]] = it.id;
    applySkin(); save(); refreshUps(); hud(); renderShop();
}

function openShop() {
    if (phase !== 'base' || frozen()) return;
    shopMsg = ''; renderShop();
    shopOv.classList.add('open');
}

$('shopBtn').addEventListener('click', openShop);
$('coinChip')?.addEventListener('click', openShop);
$('shopClose').addEventListener('click', closeInfo);
$('shopBack').addEventListener('click', closeInfo);
$('shopTabs').addEventListener('click', (e) => {
    const b = e.target.closest('.tab');
    if (!b) return;
    tab = b.dataset.tab; shopMsg = ''; renderShop();
});
shopOv.addEventListener('click', (e) => { if (e.target === shopOv) closeInfo(); });

ups.addEventListener('click', (e) => {
    const b = e.target.closest('.up');
    if (!b || phase !== 'base') return;
    const i = +b.dataset.i, c = cost(i, st.lv[i]);
    if (st.coins < c) return;
    st.coins -= c; st.lv[i]++;
    save(); refreshUps(); hud();
});

stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.ups')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    if (phase === 'base') { ignoreId = e.pointerId; arm(); return; }
    if (phase === 'traction') {
        if (e.pointerId === ignoreId || pull.on) return;
        pull.on = true; pull.id = e.pointerId; pull.y0 = e.clientY; pull.px = 0; pull.ratio = 0;
        return;
    }
    if (phase === 'vol') { hold = true; holdId = e.pointerId; }
});

window.addEventListener('pointermove', (e) => {
    if (!pull.on || e.pointerId !== pull.id) return;
    const mp = R.maxPull(), d = e.clientY - pull.y0;
    pull.ratio = d <= 0 ? 0 : Math.min(1, d / mp);
    pull.px = pull.ratio * mp;
});

function release(e) {
    if (e.pointerId === ignoreId) ignoreId = -1;
    if (pull.on && e.pointerId === pull.id) {
        if (e.type === 'pointerup' && pull.ratio > K.MIN_PULL) doLaunch(); else cancel();
    }
    if (e.pointerId === holdId) { hold = false; holdId = -1; }
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
stage.addEventListener('touchmove', (e) => { if (phase !== 'base') e.preventDefault(); }, { passive: false });
stage.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') { e.preventDefault(); keyHold = true; }
    else if (e.key === 'Escape') { if (frozen()) closeInfo(); else if (phase === 'traction') cancel(); }
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space') keyHold = false; });
window.addEventListener('blur', () => { hold = false; keyHold = false; });
window.addEventListener('resize', R.resize);

$('closeBtn').addEventListener('click', closeEnd);
saveBtn.addEventListener('click', sendWorld);
msgIn.addEventListener('input', () => { if (st.res) st.res.draft = msgIn.value; $('recordCharCounter').textContent = `${msgIn.value.length}/50`; });
msgIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendWorld(); });

off.watch(
    () => { hold = false; keyHold = false; off.stamp(st); save(); },
    () => { last = performance.now(); arrive(); hud(); }
);

function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000; last = now;
    if (!(dt > 0)) dt = 0; else if (dt > K.DT_MAX) dt = K.DT_MAX;
    if ((phase === 'vol' || phase === 'glisse') && !frozen()) {
        const done = step(f, dt, phase === 'vol' && (hold || keyHold));
        if (phase === 'vol' && !f.air) { phase = 'glisse'; ui(); save(); }
        cam = f.x;
        if (done) finish();
        else { auto += dt; if (auto >= 2) { auto = 0; save(); } }
    }
    R.draw(cam, f, pull.px, pull.ratio, now);
    hud();
}

if (!R.init($('cv'))) $('call').firstElementChild.textContent = 'WebGL 2 requis';
applySkin();
if (phase === 'vol' || phase === 'glisse') {
    f.x = st.f.x; f.alt = st.f.alt; f.vx = st.f.vx; f.vy = st.f.vy; f.fuel = st.f.fuel; f.air = phase === 'vol'; f.thr = false; f.gd = 0; cam = f.x;
}
ui(); refreshUps(); hud();
if (phase === 'modale') showEnd();
arrive();
requestAnimationFrame((t) => { last = t; frame(t); });
