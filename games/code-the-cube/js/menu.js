import { LEVELS, load, isOpen, refLen } from './core/levels.js';
const sv = load(), $ = id => document.getElementById(id);
const done = LEVELS.filter(l => sv.done[l.id] != null).length;
$('prog').textContent = `${done} / ${LEVELS.length} réussis`;
$('fill').style.width = (done / LEVELS.length * 100) + '%';
let grid = null, ch = 0;
LEVELS.forEach((l, i) => {
    if (l.ch) {
        const h = document.createElement('h2');
        h.textContent = `Chapitre ${++ch} · ${l.ch}`;
        grid = document.createElement('div'); grid.className = 'grid';
        $('path').append(h, grid);
    }
    const open = isOpen(i, sv), d = sv.done[l.id], sk = d == null && sv.skip[l.id];
    const a = document.createElement(open ? 'a' : 'div');
    a.className = 'tile' + (l.tut ? ' tuto' : '') + (d != null || sk ? ' ok' : '') + (open ? '' : ' lock');
    if (open) a.href = 'game.html?niveau=' + (i + 1);
    a.innerHTML = '<span class="no"></span><span class="nm"></span><span class="gl"></span><span class="st"></span>';
    a.querySelector('.no').textContent = String(i + 1).padStart(2, '0');
    a.querySelector('.nm').textContent = l.name;
    a.querySelector('.gl').textContent = l.goal;
    a.querySelector('.st').textContent = !open ? '🔒 Réussis le niveau précédent'
        : sk ? '⏭ Passé · Jouer'
            : d != null ? `✓ ${d} car. · réf. ${refLen(l)}${l.tut ? ' · Rejouer' : ''}` : '▶ Jouer';
    grid.appendChild(a);
});
