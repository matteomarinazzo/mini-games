// Moteur : boucle à pas fixe 60 Hz (physique identique au Python : 3 px/frame, saut -6, gravité .5).
import { markDone, unlocked, getTries, addTry } from './progress.js';
import { COUNT, WORLDS, worldOf, TEST } from './levels/manifest.js';
import { applyTheme } from './themes.js';

const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d'), W = 800, H = 600, PW = 26, PH = 32;
let n = Math.max(1, Math.min(COUNT, +new URLSearchParams(location.search).get('level') || 1));

// Niveau verrouillé, pas encore créé ou monde non publié : retour au menu.
// En local (localhost, réseau 192.168 / 10.), tous les niveaux créés restent ouverts pour tester avec ?level=N.
const DEV = /^(localhost$|127\.|192\.168\.|10\.)/.test(location.hostname);
if (n > WORLDS[worldOf(n)].lastMade || (!DEV && !unlocked(n))) {
    location.replace('index.html');
    await new Promise(() => { });
}
let wi, WD, L, fails, T; // [NEW] T = thème du monde courant

// Titre en haut ; en mode test, on ajoute le numéro de la scène
const title = (i = 0) => { $('hudLevel').textContent = (WORLDS.length > 1 ? WD.name + ' · ' : '') + 'Niveau ' + (n - WD.first + 1) + (i ? ' · Scène ' + (i + 1) : ''); };

// Charge un niveau en mémoire (sans recharger la page => le plein écran / lock paysage restent actifs)
async function loadLevel(num) {
    n = num; wi = worldOf(n); WD = WORLDS[wi];
    T = applyTheme(wi); // [NEW] fond + variables CSS du monde courant
    L = (await import('./levels/' + WD.id + '.js')).LEVELS[n]; // un seul fichier par monde
    fails = getTries(n);
    title();
    $('hudFails').textContent = 'Échec N°' + fails;
    history.replaceState(null, '', 'game.html?level=' + n); // l'URL suit le niveau (F5 reste cohérent)
}
await loadLevel(n);

// [NEW] Jetons de couleur du thème ('bg', 'room', 'dark', 'light') ; un hex passe tel quel (monde 1 inchangé)
const col = c => T.c[c] ?? c;
const SAW = { teeth: '#7d7d8c', body: '#d6d6de', hub: '#333' }; // [NEW]

// --- Dessins : tracés SVG écrits ici, colorés par le thème (aucun fichier image) ---
const P = d => new Path2D(d);
const ART = {
    spike: P('M0 10L6 0l6 10 1 0 6-10 6 10z'),                                      // 25 x 10
    body: P('M7 7a6 6 0 1 0 12 0a6 6 0 1 0-12 0zM12.5 13h1a4.5 4.5 0 0 1 4.5 4.5v2a4.5 4.5 0 0 1-4.5 4.5h-1a4.5 4.5 0 0 1-4.5-4.5v-2a4.5 4.5 0 0 1 4.5-4.5z'), // 26 x 32
    run: [['M9.5 15L6.5 22M16.5 15L19.5 22', 'M11 23V30M15 23V30'], ['M9.5 15L5 19M16.5 15L21 10.5', 'M11 23L6 30M15 23L21 29'], ['M9.5 15L5 10.5M16.5 15L21 19', 'M11 23L7 30M15 23L19 30']].map(f => f.map(P)), // [bras, jambes]
    door: P('M3 30V13a12 12 0 0 1 24 0V30z'), glow: P('M6.5 30V13.5a8.5 8.5 0 0 1 17 0V30z'), // 30 x 30
    core: P('M12.4 19a2.6 6.5 0 1 0 5.2 0a2.6 6.5 0 1 0-5.2 0z'), shine: P('M9 12.5a6 6 0 0 1 12 0')
};
function drawHero(f) {
    ctx.fillStyle = ctx.strokeStyle = T.hero; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.fill(ART.body);
    ctx.lineWidth = 3; ctx.stroke(ART.run[f][0]);
    ctx.lineWidth = 3.5; ctx.stroke(ART.run[f][1]);
}
function drawPortal(e) {
    const [line, c0, c1, c2] = T.portal;
    ctx.save(); ctx.translate(e.x, e.y);
    if (e.q) { ctx.translate(e.w / 2, e.h / 2); ctx.rotate(e.q * Math.PI / 2); ctx.translate(-e.w / 2, -e.h / 2); } // salle pivotée
    ctx.scale(e.w / 30, e.h / 30);
    ctx.fillStyle = line; ctx.fill(ART.door);
    ctx.save(); ctx.clip(ART.glow); ctx.translate(6.5, 5); ctx.scale(17, 25); // dégradé ovale à la taille de la porte
    const g = ctx.createRadialGradient(.5, .6, 0, .5, .6, .65);
    g.addColorStop(0, c0); g.addColorStop(.55, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1, 1); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill(ART.core);
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.stroke(ART.shine);
    ctx.restore();
}
// Boutons mobiles : couleurs = variables CSS du thème (--accent, --bg), donc ils changent avec le monde
const pad = (d, r) => `<svg viewBox="0 0 64 68" aria-hidden="true"><rect class="lip" x="3" y="9" width="58" height="56" rx="${r}"/><g class="cap"><rect class="face" x="3" y="3" width="58" height="56" rx="${r}"/><path class="hi" d="M${r * .9} 8.5H${64 - r * .9}"/><path class="ico" d="${d}"/></g></svg>`;
$('btnL').innerHTML = pad('M38 18L23 31L38 44Z', 17);
$('btnR').innerHTML = pad('M26 18L41 31L26 44Z', 17);
$('btnJ').innerHTML = pad('M32 15L46 30H37V43H27V30H18Z', 28);

const keys = { l: 0, r: 0, j: 0 };
let S;

// --- Transition de victoire : la caméra zoome sur le portail (qui reste au sol) jusqu'à le traverser (flash clair, GROW),
// puis le niveau suivant démarre dans le flash et dézoome : on sort de SON portail (SHRINK).
const ZOOM = 16, GROW = 50, HOLD = 8, WIN_T = GROW + HOLD, SHRINK = 50, INTRO_T = HOLD + SHRINK; // [NEW] FLASH -> T.flash
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
// Portail visible = dans l'écran et pas marqué hidden (portal.hidden ou L.hidePortal)
const visible = o => !o.hidden && !L.hidePortal && o.x + o.w > 0 && o.x < W && o.y + o.h > 0 && o.y < H;

// Mode test (TEST dans manifest.js) : save = la scène où on se trouve, telle qu'elle était à l'entrée
let save = null;
const copy = r => ({ ...r, ents: r.ents.map(e => ({ ...e })), rules: r.rules.map(q => ({ ...q })), portal: { ...r.portal } });
function reset(full) {
    if (full || save?.n !== n) save = null;
    title();
    const b = L.build();
    const initF = b.f ? { ...b.f } : {};
    S = {
        ...b, E: Object.fromEntries(b.ents.map(e => [e.id, e])), f: initF, parts: [], mode: 'play', t: 0, wt: 0, b: [...L.bounds], clip: b.clip ?? b.portal.y + b.portal.h, hit, die, turn, enter, SL: b.ents.find(e => e.k === 'slope'), // [V3] sol penché (opt-in)
        p: { x: L.start.x, y: L.start.y, vy: 0, g: false, fall: false, f: 1, run: 0, mv: false, coy: 0 },
        rot: initF.rot ?? initF.rotation ?? initF.angle ?? 0
    };
    prep([...S.ents, S.portal]);
    if (save) enter(save.room, save.i);
    $('dead').hidden = true;
}
// Place de départ des scies sur trajet (e.path) et des éléments écrits pour un autre côté de la salle (e.sd = 1, 2, 3 quarts de tour)
function prep(ents) {
    for (const e of ents) {
        if (e.path) [e.x, e.y] = onPath(e.path, e.d);
        for (let i = 0; i < (e.sd || 0); i++) quarter(e, -1);
        if (e.k === 'laser') e.heat = e.on === false || e.cyc ? 0 : e.warm ?? WARM; // déjà chaud s'il est allumé au départ
    }
    for (const e of ents) if (e.k === 'laser') e.pts = e.on === false || e.cyc ? null : trace(e, ents);
}
// Pivote un élément d'un quart de tour autour du centre (400, 300). q = 1 : la droite passe en bas ; q = -1 : la gauche passe en bas
const TURN = { floor: ['left', 'right'], left: ['ceil', 'floor'], ceil: ['right', 'left'], right: ['floor', 'ceil'] };
function quarter(e, q) {
    const spin = (x, y) => q > 0 ? [700 - y, x - 100] : [y + 100, 700 - x];
    if (e.k === 'saw') {
        const s = e.side || 'floor', wall = s === 'left' || s === 'right';
        [e.x, e.y] = spin(e.x, e.y);
        if (!e.free) e.fy = wall ? (q > 0 ? e.fy - 100 : 700 - e.fy) : (q > 0 ? 700 - e.fy : e.fy + 100);
        e.side = TURN[s][q > 0 ? 0 : 1];
        return;
    }
    if (e.k === 'laser') { [e.x, e.y] = spin(e.x, e.y); e.a += 90 * q; return; }
    const w = e.w, h = e.h, box = (x, y) => { const [a, b] = spin(x, y), [c, d] = spin(x + w, y + h); return [Math.min(a, c), Math.min(b, d)]; };
    if (e.tx !== undefined) [e.tx, e.ty] = box(e.tx, e.ty);
    [e.x, e.y] = box(e.x, e.y); e.w = h; e.h = w;
    if (e.k === 'spike') e.r = ((e.r || 0) + q + 4) % 4;
    if (e.k === 'mirror') e.m *= -1;
    if (e.door || e.k === 'fake') e.q = (e.q || 0) + q;
}
// s.turn(q) : toute la salle pivote, le mur touché devient le sol. Le jeu est figé pendant l'animation.
const SPIN = 26;
function turn(q) {
    const s = S, p = s.p, cx = p.x + 13, cy = p.y + 16;
    s.portal.door = true;
    for (const e of [...s.ents, s.portal]) quarter(e, q);
    p.x = (q > 0 ? 700 - cy : cy + 100) - 13; p.y = (q > 0 ? cx - 100 : 700 - cx) - 21; p.vy = 0; p.g = false; p.coy = 0;
    s.clip = H; s.rot = q * 90; s.spin = SPIN;
}
// s.enter(room, i) : change de salle sans quitter le niveau. room = { start, ents, portal, rules, bounds, f, onPortal } comme un petit niveau.
function enter(room, i) {
    const s = S, p = s.p;
    if (TEST && DEV) { save = { n, i, room }; room = copy(room); title(i); }
    Object.assign(s, { ents: room.ents, E: Object.fromEntries(room.ents.map(e => [e.id, e])), SL: room.ents.find(e => e.k === 'slope'), rules: room.rules, portal: room.portal, onPortal: room.onPortal,
        f: { ...room.f }, b: [...(room.bounds || L.bounds)], clip: room.clip ?? room.portal.y + room.portal.h, room: i, flash: 22, t0: s.t, blasts: [] });
    Object.assign(p, { x: room.start.x, y: room.start.y, vy: 0, g: false, fall: false, f: 1, coy: 0, jCharge: 0 });
    prep([...s.ents, s.portal]);
}
const hit = e => { const p = S.p; return p.x + 4 < e.x + e.w && p.x + 22 > e.x && p.y + 2 < e.y + e.h && p.y + PH > e.y; };
function die() {
    if (S.mode !== 'play') return;
    S.mode = 'dead'; S.t = 0; fails = addTry(n); $('hudFails').textContent = 'Échec N°' + fails;
    const p = S.p; p.jCharge = 0;
    for (let i = 0; i < 20; i++) S.parts.push({ x: p.x + 13, y: p.y + 16, vx: (Math.random() - .5) * 8, vy: -Math.random() * 7, l: 70 });
}
// Scies. e.side = surface d'où elle sort : 'floor' (défaut), 'ceil', 'left', 'right' ; e.fy = position de cette surface (y, ou x pour un mur).
// Centre actuel [x, y] : enterrée derrière la surface (out=0) -> à sa place (out=1)
const sawPos = e => {
    const k = 1 - (e.out ?? 0), s = e.side;
    if (e.free) return [e.x, e.y]; // scie entière, sans surface
    if (s === 'left') return [e.x + k * (e.fy - e.r - e.x), e.y];
    if (s === 'right') return [e.x + k * (e.fy + e.r - e.x), e.y];
    return [e.x, e.y + k * (e.fy + (s === 'ceil' ? -e.r : e.r) - e.y)];
};
// Point situé à la distance d le long d'un trajet fermé [[x,y],...] (e.path)
function onPath(pts, d) {
    const len = i => { const a = pts[i], b = pts[(i + 1) % pts.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
    const L = pts.reduce((t, _, i) => t + len(i), 0);
    d = (d % L + L) % L;
    for (let i = 0; ; i++) {
        const l = len(i);
        if (d <= l) { const a = pts[i], b = pts[(i + 1) % pts.length]; return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; }
        d -= l;
    }
}
// [V2] Un 'solid' bloque côtés + dessous, sauf oneWay:true (traversable sauf atterrissage par le haut) et solid:false (fantôme)
// [V3] Hauteur du sol penché sous l'abscisse x (interpolation linéaire) ; null hors de [x1,x2]
const slopeY = (e, x) => x < e.x1 || x > e.x2 ? null : e.y1 + (e.y2 - e.y1) * (x - e.x1) / (e.x2 - e.x1);
const blocks = e => e.k === 'solid' && e.on !== false && !e.oneWay && e.solid !== false;
// ─── Monde 3 : rayons, miroirs, récepteurs, caisses (rien ne change pour les niveaux qui n'en ont pas) ───
// laser : { x, y, a } a = angle en degrés (0 droite, 90 bas, 180 gauche, 270 haut). Options :
//   on:false = éteint ; warm = frames de préchauffe (trait fin, inoffensif) ; cyc:[allumé, éteint, décalage] ; va / vx / vy = mouvement
//   wire:true = fil : ne tue pas, e.cut devient vrai quand on le touche
// mirror : { x, y, w, h, m } m = 1 pour /, -1 pour \   ·   solid + sensor:true = récepteur (e.lit)   ·   solid + burn:n = se détruit après n frames de rayon
// solid + crate:true = caisse : on la pousse, elle tombe, elle arrête les rayons
const WARM = 14;
// Premier obstacle rencontré depuis (x, y) dans la direction (dx, dy)
function cast(ents, x, y, dx, dy) {
    let t = 1500, hit = null;
    for (const e of ents) {
        if (e.on === false) continue;
        if (e.k === 'mirror') {
            const ax = e.x, ay = e.m > 0 ? e.y + e.h : e.y, ex = e.w, ey = e.m > 0 ? -e.h : e.h, det = dx * ey - dy * ex;
            if (Math.abs(det) < 1e-6) continue;
            const u = ((ax - x) * ey - (ay - y) * ex) / det, v = ((ax - x) * dy - (ay - y) * dx) / det;
            if (u > .5 && u < t && v >= 0 && v <= 1) { t = u; hit = e; }
        } else if (e.k === 'solid' && e.solid !== false) {
            let [a, b] = slab(e.x, e.y, e.x + e.w, e.y + e.h, x, y, dx, dy);
            if (a > b || b < .01) continue;
            if (a < 0) { if (!e.crate) continue; a = 0; } // émetteur dans le mur : on l'ignore ; caisse collée à l'émetteur : elle bouche
            if (a < t) { t = a; hit = e; }
        }
    }
    return [t, hit];
}
// Entrée / sortie d'une droite dans un rectangle (a > b = raté)
function slab(x1, y1, x2, y2, x, y, dx, dy) {
    let a = -1e9, b = 1e9;
    for (const [o, d, lo, hi] of [[x, dx, x1, x2], [y, dy, y1, y2]]) {
        if (Math.abs(d) < 1e-9) { if (o <= lo || o >= hi) return [1, 0]; continue; }
        const p = (lo - o) / d, q = (hi - o) / d;
        a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q));
    }
    return [a, b];
}
// Trajet complet du rayon, rebonds compris ; e.end = ce qu'il touche au bout
function trace(e, ents) {
    let x = e.x, y = e.y, dx = Math.cos(e.a * Math.PI / 180), dy = Math.sin(e.a * Math.PI / 180);
    const pts = [[x, y]];
    for (let i = 0; i < 9; i++) {
        const [t, hit] = cast(ents, x, y, dx, dy);
        x += dx * t; y += dy * t; pts.push([x, y]); e.end = hit;
        if (hit?.k !== 'mirror') break;
        const l = Math.hypot(hit.w, hit.h), nx = hit.h / l, ny = (hit.m > 0 ? 1 : -1) * hit.w / l, d = 2 * (dx * nx + dy * ny);
        dx -= d * nx; dy -= d * ny;
    }
    return pts;
}
function lasers(s) {
    const p = s.p;
    for (const e of s.ents) if (e.sensor) e.lit = false;
    for (const e of s.ents) if (e.k === 'laser') {
        if (e.cyc) e.on = (s.t - (s.t0 || 0) + (e.cyc[2] || 0)) % (e.cyc[0] + e.cyc[1]) < e.cyc[0];
        if (e.va) e.a += e.va;
        if (e.vx) e.x += e.vx;
        if (e.vy) e.y += e.vy;
        const w = e.warm ?? WARM;
        e.cut = false;
        if (e.on === false) { e.heat = 0; e.pts = null; continue; }
        e.heat = Math.min(w, (e.heat || 0) + 1);
        e.pts = trace(e, s.ents);
        const fire = e.heat >= w;
        for (let i = 1; i < e.pts.length && (fire || e.wire); i++) {
            const [x, y] = e.pts[i - 1], [X, Y] = e.pts[i], l = Math.hypot(X - x, Y - y);
            if (l < .01) continue;
            const [a, b] = slab(p.x + 6, p.y + 3, p.x + 20, p.y + 31, x, y, (X - x) / l, (Y - y) / l);
            if (a <= b && b > 0 && a < l) { if (e.wire) e.cut = true; else die(); break; }
        }
        const q = e.end;
        if (fire && !e.wire && q) {
            if (q.sensor) q.lit = true;
            if (q.burn && --q.burn <= 0) {
                q.on = false;
                for (let i = 0; i < 12; i++) s.parts.push({ x: q.x + Math.random() * q.w, y: q.y + Math.random() * q.h, vx: (Math.random() - .5) * 4, vy: -Math.random() * 3, l: 40 });
            }
        }
    }
}
// Pousse une caisse de d px (et celles qui la suivent). false = bloquée
function shove(s, c, d) {
    const x = c.x + d, line = [];
    for (const e of s.ents) if (e !== c && blocks(e) && x < e.x + e.w && x + c.w > e.x && c.y < e.y + e.h && c.y + c.h > e.y + 3) {
        if (!e.crate) return false;
        line.push(e);
    }
    for (const e of line) if (!shove(s, e, d)) return false;
    c.x = x;
    return true;
}
function crates(s) {
    const p = s.p;
    for (const c of s.ents) if (c.crate && c.on !== false) {
        const foot = c.y + c.h;
        c.vy = (c.vy || 0) + .5;
        let y = c.y + c.vy, land = false;
        for (const e of s.ents) if (e !== c && e.k === 'solid' && e.on !== false && e.solid !== false && c.x + 2 < e.x + e.w && c.x + c.w - 2 > e.x
            && foot <= e.y + (e.mv ? 12 : 1) && y + c.h >= e.y) { y = Math.min(y, e.y - c.h); land = true; }
        if (!land && c.vy > 2.5 && p.x + 6 < c.x + c.w && p.x + 20 > c.x && p.y < y + c.h && p.y + 20 > y) die(); // écrasé
        c.y = y;
        if (land) c.vy = 0;
        if (c.y > H + 60) c.on = false;
    }
}
// ─── Monde 4 : bombes (rien ne change pour les niveaux qui n'en ont pas) ───
// bomb : { x, y } = centre. Elle roule quand on marche dedans, et s'allume (sauf touch:false). Options :
//   fuse = durée de la mèche en frames ; R = rayon du souffle ; cr = demi-largeur du cratère ; delay = retard en réaction en chaîne
//   hang:y = pendue au plafond y (hang = null la lâche) ; vx + fr (1 = ne ralentit pas) = elle roule ; dud:true = pétard mouillé (e.fizz devient vrai)
// Le souffle tue s'il nous voit (un solide protège), détruit soft:true (murs fragiles) et tile:true (dalles, sur la largeur du cratère), et allume les autres bombes.
const light = (e, t = e.fuse ?? 70) => { if (e.on === false) return; e.t = e.lit ? Math.min(e.t, t) : t; e.lit = true; };
const gap2 = (o, x, y) => Math.hypot(Math.max(o.x - x, 0, x - o.x - o.w), Math.max(o.y - y, 0, y - o.y - o.h)); // distance d'un point à un rectangle
function explode(s, e) {
    const R = e.R ?? 62, cr = e.cr ?? 30;
    e.on = false; s.shake = 10;
    s.blasts = [...(s.blasts || []), { x: e.x, y: e.y, R, t: 0 }];
    for (const o of s.ents) {
        if (o.on === false) continue;
        if (o.k === 'bomb') { if (Math.hypot(o.x - e.x, o.y - e.y) < R) light(o, o.delay ?? 8); continue; }
        if (!(o.tile ? Math.abs(o.x + o.w / 2 - e.x) < cr : o.soft) || gap2(o, e.x, e.y) >= R) continue;
        o.on = false;
        for (let i = 0; i < 3; i++) s.parts.push({ x: o.x + Math.random() * o.w, y: o.y + Math.random() * Math.min(o.h, 30), vx: (Math.random() - .5) * 9, vy: -2 - Math.random() * 6, l: 60, c: T.bg });
    }
}
function bombs(s) {
    const p = s.p;
    for (const e of s.ents) if (e.k === 'bomb' && e.on !== false) {
        const r = e.r ?? 12;
        if (e.hang == null) {
            const foot = e.y + r;
            e.vy = (e.vy || 0) + .5;
            let y = e.y + e.vy, land = false;
            for (const o of s.ents) if (o.k === 'solid' && o.on !== false && o.solid !== false && e.x >= o.x && e.x < o.x + o.w && foot <= o.y + (o.mv ? 12 : 1) && y + r >= o.y) { y = Math.min(y, o.y - r); land = true; }
            e.y = y;
            if (land) e.vy = 0;
            if (p.mv && (e.x - p.x - 13) * p.f > 0 && p.x + 4 < e.x + r && p.x + 22 > e.x - r && p.y + 30 > e.y - r && p.y < e.y + r) { e.vx = p.f * 3.4; if (e.touch !== false) light(e); }
            if (e.vx) {
                e.x += e.vx; e.a = (e.a || 0) + e.vx / r;
                if (land) e.vx = Math.abs(e.vx) < .1 ? 0 : e.vx * (e.fr ?? .985);
                for (const o of s.ents) if (blocks(o) && o.y < e.y + r - 3 && o.y + o.h > e.y - r && e.x + r > o.x && e.x - r < o.x + o.w) { e.x = e.vx > 0 ? o.x - r : o.x + o.w + r; e.vx *= -.25; }
            }
            if (e.y > H + 60) e.on = false;
        }
        if (e.lit && --e.t <= 0) {
            if (!e.dud) { explode(s, e); continue; }
            e.lit = e.dud = false; e.fizz = true;
            for (let i = 0; i < 8; i++) s.parts.push({ x: e.x, y: e.y - r, vx: (Math.random() - .5) * 2, vy: -2 - Math.random() * 3, l: 34, c: '#8d8a86' });
        }
    }
    if (!s.blasts?.length) return;
    s.blasts = s.blasts.filter(b => b.t < 26);
    for (const b of s.blasts) {
        if (b.t++ > 5 || gap2({ x: p.x + 5, y: p.y + 3, w: 16, h: 28 }, b.x, b.y) >= b.R - 4) continue;
        for (const y of [p.y + 6, p.y + 16, p.y + 27]) { // tête, corps, pieds : un seul point visible suffit
            const dx = p.x + 13 - b.x, dy = y - b.y, d = Math.hypot(dx, dy) || 1;
            if (cast(s.ents, b.x, b.y, dx / d, dy / d)[0] >= d) { die(); break; }
        }
    }
}
function step() {
    const s = S, p = s.p; s.t++;
    // [V6] Rotation de la vue (s.f.rot / s.f.rotation / s.f.angle : 90, 180, 270)
    const targetRot = s.f.rot ?? s.f.rotation ?? s.f.angle ?? 0;
    if (s.f.rotDirect) {
        s.rot = targetRot;
    } else {
        if (s.rot === undefined) s.rot = targetRot;
        else if (s.rot !== targetRot) {
            let diff = targetRot - s.rot;
            diff = ((diff + 180) % 360 + 360) % 360 - 180;
            if (Math.abs(diff) < 0.2) s.rot = targetRot;
            else s.rot += diff * (s.f.rotSpeed ?? 0.15);
        }
    }
    if (s.flash) s.flash--;
    if (s.shake) s.shake--;
    if (s.spin) { s.spin--; return; } // salle en train de pivoter
    for (const e of s.ents) if (e.push) e.ox = e.x; // position du mur avant cette frame
    for (const q of s.parts) { q.x += q.vx; q.y += q.vy; q.vy += .4; q.l--; }
    if (s.mode === 'dead') { if (s.t === 35) $('dead').hidden = false; return; }
    if (s.mode === 'intro') { s.wt++; if (s.wt >= INTRO_T) { s.mode = 'play'; s.t = 0; } return; }
    if (s.mode === 'win') {
        s.wt++;
        if (s.wt === WIN_T && !s.loading) {
            s.loading = 1;
            markDone(n);
            if (n < WD.lastMade) {
                // Niveau suivant en mémoire, SANS recharger la page => landscape conservé
                loadLevel(n + 1).then(() => { reset(); S.mode = 'intro'; S.wt = 0; });
            } else {
                // Fin de monde : retour au menu, sur le monde suivant s'il existe (monde inachevé : on reste dessus)
                location.replace('index.html?world=' + (wi + (n === WD.last && WORLDS[wi + 1] ? 2 : 1)));
            }
        }
        return;
    }
    const dx = (keys.r - keys.l) * (s.f.inv ? -3 : 3);
    p.mv = !!dx && !p.fall;

    if (p.mv) {
        // Les 'solid' bloquent aussi sur les côtés (on ne traverse plus les murs ni les dessous de plateformes)
        const ov = () => s.ents.some(e => blocks(e) && p.x + 4 < e.x + e.w && p.x + 22 > e.x && p.y < e.y + e.h && p.y + PH > e.y + 3); // [V2] blocks()
        const px = p.x, was = ov();
        p.x = Math.max(s.b[0], Math.min(s.b[1], p.x + dx)); p.f = dx > 0 ? 1 : -1; p.run++;
        if (!was && ov()) {
            const c = p.g && s.ents.find(e => e.crate && blocks(e) && p.x + 4 < e.x + e.w && p.x + 22 > e.x && p.y < e.y + e.h && p.y + PH > e.y + 3);
            p.x = px;
            if (c && shove(s, c, dx / 2)) p.x += dx / 2; // caisse : on la pousse, deux fois moins vite
        }
    }
    // [V5] Coyote time : marge accrue si le saut chargé est actif (14 frames au lieu de 6)
    const isCJ = !!(s.f.chargeJump || s.f.cj);
    const maxCoy = s.f.coyMargin ?? (isCJ ? 14 : 6);
    if (p.g) p.coy = maxCoy; else if (p.coy > 0) p.coy--;

    // [V5] Saut chargé : si s.f.chargeJump, maintien = saut modulé entre bornes (défaut : -13.5 tap -> -2.5 maintien 2s)
    // Configurable via s.f.jumpMax / s.f.jumpMin (ou s.f.cjMax / s.f.cjMin, s.f.jumpTap / s.f.jumpHold)
    // Mode inverse (maintenir pour sauter haut) : s.f.jumpInv / s.f.cjInv / s.f.chargeJump === -1 (ou jumpTap < jumpHold)
    if (s.f.chargeJump || s.f.cj) {
        const maxF = s.f.chargeTime ?? s.f.jumpTime ?? 120;
        if (keys.j && (p.g || p.coy > 0) && !p.fall) {
            p.jCharge = Math.min(maxF, (p.jCharge || 0) + 1);
        } else if (!keys.j && p.jCharge > 0) {
            const hold = Math.min(p.jCharge, maxF);
            const frac = hold / maxF;
            const toNeg = v => v != null ? -Math.abs(v) : null;
            const jTap = toNeg(s.f.jumpTap ?? s.f.cjTap);
            const jHold = toNeg(s.f.jumpHold ?? s.f.cjHold);
            const jMax = toNeg(s.f.jumpMax ?? s.f.cjMax ?? s.f.chargeJumpMax) ?? -13.5;
            const jMin = toNeg(s.f.jumpMin ?? s.f.cjMin ?? s.f.chargeJumpMin) ?? -2.5;
            const isInv = s.f.chargeJump === -1 || s.f.jumpInv || s.f.cjInv || (jTap !== null && jHold !== null && Math.abs(jTap) < Math.abs(jHold));
            const v0 = jTap ?? (isInv ? jMin : jMax);
            const v1 = jHold ?? (isInv ? jMax : jMin);
            p.vy = v0 + (v1 - v0) * frac;
            p.coy = 0; p.jCharge = 0; p.fall = false;
        } else if (!p.g && p.coy === 0) {
            p.jCharge = 0;
        }
    } else {
        if (keys.j && (p.g || p.coy > 0) && !p.fall) { p.vy = -6; p.coy = 0; }
    }
    // Gravité + atterrissage : 'floor'/'solid' (mv:1 = surface mobile, tolérance 12 px), sauf au-dessus d'un 'gap' actif
    const pb = p.y + PH, fx = p.x + 13;
    const wasSl = p.sl; // [V3] posé sur la pente à la frame précédente
    p.vy += .5; p.y += p.vy; p.g = false; p.sl = false;
    if (p.vy < 0) for (const e of s.ents) // tête contre le dessous d'un solide
        if (blocks(e) && p.x + 4 < e.x + e.w && p.x + 22 > e.x && pb - PH >= e.y + e.h - 1 && p.y < e.y + e.h) { p.y = e.y + e.h; p.vy = 0; } // [V2] blocks()
    const gp = s.ents.find(e => e.k === 'gap' && e.on && fx > e.x && fx < e.x + e.w);
    // Atterrissage : test de franchissement. Les pieds étaient au-dessus (pb) et sont maintenant au niveau ou sous le dessus
    // de la surface, quelle que soit la vitesse de chute (pas de limite basse : on ne traverse plus les plateformes).
    // [V2] gap.pf:true = le trou ne concerne que les surfaces au niveau du sol (les plateformes plus hautes restent atterrissables) ; solid:false = jamais d'atterrissage
    if (p.vy >= 0) for (const e of s.ents)
        if ((e.k === 'floor' || e.k === 'solid') && e.on !== false && e.solid !== false && !(gp && !(gp.pf && e.y < gp.y - 2))
            && p.x + 4 - (e.pad || 0) < e.x + e.w && p.x + 22 > e.x // même largeur que le blocage latéral (ov) ; [V4] e.pad = tolérance d'atterrissage opt-in (px de chaque côté)
            && pb <= e.y + (e.mv ? 12 : 1) && p.y + PH >= e.y) {
            p.y = e.y - PH; p.vy = 0; p.g = true; break;
        }
    // [V3] Sol penché : atterrissage par franchissement (tolérance = dénivelé max d'un pas), et collage à la pente en descente (pas de tremblement)
    if (s.SL && p.vy >= 0 && !p.g && !gp) {
        const q = slopeY(s.SL, fx), nb = p.y + PH;
        if (q !== null && ((nb >= q && pb <= q + 1 + 3 * Math.abs((s.SL.y2 - s.SL.y1) / (s.SL.x2 - s.SL.x1))) || (wasSl && nb < q && q - nb <= 8))) { p.y = q - PH; p.vy = 0; p.g = true; p.sl = true; }
    }
    // [V5] Chute dans un trou : vy >= 0 (ne bloque jamais un joueur en train de monter lors d'un saut)
    // et marge accrue de chute (24 px au lieu de 2 px) si le saut chargé est actif
    const fallMargin = s.f.fallMargin ?? (isCJ ? 24 : 2);
    const gapTop = gp ? (gp.pf ? Math.max(gp.y, 400) : gp.y) : 0;
    if (gp && !p.g && p.vy >= 0 && p.y + PH > gapTop + fallMargin) p.fall = true;
    // Animation vers une cible (x/y et largeur). Arrive pile sur la cible (plus de décalage de quelques px).
    const eas = (a, b, k) => { const d = (b - a) * k; return Math.abs(d) < 1 ? b : a + Math.trunc(d); };
    for (const e of s.ents) {
        if (e.tx !== undefined) { e.x = eas(e.x, e.tx, e.tk); e.y = eas(e.y, e.ty, e.tk); }
        if (e.tw !== undefined) e.w = eas(e.w, e.tw, e.tk || .2);
    }
    if (s.portal.tx !== undefined) { const o = s.portal; o.x = eas(o.x, o.tx, o.tk); o.y = eas(o.y, o.ty, o.tk); } // portail fuyant (opt-in)
    for (const r of s.rules) if (!r.d && (!r.if || r.if(s))) { r.do(s); if (r.once !== false) r.d = 1; }

    crates(s);
    bombs(s);
    // Mur poussoir : s'il a bougé et chevauche le joueur, il le pousse dans SON sens de déplacement
    for (const e of s.ents) if (e.push && e.on !== false) {
        const d = e.x - e.ox;
        if (d && p.x + 4 < e.x + e.w && p.x + 22 > e.x && p.y < e.y + e.h && p.y + PH > e.y)
            p.x = d > 0 ? e.x + e.w - 4 : e.x - 22;
    }

    // [NEW] Scies : sortie ~10 frames (e.out 0->1), déplacement vx, rotation (stoppés si e.still).
    // Hitbox circulaire indulgente (hr = 0.6 r par défaut), active dès 50 % de sortie. hidden:true = invisible et inoffensive.
    // [V2] host:'id' = scie portée par une plateforme : suit son y (= ligne de clip) et x (+ dx, déf. centre)
    // Options : back:true = elle rentre puis se cache ; vy / gy = vitesse / accélération verticale ; path + d + v = trajet fermé (v < 0 = sens inverse)
    for (const e of s.ents) if (e.k === 'saw') {
        if (e.host) { const Hh = s.E[e.host]; e.fy = e.y = Hh.y; e.x = Hh.x + (e.dx ?? Hh.w / 2); } // [V2]
        if (e.hidden) continue;
        e.o = e.back ? (e.o || 0) - 1 : Math.min(10, (e.o || 0) + 1); e.out = e.o / 10;
        if (e.o <= 0) { e.hidden = true; e.back = false; e.o = e.out = 0; continue; }
        if (!e.still) {
            e.x += e.vx || 0; e.a = (e.a || 0) + ((e.v ?? e.vx) < 0 ? -.35 : .35);
            if (e.gy) e.vy = (e.vy || 0) + e.gy;
            if (e.vy) e.y += e.vy;
            if (e.path) { e.d += e.v; [e.x, e.y] = onPath(e.path, e.d); }
        }
        if (e.out >= .5) {
            // Seule la partie visible blesse : ce qui est encore derrière la surface (mur, sol, plafond) ne compte pas
            let x1 = p.x + 4, x2 = p.x + 22, y1 = p.y + 2, y2 = p.y + PH;
            if (!e.free && !e.full) {
                if (e.side === 'left') x1 = Math.max(x1, e.fy); else if (e.side === 'right') x2 = Math.min(x2, e.fy);
                else if (e.side === 'ceil') y1 = Math.max(y1, e.fy); else y2 = Math.min(y2, e.fy);
                if (x1 > x2 || y1 > y2) continue;
            }
            const [ex, cy] = sawPos(e), qx = Math.max(x1, Math.min(ex, x2)), qy = Math.max(y1, Math.min(cy, y2)), hr = e.hr ?? e.r * .6;
            if ((qx - ex) ** 2 + (qy - cy) ** 2 < hr * hr) die();
        }
    }

    lasers(s);
    for (const e of s.ents) if (e.k === 'spike' && e.on !== false &&
        p.x + 4 < e.x + e.w && p.x + PW - 4 > e.x && p.y + 2 < e.y + e.h && p.y + PH > e.y) die();
    if (p.y > H + 40) die();
    for (const e of s.ents) if (e.k === 'fake' && !e.used && hit(e)) { e.used = 1; e.fx?.(s); }
    const o = s.portal, cx = p.x + 13, cy = p.y + 16;
    if (s.mode === 'play' && cx > o.x && cx < o.x + o.w && cy > o.y && cy < o.y + o.h && !((s.onPortal || L.onPortal)?.(s))) { s.mode = 'win'; s.wt = 0; }
}
// Progression du zoom : 0 = vue normale, 1 = au coeur du portail (flash). null = pas de transition.
function zoomK(s) {
    if (s.mode === 'win') return ease(Math.min(1, s.wt / GROW));
    if (s.mode === 'intro') return s.wt < HOLD ? 1 : 1 - ease(Math.min(1, (s.wt - HOLD) / SHRINK));
    return null;
}
// Bouton : socle plat + dôme. Enfoncé (h réduit par le niveau) : le dôme s'aplatit sur le socle et vire au rouge sombre (e.cp pour changer).
function drawBtn(e) {
    const h0 = e.h0 ??= e.h, pressed = e.h < h0, bh = 4, cx = e.x + e.w / 2, by = e.y + e.h - bh;
    ctx.fillStyle = '#2b1d08'; ctx.fillRect(e.x - 2, by, e.w + 4, bh);
    ctx.fillStyle = pressed ? col(e.cp || '#7a1111') : col(e.c); // [NEW] col()
    ctx.beginPath(); ctx.ellipse(cx, by, e.w / 2, Math.max(.01, Math.min(e.w / 2, e.h - bh)), 0, Math.PI, 2 * Math.PI); ctx.fill();
    if (!pressed) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(cx - e.w / 6, by - e.w / 3, e.w / 7, e.w / 11, -.5, 0, 2 * Math.PI); ctx.fill(); }
}
// Scie : disque à dents (canvas), rognée à la surface e.fy d'où elle sort ; mask:['id'...] = cachée derrière ces entités ; full:true = cachée seulement par les blocs solides, donc entière au-dessus d'un trou ; arm:true = tige jusqu'à la surface
function drawSaw(e) {
    const r = e.r, N = 12, s = e.side, [x, y] = sawPos(e);
    ctx.save();
    for (const m of e.full ? S.ents.filter(m => m.k === 'solid') : (e.mask || []).map(id => S.E[id])) {
        if (m.on === false) continue;
        ctx.beginPath();
        if (m.k === 'slope') { ctx.moveTo(m.x1, m.y1); ctx.lineTo(m.x2, m.y2); ctx.lineTo(m.x2, m.y2 - m.h); ctx.lineTo(m.x1, m.y1 - m.h); ctx.clip(); continue; } // visible seulement dans le couloir penché
        ctx.rect(0, 0, W, H); ctx.rect(m.x, m.y, m.w, m.h); ctx.clip('evenodd');
    }
    if (!e.free && !e.full) {
        ctx.beginPath();
        if (s === 'ceil') ctx.rect(0, e.fy, W, H);
        else if (s === 'left') ctx.rect(e.fy, 0, W, H);
        else if (s === 'right') ctx.rect(0, 0, e.fy, H);
        else ctx.rect(0, 0, W, e.fy);
        ctx.clip();
    }
    if (e.arm) { ctx.strokeStyle = SAW.hub; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y); if (s === 'left' || s === 'right') ctx.lineTo(e.fy, y); else ctx.lineTo(x, e.fy); ctx.stroke(); }
    ctx.translate(x, y); ctx.rotate(e.a || 0);
    ctx.fillStyle = SAW.teeth; ctx.beginPath();
    for (let i = 0; i < 2 * N; i++) { const a = i * Math.PI / N, q = i % 2 ? r * .78 : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = SAW.body; ctx.beginPath(); ctx.arc(0, 0, r * .62, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = SAW.hub; ctx.beginPath(); ctx.arc(0, 0, r * .2, 0, 2 * Math.PI); ctx.arc(r * .4, 0, r * .08, 0, 2 * Math.PI); ctx.fill();
    ctx.restore();
}
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches; // pas de secousse d'écran si l'utilisateur la refuse
const FIRE = { hot: '#ff7a1f', warm: '#ffc23d', core: '#fff8e2', body: '#15151a' };
function drawBomb(e) {
    const r = e.r ?? 12, max = e.fuse ?? 70, k = e.lit ? Math.min(1, e.t / max) : 1, blink = e.lit && e.t < 24 && e.t % 6 < 3;
    if (e.hang != null) { ctx.strokeStyle = T.bg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.x, e.hang); ctx.lineTo(e.x, e.y - r); ctx.stroke(); }
    if (e.lit && !e.mute) { // portée du souffle, de plus en plus visible
        ctx.beginPath(); ctx.arc(e.x, e.y, e.R ?? 62, 0, 7);
        ctx.globalAlpha = .06 + .16 * (1 - k); ctx.fillStyle = FIRE.hot; ctx.fill();
        ctx.globalAlpha = .35 + .5 * (1 - k); ctx.strokeStyle = FIRE.hot; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.a || 0);
    const l = 5 + 9 * k; // la mèche raccourcit
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(3, -r); ctx.quadraticCurveTo(4, -r - l * .7, 3 + l * .6, -r - l * .8); ctx.stroke();
    ctx.fillStyle = blink ? '#e8321f' : FIRE.body; ctx.fillRect(-1, -r - 3, 8, 6);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(-r * .35, -r * .4, r * .22, 0, 7); ctx.fill();
    if (e.lit) {
        const f = 3.5 + 1.5 * Math.sin(S.t * 1.3); ctx.translate(3 + l * .6, -r - l * .8);
        ctx.fillStyle = FIRE.hot; ctx.beginPath(); ctx.arc(0, 0, f + 2, 0, 7); ctx.fill(); ctx.fillStyle = FIRE.core; ctx.beginPath(); ctx.arc(0, 0, f * .6, 0, 7); ctx.fill();
    }
    ctx.restore();
}
function drawBlast(b) {
    const k = b.t / 26, R = b.R * (.5 + .5 * Math.min(1, b.t / 4));
    for (const [c, z, a] of [[FIRE.hot, 1, .85], [FIRE.warm, .74, .95], [FIRE.core, .46, 1]]) {
        const q = Math.max(0, 1 - k / z);
        if (!q) continue;
        ctx.globalAlpha = a * q; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(b.x, b.y, R * z, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
}
// Mèche posée au sol, de x1 à x2, brûlée jusqu'à k (0 à 1)
function drawCord(e) {
    const x = e.x1 + (e.x2 - e.x1) * e.p;
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, e.y); ctx.lineTo(e.x2, e.y); ctx.stroke();
    if (e.p > 0) { ctx.fillStyle = FIRE.hot; ctx.beginPath(); ctx.arc(x, e.y, 5 + 1.5 * Math.sin(S.t * 1.3), 0, 7); ctx.fill(); ctx.fillStyle = FIRE.core; ctx.beginPath(); ctx.arc(x, e.y, 2.5, 0, 7); ctx.fill(); }
}
const RAY = { hot: '#ff2450', core: '#fff', wire: '#6a1fd0', body: '#dfe8f5', off: '#33496f', lit: '#2fe07f' };
function drawLaser(e) {
    if (e.pts) {
        const fire = e.wire || e.heat >= (e.warm ?? WARM), line = (w, c, a) => { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.globalAlpha = a; ctx.stroke(); };
        ctx.beginPath(); e.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.lineJoin = ctx.lineCap = 'round';
        if (e.wire) { ctx.setLineDash([5, 4]); line(1.6, RAY.wire, 1); ctx.setLineDash([]); }
        else if (!fire) line(1.2, RAY.hot, .75);
        else {
            line(9, RAY.hot, .25); line(4.5, RAY.hot, 1); line(1.6, RAY.core, 1);
            const [x, y] = e.pts.at(-1); ctx.fillStyle = RAY.hot; ctx.globalAlpha = .5; ctx.beginPath(); ctx.arc(x, y, 6 + 2 * Math.sin(S.t * .7), 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.a * Math.PI / 180); // émetteur
    ctx.fillStyle = RAY.body; ctx.fillRect(-9, -7, 11, 14); ctx.fillStyle = e.wire ? RAY.wire : e.on === false ? RAY.off : RAY.hot; ctx.fillRect(0, -4, 4, 8);
    ctx.restore();
}
function drawMirror(e) {
    ctx.save(); ctx.translate(e.x + e.w / 2, e.y + e.h / 2); ctx.rotate(e.m > 0 ? -Math.PI / 4 : Math.PI / 4);
    const l = Math.hypot(e.w, e.h) / 2;
    ctx.fillStyle = T.bg; ctx.fillRect(-l - 2, -4, 2 * l + 4, 8); ctx.fillStyle = '#fff'; ctx.fillRect(-l, -2, 2 * l, 4);
    ctx.restore();
}
// Caisse, bloc fragile et récepteur : par-dessus le rectangle plein du bloc
function drawBlock(e) {
    const { x, y, w, h } = e;
    if (e.sensor) {
        ctx.fillStyle = RAY.body; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = e.lit || e.done ? RAY.lit : RAY.off; ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
    } else {
        ctx.fillStyle = e.crate ? '#3f6db4' : e.soft ? '#93785f' : '#d9793a'; ctx.fillRect(x, y, w, h);
        if (e.soft) { ctx.strokeStyle = T.bg; ctx.lineWidth = 1.5; ctx.strokeRect(x + .75, y + .75, w - 1.5, h - 1.5); return; } // brique fragile
        if (h < 14) return; // petit toit fragile : juste la couleur
        ctx.strokeStyle = T.bg; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
        ctx.beginPath(); ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + w - 3, y + h - 3);
        if (e.crate) { ctx.moveTo(x + w - 3, y + 3); ctx.lineTo(x + 3, y + h - 3); }
        ctx.stroke();
    }
}
function draw() {
    const s = S, p = s.p, k = zoomK(s), o = s.portal;
    ctx.fillStyle = col(L.bg); ctx.fillRect(0, 0, W, H); // [NEW] col()
    ctx.save();
    if (s.shake && !CALM) ctx.translate(Math.round((Math.random() - .5) * s.shake), Math.round((Math.random() - .5) * s.shake)); // secousse d'explosion
    // [V6] Rotation de la vue autour du centre de l'écran (400, 300)
    const rot = s.rot ?? (s.f.rot ?? s.f.rotation ?? s.f.angle ?? 0);
    if (rot) {
        ctx.translate(W / 2, H / 2);
        ctx.rotate(-rot * Math.PI / 180);
        ctx.translate(-W / 2, -H / 2);
    }
    if (k) {
        // Zoom ancré au pied du portail (il reste au sol). Portail invisible/hors écran : on zoome depuis le centre de l'écran.
        const vis = visible(o), zx = vis ? o.x + o.w / 2 : W / 2, zy = vis ? o.y + o.h : H / 2, sc = Math.exp(Math.log(ZOOM) * k);
        ctx.translate(zx, zy); ctx.scale(sc, sc); ctx.translate(-zx, -zy);
    }
    for (const e of s.ents) if (e.c && !e.inv && e.on !== false && (e.k !== 'gap' || e.on)) { // [V3] inv:true = jamais dessiné
        if (e.solid === false && !e.oneWay) ctx.globalAlpha = .35; // [V2] fantôme translucide, sauf oneWay (PF4 du N24 : visible comme les autres)
        if (e.k === 'slope') { ctx.fillStyle = col(e.c); ctx.beginPath(); ctx.moveTo(e.x1, e.y1); ctx.lineTo(e.x2, e.y2); ctx.lineTo(e.x2, e.y2 - e.h); ctx.lineTo(e.x1, e.y1 - e.h); ctx.closePath(); ctx.fill(); } // [V3] décor en polygone qui suit la pente
        else if (e.k === 'btn') drawBtn(e); else if (e.crate || e.burn || e.sensor || e.soft) drawBlock(e);
        else if (e.k === 'lamp') { ctx.fillStyle = T.bg; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, 7); ctx.fill(); ctx.fillStyle = e.c; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7); ctx.fill(); } // voyant
        else { const m = e.tile && (k || rot) ? .7 : 0; ctx.fillStyle = col(e.c); ctx.fillRect(e.x - m, e.y, e.w + 2 * m, e.h); } // m : pas de joint visible entre dalles pendant le zoom // [NEW] col()
        ctx.globalAlpha = 1;
    }
    ctx.save();
    if (o.a) { // [V3] portail incliné : pivot = milieu du bas, posé sur la pente
        const px = o.x + o.w / 2, py = o.y + o.h;
        ctx.translate(px, py); ctx.rotate(o.a); ctx.translate(-px, -py);
    } else { ctx.beginPath(); ctx.rect(0, 0, W, s.clip); ctx.clip(); } // portail rogné au sol
    drawPortal(o); ctx.restore();
    for (const e of s.ents) if (e.k === 'fake' && e.on !== false) drawPortal(e);
    for (const e of s.ents) if (e.k === 'saw' && !e.hidden) drawSaw(e); // [NEW]
    for (const e of s.ents) if (e.k === 'cord' && e.p < 1) drawCord(e); else if (e.k === 'bomb' && e.on !== false) drawBomb(e);

    if (s.mode === 'play' || s.mode === 'intro') {
        ctx.save(); ctx.translate(p.x + 13, p.y);
        if (s.spin) { ctx.translate(0, 16); ctx.rotate(rot * Math.PI / 180); ctx.translate(0, -16); } // reste droit à l'écran pendant le pivot
        ctx.scale(p.f, 1); ctx.translate(-13, 0);
        drawHero(!p.g ? 1 : p.mv ? (p.run >> 2) % 3 : 0); ctx.restore();
        // [V5] Indicateur visuel de la charge du saut
        if ((s.f.chargeJump || s.f.cj) && p.jCharge > 0) {
            const maxF = s.f.chargeTime ?? s.f.jumpTime ?? 120;
            const frac = Math.min(1, p.jCharge / maxF);
            const toNeg = v => v != null ? -Math.abs(v) : null;
            const jTap = toNeg(s.f.jumpTap ?? s.f.cjTap);
            const jHold = toNeg(s.f.jumpHold ?? s.f.cjHold);
            const isInv = s.f.chargeJump === -1 || s.f.jumpInv || s.f.cjInv || (jTap !== null && jHold !== null && Math.abs(jTap) < Math.abs(jHold));
            const bx = p.x - 2, by = p.y - 12, bw = 30, bh = 6;
            ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(bx, by, bw, bh);
            ctx.fillStyle = '#222'; ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
            const hue = isInv ? (1 - frac) * 120 : frac * 120;
            ctx.fillStyle = `hsl(${hue}, 95%, 50%)`;
            ctx.fillRect(bx + 1, by + 1, (bw - 2) * frac, bh - 2);
        }
    }
    // Piques : r = rotation (0 haut, 1 droite, 2 bas, 3 gauche) ; w/h = boîte occupée
    for (const e of s.ents) if (e.k === 'spike' && e.on !== false) {
        const r = e.r || 0, dw = r % 2 ? e.h : e.w, dh = r % 2 ? e.w : e.h;
        ctx.save(); ctx.translate(e.x + e.w / 2, e.y + e.h / 2); ctx.rotate(r * Math.PI / 2 + (e.a || 0)); // [V3] e.a = inclinaison libre (rad)
        ctx.translate(-dw / 2, -dh / 2); ctx.scale(dw / 25, dh / 10);
        ctx.fillStyle = e.d ? T.spike.d : T.spike.l; ctx.fill(ART.spike);
        ctx.restore();
    }
    for (const e of s.ents) if (e.k === 'mirror' && e.on !== false) drawMirror(e); else if (e.k === 'laser') drawLaser(e); // rayons par-dessus les piques
    for (const b of s.blasts || []) drawBlast(b);
    for (const q of s.parts) if (q.l > 0) { ctx.fillStyle = q.c || '#111'; ctx.fillRect(q.x, q.y, 5, 5); }
    ctx.restore();

    if (s.flash) { ctx.globalAlpha = Math.min(1, s.flash / 14); ctx.fillStyle = T.flash; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } // changement de salle
    if (k) { // flash clair : on est « dans » le portail
        const a = Math.min(1, Math.max(0, (k - .55) / .4));
        if (a) { ctx.globalAlpha = a; ctx.fillStyle = T.flash; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } // [NEW] T.flash (monde 1 = #996b07)
    }
}
reset(); // état initial AVANT de lancer la boucle
// Boucle unique (jamais recréée au redémarrage)
let last = performance.now(), acc = 0;
(function loop(t) { acc += Math.min(100, t - last); last = t; while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; } draw(); requestAnimationFrame(loop); })(last);

// Contrôles (listeners posés une seule fois)
const K = { ArrowLeft: 'l', a: 'l', q: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'j', ' ': 'j', w: 'j', z: 'j' };
addEventListener('keydown', e => { const k = K[e.key.length > 1 ? e.key : e.key.toLowerCase()]; if (k) { keys[k] = 1; e.preventDefault(); } if ((e.key === 'r' || e.key === 'Enter') && S.mode === 'dead') reset(); });
addEventListener('keyup', e => { const k = K[e.key.length > 1 ? e.key : e.key.toLowerCase()]; if (k) keys[k] = 0; });
for (const [id, k] of [['btnL', 'l'], ['btnR', 'r'], ['btnJ', 'j']]) {
    const b = $(id), on = v => e => { e.preventDefault(); keys[k] = v; b.classList.toggle('on', !!v); };
    b.addEventListener('pointerdown', on(1)); for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, on(0));
}
addEventListener('blur', () => { keys.l = keys.r = keys.j = 0; for (const b of document.querySelectorAll('.ctl')) b.classList.remove('on'); });
document.addEventListener('contextmenu', e => e.preventDefault());
$('retry').onclick = () => reset();
$('again').onclick = () => reset(true); // ↻ : toujours depuis le début du niveau

// Rotation forcée en paysage : dimensions exactes en pixels
(() => {
    const mq = matchMedia('(orientation: portrait) and (pointer: coarse) and (hover: none)');
    const root = document.documentElement;
    function fit() {
        const vv = window.visualViewport;
        const w = Math.round(vv ? vv.width : innerWidth);
        const h = Math.round(vv ? vv.height : innerHeight);
        root.style.setProperty('--rw', w + 'px');  // largeur réelle
        root.style.setProperty('--rh', h + 'px');  // hauteur réelle
        root.classList.toggle('force-land', mq.matches);
    }
    fit();
    addEventListener('resize', fit);
    addEventListener('orientationchange', fit);
    window.visualViewport?.addEventListener('resize', fit);
    mq.addEventListener?.('change', fit);
})();