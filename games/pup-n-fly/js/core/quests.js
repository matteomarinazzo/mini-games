// Missions, trophées, rangs et carnet. Aucune donnée d’affichage du jeu n’est modifiée ici.
const nb = (n) => n.toLocaleString('fr-CH').replace(/[’']/g, '\u00a0');

// run : à réussir en une seule partie. Sinon la progression se cumule d’une partie à l’autre.
// Les clés sont celles que game.js compte : objets rencontrés, distance, altitude, etc.
const KINDS = [
    { k: 'meters', run: 1, icon: '📏', n: [200, 350, 500, 800, 1200, 1700, 2400], t: (n) => `Parcours ${nb(n)} m en une partie` },
    { k: 'meters', icon: '🗺️', n: [800, 2000, 4000, 7000, 12000], t: (n) => `Parcours ${nb(n)} m au total` },
    { k: 'coins', run: 1, icon: '🪙', n: [20, 40, 70, 110, 160], t: (n) => `Ramasse ${n} pièces en une partie` },
    { k: 'coins', icon: '💰', n: [80, 200, 400, 800], t: (n) => `Ramasse ${n} pièces au total` },
    { k: 'alt', run: 1, icon: '☁️', n: [20, 35, 55, 80, 120], t: (n) => `Monte à ${n} m d’altitude` },
    { k: 'air', run: 1, icon: '🪂', n: [5, 8, 12, 17, 24], t: (n) => `Reste ${n} s en l’air sans toucher le sol` },
    { k: 'speed', run: 1, icon: '💨', n: [180, 220, 270, 320], t: (n) => `Atteins ${n} km/h` },
    { k: 'combo', run: 1, icon: '🔗', n: [3, 4, 5, 7, 9], t: (n) => `Réussis un combo de ${n}` },
    { k: 'worlds', run: 1, icon: '🌍', n: [2, 3, 4, 6, 8], t: (n) => `Visite ${n} mondes en une partie` },
    { k: 'perfect', icon: '🎯', n: [1, 3, 5, 8], t: (n) => `Réussis ${n} tir${n > 1 ? 's' : ''} parfait${n > 1 ? 's' : ''}` },
    { k: 'runs', icon: '🐶', n: [3, 6, 10, 15], t: (n) => `Joue ${n} parties` },
    { k: 'letter', icon: '🔤', n: [1, 2, 4, 6], t: (n) => `Trouve ${n} lettre${n > 1 ? 's' : ''} du mot WOUF` },
    { k: 'tramp', icon: '🤸', n: [3, 8, 15, 25], t: (n) => `Rebondis ${n} fois sur un trampoline` },
    { k: 'spring', icon: '🌀', n: [2, 5, 10], t: (n) => `Saute ${n} fois sur un ressort` },
    { k: 'mush', icon: '🍄', n: [3, 7, 14], t: (n) => `Rebondis ${n} fois sur un champignon` },
    { k: 'cannon', icon: '💣', n: [1, 3, 6], t: (n) => `Fais-toi tirer ${n} fois par un canon` },
    { k: 'boom', icon: '💥', n: [3, 8, 15], t: (n) => `Fais exploser ${n} barils` },
    { k: 'break', icon: '🧱', n: [2, 5, 10], t: (n) => `Casse ${n} murs de briques` },
    { k: 'ring', icon: '⭕', n: [4, 10, 20, 35], t: (n) => `Traverse ${n} anneaux` },
    { k: 'bumper', icon: '🔴', n: [3, 8, 15], t: (n) => `Rebondis ${n} fois sur un bumper` },
    { k: 'cat', icon: '🐱', n: [1, 3, 6], t: (n) => `Réveille ${n} chat${n > 1 ? 's' : ''}` },
    { k: 'goose', icon: '🪿', n: [3, 8, 16], t: (n) => `Bouscule ${n} oies` },
    { k: 'balloon', icon: '🎈', n: [2, 5, 10], t: (n) => `Rebondis ${n} fois sur une montgolfière` },
    { k: 'bubble', icon: '🫧', n: [1, 3, 6], t: (n) => `Voyage dans ${n} bulle${n > 1 ? 's' : ''}` },
    { k: 'portal', icon: '🌀', n: [1, 2, 4], t: (n) => `Franchis ${n} portail${n > 1 ? 's' : ''}` },
    { k: 'gift', icon: '🎁', n: [1, 3, 6, 10], t: (n) => `Ouvre ${n} cadeau${n > 1 ? 'x' : ''}` },
    { k: 'bone', icon: '🦴', n: [2, 5, 10], t: (n) => `Attrape ${n} os dorés` },
    { k: 'turbine', icon: '⚡', n: [1, 4, 8], t: (n) => `Passe dans ${n} turbine${n > 1 ? 's' : ''}` },
];
const PRIZE = [30, 50, 80, 120, 170, 230, 300];
const keyOf = (i) => KINDS[i].k + (KINDS[i].run ? '!' : '');

export const RANKS = [[0, 'Chiot'], [3, 'Fouineur'], [7, 'Acrobate'], [13, 'Cascadeur'], [21, 'Pilote d’essai'], [32, 'As du ciel'], [46, 'Commandant'], [65, 'Légende volante']];
export function rank(done) {
    let i = 0;
    while (i < RANKS.length - 1 && done >= RANKS[i + 1][0]) i++;
    const next = RANKS[i + 1];
    return { i, name: RANKS[i][1], next: next ? next[0] : 0, part: next ? (done - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1 };
}

// Une mission : { q : type, n : objectif, have : progression }.
export const questInfo = (m) => { const K = KINDS.find((_, i) => keyOf(i) === m.q), l = K.n.indexOf(m.n); return { icon: K.icon, text: K.t(m.n), prize: PRIZE[Math.max(0, l)], run: !!K.run }; };

export function refill(list, done, best) {
    const out = list.slice(0, 3);
    while (out.length < 3) {
        const free = KINDS.map((_, i) => i).filter((i) => !out.some((m) => m.q === keyOf(i) || m.q.replace('!', '') === KINDS[i].k) && (done > 2 || KINDS[i].n.length > 3)), i = free[(Math.random() * free.length) | 0], K = KINDS[i];
        let l = Math.min(K.n.length - 1, Math.floor(done / 5 + Math.random() * 1.4));
        if (K.k === 'meters' && K.run) while (l > 0 && K.n[l] > best * 1.35) l--; // objectif atteignable
        out.push({ q: keyOf(i), n: K.n[l], have: 0 });
    }
    return out;
}

export function cleanQuests(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    return raw.filter((m) => {
        const K = m && KINDS.find((_, i) => keyOf(i) === m.q);
        if (!K || !K.n.includes(m.n) || seen.has(m.q)) return false;
        seen.add(m.q);
        return true;
    }).slice(0, 3).map((m) => ({ q: m.q, n: m.n, have: Number.isFinite(m.have) && m.have > 0 && !m.q.endsWith('!') ? Math.min(m.n, m.have) : 0 }));
}

// Fait avancer les missions d’après les compteurs de la partie. Renvoie celles qui viennent d’être réussies.
export function progress(list, now, before) {
    const won = [];
    for (const m of list) {
        if (m.won) continue;
        const k = m.q.replace('!', ''), v = now[k] || 0;
        if (m.q.endsWith('!')) m.have = Math.min(m.n, Math.max(m.have, v)); else m.have = Math.min(m.n, m.have + v - (before[k] || 0));
        if (m.have >= m.n) { m.won = true; won.push(m); }
    }
    return won;
}

// get : valeur lue dans la sauvegarde (voir facts() dans game.js).
export const TROPHIES = [
    { id: 'm100', icon: '🐾', name: 'Premiers pas', t: 'Parcours 100 m en une partie', k: 'best', n: 100, coin: 20 },
    { id: 'm500', icon: '🥉', name: 'Bon voyage', t: 'Parcours 500 m en une partie', k: 'best', n: 500, coin: 60 },
    { id: 'm1000', icon: '🥈', name: 'Le kilomètre', t: 'Parcours 1000 m en une partie', k: 'best', n: 1000, coin: 120 },
    { id: 'm2000', icon: '🥇', name: 'Longue distance', t: 'Parcours 2000 m en une partie', k: 'best', n: 2000, coin: 250 },
    { id: 'm3500', icon: '👑', name: 'Tour du monde', t: 'Parcours 3500 m en une partie', k: 'best', n: 3500, coin: 500 },
    { id: 'km10', icon: '🛣️', name: 'Grand voyageur', t: 'Parcours 10 km au total', k: 'meters', n: 10000, coin: 150 },
    { id: 'km42', icon: '🏃', name: 'Marathon', t: 'Parcours 42 km au total', k: 'meters', n: 42000, coin: 400 },
    { id: 'alt50', icon: '☁️', name: 'Tête dans les nuages', t: 'Monte à 50 m d’altitude', k: 'alt', n: 50, coin: 50 },
    { id: 'alt120', icon: '🛰️', name: 'En orbite', t: 'Monte à 120 m d’altitude', k: 'alt', n: 120, coin: 180 },
    { id: 'v250', icon: '💨', name: 'Excès de vitesse', t: 'Atteins 250 km/h', k: 'speed', n: 250, coin: 80 },
    { id: 'v350', icon: '🚄', name: 'Boulet de canon', t: 'Atteins 350 km/h', k: 'speed', n: 350, coin: 220 },
    { id: 'air15', icon: '🪂', name: 'Oublié par la gravité', t: 'Reste 15 s en l’air', k: 'air', n: 15, coin: 120 },
    { id: 'combo5', icon: '🔗', name: 'Enchaîné', t: 'Réussis un combo de 5', k: 'combo', n: 5, coin: 80 },
    { id: 'combo10', icon: '⛓️', name: 'Déchaîné', t: 'Réussis un combo de 10', k: 'combo', n: 10, coin: 250 },
    { id: 'perf1', icon: '🎯', name: 'En plein dans le mille', t: 'Réussis un tir parfait', k: 'perfect', n: 1, coin: 20 },
    { id: 'perf25', icon: '🏹', name: 'Tireur d’élite', t: 'Réussis 25 tirs parfaits', k: 'perfect', n: 25, coin: 200 },
    { id: 'coin500', icon: '🪙', name: 'Tirelire', t: 'Ramasse 500 pièces', k: 'coins', n: 500, coin: 80 },
    { id: 'coin5000', icon: '💎', name: 'Coffre-fort', t: 'Ramasse 5000 pièces', k: 'coins', n: 5000, coin: 400 },
    { id: 'run10', icon: '🐶', name: 'Encore !', t: 'Joue 10 parties', k: 'runs', n: 10, coin: 40 },
    { id: 'run100', icon: '🦮', name: 'Infatigable', t: 'Joue 100 parties', k: 'runs', n: 100, coin: 300 },
    { id: 'w6', icon: '🧭', name: 'Explorateur', t: 'Découvre 6 mondes', k: 'worlds', n: 6, coin: 120 },
    { id: 'w12', icon: '🌍', name: 'Globe-trotteur', t: 'Découvre les 12 mondes', k: 'worlds', n: 12, coin: 400 },
    { id: 'obj15', icon: '🔍', name: 'Curieux', t: 'Découvre 15 objets du parcours', k: 'things', n: 15, coin: 80 },
    { id: 'objall', icon: '📖', name: 'Carnet complet', t: 'Découvre tous les objets du parcours', k: 'things', n: 0, coin: 400 },
    { id: 'wouf1', icon: '🔤', name: 'Wouf !', t: 'Complète le mot WOUF', k: 'words', n: 1, coin: 60 },
    { id: 'wouf10', icon: '📣', name: 'Grande gueule', t: 'Complète 10 fois le mot WOUF', k: 'words', n: 10, coin: 350 },
    { id: 'q10', icon: '📋', name: 'Bon élève', t: 'Réussis 10 missions', k: 'quests', n: 10, coin: 150 },
    { id: 'q50', icon: '🎓', name: 'Premier de la classe', t: 'Réussis 50 missions', k: 'quests', n: 50, coin: 600 },
    { id: 'cat10', icon: '🐱', name: 'Ennemi des siestes', t: 'Réveille 10 chats', k: 'cat', n: 10, coin: 100 },
    { id: 'own15', icon: '🛍️', name: 'Garde-robe', t: 'Possède 15 objets de la boutique', k: 'owned', n: 15, coin: 200 },
    { id: 'own40', icon: '🏰', name: 'Collectionneur', t: 'Possède 40 objets de la boutique', k: 'owned', n: 40, coin: 600 },
];

// Carnet : tous les objets du parcours, dans l’ordre d’affichage. s : échelle du dessin, y : décalage vertical.
export const THINGS = [
    { t: 'tramp', name: 'Trampoline', d: 'Renvoie plus haut qu’à l’arrivée.', s: .6, y: 14 },
    { t: 'spring', name: 'Ressort', d: 'Propulse très haut, tout droit.', s: .6, y: 22 },
    { t: 'mush', name: 'Champignon', d: 'Rebond vers le haut et l’avant.', s: .46, y: 30 },
    { t: 'ramp', name: 'Rampe', d: 'Transforme la vitesse en envol.', s: .42, y: 20 },
    { t: 'fan', name: 'Ventilateur', d: 'Souffle vers le haut ou vers l’avant.', s: .52, y: 32, o: { dir: 'right' } },
    { t: 'current', name: 'Courant d’air', d: 'Porte le chien dans son sens.', s: .3, y: 0, o: { w: 300, h: 150, a: -.4 } },
    { t: 'turbine', name: 'Turbine', d: 'Aspire puis recrache très vite.', s: .36, y: 18 },
    { t: 'cannon', name: 'Canon', d: 'Avale le chien, puis feu !', s: .46, y: 26, o: { a: .8 } },
    { t: 'boom', draw: 'barrel', name: 'Baril explosif', d: 'Plus on est proche, plus ça souffle.', s: .62, y: 26 },
    { t: 'cat', name: 'Chat endormi', d: 'Déteste être réveillé. Coup de patte !', s: .58, y: 22 },
    { t: 'bumper', name: 'Bumper', d: 'Renvoie dans tous les sens.', s: .62, y: 4 },
    { t: 'bubble', name: 'Bulle de savon', d: 'Emporte le chien, puis éclate.', s: .66, y: 0 },
    { t: 'firework', name: 'Fusée d’artifice', d: 'S’accrocher et ne pas regarder en bas.', s: .52, y: 32 },
    { t: 'ring', name: 'Anneau', d: 'Un coup d’accélérateur à chaque passage.', s: .5, y: 0, o: { a: -.2 } },
    { t: 'portal', name: 'Portail', d: 'Raccourci vers un peu plus loin.', s: .36, y: 0 },
    { t: 'balloon', name: 'Montgolfière', d: 'Supporte trois rebonds, pas plus.', s: .36, y: -6, o: { c: 0 } },
    { t: 'goose', name: 'Oie', d: 'Un tremplin avec des plumes.', s: .72, y: 4 },
    { t: 'geyser', name: 'Geyser', d: 'Jaillit toutes les 2 secondes.', s: .5, y: 26, o: { b: 4, now: 2 } },
    { t: 'tornado', name: 'Tornade', d: 'Fait tourner, puis éjecte vers l’avant.', s: .25, y: 36 },
    { t: 'ufo', name: 'Soucoupe volante', d: 'Très haut dans le ciel. Voyage gratuit.', s: .4, y: -18 },
    { t: 'gift', name: 'Cadeau', d: 'Pièces, aimant, ressort, turbo ou étoile.', s: .38, y: 20 },
    { t: 'letter', name: 'Lettre', d: 'Réunis W, O, U et F pour le gros lot.', s: .72, y: 0, o: { c: 'W' } },
    { t: 'bone', name: 'Os doré', d: '5 pièces et un peu d’énergie.', s: .72, y: 0 },
    { t: 'break', draw: 'brick', name: 'Mur de briques', d: 'Se casse si on arrive assez vite.', s: .34, y: 32, o: { h: 170 } },
    { t: 'wall', name: 'Mur en béton', d: 'Ne se casse jamais.', s: .4, y: 28, o: { h: 130 } },
    { t: 'web', name: 'Toile d’araignée', d: 'Colle et ralentit.', s: .42, y: 4, o: { gy: 80 } },
    { t: 'spikes', name: 'Picots', d: 'Aïe. Coupe la vitesse de moitié.', s: .6, y: 10 },
    { t: 'wind', name: 'Vent contraire', d: 'Freine tant qu’on est dedans.', s: .28, y: 0, o: { w: 360, h: 200 } },
    { t: 'storm', name: 'Nuage d’orage', d: 'Foudroie ce qui passe dessous.', s: .46, y: -10 },
    { t: 'mud', patch: 1, name: 'Boue', d: 'Le chien s’y enfonce et s’arrête vite.' },
    { t: 'sand', patch: 1, name: 'Sable mou', d: 'Amortit les rebonds.' },
    { t: 'ice', patch: 1, name: 'Glace', d: 'Presque aucun frottement : ça file.' },
    { t: 'water', patch: 1, name: 'Mare', d: 'On ricoche à plat, on coule sinon.' },
    { t: 'lava', patch: 1, name: 'Lave', d: 'Brûle les pattes et fait bondir.' },
];
TROPHIES.find((x) => x.id === 'objall').n = THINGS.length;
export const WORD = 'WOUF', WORD_PRIZE = 100;
