function tutorialOutputSteps(gateRole = 'gate', copy = {}) {
    return [
        {
            id: 'place-output', title: 'Ajouter la sortie',
            text: 'Place la sortie Y dans la zone de droite, puis relie la dernière porte à son entrée.',
            focus: ['[data-tutorial~="output-palette"]', '[data-tutorial="output-zone"]'], action: 'wire-output',
            fromRole: gateRole, outputRole: 'Y'
        },
        {
            id: 'test-all', title: copy.testTitle || 'Vérifier le circuit',
            text: copy.testText || 'Clique sur « Vérifier le circuit ». Chaque ligne sera comparée à la table attendue.',
            focus: ['[data-tutorial="simulation"]', '[data-tutorial="truth-table"]'], action: 'test-all'
        },
        {
            id: 'finish', title: copy.finishTitle || 'Didacticiel terminé',
            text: copy.finishText || 'Tu as manipulé la nouvelle notion, construit le circuit et vérifié toutes ses combinaisons.',
            focus: ['[data-tutorial="workspace"]', '[data-tutorial="simulation"]'], action: 'finish'
        }
    ];
}

function oneGateTutorial(gate, title, description) {
    const ports = gate === 'not' ? ['in1'] : ['in1', 'in2'];
    const inputs = ['A', 'B'].slice(0, ports.length);
    return [
        { id: `${gate}-overview`, title, text: description, focus: [`[data-tutorial="${gate}-palette"]`, '[data-tutorial="truth-table"]'], action: 'continue' },
        { id: `${gate}-demo`, title: `Observer ${gate.toUpperCase()}`, text: `Choisis ${gate.toUpperCase()} dans la palette, puis bascule les entrées pour voir chaque ligne de sa table de vérité.`, focus: [`[data-tutorial="${gate}-palette"]`, '[data-tutorial="truth-table"]'], action: 'demo-gate', gate },
        { id: `${gate}-place`, title: `Construire ${gate.toUpperCase()}`, text: `Place une porte ${gate.toUpperCase()} dans l’espace de construction.`, focus: [`[data-tutorial="${gate}-palette"]`, '[data-tutorial="workspace"]'], action: 'place-gates', gates: [{ role: 'gate', type: gate }] },
        { id: `${gate}-connect`, title: 'Relier les entrées', text: `Relie les entrées à la porte ${gate.toUpperCase()}.`, focus: ['[data-tutorial="workspace"]'], action: 'wire-sequence', wires: ports.map((port, index) => ({ from: `input-${inputs[index]}`, to: 'gate', toPort: port, hint: `Relie la sortie de ${inputs[index]} à l’entrée ${index + 1} de ${gate.toUpperCase()}.` })) },
        ...tutorialOutputSteps()
    ];
}

export const INTRO_TUTORIAL = [
    {
        id: 'overview', title: 'Découvrir l’éditeur',
        text: 'Choisis une porte dans la palette, place-la, relie les broches et observe la table de vérité.',
        focus: ['[data-tutorial="palette"]', '[data-tutorial="workspace"]', '[data-tutorial="simulation"]'], action: 'continue'
    },
    {
        id: 'inputs', title: 'Découvrir les entrées',
        text: 'A et B valent 0 ou 1. Clique sur chacune pour observer le changement de la sortie.',
        focus: ['[data-tutorial="input-a"]', '[data-tutorial="input-b"]'], action: 'toggle-inputs'
    },
    {
        id: 'and-demo', title: 'La porte AND',
        text: 'AND renvoie 1 uniquement lorsque ses deux entrées valent 1. Choisis AND, puis observe les quatre combinaisons.',
        focus: ['[data-tutorial="and-palette"]', '[data-tutorial="truth-table"]'], action: 'demo-gate', gate: 'and'
    },
    {
        id: 'or-demo', title: 'La porte OR',
        text: 'OR renvoie 1 lorsqu’au moins une entrée vaut 1. Choisis OR et observe les quatre combinaisons.',
        focus: ['[data-tutorial="or-palette"]', '[data-tutorial="truth-table"]'], action: 'demo-gate', gate: 'or'
    },
    {
        id: 'compare-gates', title: 'Comparer AND et OR',
        text: 'Compare les symboles et les tables : AND exige deux 1 ; OR en exige au moins un.',
        focus: ['[data-tutorial="and-palette"]', '[data-tutorial="or-palette"]', '[data-tutorial="truth-table"]'], action: 'compare-gates'
    },
    {
        id: 'place-and', title: 'Placer AND',
        text: 'Sélectionne AND, puis clique dans la grille pour placer la porte.',
        focus: ['[data-tutorial="and-palette"]', '[data-tutorial="workspace"]'], action: 'place-and'
    },
    {
        id: 'wire-inputs', title: 'Relier A et B',
        text: 'Relie A à la première entrée de AND, puis B à sa deuxième entrée.',
        focus: ['[data-tutorial="workspace"]'], action: 'wire-inputs'
    },
    ...tutorialOutputSteps('gate', {
        testTitle: 'Vérifier les quatre combinaisons',
        testText: 'Clique sur « Vérifier le circuit » pour tester les quatre lignes une par une.',
        finishTitle: 'Premier circuit terminé',
        finishText: 'Tu as comparé AND et OR, construit AND et vérifié sa table complète.'
    })
];

export const COMBINE_TUTORIAL = [
    { id: 'combine-overview', title: 'Faire circuler un signal', text: 'Une porte peut alimenter une autre porte. Nous allons construire (A OR B) AND A et suivre le premier résultat jusqu’à la seconde porte.', focus: ['[data-tutorial="workspace"]', '[data-tutorial="palette"]'], action: 'continue' },
    { id: 'place-gates', title: 'Placer OR puis AND', text: 'Place d’abord OR, puis AND. La sortie de OR sera l’une des entrées de AND.', focus: ['[data-tutorial="or-palette"]', '[data-tutorial="and-palette"]', '[data-tutorial="workspace"]'], action: 'place-gates', gates: [{ role: 'orGate', type: 'or' }, { role: 'andGate', type: 'and' }] },
    { id: 'wire-combination', title: 'Relier les portes entre elles', text: 'Connecte A et B à OR, relie sa sortie à AND, puis connecte A à la seconde entrée de AND.', focus: ['[data-tutorial="workspace"]'], action: 'wire-sequence', wires: [
        { from: 'input-A', to: 'orGate', toPort: 'in1', hint: 'Relie A à la première entrée de OR.' },
        { from: 'input-B', to: 'orGate', toPort: 'in2', hint: 'Relie B à la deuxième entrée de OR.' },
        { from: 'orGate', to: 'andGate', toPort: 'in1', hint: 'Relie la sortie de OR à la première entrée de AND.' },
        { from: 'input-A', to: 'andGate', toPort: 'in2', hint: 'Relie A à la deuxième entrée de AND.' }
    ] },
    ...tutorialOutputSteps('andGate')
];

export const THREE_INPUT_TUTORIAL = [
    { id: 'three-input-overview', title: 'Ajouter l’entrée C', text: 'Un circuit à trois entrées possède huit combinaisons, de 000 à 111. Tu peux relier plusieurs portes en cascade pour les combiner.', focus: ['[data-tutorial="input-c"]', '[data-tutorial="truth-table"]'], action: 'continue' },
    { id: 'three-input-observe', title: 'Parcourir les huit combinaisons', text: 'Bascule A, B et C jusqu’à avoir affiché les huit lignes de la table.', focus: ['[data-tutorial="input-a"]', '[data-tutorial="input-b"]', '[data-tutorial="input-c"]', '[data-tutorial="truth-table"]'], action: 'observe-input-combinations' },
    { id: 'three-input-place', title: 'Construire un AND à trois entrées', text: 'Place deux portes AND : la première combine A et B ; la seconde combine ce résultat avec C.', focus: ['[data-tutorial="and-palette"]', '[data-tutorial="workspace"]'], action: 'place-gates', gates: [{ role: 'andAB', type: 'and' }, { role: 'andABC', type: 'and' }] },
    { id: 'three-input-wire', title: 'Relier la cascade', text: 'Relie A et B au premier AND, puis sa sortie et C au second AND.', focus: ['[data-tutorial="workspace"]'], action: 'wire-sequence', wires: [
        { from: 'input-A', to: 'andAB', toPort: 'in1', hint: 'Relie A à la première entrée du premier AND.' },
        { from: 'input-B', to: 'andAB', toPort: 'in2', hint: 'Relie B à la deuxième entrée du premier AND.' },
        { from: 'andAB', to: 'andABC', toPort: 'in1', hint: 'Relie la sortie du premier AND au second.' },
        { from: 'input-C', to: 'andABC', toPort: 'in2', hint: 'Relie C à l’entrée restante du second AND.' }
    ] },
    ...tutorialOutputSteps('andABC')
];

export const FANOUT_TUTORIAL = [
    { id: 'fanout-overview', title: 'Réutiliser un signal', text: 'Une sortie peut alimenter plusieurs entrées. A va se séparer en deux branches, puis les résultats de ces branches seront réunis.', focus: ['[data-tutorial="workspace"]'], action: 'continue' },
    { id: 'fanout-place', title: 'Placer les trois portes', text: 'Place deux AND pour les branches A·B et A·C, puis une porte OR pour réunir leurs sorties.', focus: ['[data-tutorial="and-palette"]', '[data-tutorial="or-palette"]', '[data-tutorial="workspace"]'], action: 'place-gates', gates: [{ role: 'andAB', type: 'and' }, { role: 'andAC', type: 'and' }, { role: 'orFinal', type: 'or' }] },
    { id: 'fanout-wire', title: 'Créer les deux branches', text: 'Relie A aux deux portes AND. Connecte chaque paire, puis réunis les sorties dans OR.', focus: ['[data-tutorial="workspace"]'], action: 'wire-sequence', wires: [
        { from: 'input-A', to: 'andAB', toPort: 'in1', hint: 'Première branche : relie A à AND₁.' },
        { from: 'input-B', to: 'andAB', toPort: 'in2', hint: 'Relie B à AND₁.' },
        { from: 'input-A', to: 'andAC', toPort: 'in1', hint: 'Deuxième branche : réutilise la sortie de A vers AND₂.' },
        { from: 'input-C', to: 'andAC', toPort: 'in2', hint: 'Relie C à AND₂.' },
        { from: 'andAB', to: 'orFinal', toPort: 'in1', hint: 'Relie la première branche à OR.' },
        { from: 'andAC', to: 'orFinal', toPort: 'in2', hint: 'Relie la seconde branche à OR.' }
    ] },
    ...tutorialOutputSteps('orFinal')
];

export const MULTI_OUTPUT_TUTORIAL = [
    { id: 'multi-output-overview', title: 'Lire plusieurs sorties', text: 'Un même circuit peut produire plusieurs résultats. Ici, Y calcule A AND B et Z calcule A OR B.', focus: ['[data-tutorial="workspace"]', '[data-tutorial="truth-table"]'], action: 'continue' },
    { id: 'multi-output-gates', title: 'Placer AND et OR', text: 'Place AND pour Y et OR pour Z.', focus: ['[data-tutorial="and-palette"]', '[data-tutorial="or-palette"]', '[data-tutorial="workspace"]'], action: 'place-gates', gates: [{ role: 'andGate', type: 'and' }, { role: 'orGate', type: 'or' }] },
        { id: 'multi-output-pins', title: 'Placer Y et Z', text: 'Ajoute une LED nommée Y et une sortie nommée Z.', focus: ['[data-tutorial~="output-palette"]', '[data-tutorial="output-zone"]'], action: 'place-outputs', outputs: [{ role: 'outY', type: 'led', name: 'Y' }, { role: 'outZ', type: 'output', name: 'Z' }] },
    { id: 'multi-output-wire', title: 'Connecter les deux fonctions', text: 'Relie A et B à chaque porte, puis AND à Y et OR à Z.', focus: ['[data-tutorial="workspace"]'], action: 'wire-sequence', wires: [
        { from: 'input-A', to: 'andGate', toPort: 'in1', hint: 'Relie A à AND.' },
        { from: 'input-B', to: 'andGate', toPort: 'in2', hint: 'Relie B à AND.' },
        { from: 'input-A', to: 'orGate', toPort: 'in1', hint: 'Relie A à OR.' },
        { from: 'input-B', to: 'orGate', toPort: 'in2', hint: 'Relie B à OR.' },
        { from: 'andGate', to: 'outY', toPort: 'in', hint: 'Relie AND à la sortie Y.' },
        { from: 'orGate', to: 'outZ', toPort: 'in', hint: 'Relie OR à la sortie Z.' }
    ] },
    { id: 'multi-output-test', title: 'Vérifier Y et Z', text: 'Clique sur « Vérifier le circuit ». La table affichera séparément les résultats de Y et Z pour chaque combinaison.', focus: ['[data-tutorial="simulation"]', '[data-tutorial="truth-table"]'], action: 'test-all' },
    { id: 'multi-output-finish', title: 'Deux sorties vérifiées', text: 'Tu sais maintenant construire et vérifier plusieurs fonctions dans un même circuit.', focus: ['[data-tutorial="workspace"]'], action: 'finish' }
];

export const TUTORIALS = {
    'and-or': INTRO_TUTORIAL,
    combine: COMBINE_TUTORIAL,
    not: oneGateTutorial('not', 'Didacticiel · NOT', 'NOT inverse son signal : 0 devient 1 et 1 devient 0.'),
    'three-inputs': THREE_INPUT_TUTORIAL,
    nand: oneGateTutorial('nand', 'Didacticiel · NAND', 'NAND calcule AND puis inverse le résultat. Sa sortie vaut 0 uniquement lorsque A et B valent tous deux 1.'),
    nor: oneGateTutorial('nor', 'Didacticiel · NOR', 'NOR calcule OR puis inverse le résultat. Sa sortie vaut 1 uniquement lorsque A et B valent tous deux 0.'),
    fanout: FANOUT_TUTORIAL,
    'multi-output': MULTI_OUTPUT_TUTORIAL,
    xor: oneGateTutorial('xor', 'Didacticiel · XOR', 'XOR vaut 1 lorsque les entrées sont différentes et 0 lorsqu’elles sont identiques.'),
    xnor: oneGateTutorial('xnor', 'Didacticiel · XNOR', 'XNOR vaut 1 lorsque les entrées sont identiques et 0 lorsqu’elles sont différentes.')
};

export function createTutorialFlow(steps) {
    let index = 0;
    let substep = 0;
    const completedGates = new Set();
    const comparedGates = new Set();

    return {
        get index() { return index; },
        set index(value) {
            index = Math.max(0, Math.min(steps.length - 1, value));
            substep = 0;
        },
        get substep() { return substep; },
        set substep(value) { substep = Math.max(0, value); },
        completedGates,
        comparedGates,
        reset() {
            index = 0;
            substep = 0;
            completedGates.clear();
            comparedGates.clear();
        },
        completeCurrentStep() {
            const step = steps[index];
            if (step?.action === 'demo-gate') completedGates.add(step.gate);
        },
        markGateCompared(gate) { comparedGates.add(gate); },
        advance() {
            const step = steps[index];
            if (step?.action === 'wire-inputs' && substep === 0) {
                substep = 1;
                return 'substep';
            }
            if (step?.action === 'wire-sequence' && substep < step.wires.length - 1) {
                substep += 1;
                return 'substep';
            }
            if (index >= steps.length - 1) return 'end';
            index += 1;
            substep = 0;
            return 'step';
        }
    };
}
