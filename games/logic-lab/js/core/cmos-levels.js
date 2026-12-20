const CHAPTER_NAMES = [
    'Découvrir le banc', 'Découvrir les portes', 'Combiner des portes', 'Portes complémentaires', 'Circuits complexes'
];

const definitions = [
    ['Didacticiel · Premier signal', 'Y doit toujours afficher la valeur de A : A=0 donne Y=0, et A=1 donne Y=1.', 1, ['A'], { Y: 'A' }, 'first-signal'],
    ['Didacticiel · Alimenter les cartes', 'Après avoir alimenté les cartes, Y doit afficher la même valeur que A.', 1, ['A'], { Y: 'A' }, 'power'],
    ['Exercice · Deux interrupteurs', 'Y affiche la valeur de A et Z celle de B. Chaque LED doit répondre uniquement à son interrupteur.', 1, ['A', 'B'], { Y: 'A', Z: 'B' }],
    ['Exercice · Un signal partagé', 'Y et Z doivent toutes deux afficher la valeur de A : si A=0, elles sont éteintes ; si A=1, elles s’allument.', 1, ['A'], { Y: 'A', Z: 'A' }],
    ['Exercice · Trois commandes', 'Y affiche A, Z affiche B et W affiche C. Chaque interrupteur commande sa LED correspondante.', 1, ['A', 'B', 'C'], { Y: 'A', Z: 'B', W: 'C' }],
    ['Didacticiel · Première porte', 'Y est allumée seulement quand A=1 et B=1. Dans les trois autres combinaisons, elle reste éteinte.', 2, ['A', 'B'], { Y: 'AND2' }, 'first-gate'],

    ['Didacticiel · Inverser un signal', 'Si A=0, Y doit être allumée. Si A=1, Y doit être éteinte.', 1, ['A'], { Y: 'NOT_A' }, 'not'],
    ['Exercice · Deux conditions', 'Y est allumée seulement pour A=1 et B=1. Pour 00, 01 et 10, elle est éteinte.', 2, ['A', 'B'], { Y: 'AND2' }],
    ['Didacticiel · Au moins une condition', 'Y est éteinte pour A=0 et B=0. Elle s’allume dès qu’au moins une entrée vaut 1.', 1, ['A', 'B'], { Y: 'OR2' }, 'or'],
    ['Exercice · Sortie inversée', 'Y reste allumée pour 00, 01 et 10. Elle s’éteint seulement pour A=1 et B=1.', 1, ['A', 'B'], { Y: 'NAND2' }],
    ['Exercice · Aucune condition active', 'Y s’allume uniquement pour A=0 et B=0. Elle reste éteinte dès qu’une entrée vaut 1.', 1, ['A', 'B'], { Y: 'NOR2' }],
    ['Exercice · Entrées différentes', 'Y s’allume pour A=0, B=1 ou A=1, B=0. Elle est éteinte quand A et B sont égales.', 1, ['A', 'B'], { Y: 'XOR2' }],

    ['Didacticiel · Trois conditions', 'Y s’allume uniquement pour A=1, B=1 et C=1. Si une seule entrée vaut 0, Y reste éteinte.', 2, ['A', 'B', 'C'], { Y: 'AND3' }, 'and3'],
    ['Exercice · Trois possibilités', 'Y est éteinte uniquement pour A=0, B=0 et C=0. Elle s’allume dès qu’une entrée vaut 1.', 2, ['A', 'B', 'C'], { Y: 'OR3' }],
    ['Exercice · Deux chemins suffisent', 'Y s’allume si A et B valent 1 ensemble, ou si C vaut 1. Sinon, elle reste éteinte.', 2, ['A', 'B', 'C'], { Y: 'A_AND_B_OR_C' }],
    ['Didacticiel · Plusieurs observations', 'Y s’allume seulement quand A et B valent 1. Z s’allume dès que A ou B vaut 1.', 1, ['A', 'B'], { Y: 'AND2', Z: 'OR2' }, 'two-outputs'],
    ['Exercice · États identiques', 'Y s’allume quand A et B sont égales : pour 00 et 11. Elle est éteinte pour 01 et 10.', 1, ['A', 'B'], { Y: 'XNOR2' }],
    ['Exercice · Parité de trois entrées', 'Y s’allume si une ou trois entrées sont actives. Elle est éteinte si zéro ou deux entrées le sont.', 2, ['A', 'B', 'C'], { Y: 'PARITY3' }],

    ['Exercice · NAND · Retrouver deux conditions', 'Y s’allume seulement quand A=1 et B=1. Pour les trois autres combinaisons, Y est éteinte.', 2, ['A', 'B'], { Y: 'AND2' }, null, { nand: 2 }],
    ['Exercice · NOR · Au moins une entrée', 'Y est éteinte pour A=0 et B=0. Elle s’allume dès qu’au moins une entrée vaut 1.', 2, ['A', 'B'], { Y: 'OR2' }, null, { nor: 2 }],
    ['Exercice · NAND · Au moins une entrée', 'Y est éteinte pour A=0 et B=0. Elle s’allume dès qu’au moins une entrée vaut 1.', 2, ['A', 'B'], { Y: 'OR2' }, null, { nand: 3 }],
    ['Exercice · NOR · Deux conditions', 'Y s’allume seulement quand A=1 et B=1. Pour les trois autres combinaisons, elle est éteinte.', 2, ['A', 'B'], { Y: 'AND2' }, null, { nor: 3 }],
    ['Exercice · NAND · États différents', 'Y s’allume pour 01 et 10. Elle est éteinte pour 00 et 11.', 4, ['A', 'B'], { Y: 'XOR2' }, null, { nand: 4 }],
    ['Exercice · NAND · États identiques', 'Y s’allume pour 00 et 11. Elle est éteinte pour 01 et 10.', 5, ['A', 'B'], { Y: 'XNOR2' }, null, { nand: 5 }],

    ['Exercice · Majorité', 'Y s’allume quand au moins deux des entrées A, B et C valent 1. Elle est éteinte quand zéro ou une entrée vaut 1.', 3, ['A', 'B', 'C'], { Y: 'MAJORITY3' }],
    ['Didacticiel · Somme et retenue', 'Y s’allume si une ou trois entrées sont actives. Z s’allume si deux ou trois entrées sont actives.', 3, ['A', 'B', 'C'], { Y: 'PARITY3', Z: 'MAJORITY3' }, 'full-adder'],
    ['Exercice · Comparer deux valeurs', 'Y s’allume quand A et B sont égales. Z s’allume quand elles sont différentes.', 2, ['A', 'B'], { Y: 'XNOR2', Z: 'XOR2' }],
    ['Didacticiel · Choisir une entrée', 'Si S=0, Y doit afficher la valeur de A. Si S=1, Y doit afficher la valeur de B.', 4, ['A', 'B', 'S'], { Y: 'MUX' }, 'mux'],
    ['Exercice · Parité à quatre entrées', 'Y s’allume si une ou trois des entrées A, B, C et D valent 1. Sinon, elle est éteinte.', 3, ['A', 'B', 'C', 'D'], { Y: 'PARITY4' }],
    ['Exercice · Défi du banc', 'Y s’allume si A et B valent 1 ensemble, ou si C et D sont différents. Sinon, Y reste éteinte.', 3, ['A', 'B', 'C', 'D'], { Y: 'A_AND_B_OR_C_XOR_D' }]
];

export const CMOS_LEVELS = definitions.map((definition, index) => {
    const [name, goal, , inputs, outputFunctions, tutorial, gateMinimums = {}] = definition;
    const chapter = Math.floor(index / 6) + 1;
    return {
        number: index + 1,
        chapter,
        chapterName: CHAPTER_NAMES[chapter - 1],
        name,
        goal,
        inputs,
        outputs: Object.keys(outputFunctions).map((name, outputIndex) => ({ name, led: outputIndex, function: outputFunctions[name] })),
        gateMinimums,
        tutorial,
        constraint: Object.entries(gateMinimums).map(([type, count]) => `Au moins ${count} porte${count > 1 ? 's' : ''} ${type.toUpperCase()}.`).join(' ')
    };
});

export const CMOS_CHAPTERS = CHAPTER_NAMES.map((name, index) => ({
    id: `cmos-chapter-${index + 1}`,
    name,
    levels: Array.from({ length: 6 }, (_, offset) => index * 6 + offset + 1)
}));

export function getCmosLevel(number) {
    return CMOS_LEVELS[Number(number) - 1] || null;
}

export function expectedCmosOutputs(level, values) {
    const [a = 0, b = 0, c = 0, d = 0] = level.inputs.map(name => values[name] ? 1 : 0);
    const truth = {
        A: a, B: b, C: c, D: d, AND2: a & b, OR2: a | b, NOT_A: 1 - a,
        NAND2: 1 - (a & b), NOR2: 1 - (a | b), XOR2: a ^ b, XNOR2: 1 - (a ^ b),
        AND3: a & b & c, OR3: a | b | c, A_AND_B_OR_C: (a & b) | c,
        PARITY3: a ^ b ^ c, PARITY4: a ^ b ^ c ^ d,
        MAJORITY3: Number(a + b + c >= 2), MUX: level.inputs[2] === 'S' && values.S ? b : a,
        A_AND_B_OR_C_XOR_D: (a & b) | (c ^ d)
    };
    return Object.fromEntries(level.outputs.map(output => [output.name, truth[output.function]]));
}

export function truthAssignments(inputNames) {
    const size = 2 ** inputNames.length;
    return Array.from({ length: size }, (_, row) => Object.fromEntries(inputNames.map((name, index) => [name, (row >> (inputNames.length - index - 1)) & 1])));
}
