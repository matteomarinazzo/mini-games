export const GATE_TYPES = ['and', 'or', 'not', 'nand', 'nor', 'xor', 'xnor'];

export function createTruthRows(inputNames = ['A', 'B']) {
    if (!Array.isArray(inputNames) || inputNames.length < 1 || inputNames.length > 8) return [];
    const total = 2 ** inputNames.length;
    return Array.from({ length: total }, (_, index) => {
        const values = Object.fromEntries(inputNames.map((name, position) => [
            name,
            (index >> (inputNames.length - position - 1)) & 1
        ]));
        return { ...values, key: inputNames.map(name => values[name]).join(''), index };
    });
}

export const TRUTH_ROWS = createTruthRows();

const requireGate = (gate, minimum = 1) => ({
    type: 'gate', gate, minimum,
    label: `Au moins ${minimum} porte${minimum > 1 ? 's' : ''} ${gate.toUpperCase()}.`
});

const level = (number, chapter, name, goal, inputNames, _legacyGateCounts, outputs, tutorial = null, constraints = []) => {
    return {
        number, chapter, name, goal, inputNames,
        requiredInputs: [...inputNames],
        constraints,
        components: [...GATE_TYPES, 'led', 'output'],
        outputs,
        expected: outputs.length === 1 ? outputs[0].expected : undefined,
        tutorial
    };
};

const out = (name, expected, type = 'led') => ({ name, expected, type });

export const CHAPTERS = [
    { id: 1, name: 'Premières portes', levels: [1, 2, 3] },
    { id: 2, name: 'Combiner et inverser', levels: [4, 5, 6] },
    { id: 3, name: 'Circuits avec NOT', levels: [7, 8, 9, 10] },
    { id: 4, name: 'Plusieurs entrées', levels: [11, 12, 13, 14, 15] },
    { id: 5, name: 'Portes universelles', levels: [16, 17, 18, 19, 20, 21] },
    { id: 6, name: 'Signaux intermédiaires', levels: [22, 23, 24, 25] },
    { id: 7, name: 'Portes avancées', levels: [26, 27, 28, 29, 30] },
    { id: 8, name: 'Circuits complexes', levels: [31, 32, 33, 34] },
    { id: 9, name: 'Défis finaux', levels: [35, 36, 37, 38] }
];

export const LEVELS = [
    level(1, 1, 'Introduction · AND et OR', 'Découvre AND et OR, puis construis un circuit AND complet.', ['A', 'B'], { and: 1 }, [out('Y', [0, 0, 0, 1])], 'and-or'),
    level(2, 1, 'Porte AND', 'La sortie s’allume uniquement lorsque les deux entrées sont actives.', ['A', 'B'], { and: 1 }, [out('Y', [0, 0, 0, 1])], null, [requireGate('and')]),
    level(3, 1, 'Porte OR', 'La sortie s’allume dès qu’au moins une entrée est active.', ['A', 'B'], { or: 1 }, [out('Y', [0, 1, 1, 1])], null, [requireGate('or')]),
    level(4, 2, 'Didacticiel · Combiner plusieurs portes', 'Construis (A OR B) AND A. Cette forme montre comment relier deux portes et pourquoi la fonction obtenue est équivalente à A.', ['A', 'B'], { and: 1, or: 1 }, [out('Y', [0, 0, 1, 1])], 'combine'),
    level(5, 2, 'Équivalence · retrouver une entrée', 'La sortie doit toujours reprendre la valeur de A, quelles que soient les valeurs des entrées.', ['A', 'B'], { and: 1, or: 1 }, [out('Y', [0, 0, 1, 1])]),

    level(6, 2, 'Didacticiel · Inverser un signal', 'Découvre le symbole NOT, manipule sa table de vérité et construis un inverseur.', ['A'], { not: 1 }, [out('Y', [1, 0])], 'not'),
    level(7, 3, 'Porte NOT', 'La sortie doit toujours prendre la valeur opposée à celle de A.', ['A'], { not: 1 }, [out('Y', [1, 0])], null, [requireGate('not')]),
    level(8, 3, 'Une seule combinaison active', 'La sortie s’allume uniquement lorsque A est inactive et B est active.', ['A', 'B'], { not: 1, and: 1 }, [out('Y', [0, 1, 0, 0])], null, [requireGate('not')]),
    level(9, 3, 'Repérer une combinaison particulière', 'La sortie s’éteint uniquement lorsque A est inactive et B est active.', ['A', 'B'], { not: 1, or: 1 }, [out('Y', [1, 0, 1, 1])], null, [requireGate('not')]),
    level(10, 3, 'Retrouver le signal d’origine', 'La sortie doit toujours reprendre la valeur de A.', ['A'], { not: 2 }, [out('Y', [0, 1])], null, [requireGate('not', 2)]),

    level(11, 4, 'Didacticiel · Ajouter C', 'Découvre la troisième entrée, parcours les huit combinaisons et construis un AND à trois entrées avec deux portes.', ['A', 'B', 'C'], { and: 2 }, [out('Y', [0, 0, 0, 0, 0, 0, 0, 1])], 'three-inputs'),
    level(12, 4, 'AND à trois entrées', 'La sortie s’allume uniquement lorsque les trois entrées sont actives.', ['A', 'B', 'C'], { and: 2 }, [out('Y', [0, 0, 0, 0, 0, 0, 0, 1])], null, [requireGate('and')]),
    level(13, 4, 'OR à trois entrées', 'Une seule entrée active suffit à allumer la sortie.', ['A', 'B', 'C'], { or: 2 }, [out('Y', [0, 1, 1, 1, 1, 1, 1, 1])], null, [requireGate('or')]),
    level(14, 4, 'Combinaison de trois entrées', 'La sortie s’allume si C est active, ou si A et B sont toutes deux actives.', ['A', 'B', 'C'], { and: 1, or: 1 }, [out('Y', [0, 1, 0, 1, 0, 1, 1, 1])]),
    level(15, 4, 'Combiner les entrées', 'La sortie s’allume lorsque A est active et qu’au moins l’une des deux autres entrées l’est aussi.', ['A', 'B', 'C'], { and: 1, or: 1 }, [out('Y', [0, 0, 0, 0, 0, 1, 1, 1])]),

    level(16, 5, 'Didacticiel · NAND', 'Découvre NAND : c’est l’inverse de AND. Manipule sa table, puis construis une porte NAND.', ['A', 'B'], { nand: 1 }, [out('Y', [1, 1, 1, 0])], 'nand'),
    level(17, 5, 'Porte NAND', 'La sortie reste allumée tant que les deux entrées ne sont pas toutes deux actives.', ['A', 'B'], { nand: 1 }, [out('Y', [1, 1, 1, 0])], null, [requireGate('nand')]),
    level(18, 5, 'Retrouver une sortie conjointe', 'La sortie s’allume uniquement lorsque les deux entrées sont actives.', ['A', 'B'], { nand: 1, not: 1 }, [out('Y', [0, 0, 0, 1])], null, [requireGate('not')]),
    level(19, 5, 'Didacticiel · NOR', 'Découvre NOR : c’est l’inverse de OR. Manipule sa table, puis construis une porte NOR.', ['A', 'B'], { nor: 1 }, [out('Y', [1, 0, 0, 0])], 'nor'),
    level(20, 5, 'Porte NOR', 'La sortie s’allume uniquement lorsque les deux entrées sont inactives.', ['A', 'B'], { nor: 1 }, [out('Y', [1, 0, 0, 0])], null, [requireGate('nor')]),
    level(21, 5, 'Allumer dès qu’une entrée est active', 'La sortie s’allume dès qu’au moins une entrée est active.', ['A', 'B'], { nor: 1, not: 1 }, [out('Y', [0, 1, 1, 1])], null, [requireGate('not')]),

    level(22, 6, 'Didacticiel · Réutiliser un signal', 'Fais partir A vers deux portes différentes. Leurs résultats intermédiaires se rejoignent ensuite dans OR.', ['A', 'B', 'C'], { and: 2, or: 1 }, [out('Y', [0, 0, 0, 0, 0, 1, 1, 1])], 'fanout'),
    level(23, 6, 'Trois entrées, une sortie', 'La sortie s’allume si A est active, ou si B et C sont toutes deux actives.', ['A', 'B', 'C'], { or: 2, and: 1 }, [out('Y', [0, 0, 0, 1, 1, 1, 1, 1])]),
    level(24, 6, 'Didacticiel · Plusieurs sorties', 'Construis deux résultats dans le même circuit : Y=A AND B et Z=A OR B.', ['A', 'B'], { and: 1, or: 1 }, [out('Y', [0, 0, 0, 1]), out('Z', [0, 1, 1, 1], 'output')], 'multi-output'),
    level(25, 6, 'Comparer deux sorties', 'Y s’allume uniquement lorsque les deux entrées sont actives. Z s’allume dès qu’au moins une entrée est active.', ['A', 'B'], { and: 1, or: 1 }, [out('Y', [0, 0, 1, 1]), out('Z', [0, 1, 1, 1], 'output')]),

    level(26, 7, 'Didacticiel · XOR', 'XOR s’allume lorsque les entrées sont différentes. Explore les quatre lignes puis construis la porte.', ['A', 'B'], { xor: 1 }, [out('Y', [0, 1, 1, 0])], 'xor'),
    level(27, 7, 'Une seule combinaison active', 'La sortie s’allume uniquement lorsque A est active et B est inactive.', ['A', 'B'], { xor: 1, and: 1 }, [out('Y', [0, 0, 1, 0])], null, [requireGate('xor')]),
    level(28, 7, 'Didacticiel · XNOR', 'XNOR s’allume lorsque les entrées sont identiques. Explore sa table puis construis la porte.', ['A', 'B'], { xnor: 1 }, [out('Y', [1, 0, 0, 1])], 'xnor'),
    level(29, 7, 'Repérer une différence précise', 'La sortie s’éteint uniquement lorsque A est active et B est inactive.', ['A', 'B'], { xnor: 1, or: 1 }, [out('Y', [1, 1, 0, 1])], null, [requireGate('xnor')]),
    level(30, 7, 'Parité de trois entrées', 'La sortie s’allume lorsqu’un nombre impair d’entrées est actif.', ['A', 'B', 'C'], { xor: 2 }, [out('Y', [0, 1, 1, 0, 1, 0, 0, 1])], null, [requireGate('xor')]),

    level(31, 8, 'Deux conditions réunies', 'La sortie s’allume lorsque A et B sont actives, ou lorsque C est active et A inactive.', ['A', 'B', 'C'], { and: 2, not: 1, or: 1 }, [out('Y', [0, 1, 0, 1, 0, 0, 1, 1])], null, [requireGate('not')]),
    level(32, 8, 'Deux résultats à comparer', 'Y s’allume uniquement lorsque A et B sont actives. Z s’allume dès qu’au moins une entrée est active.', ['A', 'B', 'C'], { and: 1, or: 2 }, [out('Y', [0, 0, 0, 0, 0, 0, 1, 1]), out('Z', [0, 1, 1, 1, 1, 1, 1, 1], 'output')]),
    level(33, 8, 'Fonction majorité', 'La sortie s’allume lorsque deux entrées au moins sont actives.', ['A', 'B', 'C'], { and: 3, or: 2 }, [out('Y', [0, 0, 0, 1, 0, 1, 1, 1])]),
    level(34, 8, 'Trois entrées identiques', 'La sortie s’allume lorsque les trois entrées ont toutes la même valeur.', ['A', 'B', 'C'], { xnor: 2, and: 1 }, [out('Y', [1, 0, 0, 0, 0, 0, 0, 1])], null, [requireGate('xnor')]),

    level(35, 9, 'Défi · Deux sorties en parallèle', 'Y s’allume si A est active et qu’au moins une autre entrée l’est. Z s’allume si A est inactive ou si B et C sont toutes deux actives.', ['A', 'B', 'C'], { and: 2, or: 2, not: 1 }, [out('Y', [0, 0, 0, 0, 0, 1, 1, 1]), out('Z', [1, 1, 1, 1, 0, 0, 0, 1], 'output')]),
    level(36, 9, 'Défi · Parité et majorité', 'Y s’allume lorsqu’un nombre impair d’entrées est actif. Z s’allume lorsque deux entrées au moins sont actives.', ['A', 'B', 'C'], { xor: 2, and: 3, or: 2 }, [out('Y', [0, 1, 1, 0, 1, 0, 0, 1]), out('Z', [0, 0, 0, 1, 0, 1, 1, 1], 'output')]),
    level(37, 9, 'Demi-additionneur', 'Y affiche le bit de somme de A et B. Z affiche la retenue de leur addition binaire.', ['A', 'B'], { xor: 1, and: 1 }, [out('Y', [0, 1, 1, 0]), out('Z', [0, 0, 0, 1], 'output')]),
    level(38, 9, 'Défi final · Synthèse logique', 'Y s’allume lorsqu’un nombre impair d’entrées est actif. Z s’allume si C est active et qu’au moins une des deux autres entrées l’est aussi.', ['A', 'B', 'C'], { xor: 2, or: 1, and: 1 }, [out('Y', [0, 1, 1, 0, 1, 0, 0, 1]), out('Z', [0, 0, 0, 1, 0, 1, 0, 1], 'output')])
];

export function getLevel(number) {
    return LEVELS.find(item => item.number === number) || null;
}
