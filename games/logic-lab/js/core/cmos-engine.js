import { expectedCmosOutputs, truthAssignments } from './cmos-levels.js';

export const CMOS_GATE_TYPES = ['not', 'and', 'or', 'nand', 'nor', 'xor', 'xnor'];
export const CMOS_CARDS = ['switches', 'gates', 'leds'];

export function createCmosWorkspace(level, saved = {}) {
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
    const cards = { switches: true, gates: true, leds: true, ...(saved.cards || {}) };
    const gateTypes = Array.from({ length: 6 }, (_, index) => CMOS_GATE_TYPES.includes(saved.gateTypes?.[index]) ? saved.gateTypes[index] : 'and');
    const wires = [];
    if (Array.isArray(saved.wires)) saved.wires.slice(0, 180).forEach((wire, index) => {
        if (typeof wire?.from !== 'string' || typeof wire?.to !== 'string') return;
        const normalized = normalizeWire(wire.from, wire.to);
        if (!normalized) return;
        const priorIndex = wires.findIndex(item => item.to === normalized.to);
        if (priorIndex >= 0) wires.splice(priorIndex, 1);
        wires.push({ ...normalized, id: `wire-${index + 1}` });
    });
    const endpointAvailable = endpoint => {
        if (endpoint === 'bench:vcc' || endpoint === 'bench:gnd') return true;
        const input = endpoint.match(/^switch:(\d+):out$/);
        if (input) return cards.switches !== false && Number(input[1]) < 8;
        const led = endpoint.match(/^led:(\d+):in$/);
        if (led) return cards.leds !== false && Number(led[1]) < 8;
        const gate = endpoint.match(/^gate:(\d+):(a|b|y)$/);
        if (gate) return cards.gates !== false && Number(gate[1]) < 6 && !(gate[2] === 'b' && gateTypes[Number(gate[1])] === 'not');
        const supply = endpoint.match(/^card:(switches|gates|leds):(vcc|gnd)$/);
        return Boolean(supply && cards[supply[1]] !== false);
    };
    const safeWires = wires.filter(wire => endpointAvailable(wire.from) && endpointAvailable(wire.to));
    return {
        version: 2,
        cards,
        switchValues: Array.from({ length: 8 }, (_, index) => Number(saved.switchValues?.[index]) === 1 ? 1 : 0),
        gateTypes,
        wires: safeWires,
        tutorialIndex: Number.isInteger(saved.tutorialIndex) ? saved.tutorialIndex : 0,
        tutorialObserved: { ...(saved.tutorialObserved || {}) },
        camera: saved.version >= 2 && saved.camera && typeof saved.camera === 'object' ? saved.camera : null
    };
}

export function isCardPowered(card, wires, inserted = {}) {
    if (inserted[card] === false) return false;
    return wires.some(wire => wire.from === 'bench:vcc' && wire.to === `card:${card}:vcc`)
        && wires.some(wire => wire.from === 'bench:gnd' && wire.to === `card:${card}:gnd`);
}

export function normalizeWire(first, second) {
    const source = first.endsWith(':out') || first.endsWith(':y') || first === 'bench:vcc' || first === 'bench:gnd' ? first : second;
    const sink = source === first ? second : first;
    if (source === sink) return null;
    if (source === 'bench:vcc' || source === 'bench:gnd') {
        if (!sink.startsWith('card:') || !sink.endsWith(source.slice(6))) return null;
        return { from: source, to: sink, kind: source === 'bench:gnd' ? 'ground' : 'power' };
    }
    const isSignalOutput = source.startsWith('switch:') && source.endsWith(':out') || source.startsWith('gate:') && source.endsWith(':y');
    const isSignalInput = sink.startsWith('gate:') && (sink.endsWith(':a') || sink.endsWith(':b')) || sink.startsWith('led:') && sink.endsWith(':in');
    if (!isSignalOutput || !isSignalInput) return null;
    if (source.startsWith('gate:') && sink.startsWith('gate:') && source.split(':')[1] === sink.split(':')[1]) return null;
    return { from: source, to: sink, kind: 'signal' };
}

function readWireValue(sink, wires, values) {
    const wire = wires.find(item => item.to === sink);
    return wire ? values.get(wire.from) ?? null : null;
}

function gateValue(type, a, b) {
    if (a === null || a === undefined) return null;
    if (type === 'not') return 1 - a;
    if (b === null || b === undefined) return null;
    if (type === 'and') return a & b;
    if (type === 'or') return a | b;
    if (type === 'nand') return 1 - (a & b);
    if (type === 'nor') return 1 - (a | b);
    if (type === 'xor') return a ^ b;
    if (type === 'xnor') return 1 - (a ^ b);
    return null;
}

export function evaluateCmosCircuit(level, workspace, inputValues = workspace.switchValues) {
    const wires = workspace.wires;
    const inserted = workspace.cards;
    const powered = Object.fromEntries(CMOS_CARDS.map(card => [card, isCardPowered(card, wires, inserted)]));
    const values = new Map([['bench:vcc', 1], ['bench:gnd', 0]]);
    if (powered.switches) {
        level.inputs.forEach((name, index) => values.set(`switch:${index}:out`, Number(inputValues[index]) === 1 ? 1 : 0));
        Array.from({ length: 8 - level.inputs.length }, (_, offset) => level.inputs.length + offset).forEach(index => values.set(`switch:${index}:out`, Number(inputValues[index]) === 1 ? 1 : 0));
    }
    if (powered.gates) {
        for (let pass = 0; pass < 7; pass += 1) {
            const nextValues = new Map(values);
            for (let index = 0; index < workspace.gateTypes.length; index += 1) {
                const type = workspace.gateTypes[index];
                const a = readWireValue(`gate:${index}:a`, wires, values);
                const b = readWireValue(`gate:${index}:b`, wires, values);
                const output = gateValue(type, a, b);
                if (output !== null) nextValues.set(`gate:${index}:y`, output);
            }
            const changed = [...nextValues].some(([key, value]) => values.get(key) !== value);
            values.clear(); nextValues.forEach((value, key) => values.set(key, value));
            if (!changed) break;
        }
    }
    const leds = Array.from({ length: 8 }, (_, index) => powered.leds ? readWireValue(`led:${index}:in`, wires, values) : null);
    return { values, leds, powered };
}

export function simulateCmosLevel(level, workspace) {
    const assignments = truthAssignments(level.inputs);
    const rows = assignments.map(assignment => {
        const inputValues = Array.from({ length: 8 }, (_, index) => Number(workspace.switchValues[index]) === 1 ? 1 : 0);
        level.inputs.forEach((name, index) => { inputValues[index] = assignment[name]; });
        const result = evaluateCmosCircuit(level, workspace, inputValues);
        const expected = expectedCmosOutputs(level, assignment);
        const outputs = Object.fromEntries(level.outputs.map((output, index) => [output.name, result.leds[index]]));
        const correct = level.outputs.every(output => outputs[output.name] === expected[output.name]);
        return { assignment, expected, outputs, powered: result.powered, correct };
    });
    const usedGates = gatesAffectingOutputs(level, workspace);
    const gateCounts = Object.fromEntries(CMOS_GATE_TYPES.map(type => [type, workspace.cards.gates
        ? workspace.gateTypes.filter((gate, index) => gate === type && usedGates.has(index)).length
        : 0]));
    const constraintsMet = Object.entries(level.gateMinimums).every(([type, count]) => gateCounts[type] >= count);
    const resultsCorrect = rows.every(row => level.outputs.every(output => row.outputs[output.name] === row.expected[output.name]));
    const cycleDetected = hasGateCycle(workspace);
    const gateCardRequired = Object.keys(level.gateMinimums).length > 0
        || workspace.wires.some(wire => wire.from.startsWith('gate:') || wire.to.startsWith('gate:'));
    const requiredCards = gateCardRequired ? ['switches', 'gates', 'leds'] : ['switches', 'leds'];
    const requiredCardsPowered = requiredCards.every(card => workspace.cards[card] && rows[0]?.powered[card]);
    const feedback = [];
    if (!requiredCardsPowered) feedback.push('Alimente chaque carte utilisée avec +5 V et GND.');
    if (!constraintsMet) feedback.push('La contrainte de porte indiquée n’est pas respectée.');
    if (cycleDetected) feedback.push('Une boucle entre portes empêche de déterminer ce signal.');
    if (rows.some(row => level.outputs.some(output => row.outputs[output.name] === null))) feedback.push('Une entrée est ouverte, une carte manque, ou le signal n’atteint pas toutes les LED attendues.');
    if (resultsCorrect && constraintsMet && requiredCardsPowered) feedback.push('Toutes les combinaisons correspondent à l’objectif.');
    else if (requiredCardsPowered && constraintsMet && rows.every(row => level.outputs.every(output => row.outputs[output.name] !== null))) feedback.push('Le circuit est complet, mais au moins un résultat ne correspond pas à l’objectif.');
    return { rows, correct: resultsCorrect && constraintsMet && requiredCardsPowered && !cycleDetected, constraintsMet, requiredCardsPowered, gateCounts, cycleDetected, feedback };
}

function gatesAffectingOutputs(level, workspace) {
    const used = new Set();
    const visited = new Set();
    const follow = source => {
        const match = source?.match(/^gate:(\d+):y$/);
        if (!match) return;
        const index = Number(match[1]);
        if (index >= workspace.gateTypes.length || visited.has(index)) return;
        visited.add(index);
        used.add(index);
        const ports = workspace.gateTypes[index] === 'not' ? ['a'] : ['a', 'b'];
        for (const port of ports) {
            const input = workspace.wires.find(wire => wire.to === `gate:${index}:${port}`);
            if (input) follow(input.from);
        }
    };
    level.outputs.forEach((_, outputIndex) => {
        const output = workspace.wires.find(wire => wire.to === `led:${outputIndex}:in`);
        if (output) follow(output.from);
    });
    return used;
}

function hasGateCycle(workspace) {
    const graph = new Map(Array.from({ length: 6 }, (_, index) => [String(index), new Set()]));
    workspace.wires.forEach(wire => {
        const source = wire.from.match(/^gate:(\d+):y$/);
        const sink = wire.to.match(/^gate:(\d+):[ab]$/);
        if (source && sink && graph.has(source[1]) && graph.has(sink[1])) graph.get(source[1]).add(sink[1]);
    });
    const active = new Set();
    const visited = new Set();
    const visit = node => {
        if (active.has(node)) return true;
        if (visited.has(node)) return false;
        visited.add(node); active.add(node);
        for (const next of graph.get(node) || []) if (visit(next)) return true;
        active.delete(node);
        return false;
    };
    return [...graph.keys()].some(visit);
}

export function currentCmosReadout(level, workspace) {
    const result = evaluateCmosCircuit(level, workspace);
    return {
        inputNames: [...level.inputs],
        leds: result.leds,
        powered: result.powered,
        values: result.values,
        gates: Array.from({ length: 6 }, (_, index) => result.values.get(`gate:${index}:y`) ?? null)
    };
}

export function sameWire(wire, first, second) {
    return wire.from === first && wire.to === second || wire.from === second && wire.to === first;
}
