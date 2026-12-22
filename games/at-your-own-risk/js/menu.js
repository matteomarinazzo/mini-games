import { WORLDS, COUNT, worldOf } from './levels/manifest.js';
import { isDone, unlocked, getTries, worldDone } from './progress.js';
import { applyTheme } from './themes.js'; // [NEW]

const $ = id => document.getElementById(id), box = $('levels');
const SOON = 'Coming soon';

// Prochain niveau à jouer = premier niveau débloqué et non réussi (sinon le dernier débloqué)
let next = 1;
for (let i = 1; i <= COUNT; i++) if (unlocked(i)) { next = i; if (!isDone(i)) break; }
$('playBtn').href = 'game.html?level=' + next;
const N = WORLDS[worldOf(next)];
$('playBtn').innerHTML = `Jouer<small>${N.name} · Niveau ${next - N.first + 1}</small>`;

// Monde affiché : ?world=N (1 = premier), sinon celui du prochain niveau
const asked = +new URLSearchParams(location.search).get('world');
let w = asked >= 1 && asked <= WORLDS.length ? asked - 1 : Math.max(0, worldOf(next));

// Scène du menu : le piège change avec le monde (piques, scie, rayon, bombe). Couleurs = variables du thème
const LOCK = '<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M3 10V7a7 7 0 0 1 14 0v3h1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2zm3 0h8V7a4 4 0 0 0-8 0z"/></svg>';
const teeth = Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, r = i % 2 ? 15.6 : 20; return (200 + Math.cos(a) * r).toFixed(1) + ',' + (84 + Math.sin(a) * r).toFixed(1); }).join(' ');
const TRAPS = [
  '<path class="pop" fill="var(--bg)" d="M174 84l10-17 10 17zM192 84l10-17 10 17zM210 84l10-17 10 17z"/>',
  `<g class="pop"><g class="spin"><polygon points="${teeth}" fill="#7d7d8c"/><circle cx="200" cy="84" r="12.4" fill="#d6d6de"/><circle cx="200" cy="84" r="4" fill="#333"/><circle cx="208" cy="84" r="1.8" fill="#333"/></g></g>`,
  '<g class="pop"><path d="M150 74H250" stroke="#ff2450" stroke-width="5"/><path d="M150 74H250" stroke="#fff" stroke-width="1.6"/><path d="M143 66h9v18h-9zM248 66h9v18h-9z" fill="var(--bg)"/></g>',
  '<g class="pop"><path d="M203 60q2-9 9-9" fill="none" stroke="#8a6a44" stroke-width="2.5"/><circle cx="213" cy="51" r="4" fill="#ff7a1f"/><circle cx="200" cy="72" r="12" fill="#15151a"/><circle cx="196" cy="67" r="2.6" fill="#fff6"/></g>'
];
const scene = i => `${TRAPS[i] || TRAPS[0]}
  <path fill="var(--ink)" d="M376 84V64a14 14 0 0 1 28 0v20z"/><path fill="#fff" fill-opacity=".9" d="M380 84V65a10 10 0 0 1 20 0v19z"/>
  <g class="hero"><g class="jump" fill="#111" stroke="#111" stroke-linecap="round"><path stroke="none" d="M7 59a6 6 0 1 0 12 0a6 6 0 1 0-12 0zM8 69.5a4.5 4.5 0 0 1 9 0v3a4.5 4.5 0 0 1-9 0z"/>
  <path class="f1" fill="none" stroke-width="3.2" d="M9.5 67L5 71M16.5 67L21 62.500M11 75L6 82M15 75L21 81"/><path class="f2" fill="none" stroke-width="3.2" d="M9.500 67L5 62.500M16.500 67L21 71M11 75L7 82M15 75L19 82"/></g></g>`;

function render() {
  const W = WORLDS[w];
  applyTheme(w); // [NEW] data-world + variables CSS du monde affiché
  $('scene').innerHTML = scene(w);
  $('worldName').textContent = W.name;
  $('worlds').hidden = WORLDS.length < 2;
  $('prevWorld').disabled = w === 0;
  $('nextWorld').disabled = w === WORLDS.length - 1;

  const note = $('worldNote');
  note.hidden = false;
  if (!W.released) note.textContent = SOON;
  else if (w > 0 && !worldDone(w - 1)) note.textContent = 'Termine tous les niveaux du ' + WORLDS[w - 1].name + ' pour débloquer celui-ci.';
  else note.hidden = true;

  box.replaceChildren();
  let done = 0;
  for (let i = W.first; i <= W.last; i++) {
    const ok = unlocked(i), won = isDone(i), t = getTries(i), num = i - W.first + 1;
    const a = document.createElement(ok ? 'a' : 'span');
    a.className = ok ? 'key lv' + (won ? ' done' : '') + (i === next && !won ? ' white next' : '') : 'lv locked';
    a.innerHTML = (ok ? num : LOCK) + (ok && t ? `<small>${t}<i> échec${t > 1 ? 's' : ''}</i></small>` : '');
    if (ok) a.href = 'game.html?level=' + i;
    else a.setAttribute('aria-label', 'Niveau ' + num + ' verrouillé');
    if (won) done++;
    box.append(a);
  }
  $('worldBar').style.width = done / W.levels * 100 + '%';
  if (WORLDS.length > 1) history.replaceState(null, '', '?world=' + (w + 1));
}
const go = d => { const v = w + d; if (v >= 0 && v < WORLDS.length) { w = v; render(); } };
$('prevWorld').onclick = () => go(-1);
$('nextWorld').onclick = () => go(1);
addEventListener('keydown', e => { if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1); });
render();
