const S = 0, H = 13, D = 26, C = 39;

export const TUTORIAL = {
  names: ['Toi', 'Robot A', 'Robot B'],
  ids: ['toi', 'robot-a', 'robot-b'],
  stack: 1000,
  sb: 10,
  bb: 20,
  button: 1,
  raiseTo: 100,
  hole: [[S + 12, S + 11], [D + 7, D + 6], [C + 10, H + 5]],
  deck: [D + 1, H + 11, D + 5, C + 0, C + 3, S + 2, S + 4, H + 0],
  steps: {
    cards: { target: 'cards', pages: [{ t: 'Ce sont tes cartes. Les autres ne les voient pas.' }] },
    dealer: { target: 'dealer', pages: [{ t: 'Le bouton avance d’un siège à chaque main. À sa gauche, la petite blinde, puis la grosse. Ce sont des mises obligatoires.' }] },
    hud: { target: 'hud', pages: [{ t: 'Le pot est ce qu’on se dispute. Ton tas est ce qu’il te reste à miser.' }] },
    fold: {
      target: 'btnFold', press: 'btnFold', real: false,
      pages: [
        { t: 'Se coucher abandonne la main. Tu ne gagnes plus ce pot. Ce qui est déjà misé y reste.' },
        { t: 'On s’en sert quand payer n’est plus rentable. Appuie sur Se coucher pour valider. Ici, le clic ne couche pas.' },
      ],
    },
    allin: {
      target: 'btnAll', press: 'btnAll', real: false,
      pages: [
        { t: 'Tapis mise tout le tas. Ensuite tu ne peux plus relancer. Tu restes pour les pots déjà payés.' },
        { t: 'On le garde pour une très forte main, ou quand le tas est trop court. Appuie sur Tapis pour valider. Ici, le clic ne mise pas.' },
      ],
    },
    call: {
      target: 'btnCheck', press: 'btnCheck', real: true,
      pages: [
        { t: 'Suivre égalise la mise pour rester. Ici, il manque 10.' },
        { t: 'As-Roi est fort avant le flop. Suivre est raisonnable. Miser aurait aussi été possible. Appuie sur Suivre.' },
      ],
    },
    flop: { target: 'board', pages: [{ t: 'Trois cartes communes. Tout le monde les voit. Tu as une paire de Rois.' }] },
    check: {
      target: 'btnCheck', press: 'btnCheck', real: true,
      pages: [
        { t: 'Parole : personne n’a misé sur ce tour. Tu passes sans payer. Ce bouton n’existe que dans ce cas.' },
        { t: 'Avec une paire de Rois, miser est souvent mieux. On passe pour voir le bouton. Appuie sur Parole.' },
      ],
    },
    turn: { target: 'board3', pages: [{ t: 'Nouvelle carte. Un robot a misé 40. Suivre paierait 40. Relancer augmente la mise.' }] },
    raise: {
      target: 'btnRaise', press: 'btnRaise', real: true,
      pages: [{ t: 'Relancer dit que ta main vaut plus que la mise en cours. Appuie sur Relancer.' }],
    },
    confirm: {
      target: 'rOk', press: 'rOk', real: true,
      pages: [{ t: 'Le curseur choisit le montant, du minimum jusqu’au tas. Min, pot et tapis sont des raccourcis. Ici, 100. Appuie sur Confirmer.' }],
    },
    river: { target: 'board4', pages: [{ t: 'Dernière carte. Tu as deux paires, Rois et 2, avec l’As. On ouvre les mains.' }] },
    end: {
      pages: [
        { target: 'msg', t: 'Toi : deux paires, Rois et 2. Les cinq cartes entourées gagnent. Le robot aux 7 a une moins bonne double paire. L’autre n’a que les 2.' },
        { target: 'btnNext', press: 'btnNext', t: 'Ce bouton lance la vraie partie, avec tes réglages. Le didacticiel ne revient plus tout seul. Appuie sur Main suivante.' },
      ],
    },
  },
  flow: [
    { s: 'cards' }, { s: 'dealer' }, { s: 'hud' },
    { a: [2, 'call'] },
    { s: 'fold' }, { s: 'allin' }, { s: 'call' },
    { a: [1, 'check'] },
    { s: 'flop' }, { s: 'check' },
    { a: [1, 'check'] }, { a: [2, 'check'] },
    { a: [0, 'check'] }, { a: [1, 'raise', 40] }, { a: [2, 'call'] },
    { s: 'turn' }, { s: 'raise' }, { s: 'confirm' },
    { a: [1, 'call'] }, { a: [2, 'call'] },
    { s: 'river' },
    { a: [0, 'check'] }, { a: [1, 'check'] }, { a: [2, 'check'] },
    { s: 'end' },
  ],
};

const K = { 4: 2, 5: 3, 6: 4, 7: 5, 8: 6, 9: 7, 10: 8, J: 9, Q: 10, K: 11, A: 12 };
const cd = (r, s) => s + K[r];
const pg = (...t) => t.map(x => (typeof x === 'string' ? { t: x } : x));

export const TUTORIAL_BJ = {
  bet: 10,
  h1: { me: [cd(10, S), cd(6, H)], bot: [cd('K', C), cd(7, D)], up: cd(9, D), hole: cd(7, C), hit: cd(4, S), draw: cd(8, H) },
  h2: { me: [cd(6, S), cd(5, H)], bot: [cd(10, S), cd(8, C)], up: cd(6, C), hole: cd(10, H), dbl: cd(9, D), draw: cd('K', D) },
  h3: { me: [cd(8, S), cd(8, H)], bot: [cd('Q', D), cd(9, S)], up: cd(5, D), hole: cd(9, C), s1: cd('K', C), s2: cd(9, H), draw: cd(10, H) },
  h4: { me: [cd('A', S), cd('K', H)], bot: [cd(10, D), cd(8, S)], up: cd('A', C), hole: cd(7, H) },
  steps: {
    c1: { target: 'tvRaise', press: 'rOk', real: true, pages: pg('Avant les cartes, chaque case a une mise. Ici, 10.', { t: 'Appuie sur Confirmer. Le curseur ne bouge pas.', target: 'rOk' }) },
    mine: { target: 'mine', pages: pg('Total 16. L’As vaudrait 1 ou 11, seul, au meilleur total. Ici, pas d’As.') },
    up: { target: 'dealer', pages: pg('Une carte visible, une cachée. Il ne regarde la cachée que si la visible est un As ou un 10.') },
    hit: { target: 'bjHit', press: 'bjHit', real: true, pages: pg('Carte en demande une autre. Tu peux recommencer tant que tu ne dépasses pas 21.', 'Appuie sur Carte.') },
    total: { target: 'mine', pages: pg('20. Au-dessus de 21, la mise est perdue tout de suite, avant le croupier.') },
    stand: { target: 'bjStand', press: 'bjStand', real: true, pages: pg('Rester garde ce total.', 'Appuie sur Rester.') },
    robot: { target: 'robot', pages: pg('Lui a 17. Il reste. Dans une partie libre, les robots ont une stratégie fixe. Ici, c’est écrit.') },
    hole1: { target: 'dealer', pages: pg('9 et 7 : 16. Il tire jusqu’à 16. Il s’arrête à 17 ou plus, même avec un As.') },
    win1: { target: 'mine', pages: pg('Il dépasse. Tu gagnes 1 pour 1 : ta mise, plus 10.') },
    next1: { target: 'btnNext', press: 'btnNext', real: true, pages: pg('Rien ne part seul. Appuie sur Main suivante.') },
    c2: { target: 'rOk', press: 'rOk', real: true, pages: pg('Même mise, 10. Appuie sur Confirmer.') },
    dbl: { target: 'bjDouble', press: 'bjDouble', real: true, pages: pg('11 contre 6. Doubler remet 10, une seule carte, puis la main est fermée.', 'Permis sur les deux premières cartes, y compris après une séparation. Pas sur des As séparés.', 'Appuie sur Doubler.') },
    d2: { target: 'dealer', pages: pg('Une seule carte, comme promis.') },
    win2: { target: 'mine', pages: pg('Tu gagnes 20, pas 10.') },
    next2: { target: 'btnNext', press: 'btnNext', real: true, pages: pg('Appuie sur Main suivante.') },
    c3: { target: 'rOk', press: 'rOk', real: true, pages: pg('Même mise, 10. Appuie sur Confirmer.') },
    split: { target: 'bjSplit', press: 'bjSplit', real: true, pages: pg('Même rang seulement. Deux 8 : oui. Roi contre 10 : non.', 'Une seconde mise égale. Quatre mains au plus.', 'Deux As : une carte chacun, pas de double, et 21 n’est pas un blackjack.', 'Appuie sur Séparer.') },
    s1: { target: 'bjStand', press: 'bjStand', real: true, pages: pg('Cette main d’abord. Appuie sur Rester.') },
    s2: { target: 'bjStand', press: 'bjStand', real: true, pages: pg('L’autre main. Appuie sur Rester.') },
    d3: { target: 'dealer', pages: pg('5 et 9 : 14. Il doit tirer.') },
    win3: { target: 'mine', pages: pg('Les deux mains gagnent, chacune 1 pour 1. Un As et un 10 après séparation n’auraient pas été un blackjack.') },
    next3: { target: 'btnNext', press: 'btnNext', real: true, pages: pg('Appuie sur Main suivante.') },
    c4: { target: 'rOk', press: 'rOk', real: true, pages: pg('Même mise, 10. Appuie sur Confirmer.') },
    ins: { target: 'tvRaise', press: 'rOk', real: false, pages: pg('As visible : tu peux assurer, jusqu’à la moitié de la mise. Payé 2 pour 1 s’il a blackjack. Sinon, cette mise-là est perdue.', 'Ta mise principale suit sa propre règle. Ici, n’assure pas.', { t: 'Appuie sur Assurance pour la voir. Ce clic ne mise pas.', target: 'rOk' }) },
    refuse: { target: 'rCancel', press: 'rCancel', real: true, pages: pg('Appuie sur Refuser.') },
    bj: { target: 'mine', pages: pg('Pas de blackjack pour lui. Le tien paie 3 pour 2 : gain 15, plus ta mise. Un 21 en trois cartes paie 1 pour 1.') },
    tie: { target: 'robot', pages: pg('Lui est à égalité. Toi, tu as déjà été payé.') },
    end: { target: 'btnNext', press: 'btnNext', real: true, pages: pg('Didacticiel terminé. La partie libre ne part pas seule.', 'Ce bouton lance la vraie partie, avec tes réglages. Le didacticiel ne revient plus tout seul. Appuie sur Main suivante.') },
  },
};
