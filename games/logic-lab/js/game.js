import { evaluateCircuit, gateInputPorts, OUTPUT_TYPES, truthRowKey, validateCircuit } from './core/logic-engine.js';
import { getLevel, GATE_TYPES, LEVELS, createTruthRows } from './core/logic-levels.js';
import { completeLevel, loadGameState, loadLevelWorkspace, saveLevelWorkspace, setCurrentLevel, startCountPlayedTime } from './core/storage.js';
import { simulateTruthTable } from './core/logic-simulation.js';
import { createTutorialFlow, TUTORIALS } from './core/logic-tutorials.js';
import { createCircuitEditor } from './core/logic-editor.js';
import { restoreLogicWorkspace } from './core/logic-workspace.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const requestedTrack = ['vhdl', 'cmos'].includes(params.get('track')) ? params.get('track') : 'logic';
const requestedLevel = Number(params.get('niveau')) || 1;
const level = getLevel(requestedLevel);
const savedState = loadGameState();

if (requestedTrack === 'vhdl') {
    import('./core/vhdl-game.js').then(({ startVhdlGame }) => startVhdlGame());
} else if (requestedTrack === 'cmos') {
    import('./core/cmos-game.js').then(({ startCmosGame }) => startCmosGame());
} else if (!level || requestedLevel > savedState.logicProgress.unlockedLevel) {
    location.replace('index.html');
} else {
    startCountPlayedTime();
    startLevel(level);
}

function startLevel(currentLevel) {
    document.body.classList.add('logic-game-active');
    const TRUTH_ROWS = createTruthRows(currentLevel.inputNames);
    const inputNodes = currentLevel.inputNames.map((name, index) => ({
        id: `input-${name}`, type: 'input', name, x: 135,
        y: currentLevel.inputNames.length === 1 ? 310
            : currentLevel.inputNames.length === 2 ? 190 + 240 * index
                : 80 + (460 / (currentLevel.inputNames.length - 1)) * index,
        fixed: true
    }));
    const savedWorkspace = loadLevelWorkspace('logic', currentLevel.number);
    const restoredWorkspace = restoreLogicWorkspace(savedWorkspace, inputNodes, currentLevel, currentLevel.tutorial ? TUTORIALS[currentLevel.tutorial] || [] : []);
    let components = restoredWorkspace.components;
    let connections = restoredWorkspace.connections;
    let inputValues = restoredWorkspace.inputValues;
    let selectedTool = null;
    let selectedNodeId = null;
    let connectionStart = null;
    let nextComponentId = restoredWorkspace.nextComponentId;
    let wireId = restoredWorkspace.nextWireId;
    const tutorialSteps = currentLevel.tutorial ? TUTORIALS[currentLevel.tutorial] || [] : [];
    const tutorialFlow = createTutorialFlow(tutorialSteps);
    const tutorComponentIds = {};
    const tutorComponentTypes = {};
    let tutorGateId = null;
    let tutorLedId = null;
    let demoGateType = 'and';
    let demoGateChosen = false;
    let lastSimulation = null;
    let lastSimulationRevision = -1;
    let verifiedCircuitRevision = -1;
    let circuitRevision = 0;
    let simulationNodeValues = null;
    let isSimulating = false;
    let simulationRunId = 0;
    let simulationInitialInputs = null;
    const simulationTimers = new Map();
    const touchedInputs = new Set();
    const tutorialObserved = new Set();
    const testResults = new Map();
    const tutorialActive = Boolean(currentLevel.tutorial);
    const savedTutorial = restoredWorkspace.tutorial;
    if (tutorialActive && savedTutorial) {
        tutorialFlow.index = savedTutorial.index;
        tutorialFlow.substep = savedTutorial.substep;
        Object.entries(savedTutorial.componentIds || {}).forEach(([role, id]) => {
            if (components.some(component => component.id === id)) tutorComponentIds[role] = id;
        });
        Object.entries(savedTutorial.componentTypes || {}).forEach(([role, type]) => {
            if (GATE_TYPES.includes(type) || OUTPUT_TYPES.includes(type)) tutorComponentTypes[role] = type;
        });
        tutorGateId = components.some(component => component.id === savedTutorial.gateId) ? savedTutorial.gateId : null;
        tutorLedId = components.some(component => component.id === savedTutorial.ledId) ? savedTutorial.ledId : null;
        demoGateType = GATE_TYPES.includes(savedTutorial.demoGateType) ? savedTutorial.demoGateType : 'and';
        demoGateChosen = savedTutorial.demoGateChosen === true;
        savedTutorial.touchedInputs.forEach(name => touchedInputs.add(name));
        savedTutorial.observed.forEach(key => tutorialObserved.add(key));
        savedTutorial.completedGates.forEach(type => tutorialFlow.completedGates.add(type));
        savedTutorial.comparedGates.forEach(type => tutorialFlow.comparedGates.add(type));
    }
    const nodesLayer = $('nodesLayer');
    const board = $('board');
    const wireGroup = $('wireGroup');
    const wirePreview = $('wirePreview');
    const outputZone = $('outputZone');
    const truthHead = $('truthHead');
    const truthRows = $('truthRows');
    $('outputZone').querySelector('small').textContent = currentLevel.outputs.length > 1
        ? 'Place les sorties ici' : 'Place la sortie ici';

    $('levelTitle').textContent = currentLevel.name;
    $('levelGoal').textContent = currentLevel.goal;
    $('levelConstraint').hidden = !currentLevel.constraints?.length;
    $('levelConstraint').textContent = currentLevel.constraints?.length
        ? `Contrainte : ${currentLevel.constraints.map(item => item.label).join(' ')}`
        : '';
    $('scoreLabel').textContent = `LOGIC · CHAPITRE ${currentLevel.chapter}`;
    $('levelState').textContent = `Niveau ${currentLevel.number} / ${LEVELS.length}`;
    $('scoreValue').textContent = `${currentLevel.number} / ${LEVELS.length}`;
    document.body.classList.toggle('tutorial-active', tutorialActive);
    if (!setCurrentLevel(currentLevel.number)) setEditorFeedback('La progression ne peut pas être enregistrée dans le stockage local.');
    updatePaletteAvailability();

    const editor = createCircuitEditor({
        board, nodesLayer, wireGroup, wirePreview, outputZone,
        getAllComponents: allComponents,
        getComponents: () => components,
        getConnections: () => connections,
        getInputValues: () => inputValues,
        getSimulationNodeValues: () => simulationNodeValues,
        getRequiredOutputCount: () => currentLevel.outputs.length,
        getInteractionLocked: () => isSimulating,
        getSelectedNodeId: () => selectedNodeId,
        getSelectedTool: () => selectedTool,
        getConnectionStart: () => connectionStart,
        onSelectNode: selectNode,
        onToggleInput: toggleInput,
        onPortClick: handlePortClick,
        onMoved: updateLiveSignals,
        onMoveEnd: saveWorkspace,
        onToolState: updateToolState
    });

    renderTruthTable();
    renderBoard();
    updateTruthTable();
    refreshCircuit();
    if (restoredWorkspace.lastSimulationPassed) {
        const restoredSimulation = simulateTruthTable(allComponents(), connections, currentLevel);
        if (restoredSimulation.ok) {
            lastSimulation = restoredSimulation;
            lastSimulationRevision = circuitRevision;
            restoredSimulation.rows.forEach(row => testResults.set(row.key, { ok: row.ok, outputs: row.outputs }));
        }
    }
    updateValidationButton();
    if (tutorialActive) showTutorialStep();

    document.querySelectorAll('.palette-item').forEach(button => {
        button.addEventListener('click', () => chooseComponent(button.dataset.component));
    });
    $('deleteSelected').addEventListener('click', deleteSelected);
    $('cancelWire').addEventListener('click', cancelWire);
    $('resetCircuit').addEventListener('click', resetCircuit);
    $('validateButton').addEventListener('click', verifyCurrentCircuit);
    $('coachNext').addEventListener('click', advanceTutorial);
    $('rulesButton').addEventListener('click', () => $('bookOverlay').classList.add('open'));
    $('bookClose').addEventListener('click', closeBook);
    $('bookOverlay').addEventListener('click', event => { if (event.target === $('bookOverlay')) closeBook(); });
    $('bookTabs').addEventListener('click', event => {
        const button = event.target.closest('.book-tab');
        if (!button) return;
        document.querySelectorAll('.book-tab').forEach(tab => {
            tab.classList.toggle('on', tab === button);
            tab.setAttribute('aria-selected', String(tab === button));
        });
        document.querySelectorAll('.book-panel').forEach(panel => panel.classList.toggle('on', panel.id === `book-${button.dataset.tab}`));
    });
    $('completionModal').addEventListener('click', event => { if (event.target === $('completionModal')) $('completionModal').hidden = true; });
    $('nextLevelButton').addEventListener('click', () => {
        if (currentLevel.number < LEVELS.length) location.href = `game.html?niveau=${currentLevel.number + 1}`;
    });
    window.addEventListener('pagehide', () => {
        cancelActiveSimulation();
        saveWorkspace();
    }, { once: true });
    $('wireGroup').addEventListener('click', event => {
        if (isSimulating) return;
        const hit = event.target.closest('.wire-hit');
        if (!hit) return;
        connections = connections.filter(connection => connection.id !== hit.dataset.connection);
        connectionStart = null;
        setEditorFeedback('Connexion supprimée. Tu peux la recréer depuis une broche de sortie.');
        circuitChanged();
    });
    board.addEventListener('click', event => {
        if (isSimulating) return;
        if (event.target.closest('.circuit-node, .port, .wire-hit')) return;
        if (selectedTool) placeComponent(event);
        else if (connectionStart) cancelWire();
        else selectNode(null);
    });
    window.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            if ($('bookOverlay').classList.contains('open')) closeBook();
            else if (connectionStart) cancelWire();
        } else if ((event.key === 'Delete' || event.key === 'Backspace') && !isTextEntry(event.target)) {
            event.preventDefault();
            deleteSelected();
        }
    });

    function allComponents() {
        return [...inputNodes, ...components];
    }

    function captureWorkspace() {
        return {
            version: 1,
            components: components.map(({ id, type, x, y, name }) => ({ id, type, x, y, ...(name ? { name } : {}) })),
            connections: connections.map(({ id, fromNode, fromPort, toNode, toPort }) => ({ id, fromNode, fromPort, toNode, toPort })),
            inputValues: { ...inputValues },
            lastSimulationPassed: Boolean(lastSimulation?.ok && lastSimulationRevision === circuitRevision),
            tutorial: tutorialActive ? {
                index: tutorialFlow.index,
                substep: tutorialFlow.substep,
                componentIds: { ...tutorComponentIds },
                componentTypes: { ...tutorComponentTypes },
                gateId: tutorGateId,
                ledId: tutorLedId,
                demoGateType,
                demoGateChosen,
                touchedInputs: [...touchedInputs],
                observed: [...tutorialObserved],
                completedGates: [...tutorialFlow.completedGates],
                comparedGates: [...tutorialFlow.comparedGates]
            } : null
        };
    }

    function saveWorkspace() {
        if (isSimulating) return false;
        const saved = saveLevelWorkspace('logic', currentLevel.number, captureWorkspace());
        if (!saved) setEditorFeedback('La sauvegarde locale a échoué. Le montage reste ouvert dans cette session.');
        return saved;
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function evaluateGatePreview(type, values) {
        const previewGate = { id: 'preview-gate', type };
        const previewLed = { id: 'preview-led', name: 'Y', type: 'led' };
        const previewWires = gateInputPorts(type).map((port, index) => ({
            fromNode: `input-${currentLevel.inputNames[index]}`,
            fromPort: 'out', toNode: previewGate.id, toPort: port
        }));
        previewWires.push({ fromNode: previewGate.id, fromPort: 'out', toNode: previewLed.id, toPort: 'in' });
        return evaluateCircuit([...inputNodes, previewGate, previewLed], previewWires, values).outputValues.Y;
    }

    function nextTutorialGate(step = tutorialSteps[tutorialFlow.index]) {
        return step?.gates?.find(gate => !tutorComponentIds[gate.role]) || null;
    }

    function nextTutorialOutput(step = tutorialSteps[tutorialFlow.index]) {
        return step?.outputs?.find(output => !tutorComponentIds[output.role]) || null;
    }

    function nextLevelOutput(type = null) {
        return currentLevel.outputs.find(output => (!type || output.type === type)
            && !components.some(component => OUTPUT_TYPES.includes(component.type) && component.name === output.name)) || null;
    }

    function updatePaletteAvailability() {
        const step = tutorialActive ? tutorialSteps[tutorialFlow.index] : null;
        document.querySelectorAll('.palette-item').forEach(button => {
            const type = button.dataset.component;
            let enabled = GATE_TYPES.includes(type);
            if (OUTPUT_TYPES.includes(type)) {
                enabled = Boolean(nextLevelOutput(type));
                if (tutorialActive) {
                    const outputStep = ['place-outputs', 'wire-output'].includes(step?.action);
                    const expectedOutput = step?.action === 'place-outputs' ? nextTutorialOutput(step) : nextLevelOutput(type);
                    enabled = enabled && outputStep && expectedOutput?.type === type;
                }
            }
            button.disabled = isSimulating || !enabled;
        });
    }

    function setDemoGate(type) {
        demoGateType = type;
        demoGateChosen = true;
        tutorialObserved.clear();
        testResults.clear();
        const currentKey = truthRowKey(currentLevel.inputNames.map(name => inputValues[name]));
        tutorialObserved.add(currentKey);
        if (tutorialSteps[tutorialFlow.index]?.action === 'compare-gates') tutorialFlow.markGateCompared(type);
        TRUTH_ROWS.forEach(row => {
            const output = evaluateGatePreview(type, row);
            testResults.set(row.key, { ok: true, actual: output });
        });
        $('truthHint').textContent = tutorialSteps[tutorialFlow.index]?.action === 'compare-gates'
            ? `Compare ${type.toUpperCase()}`
            : `Aperçu ${type.toUpperCase()} · ${tutorialObserved.size} / ${TRUTH_ROWS.length}`;
        $('readoutLabel').textContent = `APERÇU ${type.toUpperCase()}`;
        document.querySelectorAll('.palette-item').forEach(button => button.classList.toggle('selected', button.dataset.component === type));
        updateTruthTable();
        updateLiveSignals();
        const message = tutorialSteps[tutorialFlow.index]?.action === 'compare-gates'
            ? `Aperçu ${type.toUpperCase()} actif. Choisis l’autre porte pour comparer sa table.`
            : `Porte ${type.toUpperCase()} sélectionnée. Teste maintenant chaque combinaison en basculant A et B.`;
        setCoachFeedback(message, false);
        saveWorkspace();
    }

    function isTextEntry(element) {
        return element instanceof HTMLElement && (element.isContentEditable || ['INPUT', 'TEXTAREA'].includes(element.tagName));
    }

    function renderTruthTable() {
        truthHead.replaceChildren();
        truthRows.replaceChildren();
        const heading = document.createElement('tr');
        currentLevel.inputNames.forEach(name => {
            const th = document.createElement('th');
            th.textContent = name;
            heading.appendChild(th);
        });
        currentLevel.outputs.forEach(output => {
            const expected = document.createElement('th');
            expected.textContent = `${output.name} attendu`;
            const result = document.createElement('th');
            result.textContent = `${output.name} obtenu`;
            heading.append(expected, result);
        });
        truthHead.appendChild(heading);
        TRUTH_ROWS.forEach((row, index) => {
            const key = row.key;
            const tr = document.createElement('tr');
            tr.className = 'truth-row';
            tr.dataset.key = key;
            for (const name of currentLevel.inputNames) {
                const td = document.createElement('td');
                td.textContent = String(row[name]);
                tr.appendChild(td);
            }
            currentLevel.outputs.forEach(output => {
                const expectedCell = document.createElement('td');
                expectedCell.className = 'expected-value';
                expectedCell.dataset.outputName = output.name;
                expectedCell.textContent = String(output.expected[index]);
                tr.appendChild(expectedCell);
                const resultCell = document.createElement('td');
                const result = document.createElement('span');
                result.className = 'test-result';
                result.dataset.testResult = key;
                result.dataset.outputName = output.name;
                result.textContent = '—';
                resultCell.appendChild(result);
                tr.appendChild(resultCell);
            });
            truthRows.appendChild(tr);
        });
    }

    function updateTruthTable() {
        const currentKey = truthRowKey(currentLevel.inputNames.map(name => inputValues[name]));
        truthRows.querySelectorAll('.truth-row').forEach(row => {
            row.classList.toggle('current', row.dataset.key === currentKey);
            const status = testResults.get(row.dataset.key);
            const tutorialAction = tutorialSteps[tutorialFlow.index]?.action;
            const demoMode = tutorialActive && ['demo-gate', 'compare-gates'].includes(tutorialAction);
            let allOutputsCorrect = true;
            row.querySelectorAll('.test-result').forEach(result => {
                const outputName = result.dataset.outputName;
                const expectedCell = row.querySelector(`.expected-value[data-output-name="${outputName}"]`);
                const output = currentLevel.outputs.find(item => item.name === outputName);
                const outputResult = status?.outputs?.find(item => item.name === outputName);
                if (demoMode && outputName === currentLevel.outputs[0].name) {
                    const truthRow = TRUTH_ROWS.find(item => item.key === row.dataset.key);
                    const values = Object.fromEntries(currentLevel.inputNames.map(name => [name, truthRow[name]]));
                    const previewValue = evaluateGatePreview(demoGateType, values);
                    expectedCell.textContent = String(previewValue);
                    result.textContent = `✓ ${previewValue}`;
                    result.setAttribute('aria-label', `Aperçu ${demoGateType.toUpperCase()} : ${previewValue}`);
                } else {
                    expectedCell.textContent = String(output.expected[TRUTH_ROWS.findIndex(item => item.key === row.dataset.key)]);
                    result.textContent = outputResult ? `${outputResult.ok ? '✓' : '×'} ${outputResult.actual}` : '—';
                    result.setAttribute('aria-label', outputResult ? `${outputResult.ok ? 'Correct' : 'Incorrect'} : ${outputResult.actual}` : 'Non simulé');
                    allOutputsCorrect = allOutputsCorrect && (!status || Boolean(outputResult?.ok));
                }
            });
            row.classList.toggle('test-ok', demoMode || Boolean(status?.ok && allOutputsCorrect));
            row.classList.toggle('test-bad', Boolean(status && !status.ok));
        });
    }

    function renderBoard() {
        editor.render();
        updateLiveSignals();
    }

    function chooseComponent(type) {
        if (isSimulating) return;
        const step = tutorialActive ? tutorialSteps[tutorialFlow.index] : null;
        if (step?.action === 'compare-gates' && ['and', 'or'].includes(type)) {
            setDemoGate(type);
            return;
        }
        if (step?.action === 'demo-gate' && type === step.gate) {
            setDemoGate(type);
            return;
        }
        if (!GATE_TYPES.includes(type) && !OUTPUT_TYPES.includes(type)) return;
        if (OUTPUT_TYPES.includes(type) && !nextLevelOutput(type)) {
            setEditorFeedback('Toutes les sorties de ce type sont déjà placées.');
            return;
        }
        if (OUTPUT_TYPES.includes(type) && tutorialActive) {
            const outputStep = tutorialSteps[tutorialFlow.index];
            const expectedOutput = outputStep?.action === 'place-outputs' ? nextTutorialOutput(outputStep) : nextLevelOutput(type);
            if (!['place-outputs', 'wire-output'].includes(outputStep?.action) || expectedOutput?.type !== type) {
                setEditorFeedback('Les sorties seront disponibles à l’étape indiquée du didacticiel.');
                return;
            }
        }
        selectedTool = type;
        selectNode(null);
        document.querySelectorAll('.palette-item').forEach(button => button.classList.toggle('selected', button.dataset.component === type));
        setEditorFeedback(`${type.toUpperCase()} sélectionné · clique dans l’espace de travail pour le placer.`);
        updateToolState();
    }

    function updateToolState() {
        board.classList.toggle('place-mode', !!selectedTool);
        board.classList.toggle('wire-mode', !!connectionStart);
        $('workspaceMode').textContent = connectionStart ? 'CONNECTER' : selectedTool ? `PLACER ${selectedTool.toUpperCase()}` : 'SÉLECTION';
        $('deleteSelected').disabled = isSimulating || !selectedNodeId || !components.some(component => component.id === selectedNodeId);
        $('cancelWire').disabled = isSimulating || !connectionStart;
    }

    function selectNode(nodeId) {
        selectedNodeId = nodeId;
        nodesLayer.querySelectorAll('.circuit-node').forEach(node => node.classList.toggle('selected', node.dataset.nodeId === nodeId));
        updateToolState();
    }

    function placeComponent(event) {
        if (isSimulating) return;
        const type = selectedTool;
        if (!type) return;
        const step = tutorialActive ? tutorialSteps[tutorialFlow.index] : null;
        const gateStep = step?.action === 'place-gates' ? nextTutorialGate(step) : null;
        const outputStep = step?.action === 'place-outputs' ? nextTutorialOutput(step) : null;
        const outputSpec = OUTPUT_TYPES.includes(type)
            ? outputStep || (step?.action === 'wire-output' ? nextLevelOutput(type) : nextLevelOutput(type))
            : null;
        if (tutorialActive && OUTPUT_TYPES.includes(type)
            && (!['wire-output', 'place-outputs'].includes(step?.action) || outputSpec?.type !== type)) {
            setEditorFeedback('Les sorties seront disponibles à l’étape indiquée du didacticiel.');
            return;
        }
        if (OUTPUT_TYPES.includes(type) && !outputSpec) {
            setEditorFeedback('Toutes les sorties demandées sont déjà placées.');
            return;
        }
        if (components.length >= 18) {
            setEditorFeedback('Le montage est limité à 18 composants pour garder la simulation fluide.');
            return;
        }
        const rect = board.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        let x = clamp(Math.round(((event.clientX - rect.left) / rect.width * 1000) / 20) * 20, 70, 930);
        let y = clamp(Math.round(((event.clientY - rect.top) / rect.height * 620) / 20) * 20, 55, 565);
        if (OUTPUT_TYPES.includes(type)) {
            if (x < 730 || Math.abs(y - 310) > 155) {
                setBoardFeedback(`Place la sortie ${outputSpec.name} dans la zone en pointillés, à droite.`);
                return;
            }
            x = 870;
            const outputIndex = components.filter(component => OUTPUT_TYPES.includes(component.type)).length;
            const outputCount = currentLevel.outputs.length;
            y = outputCount === 1 ? 310 : outputCount === 2 ? [190, 430][outputIndex] : 90 + (440 / (outputCount - 1)) * outputIndex;
        }
        const component = { id: `${type}-${nextComponentId++}`, type, x, y, ...(outputSpec ? { name: outputSpec.name } : {}) };
        components.push(component);
        if (tutorialActive && gateStep?.type === type) {
            tutorComponentIds[gateStep.role] = component.id;
            tutorComponentTypes[gateStep.role] = type;
        }
        if (tutorialActive && outputSpec) {
            const role = outputStep?.role || step?.outputRole || outputSpec.name;
            tutorComponentIds[role] = component.id;
            tutorComponentTypes[role] = type;
        }
        selectedTool = null;
        document.querySelectorAll('.palette-item').forEach(button => button.classList.remove('selected'));
        circuitChanged();
        selectNode(component.id);
        setEditorFeedback(`${type.toUpperCase()} placé sur la grille.`);
        if (tutorialActive && tutorialSteps[tutorialFlow.index]?.action === 'place-and' && type === 'and') {
            tutorGateId = component.id;
            setCoachFeedback('✓ La porte AND est placée. Tu peux maintenant connecter A et B.', true);
            updateCoachButton();
        } else if (tutorialActive && tutorialSteps[tutorialFlow.index]?.action === 'place-gates') {
            const allPlaced = tutorialSteps[tutorialFlow.index].gates.every(gate => tutorComponentIds[gate.role]);
            setCoachFeedback(allPlaced ? '✓ Toutes les portes sont placées. Tu peux maintenant les relier.' : `✓ Porte ${type.toUpperCase()} placée. Place la porte suivante.`, allPlaced);
            updateCoachButton();
        } else if (tutorialActive && tutorialSteps[tutorialFlow.index]?.action === 'place-outputs') {
            const allPlaced = tutorialSteps[tutorialFlow.index].outputs.every(output => tutorComponentIds[output.role]);
            setCoachFeedback(allPlaced ? '✓ Les deux sorties sont placées. Tu peux maintenant les connecter.' : `✓ Sortie ${outputSpec.name} placée. Place la suivante.`, allPlaced);
            updateCoachButton();
        } else if (tutorialActive && tutorialSteps[tutorialFlow.index]?.action === 'wire-output') {
            tutorLedId = component.id;
            setCoachFeedback(`✓ Sortie ${outputSpec.name} placée. Relie maintenant la porte à son entrée.`, true);
            showTutorialStep(false);
        }
        saveWorkspace();
    }

    function deleteSelected() {
        if (isSimulating) return;
        const component = components.find(item => item.id === selectedNodeId);
        if (!component) {
            setEditorFeedback('Sélectionne une porte ou une LED à supprimer.');
            return;
        }
        const tutorialAction = tutorialSteps[tutorialFlow.index]?.action;
        const requiredTutorialComponents = new Set([...Object.values(tutorComponentIds), tutorGateId, tutorLedId].filter(Boolean));
        if (tutorialActive && requiredTutorialComponents.has(component.id)
            && ['wire-inputs', 'wire-sequence', 'wire-output', 'test-all', 'finish'].includes(tutorialAction)) {
            failTutorial('Garde les composants du didacticiel pour terminer les connexions demandées. Réinitialise le montage pour recommencer.');
            return;
        }
        components = components.filter(item => item.id !== selectedNodeId);
        connections = connections.filter(connection => connection.fromNode !== selectedNodeId && connection.toNode !== selectedNodeId);
        Object.keys(tutorComponentIds).forEach(role => {
            if (tutorComponentIds[role] === selectedNodeId) {
                delete tutorComponentIds[role];
                delete tutorComponentTypes[role];
            }
        });
        if (selectedNodeId === tutorGateId) tutorGateId = null;
        if (selectedNodeId === tutorLedId) tutorLedId = null;
        selectNode(null);
        setEditorFeedback('Composant supprimé.');
        circuitChanged();
    }

    function resetCircuit() {
        if (isSimulating) return;
        components = [];
        connections = [];
        inputValues = Object.fromEntries(currentLevel.inputNames.map(name => [name, 0]));
        selectedTool = null;
        selectedNodeId = null;
        connectionStart = null;
        tutorGateId = null;
        tutorLedId = null;
        Object.keys(tutorComponentIds).forEach(type => delete tutorComponentIds[type]);
        Object.keys(tutorComponentTypes).forEach(type => delete tutorComponentTypes[type]);
        touchedInputs.clear();
        tutorialObserved.clear();
        demoGateType = 'and';
        demoGateChosen = false;
        lastSimulation = null;
        lastSimulationRevision = -1;
        testResults.clear();
        simulationNodeValues = null;
        circuitRevision += 1;
        verifiedCircuitRevision = -1;
        updateValidationButton();
        tutorialFlow.reset();
        $('validationFeedback').textContent = '';
        $('validationFeedback').className = 'validation-feedback';
        document.querySelectorAll('.palette-item').forEach(button => button.classList.remove('selected'));
        renderBoard();
        updateTruthTable();
        setEditorFeedback('Montage réinitialisé.');
        if (tutorialActive) showTutorialStep();
        saveWorkspace();
    }

    function toggleInput(name) {
        if (isSimulating) return;
        inputValues[name] = inputValues[name] ? 0 : 1;
        const tutorialAction = tutorialSteps[tutorialFlow.index]?.action;
        if (tutorialActive && tutorialAction === 'toggle-inputs') {
            touchedInputs.add(name);
            if (touchedInputs.size === currentLevel.inputNames.length) setCoachFeedback('✓ Tu as commandé toutes les entrées. 0 signifie désactivée, 1 signifie activée.', true);
            updateCoachButton();
        }
        if (tutorialActive && tutorialAction === 'observe-input-combinations') {
            tutorialObserved.add(truthRowKey(currentLevel.inputNames.map(inputName => inputValues[inputName])));
            setCoachFeedback(`✓ ${tutorialObserved.size} / ${TRUTH_ROWS.length} combinaisons parcourues.`, tutorialObserved.size === TRUTH_ROWS.length);
        }
        if (tutorialActive && ['demo-gate', 'compare-gates'].includes(tutorialAction) && demoGateChosen) {
            tutorialObserved.add(truthRowKey(currentLevel.inputNames.map(inputName => inputValues[inputName])));
            $('truthHint').textContent = `Aperçu ${demoGateType.toUpperCase()} · ${tutorialObserved.size} / ${TRUTH_ROWS.length}`;
            setCoachFeedback(`${demoGateType.toUpperCase()} · ${tutorialObserved.size} / ${TRUTH_ROWS.length} combinaisons observées.`, tutorialObserved.size === TRUTH_ROWS.length);
        }
        refreshCircuit();
        updateTruthTable();
        saveWorkspace();
    }

    function handlePortClick(component, port, event) {
        if (isSimulating) return;
        const action = tutorialActive ? tutorialSteps[tutorialFlow.index]?.action : null;
        if (tutorialActive && !['wire-inputs', 'wire-sequence', 'wire-output'].includes(action)) {
            failTutorial('Les connexions arrivent à l’étape indiquée. Continue le didacticiel.');
            return;
        }
        if (port !== 'out') {
            if (!connectionStart) {
                setBoardFeedback('Commence par cliquer sur une broche de sortie.');
                return;
            }
            const expected = tutorialActive ? expectedTutorialWire() : null;
            if (tutorialActive && (!expected || expected.fromNode !== connectionStart.fromNode || expected.toNode !== component.id || expected.toPort !== port)) {
                cancelWire();
                failTutorial(expected?.hint || 'Cette broche n’est pas la cible de l’étape. Suis les connexions indiquées dans le didacticiel.');
                return;
            }
            const source = connectionStart;
            connections = connections.filter(connection => !(connection.toNode === component.id && connection.toPort === port));
            connections.push({ id: `wire-${wireId++}`, fromNode: source.fromNode, fromPort: source.fromPort, toNode: component.id, toPort: port });
            connectionStart = null;
            setEditorFeedback('Fil connecté. Les valeurs logiques se propagent dans le circuit.');
            circuitChanged();
            if (tutorialActive && ['wire-inputs', 'wire-sequence'].includes(action)) {
                const wireStep = action === 'wire-sequence' ? tutorialSteps[tutorialFlow.index].wires[tutorialFlow.substep] : null;
                setCoachFeedback(wireStep?.hint || `✓ ${tutorialFlow.substep === 0 ? 'Entrée A connectée.' : 'Entrée B connectée.'}`, true);
                updateCoachButton();
            } else if (tutorialActive && action === 'wire-output') {
                setCoachFeedback(`✓ La sortie de ${tutorOutputGateType().toUpperCase()} est reliée à ${tutorialSteps[tutorialFlow.index].outputRole || 'Y'}.`, true);
                updateCoachButton();
            }
            return;
        }

        const expected = tutorialActive ? expectedTutorialWire() : null;
        if (tutorialActive && (!expected || expected.fromNode !== component.id)) {
            failTutorial(expected?.hint || `Commence par la sortie demandée à l’étape ${tutorialFlow.substep + 1}.`);
            return;
        }
        connectionStart = { fromNode: component.id, fromPort: 'out' };
        setEditorFeedback('Sortie sélectionnée · choisis une broche d’entrée pour terminer le fil.');
        updateToolState();
        nodesLayer.querySelectorAll('.port').forEach(pin => {
            pin.classList.toggle('connect-start', pin.dataset.nodeId === component.id && pin.dataset.port === 'out');
            pin.classList.toggle('compatible', pin.dataset.direction === 'in');
        });
        editor.setPreviewPoint(event.clientX, event.clientY);
    }

    function expectedTutorialWire() {
        const action = tutorialSteps[tutorialFlow.index]?.action;
        if (action === 'wire-inputs' && tutorGateId) {
            return tutorialFlow.substep === 0
                ? { fromNode: 'input-A', toNode: tutorGateId, toPort: 'in1' }
                : { fromNode: 'input-B', toNode: tutorGateId, toPort: 'in2' };
        }
        if (action === 'wire-sequence') {
            const wire = tutorialSteps[tutorialFlow.index].wires[tutorialFlow.substep];
            const fromNode = wire?.from.startsWith('input-') ? wire.from : tutorComponentIds[wire?.from];
            const toNode = tutorComponentIds[wire?.to];
            return fromNode && toNode ? { fromNode, toNode, toPort: wire.toPort, hint: wire.hint } : null;
        }
        if (action === 'wire-output') {
            const step = tutorialSteps[tutorialFlow.index];
            const fromNode = tutorGateId || tutorComponentIds[step.fromRole || 'gate'];
            const outputNode = tutorComponentIds[step.outputRole || 'Y'] || tutorLedId;
            return fromNode && outputNode
                ? { fromNode, toNode: outputNode, toPort: 'in', hint: `Relie la sortie de ${tutorOutputGateType().toUpperCase()} à l’entrée de ${step.outputRole || 'Y'}.` }
                : null;
        }
        return null;
    }

    function tutorOutputGateType() {
        const step = tutorialSteps[tutorialFlow.index];
        const gateId = tutorGateId || tutorComponentIds[step?.fromRole || 'gate'];
        return components.find(component => component.id === gateId)?.type || 'AND';
    }

    function hasExpectedWire(expected) {
        return !!expected && connections.some(connection => connection.fromNode === expected.fromNode && connection.toNode === expected.toNode && connection.toPort === expected.toPort);
    }

    function cancelWire() {
        if (isSimulating) return;
        connectionStart = null;
        wirePreview.hidden = true;
        wirePreview.setAttribute('d', '');
        nodesLayer.querySelectorAll('.port').forEach(pin => pin.classList.remove('connect-start', 'compatible'));
        updateToolState();
        editor.drawWires();
        setEditorFeedback('Connexion annulée. Clique une broche de sortie pour recommencer.');
    }

    function updateLiveSignals() {
        const demoStep = tutorialActive && ['demo-gate', 'compare-gates'].includes(tutorialSteps[tutorialFlow.index]?.action);
        const evaluation = evaluateCircuit(allComponents(), connections, inputValues);
        const values = simulationNodeValues || evaluation.nodeValues;
        const outputValues = currentLevel.outputs.map(spec => {
            if (demoStep && spec.name === currentLevel.outputs[0].name) return evaluateGatePreview(demoGateType, inputValues);
            const component = components.find(item => OUTPUT_TYPES.includes(item.type) && item.name === spec.name);
            return component ? values[component.id] ?? null : null;
        });
        components.filter(component => GATE_TYPES.includes(component.type)).forEach(gate => {
            const element = nodesLayer.querySelector(`[data-node-id="${gate.id}"]`);
            if (!element) return;
            const value = values[gate.id] ?? null;
            element.dataset.value = value === null ? '?' : String(value);
            const badge = element.querySelector('[data-gate-value]');
            if (badge) badge.textContent = value === null ? '—' : String(value);
        });
        components.filter(component => OUTPUT_TYPES.includes(component.type)).forEach(output => {
            const element = nodesLayer.querySelector(`[data-node-id="${output.id}"]`);
            if (!element) return;
            const value = values[output.id] ?? null;
            element.dataset.value = value === null ? '?' : String(value);
            const label = element.querySelector('.output-value');
            if (label) label.textContent = value === null ? '—' : String(value);
        });
        $('readoutLabel').textContent = demoStep ? `APERÇU ${demoGateType.toUpperCase()}` : isSimulating ? 'SIMULATION ANIMÉE' : 'SORTIES DU CIRCUIT';
        $('readoutLed').classList.toggle('on', outputValues.some(value => value === 1));
        $('ledValue').textContent = outputValues.map((value, index) => `${currentLevel.outputs[index].name}=${value === null ? '—' : value}`).join(' · ');
        editor.drawWires();
    }

    function refreshCircuit() {
        inputNodes.forEach(input => {
            const node = nodesLayer.querySelector(`[data-node-id="${input.id}"]`);
            if (!node) return;
            node.dataset.value = String(inputValues[input.name]);
            node.querySelector('.input-state strong').textContent = String(inputValues[input.name]);
        });
        updateLiveSignals();
    }

    function waitForSimulation(milliseconds, runId) {
        return new Promise(resolve => {
            const timer = setTimeout(() => {
                simulationTimers.delete(timer);
                resolve(runId === simulationRunId);
            }, milliseconds);
            simulationTimers.set(timer, resolve);
        });
    }

    function setSimulationLocked(locked) {
        isSimulating = locked;
        board.classList.toggle('simulation-running', locked);
        $('resetCircuit').disabled = locked;
        updateValidationButton();
        updatePaletteAvailability();
        updateToolState();
    }

    function cancelActiveSimulation() {
        if (!isSimulating) return;
        simulationRunId += 1;
        simulationTimers.forEach((resolve, timer) => {
            clearTimeout(timer);
            resolve(false);
        });
        simulationTimers.clear();
        inputValues = simulationInitialInputs || inputValues;
        simulationInitialInputs = null;
        simulationNodeValues = null;
        setSimulationLocked(false);
        refreshCircuit();
    }

    async function runAutomaticSimulation() {
        if (isSimulating) return null;
        const result = simulateTruthTable(allComponents(), connections, currentLevel);
        if (!result.rows.length) {
            lastSimulation = null;
            lastSimulationRevision = -1;
            testResults.clear();
            updateTruthTable();
            $('validationFeedback').textContent = result.message;
            $('validationFeedback').className = 'validation-feedback error';
            setEditorFeedback(result.message);
            updateCoachButton();
            return result;
        }

        const runId = ++simulationRunId;
        simulationInitialInputs = { ...inputValues };
        lastSimulation = null;
        lastSimulationRevision = -1;
        testResults.clear();
        updateTruthTable();
        setSimulationLocked(true);
        try {
            for (const row of result.rows) {
                if (runId !== simulationRunId) break;
                inputValues = { ...row.inputs };
                simulationNodeValues = Object.fromEntries(inputNodes.map(input => [input.id, row.inputs[input.name]]));
                refreshCircuit();
                updateTruthTable();
                const gateDelay = Math.max(55, Math.min(120, 340 / Math.max(row.evaluationOrder.length, 1)));
                if (!await waitForSimulation(80, runId)) break;
                for (const gateId of row.evaluationOrder) {
                    if (runId !== simulationRunId) break;
                    simulationNodeValues[gateId] = row.nodeValues[gateId];
                    updateLiveSignals();
                    if (!await waitForSimulation(gateDelay, runId)) break;
                }
                if (runId !== simulationRunId) break;
                simulationNodeValues = row.nodeValues;
                updateLiveSignals();
                testResults.set(row.key, { ok: row.ok, outputs: row.outputs });
                updateTruthTable();
                if (!await waitForSimulation(Math.max(100, 520 - 80 - row.evaluationOrder.length * gateDelay), runId)) break;
            }
            if (runId !== simulationRunId) return { ...result, cancelled: true };
            lastSimulation = result;
            lastSimulationRevision = circuitRevision;
            $('validationFeedback').textContent = result.message;
            $('validationFeedback').className = `validation-feedback ${result.ok ? 'success' : 'error'}`;
            setEditorFeedback(result.message);
            if (tutorialActive && tutorialSteps[tutorialFlow.index]?.action === 'test-all') {
                setCoachFeedback(result.ok
                    ? `✓ ${result.rows.length} lignes vérifiées. Le montage correspond à la table.`
                    : result.message, result.ok);
            }
            updateCoachButton();
            return result;
        } finally {
            if (runId === simulationRunId) {
                inputValues = simulationInitialInputs || inputValues;
                simulationInitialInputs = null;
                simulationNodeValues = null;
                setSimulationLocked(false);
                refreshCircuit();
                saveWorkspace();
            }
        }
    }

    function circuitChanged() {
        if (isSimulating) return;
        circuitRevision += 1;
        lastSimulation = null;
        lastSimulationRevision = -1;
        verifiedCircuitRevision = -1;
        testResults.clear();
        updateValidationButton();
        if (tutorialActive && ['test-all', 'finish'].includes(tutorialSteps[tutorialFlow.index]?.action)) {
            const testIndex = tutorialSteps.findIndex(step => step.action === 'test-all');
            tutorialFlow.index = testIndex;
        }
        renderBoard();
        updateTruthTable();
        if (tutorialActive) showTutorialStep(false);
        updateCoachButton();
        saveWorkspace();
    }

    async function verifyCurrentCircuit() {
        const simulation = await runAutomaticSimulation();
        if (!simulation || simulation.cancelled || !simulation.rows.length || !simulation.ok) return simulation;
        return validateCurrentCircuit();
    }

    function validateCurrentCircuit() {
        if (isSimulating || !lastSimulation?.ok || lastSimulationRevision !== circuitRevision) return null;
        const result = validateCircuit(allComponents(), connections, currentLevel);
        const feedback = $('validationFeedback');
        feedback.textContent = result.message;
        feedback.className = `validation-feedback ${result.ok ? 'success' : 'error'}`;
        if (result.ok) {
            verifiedCircuitRevision = circuitRevision;
            if (!tutorialActive) completeCurrentLevel();
            else updateCoachButton();
        } else if (tutorialActive) {
            verifiedCircuitRevision = -1;
            lastSimulation = null;
            lastSimulationRevision = -1;
            setCoachFeedback(result.message, false);
        }
        return result;
    }

    function completeCurrentLevel() {
        saveWorkspace();
        completeLevel(currentLevel.number, currentLevel.tutorial);
        document.body.classList.remove('tutorial-active');
        clearTutorialFocus();
        $('coach').hidden = true;
        $('completionText').textContent = currentLevel.number === 1
            ? 'Tu sais utiliser les portes AND et OR, placer une porte, connecter les entrées, relier la sortie et simuler sa table de vérité complète.'
            : currentLevel.number === 4
                ? 'Tu as relié la sortie d’une porte à l’entrée d’une autre et vérifié le circuit combiné sur toute sa table de vérité.'
                : 'Le circuit respecte l’objectif pour toutes les combinaisons des entrées.';
        $('nextLevelButton').hidden = currentLevel.number >= LEVELS.length;
        $('completionModal').hidden = false;
        const savedProgress = loadGameState().logicProgress;
        setEditorFeedback(savedProgress.completedLevels.includes(currentLevel.number)
            ? 'Niveau terminé · progression sauvegardée.'
            : 'Niveau terminé, mais la progression n’a pas pu être enregistrée localement.');
    }

    function showTutorialStep(clearFeedback = true) {
        const step = tutorialSteps[tutorialFlow.index];
        if (!step) return;
        $('coach').hidden = false;
        const wireCount = step.action === 'wire-sequence' ? step.wires.length : 2;
        $('coachStep').textContent = ['wire-inputs', 'wire-sequence'].includes(step.action)
            ? `Étape ${tutorialFlow.index + 1} / ${tutorialSteps.length} · Connexion ${tutorialFlow.substep + 1} / ${wireCount}`
            : `Étape ${tutorialFlow.index + 1} / ${tutorialSteps.length}`;
        $('coachTitle').textContent = step.title;
        $('coachText').innerHTML = tutorialText(step);
        $('coachCode').hidden = true;
        if (clearFeedback) setCoachFeedback('', false);
        clearTutorialFocus();
        if (!['demo-gate', 'compare-gates'].includes(step.action)) {
            document.querySelectorAll('.palette-item').forEach(button => button.classList.remove('selected'));
        }
        tutorialTargets(step).forEach(selector => document.querySelectorAll(selector).forEach(element => element.classList.add('tutorial-focus')));
        updatePaletteAvailability();
        updateValidationButton();
        if (step.action === 'demo-gate') $('truthHint').textContent = `Aperçu ${demoGateType.toUpperCase()} · ${tutorialObserved.size} / ${TRUTH_ROWS.length}`;
        else if (step.action === 'compare-gates') $('truthHint').textContent = `Compare ${demoGateType.toUpperCase()}`;
        else if (step.action === 'test-all') $('truthHint').textContent = 'Toutes les entrées';
        else $('truthHint').textContent = 'Objectif';
        updateTruthTable();
        editor.drawWires();
        updateLiveSignals();
        updateCoachButton();
    }

    function updateValidationButton() {
        const action = tutorialActive ? tutorialSteps[tutorialFlow.index]?.action : null;
        $('validateButton').disabled = isSimulating || (tutorialActive && !['test-all', 'finish'].includes(action));
    }

    function tutorialText(step) {
        if (step.action === 'wire-inputs') return tutorialFlow.substep === 0
            ? 'Clique sur la broche de sortie de A, puis sur la broche 1 de la porte AND.'
            : 'Bien. Clique sur la sortie de B, puis sur la broche 2 de la porte AND.';
        if (step.action === 'wire-sequence') return step.wires[tutorialFlow.substep]?.hint || step.text;
        if (step.action === 'wire-output' && tutorLedId) return `La LED est en place. Clique sur la sortie de ${tutorOutputGateType().toUpperCase()}, puis sur l’entrée de la LED.`;
        return step.text;
    }

    function tutorialTargets(step) {
        if (step.action === 'wire-inputs' && tutorGateId) {
            const source = tutorialFlow.substep === 0 ? 'input-A' : 'input-B';
            const port = tutorialFlow.substep === 0 ? 'in1' : 'in2';
            return [`.port.out[data-node-id="${source}"]`, `.port.${port}[data-node-id="${tutorGateId}"]`];
        }
        if (['wire-sequence', 'wire-output'].includes(step.action)) {
            const expected = expectedTutorialWire();
            if (expected) return [`.port.out[data-node-id="${expected.fromNode}"]`, `.port.${expected.toPort}[data-node-id="${expected.toNode}"]`];
        }
        return step.focus;
    }

    function clearTutorialFocus() {
        document.querySelectorAll('.tutorial-focus').forEach(element => element.classList.remove('tutorial-focus'));
    }

    function tutorialReady() {
        const step = tutorialSteps[tutorialFlow.index];
        if (!step) return false;
        if (step.action === 'continue') return true;
        if (step.action === 'toggle-inputs') return currentLevel.inputNames.every(name => touchedInputs.has(name));
        if (step.action === 'observe-input-combinations') return tutorialObserved.size === TRUTH_ROWS.length;
        if (step.action === 'demo-gate') return demoGateChosen && demoGateType === step.gate && tutorialObserved.size === TRUTH_ROWS.length;
        if (step.action === 'compare-gates') return tutorialFlow.completedGates.has('and') && tutorialFlow.completedGates.has('or') && tutorialFlow.comparedGates.has('and') && tutorialFlow.comparedGates.has('or');
        if (step.action === 'place-and') return !!tutorGateId && components.some(component => component.id === tutorGateId && component.type === 'and');
        if (step.action === 'place-gates') return step.gates.every(gate => !!tutorComponentIds[gate.role] && components.some(component => component.id === tutorComponentIds[gate.role] && component.type === gate.type));
        if (step.action === 'place-outputs') return step.outputs.every(output => !!tutorComponentIds[output.role] && components.some(component => component.id === tutorComponentIds[output.role] && component.name === output.name));
        if (step.action === 'wire-inputs') {
            const expected = expectedTutorialWire();
            return hasExpectedWire(expected);
        }
        if (step.action === 'wire-sequence') return hasExpectedWire(expectedTutorialWire());
        if (step.action === 'wire-output') return Boolean(tutorLedId || tutorComponentIds[step.outputRole || 'Y']) && hasExpectedWire(expectedTutorialWire());
        if (step.action === 'test-all' || step.action === 'finish') return verifiedCircuitRevision === circuitRevision && !!lastSimulation?.ok;
        return false;
    }

    function updateCoachButton() {
        if (!tutorialActive || $('coach').hidden) return;
        const ready = tutorialReady();
        $('coachNext').disabled = !ready;
        if (tutorialSteps[tutorialFlow.index]?.action === 'finish') $('coachNext').textContent = 'Terminer le didacticiel';
        else if (tutorialSteps[tutorialFlow.index]?.action === 'wire-inputs' && tutorialFlow.substep === 0 && ready) $('coachNext').textContent = 'Continuer vers B';
        else if (tutorialSteps[tutorialFlow.index]?.action === 'wire-sequence' && ready) $('coachNext').textContent = tutorialFlow.substep === tutorialSteps[tutorialFlow.index].wires.length - 1 ? 'Continuer' : 'Connexion suivante';
        else if (tutorialSteps[tutorialFlow.index]?.action === 'demo-gate') $('coachNext').textContent = ready ? 'Continuer' : `Observe les ${TRUTH_ROWS.length} combinaisons`;
        else if (tutorialSteps[tutorialFlow.index]?.action === 'observe-input-combinations') $('coachNext').textContent = ready ? 'Continuer' : `Parcours les ${TRUTH_ROWS.length} combinaisons`;
        else if (tutorialSteps[tutorialFlow.index]?.action === 'compare-gates') $('coachNext').textContent = ready ? 'Continuer' : 'Compare les deux portes';
        else $('coachNext').textContent = ready ? 'Continuer' : 'Effectue l’action demandée';
    }

    function advanceTutorial() {
        if (!tutorialReady()) return;
        tutorialFlow.completeCurrentStep();
        if (tutorialFlow.index === tutorialSteps.length - 1) {
            const result = validateCircuit(allComponents(), connections, currentLevel);
            if (!result.ok) {
                tutorialFlow.index = tutorialSteps.findIndex(step => step.action === 'test-all');
                lastSimulation = null;
                testResults.clear();
                showTutorialStep();
                setCoachFeedback(`${result.message} Simule à nouveau toutes les combinaisons après correction.`, false);
                saveWorkspace();
                return;
            }
            completeCurrentLevel();
            return;
        }
        tutorialFlow.advance();
        if (tutorialSteps[tutorialFlow.index]?.action === 'demo-gate') {
            demoGateChosen = false;
            tutorialObserved.clear();
            testResults.clear();
        }
        if (tutorialSteps[tutorialFlow.index]?.action === 'compare-gates') {
            demoGateChosen = false;
            tutorialObserved.clear();
            tutorialFlow.comparedGates.clear();
            testResults.clear();
        }
        if (tutorialSteps[tutorialFlow.index]?.action === 'observe-input-combinations') {
            tutorialObserved.clear();
            tutorialObserved.add(truthRowKey(currentLevel.inputNames.map(name => inputValues[name])));
        }
        showTutorialStep();
        saveWorkspace();
    }

    function setCoachFeedback(message, success) {
        const feedback = $('coachFeedback');
        feedback.textContent = message;
        feedback.className = `coach-fb${message ? success ? ' ok' : ' ko' : ''}`;
        updateCoachButton();
    }

    function failTutorial(message) {
        setCoachFeedback(message, false);
    }

    function setEditorFeedback(message) {
        $('editorFeedback').textContent = message;
    }

    function setBoardFeedback(message) {
        $('editorFeedback').textContent = message;
    }

    function closeBook() {
        $('bookOverlay').classList.remove('open');
    }

}
