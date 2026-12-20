import { gateInputPorts, OUTPUT_TYPES } from './logic-engine.js';
import { createTruthRows, GATE_TYPES } from './logic-levels.js';

function isRecord(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function nextId(items, prefix) {
    return items.reduce((maximum, item) => {
        const match = new RegExp(`^${prefix}-(\\d+)$`).exec(item.id || '');
        return match ? Math.max(maximum, Number(match[1])) : maximum;
    }, 0) + 1;
}

function restoreComponents(saved, outputSpecs) {
    if (!Array.isArray(saved)) return [];
    const expectedOutputs = new Map(outputSpecs.map(output => [output.name, output.type || 'led']));
    const ids = new Set();
    const outputNames = new Set();
    const restored = [];
    for (const item of saved) {
        if (!isRecord(item) || (!GATE_TYPES.includes(item.type) && !OUTPUT_TYPES.includes(item.type))) continue;
        if (typeof item.id !== 'string' || !new RegExp(`^${item.type}-\\d+$`).test(item.id) || ids.has(item.id)) continue;
        if (!Number.isFinite(item.x) || !Number.isFinite(item.y)) continue;
        if (OUTPUT_TYPES.includes(item.type)) {
            if (!expectedOutputs.has(item.name) || expectedOutputs.get(item.name) !== item.type || outputNames.has(item.name)) continue;
            outputNames.add(item.name);
        }
        ids.add(item.id);
        restored.push({
            id: item.id,
            type: item.type,
            x: Math.max(70, Math.min(930, item.x)),
            y: Math.max(55, Math.min(565, item.y)),
            ...(OUTPUT_TYPES.includes(item.type) ? { name: item.name } : {})
        });
        if (restored.length >= 18) break;
    }
    return restored;
}

function restoreConnections(saved, inputNodes, components) {
    if (!Array.isArray(saved)) return [];
    const byId = new Map([...inputNodes, ...components].map(component => [component.id, component]));
    const ids = new Set();
    const destinations = new Set();
    const restored = [];
    for (const item of saved) {
        if (!isRecord(item) || typeof item.id !== 'string' || !/^wire-\d+$/.test(item.id) || ids.has(item.id)) continue;
        const source = byId.get(item.fromNode);
        const target = byId.get(item.toNode);
        if (!source || !target || item.fromPort !== 'out' || !(source.type === 'input' || GATE_TYPES.includes(source.type))) continue;
        const validTarget = GATE_TYPES.includes(target.type)
            ? gateInputPorts(target.type).includes(item.toPort)
            : OUTPUT_TYPES.includes(target.type) && item.toPort === 'in';
        if (!validTarget) continue;
        const destination = `${item.toNode}:${item.toPort}`;
        if (destinations.has(destination)) continue;
        ids.add(item.id);
        destinations.add(destination);
        restored.push({ id: item.id, fromNode: item.fromNode, fromPort: 'out', toNode: item.toNode, toPort: item.toPort });
        if (restored.length >= 128) break;
    }
    return restored;
}

function restoreTutorialState(saved, tutorialSteps, components, inputNames) {
    if (!isRecord(saved) || !tutorialSteps.length) return null;
    const componentIds = Object.create(null);
    const componentTypes = Object.create(null);
    const componentIdSet = new Set(components.map(component => component.id));
    if (isRecord(saved.componentIds)) {
        Object.entries(saved.componentIds).forEach(([role, id]) => {
            if (/^[a-z0-9_-]{1,40}$/i.test(role) && !['__proto__', 'constructor', 'prototype'].includes(role) && componentIdSet.has(id)) componentIds[role] = id;
        });
    }
    if (isRecord(saved.componentTypes)) {
        Object.entries(saved.componentTypes).forEach(([role, type]) => {
            if (Object.hasOwn(componentIds, role) && (GATE_TYPES.includes(type) || OUTPUT_TYPES.includes(type))) componentTypes[role] = type;
        });
    }
    const validKeys = new Set(createTruthRows(inputNames).map(row => row.key));
    const safeGateList = value => Array.isArray(value) ? [...new Set(value.filter(type => GATE_TYPES.includes(type)))] : [];
    return {
        index: Number.isInteger(saved.index) && saved.index >= 0 ? Math.min(tutorialSteps.length - 1, saved.index) : 0,
        substep: Number.isInteger(saved.substep) && saved.substep >= 0 ? saved.substep : 0,
        componentIds,
        componentTypes,
        gateId: componentIdSet.has(saved.gateId) ? saved.gateId : null,
        ledId: componentIdSet.has(saved.ledId) ? saved.ledId : null,
        demoGateType: GATE_TYPES.includes(saved.demoGateType) ? saved.demoGateType : 'and',
        demoGateChosen: saved.demoGateChosen === true,
        touchedInputs: Array.isArray(saved.touchedInputs) ? [...new Set(saved.touchedInputs.filter(name => inputNames.includes(name)))] : [],
        observed: Array.isArray(saved.observed) ? [...new Set(saved.observed.filter(key => validKeys.has(key)))] : [],
        completedGates: safeGateList(saved.completedGates),
        comparedGates: safeGateList(saved.comparedGates)
    };
}

export function restoreLogicWorkspace(snapshot, inputNodes, level, tutorialSteps = []) {
    const saved = isRecord(snapshot) ? snapshot : {};
    const components = restoreComponents(saved.components, level.outputs || []);
    const connections = restoreConnections(saved.connections, inputNodes, components);
    const inputValues = Object.fromEntries((level.inputNames || []).map(name => [name, saved.inputValues?.[name] === 1 ? 1 : 0]));
    const componentCounter = Math.max(0, ...components.map(component => nextId([component], component.type) - 1)) + 1;
    return {
        components,
        connections,
        inputValues,
        nextComponentId: componentCounter,
        nextWireId: nextId(connections, 'wire'),
        lastSimulationPassed: saved.lastSimulationPassed === true,
        tutorial: restoreTutorialState(saved.tutorial, tutorialSteps, components, level.inputNames || [])
    };
}
