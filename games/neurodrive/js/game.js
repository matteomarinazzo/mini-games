// NeuroDrive – game.js : écran de simulation (entraînement, observation, replay). Relie le Worker, l'affichage, la progression et la sauvegarde.
import { $, esc, t, tn, texts, popList, nb, lap, delta, pct, dist, span, open, close, opened, ask, sure, rules, toast, charts, X, netNames, levelText } from './common.js';
import { Store, prefs, lockPilot, uid, HOF_MAX } from './storage.js';
import { applyGeneration, applyRecord, unlock, openTracks } from './progress.js';
import { DT, SPEEDS, PROFILE_IDS, PROFILES, RAY_SETS, EXTRA_INPUTS, VERSION, TRACKS, VEHICLES, STARTER, configId, layersFor, cleanLevels, cleanSetup, SURFACES } from './core/config.js';
import { getTrack } from './core/track.js';
import { Scene, drawNet, K } from './core/render.js';
import { STRIDE } from './core/worker.js';
import { decodeReplay, sampleReplay, planOf } from './core/trainer.js';
import { Brain } from './core/brain.js';

const q = new URLSearchParams(location.search), MODE = ['watch', 'replay'].includes(q.get('mode')) ? q.get('mode') : 'train', TRAIN = MODE === 'train';
const P = prefs.read(), store = new Store();
let data, pilot, scene, worker, host, track, ride, unlockPilot = null, running = false, speed = P.speed, ready = false, leaving = false, about = {}, last = null, gensDone = [], source = null, solo = null, ghost = null, ghostOf = null, replay = null, clock = 0, brainW = null, layers = [], names = [], saveInfo = { at: 0, busy: false, wait: null, bad: false }, pending = [], dirtyHof = new Map(), hold = false, lapsLog = [], sheet = '', fps = 60, slow = 0, saveMs = 0, saveSeq = 0;
const touch = () => innerWidth <= 760 || innerHeight <= 520;

/* ─── Démarrage ─── */
function fatal(title, text, choices = []) { $('load').hidden = true; ask({ title, text, choices: [...choices, { id: 'menu', label: t('menu'), kind: choices.length ? '' : 'primary' }] }).then((c) => { const k = choices.find((x) => x.id === c); if (k && k.run) k.run(); else location.href = 'index.html'; }); }
async function boot() {
    texts(); buildBar(); $('saved').hidden = !TRAIN; document.body.classList.toggle('viewer', !TRAIN); await store.open(); data = await store.load();
    const byId = (id) => data.pilots.find((p) => p.id === id); pilot = byId(q.get('pilot')) || (TRAIN ? byId(P.pilot) || data.pilots[0] : null);
    if (TRAIN) { if (!pilot) { fatal(t('noPilot'), t('noPilotTxt')); return; } await bootTrain(); } else await bootWatch();
}
async function bootTrain() {
    unlockPilot = await lockPilot(pilot.id); if (!unlockPilot) { fatal(t('busyTitle'), t('busyTxt', { name: pilot.name })); return; }
    const found = await store.state(pilot); ride = { vehicle: pilot.vehicle, levels: pilot.levels, setup: pilot.setup };
    if (found.backup) toast(esc(t('fromBackup')), 'warn', 6000); if (!found.state && pilot.stats.gens && pilot.best) toast(esc(t('fromBest')), 'warn', 7000);
    if (found.state && !found.backup && pilot.gen > 1) store.write({ put: { states: [{ ...found.state, id: pilot.id + ':bak' }] } }).then(() => { saveInfo.bak = Date.now(); }, () => { });
    track = getTrack(planOf(pilot, found.state ? found.state.gen : pilot.gen)[found.state && found.state.heat || 0] || pilot.track); layers = layersFor(pilot.rays, pilot.hidden); names = netNames(RAY_SETS[pilot.rays], EXTRA_INPUTS); makeScene();
    loadGhost(); startWorker({ t: 'init', cfg: engineCfg(), state: found.state, speed, auto: P.auto, helpers: helpers() });
    $('hName').textContent = pilot.name; $('hTrack').textContent = track.def.name; if (pilot.rotation) $('hScoreL').textContent = t('scoreHeat');
}
/** Pilote polyvalent : la manche suivante se court sur un autre circuit. */
function setTrack(id) { if (track.id === id) return; track = getTrack(id); $('hTrack').textContent = track.def.name; if (scene) scene.setTrack(track); if (TRAIN) loadGhost(); }
const helpers = () => { const n = navigator.hardwareConcurrency || 2; return n >= 4 && !/[?&]solo/.test(location.search) ? Math.min(4, n - 1) : 0; };
const engineCfg = () => ({ track: pilot.track, rotation: pilot.rotation, vehicle: pilot.vehicle, levels: pilot.levels, setup: pilot.setup, rays: pilot.rays, hidden: pilot.hidden, population: pilot.population, profile: pilot.profile, seed: pilot.seed, laps: P.laps, maxTime: P.maxTime, tune: pilot.tune, from: pilot.best ? pilot.best.brain : null, gen: pilot.gen, fromReach: pilot.best ? (pilot.best.laps || pilot.best.lap ? 1 : pilot.best.reach || 0) : 0 });
function makeScene() {
    scene = new Scene($('view'), track, { quality: autoQuality(), sensors: P.sensors, trails: P.trails, vectors: P.vectors, gates: P.gates, ghost: P.ghost, particles: P.particles, shadows: P.shadows, skids: P.skids, decor: P.decor, values: P.expert });
    scene.cam.zoom = touch() ? 6 : 9; scene.mode(TRAIN ? P.camera === 'best' ? 'best' : 'full' : 'pick'); scene.cam.snap = true; layout(); bindView(); document.fonts && document.fonts.ready.then(() => scene.flush()); requestAnimationFrame(loop);
}
const autoQuality = () => (P.quality !== 'auto' ? P.quality : touch() || (navigator.hardwareConcurrency || 4) < 4 ? 'medium' : 'high');

/* ─── Worker ─── */
function startWorker(init) {
    const on = (m) => { try { receive(m); } catch (e) { console.error(e); } };
    const fallback = async () => { const { Host } = await import('./core/worker.js'); host = new Host((m) => on(m), 7); worker = { postMessage: (m) => host.receive(m), terminate() { host.receive({ t: 'stop' }); } }; init.helpers = 0; worker.postMessage(init); toast(esc(t('noWorker')), 'warn', 6000); };
    try {
        worker = new Worker(new URL('./core/worker.js', import.meta.url), { type: 'module' }); let alive = false;
        worker.onmessage = (e) => { alive = true; on(e.data); }; worker.onerror = (e) => { e.preventDefault(); if (alive) { running = false; fatal(t('engineStop'), t('engineStopTxt'), [{ id: 'again', label: t('reload'), kind: 'primary', run: () => location.reload() }]); } else fallback(); };
        worker.postMessage(init);
    } catch { fallback(); }
}
const tell = (m, tr) => worker && worker.postMessage(m, tr);
function receive(m) {
    if (m.t === 'frame') { setTrack(m.track); const b = scene.push(m); if (b) tell({ t: 'buffer', b }, [b.buffer]); last = m; if (m.detail) brainW = m.detail.w || brainW; return; }
    if (m.t === 'ready') { about = m; ready = true; $('load').hidden = true; select(TRAIN ? -1 : 0); play(true); if (TRAIN && !P.tutorial) toast(esc(t('firstRun')), '', 7000); return; }
    if (m.t === 'gens') { gens(m); return; }
    if (m.t === 'state') { commit(m); return; }
    if (m.t === 'error') { if (m.code === 'state') { fatal(t('badState'), t('badStateTxt'), [{ id: 'best', label: t('badStateGo'), kind: 'primary', run: async () => { await store.write({ del: { states: [pilot.id] } }); location.reload(); } }]); } else fatal(t('engineStop'), t('engineStopTxt') + ' (' + m.detail + ')', [{ id: 'again', label: t('reload'), kind: 'primary', run: () => location.reload() }]); }
}
function play(on) { running = on; if (MODE !== 'replay') tell({ t: 'play', run: on }); }
function setSpeed(v) {
    speed = v; if (MODE !== 'replay') tell({ t: 'speed', v });
    document.querySelectorAll('#bar [data-speed]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.speed === v)); $('speedNow').textContent = v ? '×' + v : 'MAX';
    const max = v === 0; $('maxView').hidden = !max; $('side').hidden = $('sideLeft').hidden = max; if (!max) layout(); if (max) { scene.clear(); maxPanel(); } else if (scene.cam.mode === 'full') scene.cam.snap = true;
}

/* ─── Générations : gains, records, bilan ─── */
function gens(m) {
    about = { ...about, ...m.now }; hold = m.hold; const gains = []; let rec = null;
    for (const g of m.list) {
        const ev = (p) => applyGeneration(p, null, g); pending.push(ev); gains.push(...applyGeneration(data.profile, pilot, g)); gensDone.push(performance.now());
        if (g.bestEntry) pilot.best = keep(g.bestEntry); if (g.genBest) pilot.genBest = keep(g.genBest); for (const r of g.records) { rec = r; newRecord(r, g, gains); }
    }
    while (gensDone.length > 400 || (gensDone.length && performance.now() - gensDone[0] > 60000)) gensDone.shift();
    const g = m.list[m.list.length - 1]; scene.select(-1); if (scene.cam.mode === 'pick') setCam('best'); bilan(g, m.list.length); rewards(gains); if (speed === 0) maxPanel(); if (P.stats) statPanel(g); lastGen = g;
    if (rec && P.pauseRecord) { play(false); openPause(t('pausedRecord', { lap: lap(rec.lap) })); }
    save(rec ? 'record' : 'gen');
}
let lastGen = null;
const pilotCfg = (id = track.id) => ({ track: id, vehicle: pilot.vehicle, levels: pilot.levels, setup: pilot.setup });
const keep = (e) => ({ ...e, config: configId(pilotCfg(pilot.track)), levels: { ...pilot.levels }, setup: { ...pilot.setup }, vehicle: pilot.vehicle, track: pilot.track, physics: VERSION.physics, at: Date.now() });
/** Un record de tour rejoint le Hall of Fame. L'entrée d'une même configuration n'est remplacée que par un temps meilleur. */
function newRecord(r, g, gains) {
    const cfg = pilotCfg(r.track); pending.push((p) => { applyRecord(p, { ...pilot, marks: {} }, r); }); if (!applyRecord(data.profile, pilot, r)) return;
    const id = pilot.id + '|' + configId(cfg), old = data.hof.find((h) => h.id === id); if (old && old.lap && old.lap <= r.lap) return;
    const e = { id, auto: true, locked: old ? old.locked : false, pilot: pilot.id, name: pilot.name, rays: pilot.rays, hidden: pilot.hidden, profile: pilot.profile, population: g.n, ...cfg, levels: { ...pilot.levels }, setup: { ...pilot.setup }, config: configId(cfg), physics: VERSION.physics, at: Date.now(), gen: g.gen, fit: r.fit, lap: r.lap, laps: r.laps, hits: r.hits, brain: r.brain, replay: r.replay, car: (({ name, main, second, number }) => ({ name, main, second, number }))(data.profile.cars[pilot.vehicle]) };
    data.hof = data.hof.filter((h) => h.id !== id); data.hof.unshift(e); dirtyHof.set(id, e); pending.push((p) => { unlock(p, 'hall'); }); unlock(data.profile, 'hall', gains); if (r.track === track.id) loadGhost();
}
function rewards(list) {
    if (!P.notify || !list.length) return; const label = (e) => (e.type === 'ach' ? t('gotAch', { name: t('a_' + e.id) }) : e.type === 'goal' ? t('gotGoal', { name: goalName(e) }) : e.type === 'gates' ? tn('gotGates', e.n) : e.type === 'record' ? t('gotRecord') : t('gotPersonal'));
    for (const e of list) if (e.type === 'track') toast(`<b>${esc(t('gotTrack', { name: TRACKS[e.id].name }))}</b>`, 'good', 9000);
    const show = list.filter((e) => e.nc || e.type === 'ach'); const rows = show.slice(-3); if (show.length > 3) toast(`<span class="nc">+${nb(show.slice(0, -3).reduce((a, e) => a + e.nc, 0))} NC</span>${esc(t('gotMore', { n: show.length - 3 }))}`, 'good');
    for (const e of rows) toast(`<span class="nc">+${nb(e.nc)} NC</span>${esc(label(e))}`, 'good', 4600);
}
const goalName = (e) => t('g_' + e.id, { n: nb(e.n || 0) }) + (e.track ? ', ' + TRACKS[e.track].name : '');
const why = (code) => t('out_' + code);
function bilan(g, n) {
    const e = $('bilan'); if (speed === 0) { e.hidden = true; return; }
    e.hidden = false; e.innerHTML = `<b>${esc(n > 1 ? t('gensOver', { n, gen: nb(g.gen) }) : t('genOver', { gen: nb(g.gen) }))}</b> ${esc(t('end_' + g.limit))}<small>${esc(g.rotation ? t('genHeats', { list: g.heats.map((h) => TRACKS[h.track].name + ' ' + (h.done ? h.done + '/' + g.n : pct(Math.min(.99, h.reach)))).join(', ') }) : g.done ? tn('genLaps', g.done, { of: g.n, lap: lap(g.bestLap) }) : t('genReach', { p: pct(Math.min(.99, g.reach)) }))}${g.newBest ? ' ' + esc(t('genBest')) : ''}</small>${hold ? `<button class="btn primary slim" id="nextGen">${esc(t('nextGen'))}</button>` : ''}`;
    if (hold) $('nextGen').onclick = () => { hold = false; e.hidden = true; tell({ t: 'next' }); }; clearTimeout(bilan.t); if (!hold) bilan.t = setTimeout(() => { e.hidden = true; }, speed >= 10 ? 1600 : 4600);
}

/* ─── Sauvegarde ─── regroupée, une seule transaction, jamais deux à la fois. */
function save(reason) {
    if (!TRAIN || !ready || leaving === 'done') return Promise.resolve(false); const now = performance.now(), urgent = ['quit', 'hidden', 'pause', 'manual', 'config'].includes(reason);
    if (!urgent && now - saveInfo.at < (speed === 0 ? 5000 : 1200)) return Promise.resolve(false);
    if (saveInfo.busy) { saveInfo.again = saveInfo.again || urgent; return saveInfo.promise; }
    saveInfo.busy = true; saveInfo.from = saveInfo.at = now; setTimeout(savedLabel, 260); const id = ++saveSeq; saveInfo.promise = new Promise((ok) => { saveInfo.done = ok; tell({ t: 'save', id }); saveInfo.guard = setTimeout(() => { if (saveInfo.busy && id === saveSeq) { saveInfo.busy = false; saveSeq++; saveInfo.done(false); } }, 6000); }); return saveInfo.promise;
}
async function commit(m) {
    if (m.id !== saveSeq || !saveInfo.busy) return; clearTimeout(saveInfo.guard); const t0 = performance.now(), hof = [...dirtyHof.values()], events = pending; dirtyHof = new Map(); pending = []; let ok = true;
    m.state.id = pilot.id; m.state.at = Date.now(); pilot.gen = m.state.gen; const put = { pilots: [structuredClone(pilot)], hof, states: [m.state] }; if (Date.now() - (saveInfo.bak || 0) > 120000) { saveInfo.bak = Date.now(); put.states.push({ ...m.state, id: pilot.id + ':bak' }); }
    try {
        await store.write({ put }, (saved) => { if (saved && saved.stats && saved.rev !== data.profile.rev) { for (const f of events) f(saved); saved.rev++; data.profile = saved; return structuredClone(saved); } data.profile.rev++; return structuredClone(data.profile); });
        saveInfo.bad = false; saveInfo.last = Date.now();
    } catch (e) { ok = false; pending = events.concat(pending); for (const h of hof) if (!dirtyHof.has(h.id)) dirtyHof.set(h.id, h); if (!saveInfo.bad) toast(esc(t(e && e.name === 'QuotaExceededError' ? 'saveQuota' : 'saveFail')), 'warn', 8000); saveInfo.bad = true; console.warn('NeuroDrive : sauvegarde', e); }
    saveMs = performance.now() - t0; saveInfo.busy = false; savedLabel(); const again = saveInfo.again; saveInfo.again = false; saveInfo.done(ok); if (again && ok) save('manual');
}
function savedLabel() { const e = $('saved'); if (!TRAIN) { e.hidden = true; return; } e.classList.toggle('bad', !!saveInfo.bad || !!store.issue); e.textContent = store.issue ? t('saveNone') : saveInfo.busy && performance.now() - saveInfo.from > 250 ? t('savingNow') : saveInfo.bad ? t('saveBad') : saveInfo.last ? (Date.now() - saveInfo.last < 4000 ? t('savedNow') : t('savedAgo', { t: span((Date.now() - saveInfo.last) / 1000) })) : t('savedNot'); }
async function quit() { if (leaving) return; leaving = true; play(false); $('load').hidden = false; $('load').firstElementChild.textContent = t('saving'); await Promise.race([save('quit'), new Promise((r) => setTimeout(r, 4000))]); if (saveInfo.busy) await Promise.race([saveInfo.promise, new Promise((r) => setTimeout(r, 2500))]); leaving = 'done'; if (worker) { tell({ t: 'stop' }); setTimeout(() => worker.terminate(), 60); } if (unlockPilot) unlockPilot(); setTimeout(() => { location.href = 'index.html' + (TRAIN ? '' : '#watch'); }, 90); }

/* ─── Observation et replay ─── */
function sources() {
    const list = []; for (const p of data.pilots) { if (p.best) list.push({ id: 'best:' + p.id, label: t('srcBest', { name: p.name }), pilot: p, entry: p.best, rays: p.rays, hidden: p.hidden }); if (p.genBest) list.push({ id: 'gen:' + p.id, label: t('srcGen', { name: p.name, gen: nb(p.genBest.gen) }), pilot: p, entry: p.genBest, rays: p.rays, hidden: p.hidden }); }
    for (const h of data.hof) list.push({ id: 'hof:' + h.id, label: t('srcHof', { name: h.title || h.name, lap: lap(h.lap) }), pilot: data.pilots.find((p) => p.id === h.pilot), entry: h, rays: h.rays, hidden: h.hidden, hof: h }); return list;
}
async function bootWatch() {
    const list = sources(); source = list.find((s) => s.id === q.get('src')) || list.find((s) => pilot && s.pilot === pilot) || list[0]; if (!source) { fatal(t('noBrain'), t('noBrainTxt')); return; }
    if (MODE === 'replay' && !(source.hof && source.hof.replay)) { source = list.find((s) => s.hof && s.hof.replay); if (!source) { fatal(t('noReplay'), t('noReplayTxt')); return; } }
    const e = source.entry, want = q.get('track'); track = getTrack(MODE === 'watch' && TRACKS[want] ? want : e.track || 'training-oval'); ride = MODE === 'replay' ? { vehicle: e.vehicle, levels: e.levels, setup: e.setup } : watchRide(e); makeScene(); $('hGenL').textContent = t('lapN'); $('hCarsL').textContent = t('generation'); $('hName').textContent = source.hof ? source.hof.name : source.pilot.name; $('hTrack').textContent = track.def.name; $('hCars').textContent = nb(e.gen);
    layers = layersFor(source.rays, source.hidden); names = netNames(RAY_SETS[source.rays], EXTRA_INPUTS); brainW = Brain.fromJSON(e.brain).w; if (speed > 10) speed = 1; loadGhost();
    if (MODE === 'replay') { replay = decodeReplay(source.hof.replay); clock = replay.offset; ready = true; $('load').hidden = true; setSpeed([1, 2, 5].includes(speed) ? speed : 1); scene.follow = sampleReplay(replay, clock); running = true; openPanels(); return; }
    startWorker({ t: 'init', watch: { track: track.id, ...ride, rays: source.rays, brains: [e.brain] }, speed, helpers: 0 });
}
/** Meilleur tour connu du cerveau, seulement si on l'observe sur le circuit où il l'a réalisé. */
const homeLap = () => ((source.entry.track || track.id) === track.id ? source.entry.lap : 0);
/** Voiture observée : celle du cerveau, ou une voiture du garage telle qu'elle est montée. */
function watchRide(e) { const c = data.profile.cars[q.get('car')]; if (c && c.own) return { vehicle: q.get('car'), levels: { ...c.levels }, setup: { ...c.setup } }; const o = e.vehicle ? e : source.pilot || {}; return { vehicle: o.vehicle || STARTER, levels: cleanLevels(o.levels), setup: cleanSetup(o.setup) }; }
/** Fantôme : record enregistré le plus pertinent (même configuration d'abord). */
function loadGhost() {
    const want = q.get('ghost'), cfg = configId({ track: track.id, ...ride }), list = data.hof.filter((h) => h.replay && h.track === track.id && !(MODE === 'replay' && source.hof === h)), pickOne = want === 'none' ? null : list.find((h) => h.id === want) || list.filter((h) => TRAIN ? h.pilot === pilot.id && h.config === cfg : h.config === cfg).sort((a, b) => a.lap - b.lap)[0] || (TRAIN ? null : list.slice().sort((a, b) => a.lap - b.lap)[0]);
    ghostOf = pickOne || null; try { ghost = pickOne ? decodeReplay(pickOne.replay) : null; } catch { ghost = ghostOf = null; }
}

/* ─── Boucle d'affichage ─── */
let prevT = 0, hudT = 0, secT = 0;
function loop(now) {
    requestAnimationFrame(loop); const dt = Math.min(.1, (now - prevT) / 1000 || 0); prevT = now; if (dt) fps += (1 / dt - fps) * .05;
    if (document.hidden || !scene) return; const f = scene.cur, i = f ? focus(f) : -1;
    if (MODE === 'replay' && replay) { if (running) clock += dt * speed; if (clock > replay.time) { clock = replay.offset; } solo = sampleReplay(replay, clock, solo || {}); scene.follow = scene.cam.mode === 'full' || scene.cam.mode === 'free' ? null : { x: solo.x + Math.cos(solo.a) * solo.v * .3, y: solo.y + Math.sin(solo.a) * solo.v * .3 }; }
    let g = null; if (ghost && P.ghost) { const at = MODE === 'replay' ? clock : i >= 0 && f.b[i * STRIDE + K.passed] > 0 ? f.clock - f.b[i * STRIDE + K.lapStart] : -1; if (at >= 0 && at <= ghost.time && (MODE === 'replay' || f.b[i * STRIDE + K.state] === 0)) g = sampleReplay(ghost, at, loop.g || (loop.g = {})); }
    const car = data.profile.cars[ride.vehicle];
    if (speed !== 0 || !TRAIN) scene.draw(now, { vehicle: ride.vehicle, ghostCar: ghostOf ? ghostOf.vehicle : ride.vehicle, car: !TRAIN && source.hof && source.hof.car && source.hof.vehicle === ride.vehicle ? source.hof.car : car, watch: !TRAIN, bestFirst: TRAIN && about.best, few: speed >= 50, ghost: g, replay: MODE === 'replay' ? replay : ghost, solo: MODE === 'replay' ? solo : null });
    if (now - hudT > (speed === 0 ? 260 : 110)) { hudT = now; hud(f, i); }
    if (now - secT > 1000) { secT = now; second(); }
}
/** Voiture suivie : la sélection, sinon la mieux classée encore en piste (avec un peu d'inertie pour éviter les sauts). */
function focus(f) {
    let best = -1, bf = -1; for (let i = 0; i < f.n; i++) { const o = i * STRIDE; if (f.b[o + K.state] === 0 && f.b[o + K.fit] > bf) { bf = f.b[o + K.fit]; best = i; } }
    const cur = scene.lead; if (cur >= 0 && cur < f.n && f.b[cur * STRIDE + K.state] === 0 && best >= 0 && bf < f.b[cur * STRIDE + K.fit] * 1.04 + 4) best = cur; if (best < 0) best = cur >= 0 && cur < f.n ? cur : 0;
    if (scene.lead !== best) { scene.lead = best; if (scene.pick < 0) wantDetail(); } return scene.pick >= 0 && scene.pick < f.n ? scene.pick : best;
}
function select(i) { scene.select(i); wantDetail(); }
let asked = '';
function wantDetail() { const i = scene.pick >= 0 ? scene.pick : scene.lead, on = (P.net || P.sensors || P.telemetry) && speed !== 0; const k = i + ':' + on; if (k === asked) return; asked = k; if (MODE !== 'replay') tell({ t: 'pick', i, detail: on }); }
function second() {
    if (TRAIN) { savedLabel(); if (running && ready) { const e = (p) => { p.stats.playTime++; p.stats.trainTime++; }; e(data.profile); pilot.stats.realTime++; pending.push(e); if (performance.now() - saveInfo.at > 15000) save('timer'); } if (pending.length > 5000) pending = pending.slice(-5000); }
    if (P.debug && scene) { $('debug').hidden = false; const p = last && last.perf || {}; $('debug').textContent = `FPS ${fps.toFixed(0)}   UPS ${nb(p.ups || 0)}\n${t('dRender')} ${scene.cost.toFixed(1)} ms\n${t('dEngine')} ${nb((p.load || 0) * 100)} %  ×${nb(p.rate || 0, 1)}\n${t('dCars')} ${nb(p.cars || 0)}/s\n${t('dRays')} ${nb(p.casts || 0)}/s\n${t('dGens')} ${gpm()}\nWorkers ${1 + (p.helpers || 0)}\n${t('dSave')} ${saveMs.toFixed(0)} ms`; } else $('debug').hidden = true;
    if (P.quality === 'auto' && running && speed !== 0 && !document.hidden) { slow = fps < 34 ? slow + 1 : Math.max(0, slow - 1); if (slow > 5) { slow = 0; const next = { high: 'medium', medium: 'low' }[scene.level]; if (next) scene.setQuality(next); } }
}
const gpm = () => { if (gensDone.length < 2) return nb(gensDone.length); const s = (performance.now() - gensDone[0]) / 1000; return nb((gensDone.length - 1) / Math.max(1, s) * 60); };

/* ─── HUD et panneaux ─── */
/** Meilleur score de la génération en cours. */
const genTop = (f) => { let m = 0; for (let k = 0; k < f.n; k++) m = Math.max(m, f.b[k * STRIDE + K.fit]); return m; };
const clockText = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function hud(f, i) {
    if (MODE === 'replay') { $('hGen').textContent = '–'; $('hTime').textContent = lap(clock); $('hBest').textContent = lap(replay.time); telemetryReplay(); return; }
    if (!f) return; const o = i * STRIDE, b = f.b; $('hTime').textContent = clockText(f.clock);
    if (TRAIN) { $('hGen').textContent = nb(f.gen); $('hBest').textContent = lap(f.lapBest || about.lapBest); $('hScore').textContent = nb(genTop(f)) + (pilot.rotation ? '' : ' / ' + (about.best ? nb(about.best.fit) : '–')); $('hProg').textContent = pct(Math.min(1, b[o + K.best] / track.length)); if (f.heats > 1) $('hTrack').textContent = track.def.name + ' ' + (f.heat + 1) + '/' + f.heats; $('hCars').textContent = speed === 0 ? nb(f.n) : f.alive + '/' + f.n; let n = 0; for (let k = 0; k < f.n; k++) n += b[k * STRIDE + K.laps]; $('hLaps').textContent = nb(n); }
    else { $('hGen').textContent = nb(b[o + K.laps] + 1); $('hBest').textContent = lap(b[o + K.bestLap] || homeLap()); $('hLaps').textContent = nb(b[o + K.laps]); watchLaps(b, o); }
    if (speed === 0) { maxPanel(); return; } if (P.telemetry) telemetry(f, i); if (P.net && scene.detail) { if (TRAIN && scene.detail.i !== i) return; drawNet($('netView'), scene.detail, brainW, layers, names, P.netLevel); }
}
const gauge = (label, id, c) => `<div class="gauge" id="${id}" style="--c:${c}"><span>${esc(label)}</span><i></i><b></b></div>`;
function openPanels() {
    const tele = $('tele'), net = $('net'), st = $('stats'), one = touch(), show = (k) => (one ? sheet === k : P[k === 'tele' ? 'telemetry' : k]); tele.hidden = !show('tele'); net.hidden = !show('net') || MODE === 'replay'; st.hidden = !show('stats');
    const x = (k) => `<button class="x" data-hide="${k}" aria-label="${esc(t('close'))}">${X}</button>`;
    if (!tele.dataset.ok) { tele.dataset.ok = 1; tele.innerHTML = `${x('tele')}<h2 id="tName"></h2><div class="speed"><b id="tV">0</b><span>km/h</span><em id="tG"></em></div>${gauge(t('throttle'), 'gT', 'var(--green)')}${gauge(t('brake'), 'gB', 'var(--orange)')}${gauge(t('steering'), 'gS', 'var(--cyan)')}<dl class="kv" id="tKv"></dl><div class="laps" id="tLaps"></div>`; }
    if (!net.dataset.ok) { net.dataset.ok = 1; net.innerHTML = `${x('net')}<h2>${esc(t('netTitle'))}</h2><div class="seg"><button data-net="simple">${esc(t('simple'))}</button><button data-net="full">${esc(t('detailed'))}</button></div><canvas id="netView"></canvas><p class="note">${esc(t('netNote'))}</p>`; }
    net.classList.toggle('full', P.netLevel === 'full'); net.querySelectorAll('[data-net]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.net === P.netLevel));
    document.querySelectorAll('#bar [data-pref]').forEach((b) => b.setAttribute('aria-pressed', !!P[b.dataset.pref])); if (!st.hidden) statPanel(lastGen); asked = ''; if (scene) { layout(); wantDetail(); }
}
function layout() { if (TRAIN) $('hGenL').textContent = t(innerWidth < 480 ? 'genShort' : 'generation'); const wide = !touch(), side = wide && [...$('side').children].some((c) => !c.hidden) && !$('side').hidden, left = wide && !$('stats').hidden && !$('sideLeft').hidden; document.body.classList.toggle('leftOpen', left); scene.pad = { l: left ? 330 : 0, r: side ? 330 : 0, t: 0, b: wide ? 66 : 68 }; scene.resize(); }
const setGauge = (id, v, text, mid) => { const e = $(id); e.style.setProperty('--o', mid ? '50%' : '0'); e.style.setProperty('--v', mid ? v / 2 : v); e.lastElementChild.textContent = text; };
function telemetry(f, i) {
    const b = f.b, o = i * STRIDE, d = scene.detail, at = d && d.i === i ? d : null; if ($('tele').hidden) return; const st = b[o + K.state], from = at && at.from;
    $('tName').textContent = TRAIN ? t(scene.pick >= 0 ? 'carPicked' : 'carLead', { n: i + 1 }) : source.label; $('tV').textContent = nb(Math.max(0, b[o + K.vx]) * 3.6); $('tG').textContent = st ? '' : t('gear', { n: b[o + K.gear] });
    setGauge('gT', b[o + K.thr], nb(b[o + K.thr] * 100)); setGauge('gB', b[o + K.brk], nb(b[o + K.brk] * 100)); const s = at ? at.out[2] : 0; setGauge('gS', s, (s > 0 ? '+' : s < 0 ? '−' : '') + nb(Math.abs(s) * 100), true);
    const rows = [...(TRAIN ? [[t('branchL'), esc(pilot.name)]] : []), [t('car'), esc(VEHICLES[ride.vehicle].name + ' ' + levelText(ride))], [t('state'), st ? why(st) : t('onTrack')], [t('surface'), t('s_' + SURFACES[b[o + K.surf]].id)], [t('progress'), pct(b[o + K.best] / track.length)], [t('fitness'), nb(b[o + K.fit])], [t('hits'), nb(b[o + K.hits])]];
    if (P.expert || !TRAIN) rows.push([t('distance'), dist(b[o + K.dist])]); if (b[o + K.passed] > 0 && !st) { const now = f.clock - b[o + K.lapStart], k = b[o + K.gate] - 1; rows.push([t('lapTime'), lap(now)]); if (ghost && k > 0 && ghost.splits[k - 1]) { const e = b[o + K.gateAt] - ghost.splits[k - 1]; rows.push([t('gap'), `<span class="${e < .005 ? 'up' : 'down'}">${delta(Math.abs(e) < .005 ? 0 : e)} s</span>`]); } }
    if (TRAIN && at) { rows.push([t('brainId'), '#' + at.id], [t('origin'), t('from_' + from)]); if (at.parents.length && from === 'child') rows.push([t('parents'), at.parents.map((p) => '#' + p).join(' × ')]); }
    $('tKv').innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('');
}
function telemetryReplay() { if ($('tele').hidden || !solo) return; $('tName').textContent = t('replayOf', { name: source.hof.name }); $('tV').textContent = nb(Math.max(0, solo.v) * 3.6); setGauge('gT', solo.thr, nb(solo.thr * 100)); setGauge('gB', solo.brk, nb(solo.brk * 100)); setGauge('gS', solo.steer, (solo.steer > .005 ? '+' : solo.steer < -.005 ? '−' : '') + nb(Math.abs(solo.steer) * 100), true); const rows = [[t('lapTime'), lap(replay.time)], [t('generation'), nb(source.hof.gen)], [t('car'), esc(VEHICLES[ride.vehicle].name + ' ' + levelText(source.hof))]]; if (ghost) rows.push([t('ghost'), esc(ghostOf.name) + ' ' + lap(ghost.time)]); $('tKv').innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join(''); const k = replay.splits.filter((s) => s <= clock).length; $('tLaps').innerHTML = thirds(replay).map((n, i) => (n < k ? sector(i + 1, n) : '')).join(''); }
/** Portes situées au tiers et aux deux tiers du tour. */
const thirds = (r) => { const g = r.splits.length + 1; return [Math.round(g / 3) - 1, Math.round(g * 2 / 3) - 1]; };
const sector = (i, n, v = replay.splits[n]) => `<div><span>${esc(t('sector', { n: i }))}</span><b>${lap(v)}</b>${ghost ? `<span class="${v <= ghost.splits[n] ? 'up' : 'down'}">${delta(v - ghost.splits[n])}</span>` : ''}</div>`;
function watchLaps(b, o) { const n = b[o + K.laps]; if (n < lapsLog.length) lapsLog = []; if (n > lapsLog.length && b[o + K.lapTime]) { lapsLog.push(b[o + K.lapTime]); const ref = ghost ? ghost.time : homeLap(); $('tLaps').innerHTML = lapsLog.map((v, k) => `<div><span>${esc(t('lapK', { n: k + 1 }))}</span><b>${lap(v)}</b>${ref ? `<span class="${v <= ref + 5e-4 ? 'up' : 'down'}">${delta(v - ref)}</span>` : ''}</div>`).slice(-5).join(''); } }
function statPanel(g) {
    const e = $('stats'); if (e.hidden) return; if (!e.dataset.ok) { e.dataset.ok = 1; e.innerHTML = `<button class="x" data-hide="stats" aria-label="${esc(t('close'))}">${X}</button><h2>${esc(t('stats'))}</h2><div id="sCharts"></div><dl class="kv" id="sWhy"></dl>`; }
    const h = TRAIN ? pilot.history : source.pilot ? source.pilot.history : []; charts($('sCharts'), h, pilot && pilot.rotation ? ['fit', 'rate', 'div'] : ['fit', 'lap', 'rate', 'div']);
    $('sWhy').innerHTML = g ? `<dt><strong>${esc(t('whyOut', { gen: nb(g.gen) }))}</strong></dt><dd></dd>` + Object.entries(g.why).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<dt>${esc(why(k))}</dt><dd>${n}</dd>`).join('') : '';
}
function maxPanel() {
    if ($('maxView').hidden) return; const p = last && last.perf || {}, s = pilot.stats; $('maxTitle').textContent = t('maxTitle', { name: pilot.name }); $('maxText').textContent = t('maxOn', { track: pilot.rotation ? pilot.rotation.ids.map((id) => TRACKS[id].name).join(', ') : track.def.name, car: VEHICLES[pilot.vehicle].name + ' ' + levelText(pilot) }) + ' ' + t('maxText');
    const rows = [[t('generation'), nb(about.gen || pilot.gen)], [t('perMin'), gpm()], [t('carsSim'), nb((p.cars || 0) * DT) + ' s'], [t('carsOn'), last ? nb(last.flying ? last.n : last.alive) + '/' + nb(last.n) : '–'], [t('bestFit'), nb(about.best ? about.best.fit : 0)], [t('bestLap'), lap(last && last.lapBest || about.lapBest)], [t('rate'), pct(s.rate)], [t('lapsDone'), nb(s.laps)]];
    $('maxList').innerHTML = rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join(''); const now = performance.now(); if (now - (maxPanel.at || 0) > 1200) { maxPanel.at = now; charts($('maxChart'), pilot.history, ['fit']); }
}

/* ─── Commandes ─── */
function buildBar() {
    const sp = MODE === 'replay' ? [1, 2, 5] : TRAIN ? SPEEDS : [1, 2, 5, 10], cams = [['full', 'camFull'], ['best', 'camBest'], ...(TRAIN ? [['pick', 'camPick']] : [])], chips = [...(MODE === 'replay' ? [] : [['sensors', 'sensors']]), ['trails', 'trails'], ['ghost', 'ghost']], panels = [['telemetry', 'tele'], ...(MODE === 'replay' ? [] : [['net', 'netShort']]), ['stats', 'stats']];
    $('bar').innerHTML = `<div class="seg kindSpeed" role="group" aria-label="${esc(t('speedSim'))}">${sp.map((v) => `<button data-speed="${v}">${v ? '×' + v : 'MAX'}</button>`).join('')}</div><hr><div class="seg kindView" role="group" aria-label="${esc(t('camera'))}">${cams.map(([k, l]) => `<button data-cam="${k}">${esc(t(l))}</button>`).join('')}</div><hr>${chips.map(([k, l]) => `<button class="chip kindView" data-pref="${k}">${esc(t(l))}</button>`).join('')}<hr class="wide">${touch() ? '' : panels.map(([k, l]) => `<button class="chip" data-pref="${k}">${esc(t(l === 'tele' ? 'telemetry' : l))}</button>`).join('')}${TRAIN ? '' : `<hr><button class="chip kindView" id="srcBtn">${esc(t('chooseBrain'))}</button>`}`;
    $('tabs').innerHTML = [['speed', t('tabSpeed')], ['view', t('tabView')], ['tele', t('tabTele')], ...(MODE === 'replay' ? [] : [['net', t('netShort')]]), ['stats', t('tabStats')]].map(([k, l]) => `<button data-tab="${k}" aria-pressed="false">${esc(l)}</button>`).join('');
    const s = $('srcBtn'); if (s) s.onclick = chooseSource;
}
function setCam(m) { if (m === 'pick' && scene.pick < 0) { toast(esc(t('pickHint'))); select(scene.lead); } scene.mode(m); if (m === 'full' || m === 'best') prefs.patch({ camera: P.camera = m }); camState(); }
const camState = () => document.querySelectorAll('#bar [data-cam]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.cam === scene.cam.mode || (!TRAIN && b.dataset.cam === 'best' && scene.cam.mode === 'pick')));
function setPref(k, v) { P[k] = v; prefs.patch({ [k]: v }); if (['sensors', 'trails', 'ghost', 'vectors', 'gates', 'particles', 'shadows', 'skids', 'decor'].includes(k)) scene.set({ [k]: v }); if (k === 'expert') scene.set({ values: v }); if (k === 'quality') scene.setQuality(autoQuality()); openPanels(); }
$('bar').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || !scene) return; if ('speed' in b.dataset) { setSpeed(+b.dataset.speed); wantDetail(); } else if (b.dataset.cam) setCam(MODE === 'replay' || (!TRAIN && b.dataset.cam === 'best') ? (b.dataset.cam === 'full' ? 'full' : 'pick') : b.dataset.cam); else if (b.dataset.pref) setPref(b.dataset.pref, !P[b.dataset.pref]); });
$('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b && scene) tab(sheet === b.dataset.tab ? '' : b.dataset.tab); });
function tab(k) { sheet = k; $('tabs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === k)); const bar = $('bar'); bar.classList.toggle('show', k === 'speed' || k === 'view'); bar.classList.toggle('speedTab', k === 'speed'); bar.classList.toggle('viewTab', k === 'view'); P.telemetry = k === 'tele' || (!touch() && prefs.read().telemetry); P.net = k === 'net' || (!touch() && prefs.read().net); P.stats = k === 'stats' || (!touch() && prefs.read().stats); openPanels(); }
for (const s of ['side', 'sideLeft']) $(s).addEventListener('click', (e) => { const h = e.target.closest('[data-hide]'), n = e.target.closest('[data-net]'); if (h) { if (touch()) tab(''); else setPref(h.dataset.hide === 'tele' ? 'telemetry' : h.dataset.hide, false); } if (n) { P.netLevel = n.dataset.net; prefs.patch({ netLevel: P.netLevel }); openPanels(); } });
$('speedNow').onclick = () => tab(sheet === 'speed' ? '' : 'speed'); $('maxBack').onclick = () => { setSpeed(2); openPanels(); };
$('backBtn').onclick = quit; $('menuBtn').onclick = quit; $('pauseBtn').onclick = () => openPause(); $('resumeBtn').onclick = () => close('pauseOverlay'); $('saveBtn').onclick = async () => { const ok = await save('manual'); $('pauseInfo').textContent = t(ok ? 'savedNow' : 'saveBad'); };
$('rulesBtn').onclick = () => { rules(); }; $('quickBtn').onclick = () => quick();
let wasRunning = false;
function openPause(text) { if (!ready || opened()) return; $('pauseInfo').textContent = text || t(TRAIN ? 'pauseTxt' : 'pauseWatch'); $('saveBtn').hidden = !TRAIN; $('restartBtn').textContent = t('restart'); open('pauseOverlay'); }
document.addEventListener('nd:open', () => { if (running) { wasRunning = true; play(false); if (TRAIN && ready) save('pause'); } });
document.addEventListener('nd:close', () => { if (!opened() && wasRunning && !leaving) { wasRunning = false; play(true); } });
$('restartBtn').onclick = async () => {
    if (!TRAIN) { close('pauseOverlay'); lapsLog = []; $('tLaps') && ($('tLaps').innerHTML = ''); if (MODE === 'replay') clock = replay.offset; else tell({ t: 'restart' }); return; }
    const c = await ask({ title: t('restart'), html: `<p>${esc(t('restartTxt'))}</p>`, choices: [{ id: 'gen', label: t('restartGen'), kind: 'primary' }, { id: 'all', label: t('restartAll'), kind: 'danger' }, { id: 'no', label: t('cancel') }] });
    if (c === 'gen') { close('pauseOverlay'); scene.clear(); tell({ t: 'restart' }); }
    if (c === 'all' && await sure(t('restartAll'), t('restartAllTxt', { name: pilot.name }), t('restartAllGo'))) { close('pauseOverlay'); await resetTraining(); }
};
/** Nouvel entraînement : la population repart de zéro, les records et le meilleur cerveau restent dans le Hall of Fame. */
async function resetTraining() {
    if (pilot.best && !data.hof.some((h) => h.pilot === pilot.id && h.lap && h.lap <= (pilot.best.lap || 1e9)) && data.hof.length < HOF_MAX) { const e = { ...pilot.best, on: undefined, id: uid(), auto: false, locked: true, pilot: pilot.id, name: pilot.name, rays: pilot.rays, hidden: pilot.hidden, profile: pilot.profile, population: pilot.population, at: Date.now(), replay: null }; data.hof.unshift(e); dirtyHof.set(e.id, e); }
    pilot.seed = Math.floor(Math.random() * 4294967296); pilot.gen = 1; pilot.phase = 1; pilot.history = []; pilot.best = pilot.genBest = null; pilot.stats.rate = pilot.stats.bestFit = pilot.stats.avgFit = 0; about = {}; lastGen = null; scene.clear(); scene.select(-1);
    tell({ t: 'stop' }); setTimeout(worker.terminate.bind(worker), 40); ready = false; $('load').hidden = false; startWorker({ t: 'init', cfg: engineCfg(), state: null, speed, auto: P.auto, helpers: helpers() }); await new Promise((r) => setTimeout(r, 400)); save('manual');
}

/* ─── Réglages rapides ─── */
export const segment = (name, list, cur) => `<div class="seg" data-seg="${name}">${list.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${esc(l)}</button>`).join('')}</div>`;
const toggle = (k, label, note) => `<label class="switch"><span>${esc(label)}${note ? `<small>${esc(note)}</small>` : ''}</span><input type="checkbox" data-sw="${k}" ${P[k] ? 'checked' : ''}><i></i></label>`;
function quick() {
    const tune = { rate: PROFILES[pilot?.profile || 'balanced'].rate, power: PROFILES[pilot?.profile || 'balanced'].power, ...(pilot && pilot.tune) };
    $('quickBox').innerHTML = `<button class="modal-close" data-close aria-label="${esc(t('close'))}">${X}</button><h2>${esc(t('quick'))}</h2>${TRAIN ? `<div class="field"><span>${esc(t('profile'))}</span>${segment('profile', PROFILE_IDS.map((p) => [p, t('p_' + p)]), pilot.profile)}<small id="profTxt">${esc(t('pd_' + pilot.profile))}</small></div>
        <div class="field"><span>${esc(t('population'))}</span>${segment('population', popList(pilot.population), pilot.population)}<small>${esc(t('popNote'))}</small></div>
        <div class="field"><span>${esc(t('lapsGoal'))}</span>${segment('laps', [[0, t('auto')], [1, 1], [2, 2], [3, 3], [5, 5]], P.laps)}<small>${esc(t('lapsNote'))}</small></div>
        <div class="field"><span>${esc(t('maxTime'))}</span>${segment('maxTime', [[0, t('auto')], [60, '1 min'], [120, '2 min'], [240, '4 min'], [480, '8 min']], P.maxTime)}</div>
        ${P.expert ? `<div class="field"><span>${esc(t('mutRate'))} <b id="oRate">${pct(tune.rate)}</b></span><input type="range" id="rRate" min=".02" max=".6" step=".01" value="${tune.rate}"></div><div class="field"><span>${esc(t('mutPower'))} <b id="oPower">${nb(tune.power, 2)}</b></span><input type="range" id="rPower" min=".02" max=".5" step=".01" value="${tune.power}"><small>${esc(t('mutNote'))}</small></div>` : ''}
        ${toggle('auto', t('autoNext'))}${toggle('pauseRecord', t('pauseRecord'))}` : ''}${toggle('expert', t('expert'), t('expertNote'))}${toggle('vectors', t('vectors'))}${toggle('gates', t('gates'))}${toggle('notify', t('notify'))}${toggle('debug', t('debug'))}${TRAIN ? `<div class="stack"><button class="btn" id="cutBtn">${esc(t('cutGen'))}</button></div>` : ''}`;
    open('quickOverlay'); const c = $('cutBtn'); if (c) c.onclick = () => { close('quickOverlay'); tell({ t: 'cut' }); };
    for (const [id, k, out] of [['rRate', 'rate', 'oRate'], ['rPower', 'power', 'oPower']]) { const r = $(id); if (r) r.oninput = () => { pilot.tune = { ...tune, ...pilot.tune, [k]: +r.value }; $(out).textContent = k === 'rate' ? pct(+r.value) : nb(+r.value, 2); tell({ t: 'config', cfg: { tune: pilot.tune } }); }; }
}
$('quickBox').addEventListener('click', (e) => {
    const b = e.target.closest('[data-seg] button'); if (!b) return; const k = b.parentNode.dataset.seg, v = k === 'profile' ? b.dataset.v : +b.dataset.v; b.parentNode.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    if (k === 'profile' || k === 'population') { pilot[k] = v; if (k === 'profile') { pilot.tune = null; $('profTxt').textContent = t('pd_' + v); } tell({ t: 'config', cfg: { [k]: v, tune: pilot.tune } }); } else { P[k] = v; prefs.patch({ [k]: v }); tell({ t: 'config', cfg: { [k]: v } }); } save('config');
});
$('quickBox').addEventListener('change', (e) => { const k = e.target.dataset.sw; if (!k) return; setPref(k, e.target.checked); if (k === 'auto') tell({ t: 'config', auto: P.auto }); if (k === 'expert') { close('quickOverlay'); quick(); } });
async function chooseSource() {
    const list = sources(), g = data.hof.filter((h) => h.replay), opt = (l, cur) => l.map(([v, n]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(n)}</option>`).join(''), field = (id, label, l, cur) => `<label class="field"><span>${esc(label)}</span><select id="${id}">${opt(l, cur)}</select></label>`, cars = Object.keys(VEHICLES).filter((id) => data.profile.cars[id].own);
    const c = await ask({ title: t('chooseBrain'), html: field('cSrc', t('brain'), list.map((s) => [s.id, s.label]), source.id) + field('cMode', t('show'), [['watch', t('liveDrive')], ['replay', t('replayRec')]], MODE) + field('cTrack', t('track'), [['', t('trackOrigin')], ...openTracks(data.profile).map((id) => [id, TRACKS[id].name])], q.get('track') || '') + field('cCar', t('carUsed'), [['', t('carRecord')], ...cars.map((id) => [id, t('carNow', { name: VEHICLES[id].name, cfg: levelText(data.profile.cars[id]) })])], q.get('car') || '') + field('cGhost', t('ghost'), [['none', t('noGhost')], ...g.map((h) => [h.id, h.name + ', ' + TRACKS[h.track].name + ' ' + lap(h.lap)])], ghostOf ? ghostOf.id : 'none'), choices: [{ id: 'go', label: t('watchGo'), kind: 'primary' }] });
    if (c !== 'go') return; const u = new URLSearchParams({ mode: $('cMode').value, src: $('cSrc').value, ghost: $('cGhost').value }); if ($('cCar').value) u.set('car', $('cCar').value); if ($('cTrack').value) u.set('track', $('cTrack').value); location.search = u;
}

/* ─── Souris, tactile, clavier ─── */
function bindView() {
    const v = $('view'), pts = new Map(); let moved = 0, gap = 0; const at = (e) => { const r = v.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    v.addEventListener('pointerdown', (e) => { v.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); moved = pts.size > 1 ? 99 : 0; gap = 0; });
    v.addEventListener('pointermove', (e) => { if (!pts.has(e.pointerId)) return; const [x, y] = at(e), p = pts.get(e.pointerId), dx = x - p[0], dy = y - p[1]; pts.set(e.pointerId, [x, y]); moved += Math.abs(dx) + Math.abs(dy); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) scene.zoom(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = d; camState(); return; } if (moved > 7 && pts.size === 1) { v.classList.add('drag'); scene.pan(dx, dy); camState(); } });
    const up = (e) => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); gap = 0; v.classList.remove('drag'); if (e.type === 'pointerup' && moved <= 7 && !pts.size && TRAIN && MODE !== 'replay') { const i = scene.carAt(...at(e)); if (i >= 0) { select(i); setCam('pick'); } else if (scene.pick >= 0 && scene.cam.mode !== 'pick') select(-1); } };
    v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up); v.addEventListener('wheel', (e) => { e.preventDefault(); scene.zoom(Math.exp(-e.deltaY * .0014), ...at(e)); camState(); }, { passive: false }); v.addEventListener('dblclick', () => setCam('full'));
    let small = touch(); addEventListener('resize', () => { if (small !== touch()) { small = touch(); buildBar(); setSpeed(speed); tab(''); } layout(); openPanels(); }); camState(); setSpeed(TRAIN || SPEEDS.includes(speed) ? speed : 1); if (touch()) { P.telemetry = P.net = P.stats = false; } openPanels();
}
addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !opened()) { e.preventDefault(); openPause(); return; } if (opened() === 'pauseOverlay' && e.key === 'Escape') { close('pauseOverlay'); return; } if (opened() || /INPUT|SELECT/.test(e.target.tagName) || !scene || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase(), sp = { 1: 1, 2: 2, 3: 5, 4: 10, 5: 50, 6: 0 }[k]; if (sp !== undefined && document.querySelector(`#bar [data-speed="${sp}"]`)) setSpeed(sp); else if (k === 'g') setCam('full'); else if (k === 'b') setCam(TRAIN ? 'best' : 'pick'); else if (k === 'c' && MODE !== 'replay') setPref('sensors', !P.sensors); else if (k === 't') setPref('trails', !P.trails); else if (k === 'n' && MODE !== 'replay') setPref('net', !P.net); else if (k === 's') setPref('stats', !P.stats); else if (k === 'i') setPref('telemetry', !P.telemetry); else if (k === '+' || k === '=') scene.zoom(1.25); else if (k === '-') scene.zoom(.8); else if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); openPause(); }
});
document.addEventListener('visibilitychange', () => { if (!ready) return; if (document.hidden) { save('hidden'); if (MODE !== 'replay') { if (!P.background && running) { play(false); running = 'away'; } tell({ t: 'config', hidden: true }); } } else { tell({ t: 'config', hidden: false }); if (running === 'away') play(true); } });
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
boot().catch((e) => { console.error(e); fatal(t('engineStop'), String(e && e.message || e)); });
