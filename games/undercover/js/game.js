// Game page: HUD, pause and rules, then the local or online flow.
import { $, confirmBox } from './core/ui.js';
import { initLocal, hasGame, restartLocal, quitLocal, pauseLocal } from './core/local.js';

const P = new URLSearchParams(location.search), online = P.get('mode') === 'room';
const step = t => { $('tn').textContent = t; };
const open = (id, v = true) => $(id).classList.toggle('open', v);

$('rulesBtn').onclick = () => open('rulesOverlay');
$('rulesClose').onclick = () => open('rulesOverlay', false);
for (const o of document.querySelectorAll('.fs-overlay')) o.addEventListener('pointerdown', e => { if (e.target === o && o.id !== 'pauseOverlay') open(o.id, false); });

if (online) {
  const room = (P.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const { initOnline, leaveOnline } = await import('./core/online.js');
  $('restartBtn').hidden = true;
  $('menuBtn').textContent = 'Quitter la room';
  $('backBtn').onclick = leaveOnline;
  $('pauseBtn').onclick = () => open('pauseOverlay');
  $('resumeBtn').onclick = () => open('pauseOverlay', false);
  $('menuBtn').onclick = () => { open('pauseOverlay', false); leaveOnline(); };
  initOnline($('view'), step, room);
} else {
  const quit = () => { quitLocal(); location.href = 'index.html'; };
  const leave = () => (hasGame() ? confirmBox('Quitter la partie ?', 'La partie en cours sera perdue. Les joueurs et réglages restent enregistrés.', 'Quitter', quit) : quit());
  $('backBtn').onclick = leave;
  $('pauseBtn').onclick = () => { pauseLocal(true); open('pauseOverlay'); };
  $('resumeBtn').onclick = () => { open('pauseOverlay', false); pauseLocal(false); };
  $('restartBtn').onclick = () => {
    open('pauseOverlay', false); pauseLocal(false);
    if (hasGame()) confirmBox('Recommencer ?', 'Nouvelle distribution avec de nouveaux mots, mêmes joueurs.', 'Recommencer', restartLocal);
    else restartLocal();
  };
  $('menuBtn').onclick = () => { open('pauseOverlay', false); pauseLocal(false); leave(); };
  initLocal($('view'), step, $('dock'));
}
