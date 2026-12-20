import { CMOS_LEVELS, expectedCmosOutputs as calculateExpected, getCmosLevel, truthAssignments } from './cmos-levels.js';
import { CMOS_TUTORIALS } from './cmos-tutorials.js';
import { CMOS_CARDS, CMOS_GATE_TYPES, createCmosWorkspace, currentCmosReadout, normalizeWire, simulateCmosLevel } from './cmos-engine.js';
import { buildCmosBench, signalWireExists } from './cmos-bench.js';
import { completeLevel, loadGameState, loadLevelWorkspace, saveGameState, saveLevelWorkspace, setCurrentLevel, startCountPlayedTime } from './storage.js';
import { createCmosRenderer } from './cmos-renderer.js';

const $ = id => document.getElementById(id);
const TUTORIAL_STARTER_WIRES = {
    'first-signal': [
        ['bench:vcc', 'card:switches:vcc'], ['bench:gnd', 'card:switches:gnd'],
        ['bench:vcc', 'card:leds:vcc'], ['bench:gnd', 'card:leds:gnd']
    ],
    power: [['switch:0:out', 'led:0:in']]
};

export function startCmosGame() {
    const number = Number(new URLSearchParams(location.search).get('niveau')) || 1;
    const level = getCmosLevel(number);
    let state = loadGameState();
    if (!level || number > state.cmosProgress.unlockedLevel) {
        location.replace('index.html');
        return;
    }
    startCountPlayedTime();
    document.body.classList.add('cmos-active');
    $('logicLayout').hidden = true;
    $('vhdlLayout').hidden = true;
    $('cmosLayout').hidden = false;
    $('scoreLabel').textContent = `CMOS · CHAPITRE ${level.chapter}`;
    $('scoreValue').textContent = `${number} / ${CMOS_LEVELS.length}`;
    $('levelTitle').textContent = level.name;
    $('levelGoal').textContent = level.goal;
    $('levelConstraint').hidden = !level.constraint;
    $('levelConstraint').textContent = level.constraint ? `Contrainte : ${level.constraint}` : '';
    $('levelState').textContent = `Niveau ${number} / ${CMOS_LEVELS.length}`;
    $('cmosChapter').textContent = `PARCOURS CMOS · CHAPITRE ${level.chapter} · ${level.chapterName}`;
    $('cmosTitle').textContent = level.name;
    $('cmosGoal').textContent = level.goal;
    $('cmosConstraint').hidden = false;
    $('cmosConstraint').textContent = level.constraint
        ? `Contrainte pédagogique : ${level.constraint}`
        : 'Aucune porte imposée : choisis librement comment obtenir le résultat demandé.';
    $('cmosLevelState').textContent = `${state.cmosProgress.completedLevels.length} / ${CMOS_LEVELS.length} terminés`;
    $('cmosProgressBar').style.width = `${state.cmosProgress.completedLevels.length / CMOS_LEVELS.length * 100}%`;
    $('cmosLevelCount').textContent = `${state.cmosProgress.completedLevels.length} / ${CMOS_LEVELS.length}`;
    $('cmosPrevious').disabled = number <= 1;
    $('cmosNext').disabled = number >= state.cmosProgress.unlockedLevel || number >= CMOS_LEVELS.length;
    setCurrentLevel(number, 'cmos');
    state = loadGameState();

    const saved = loadLevelWorkspace('cmos', number);
    const workspace = createCmosWorkspace(level, saved);
    if (!saved && TUTORIAL_STARTER_WIRES[level.tutorial]) {
        TUTORIAL_STARTER_WIRES[level.tutorial].forEach(([from, to], index) => {
            const wire = normalizeWire(from, to);
            if (wire) workspace.wires.push({ ...wire, id: `wire-${index + 1}` });
        });
    }
    const tutorial = level.tutorial ? CMOS_TUTORIALS[level.tutorial] : null;
    const steps = tutorial?.steps || [];
    workspace.tutorialIndex = Math.max(0, Math.min(steps.length, workspace.tutorialIndex));
    let lastSimulation = null;
    const checkedRows = new Map();
    let currentSimulationKey = null;
    let currentSimulationIndex = -1;
    let isSimulating = false;
    let simulationRunId = 0;
    let selectedConnector = null;
    let selectedWire = null;
    let nextWireNumber = Math.max(1, ...workspace.wires.map(wire => Number(String(wire.id).split('-').at(-1)) + 1 || 1));
    let saveCameraTimer = null;
    let pointerStart = null;
    const activePointers = new Set();
    let touchGesture = false;

    const labelLayer = $('cmosLabels');
    const canvas = $('cmosCanvas');
    const renderer = createCmosRenderer(canvas, { onCameraChange: renderScene });
    if (workspace.camera) renderer.camera.restore(workspace.camera, false);

    function saveWorkspace(immediate = true) {
        if (isSimulating) return;
        if (saveCameraTimer) { clearTimeout(saveCameraTimer); saveCameraTimer = null; }
        workspace.camera = renderer.camera.snapshot();
        saveLevelWorkspace('cmos', level.number, workspace);
        const fresh = loadGameState();
        fresh.selectedTrack = 'cmos';
        if (!fresh.cmosProgress.unlockedCards) fresh.cmosProgress.unlockedCards = [...CMOS_CARDS];
        saveGameState(fresh);
        state = loadGameState();
        $('cmosLevelState').textContent = `${state.cmosProgress.completedLevels.length} / ${CMOS_LEVELS.length} terminés`;
        if (!immediate) return;
    }

    function scheduleCameraSave() {
        if (saveCameraTimer) clearTimeout(saveCameraTimer);
        saveCameraTimer = setTimeout(() => saveWorkspace(), 350);
    }

    function setStatus(message, kind = '') {
        $('cmosFeedback').textContent = message;
        $('cmosFeedback').className = `cmos-feedback ${kind}`.trim();
    }

    function makeModel() {
        const readout = currentCmosReadout(level, workspace);
        return buildCmosBench(workspace, readout, selectedWire, selectedConnector);
    }

    function updateLabels(labels) {
        while (labelLayer.children.length < labels.length) {
            const node = document.createElement('span');
            node.className = 'cmos-scene-label';
            labelLayer.appendChild(node);
        }
        [...labelLayer.children].forEach((node, index) => {
            const item = labels[index];
            if (!item) { node.hidden = true; return; }
            const projected = renderer.project(item.position);
            if (!projected) { node.hidden = true; return; }
            const rect = canvas.getBoundingClientRect();
            const x = projected.x - rect.left;
            const y = projected.y - rect.top;
            node.hidden = x < -30 || y < -10 || x > rect.width + 30 || y > rect.height + 10;
            node.className = `cmos-scene-label ${item.type}`;
            node.textContent = item.text;
            node.style.left = `${x}px`;
            node.style.top = `${y}px`;
        });
    }

    function renderScene() {
        if (!renderer) return;
        const model = makeModel();
        renderer.render(model);
        updateLabels(model.labels);
        const readout = currentCmosReadout(level, workspace);
        updatePowerStatus(readout.powered);
        CMOS_CARDS.forEach(card => {
            const status = $(`cmosCardStatus-${card}`);
            const inserted = workspace.cards[card] !== false;
            status.textContent = inserted ? 'En place' : 'Retirée';
            status.classList.toggle('removed', !inserted);
        });
    }

    function updatePowerStatus(powered) {
        for (const card of CMOS_CARDS) {
            const node = $(`cmosPower-${card}`);
            if (!node) continue;
            const inserted = workspace.cards[card] !== false;
            node.textContent = !inserted ? 'Retirée' : powered[card] ? 'Alimentée · +5 V / GND' : 'À alimenter · +5 V et GND';
            node.className = `cmos-power-state ${!inserted ? 'missing' : powered[card] ? 'ready' : 'waiting'}`;
        }
    }

    function renderGateControls() {
        const host = $('cmosGateControls');
        host.replaceChildren();
        workspace.gateTypes.forEach((type, index) => {
            const row = document.createElement('label');
            row.className = 'cmos-gate-control';
            const name = document.createElement('span');
            name.textContent = `Position ${index + 1}`;
            const select = document.createElement('select');
            select.dataset.gateSlot = String(index);
            select.setAttribute('aria-label', `Type de porte, position ${index + 1}`);
            CMOS_GATE_TYPES.forEach(gate => {
                const option = document.createElement('option');
                option.value = gate;
                option.textContent = gate.toUpperCase();
                option.selected = gate === type;
                select.appendChild(option);
            });
            select.disabled = workspace.cards.gates === false || isSimulating;
            select.addEventListener('change', () => {
                if (isSimulating) return;
                workspace.gateTypes[index] = select.value;
                if (select.value === 'not') {
                    workspace.wires = workspace.wires.filter(wire => wire.to !== `gate:${index}:b` && wire.from !== `gate:${index}:b`);
                }
                if (selectedWire && !workspace.wires.some(wire => wire.id === selectedWire)) selectedWire = null;
                if (steps[workspace.tutorialIndex]?.action === 'gate-type' && select.value === steps[workspace.tutorialIndex].type) workspace.tutorialObserved.gateChanged = true;
                renderAfterCircuitChange();
            });
            row.append(name, select);
            host.appendChild(row);
        });
    }

    function renderTable() {
        const head = $('cmosTruthHead');
        const body = $('cmosTruthRows');
        head.replaceChildren(); body.replaceChildren();
        const headings = [...level.inputs, ...level.outputs.flatMap(output => [`${output.name} attendu`, `${output.name} obtenu`])];
        const row = document.createElement('tr');
        headings.forEach(text => { const th = document.createElement('th'); th.textContent = text; row.appendChild(th); });
        head.appendChild(row);
        const assignments = truthAssignments(level.inputs);
        assignments.forEach((assignment, index) => {
            const key = level.inputs.map(name => assignment[name]).join('');
            const tested = checkedRows.get(key);
            const tr = document.createElement('tr');
            tr.className = `cmos-truth-row${key === currentSimulationKey ? ' current' : ''}${tested ? tested.correct ? ' test-ok' : ' test-bad' : ''}`;
            tr.dataset.key = key;
            level.inputs.forEach(name => { const td = document.createElement('td'); td.textContent = String(assignment[name]); tr.appendChild(td); });
            const expectedValues = expectedForDisplay(level, assignment);
            level.outputs.forEach(output => {
                const expected = expectedValues[output.name];
                const actual = tested?.outputs?.[output.name];
                const target = document.createElement('td'); target.textContent = String(expected); tr.appendChild(target);
                const observed = document.createElement('td'); observed.textContent = actual === null || actual === undefined ? '—' : String(actual);
                if (actual !== null && actual !== undefined && actual !== expected) observed.className = 'wrong';
                tr.appendChild(observed);
            });
            body.appendChild(tr);
        });
        $('cmosTruthHint').textContent = isSimulating
            ? `Test ${currentSimulationIndex + 1} / ${assignments.length}`
            : lastSimulation ? lastSimulation.correct ? 'Table conforme' : 'Résultats à corriger' : 'En attente';
    }

    function expectedForDisplay(targetLevel, assignment) {
        // Expected outputs are supplied by the same public target-function table as the simulator.
        return calculateExpected(targetLevel, assignment);
    }

    function updateReadout() {
        const output = currentCmosReadout(level, workspace);
        $('cmosLedReadout').textContent = level.outputs.map((item, index) => `${item.name} → ${output.leds[index] === null ? '—' : output.leds[index]}`).join(' · ');
        renderScene();
    }

    function renderConnections() {
        const summary = workspace.wires.length ? `${workspace.wires.length} câble${workspace.wires.length > 1 ? 's' : ''} · sorties ramifiées autorisées` : 'Aucun câble branché.';
        $('cmosCableSummary').textContent = summary;
        $('cmosDeleteWire').disabled = isSimulating || !selectedWire || !workspace.wires.some(wire => wire.id === selectedWire);
        $('cmosWireSelection').textContent = selectedWire ? `Câble sélectionné : ${selectedWire}` : 'Clique un câble pour le sélectionner.';
    }

    function setSimulationLocked(locked) {
        isSimulating = locked;
        $('cmosLayout').classList.toggle('simulation-running', locked);
        $('cmosVerify').disabled = locked;
        $('cmosPrevious').disabled = locked || level.number <= 1;
        $('cmosNext').disabled = locked || level.number >= state.cmosProgress.unlockedLevel || level.number >= CMOS_LEVELS.length;
        $('cmosCancelWire').disabled = locked;
        document.querySelectorAll('#cmosLayout [data-cmos-card]').forEach(button => { button.disabled = locked; });
        document.querySelectorAll('#cmosGateControls select').forEach(select => { select.disabled = locked || workspace.cards.gates === false; });
        renderConnections();
        renderTutorial();
    }

    function renderAll() {
        renderGateControls(); renderTable(); renderConnections(); renderScene(); renderTutorial();
    }

    function invalidateSimulation() {
        lastSimulation = null;
        checkedRows.clear();
        currentSimulationKey = null;
        currentSimulationIndex = -1;
        $('cmosValidation').textContent = '';
        $('cmosTruthHint').textContent = 'En attente';
    }

    function stepIsComplete(currentStep) {
        if (!currentStep) return true;
        if (currentStep.action === 'continue') return true;
        if (currentStep.action === 'card-change') return Boolean(workspace.tutorialObserved.cardChanged);
        if (currentStep.action === 'powered') return currentStep.cards.every(card => isPowered(card));
        if (currentStep.action === 'wire') return signalWireExists(workspace, currentStep.from, currentStep.to);
        if (currentStep.action === 'wires') return currentStep.pairs.every(([from, to]) => signalWireExists(workspace, from, to));
        if (currentStep.action === 'switch-change') return Boolean(workspace.tutorialObserved.switchChanged);
        if (currentStep.action === 'verify') return Boolean(lastSimulation?.correct);
        if (currentStep.action === 'gate-type') return workspace.gateTypes.includes(currentStep.type);
        if (currentStep.action === 'gate-pair') return currentStep.types.every(type => workspace.gateTypes.includes(type));
        if (currentStep.action === 'gate-pattern') return currentStep.types.every((type, index) => workspace.gateTypes[index] === type);
        if (currentStep.action === 'gate-count') return workspace.gateTypes.filter(gate => gate === currentStep.type).length >= currentStep.count;
        if (currentStep.action === 'output-wired') return level.outputs.some((output, index) => workspace.wires.some(wire => wire.to === `led:${index}:in`));
        if (currentStep.action === 'output-count') return level.outputs.every((output, index) => workspace.wires.some(wire => wire.to === `led:${index}:in`));
        return false;
    }

    function isPowered(card) {
        return workspace.cards[card] !== false && workspace.wires.some(wire => wire.from === 'bench:vcc' && wire.to === `card:${card}:vcc`)
            && workspace.wires.some(wire => wire.from === 'bench:gnd' && wire.to === `card:${card}:gnd`);
    }

    function renderTutorial() {
        const panel = $('cmosTutorial');
        if (!tutorial || workspace.tutorialIndex >= steps.length) { panel.hidden = true; return; }
        panel.hidden = false;
        const index = Math.min(workspace.tutorialIndex, steps.length - 1);
        const current = steps[index];
        if (!current) { panel.hidden = true; return; }
        $('cmosTutorialTitle').textContent = tutorial.title;
        $('cmosTutorialStep').textContent = `ÉTAPE ${index + 1} / ${steps.length}`;
        $('cmosTutorialHeading').textContent = current.title;
        $('cmosTutorialText').textContent = current.text;
        const complete = stepIsComplete(current);
        $('cmosTutorialNext').disabled = isSimulating || !complete;
        $('cmosTutorialNext').textContent = index + 1 === steps.length ? 'Terminer le didacticiel' : current.action === 'continue' ? 'Continuer' : 'Action effectuée · Continuer';
        $('cmosTutorialPrevious').disabled = isSimulating || index === 0;
    }

    function advanceTutorial() {
        if (isSimulating) return;
        if (!tutorial || !stepIsComplete(steps[workspace.tutorialIndex])) return;
        workspace.tutorialIndex = Math.min(steps.length, workspace.tutorialIndex + 1);
        saveWorkspace();
        renderTutorial();
        setStatus('Étape du didacticiel terminée.', 'success');
    }

    function renderAfterCircuitChange() {
        invalidateSimulation();
        updateReadout();
        renderConnections();
        renderTable();
        renderTutorial();
        saveWorkspace();
    }

    function updateCurrentTrack() {
        const fresh = loadGameState();
        fresh.selectedTrack = 'cmos';
        saveGameState(fresh);
    }

    function completeCmosLevel() {
        const fresh = completeLevel(level.number, level.tutorial || null, 'cmos');
        fresh.selectedTrack = 'cmos';
        fresh.cmosProgress.unlockedCards = [...new Set([...(fresh.cmosProgress.unlockedCards || []), ...CMOS_CARDS, `chapter-${level.chapter}`])];
        saveGameState(fresh);
        state = loadGameState();
        $('cmosLevelState').textContent = `${state.cmosProgress.completedLevels.length} / ${CMOS_LEVELS.length} terminés`;
        $('cmosProgressBar').style.width = `${state.cmosProgress.completedLevels.length / CMOS_LEVELS.length * 100}%`;
        $('cmosLevelCount').textContent = `${state.cmosProgress.completedLevels.length} / ${CMOS_LEVELS.length}`;
        $('cmosNext').disabled = level.number >= state.cmosProgress.unlockedLevel || level.number >= CMOS_LEVELS.length;
        $('completionTitle').textContent = 'Montage validé !';
        $('completionText').textContent = `${level.name} : toutes les combinaisons ont été simulées et les sorties sont correctes.`;
        const next = $('nextLevelButton');
        next.textContent = level.number < CMOS_LEVELS.length ? 'Niveau suivant →' : 'Accueil mini-games.ch';
        next.onclick = () => {
            if (level.number < CMOS_LEVELS.length) location.href = `game.html?track=cmos&niveau=${level.number + 1}`;
            else location.href = '../../index.html';
        };
        $('completionModal').hidden = false;
    }

    async function runVerification() {
        if (isSimulating) return;
        const simulation = simulateCmosLevel(level, workspace);
        const originalSwitchValues = [...workspace.switchValues];
        const runId = ++simulationRunId;
        checkedRows.clear();
        currentSimulationKey = null;
        currentSimulationIndex = -1;
        lastSimulation = null;
        setSimulationLocked(true);
        $('cmosValidation').textContent = 'Test des combinaisons en cours…';
        $('cmosValidation').className = 'cmos-validation';
        setStatus(`Test de ${simulation.rows.length} combinaison${simulation.rows.length === 1 ? '' : 's'}…`);
        renderTable();

        let completed = false;
        try {
            for (let index = 0; index < simulation.rows.length; index += 1) {
                if (runId !== simulationRunId) return;
                const row = simulation.rows[index];
                currentSimulationIndex = index;
                currentSimulationKey = level.inputs.map(name => row.assignment[name]).join('');
                level.inputs.forEach((name, inputIndex) => { workspace.switchValues[inputIndex] = row.assignment[name]; });
                updateReadout();
                renderTable();
                const inputText = level.inputs.map(name => `${name}=${row.assignment[name]}`).join(' · ');
                setStatus(`Test ${index + 1} / ${simulation.rows.length} · ${inputText}`);
                await new Promise(resolve => setTimeout(resolve, 360));
                if (runId !== simulationRunId) return;
                checkedRows.set(currentSimulationKey, row);
                renderTable();
            }
            lastSimulation = simulation;
            completed = true;
        } finally {
            if (runId === simulationRunId) {
                workspace.switchValues = originalSwitchValues;
                currentSimulationKey = null;
                currentSimulationIndex = -1;
                setSimulationLocked(false);
                updateReadout();
                renderTable();
                saveWorkspace();
            }
        }

        if (!completed) return;
        const lines = simulation.feedback;
        $('cmosValidation').textContent = lines.join(' ');
        $('cmosValidation').className = `cmos-validation ${simulation.correct ? 'success' : 'error'}`;
        setStatus(simulation.correct ? 'Simulation terminée : montage valide.' : lines.join(' '), simulation.correct ? 'success' : 'error');
        workspace.tutorialObserved.verified = simulation.correct;
        if (simulation.correct) {
            const currentStep = steps[workspace.tutorialIndex];
            if (!tutorial || !currentStep) completeCmosLevel();
            else if (currentStep.action === 'verify') {
                advanceTutorial();
                if (workspace.tutorialIndex >= steps.length) completeCmosLevel();
                else setStatus('Résultats corrects. Continue le didacticiel.', 'success');
            } else setStatus('Le montage est correct. Continue le didacticiel.', 'success');
        }
        saveWorkspace();
        renderTutorial();
    }

    function removeWire(id = selectedWire) {
        if (isSimulating || !id) return;
        workspace.wires = workspace.wires.filter(wire => wire.id !== id);
        if (selectedWire === id) selectedWire = null;
        setStatus('Câble retiré.');
        renderAfterCircuitChange();
    }

    function targetForCard(card) {
        if (card === 'switches') return endpoint => endpoint.startsWith('switch:');
        if (card === 'gates') return endpoint => endpoint.startsWith('gate:');
        return endpoint => endpoint.startsWith('led:');
    }

    function toggleCard(card) {
        if (isSimulating || !CMOS_CARDS.includes(card)) return;
        workspace.cards[card] = workspace.cards[card] === false;
        selectedConnector = null;
        const isRelevant = targetForCard(card);
        if (workspace.cards[card] === false) workspace.wires = workspace.wires.filter(wire => !isRelevant(wire.from) && !isRelevant(wire.to)
            && wire.from !== `card:${card}:vcc` && wire.to !== `card:${card}:vcc` && wire.from !== `card:${card}:gnd` && wire.to !== `card:${card}:gnd`);
        if (selectedWire && !workspace.wires.some(wire => wire.id === selectedWire)) selectedWire = null;
        if (card === 'gates') renderGateControls();
        workspace.tutorialObserved.cardChanged = true;
        setStatus(workspace.cards[card] ? 'Carte insérée dans les rails.' : 'Carte retirée. Ses câbles ont été débranchés.', 'success');
        renderAfterCircuitChange();
    }

    function toggleSwitch(index) {
        if (isSimulating) return;
        workspace.switchValues[index] = workspace.switchValues[index] ? 0 : 1;
        workspace.tutorialObserved.switchChanged = true;
        setStatus(`Interrupteur ${index + 1} réglé sur ${workspace.switchValues[index]}.`, 'success');
        renderAfterCircuitChange();
    }

    function connect(first, second) {
        if (isSimulating) return;
        const connection = normalizeWire(first, second);
        if (!connection) { setStatus('Relie une sortie à une entrée compatible, ou le +5 V / GND à la borne correspondante.', 'error'); return; }
        const availableConnectors = makeModel().connectorMap;
        if (!availableConnectors.has(first) || !availableConnectors.has(second) || !availableConnectors.has(connection.to)) {
            selectedConnector = null;
            setStatus('Une des cartes ou prises de ce branchement n’est plus présente.', 'error');
            return;
        }
        const previous = workspace.wires.find(wire => wire.to === connection.to);
        if (previous) workspace.wires = workspace.wires.filter(wire => wire !== previous);
        const wire = { ...connection, id: `wire-${nextWireNumber++}` };
        workspace.wires.push(wire);
        selectedWire = null;
        selectedConnector = null;
        setStatus(connection.kind === 'power' ? '+5 V raccordé.' : connection.kind === 'ground' ? 'GND raccordé.' : 'Câble de signal branché.', 'success');
        renderAfterCircuitChange();
    }

    function handleTarget(target) {
        if (isSimulating) return;
        if (!target) { selectedConnector = null; renderConnections(); renderScene(); return; }
        if (target.kind === 'switch') { toggleSwitch(target.index); return; }
        if (target.kind === 'card') { toggleCard(target.card); return; }
        if (target.kind === 'wire') {
            selectedWire = selectedWire === target.id ? null : target.id;
            selectedConnector = null;
            renderConnections(); renderScene();
            setStatus(selectedWire ? 'Câble sélectionné. Utilise « Supprimer le câble » pour le retirer.' : 'Sélection du câble annulée.');
            return;
        }
        if (target.kind === 'connector') {
            if (!selectedConnector) {
                selectedConnector = target.id;
                setStatus(`Connecteur ${target.connector.label} sélectionné. Choisis son autre extrémité.`);
                renderScene();
                return;
            }
            if (selectedConnector === target.id) { selectedConnector = null; setStatus('Branchement annulé.'); renderScene(); return; }
            connect(selectedConnector, target.id);
        }
    }

    canvas.addEventListener('pointerdown', event => {
        activePointers.add(event.pointerId);
        if (activePointers.size > 1) touchGesture = true;
        pointerStart = { id: event.pointerId, x: event.clientX, y: event.clientY, button: event.button, moved: touchGesture };
    });
    canvas.addEventListener('pointermove', event => {
        if (touchGesture && activePointers.size > 1) { if (pointerStart) pointerStart.moved = true; return; }
        if (pointerStart?.id === event.pointerId && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 7) pointerStart.moved = true;
    });
    canvas.addEventListener('pointerup', event => {
        activePointers.delete(event.pointerId);
        const start = pointerStart;
        pointerStart = null;
        if (isSimulating) return;
        if (touchGesture) { if (!activePointers.size) touchGesture = false; scheduleCameraSave(); return; }
        if (!start || start.id !== event.pointerId || start.moved || start.button !== 0) { scheduleCameraSave(); return; }
        handleTarget(renderer.pick(event.clientX, event.clientY));
    });
    canvas.addEventListener('pointercancel', event => {
        activePointers.delete(event.pointerId);
        pointerStart = null;
        if (!activePointers.size) touchGesture = false;
        scheduleCameraSave();
    });
    canvas.addEventListener('wheel', scheduleCameraSave, { passive: true });
    $('cmosResetCamera').addEventListener('click', () => { if (isSimulating) return; renderer.camera.reset(); saveWorkspace(); setStatus('Vue du banc recentrée.'); });
    $('cmosDeleteWire').addEventListener('click', () => removeWire());
    $('cmosCancelWire').addEventListener('click', () => { if (isSimulating) return; selectedConnector = null; renderScene(); setStatus('Branchement annulé.'); });
    $('cmosTutorialNext').addEventListener('click', advanceTutorial);
    $('cmosTutorialPrevious').addEventListener('click', () => { if (isSimulating) return; workspace.tutorialIndex = Math.max(0, workspace.tutorialIndex - 1); renderTutorial(); saveWorkspace(); });
    document.querySelectorAll('[data-cmos-card]').forEach(button => button.addEventListener('click', () => toggleCard(button.dataset.cmosCard)));
    $('cmosVerify').addEventListener('click', runVerification);
    $('cmosPrevious').addEventListener('click', () => { if (!isSimulating && level.number > 1) location.href = `game.html?track=cmos&niveau=${level.number - 1}`; });
    $('cmosNext').addEventListener('click', () => { if (!isSimulating && level.number < state.cmosProgress.unlockedLevel && level.number < CMOS_LEVELS.length) location.href = `game.html?track=cmos&niveau=${level.number + 1}`; });
    document.addEventListener('keydown', event => {
        if ((event.key === 'Delete' || event.key === 'Backspace') && selectedWire && document.activeElement?.tagName !== 'SELECT') removeWire();
        if (event.key === 'Escape' && selectedConnector) { selectedConnector = null; renderScene(); setStatus('Branchement annulé.'); }
    });
    window.addEventListener('resize', renderScene);
    window.addEventListener('beforeunload', () => {
        if (saveCameraTimer) clearTimeout(saveCameraTimer);
        if (isSimulating) return;
        workspace.camera = renderer.camera.snapshot();
        saveLevelWorkspace('cmos', level.number, workspace);
    });
    updateCurrentTrack();
    renderAll();
    updateReadout();
    renderTable();
    setStatus('Choisis un connecteur pour commencer un câble.');
}

