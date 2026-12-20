const tutorial = (title, steps) => ({ title, steps });
const step = (id, title, text, action = 'continue', details = {}) => ({ id, title, text, action, ...details });

export const CMOS_TUTORIALS = {
    'first-signal': tutorial('Premier signal', [
        step('bench', 'Repérer les cartes', 'Le banc contient huit interrupteurs, six emplacements de portes et huit LED. Chaque borne de signal est une prise indépendante.'),
        step('connectors', 'Reconnaître les prises', 'Les prises cyan transportent les signaux. Pour ce premier essai, les cartes interrupteurs et LED sont déjà alimentées par le banc.', 'powered', { cards: ['switches', 'leds'] }),
        step('signal', 'Relier deux prises', 'Relie la sortie du premier interrupteur à l’entrée de la première LED.', 'wire', { from: 'switch:0:out', to: 'led:0:in' }),
        step('observe', 'Observer les deux états', 'Bascule A entre 0 et 1. La LED suit le signal reçu.', 'switch-change'),
        step('verify', 'Vérifier le résultat', 'La simulation essaie A=0 puis A=1. Observe que Y reproduit A dans les deux cas.', 'verify')
    ]),
    power: tutorial('Alimenter les cartes', [
        step('rail', 'Comprendre le rail', 'Le banc fournit +5 V et GND. Ces deux bornes apportent l’énergie nécessaire aux cartes.'),
        step('terminals', 'Distinguer les prises', 'Les prises rouge et noire alimentent une carte. Les prises cyan servent aux signaux logiques ; elles ne remplacent pas l’alimentation.'),
        step('connect-power', 'Raccorder les cartes', 'Le fil de signal est déjà en place. Relie le +5 V et GND du banc aux deux prises correspondantes de chaque carte.', 'powered', { cards: ['switches', 'leds'] }),
        step('observe', 'Lire les voyants d’état', 'Quand les deux raccordements sont présents, le statut de chaque carte indique qu’elle est alimentée. Le signal peut alors traverser le montage.'),
        step('verify', 'Vérifier les deux états', 'Lance la simulation de A=0 et A=1. La LED doit reproduire les deux valeurs.', 'verify')
    ]),
    'first-gate': tutorial('Découvrir la porte AND', [
        step('concept', 'Deux conditions réunies', 'Une porte AND active sa sortie seulement quand ses deux entrées sont actives. Si l’une est inactive, la sortie reste inactive.'),
        step('power', 'Alimenter les cartes', 'Les interrupteurs, la carte de portes et les LED ont chacune besoin de +5 V et GND.', 'powered', { cards: ['switches', 'gates', 'leds'] }),
        step('gate', 'Choisir un emplacement', 'Règle un des six emplacements sur AND. Une porte AND possède deux prises d’entrée et une prise de sortie.', 'gate-type', { type: 'and' }),
        step('wire', 'Relier les signaux', 'Amène A et B aux deux entrées, puis relie la sortie de la porte à Y.', 'wires', { pairs: [['switch:0:out', 'gate:0:a'], ['switch:1:out', 'gate:0:b'], ['gate:0:y', 'led:0:in']] }),
        step('table', 'Lire la table', 'Parmi les quatre combinaisons, une seule réunit deux entrées actives. Prédis laquelle allumera Y.'),
        step('verify', 'Vérifier les quatre cas', 'Compare ta prédiction aux quatre lignes de la simulation.', 'verify')
    ]),
    not: tutorial('Inverser un signal', [
        step('concept', 'Découvrir NOT', 'Une porte NOT possède une entrée. Sa sortie prend toujours l’état opposé : 0 devient 1, et 1 devient 0.'),
        step('power', 'Alimenter les cartes', 'Relie le +5 V et GND des cartes d’entrées, de portes et de LED.', 'powered', { cards: ['switches', 'gates', 'leds'] }),
        step('gate', 'Configurer l’inverseur', 'Choisis NOT. Son emplacement n’a qu’une entrée de signal et une sortie.', 'gate-type', { type: 'not' }),
        step('wire', 'Relier les prises', 'Relie A à l’entrée de NOT, puis sa sortie à Y.', 'wires', { pairs: [['switch:0:out', 'gate:0:a'], ['gate:0:y', 'led:0:in']] }),
        step('observe', 'Prévoir l’état de Y', 'Quand A est inactive, la sortie inversée est active. Quand A est active, elle est inactive.'),
        step('verify', 'Vérifier les deux états', 'Lance la simulation et compare les deux résultats à ta prédiction.', 'verify')
    ]),
    or: tutorial('Au moins une condition', [
        step('concept', 'Découvrir OR', 'Une porte OR active sa sortie dès qu’au moins une entrée est active. Elle reste inactive seulement si les deux le sont.'),
        step('power', 'Alimenter les cartes', 'Relie le +5 V et GND des cartes d’entrées, de portes et de LED.', 'powered', { cards: ['switches', 'gates', 'leds'] }),
        step('gate', 'Choisir OR', 'Configure un emplacement en OR. Les deux prises de gauche reçoivent les entrées ; la prise de droite fournit le résultat.', 'gate-type', { type: 'or' }),
        step('wire', 'Relier les prises', 'Relie A et B aux deux entrées de la porte, puis sa sortie à Y.', 'wires', { pairs: [['switch:0:out', 'gate:0:a'], ['switch:1:out', 'gate:0:b'], ['gate:0:y', 'led:0:in']] }),
        step('table', 'Prévoir la sortie', 'Compare les situations où aucune entrée, une entrée ou les deux sont actives.'),
        step('verify', 'Vérifier les quatre cas', 'Simule les quatre combinaisons et observe quand Y s’allume.', 'verify')
    ]),
    and3: tutorial('Combiner trois conditions', [
        step('concept', 'Trois entrées sur le banc', 'Chaque emplacement de la carte contient une porte à deux entrées. Pour réunir trois conditions, le résultat d’une porte peut devenir l’entrée d’une autre.'),
        step('power', 'Alimenter les cartes', 'Relie le +5 V et GND des trois cartes utilisées.', 'powered', { cards: ['switches', 'gates', 'leds'] }),
        step('gates', 'Préparer deux portes', 'Configure deux emplacements en AND. Le premier combine A et B ; le second recevra ce résultat avec C.', 'gate-count', { type: 'and', count: 2 }),
        step('wires', 'Faire suivre le résultat', 'Relie A et B à la première porte, sa sortie et C à la seconde, puis la seconde sortie à Y.', 'wires', { pairs: [['switch:0:out', 'gate:0:a'], ['switch:1:out', 'gate:0:b'], ['gate:0:y', 'gate:1:a'], ['switch:2:out', 'gate:1:b'], ['gate:1:y', 'led:0:in']] }),
        step('table', 'Prévoir les huit cas', 'Avec trois interrupteurs, la table contient huit combinaisons. La sortie ne peut être active que si les trois conditions sont réunies.'),
        step('verify', 'Vérifier le montage', 'Lance la simulation des huit lignes et compare le résultat à ta prédiction.', 'verify')
    ]),
    'two-outputs': tutorial('Plusieurs observations', [
        step('concept', 'Deux résultats, mêmes entrées', 'Un circuit peut produire plusieurs résultats en parallèle. Ici, Y et Z observent les mêmes entrées mais répondent à deux conditions différentes.'),
        step('power', 'Alimenter les cartes', 'Relie le +5 V et GND des cartes d’entrées, de portes et de LED.', 'powered', { cards: ['switches', 'gates', 'leds'] }),
        step('gates', 'Configurer deux emplacements', 'Choisis une porte AND et une porte OR dans deux emplacements distincts.', 'gate-pair', { types: ['and', 'or'] }),
        step('signals', 'Raccorder les résultats', 'Amène A et B aux deux portes. Relie la sortie AND à Y et la sortie OR à Z.', 'wires', { pairs: [['switch:0:out', 'gate:0:a'], ['switch:1:out', 'gate:0:b'], ['switch:0:out', 'gate:1:a'], ['switch:1:out', 'gate:1:b'], ['gate:0:y', 'led:0:in'], ['gate:1:y', 'led:1:in']] }),
        step('observe', 'Comparer Y et Z', 'Quand une seule entrée est active, les deux LED ne montrent pas le même résultat. Quand les deux sont actives, elles sont toutes deux allumées.'),
        step('verify', 'Vérifier les quatre lignes', 'La simulation contrôle en même temps les deux sorties attendues.', 'verify')
    ]),
    'full-adder': tutorial('Somme et retenue', [
        step('concept', 'Additionner trois bits', 'Un additionneur complet reçoit A, B et une retenue entrante C. Il produit une somme et une retenue sortante.'),
        step('outputs', 'Lire les deux sorties', 'La somme vaut 1 quand un nombre impair d’entrées vaut 1. La retenue vaut 1 quand au moins deux entrées valent 1.'),
        step('power', 'Alimenter les cartes', 'Relie le +5 V et GND des cartes d’entrées, de portes et de LED.', 'powered', { cards: ['switches', 'gates', 'leds'] }),
        step('gates', 'Préparer cinq portes', 'Configure les emplacements dans cet ordre : XOR, XOR, AND, AND et OR.', 'gate-pattern', { types: ['xor', 'xor', 'and', 'and', 'or'] }),
        step('wires', 'Construire somme et retenue', 'Les deux XOR produisent la somme. Les AND détectent les deux cas de retenue, puis OR les réunit. Relie la somme à Y et la retenue à Z.', 'wires', { pairs: [['switch:0:out', 'gate:0:a'], ['switch:1:out', 'gate:0:b'], ['gate:0:y', 'gate:1:a'], ['switch:2:out', 'gate:1:b'], ['gate:1:y', 'led:0:in'], ['switch:0:out', 'gate:2:a'], ['switch:1:out', 'gate:2:b'], ['gate:0:y', 'gate:3:a'], ['switch:2:out', 'gate:3:b'], ['gate:2:y', 'gate:4:a'], ['gate:3:y', 'gate:4:b'], ['gate:4:y', 'led:1:in']] }),
        step('verify', 'Vérifier les huit combinaisons', 'Compare la somme et la retenue pour chaque combinaison des trois entrées.', 'verify')
    ]),
    mux: tutorial('Choisir une entrée', [
        step('concept', 'Comprendre la sélection', 'Un multiplexeur transmet l’une de deux valeurs. L’entrée de sélection S choisit laquelle arrive à Y.'),
        step('select-zero', 'Quand S vaut 0', 'Pour S=0, la sortie doit suivre A, que B change ou non.'),
        step('select-one', 'Quand S vaut 1', 'Pour S=1, la sortie doit suivre B, que A change ou non.'),
        step('power', 'Alimenter les cartes', 'Relie le +5 V et GND des cartes d’entrées, de portes et de LED.', 'powered', { cards: ['switches', 'gates', 'leds'] }),
        step('gates', 'Préparer le circuit', 'Configure les quatre premières positions : NOT, AND, AND, puis OR.', 'gate-pattern', { types: ['not', 'and', 'and', 'or'] }),
        step('wires', 'Raccorder la sélection', 'Inverse S sur la première porte. Fais passer A avec non-S et B avec S par les deux portes AND, puis réunis leurs résultats vers Y.', 'wires', { pairs: [['switch:2:out', 'gate:0:a'], ['switch:0:out', 'gate:1:a'], ['gate:0:y', 'gate:1:b'], ['switch:1:out', 'gate:2:a'], ['switch:2:out', 'gate:2:b'], ['gate:1:y', 'gate:3:a'], ['gate:2:y', 'gate:3:b'], ['gate:3:y', 'led:0:in']] }),
        step('verify', 'Vérifier les huit cas', 'La table parcourt les deux valeurs de S et toutes les combinaisons de A et B.', 'verify')
    ])
};
