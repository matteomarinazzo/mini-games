import { createTruthRows, GATE_TYPES } from './logic-levels.js';

export const OUTPUT_TYPES = ['led', 'output'];

export function gateInputPorts(type) {
    return type === 'not' ? ['in1'] : GATE_TYPES.includes(type) ? ['in1', 'in2'] : [];
}

export function evaluateGate(type, inputs) {
    const [first = null, second = null] = inputs;
    if (first === null || (type !== 'not' && second === null)) return null;
    switch (type) {
        case 'and': return Number(first === 1 && second === 1);
        case 'or': return Number(first === 1 || second === 1);
        case 'not': return Number(first === 0);
        case 'nand': return Number(!(first === 1 && second === 1));
        case 'nor': return Number(!(first === 1 || second === 1));
        case 'xor': return Number(first !== second);
        case 'xnor': return Number(first === second);
        default: return null;
    }
}

function sourceFor(connections, nodeId, port) {
    return connections.find(connection => connection.toNode === nodeId && connection.toPort === port) || null;
}

export function outputComponents(components) {
    return components.filter(component => OUTPUT_TYPES.includes(component.type));
}

export function evaluateCircuit(components, connections, inputValues) {
    const byId = new Map(components.map(component => [component.id, component]));
    const evaluating = new Set();
    const cache = new Map();
    const evaluationOrder = [];
    let cycleDetected = false;

    function outputOf(nodeId) {
        if (cache.has(nodeId)) return cache.get(nodeId);
        const component = byId.get(nodeId);
        if (!component) return null;
        if (component.type === 'input') {
            const value = inputValues[component.name] ?? 0;
            cache.set(nodeId, value);
            return value;
        }
        if (evaluating.has(nodeId)) {
            cycleDetected = true;
            return null;
        }

        evaluating.add(nodeId);
        let value = null;
        if (OUTPUT_TYPES.includes(component.type)) {
            const source = sourceFor(connections, nodeId, 'in');
            value = source ? outputOf(source.fromNode) : null;
        } else if (GATE_TYPES.includes(component.type)) {
            const values = gateInputPorts(component.type).map(port => {
                const source = sourceFor(connections, nodeId, port);
                return source ? outputOf(source.fromNode) : null;
            });
            value = evaluateGate(component.type, values);
            evaluationOrder.push(nodeId);
        }
        evaluating.delete(nodeId);
        cache.set(nodeId, value);
        return value;
    }

    const outputs = outputComponents(components);
    const outputValues = Object.fromEntries(outputs.map(output => [output.name || 'Y', outputOf(output.id)]));
    const nodeValues = Object.fromEntries([...byId.keys()].map(nodeId => [nodeId, outputOf(nodeId)]));
    return {
        outputValues,
        ledValues: outputs.map(output => outputOf(output.id)),
        nodeValues,
        evaluationOrder: [...new Set(evaluationOrder)],
        cycleDetected
    };
}

function outputSpecs(level) {
    if (Array.isArray(level.outputs)) return level.outputs;
    return [{ name: 'Y', type: 'led', expected: level.expected || [] }];
}

export function checkCircuitReadiness(components, connections, level) {
    const inputNames = level.inputNames || [];
    const inputs = components.filter(component => component.type === 'input');
    const circuitInputNames = [...new Set(inputs.map(component => component.name))];
    if (circuitInputNames.length !== inputs.length || inputNames.length !== circuitInputNames.length || inputNames.some(name => !circuitInputNames.includes(name))) {
        return { ok: false, message: 'Les entrées du niveau ne sont pas toutes présentes dans le circuit.' };
    }

    const specs = outputSpecs(level);
    const outputs = outputComponents(components);
    if (!specs.length || outputs.length !== specs.length) {
        return { ok: false, message: `Place les ${specs.length} sortie(s) demandée(s) dans la zone de sortie.` };
    }
    for (const spec of specs) {
        const matching = outputs.filter(component => (component.name || 'Y') === spec.name);
        if (matching.length !== 1 || (spec.type && matching[0].type !== spec.type)) {
            return { ok: false, message: `Place la sortie ${spec.name} avec le composant indiqué.` };
        }
    }

    const componentById = new Map(components.map(component => [component.id, component]));
    if (componentById.size !== components.length) return { ok: false, message: 'Chaque composant doit avoir un identifiant unique.' };
    const destinations = new Set();
    for (const connection of connections) {
        const key = `${connection.toNode}:${connection.toPort}`;
        if (destinations.has(key)) return { ok: false, message: 'Une entrée possède plusieurs fils. Retire le fil en trop.' };
        destinations.add(key);
        const source = componentById.get(connection.fromNode);
        if (connection.fromPort !== 'out' || !source || !(source.type === 'input' || GATE_TYPES.includes(source.type))) {
            return { ok: false, message: 'Une connexion ne part pas d’une sortie valide.' };
        }
        const target = componentById.get(connection.toNode);
        if (!target || !(gateInputPorts(target.type).includes(connection.toPort) || (OUTPUT_TYPES.includes(target.type) && connection.toPort === 'in'))) {
            return { ok: false, message: 'Une connexion ne rejoint pas une entrée valide.' };
        }
    }
    if (outputs.some(output => !sourceFor(connections, output.id, 'in'))) {
        return { ok: false, message: 'Relie chaque porte de sortie au circuit.' };
    }

    const usedGates = new Set();
    const visited = new Set();
    function traceBack(nodeId) {
        if (visited.has(nodeId)) return;
        visited.add(nodeId);
        const component = componentById.get(nodeId);
        if (!component) return;
        if (component.type === 'input') return;
        if (!GATE_TYPES.includes(component.type)) return;
        usedGates.add(nodeId);
        gateInputPorts(component.type).forEach(port => {
            const connection = sourceFor(connections, nodeId, port);
            if (connection) traceBack(connection.fromNode);
        });
    }
    outputs.forEach(output => {
        const wire = sourceFor(connections, output.id, 'in');
        if (wire) traceBack(wire.fromNode);
    });

    const rows = createTruthRows(inputNames);
    if (!rows.length || specs.some(spec => !Array.isArray(spec.expected) || spec.expected.length !== rows.length)) {
        return { ok: false, message: 'Les tables attendues ne correspondent pas au nombre d’entrées.' };
    }
    for (const row of rows) {
        const evaluation = evaluateCircuit(components, connections, row);
        if (specs.some(spec => evaluation.outputValues[spec.name] === null || evaluation.outputValues[spec.name] === undefined)) {
            return { ok: false, message: 'Un signal ne rejoint pas toutes les sorties. Vérifie aussi les boucles dans le chemin du circuit.' };
        }
    }
    return { ok: true, message: '', usedGateIds: [...usedGates] };
}

export function validateCircuit(components, connections, level) {
    const ready = checkCircuitReadiness(components, connections, level);
    if (!ready.ok) return ready;
    const gates = components.filter(component => GATE_TYPES.includes(component.type));
    const usedGateIds = new Set(ready.usedGateIds);
    for (const constraint of level.constraints || []) {
        if (constraint.type !== 'gate' || !GATE_TYPES.includes(constraint.gate)) {
            return { ok: false, message: 'Une contrainte pédagogique de ce niveau est invalide.' };
        }
        const minimum = Math.max(0, Math.floor(Number(constraint.minimum) || 0));
        const actual = gates.filter(gate => gate.type === constraint.gate && usedGateIds.has(gate.id)).length;
        if (actual < minimum) {
            return { ok: false, message: constraint.label || `Ajoute au moins ${minimum} porte ${constraint.gate.toUpperCase()} au chemin des sorties.` };
        }
    }

    const rows = createTruthRows(level.inputNames);
    const specs = outputSpecs(level);
    for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        const evaluation = evaluateCircuit(components, connections, row);
        for (const spec of specs) {
            const actual = evaluation.outputValues[spec.name];
            if (actual !== spec.expected[index]) {
                const inputs = level.inputNames.map(name => `${name}=${row[name]}`).join(' et ');
                return { ok: false, message: `Pour ${inputs}, la sortie ${spec.name} vaut ${actual} au lieu de ${spec.expected[index]}.` };
            }
        }
    }
    return { ok: true, message: `Toutes les sorties correspondent pour les ${rows.length} combinaisons.` };
}

export function truthRowKey(a, b) {
    if (Array.isArray(a)) return a.join('');
    if (a && typeof a === 'object') return Object.keys(a).sort().map(key => a[key]).join('');
    return `${a}${b}`;
}
