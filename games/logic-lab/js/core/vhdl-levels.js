export const VHDL_CHAPTERS = [
    { id: 1, name: 'Découvrir le VHDL', levels: [1, 2] },
    { id: 2, name: 'Première logique', levels: [3, 4, 5, 6] },
    { id: 3, name: 'Combiner les opérations', levels: [7, 8, 9] },
    { id: 4, name: 'Inverser les signaux', levels: [10, 11, 12, 13] },
    { id: 5, name: 'Plusieurs entrées', levels: [14, 15, 16, 17] },
    { id: 6, name: 'NAND et NOR', levels: [18, 19, 20, 21, 22] },
    { id: 7, name: 'XOR et XNOR', levels: [23, 24, 25, 26, 27] },
    { id: 8, name: 'Signaux intermédiaires et sorties', levels: [28, 29, 30, 31, 32] },
    { id: 9, name: 'Affectations avancées', levels: [33, 34, 35, 36, 37, 38] }
];

export function createVhdlTruthRows(inputNames = ['A', 'B']) {
    if (!Array.isArray(inputNames) || inputNames.length < 1 || inputNames.length > 8) return [];
    return Array.from({ length: 2 ** inputNames.length }, (_, index) => {
        const values = Object.fromEntries(inputNames.map((name, position) => [
            name,
            (index >> (inputNames.length - position - 1)) & 1
        ]));
        return { ...values, key: inputNames.map(name => values[name]).join(''), index };
    });
}

const output = (name, expected) => ({ name, type: 'std_logic', expected });

function makeStarter(inputNames, outputs, { signals = [], assignments = {}, assignmentTargets = [], portInputNames = inputNames, portOutputs = outputs } = {}, allowExamples = false, includePortExamples = false) {
    const ports = [
        ...portInputNames.map(name => `        ${name} : in std_logic`),
        ...portOutputs.map(item => `        ${item.name} : out std_logic`)
    ];
    const portText = includePortExamples
        ? ports.map((line, index) => `${line}${index < ports.length - 1 ? ';' : ''}`).join('\n')
        : '        -- Déclare ici les entrées et les sorties.';
    const declarations = signals.length ? `    signal ${signals.join(', ')} : std_logic;\n` : '';
    const targets = [...new Set([...assignmentTargets, ...signals, ...outputs.map(item => item.name)])];
    const statements = targets.map(name => allowExamples && assignments[name]
        ? `    ${name} <= ${assignments[name]};`
        : `    -- Complète l’affectation de ${name} ici.`).join('\n');
    return `library ieee;\nuse ieee.std_logic_1164.all;\n\nentity logic_block is\n    port (\n${portText}\n    );\nend entity;\n\narchitecture rtl of logic_block is\n${declarations}begin\n${statements}\nend architecture;`;
}

function level(number, chapter, name, goal, inputNames, outputs, tutorial = null, starter = {}, editableRegions = ['ports', 'body']) {
    const specs = outputs.map(item => output(item.name, item.expected));
    const unfilledStarterCode = starter.code || makeStarter(inputNames, specs, starter, Boolean(tutorial));
    const legacyStarterCode = starter.code || makeStarter(inputNames, specs, starter, Boolean(tutorial), true);
    const starterCode = tutorial
        ? makeStarter(inputNames, specs, { ...starter, portInputNames: inputNames, portOutputs: specs }, Boolean(tutorial), true)
        : unfilledStarterCode;
    return {
        number, chapter, name, goal, inputNames,
        outputNames: specs.map(item => item.name),
        outputs: specs,
        tutorial,
        editableRegions,
        starterCode,
        unfilledStarterCode,
        legacyStarterCode
    };
}

export const VHDL_LEVELS = [
    level(1, 1, 'Didacticiel · Le premier fichier', 'Observe les ports de l’entité, puis relie Y à A.', ['A'], [{ name: 'Y', expected: [0, 1] }], 'intro', {
        code: '-- Déclare entity logic_block, ses ports A et Y, puis une architecture rtl.\n'
    }, ['all']),
    level(2, 1, 'Faire suivre une entrée', 'La sortie Y doit toujours reproduire la valeur de B, quelle que soit la valeur de A.', ['A', 'B'], [{ name: 'Y', expected: [0, 1, 0, 1] }]),

    level(3, 2, 'Didacticiel · AND en VHDL', 'Écris l’opérateur and dans une affectation concurrente et vérifie ses quatre cas.', ['A', 'B'], [{ name: 'Y', expected: [0, 0, 0, 1] }], 'and', { assignments: { Y: 'A' } }),
    level(4, 2, 'Autoriser une opération', 'Y vaut 1 uniquement si ENABLE et REQUEST sont tous deux actifs.', ['ENABLE', 'REQUEST'], [{ name: 'Y', expected: [0, 0, 0, 1] }]),
    level(5, 2, 'Didacticiel · OR en VHDL', 'Découvre or et la différence entre « les deux » et « au moins une » entrée.', ['A', 'B'], [{ name: 'Y', expected: [0, 1, 1, 1] }], 'or', { assignments: { Y: 'A and B' } }),
    level(6, 2, 'Une entrée suffit', 'Y s’active si READY ou OVERRIDE est actif.', ['READY', 'OVERRIDE'], [{ name: 'Y', expected: [0, 1, 1, 1] }]),

    level(7, 3, 'Didacticiel · Parenthéser une expression', 'VHDL demande des parenthèses explicites pour combiner des opérateurs logiques différents. Écris A and (A or B).', ['A', 'B'], [{ name: 'Y', expected: [0, 0, 1, 1] }], 'combine', { assignments: { Y: 'A and B' } }),
    level(8, 3, 'Choisir le bon regroupement', 'Écris (A or B) and B. Les parenthèses déterminent l’ordre de calcul.', ['A', 'B'], [{ name: 'Y', expected: [0, 1, 0, 1] }]),
    level(9, 3, 'Lire l’expression de gauche à droite', 'Écris (A and B) or A, puis constate que la sortie reproduit A.', ['A', 'B'], [{ name: 'Y', expected: [0, 0, 1, 1] }]),

    level(10, 4, 'Didacticiel · NOT', 'Découvre not : il inverse une valeur logique. Complète Y <= not A; puis parcours les deux lignes.', ['A'], [{ name: 'Y', expected: [1, 0] }], 'not', { assignments: { Y: 'A' } }),
    level(11, 4, 'Inverser B', 'La sortie Y doit être l’inverse de l’entrée B.', ['A', 'B'], [{ name: 'Y', expected: [1, 0, 1, 0] }]),
    level(12, 4, 'Inverser puis autoriser', 'Y vaut 1 lorsque A est inactif et B actif : (not A) and B.', ['A', 'B'], [{ name: 'Y', expected: [0, 1, 0, 0] }]),
    level(13, 4, 'Combiner OR et NOT', 'Écris A or (not B).', ['A', 'B'], [{ name: 'Y', expected: [1, 0, 1, 1] }]),

    level(14, 5, 'Didacticiel · Une troisième entrée', 'Observe la troisième entrée C, puis écris un AND à trois entrées. La table contient huit lignes.', ['A', 'B', 'C'], [{ name: 'Y', expected: [0, 0, 0, 0, 0, 0, 0, 1] }], 'three-inputs', { portInputNames: ['A', 'B'], assignments: { Y: 'A and B' } }, ['ports', 'body']),
    level(15, 5, 'OR à trois entrées', 'Y s’active si A, B ou C vaut 1.', ['A', 'B', 'C'], [{ name: 'Y', expected: [0, 1, 1, 1, 1, 1, 1, 1] }]),
    level(16, 5, 'Composer AND puis OR', 'Écris (A and B) or C avec des parenthèses explicites.', ['A', 'B', 'C'], [{ name: 'Y', expected: [0, 1, 0, 1, 0, 1, 1, 1] }]),
    level(17, 5, 'Composer OR puis AND', 'Écris A and (B or C). L’ordre différent donne une autre fonction.', ['A', 'B', 'C'], [{ name: 'Y', expected: [0, 0, 0, 0, 0, 1, 1, 1] }]),

    level(18, 6, 'Didacticiel · NAND', 'NAND est l’opérateur and suivi d’une inversion. Écris A nand B et vérifie la table.', ['A', 'B'], [{ name: 'Y', expected: [1, 1, 1, 0] }], 'nand', { assignments: { Y: 'A and B' } }),
    level(19, 6, 'Programmer NAND', 'La sortie vaut 0 uniquement lorsque ACTIVE et PERMIT valent tous deux 1.', ['ACTIVE', 'PERMIT'], [{ name: 'Y', expected: [1, 1, 1, 0] }]),
    level(20, 6, 'Didacticiel · NOR', 'NOR inverse le résultat de or. Écris A nor B et observe les quatre combinaisons.', ['A', 'B'], [{ name: 'Y', expected: [1, 0, 0, 0] }], 'nor', { assignments: { Y: 'A or B' } }),
    level(21, 6, 'Programmer NOR', 'Y vaut 1 seulement lorsque SENSOR et RESET valent tous deux 0.', ['SENSOR', 'RESET'], [{ name: 'Y', expected: [1, 0, 0, 0] }]),
    level(22, 6, 'Retrouver AND avec NAND', 'Utilise not (A nand B) pour obtenir la fonction AND.', ['A', 'B'], [{ name: 'Y', expected: [0, 0, 0, 1] }]),

    level(23, 7, 'Didacticiel · XOR', 'XOR vaut 1 lorsque ses entrées sont différentes. Essaie l’opérateur xor.', ['A', 'B'], [{ name: 'Y', expected: [0, 1, 1, 0] }], 'xor', { assignments: { Y: 'A and B' } }),
    level(24, 7, 'Détecter une différence', 'Y doit signaler des entrées différentes entre LEFT et RIGHT.', ['LEFT', 'RIGHT'], [{ name: 'Y', expected: [0, 1, 1, 0] }]),
    level(25, 7, 'Didacticiel · XNOR', 'XNOR vaut 1 lorsque les entrées sont identiques. Utilise xnor et compare sa table à XOR.', ['A', 'B'], [{ name: 'Y', expected: [1, 0, 0, 1] }], 'xnor', { assignments: { Y: 'A xor B' } }),
    level(26, 7, 'Détecter une égalité', 'La sortie MATCH vaut 1 lorsque REQUEST et ACKNOWLEDGE sont égaux.', ['REQUEST', 'ACKNOWLEDGE'], [{ name: 'MATCH', expected: [1, 0, 0, 1] }]),
    level(27, 7, 'Parité impaire', 'Y vaut 1 si un nombre impair des entrées A, B et C est actif.', ['A', 'B', 'C'], [{ name: 'Y', expected: [0, 1, 1, 0, 1, 0, 0, 1] }]),

    level(28, 8, 'Didacticiel · Un signal intermédiaire', 'Déclare le signal AB, affecte-lui A and B, puis utilise AB dans la sortie.', ['A', 'B', 'C'], [{ name: 'Y', expected: [0, 1, 0, 1, 0, 1, 1, 1] }], 'signals', { assignmentTargets: ['AB'], assignments: { Y: 'A and B' } }, ['ports', 'declarations', 'body']),
    level(29, 8, 'Réutiliser deux résultats', 'La sortie s’allume lorsque A est active et que B ou C l’est aussi.', ['A', 'B', 'C'], [{ name: 'Y', expected: [0, 0, 0, 0, 0, 1, 1, 1] }], null, { signals: ['AB', 'AC'], assignments: { AB: 'A and B', AC: 'A and C', Y: 'AB or AC' } }),
    level(30, 8, 'Didacticiel · Deux sorties', 'Observe les sorties SUM et CARRY, puis affecte XOR à SUM et AND à CARRY.', ['A', 'B'], [{ name: 'SUM', expected: [0, 1, 1, 0] }, { name: 'CARRY', expected: [0, 0, 0, 1] }], 'multi-output', { portOutputs: [{ name: 'SUM' }], assignments: { SUM: 'A and B', CARRY: 'A' } }, ['ports', 'body']),
    level(31, 8, 'Parité et majorité en parallèle', 'Y calcule la parité impaire ; Z vaut 1 lorsqu’au moins deux des entrées sont actives.', ['A', 'B', 'C'], [{ name: 'Y', expected: [0, 1, 1, 0, 1, 0, 0, 1] }, { name: 'Z', expected: [0, 0, 0, 1, 0, 1, 1, 1] }]),
    level(32, 8, 'Organiser les affectations', 'Y s’allume uniquement lorsque A et B sont actives. Z s’allume dès qu’au moins une des deux entrées est active.', ['A', 'B'], [{ name: 'Y', expected: [0, 0, 0, 1] }, { name: 'Z', expected: [0, 1, 1, 1] }], null, { signals: ['BOTH', 'EITHER'], assignments: { BOTH: 'A and B', EITHER: 'A or B', Y: 'BOTH', Z: 'EITHER' } }),

    level(33, 9, 'Didacticiel · when / else', 'Une affectation conditionnelle choisit A quand SEL vaut 1, sinon elle choisit B.', ['SEL', 'A', 'B'], [{ name: 'Y', expected: [0, 1, 0, 1, 0, 0, 1, 1] }], 'when-else', { assignments: { Y: 'A' } }),
    level(34, 9, 'Conditionner une expression', 'Quand SEL vaut 1, Y calcule A and B ; autrement, Y reprend C.', ['A', 'B', 'C', 'SEL'], [{ name: 'Y', expected: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 1] }]),
    level(35, 9, 'Choisir entre un signal et zéro', 'Écris Y <= A when B = \'0\' else \'0\'.', ['A', 'B'], [{ name: 'Y', expected: [0, 0, 1, 0] }]),
    level(36, 9, 'Didacticiel · with select', 'with select choisit une branche selon la valeur d’un signal. Programme le multiplexeur SEL ? B : A.', ['SEL', 'A', 'B'], [{ name: 'Y', expected: [0, 0, 1, 1, 0, 1, 0, 1] }], 'with-select', { assignments: { Y: 'A' } }),
    level(37, 9, 'Sélectionner une fonction', 'Avec with select, Y vaut A lorsque MODE vaut 0 et A and B autrement.', ['MODE', 'A', 'B'], [{ name: 'Y', expected: [0, 0, 1, 1, 0, 0, 0, 1] }]),
    level(38, 9, 'Défi final · Mux et XOR', 'Avec with select, calcule Y depuis A/B selon SEL ; en parallèle, Z calcule A xor B.', ['SEL', 'A', 'B'], [{ name: 'Y', expected: [0, 0, 1, 1, 0, 1, 0, 1] }, { name: 'Z', expected: [0, 1, 1, 0, 0, 1, 1, 0] }])
];

export function getVhdlLevel(number) {
    return VHDL_LEVELS.find(item => item.number === Number(number)) || null;
}
