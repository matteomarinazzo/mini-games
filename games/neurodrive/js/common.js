// NeuroDrive – common.js : langue, formats, fenêtres, notifications et graphiques partagés par le menu et la page de jeu.
import { TEXT, RULES } from './lang.js';
import { prefs, WEAK } from './storage.js';
import { POPULATIONS, cleanLevels, setupCode } from './core/config.js';

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ─── Langue ─── suit la langue du site (localStorage « lang »), sauf choix propre au jeu ; repli en français comme i18n.js. */
export const siteLang = () => { try { return (localStorage.getItem('lang') || 'FR').toUpperCase(); } catch { return 'FR'; } };
let L = 0;
export function setLang() { const p = prefs.read().lang, l = p === 'auto' ? siteLang() : p; L = l === 'EN' ? 1 : 0; document.documentElement.lang = L ? 'en' : 'fr'; }
setLang();
export const locale = () => (L ? 'en-GB' : 'fr-CH');
export function t(key, v) { const e = TEXT[key]; if (!e) return key; const s = e[L] ?? e[0]; return v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s; }
/** Pluriel simple : clé + « 1 » pour le singulier. */
export const tn = (key, n, v) => t(n > 1 || (L && n === 0) ? key : key + '1', { n: nb(n), ...v });
export function texts(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((e) => { e.textContent = t(e.dataset.i18n); });
    root.querySelectorAll('[data-i18n-title]').forEach((e) => { const s = t(e.dataset.i18nTitle); e.title = s; e.setAttribute('aria-label', s); });
    root.querySelectorAll('[data-i18n-ph]').forEach((e) => { e.placeholder = t(e.dataset.i18nPh); });
}

/** Sur un appareil modeste, la population de 200 n'est pas proposée (sauf si le pilote l'utilise déjà). */
export const popList = (cur) => POPULATIONS.filter((n) => n <= (WEAK ? 100 : 200) || n === cur).map((n) => [n, n]);

/* ─── Formats ─── */
export const nb = (n, d = 0) => (Number(n) || 0).toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/\u202f/g, '\u00a0');
export const lap = (s) => { if (!(s > 0)) return '–'; const ms = Math.round(s * 1000), m = Math.floor(ms / 60000), r = ms - m * 60000; return m + ':' + String(Math.floor(r / 1000)).padStart(2, '0') + '.' + String(r % 1000).padStart(3, '0'); };
/** Chrono d'un objectif, sans zéros inutiles : 0:40, 0:29.5. */
export const aim = (s) => lap(s).replace(/\.?0+$/, '');
export const delta = (s) => (Math.abs(s) < .005 ? '' : s < 0 ? '−' : '+') + Math.abs(s).toFixed(2).replace('.', L ? '.' : ',');
export const pct = (v) => nb(v * 100) + ' %';
export const dist = (m) => (m < 10000 ? nb(m) + ' m' : nb(m / 1000, m < 1e6 ? 1 : 0) + ' km');
export function span(s) { s = Math.round(s); if (s < 60) return s + ' s'; const m = Math.floor(s / 60); if (m < 60) return m + ' min'; const h = Math.floor(m / 60); if (h < 48) return h + ' h ' + String(m % 60).padStart(2, '0'); return nb(Math.floor(h / 24)) + ' ' + t('days'); }
export const date = (ts) => new Date(ts).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });

/* ─── Fenêtres ─── */
const stack = [];
export function open(id) { const e = $(id); if (!e || !e.hidden) return; e.hidden = false; stack.push({ id, back: document.activeElement }); const f = e.querySelector('[data-focus]') || e.querySelector('.modal'); if (f) { if (!f.hasAttribute('tabindex') && f.classList.contains('modal')) f.tabIndex = -1; f.focus({ preventScroll: true }); } document.dispatchEvent(new CustomEvent('nd:open', { detail: id })); }
export function close(id) { const e = $(id); if (!e || e.hidden) return; e.hidden = true; const k = stack.findIndex((s) => s.id === id), s = k >= 0 ? stack.splice(k, 1)[0] : null; if (s && s.back && s.back.focus) s.back.focus({ preventScroll: true }); document.dispatchEvent(new CustomEvent('nd:close', { detail: id })); }
export const opened = () => (stack.length ? stack[stack.length - 1].id : '');
document.addEventListener('click', (e) => { const x = e.target.closest('[data-close]'); if (x) { close(x.closest('.overlay').id); return; } if (e.target.classList && e.target.classList.contains('overlay') && 'soft' in e.target.dataset) close(e.target.id); });
document.addEventListener('keydown', (e) => {
    const id = opened(); if (!id) return; const o = $(id);
    if (e.key === 'Escape' && ('soft' in o.dataset)) { e.stopPropagation(); close(id); }
    if (e.key === 'Tab') { const f = [...o.querySelectorAll('button, input, select, a[href], [tabindex="0"], summary')].filter((q) => !q.disabled && q.offsetParent); if (!f.length) return; const a = f[0], b = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || !o.contains(document.activeElement))) { e.preventDefault(); b.focus(); } else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); } }
}, true);
export const X = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const shell = (id, html, soft = true) => { let o = $(id); if (!o) { o = document.createElement('div'); o.className = 'overlay'; o.id = id; o.hidden = true; document.body.appendChild(o); } if (soft) o.dataset.soft = ''; o.innerHTML = html; return o; };

/** Demande de confirmation ou choix. choices : [{ id, label, kind }]. Renvoie l'id choisi ou null. */
export function ask({ title, text, html, choices, input, wide }) {
    return new Promise((done) => {
        const o = shell('askOverlay', `<div class="modal ${wide ? '' : 'small'}" role="alertdialog" aria-modal="true" aria-labelledby="askT"><button class="modal-close" data-close aria-label="${esc(t('close'))}">${X}</button><h2 id="askT">${esc(title)}</h2>${html || (text ? `<p>${esc(text)}</p>` : '')}${input ? `<label class="field"><span>${esc(input.label)}</span><input id="askInput" maxlength="${input.max || 20}" value="${esc(input.value || '')}" autocomplete="off" data-focus></label>` : ''}<div class="stack">${choices.map((c, i) => `<button class="btn ${c.kind || ''}" data-c="${c.id}" ${!input && i === 0 ? 'data-focus' : ''}>${esc(c.label)}</button>`).join('')}</div></div>`);
        let ans = null; const end = (e) => { if (e.detail !== 'askOverlay') return; document.removeEventListener('nd:close', end); done(ans); }; document.addEventListener('nd:close', end);
        o.onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; ans = input ? { id: b.dataset.c, value: $('askInput').value.trim() } : b.dataset.c; close('askOverlay'); };
        o.onkeydown = (e) => { if (input && e.key === 'Enter' && e.target.id === 'askInput') o.querySelector('[data-c]').click(); };
        open('askOverlay');
    });
}
export const sure = (title, text, label, danger = true) => ask({ title, text, choices: [{ id: 'ok', label, kind: danger ? 'danger' : 'primary' }, { id: 'no', label: t('cancel') }] }).then((r) => r === 'ok');

export function rules() { shell('rulesOverlay', `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="rulesT"><button class="modal-close" data-close aria-label="${esc(t('close'))}">${X}</button><h2 id="rulesT">${esc(t('rules'))}</h2>${RULES[L].map(([h, list]) => `<section><h3>${h}</h3><ul>${list.map((l) => `<li>${l}</li>`).join('')}</ul></section>`).join('')}</div>`); open('rulesOverlay'); }

/* ─── Notifications ─── */
let box = null;
export function toast(html, kind = '', ms = 3600) { if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); } while (box.children.length > 3) box.firstChild.remove(); const e = document.createElement('div'); e.className = 'toast ' + kind; e.innerHTML = html; box.appendChild(e); setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 260); }, ms); }

/* ─── Courbe ─── series : [{ name, color, pts: [[x, y]] }] ; fmt formate y ; une info-bulle suit le pointeur. */
export const CHART = ['#1f9fd0', '#c98a2b'];
export function chart(el, { series, fmt, xName, low, high, empty, h = 150 }) {
    const pts = series.flatMap((s) => s.pts); if (pts.length < 2) { el.innerHTML = `<p class="none">${esc(empty || t('noData'))}</p>`; el.onpointermove = null; return; }
    const W = Math.max(220, el.clientWidth || 300), P = { l: 52, r: 10, t: 8, b: 22 }; let x0 = Infinity, x1 = -Infinity, y0 = low ?? Infinity, y1 = high ?? -Infinity; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (y1 - y0 < 1e-9) { y1 += 1; y0 = Math.max(0, y0 - 1); } if (x1 === x0) x1++;
    const nice = (r) => { const p = Math.pow(10, Math.floor(Math.log10(r))), f = r / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; }, st = nice((y1 - y0) / 3), a = low ?? Math.floor(y0 / st) * st, b = high ?? Math.ceil(y1 / st) * st, X_ = (x) => P.l + (x - x0) / (x1 - x0) * (W - P.l - P.r), Y = (y) => P.t + (b - y) / (b - a) * (h - P.t - P.b);
    let s = `<svg viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" role="img" aria-label="${esc(series.map((q) => q.name).join(', '))}">`;
    for (let y = a; y <= b + st * .01; y += st) s += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(y).toFixed(1)}" y2="${Y(y).toFixed(1)}" class="grid"/><text x="${P.l - 7}" y="${(Y(y) + 3.5).toFixed(1)}" text-anchor="end">${esc(fmt(y, true))}</text>`;
    for (const x of [x0, x1]) s += `<text x="${X_(x).toFixed(1)}" y="${h - 5}" text-anchor="${x === x0 ? 'start' : 'end'}">${nb(x)}</text>`;
    for (const q of series) if (q.pts.length) s += `<polyline fill="none" stroke="${q.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${q.pts.map(([x, y]) => X_(x).toFixed(1) + ',' + Y(y).toFixed(1)).join(' ')}"/>`;
    el.innerHTML = `${series.length > 1 ? `<div class="legend">${series.map((q) => `<span><i style="background:${q.color}"></i>${esc(q.name)}</span>`).join('')}</div>` : ''}<div class="plot">${s}<line class="cross" y1="${P.t}" y2="${h - P.b}" visibility="hidden"/></svg><div class="tip" hidden></div></div>`;
    const plot = el.querySelector('.plot'), cross = plot.querySelector('.cross'), tip = plot.querySelector('.tip');
    const hide = () => { cross.setAttribute('visibility', 'hidden'); tip.hidden = true; };
    plot.onpointermove = (e) => { const r = plot.getBoundingClientRect(), gx = x0 + ((e.clientX - r.left) - P.l) / (W - P.l - P.r) * (x1 - x0); let near = null; const rows = series.map((q) => { let m = null; for (const p of q.pts) if (!m || Math.abs(p[0] - gx) < Math.abs(m[0] - gx)) m = p; if (m && (!near || Math.abs(m[0] - gx) < Math.abs(near - gx))) near = m[0]; return m && [q, m]; }).filter(Boolean); if (near === null) return; const x = X_(near); cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible'); tip.hidden = false; tip.innerHTML = `<b>${esc(xName || t('generation'))} ${nb(near)}</b>${rows.map(([q, m]) => `<span><i style="background:${q.color}"></i>${esc(q.name)} <strong>${esc(fmt(m[1]))}</strong></span>`).join('')}`; tip.style.left = clampPx(x - tip.offsetWidth / 2, W - tip.offsetWidth) + 'px'; };
    plot.onpointerleave = hide; plot.onpointercancel = hide;
}
const clampPx = (v, m) => Math.max(0, Math.min(m, v));
/** Les six courbes de suivi d'un pilote, à partir de son historique agrégé. */
export function charts(root, h, only) {
    const col = (k, f = (v) => v) => h.map((r) => [r[0], f(r[k])]), laps = h.filter((r) => r[3] > 0).map((r) => [r[0], r[3]]), P = (v) => pct(v), N = (v) => nb(v);
    const defs = { fit: { title: t('chFit'), series: [{ name: t('best'), color: CHART[0], pts: col(1) }, { name: t('average'), color: CHART[1], pts: col(2) }], fmt: N, low: 0 }, lap: { title: t('chLap'), series: [{ name: t('bestLap'), color: CHART[0], pts: laps }], fmt: (v, ax) => (ax ? lap(v).slice(0, -4) : lap(v)), empty: t('noLapYet') }, rate: { title: t('chRate'), series: [{ name: t('rate'), color: CHART[0], pts: col(4) }], fmt: P, low: 0, high: 1 }, laps: { title: t('chLaps'), series: [{ name: t('laps'), color: CHART[0], pts: col(5) }], fmt: N, low: 0 }, div: { title: t('chDiv'), series: [{ name: t('diversity'), color: CHART[0], pts: col(6) }], fmt: P, low: 0 }, hits: { title: t('chHits'), series: [{ name: t('hits'), color: CHART[0], pts: col(7) }], fmt: N, low: 0 } };
    const keys = only || Object.keys(defs); if (root.childElementCount !== keys.length) root.innerHTML = keys.map((k) => `<figure class="chart" data-k="${k}"><figcaption></figcaption><div></div></figure>`).join('');
    keys.forEach((k, i) => { const f = root.children[i]; f.firstElementChild.textContent = defs[k].title; chart(f.lastElementChild, { ...defs[k], h: only ? 128 : 150 }); });
}
/** Niveaux des sept pièces d'une voiture { levels, setup }, plus une mention si ses réglages ont été modifiés. */
export const levelText = (c) => Object.values(cleanLevels(c.levels)).join('\u2060-\u2060') + (setupCode(c.setup) ? ' ' + t('tuned') : '');
/** Libellés du réseau : entrées dans l'ordre du simulateur puis sorties. */
export const netNames = (angles, extra) => angles.map((a) => (a === 0 ? t('rayFront') : t(a < 0 ? 'rayLeft' : 'rayRight', { a: Math.abs(a) }))).concat(extra.map((k) => t('in_' + k)), [t('throttle'), t('brake'), t('steering')]);
