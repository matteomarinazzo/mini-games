import { LEVELS } from './core/levels.js';
import { data, commit, openRun, resetRun, win, starsFor, unlocked, totals, COUNT } from './core/save.js';
import { Kit, sfx, setMuted, setHaptic, vibrate, W, H } from './core/kit.js';
import { stars, open, close, isOpen, bindOverlays } from './core/ui.js';

const pack = L => import(`./puzzles/${L.pack}.js`);
// références prises avant de monter une énigme : les identifiants internes des SVG ne peuvent pas les masquer
const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(n => [n.id, n])), $ = id => ui[id];
const stage = $('stage'), slots = $('slots'), toast = $('toast');
let level, run, kit, puzzle, cur = 0, busy = false, timer = 0, toastTimer = 0;

/* ─── Sauvegarde : regroupée pendant un geste, immédiate à la fin ─── */
const fr = t => t.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const save = now => {
    if (now) { clearTimeout(timer); timer = 0; commit(); }
    else timer ||= setTimeout(() => { timer = 0; commit(); }, 200);
};
const flush = () => { if (run) save(true); };
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => document.hidden && flush());

/* ─── Chargement d'un niveau ─── */
async function load(id) {
    busy = true;
    const L = LEVELS[id - 1];
    let made;
    try { made = (await pack(L)).default[L.key]; } catch { $('brief').textContent = 'Connexion perdue. Recharge la page pour continuer.'; return; }
    level = L;
    run = openRun(L);
    history.replaceState(null, '', '?level=' + id);
    document.title = `${L.name} – Code Builder | Replay Games`;
    $('hudLabel').textContent = 'Niveau ' + id;
    $('hudName').textContent = L.name;
    $('brief').textContent = fr(L.brief);
    soundTip();
    const r = document.documentElement.style;
    r.setProperty('--b1', L.theme[0]); r.setProperty('--b2', L.theme[1]); r.setProperty('--acc', L.theme[2]);
    document.querySelector('meta[name=theme-color]').content = L.theme[1];
    slots.innerHTML = '<span class="slot"></span>'.repeat(L.code.length);
    cur = Math.max(0, input().indexOf(' '));
    mount(made);
    hintBadge();
    drawSlots();
    save(true);
    busy = false;
    if (run.won) showWin(run.won, false);
    if (id < COUNT) pack(LEVELS[id]).catch(() => { });
}
let factory;
function mount(f) {
    factory = f || factory;
    kit?.destroy();
    kit = new Kit(stage, run.s, level.code, { save, say });
    kit.level = level;
    puzzle = factory(kit);
    stage.classList.remove('in'); void stage.offsetWidth; stage.classList.add('in');
}

/* ─── Taille de la zone d'énigme : la plus grande possible au bon format ─── */
const wrap = $('stageWrap');
const fit = () => {
    const w = Math.floor(Math.min(wrap.clientWidth, wrap.clientHeight * W / H));
    stage.style.width = w + 'px'; stage.style.height = Math.round(w * H / W) + 'px';
};
new ResizeObserver(fit).observe(wrap); fit();

/* ─── Saisie du code : une case par chiffre, dans n'importe quel ordre (espace = case vide) ─── */
const input = () => run.in.padEnd(level.code.length, ' ');
const full = () => !input().includes(' ');
function drawSlots(cls = '') {
    const v = input();
    [...slots.children].forEach((s, i) => { s.textContent = v[i].trim(); s.className = 'slot ' + (v[i] !== ' ' ? 'full ' : '') + (i === cur && !cls ? 'cur ' : '') + cls; });
    slots.setAttribute('aria-label', `Code saisi : ${v.replace(/ /g, 'vide ').trim()}, ${v.length} chiffres attendus`);
    $('ok').disabled = !full();
    $('del').disabled = !run.in.trim();
}
const put = (i, c) => { const v = [...input()]; v[i] = c; run.in = v.join(''); };
function type(c) {
    if (busy || isOpen()) return;
    put(cur, c); sfx('key');
    const v = input(), next = v.indexOf(' ', cur) >= 0 ? v.indexOf(' ', cur) : v.indexOf(' ');
    cur = next >= 0 ? next : Math.min(cur + 1, v.length - 1);
    drawSlots(); save(true);
}
function erase() {
    if (busy || isOpen() || !run.in.trim()) return;
    while (input()[cur] === ' ' && cur > 0) cur--;                          // case vide : on recule jusqu'au chiffre précédent
    put(cur, ' '); sfx('tick'); drawSlots(); save(true);
}
const select = i => { if (busy || isOpen() || i < 0 || i >= level.code.length) return; cur = i; sfx('tick'); drawSlots(); };
slots.addEventListener('pointerdown', e => select([...slots.children].indexOf(e.target.closest('.slot'))));
const bump = n => { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); };

async function validate() {
    if (busy || isOpen() || !full()) return bump(slots);
    busy = true; kit.lock = true;
    const k = kit, tries = run.tries + 1;
    if (run.in === level.code) {
        // le résultat est enregistré avant l'animation : un F5 à cet instant ne perd rien
        run.tries = tries; run.won = tries;
        const res = win(level, tries);
        save(true);
        drawSlots('good'); toast.className = 'toast'; sfx('open');
        await puzzle.right();
        if (k !== kit) return;
        showWin(tries, true, res);
    } else {
        run.tries = tries; const shown = run.in; run.in = ''; cur = 0;
        save(true);
        [...slots.children].forEach((s, i) => { s.textContent = shown[i]; s.className = 'slot full bad'; });
        bump(slots); sfx('wrong'); vibrate([40, 40, 60]);
        say(level.wrong[(tries - 1) % level.wrong.length], true);
        stage.classList.add('err');
        await Promise.all([puzzle.wrong(), new Promise(r => setTimeout(r, 650))]);
        stage.classList.remove('err');
        if (k !== kit) return;
        kit.lock = false; drawSlots();
    }
    busy = false;
}
function say(m, bad) {
    toast.textContent = fr(m); toast.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.className = 'toast'; }, 2400);
}

/* ─── Réussite ─── */
function showWin(tries, anim, res = {}) {
    const n = starsFor(tries), best = data.best[level.key], last = level.id === COUNT;
    $('winTitle').textContent = last ? 'Coffre ouvert !' : n === 3 ? 'Code percé !' : 'Code trouvé !';
    $('winStars').innerHTML = stars(n);
    $('winStars').classList.toggle('anim', anim);
    $('winCode').innerHTML = [...level.code].map(c => `<b>${c}</b>`).join('');
    $('winTries').textContent = tries;
    $('winBest').textContent = `${best.t} essai${best.t > 1 ? 's' : ''}`;
    $('winNew').hidden = !res.better;
    const t = totals(); $('winTotal').textContent = `${t.stars} sur ${t.max}`;
    $('winWhy').textContent = fr(level.solution);
    $('nextBtn').hidden = last;
    kit.paused = true;
    open('winOverlay');
    if (anim) for (let i = 0; i < n; i++) setTimeout(() => sfx('star', i), 330 + i * 260);
}

/* ─── Indices ─── */
const hintBadge = () => { $('hintBtn').dataset.n = run.hint || ''; };
function drawHints() {
    $('hints').innerHTML = [0, 1].map(i => i < run.hint
        ? `<div class="hint on"><h3>Indice ${i + 1}</h3><p>${fr(level.hints[i])}</p></div>`
        : `<button class="btn-sky ${i ? 'secondary' : ''}" data-hint="${i + 1}" ${i > run.hint ? 'disabled' : ''}>${i ? 'Voir l\'indice précis' : 'Voir l\'indice léger'}</button>`).join('');
}
$('hints').addEventListener('click', e => {
    const n = +e.target.dataset.hint;
    if (n !== run.hint + 1) return;
    run.hint = n; save(true); sfx('snap'); drawHints(); hintBadge();
});

/* ─── Pause, règles, navigation ─── */
const show = id => { if (busy || isOpen()) return; kit.paused = true; open(id); };
const resume = () => { if (!run.won || !$('winOverlay').classList.contains('open')) kit.paused = false; };
const SETTINGS = { sound: v => setMuted(!v), haptic: setHaptic };
// niveau où le son porte une information : on l'annonce, et on propose de le rétablir s'il est coupé
function soundTip() {
    const on = data.settings.sound !== false, b = $('soundTip');
    b.hidden = !level.sound; b.disabled = on; b.classList.toggle('off', !on);
    $('soundTxt').textContent = on ? 'À jouer avec le son' : 'Son coupé : l\'activer';
}
const applySettings = () => { for (const k in SETTINGS) { const on = data.settings[k] !== false, b = $(k + 'Btn'); SETTINGS[k](on); b.textContent = on ? 'Activé' : 'Coupé'; b.setAttribute('aria-pressed', on); } if (level) soundTip(); };
const pause = () => { applySettings(); show('pauseOverlay'); };
const restart = id => { close(id); run = resetRun(level); cur = 0; save(true); mount(); drawSlots(); hintBadge(); busy = false; };
// quitter un niveau réussi le remet à neuf : il se rejouera depuis le début
const leave = () => { if (run.won) resetRun(level); flush(); };
const toMenu = () => { leave(); location.href = './index.html'; };

$('rulesBtn').onclick = () => show('rulesOverlay');
$('pauseBtn').onclick = pause;
$('hintBtn').onclick = () => { drawHints(); show('hintOverlay'); };
$('resetBtn').onclick = () => { if (busy || isOpen()) return; run.s = structuredClone(level.start); save(true); mount(); sfx('drop'); say('Objets remis en place.'); };
$('resumeBtn').onclick = () => { close('pauseOverlay'); resume(); };
$('restartBtn').onclick = () => restart('pauseOverlay');
$('menuBtn').onclick = $('winMenu').onclick = toMenu;
for (const k in SETTINGS) $(k + 'Btn').onclick = () => { data.settings[k] = data.settings[k] === false; applySettings(); save(true); sfx('snap'); };
$('soundTip').onclick = () => $('soundBtn').onclick();
$('hapticBtn').parentNode.hidden = !navigator.vibrate;
$('againBtn').onclick = () => restart('winOverlay');
$('nextBtn').onclick = () => { close('winOverlay'); leave(); load(level.id + 1); };
bindOverlays(id => { if (id === 'rulesOverlay' && !data.seenRules) { data.seenRules = true; save(true); } resume(); });

// réponse dès l'appui ; `detail` à 0 = activation au clavier d'un bouton qui a le focus
const press = (n, fn) => { n.addEventListener('pointerdown', e => { if (!e.button) fn(e); }); n.addEventListener('click', e => { if (!e.detail) fn(e); }); };
press($('keys'), e => { const c = e.target.closest('[data-k]')?.dataset.k; if (c) type(c); });
press($('del'), erase);
$('ok').onclick = validate;
addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
        const o = document.querySelector('.overlay.open');
        if (!o) pause(); else if (o.id !== 'winOverlay') { close(o.id); resume(); }
    } else if (/^\d$/.test(e.key)) { document.activeElement.blur?.(); type(e.key); }        // Entrée doit ensuite valider, pas réactiver le dernier bouton
    else if (e.key === 'Backspace') { e.preventDefault(); erase(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') select(cur + (e.key === 'ArrowLeft' ? -1 : 1));
    else if (e.key === 'Enter' && !isOpen() && (document.activeElement === document.body || document.activeElement.closest('.panel'))) { e.preventDefault(); validate(); }
});
stage.addEventListener('contextmenu', e => e.preventDefault());

/* ─── Démarrage ─── */
applySettings();
const resumeAt = LEVELS.findIndex(l => l.key === data.current) + 1, asked = +new URLSearchParams(location.search).get('level') | 0;
load(unlocked(asked) ? asked : unlocked(resumeAt) ? resumeAt : 1).then(() => {
    document.body.classList.remove('boot');
    if (kit && !data.seenRules && !isOpen()) show('rulesOverlay');
});

export const current = () => ({ level, run, kit, puzzle, busy });
