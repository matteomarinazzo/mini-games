// Pack picker (game setup / lobby), pack library, custom pack editor and rewarded unlock.
import { el, btn, icon, withIcon, modal, toast, confirmBox } from './ui.js';
import { S, save, allPacks, usablePacks, packStatus, selectedPacks, buildPool, unlockPack, checkCustom, putCustom, delCustom } from './store.js';

const BADGE = { free: 'Gratuit', unlocked: 'Débloqué', locked: 'Pub vidéo', custom: 'Perso' };
const MODES = [['base', 'Pack de base'], ['all', 'Tous mes packs'], ['custom', 'Personnaliser']];
const badge = st => el('span', 'pk-badge ' + st, BADGE[st]);
const count = n => `${n} paire${n > 1 ? 's' : ''}`;

/* ---------- Rewarded unlock (platform video, js/utils/ads.js) ---------- */
let adBusy = false;
function adToast() {
  toast(navigator.onLine ? 'Publicité indisponible (vérifie ton bloqueur de pub).' : 'Connexion internet requise pour regarder une publicité.');
}
async function watchAd(p, done) {
  if (adBusy || packStatus(p) !== 'locked') return;
  adBusy = true;
  let fin = false;
  // The pack is only unlocked from onReward, which the platform calls once the video is complete.
  const end = ok => {
    if (fin) return;
    fin = true; adBusy = false;
    if (!ok) return;
    unlockPack(p.id);
    toast(`Pack « ${p.name} » débloqué !`, true);
    done?.();
  };
  let ads;
  try { ads = await import('../../../../js/utils/ads.js'); } catch { adToast(); end(false); return; }
  const started = await ads.showRewardedAd({
    title: `Undercover : pack ${p.name}`,
    rewardText: 'Regarde la vidéo jusqu’à la fin pour débloquer ce pack à vie sur cet appareil.',
    onReward: () => end(true),
    onClose: () => end(false),
  }).catch(() => false);
  if (!started) end(false);
}

/** Pack presentation; offers the free unlock when locked. */
export function presentPack(p, done) {
  const st = packStatus(p), head = el('div', 'pk-present');
  head.append(el('span', 'pk-icon big', p.icon), el('div', 'pk-present-t'));
  head.lastChild.append(el('strong', '', p.name), el('span', '', count(p.pairs.length)), badge(st));
  const body = [head, el('p', 'uc-modal-text left', p.desc || 'Pack personnalisé.')];
  if (st === 'locked') {
    const ad = el('div', 'pk-ad');
    ad.append(icon('video', 28), el('span', '', 'Regarde une courte publicité vidéo jusqu’à la fin : le pack est débloqué à vie sur cet appareil, et toute ta salle en profite quand tu es l’hôte.'));
    body.push(ad);
    modal({ title: 'Nouveau pack', body, actions: [{ label: withIcon('video', 'Regarder la pub vidéo'), kind: 'gold', fn: () => watchAd(p, done) }, { label: 'Plus tard', kind: 'ghost' }] });
  } else modal({ title: 'Pack', body, actions: [{ label: 'Fermer', kind: 'ghost' }] });
}

/* ---------- Custom pack editor ---------- */
export function openEditor(pack, done) {
  const d = { id: pack?.id, name: pack?.name || '', desc: pack?.desc || '', pairs: pack ? pack.pairs.map(p => [...p]) : [['', ''], ['', '']] };
  const name = el('input'), desc = el('input'), rows = el('div', 'ed-rows'), err = el('p', 'uc-err'), info = el('p', 'ed-count');
  name.type = desc.type = 'text'; name.maxLength = 30; desc.maxLength = 120;
  name.placeholder = 'Nom du pack'; desc.placeholder = 'Description (facultative)';
  name.value = d.name; desc.value = d.desc;
  name.oninput = () => { d.name = name.value; }; desc.oninput = () => { d.desc = desc.value; };
  const filled = () => d.pairs.filter(p => p[0].trim() || p[1].trim()).length;
  const upd = () => { info.textContent = count(filled()); };
  function row(p, i) {
    const r = el('div', 'ed-row'), a = el('input'), b = el('input');
    a.type = b.type = 'text'; a.maxLength = b.maxLength = 30;
    a.placeholder = i ? 'Mot civil' : 'Ex. Chien'; b.placeholder = i ? 'Mot intrus' : 'Ex. Loup';
    a.value = p[0]; b.value = p[1];
    a.setAttribute('aria-label', `Mot civil ${i + 1}`); b.setAttribute('aria-label', `Mot Undercover ${i + 1}`);
    a.oninput = () => { p[0] = a.value; upd(); r.classList.remove('bad'); };
    b.oninput = () => { p[1] = b.value; upd(); r.classList.remove('bad'); };
    b.onkeydown = e => { if (e.key === 'Enter' && i === d.pairs.length - 1) add(); };
    const x = btn(icon('trash', 18), () => { d.pairs.splice(i, 1); if (!d.pairs.length) d.pairs.push(['', '']); draw(); }, 'ed-del');
    x.setAttribute('aria-label', 'Supprimer la paire');
    r.append(a, b, x);
    return r;
  }
  function draw(focus) {
    rows.replaceChildren(...d.pairs.map(row));
    upd();
    if (focus) rows.lastChild?.querySelector('input')?.focus();
  }
  function add() { if (d.pairs.length >= 300) return; d.pairs.push(['', '']); draw(true); }
  const head = el('div', 'ed-head');
  head.append(el('span', '', 'Civil'), el('span', '', 'Undercover'), el('span'));
  const addB = btn(withIcon('plus', 'Ajouter une paire'), add, 'uc-btn ghost small');
  const foot = el('div', 'ed-foot');
  foot.append(addB, info);
  draw();
  const actions = [{
    label: 'Enregistrer', kind: 'gold', keep: true, fn: () => {
      const r = checkCustom(d);
      if (r.err) {
        err.textContent = r.err;
        if (r.row !== undefined) { const n = rows.children[r.row]; n?.classList.add('bad'); n?.scrollIntoView({ block: 'nearest' }); }
        else if (!d.name.trim()) name.focus();
        return;
      }
      if (!putCustom(r.pack)) { err.textContent = '50 packs personnalisés au maximum.'; return; }
      close();
      toast(pack ? 'Pack mis à jour.' : 'Pack créé.', true);
      done?.(r.pack);
    },
  }];
  if (pack) actions.push({ label: 'Supprimer', kind: 'danger-ghost', keep: true, fn: () => confirmBox('Supprimer ce pack ?', `« ${pack.name} » sera supprimé de cet appareil.`, 'Supprimer', () => { delCustom(pack.id); close(); done?.(null); }) });
  const close = modal({ title: pack ? 'Modifier le pack' : 'Nouveau pack', wide: true, body: [name, desc, head, rows, foot, err], actions });
  if (!pack) name.focus();
}

/* ---------- Picker: setup (local) and lobby (online host) ---------- */
export function packPicker(root, onChange) {
  const changed = () => { save(); draw(); onChange?.(); };
  function draw() {
    const seg = el('div', 'pk-seg');
    for (const [m, t] of MODES) {
      const b = btn(t, () => { S.mode = m; if (m === 'custom' && !S.sel.length) S.sel = selectedPacks().map(p => p.id); changed(); }, 'pk-seg-b' + (S.mode === m ? ' on' : ''));
      b.setAttribute('aria-pressed', S.mode === m);
      seg.append(b);
    }
    const sel = selectedPacks(), n = buildPool(sel).length;
    const sum = el('p', 'pk-sum', `${sel.length} pack${sel.length > 1 ? 's' : ''} · ${count(n)}`);
    const nodes = [seg, sum];
    if (S.mode === 'custom') {
      const list = el('div', 'pk-list');
      for (const p of allPacks()) {
        const st = packStatus(p), r = el('div', 'pk-row ' + st), lab = el('label', 'pk-row-main'), cb = el('input');
        cb.type = 'checkbox'; cb.checked = st !== 'locked' && sel.some(s => s.id === p.id); cb.disabled = st === 'locked';
        cb.onchange = () => {
          const ids = new Set(selectedPacks().map(s => s.id));
          if (cb.checked) ids.add(p.id); else ids.delete(p.id);
          if (!ids.size) { cb.checked = true; toast('Garde au moins un pack.'); return; }
          S.sel = [...ids]; changed();
        };
        const txt = el('span', 'pk-row-t');
        txt.append(el('strong', '', p.name), el('small', '', p.desc || 'Pack personnalisé'));
        const side = el('div', 'pk-row-side');
        if (st === 'locked') {
          const lk = el('span', 'pk-lock'); lk.append(icon('lock', 16));
          lab.append(lk, el('span', 'pk-icon', p.icon), txt);
          const u = btn(icon('video', 20), () => presentPack(p, () => { S.sel = [...new Set([...S.sel, p.id])]; changed(); }), 'uc-icon-btn gold');
          u.setAttribute('aria-label', `Débloquer ${p.name} avec une pub vidéo`); u.title = 'Débloquer avec une pub vidéo';
          lab.onclick = e => { e.preventDefault(); u.click(); };
          side.append(el('span', 'pk-n', String(p.pairs.length)), u);
        } else {
          lab.append(cb, el('span', 'pk-icon', p.icon), txt);
          side.append(el('span', 'pk-n', String(p.pairs.length)), badge(st));
        }
        if (st === 'custom') { const e = btn(icon('edit', 16), () => openEditor(p, changed), 'uc-icon-btn small'); e.setAttribute('aria-label', `Modifier ${p.name}`); side.append(e); }
        r.append(lab, side);
        list.append(r);
      }
      nodes.push(list, btn(withIcon('plus', 'Créer un pack perso'), () => openEditor(null, pk => { if (pk) S.sel = [...new Set([...S.sel, pk.id])]; changed(); }), 'uc-btn ghost small'));
    }
    root.replaceChildren(...nodes);
  }
  draw();
  return draw;
}

/* ---------- Library (menu tab) ---------- */
export function packLibrary(root) {
  function card(p) {
    const st = packStatus(p), c = el('div', 'pk-card ' + st), top = el('div', 'pk-card-top');
    top.append(el('span', 'pk-icon', p.icon), badge(st));
    c.append(top, el('strong', 'pk-card-name', p.name), el('p', 'pk-card-desc', p.desc || 'Pack personnalisé.'), el('span', 'pk-card-n', count(p.pairs.length)));
    const act = el('div', 'pk-card-act');
    if (st === 'locked') act.append(btn(withIcon('video', 'Voir une pub'), () => presentPack(p, draw), 'uc-btn gold small'));
    else if (st === 'custom') {
      act.append(btn(withIcon('edit', 'Modifier'), () => openEditor(p, draw), 'uc-btn ghost small'));
      const del = btn(icon('trash', 18), () => confirmBox('Supprimer ce pack ?', `« ${p.name} » sera supprimé de cet appareil.`, 'Supprimer', () => { delCustom(p.id); draw(); }), 'uc-icon-btn');
      del.setAttribute('aria-label', `Supprimer ${p.name}`);
      act.append(del);
    } else act.append(el('span', 'pk-owned', st === 'free' ? 'Inclus' : 'À toi pour toujours'));
    c.append(act);
    return c;
  }
  function draw() {
    const all = allPacks(), off = all.filter(p => !p.custom), mine = all.filter(p => p.custom);
    const owned = usablePacks().filter(p => !p.custom).length;
    const g1 = el('div', 'pk-grid'), g2 = el('div', 'pk-grid');
    g1.append(...off.map(card));
    g2.append(...mine.map(card));
    const create = btn([icon('plus', 28), el('span', '', 'Créer un pack')], () => openEditor(null, draw), 'pk-card pk-new');
    g2.append(create);
    const h1 = el('div', 'pk-h'), h2 = el('div', 'pk-h');
    h1.append(el('h3', '', 'Packs officiels'), el('span', 'pk-h-n', `${owned} / ${off.length} disponibles`));
    h2.append(el('h3', '', 'Mes packs'), el('span', 'pk-h-n', `${mine.length} pack${mine.length > 1 ? 's' : ''}`));
    root.replaceChildren(h1, g1, h2, el('p', 'pk-note', 'Tes packs personnels restent sur cet appareil. En ligne, ils servent à toute la salle quand tu es l’hôte.'), g2);
  }
  draw();
  return draw;
}
