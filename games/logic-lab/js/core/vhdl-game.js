import { VHDL_LEVELS, VHDL_CHAPTERS, getVhdlLevel } from './vhdl-levels.js';
import { VHDL_TUTORIALS } from './vhdl-tutorials.js';
import { simulateVhdl } from './vhdl-engine.js';
import { checkVhdlTutorialRequirement, isVhdlEditAllowed } from './vhdl-editor.js';
import { completeLevel, loadGameState, loadLevelWorkspace, saveLevelWorkspace, setCurrentLevel, startCountPlayedTime } from './storage.js';

const $ = id => document.getElementById(id);

export function startVhdlGame() {
    const number = Number(new URLSearchParams(location.search).get('niveau')) || 1;
    const currentLevel = getVhdlLevel(number);
    const state = loadGameState();
    if (!currentLevel || number > state.vhdlProgress.unlockedLevel) {
        location.replace('index.html');
        return;
    }

    const tutorialSteps = currentLevel.tutorial ? VHDL_TUTORIALS[currentLevel.tutorial] || [] : [];
    const tutorialActive = tutorialSteps.length > 0;
    const savedWorkspace = loadLevelWorkspace('vhdl', number);
    const testResults = new Map();
    const simulationWaiters = new Map();
    let tutorialIndex = Number.isInteger(savedWorkspace?.tutorialIndex)
        ? Math.max(0, Math.min(Math.max(tutorialSteps.length - 1, 0), savedWorkspace.tutorialIndex)) : 0;
    let isSimulating = false;
    let simulationRunId = 0;
    let revision = 0;
    let verifiedRevision = -1;
    let lastSimulation = null;

    startCountPlayedTime();
    document.body.classList.add('vhdl-active');
    document.body.classList.toggle('tutorial-active', tutorialActive);
    $('logicLayout').hidden = true;
    $('vhdlLayout').hidden = false;
    $('scoreLabel').textContent = `VHDL · CHAPITRE ${currentLevel.chapter}`;
    $('scoreValue').textContent = `${number} / ${VHDL_LEVELS.length}`;
    $('levelTitle').textContent = currentLevel.name;
    $('levelGoal').textContent = currentLevel.goal;
    $('levelState').textContent = `Niveau ${number} / ${VHDL_LEVELS.length}`;
    $('vhdlChapter').textContent = `PARCOURS VHDL · CHAPITRE ${currentLevel.chapter} · ${VHDL_CHAPTERS[currentLevel.chapter - 1].name}`;
    $('vhdlTitle').textContent = currentLevel.name;
    $('vhdlGoal').textContent = currentLevel.goal;
    $('vhdlLevelState').textContent = `${state.vhdlProgress.completedLevels.length} / ${VHDL_LEVELS.length} terminés`;
    $('vhdlConcept').textContent = currentLevel.goal;
    $('vhdlTip').textContent = tutorialActive
        ? 'Les entrées et sorties sont déjà déclarées dans port (...). Suis le didacticiel pour compléter la logique.'
        : currentLevel.editableRegions.includes('ports')
            ? 'La liste port (...) est à compléter. Déclare les entrées et les sorties demandées, puis écris les affectations après begin.'
            : 'Le fichier est prérempli. Écris les affectations demandées dans la zone située après begin.';
    $('vhdlEditorHelp').textContent = tutorialActive
        ? 'Ports fournis. Entrée reprend l’indentation et Tab ajoute 4 espaces.'
        : currentLevel.editableRegions.includes('ports')
            ? 'Complète les ports et les affectations. Entrée reprend l’indentation ; Tab ajoute 4 espaces.'
            : 'Le squelette est protégé. Entrée reprend l’indentation ; Tab ajoute 4 espaces.';
    if (tutorialActive) {
        const badge = document.createElement('span');
        badge.className = 'vhdl-tutorial-mark';
        badge.textContent = 'DIDACTICIEL';
        $('vhdlTitle').appendChild(badge);
    }
    const migratePristineStarter = Number(savedWorkspace?.version ?? 0) < 4
        && [currentLevel.legacyStarterCode, currentLevel.unfilledStarterCode].includes(savedWorkspace?.code)
        && savedWorkspace?.code !== currentLevel.starterCode;
    let initialCode = migratePristineStarter
        ? currentLevel.starterCode
        : typeof savedWorkspace?.code === 'string' && savedWorkspace.code.length <= 50000
            ? savedWorkspace.code : currentLevel.starterCode;
    if (tutorialActive && Number(savedWorkspace?.version ?? 0) < 4 && !migratePristineStarter) {
        const portClause = /\bport\s*\([\s\S]*?\)\s*;/i;
        const previousPorts = currentLevel.legacyStarterCode.match(portClause)?.[0];
        const emptyPorts = currentLevel.unfilledStarterCode.match(portClause)?.[0];
        const providedPorts = currentLevel.starterCode.match(portClause)?.[0];
        const savedPorts = initialCode.match(portClause)?.[0];
        if (providedPorts && savedPorts && (savedPorts === previousPorts || savedPorts === emptyPorts)) {
            initialCode = initialCode.replace(portClause, providedPorts);
        }
    }
    $('vhdlCode').value = initialCode;
    let acceptedCode = $('vhdlCode').value;
    if (!setCurrentLevel(number, 'vhdl')) $('vhdlOutputReadout').textContent = 'La progression ne peut pas être enregistrée dans le stockage local.';
    configureBooklet();
    renderTruthTable();
    updateCodeView();
    updateTruthTable();
    if (savedWorkspace?.lastVerifiedCode === $('vhdlCode').value) {
        const restored = simulateVhdl($('vhdlCode').value, currentLevel);
        if (restored.ok) {
            lastSimulation = restored;
            verifiedRevision = revision;
            restored.rows.forEach(row => testResults.set(row.key, row));
        }
    }
    if (tutorialActive) showTutorialStep();

    $('vhdlCode').addEventListener('input', () => {
        const editor = $('vhdlCode');
        const candidate = editor.value;
        if (!isVhdlEditAllowed(acceptedCode, candidate, currentLevel.editableRegions)) {
            const selectionStart = editor.selectionStart;
            const selectionEnd = editor.selectionEnd;
            editor.value = acceptedCode;
            editor.setSelectionRange(Math.min(selectionStart, acceptedCode.length), Math.min(selectionEnd, acceptedCode.length));
            setCoachFeedback('Le squelette est protégé. Écris dans la zone modifiable indiquée par le didacticiel.', false);
            updateCodeView();
            return;
        }
        acceptedCode = candidate;
        revision += 1;
        verifiedRevision = -1;
        lastSimulation = null;
        testResults.clear();
        $('vhdlDiagnostics').replaceChildren();
        $('vhdlFeedback').textContent = '';
        $('vhdlFeedback').className = 'vhdl-feedback';
        $('vhdlOutputReadout').textContent = 'Code modifié · vérifie le code pour tester les combinaisons.';
        updateCodeView();
        updateTruthTable();
        updateCoachButton();
        const activeStep = tutorialActive ? tutorialSteps[tutorialIndex] : null;
        if (activeStep?.action === 'edit') {
            const ready = checkVhdlTutorialRequirement(candidate, activeStep.check);
            setCoachFeedback(ready ? '✓ Cette manipulation est reconnue. Tu peux continuer.' : tutorialEditHint(activeStep.check), ready);
        }
        saveWorkspace();
    });
    $('vhdlCode').addEventListener('scroll', syncEditorScroll);
    $('vhdlCode').addEventListener('keydown', handleEditorKeydown);
    $('resetVhdlCode').addEventListener('click', resetCode);
    $('verifyVhdl').addEventListener('click', runSimulation);
    $('coachNext').addEventListener('click', advanceTutorial);
    $('coachPrevious').addEventListener('click', previousTutorialStep);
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
        if (number < VHDL_LEVELS.length) location.href = `game.html?track=vhdl&niveau=${number + 1}`;
    });
    $('vhdlCode').focus();
    window.addEventListener('pagehide', () => {
        cancelSimulation();
        saveWorkspace();
    }, { once: true });
    window.addEventListener('keydown', event => {
        if (event.key === 'Escape' && $('bookOverlay').classList.contains('open')) closeBook();
    });

    function renderTruthTable() {
        const heading = document.createElement('tr');
        currentLevel.inputNames.forEach(name => {
            const cell = document.createElement('th');
            cell.textContent = name;
            heading.appendChild(cell);
        });
        currentLevel.outputs.forEach(output => {
            for (const label of ['attendu', 'obtenu']) {
                const cell = document.createElement('th');
                cell.textContent = `${output.name} ${label}`;
                heading.appendChild(cell);
            }
        });
        $('vhdlTruthHead').replaceChildren(heading);
        const rows = Array.from({ length: 2 ** currentLevel.inputNames.length }, (_, index) => {
            const values = Object.fromEntries(currentLevel.inputNames.map((name, position) => [name, (index >> (currentLevel.inputNames.length - position - 1)) & 1]));
            const row = document.createElement('tr');
            row.className = 'vhdl-truth-row';
            row.dataset.key = currentLevel.inputNames.map(name => values[name]).join('');
            currentLevel.inputNames.forEach(name => {
                const cell = document.createElement('td');
                cell.textContent = String(values[name]);
                row.appendChild(cell);
            });
            currentLevel.outputs.forEach(output => {
                const expected = document.createElement('td');
                expected.className = 'vhdl-expected';
                expected.dataset.output = output.name;
                expected.textContent = String(output.expected[index]);
                const actual = document.createElement('td');
                actual.className = 'vhdl-actual';
                actual.dataset.output = output.name;
                actual.textContent = '—';
                row.append(expected, actual);
            });
            return row;
        });
        $('vhdlTruthRows').replaceChildren(...rows);
    }

    function updateTruthTable(currentKey = '') {
        $('vhdlTruthRows').querySelectorAll('.vhdl-truth-row').forEach(row => {
            row.classList.toggle('current', row.dataset.key === currentKey);
            const result = testResults.get(row.dataset.key);
            row.classList.toggle('test-ok', Boolean(result?.ok));
            row.classList.toggle('test-bad', Boolean(result && !result.ok));
            row.querySelectorAll('.vhdl-actual').forEach(cell => {
                const item = result?.outputs.find(output => output.name === cell.dataset.output);
                cell.textContent = item ? String(item.actual) : result?.error ? '!' : '—';
                if (item) cell.setAttribute('aria-label', item.ok ? 'Résultat correct' : `Attendu ${item.expected}, obtenu ${item.actual}`);
                else cell.removeAttribute('aria-label');
            });
        });
    }

    function updateCodeView() {
        const code = $('vhdlCode').value;
        $('vhdlLineNumbers').textContent = Array.from({ length: code.split('\n').length }, (_, index) => String(index + 1)).join('\n');
        $('vhdlHighlight').innerHTML = highlightVhdl(code);
        syncEditorScroll();
    }

    function saveWorkspace() {
        const code = $('vhdlCode').value;
        const saved = saveLevelWorkspace('vhdl', number, {
            version: 4,
            code,
            tutorialIndex,
            lastVerifiedCode: lastSimulation?.ok && verifiedRevision === revision ? code : null
        });
        if (!saved) $('vhdlOutputReadout').textContent = 'La sauvegarde locale a échoué. Le code reste ouvert dans cette session.';
        return saved;
    }

    function highlightVhdl(code) {
        const tokens = /--[^\r\n]*|'[^'\r\n]*'|<=|\b(?:entity|is|port|in|out|end|architecture|of|begin|signal|library|use|all|when|else|with|select|others)\b|\b(?:and|or|not|nand|nor|xor|xnor)\b|\b(?:std_logic|std_logic_vector)\b/gi;
        let html = '';
        let cursor = 0;
        for (const match of code.matchAll(tokens)) {
            html += escapeHtml(code.slice(cursor, match.index));
            const token = match[0];
            const kind = token.startsWith('--') ? 'comment'
                : token.startsWith("'") ? 'literal'
                    : token === '<=' || /^(and|or|not|nand|nor|xor|xnor)$/i.test(token) ? 'operator'
                        : /^(std_logic|std_logic_vector)$/i.test(token) ? 'type' : 'keyword';
            html += `<span class="vhdl-${kind}">${escapeHtml(token)}</span>`;
            cursor = match.index + token.length;
        }
        html += escapeHtml(code.slice(cursor));
        return `${html}\n`;
    }

    function escapeHtml(value) {
        return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
    }

    function syncEditorScroll() {
        const editor = $('vhdlCode');
        $('vhdlHighlight').scrollTop = editor.scrollTop;
        $('vhdlHighlight').scrollLeft = editor.scrollLeft;
        $('vhdlLineNumbers').scrollTop = editor.scrollTop;
    }

    function handleEditorKeydown(event) {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            runSimulation();
            return;
        }
        if (event.key === 'Enter') {
            event.preventDefault();
            const editor = $('vhdlCode');
            const value = editor.value;
            const start = editor.selectionStart;
            const end = editor.selectionEnd;
            const lineStart = value.lastIndexOf('\n', start - 1) + 1;
            const linePrefix = value.slice(lineStart, start);
            const currentIndent = (linePrefix.match(/^[\t ]*/) || [''])[0].replace(/\t/g, '    ');
            const trimmedLine = linePrefix.trimEnd();
            const closesBlock = /^(?:end(?:\s|;|$)|else\b|elsif\b|\);)/i.test(trimmedLine.trim());
            const effectiveIndent = closesBlock && currentIndent.length >= 4
                ? currentIndent.slice(0, -4)
                : currentIndent;
            const opensBlock = /\b(?:begin|then|else|loop|generate|record)\s*$/i.test(trimmedLine)
                || /^architecture\b.*\bis\s*$/i.test(trimmedLine)
                || /\bport\s*\(\s*$/i.test(trimmedLine)
                || /=>\s*$/i.test(trimmedLine);
            const nextIndent = opensBlock ? `${effectiveIndent}    ` : effectiveIndent;
            editor.setRangeText(`\n${nextIndent}`, start, end, 'end');
            editor.dispatchEvent(new Event('input', { bubbles: true }));
            return;
        }
        if (event.key === 'Tab') {
            event.preventDefault();
            const editor = $('vhdlCode');
            const start = editor.selectionStart;
            const end = editor.selectionEnd;
            editor.setRangeText('    ', start, end, 'end');
            editor.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }

    function resetCode() {
        if (isSimulating) return;
        acceptedCode = currentLevel.starterCode;
        if (tutorialActive) tutorialIndex = 0;
        $('vhdlCode').value = currentLevel.starterCode;
        $('vhdlCode').dispatchEvent(new Event('input', { bubbles: true }));
        if (tutorialActive) showTutorialStep();
        $('vhdlCode').focus();
    }

    function tutorialReady() {
        const step = tutorialSteps[tutorialIndex];
        if (!step) return false;
        if (step.action === 'read') return true;
        if (step.action === 'edit') return checkVhdlTutorialRequirement($('vhdlCode').value, step.check);
        if (['verify', 'finish'].includes(step.action)) return verifiedRevision === revision && Boolean(lastSimulation?.ok);
        return false;
    }

    function tutorialEditHint(check) {
        const hints = {
            entity: 'Vérifie que la ligne contient entity, le nom logic_block, puis is dans cet ordre.',
            ports: 'Dans port (...), vérifie les directions in/out, le type std_logic, les séparateurs ; et la fermeture de liste );.',
            'ports-three-inputs': 'Dans port (...), vérifie A, B et C en entrée, Y en sortie et la fermeture );.',
            'entity-end': 'Ferme le bloc entity avec end entity; : il faut bien le point-virgule final.',
            architecture: 'Vérifie le nom rtl, le rattachement of logic_block, puis is, begin et end architecture;.',
            assignment: 'Vérifie le signal cible à gauche de <=, la source à droite et le point-virgule final.',
            'operator-and': 'Vérifie que l’affectation de Y contient l’opérateur and.',
            'operator-or': 'Vérifie que l’affectation de Y contient l’opérateur or.',
            'parenthesized-mix': 'Vérifie que les deux opérateurs sont présents et qu’un groupe est entouré de parenthèses.',
            'operator-not': 'Vérifie que not précède A dans l’affectation de Y.',
            'uses-three-inputs': 'Vérifie que C est déclaré comme entrée et utilisé dans l’affectation de Y.',
            'operator-nand': 'Vérifie que l’affectation de Y contient nand.',
            'operator-nor': 'Vérifie que l’affectation de Y contient nor.',
            'operator-xor': 'Vérifie que l’affectation de Y contient xor.',
            'operator-xnor': 'Vérifie que l’affectation de Y contient xnor.',
            'signal-declaration': 'Déclare AB comme std_logic entre is et begin.',
            'signal-assignments': 'Vérifie que AB et Y ont chacun leur affectation dans la zone après begin.',
            'intermediate-signal': 'Vérifie la déclaration d’AB, puis ses deux affectations dans la zone après begin.',
            'multiple-output-ports': 'Vérifie A et B comme entrées, SUM et CARRY comme sorties, tous en std_logic.',
            'multiple-outputs': 'Vérifie que SUM et CARRY ont chacun une affectation et un point-virgule.',
            'when-else': 'Vérifie que l’affectation contient when, la condition de SEL, puis else.',
            'with-select': 'Vérifie les mots-clés with, select, when et others ainsi que la ponctuation des branches.'
        };
        return hints[check] || 'Compare ta manipulation avec l’exemple, puis vérifie les noms et la ponctuation.';
    }

    function updateCoachButton() {
        if (!tutorialActive || $('coach').hidden) return;
        const step = tutorialSteps[tutorialIndex];
        const ready = tutorialReady();
        $('coachNext').disabled = !ready || isSimulating;
        $('coachPrevious').hidden = tutorialIndex === 0;
        $('coachPrevious').disabled = isSimulating;
        $('coachNext').textContent = step.action === 'finish' ? 'Terminer le didacticiel' : ready ? 'Continuer' : 'Effectue l’action demandée';
        $('verifyVhdl').disabled = isSimulating || !['verify', 'finish'].includes(step.action);
    }

    function showTutorialStep(clearFeedback = true) {
        const step = tutorialSteps[tutorialIndex];
        if (!step) return;
        $('coach').hidden = false;
        $('coachStep').textContent = `Étape ${tutorialIndex + 1} / ${tutorialSteps.length} · Didacticiel VHDL`;
        $('coachTitle').textContent = step.title;
        $('coachText').textContent = step.text;
        $('coachCode').textContent = step.example || '';
        $('coachCode').hidden = !step.example;
        $('coachPrevious').hidden = tutorialIndex === 0;
        if (clearFeedback) setCoachFeedback('', false);
        document.querySelectorAll('.tutorial-focus').forEach(element => element.classList.remove('tutorial-focus'));
        step.focus.forEach(selector => document.querySelectorAll(selector).forEach(element => element.classList.add('tutorial-focus')));
        $('vhdlTip').textContent = step.action === 'edit'
            ? step.hint || 'Repère la zone modifiable, écris la manipulation demandée, puis continue.'
            : step.action === 'verify' ? 'La progression attend une simulation complète réussie.' : currentLevel.goal;
        updateCoachButton();
    }

    function setCoachFeedback(message, success) {
        const feedback = $('coachFeedback');
        feedback.textContent = message;
        feedback.className = `coach-fb${message ? success ? ' ok' : ' ko' : ''}`;
        updateCoachButton();
    }

    function advanceTutorial() {
        if (!tutorialReady()) return;
        const step = tutorialSteps[tutorialIndex];
        if (step.action === 'finish') {
            completeCurrentLevel();
            return;
        }
        tutorialIndex = Math.min(tutorialSteps.length - 1, tutorialIndex + 1);
        showTutorialStep();
        saveWorkspace();
    }

    function previousTutorialStep() {
        if (isSimulating || tutorialIndex === 0) return;
        tutorialIndex -= 1;
        showTutorialStep();
        saveWorkspace();
    }

    function renderDiagnostics(messages, kind = 'error') {
        const container = $('vhdlDiagnostics');
        container.replaceChildren();
        container.className = `vhdl-diagnostics ${kind}`;
        messages.forEach(message => {
            const line = document.createElement('p');
            line.textContent = message;
            container.appendChild(line);
        });
    }

    function waitForSimulation(milliseconds, runId) {
        return new Promise(resolve => {
            const timer = setTimeout(() => {
                simulationWaiters.delete(timer);
                resolve(runId === simulationRunId);
            }, milliseconds);
            simulationWaiters.set(timer, resolve);
        });
    }

    function setSimulationLocked(locked) {
        isSimulating = locked;
        $('vhdlCode').readOnly = locked;
        $('verifyVhdl').disabled = locked;
        $('resetVhdlCode').disabled = locked;
        $('vhdlEditorState').textContent = locked ? 'SIMULATION' : 'ÉDITION LIBRE';
        updateCoachButton();
    }

    async function runSimulation() {
        if (isSimulating) return;
        const result = simulateVhdl($('vhdlCode').value, currentLevel);
        if (!result.rows.length) {
            lastSimulation = null;
            verifiedRevision = -1;
            testResults.clear();
            renderDiagnostics(result.errors.map(item => `Ligne ${item.line} : ${item.message}`));
            $('vhdlFeedback').textContent = result.message;
            $('vhdlFeedback').className = 'vhdl-feedback error';
            $('vhdlTruthHint').textContent = 'Corriger le code';
            $('vhdlOutputReadout').textContent = 'Le code contient des erreurs.';
            updateTruthTable();
            if (tutorialActive && ['verify', 'finish'].includes(tutorialSteps[tutorialIndex]?.action)) setCoachFeedback('Corrige le code puis relance la vérification.', false);
            return;
        }

        const runId = ++simulationRunId;
        lastSimulation = null;
        verifiedRevision = -1;
        testResults.clear();
        renderDiagnostics([]);
        updateTruthTable();
        setSimulationLocked(true);
        try {
            for (let index = 0; index < result.rows.length; index += 1) {
                if (runId !== simulationRunId) break;
                const row = result.rows[index];
                const inputText = currentLevel.inputNames.map(name => `${name}=${row.inputs[name]}`).join(' · ');
                $('vhdlOutputReadout').textContent = `TEST ${index + 1}/${result.rows.length} · ${inputText}`;
                $('vhdlTruthHint').textContent = `${index + 1} / ${result.rows.length}`;
                updateTruthTable(row.key);
                if (!await waitForSimulation(115, runId)) break;
                testResults.set(row.key, row);
                $('vhdlOutputReadout').textContent = [...currentLevel.outputNames.map(name => `${name}=${row.outputs.find(item => item.name === name)?.actual ?? '?'}`), ...Object.entries(row.intermediates).map(([name, value]) => `${name}=${value}`)].join(' · ');
                updateTruthTable(row.key);
                if (!await waitForSimulation(90, runId)) break;
            }
            if (runId !== simulationRunId) return;
            lastSimulation = result;
            $('vhdlTruthHint').textContent = result.ok ? 'Table validée' : 'Écarts détectés';
            $('vhdlFeedback').textContent = result.message;
            $('vhdlFeedback').className = `vhdl-feedback ${result.ok ? 'success' : 'error'}`;
            if (result.ok) {
                verifiedRevision = revision;
                if (!tutorialActive) completeCurrentLevel();
                else if (['verify', 'finish'].includes(tutorialSteps[tutorialIndex]?.action)) {
                    setCoachFeedback('✓ Toutes les sorties sont correctes pour toutes les combinaisons.', true);
                } else {
                    setCoachFeedback('Le circuit est juste. Continue les étapes du didacticiel.', true);
                }
            } else {
                const firstBad = result.rows.find(row => !row.ok);
                const inputSummary = currentLevel.inputNames.map(name => `${name}=${firstBad.inputs[name]}`).join(', ');
                const outputErrors = firstBad.outputs.filter(item => !item.ok).map(item => `${item.name} attendu ${item.expected}, obtenu ${item.actual}`).join(' ; ');
                renderDiagnostics([`Pour ${inputSummary} : ${outputErrors || firstBad.error || 'résultat incorrect.'}`]);
                if (tutorialActive) setCoachFeedback('Une combinaison ne correspond pas. Corrige le code puis vérifie à nouveau.', false);
            }
            updateCoachButton();
        } finally {
            if (runId === simulationRunId) {
                setSimulationLocked(false);
                saveWorkspace();
            }
        }
    }

    function cancelSimulation() {
        if (!isSimulating) return;
        simulationRunId += 1;
        simulationWaiters.forEach((resolve, timer) => {
            clearTimeout(timer);
            resolve(false);
        });
        simulationWaiters.clear();
        setSimulationLocked(false);
    }

    function completeCurrentLevel() {
        saveWorkspace();
        completeLevel(currentLevel.number, currentLevel.tutorial, 'vhdl');
        document.body.classList.remove('tutorial-active');
        document.querySelectorAll('.tutorial-focus').forEach(element => element.classList.remove('tutorial-focus'));
        $('coach').hidden = true;
        $('completionText').textContent = `${currentLevel.name} : tu as écrit le fichier VHDL et vérifié toutes les sorties pour les ${2 ** currentLevel.inputNames.length} combinaisons.`;
        $('nextLevelButton').hidden = currentLevel.number >= VHDL_LEVELS.length;
        $('completionModal').hidden = false;
        $('levelState').textContent = 'Niveau terminé';
    }

    function configureBooklet() {
        $('bookTitle').textContent = '📖 Livret VHDL';
        const tabLabels = ['Jouer', 'But', 'Syntaxe', 'Exemples'];
        document.querySelectorAll('.book-tab').forEach((tab, index) => { tab.textContent = tabLabels[index]; });
        $('book-jouer').innerHTML = '<ul><li>Écris dans logic_block.vhd. Les mots clés et les numéros de ligne restent visibles dans l’éditeur.</li><li><strong>Vérifier le code</strong> teste les combinaisons une par une et compare les sorties aux attentes du niveau.</li><li>Une affectation concurrente utilise <code>&lt;=</code> et se termine par un point-virgule.</li></ul>';
        $('book-but').innerHTML = '<ul><li><strong>entity</strong> déclare le nom du composant et ses ports.</li><li><strong>architecture</strong> décrit les signaux et leur comportement.</li><li>Un port <strong>in</strong> est une entrée ; un port <strong>out</strong> est une sortie.</li><li>Le niveau est terminé lorsque le code passe chaque combinaison de la table.</li></ul>';
        $('book-portes').innerHTML = '<ul><li><code>and</code>, <code>or</code>, <code>not</code> et leurs variantes NAND/NOR.</li><li><code>xor</code> vaut 1 si les entrées diffèrent ; <code>xnor</code> vaut 1 si elles sont égales.</li><li>Les opérateurs logiques ont le même niveau de priorité : utilise des parenthèses pour préciser le regroupement.</li><li><code>signal AB : std_logic;</code> déclare un signal intermédiaire d’un bit.</li></ul>';
        $('book-exemples').innerHTML = '<ul><li><code>Y &lt;= A and B;</code> affecte une expression à une sortie.</li><li><code>Y &lt;= A when SEL = \'1\' else B;</code> décrit un choix conditionnel.</li><li><code>with SEL select Y &lt;= A when \'0\', B when others;</code> choisit une branche selon SEL.</li><li>Le moteur prend en charge les ports et signaux <code>std_logic</code> à 0/1, les affectations concurrentes, les opérateurs logiques, when/else et with/select.</li></ul>';
    }

    function closeBook() { $('bookOverlay').classList.remove('open'); }
}
