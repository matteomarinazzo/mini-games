// NeuroDrive – lab.js : évaluations et banc d'essai. Mesure des cerveaux sans les entraîner ni toucher aux records ; les essais tournent hors de la page, sans rendu.
import { esc, t, tn, nb, lap, date, toast, sure, levelText, $ } from './common.js';
import { TRACKS, TRACK_IDS, VEHICLES, VEHICLE_IDS, STARTER, VERSION, BENCH, HIDDEN_SETS, configId, cleanLevels, cleanSetup } from './core/config.js';
import { BENCH_MAX, uid, tracksOf, prefs } from './storage.js';
import { openTracks, unlock, applyEvaluation } from './progress.js';

const JOBS_MAX = 60, BRAINS_MAX = 6, LOSS = 5;   // LOSS : baisse de score à partir de laquelle on parle d'oubli

/* ─── Essais ─── */
/** Lance une liste d'essais. step(i, n) suit l'avancement. Renvoie { done, stop } ; done donne les résultats dans l'ordre, ou null après stop(). */
export function runTrials(jobs, step = () => { }) {
    const out = []; let w = null, local = null, finish; const done = new Promise((ok) => { finish = ok; }), end = (v) => { if (w) w.terminate(); w = null; finish(v); };
    const got = (i, r) => { out[i] = r; step(i + 1, jobs.length); }, onPage = async () => { const { Bench } = await import('./core/worker.js'); local = new Bench(jobs, got, () => end(out), 8); };
    try {
        let alive = false; w = new Worker(new URL('./core/worker.js', import.meta.url), { type: 'module' });
        w.onmessage = ({ data: m }) => { alive = true; if (m.t === 'trial') got(m.i, m.result); if (m.t === 'benchEnd') end(out); }; w.onerror = (e) => { e.preventDefault(); w = null; if (alive) finish(null); else onPage(); };
        w.postMessage({ t: 'bench', jobs });
    } catch { w = null; onPage(); }
    return { done, stop() { if (local) local.stop(); end(null); } };
}
/** Une voiture au format { vehicle, levels, setup }, copiée pour ne plus dépendre du garage. */
export const rideOf = (o) => ({ vehicle: VEHICLES[o.vehicle] ? o.vehicle : STARTER, levels: cleanLevels(o.levels), setup: cleanSetup(o.setup) });
const job = (src, ride, track, laps = BENCH.laps, starts = BENCH.starts) => ({ track, ...ride, rays: src.rays, brain: src.brain, laps, starts, seed: BENCH.seed });
/** Évalue un cerveau sur plusieurs circuits. Renvoie { circuit: résultat }. */
export async function evaluate(src, ride, tracks, step) {
    const list = await runTrials(tracks.map((id) => job(src, ride, id)), step).done; if (!list) return null; const out = {};
    tracks.forEach((id, i) => { const r = list[i]; if (r && !r.error) out[id] = { ...r, gen: src.gen, at: Date.now(), physics: VERSION.physics, config: configId({ track: id, ...ride }) }; }); return out;
}
/** Cerveaux disponibles : le meilleur de chaque pilote, puis les records du Hall of Fame. */
export function brains(data) {
    const list = data.pilots.filter((p) => p.best).map((p) => ({ id: 'best:' + p.id, name: p.name, gen: p.best.gen, track: p.track, rotation: p.rotation, rays: p.rays, hidden: p.hidden, brain: p.best.brain, ride: rideOf(p), pilot: p, lap: p.laps[p.track] || 0, entry: p.best }));
    for (const h of data.hof) list.push({ id: 'hof:' + h.id, name: h.title || h.name, gen: h.gen, track: h.track, rays: h.rays, hidden: h.hidden, brain: h.brain, ride: rideOf(h), hof: h, lap: h.lap, entry: h });
    return list;
}
export const brainLabel = (b) => t(b.hof ? 'srcRecord' : 'srcBrain', { name: b.name, track: b.rotation ? t('poly') : TRACKS[b.track].name, gen: nb(b.gen), lap: b.lap ? lap(b.lap) : t('noLapShort') });

/* ─── Compétences d'un pilote ─── avant et après spécialisation */
const passed = (r) => `${nb(r.laps)}/${nb(r.lapsMax)}<small>${esc(t('gatesOf', { n: nb(r.gates), of: nb(r.gatesMax) }))}</small>`;
const meter = (v, cls = '') => `<span class="meter ${cls}"><i style="width:${Math.max(0, Math.min(100, v)).toFixed(1)}%"></i></span>`;
export function skillTable(p, open) {
    const own = tracksOf(p), rows = TRACK_IDS.filter((id) => open.includes(id) || p.skills[id]), any = rows.some((id) => p.skills[id]);
    if (!p.best) return `<p class="muted">${esc(t('skillNone'))}</p>`;
    if (!any) return `<p class="muted">${esc(t('skillTxt'))}</p><div class="row end"><button class="btn slim" data-act="measure">${esc(t('measure'))}</button></div>`;
    const lost = rows.filter((id) => { const s = p.skills[id]; return s && s.now && s.ref && s.now.score < s.ref.score - LOSS; }).sort((a, b) => (p.skills[a].now.score - p.skills[a].ref.score) - (p.skills[b].now.score - p.skills[b].ref.score)), aged = rows.map((id) => p.skills[id] && p.skills[id].now).filter(Boolean).some((r) => r.gen !== p.best.gen);
    const say = lost.length ? t('forgot', { name: p.name, n: nb(p.skills[lost[0]].ref.score - p.skills[lost[0]].now.score), track: TRACKS[lost[0]].name, since: p.skills[lost[0]].ref.gen ? t('sinceGen', { n: nb(p.skills[lost[0]].ref.gen) }) : t('sinceStart') }) : rows.some((id) => p.skills[id] && p.skills[id].ref && p.skills[id].now && p.skills[id].ref.at !== p.skills[id].now.at) ? t('kept') : t('refSet');
    return `<p class="${lost.length ? 'warn' : 'muted'}">${esc(say)}${aged ? ' ' + esc(t('skillOld', { gen: nb(p.best.gen) })) : ''}</p><div class="scroll"><table class="table skill"><thead><tr>${['track', 'score', 'validLaps', 'bestLap', 'refL', 'gapL'].map((k) => `<th>${esc(t(k))}</th>`).join('')}</tr></thead><tbody>${rows.map((id) => {
        const s = p.skills[id] || {}, r = s.now, f = s.ref, d = r && f ? r.score - f.score : 0, name = `<td>${esc(TRACKS[id].name)}${own.includes(id) ? `<small>${esc(t('trainedOn'))}</small>` : ''}</td>`;
        return r ? `<tr>${name}<td class="val">${meter(r.score)}<b>${nb(r.score)}</b></td><td>${passed(r)}</td><td>${lap(r.lap)}</td><td>${f ? `${nb(f.score)} <small>${esc(f.gen ? t('atGen', { n: nb(f.gen) }) : t('atStart'))}</small>` : '–'}</td><td class="${Math.abs(d) < .5 ? '' : d > 0 ? 'up' : 'down'}">${Math.abs(d) < .5 ? '0' : (d > 0 ? '+' : '−') + nb(Math.abs(d))}</td></tr>` : `<tr>${name}<td colspan="5" class="muted">${esc(t('notMeasured'))}</td></tr>`;
    }).join('')}</tbody></table></div><div class="row end"><button class="btn slim" data-act="measure">${esc(t('measure'))}</button><button class="btn slim" data-act="setRef">${esc(t('setRef'))}</button></div>`;
}
/** Mesure le meilleur cerveau d'un pilote et range le résultat. La première mesure sert de référence. */
export async function measure(p, tracks, step) {
    const src = { rays: p.rays, brain: p.best.brain, gen: p.best.gen }, res = await evaluate(src, rideOf(p), tracks, step); if (!res) return null;
    for (const [id, r] of Object.entries(res)) { const s = p.skills[id] || {}; p.skills[id] = { ref: s.ref || r, now: r }; }
    return res;
}

/* ─── Page du banc d'essai ─── */
let ctx = null, S = null, run = null;
export function initLab(c) { ctx = c; }
function state() {
    const { data } = ctx, list = brains(data), open = openTracks(data.profile), P = prefs.read(); if (!S) S = { brains: (list.filter((b) => b.pilot).length > 1 ? list.filter((b) => b.pilot) : list).slice(0, 2).map((b) => b.id), cars: ['own'], tracks: [data.profile.track], show: '' };
    S.brains = S.brains.filter((id) => list.some((b) => b.id === id)); S.tracks = S.tracks.filter((id) => open.includes(id)); S.cars = S.cars.filter((id) => id === 'own' || data.profile.cars[id].own); return { list, open, laps: P.benchLaps, starts: P.benchStarts };
}
const chips = (key, items) => `<div class="chips" data-lab="${key}">${items.map(([id, label, note]) => `<button type="button" class="tick" data-v="${esc(id)}" aria-pressed="${S[key].includes(id)}"><b>${esc(label)}</b>${note ? `<small>${esc(note)}</small>` : ''}</button>`).join('')}</div>`;
const seg = (key, list, cur) => `<div class="seg" data-labn="${key}">${list.map((v) => `<button type="button" data-v="${v}" aria-pressed="${v === cur}">${v}</button>`).join('')}</div>`;
export function labPage(head) {
    const { data } = ctx, { list, open, laps, starts } = state(); if (!list.length) return `${head('mLab', t('labIntro'))}<div class="empty"><h2>${esc(t('noBrain'))}</h2><p>${esc(t('noBrainTxt'))}</p><a class="btn primary" href="#train">${esc(t('mTrain'))}</a></div>`;
    const n = S.brains.length * S.cars.length * S.tracks.length, bench = data.evals.find((b) => b.id === S.show) || data.evals[0], cars = VEHICLE_IDS.filter((id) => data.profile.cars[id].own);
    return `${head('mLab', t('labIntro'))}<div class="box lab"><div class="cols even"><div><div class="field" style="margin-top:0"><span>${esc(t('labBrains'))}</span>${chips('brains', list.slice(0, 24).map((b) => [b.id, b.name, (b.rotation ? t('poly') : TRACKS[b.track].name) + ', ' + (b.hof ? lap(b.lap) : t('atGen', { n: nb(b.gen) }))]))}</div>
        <div class="field"><span>${esc(t('labCars'))}</span>${chips('cars', [['own', t('carOwn'), t('carOwnNote')], ...cars.map((id) => [id, VEHICLES[id].name, levelText(data.profile.cars[id])])])}</div></div>
        <div><div class="field" style="margin-top:0"><span>${esc(t('labTracks'))}</span>${chips('tracks', open.map((id) => [id, TRACKS[id].name]))}</div>
        <div class="cols even tight"><div class="field"><span>${esc(t('labLaps'))}</span>${seg('benchLaps', [1, 3, 5], laps)}</div><div class="field"><span>${esc(t('labStarts'))}</span>${seg('benchStarts', [1, 5, 10], starts)}</div></div><p class="muted" style="margin-top:12px">${esc(t('labRules'))}</p></div></div>
        <div class="stack" id="labGo">${run ? progress() : `<button class="btn primary" data-lab-act="go" ${n && n <= JOBS_MAX ? '' : 'disabled'}>${esc(n > JOBS_MAX ? t('labMany', { n: JOBS_MAX }) : n ? tn('labGo', n) : t('labPick'))}</button>`}</div></div>
        <div class="lab-out">${bench ? results(bench) : `<div class="empty"><h2>${esc(t('labEmpty'))}</h2><p>${esc(t('labEmptyTxt'))}</p></div>`}${data.evals.length > 1 ? `<div class="box"><h2>${esc(t('labPast'))}</h2><div class="list">${data.evals.map((b) => `<button class="pick" data-bench="${esc(b.id)}" aria-pressed="${b === bench}"><b>${esc([...new Set(b.rows.map((r) => r.name))].join(', '))}</b><b class="r">${date(b.at)}</b><span>${esc([...new Set(b.rows.map((r) => TRACKS[r.track].name))].join(', '))}</span><span class="r">${esc(tn('trials', b.rows.length))}</span></button>`).join('')}</div></div>` : ''}</div>`;
}
const progress = () => `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${run.n}" aria-valuenow="${run.i}"><i style="width:${(run.i / run.n * 100).toFixed(1)}%"></i></div><p class="muted">${esc(t('labRun', { i: run.i, n: run.n }))}</p><button class="btn" data-lab-act="stop">${esc(t('cancel'))}</button>`;
/** Classement par circuit, puis moyenne des scores normalisés quand plusieurs circuits sont comparés. */
function results(b) {
    const tracks = TRACK_IDS.filter((id) => b.rows.some((r) => r.track === id)), car = (r) => VEHICLES[r.vehicle].name + ' ' + levelText(r), table = (id) => `<h3>${esc(TRACKS[id].name)}</h3><div class="scroll"><table class="table skill"><thead><tr>${['brainL', 'car', 'score', 'validLaps', 'bestLap', 'steady'].map((k) => `<th>${esc(t(k))}</th>`).join('')}</tr></thead><tbody>${b.rows.filter((r) => r.track === id).sort((x, y) => y.r.score - x.r.score || (x.r.lap || 1e9) - (y.r.lap || 1e9)).map((r) => `<tr><td>${esc(r.name)}<small>${esc(t('atGen', { n: nb(r.gen) }))}</small></td><td>${esc(car(r))}</td><td class="val">${meter(r.r.score)}<b>${nb(r.r.score, 1)}</b></td><td>${passed(r.r)}</td><td>${lap(r.r.lap)}</td><td>${r.r.mean ? '± ' + nb(r.r.spread, 2) + ' s' : '–'}<small>${esc(t('fullStarts', { n: r.r.full, of: r.r.starts }))}</small></td></tr>`).join('')}</tbody></table></div>`;
    let mean = ''; if (tracks.length > 1) { const m = new Map(); for (const r of b.rows) { const k = r.src + '|' + car(r); if (!m.has(k)) m.set(k, { r, s: 0, n: 0, min: 101, at: '' }); const e = m.get(k); e.s += r.r.score; e.n++; if (r.r.score < e.min) { e.min = r.r.score; e.at = r.track; } } mean = `<h3>${esc(t('labMean'))}</h3><div class="scroll"><table class="table skill"><thead><tr>${['brainL', 'car', 'meanScore', 'weakest'].map((k) => `<th>${esc(t(k))}</th>`).join('')}</tr></thead><tbody>${[...m.values()].sort((x, y) => y.s / y.n - x.s / x.n).map((e) => `<tr><td>${esc(e.r.name)}<small>${esc(t('atGen', { n: nb(e.r.gen) }))}</small></td><td>${esc(car(e.r))}</td><td class="val">${meter(e.s / e.n)}<b>${nb(e.s / e.n, 1)}</b></td><td>${esc(TRACKS[e.at].name)} (${nb(e.min)})</td></tr>`).join('')}</tbody></table></div>`; }
    return `<div class="box results"><h2>${esc(t('labResults', { date: date(b.at) }))}</h2><p class="muted">${esc(t('labCond', { laps: b.laps, starts: b.starts, physics: b.physics }))}${b.physics !== VERSION.physics ? ' ' + esc(t('oldPhysics')) + '.' : ''}</p>${mean}${tracks.map(table).join('')}<p class="muted" style="margin-top:12px">${esc(t('scoreTxt'))}</p><div class="row end"><button class="btn slim danger" data-bench-del="${esc(b.id)}">${esc(t('delete'))}</button></div></div>`;
}
/** Clics de la page. Renvoie true si le clic a été traité. */
export async function labClick(e) {
    const b = e.target.closest('button'); if (!b) return false; const { data, store, commit, render, cheer } = ctx, group = b.closest('[data-lab]'), num = b.closest('[data-labn]');
    if (group) { const k = group.dataset.lab, v = b.dataset.v, on = S[k].includes(v); if (on) S[k] = S[k].filter((x) => x !== v); else if (k === 'brains' && S[k].length >= BRAINS_MAX) toast(esc(t('labMaxBrains', { n: BRAINS_MAX })), 'warn'); else S[k].push(v); render(true); return true; }
    if (num) { prefs.patch({ [num.dataset.labn]: +b.dataset.v }); render(true); return true; }
    if (b.dataset.bench) { S.show = b.dataset.bench; render(true); return true; }
    if (b.dataset.benchDel) { if (await sure(t('labDel'), t('labDelTxt'), t('delete'))) { await store.write({ del: { evals: [b.dataset.benchDel] } }); data.evals = data.evals.filter((x) => x.id !== b.dataset.benchDel); render(true); } return true; }
    if (b.dataset.labAct === 'stop') { if (run) run.stop(); return true; }
    if (b.dataset.labAct !== 'go' || run) return false;
    const { list, laps, starts } = state(), rows = [];
    for (const track of S.tracks) for (const id of S.brains) for (const c of S.cars) { const src = list.find((x) => x.id === id), ride = c === 'own' ? src.ride : rideOf({ vehicle: c, ...data.profile.cars[c] }); if (!rows.some((r) => r.track === track && r.src === id && levelText(r) === levelText(ride) && r.vehicle === ride.vehicle)) rows.push({ track, ...ride, name: src.name, gen: src.gen, src: id, job: job(src, ride, track, laps, starts) }); }
    const r = runTrials(rows.map((x) => x.job), (i) => { run.i = i; const g = $('labGo'); if (g) g.innerHTML = progress(); }); run = { i: 0, n: rows.length, stop: r.stop }; render(true);
    const res = await r.done; run = null; if (!res) { render(true); return true; }
    const bench = { id: uid(), at: Date.now(), laps, starts, physics: VERSION.physics, rows: rows.map(({ job: j, ...x }, i) => ({ ...x, r: res[i] && !res[i].error ? { ...res[i], gen: x.gen, at: Date.now(), physics: VERSION.physics, config: configId(x) } : null })).filter((x) => x.r) };
    if (!bench.rows.length) { toast(esc(t('labFail')), 'warn'); render(true); return true; }
    const old = data.evals.slice(BENCH_MAX - 1).map((x) => x.id), got = []; data.evals = [bench, ...data.evals.slice(0, BENCH_MAX - 1)]; S.show = bench.id;
    await commit((q) => { unlock(q, 'bench', got); for (const id of S.brains) for (const c of new Set(bench.rows.filter((x) => x.src === id).map((x) => x.vehicle + levelText(x)))) applyEvaluation(q, bench.rows.filter((x) => x.src === id && x.vehicle + levelText(x) === c), got); }, { put: { evals: [bench] }, ...(old.length ? { del: { evals: old } } : {}) }); cheer(got); render(true); return true;
}
export const netOf = (o) => t('netOf', { rays: o.rays, net: HIDDEN_SETS[o.hidden].join('\u00a0+\u00a0') });

