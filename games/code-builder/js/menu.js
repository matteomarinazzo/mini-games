import { LEVELS, TIERS } from './core/levels.js';
import { data, totals, commit, unlocked, COUNT } from './core/save.js';
import { stars, STAR, open, close, isOpen, bindOverlays } from './core/ui.js';

const $ = id => document.getElementById(id);
const LOCK = '<svg class="pad" viewBox="0 0 20 24" aria-hidden="true"><path d="M3 10V7a7 7 0 0 1 14 0v3h1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2zm3 0h8V7a4 4 0 0 0-8 0z"/></svg>';
const plural = (n, w) => `${w}${n > 1 ? w.endsWith('u') ? 'x' : 's' : ''}`;

function render() {
    const t = totals(), best = l => data.best[l.key];
    // à jouer : le premier niveau ouvert non terminé ; tout est fini : le premier où il manque une étoile
    const todo = LEVELS.find(l => unlocked(l.id) && !best(l)), polish = LEVELS.find(l => best(l)?.s < 3);
    const next = todo || polish || LEVELS.find(l => l.key === data.current);
    const verb = !todo ? polish ? 'Viser les 3 étoiles' : 'Rejouer' : t.done || data.runs[next.key]?.tries ? 'Continuer' : 'Jouer';
    $('playBtn').href = 'game.html?level=' + next.id;
    $('playBtn').innerHTML = `${verb}<small>Niveau ${next.id} · ${next.name}</small>`;
    $('done').textContent = t.done; $('total').textContent = t.stars;
    $('done').nextElementSibling.textContent = `${plural(t.done, 'niveau')} sur ${COUNT}`;
    $('total').nextElementSibling.textContent = `${plural(t.stars, 'étoile')} sur ${t.max}`;
    $('bar').firstElementChild.style.width = t.done / COUNT * 100 + '%'; $('bar').setAttribute('aria-valuenow', t.done); $('bar').setAttribute('aria-valuemax', COUNT);

    $('levels').innerHTML = TIERS.map((name, tier) => {
        const list = LEVELS.filter(l => l.tier === tier), s = totals(list);
        return `<div class="tier"><h2>${name}</h2><span>${s.stars}/${s.max} ${STAR}</span></div>` + list.map(l => {
            const b = best(l), ok = unlocked(l.id);
            return ok
                ? `<a class="box${b ? ' done' : ''}${l === todo ? ' next' : ''}" style="--c:${l.theme[0]};--a:${l.theme[2]}" href="game.html?level=${l.id}" aria-label="Niveau ${l.id}, ${l.name}, ${b ? b.s + ' ' + plural(b.s, 'étoile') : 'à résoudre'}"><span class="num">${l.id}</span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${l.icon}"/></svg><span class="nm">${l.name}</span>${stars(b?.s || 0)}</a>`
                : `<span class="box locked" aria-label="Niveau ${l.id} verrouillé"><span class="num">${l.id}</span>${LOCK}</span>`;
        }).join('');
    }).join('');
}
render();

// Cadenas décoratif : les molettes cherchent la combinaison
const rolls = $('rolls');
rolls.innerHTML = Array.from({ length: 4 }, () => `<i><b>${Array.from({ length: 10 }, (_, d) => `<u>${d}</u>`).join('')}</b></i>`).join('');
const strips = [...rolls.querySelectorAll('b')], pos = [2, 0, 2, 6];
let step = 0;
const spin = () => strips.forEach((b, i) => { b.style.transform = `translateY(${-pos[i] * 10}%)`; });
spin();
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => {
    if (document.hidden) return;
    const i = step++ % 4; pos[i] = (pos[i] * 7 + 3 + step) % 10; spin();
}, 900);

$('rulesBtn').onclick = () => open('rulesOverlay');
bindOverlays(() => { if (!data.seenRules) { data.seenRules = true; commit(); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) close('rulesOverlay'); });
// retour arrière du navigateur : la page restaurée doit relire la sauvegarde
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
