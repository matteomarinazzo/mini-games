import { createGL, createCamera, buf, box, fin, arrow, IDENT } from './core/gl.js';
import { compile, runCube, count } from './core/interp.js';
import { LEVELS, targetOf, refLen, load, save, isOpen } from './core/levels.js';

import { showRewardedAd } from '../../../js/utils/ads.js';

const $ = id => document.getElementById(id);
const sv = load();
let idx = (parseInt(new URLSearchParams(location.search).get('niveau')) || 1) - 1;
if (!LEVELS[idx] || !isOpen(idx, sv)) { location.replace('index.html'); throw new Error('locked'); }
const lv = LEVELS[idx], N = lv.n, ref = refLen(lv), ST = lv.steps || null;
let tgt = targetOf(lv), tutoOn = !!ST;
const PAL = [0, [.92, .24, .27], [.22, .47, .96], [.2, .8, .42], [.98, .82, .22], [.95, .96, .98]], VIO = [.72, .3, 1];
const cv = $('cv'), stage = $('stage'), ta = $('ta'), err = $('err');
const I = (x, y, z) => x + N * (y + N * z);
const TKR = /(["“”'‘’][^"“”'‘’\n]*["“”'‘’]?)|(\d+)|([A-Za-z_]\w*)|(==|!=|<=|>=|[<>+\-*%])|([\s\S])/g;
function hlHTML(src) {
    return src.replace(TKR, (m, s, n, id, op) => {
        const e = m.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const c = s ? 's' : n ? 'n' : id ? (/^(if|elif|else|return)$/.test(id) ? 'k' : /^(and|or|not)$/.test(id) ? 'o' : /^[xyz]$/.test(id) ? id : 'i') : op ? 'p' : '';
        return c ? `<span class="tk-${c}">${e}</span>` : e;
    });
}
const hl = () => { const h = $('hl'); h.innerHTML = hlHTML(ta.value) + '\n'; h.scrollTop = ta.scrollTop; h.scrollLeft = ta.scrollLeft; };
ta.addEventListener('scroll', () => { const h = $('hl'); h.scrollTop = ta.scrollTop; h.scrollLeft = ta.scrollLeft; });

let base = `${lv.tut ? 'Didacticiel' : 'Niveau ' + (idx + 1)} · ${lv.name} — ${lv.goal}`;
$('info').textContent = base;
ta.value = '    ';
if (!ST && sv.code[lv.id] && sv.code[lv.id].trim()) ta.value = sv.code[lv.id];
hl();
let ltm = 0;
const sched = () => { clearTimeout(ltm); ltm = setTimeout(() => { const o = live(); if (o && o.good && !tutoOn) win(count(ta.value)); }, 60); };
const upd = () => { hl(); $('sc').textContent = count(ta.value); err.textContent = ''; if (!tutoOn) { sv.code[lv.id] = ta.value; save(sv); } if (tutoOn && passed) { passed = false; $('cGo').textContent = '▶ Valider'; fb('', 0); } sched(); };
const meta = () => { const b = sv.done[lv.id]; $('meta').textContent = `Record : ${b != null ? b : '–'} · Réf. : ${ref}`; $('shortest').textContent = `Référence pour ce niveau : ${ref} caractères.`; $('size').textContent = `${N} × ${N} × ${N} (indices de 0 à ${N - 1})`; };
meta();

// ── Éditeur ──
ta.addEventListener('input', () => { if (!ta.value) { ta.value = '    '; } upd(); });
ta.addEventListener('beforeinput', e => {
    const s = ta.selectionStart, en = ta.selectionEnd, v = ta.value, ls = v.lastIndexOf('\n', s - 1) + 1, line = v.slice(ls, s);
    if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') {
        e.preventDefault();
        let ind = line.match(/^ */)[0].length;
        if (/:\s*$/.test(line)) ind += 4;
        ta.setRangeText('\n' + ' '.repeat(ind), s, en, 'end'); upd();
    } else if (e.inputType === 'deleteContentBackward' && s === en && line.length >= 4 && /^ +$/.test(line) && line.length % 4 === 0) {
        e.preventDefault(); ta.setRangeText('', s - 4, s, 'end'); upd();
    }
});
ta.addEventListener('keydown', e => {
    if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('    ', ta.selectionStart, ta.selectionEnd, 'end'); upd(); }
});
$('sc').textContent = count(ta.value);

// ── Rendu ──
const R = createGL(cv);
if (!R) $('info').textContent = 'WebGL2 indisponible sur cet appareil.';
const cam = createCamera(45, .1, 160), TAN = Math.tan(22.5 * Math.PI / 180);
let yaw = -.6, pit = .5, zm = 1, tyaw = -.6, tpit = .5, tzm = 1, vy = 0, vp = 0, cur = null, view = 0, wide = false, flashT = 0, mFloor, mT, mOk, mBad, mGh;
const cell = (b, x, y, z, c) => {
    const a = .05, e = [c[0] * .45, c[1] * .45, c[2] * .45];
    box(b, x + a, z + a, y + a, x + 1 - a, z + 1 - a, y + 1 - a, c);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const p = i ? 1 - a : 0, q = j ? 1 - a : 0;
        box(b, x, z + p, y + q, x + 1, z + p + a, y + q + a, e);
        box(b, x + p, z, y + q, x + p + a, z + 1, y + q + a, e);
        box(b, x + p, z + q, y, x + p + a, z + q + a, y + 1, e);
    }
};
const vox = f => {
    const b = buf();
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const c = f(I(x, y, z)); if (c) cell(b, x, y, z, c);
    }
    return R.mesh(fin(b));
};
const CX = [.36, .84, .96], CY = [1, .66, .3], CZ = [.94, .42, .85];
if (R) {
    const fb = buf();
    box(fb, -.7, -.3, -.7, N + .3, -.12, N + .3, [.06, .09, .16]);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) box(fb, i + .04, -.12, j + .04, i + .96, -.04, j + .96, (i + j) & 1 ? [.12, .18, .29] : [.16, .24, .37]);
    for (let i = 0; i < N; i++) {
        box(fb, i + .3, -.04, -.3, i + .7, .02, -.12, CX);
        box(fb, -.3, -.04, i + .3, -.12, .02, i + .7, CY);
        box(fb, -.3, i + .3, -.3, -.12, i + .7, -.12, CZ);
    }
    const o = [-.45, -.04, -.45];
    arrow(fb, o, 0, N + .95, CX); arrow(fb, o, 2, N + .95, CY); arrow(fb, o, 1, N + .95, CZ);
    mFloor = R.mesh(fin(fb));
    mT = vox(i => tgt[i] ? PAL[tgt[i]] : null);
}
function show(c) {
    cur = c;
    [mOk, mBad, mGh].forEach(m => R.free(m));
    mOk = vox(i => c[i] && c[i] === tgt[i] ? PAL[c[i]] : null);
    mBad = vox(i => c[i] && c[i] !== tgt[i] ? VIO : null);
    const any = c.some(v => v);
    mGh = any ? vox(i => !c[i] && tgt[i] ? VIO : null) : null;
}
const AXL = [0, 1].map(() => ['x', 'y', 'z'].map(k => { const d = document.createElement('div'); d.className = 'axl ax ' + k; d.textContent = k; stage.appendChild(d); return d; }));
const TIPS = [[N + 1, -.04, -.45], [-.45, -.04, N + 1], [-.45, N + 1.4, -.45]];
const TKP = [];
for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) TKP.push(k === 0 ? [i + .5, -.02, -.2] : k === 1 ? [-.2, -.02, i + .5] : [-.2, i + .5, -.2]);
const TKL = [0, 1].map(() => TKP.map((_, j) => { const d = document.createElement('div'); d.className = 'tkl'; d.textContent = j % N; stage.appendChild(d); return d; }));
function pane(x, w, which, t, pi) {
    cam.aspect = w / R.h;
    const d = N * .87 / (TAN * Math.min(1, cam.aspect)) * 1.15 / zm, cp = Math.cos(pit), c = N / 2;
    cam.look(c + d * Math.sin(yaw) * cp, c + d * Math.sin(pit), c - d * Math.cos(yaw) * cp, c, c, c);
    const m = cam.vp, k = stage.clientWidth / R.w;
    const cells = which ? cur : tgt;
    const blocked = p => {
        if (!cells) return false;
        const ex = cam.pos[0], ey = cam.pos[1], ez = cam.pos[2], dx = p[0] - ex, dy = p[1] - ey, dz = p[2] - ez, L = Math.hypot(dx, dy, dz) || 1, T = Math.max(0, 1 - .12 / L), n = Math.max(1, Math.ceil(L * T / .1));
        for (let s = 0; s <= n; s++) {
            const f = T * s / n, a = Math.floor(ex + dx * f), b = Math.floor(ey + dy * f), c = Math.floor(ez + dz * f);
            if (a >= 0 && a < N && b >= 0 && b < N && c >= 0 && c < N && cells[I(a, c, b)]) return true;
        }
        return false;
    };
    const pl = (p, l) => {
        const cx = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], cy = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], cw = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
        l.hidden = cw <= .1;
        l.style.opacity = cw > .1 && !blocked(p) ? 1 : 0;
        l.style.transform = `translate(${(x + (cx / cw * .5 + .5) * w) * k}px,${(.5 - cy / cw * .5) * R.h * k}px)`;
    };
    TIPS.forEach((p, i) => pl(p, AXL[pi][i]));
    TKP.forEach((p, i) => pl(p, TKL[pi][i]));
    R.begin(cam, x, 0, w, R.h);
    R.draw(mFloor);
    if (!which) { R.draw(mT); return; }
    R.draw(mOk, IDENT, undefined, flashT > 0 ? .35 + .35 * Math.sin(t * .012) : 0);
    R.draw(mBad, IDENT, undefined, .5 + .3 * Math.sin(t * .006));
    R.blend(true); R.draw(mGh, IDENT, undefined, 1, .3); R.blend(false);
}
let last = 0;
function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    if (flashT > 0) { flashT -= dt; tyaw += dt * 1.4; }
    if (!ptrs.size) { tyaw += vy * dt; tpit = Math.max(-1.2, Math.min(1.4, tpit + vp * dt)); const f = Math.exp(-dt * 3.5); vy *= f; vp *= f; }
    const sk = 1 - Math.exp(-dt * 16);
    yaw += (tyaw - yaw) * sk; pit += (tpit - pit) * sk; zm += (tzm - zm) * sk;
    const W = R.w, h = W >> 1;
    if (wide) { pane(0, h, 0, t, 0); pane(h, W - h, 1, t, 1); } else { pane(0, W, view, t, 0); AXL[1].concat(TKL[1]).forEach(l => { l.hidden = true; }); }
    R.end();
}
const setLbl = () => { $('tgBtn').hidden = wide; $('lblR').hidden = !wide; $('lblT').textContent = wide || !view ? 'Cible' : 'Résultat'; };
if (R) {
    new ResizeObserver(() => {
        const r = stage.getBoundingClientRect();
        R.resize(r.width, r.height, Math.min(devicePixelRatio || 1, 2));
        wide = r.width >= 520; stage.classList.toggle('wide', wide); setLbl();
    }).observe(stage);
    requestAnimationFrame(loop);
}
$('tgBtn').onclick = () => { view ^= 1; setLbl(); };
$('rvBtn').onclick = () => { tyaw = -.6 + Math.round((yaw + .6) / (2 * Math.PI)) * 2 * Math.PI; tpit = .5; tzm = 1; vy = vp = 0; };

// ── Orbite ──
const ptrs = new Map();
const pd = () => { const p = [...ptrs.values()]; return Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); };
let pdist = 0, lastMv = 0;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); vy = vp = 0; if (ptrs.size === 2) pdist = pd(); });
cv.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    p[0] = e.clientX; p[1] = e.clientY;
    if (ptrs.size === 1) { const nw = performance.now(), q = Math.max(8, nw - lastMv) / 1000; lastMv = nw; tyaw -= dx * .01; tpit = Math.max(-1.2, Math.min(1.4, tpit + dy * .01)); vy = Math.max(-6, Math.min(6, vy * .5 - dx * .005 / q)); vp = Math.max(-6, Math.min(6, vp * .5 + dy * .005 / q)); }
    else if (ptrs.size === 2) { const n = pd(); if (pdist > 0) tzm = Math.max(.4, Math.min(2.5, tzm * n / pdist)); pdist = n; }
});
const up = e => { ptrs.delete(e.pointerId); pdist = 0; if (performance.now() - lastMv > 90 || ptrs.size) vy = vp = 0; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); tzm = Math.max(.4, Math.min(2.5, tzm * Math.exp(-e.deltaY * .001))); }, { passive: false });

// ── Lancer / direct ──
let won = 0;
function live(quiet) {
    if (!R) return null;
    const r = compile(ta.value);
    if (!r.ok) return r;
    const out = runCube(r.prog, N);
    show(out.cells);
    let wrong = 0, miss = 0, extra = 0, wcol = 0;
    for (let i = 0; i < N * N * N; i++) { const c = out.cells[i], g = tgt[i]; if (c !== g) { wrong++; if (!c) miss++; else if (!g) extra++; else wcol++; } }
    err.textContent = out.err || '';
    const good = !wrong && !out.err && count(ta.value) > 0;
    if (!quiet) $('info').textContent = base + (wrong ? ` · ${wrong} case${wrong > 1 ? 's' : ''} fausse${wrong > 1 ? 's' : ''}` : good ? ' · Parfait !' : '');
    return { ok: true, wrong, good, miss, extra, wcol };
}
function run() {
    clearTimeout(ltm);
    const o = live();
    if (!o) return;
    if (!o.ok) { const m = `Ligne ${o.line} : ${o.msg}`; err.textContent = m; if (tutoOn) { fails++; fb(m, 0); } return; }
    if (matchMedia('(pointer:coarse)').matches) ta.blur();
    view = 1; setLbl();
    if (tutoOn) return tutoCheck(o);
    if (o.good) { const c = count(ta.value); win(c); if (won === 2) openEnd(c); }
}
function win(chars) {
    $('skipBtn').hidden = true;
    const p = sv.done[lv.id];
    if (p == null || chars < p) { sv.done[lv.id] = chars; save(sv); meta(); }
    if (won) return;
    won = 1; view = 1; setLbl(); flashT = 1.6;
    import('../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'code-the-cube', wins: 1 })).catch(() => {});
    if (matchMedia('(pointer:coarse)').matches) ta.blur();
    setTimeout(() => { won = 2; openEnd(chars); }, 1700);
}
function openEnd(c) {
    $('endTitle').textContent = c < ref ? 'Plus court que la référence !' : c === ref ? 'Aussi court que la référence !' : 'Réussi !';
    $('endScore').textContent = c;
    $('endBest').textContent = `Record : ${sv.done[lv.id]} car. · Référence : ${ref}`;
    $('endNext').hidden = !(idx + 1 < LEVELS.length && isOpen(idx + 1, sv));
    $('endOverlay').classList.add('open');
}
$('runBtn').onclick = run;
$('endNext').onclick = () => { location.href = 'game.html?niveau=' + (idx + 2); };
$('endIdx').onclick = $('menuBtn').onclick = () => { location.href = 'index.html'; };
$('endStay').onclick = () => $('endOverlay').classList.remove('open');

// ── Livret ──
const book = $('bookOverlay');
$('rulesBtn').onclick = () => book.classList.add('open');
$('bookClose').onclick = () => book.classList.remove('open');
book.addEventListener('click', e => { if (e.target === book) book.classList.remove('open'); });
addEventListener('keydown', e => { if (e.key === 'Escape') { book.classList.remove('open'); $('endOverlay').classList.remove('open'); } });
$('tabs').addEventListener('click', e => {
    const b = e.target.closest('.tab'); if (!b) return;
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t === b));
    document.querySelectorAll('.tp').forEach(p => p.classList.toggle('on', p.id === 'p_' + b.dataset.t));
});
const CSS = { rouge: '#eb3d45', bleu: '#3878f5', vert: '#33cc6b', jaune: '#fad138', blanc: '#f2f5f9' };
const EX = [
    ['Sol', ['...', '...', '###'], 'rouge', null, 'if z == 0:\n    return "rouge"'],
    ['Colonne', ['.#.', '.#.', '.#.'], 'bleu', null, 'if x == 1 and y == 1:\n    return "bleu"'],
    ['Creux (coupe)', ['###', '#.#', '###'], 'vert', null, 'if x == 1 and y == 1 and z == 1:\n    return "vide"\nreturn "vert"'],
    ['Damier (face)', ['#.#', '.#.', '#.#'], 'rouge', 'blanc', 'if (x + z) % 2 == 0:\n    return "rouge"\nreturn "blanc"']
];
$('p_ex').innerHTML = EX.map(([t, g, c, o, code]) => {
    let s = '<svg viewBox="0 0 66 66">';
    g.forEach((row, j) => [...row].forEach((ch, i) => {
        s += ch === '#' ? `<rect x="${3 + i * 21}" y="${3 + j * 21}" width="19" height="19" rx="3" fill="${CSS[c]}"/>`
            : o ? `<rect x="${3 + i * 21}" y="${3 + j * 21}" width="19" height="19" rx="3" fill="${CSS[o]}"/>`
                : `<rect x="${3.5 + i * 21}" y="${3.5 + j * 21}" width="18" height="18" rx="3" fill="none" stroke="#2a5578" stroke-dasharray="3 2"/>`;
    }));
    return `<div class="ex">${s}</svg><div style="flex:1"><b>${t}</b><pre class="tab-code">${hlHTML(code)}</pre></div></div>`;
}).join('');
// ── Didacticiel guidé ──
let si = 0, fails = 0, passed = false, tc = 0;
const fb = (m, ok) => { const f = $('cF'); f.textContent = m; f.className = 'coach-fb' + (m ? (ok ? ' ok' : ' ko') : ''); };
const plu = (n, a, b) => n + ' ' + (n > 1 ? b : a);
const solOf = s => (s.ref || lv.ref).replace(/^ {4}/gm, '');
function setTarget(a) { tgt = a; if (R) { R.free(mT); mT = vox(i => tgt[i] ? PAL[tgt[i]] : null); } }
function stepShow() {
    const s = ST[si];
    base = `Didacticiel · ${lv.name} — ${s.goal || lv.goal}`;
    $('cStep').textContent = `Étape ${si + 1} / ${ST.length}`;
    $('cT').textContent = s.h;
    $('cP').innerHTML = s.p.split('{n}').join(tc).split('{ref}').join(ref);
    $('cC').hidden = !s.c; $('cC').innerHTML = hlHTML(s.c || '');
    fb('', 0); fails = 0; passed = false;
    $('cGo').textContent = s.task ? '▶ Valider' : si === ST.length - 1 ? 'Terminer' : 'Continuer';
    ta.readOnly = !s.task; $('runBtn').disabled = !s.task;
    setTarget(s.ref ? runCube(compile(s.ref).prog, N).cells : targetOf(lv));
    if (s.clear) { ta.value = '    '; $('sc').textContent = 0; hl(); }
    err.textContent = '';
    live();
    $('coach').scrollTop = 0;
}
function tutoCheck(o) {
    const s = ST[si], src = ta.value;
    if (o.good) {
        passed = true; tc = count(src); flashT = 1;
        fb('✓ ' + (s.ok || 'Correct !'), 1);
        $('cGo').textContent = si === ST.length - 1 ? 'Terminer' : 'Continuer';
        $('cC').hidden = true;
        return;
    }
    fails++;
    const m = [];
    if (!/\breturn\b/.test(src)) m.push('Ton code ne contient pas de return : sans return, toutes les cases restent vides.');
    if (o.miss) m.push(`${plu(o.miss, 'case manque', 'cases manquent')} (violet transparent) : elles devraient avoir une couleur.`);
    if (o.extra) m.push(`${plu(o.extra, 'case est remplie', 'cases sont remplies')} en trop (violet) : elles devraient rester vides.`);
    if (o.wcol) m.push(`${plu(o.wcol, 'case a', 'cases ont')} la mauvaise couleur (violet).`);
    if (s.tip) m.push(s.tip);
    fb(m.join(' '), 0);
    if (fails >= 2) { $('cC').hidden = false; $('cC').innerHTML = 'Solution possible :\n' + hlHTML(solOf(s)); }
}
function finishTuto() {
    tutoOn = false; bar2(); $('coach').hidden = true; ta.readOnly = false; $('runBtn').disabled = false;
    setTarget(targetOf(lv));
    base = `Didacticiel · ${lv.name} — ${lv.goal}`;
    live();
    win(tc);
}
if (ST) {
    $('coach').hidden = false;
    $('cGo').onclick = () => {
        const s = ST[si];
        if (s.task && !passed) return run();
        if (si === ST.length - 1) return finishTuto();
        si++; stepShow();
    };
}
// ── Indice / passer ──
function bar2() { $('bar2').hidden = tutoOn; $('skipBtn').hidden = sv.done[lv.id] != null; }
const NM = ['vide', 'rouge', 'bleu', 'vert', 'jaune', 'blanc'];
$('hintBtn').onclick = () => { $('hint').textContent = '💡 ' + (lv.hint || 'Pas d’indice pour ce niveau.'); };
$('skipBtn').onclick = () => showRewardedAd({
    title: `Passer le niveau ${idx + 1} (Code the Cube)`,
    rewardText: 'Regarde la vidéo jusqu’à la fin pour passer ce niveau et débloquer le suivant.',
    onReward: () => {
        sv.skip[lv.id] = 1; save(sv);
        setTimeout(() => { location.href = idx + 1 < LEVELS.length ? 'game.html?niveau=' + (idx + 2) : 'index.html'; }, 1200);
    }
});
bar2();
live(true);
if (ST) stepShow();
