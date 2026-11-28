import { MAPS as ALL, UPS, upCost, upText, loadShop, saveShop, getMap, loadDiff } from './core/maps.js';

const MAPS = [...ALL].sort((a, b) => a.starts.length - b.starts.length);
const K = 'overrun', $ = id => document.getElementById(id);
const load = () => { try { return JSON.parse(localStorage.getItem(K)); } catch { return null; } };
const save = o => { try { localStorage.setItem(K, JSON.stringify(o)); } catch { /* ignore */ } };
const c = load(), cur = c && c.S && c.S.st === 'play' ? MAPS.find(m => m.id === c.S.map) : null;
let sel = cur ? MAPS.indexOf(cur) : 0;

const PC = ['#3eb4e8', '#e0245e', '#ff9f43', '#ffd23f', '#43d17a', '#b07cff', '#ff7ac8', '#b8e04a', '#c98a5b', '#2ec4b6', '#ff6a3d'];
function preview(cv, m) {
  const M = getMap(m.id), d = Math.min(2, devicePixelRatio || 1), w = 84, h = Math.round(w * M.h / M.w), k = w * d / M.w, ctx = cv.getContext('2d'), own = M.regs.map(() => -1);
  M.starts.forEach((r, i) => { own[r] = i; });
  cv.width = w * d; cv.height = h * d; cv.style.height = h + 'px';
  ctx.scale(k, k); ctx.lineJoin = 'round'; ctx.lineWidth = 1 / (k / d); ctx.strokeStyle = '#060d1c';
  M.regs.forEach((r, i) => {
    ctx.beginPath();
    r.p.forEach((q, j) => j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
    ctx.closePath(); ctx.fillStyle = own[i] < 0 ? '#a3a3a3' : PC[own[i]]; ctx.fill(); ctx.stroke();
  });
}
const DF = loadDiff();
const cards = MAPS.map((m, i) => {
  const b = document.createElement('button'), cv = document.createElement('canvas');
  b.type = 'button'; b.className = 'card'; b.setAttribute('role', 'radio');
  b.innerHTML = `<i><b>${m.name}</b><span>${m.r.length} régions</span><span>${m.starts.length - 1} IA</span></i><em>Niv. ${DF[m.id] | 0}</em>`;
  b.prepend(cv); preview(cv, m);
  b.onclick = () => { sel = i; render(); };
  return b;
});
function render() {
  cards.forEach((b, i) => b.setAttribute('aria-checked', i === sel));
  $('play').textContent = `Jouer · ${MAPS[sel].name}`;
}
$('maps').replaceChildren(...cards);

$('play').onclick = () => { save({ v: 1, map: MAPS[sel].id, seed: Math.random() * 4294967296 | 0 }); location.href = 'game.html'; };
if (cur) {
  const b = $('resume');
  b.hidden = false; b.textContent = `Reprendre · ${cur.name}`;
  b.onclick = () => { location.href = 'game.html'; };
}
const shopUi = () => {
  const s = loadShop();
  $('shop').textContent = `Boutique · ${s.coins} 🪙`;
  $('coins').textContent = s.coins;
  $('ups').innerHTML = UPS.map((n, i) => `<div class="up"><div><b>${n}</b><small>Niv. ${s.lv[i]} · ${upText(i, s.lv[i])} → ${upText(i, s.lv[i] + 1)}</small></div>${s.coins < upCost(s.lv[i]) ? `<button type="button" class="btn-boost-ad" data-ad="${i}">🎬 Vidéo</button>` : `<button type="button" class="btn" data-i="${i}">${upCost(s.lv[i])} 🪙</button>`}</div>`).join('');
};
$('shop').onclick = () => { shopUi(); $('shopOv').hidden = false; };
const UPID = ['cap', 'rate', 'gar', 'gain'];
async function watch(i) {
  try {
    const { showRewardedAd } = await import('../../../js/utils/ads.js');
    await showRewardedAd({
      title: `Gagner un niveau de ${UPS[i].toLowerCase()}`,
      rewardText: `Regarde la vidéo jusqu’à la fin pour gagner un niveau : ${UPS[i]}.`,
      onReward: () => { const s = loadShop(); s.lv[i]++; saveShop(s); shopUi(); },
    });
  } catch (e) { console.warn('[Ad]', e); }
}
$('shopOv').onclick = e => {
  const b = e.target.closest('[data-i]'), a = e.target.closest('[data-ad]');
  if (a) watch(+a.dataset.ad);
  else if (b) {
    const s = loadShop(), i = +b.dataset.i, c = upCost(s.lv[i]);
    if (s.coins >= c) { s.coins -= c; s.lv[i]++; saveShop(s); shopUi(); }
  } else if (e.target === e.currentTarget || e.target.id === 'shopX') $('shopOv').hidden = true;
};
shopUi();
render();
