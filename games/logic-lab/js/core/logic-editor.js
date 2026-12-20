import { evaluateCircuit, gateInputPorts, OUTPUT_TYPES } from './logic-engine.js';
import { GATE_TYPES } from './logic-levels.js';

const CANVAS_WIDTH = 1000;
const CANVAS_HEIGHT = 620;

export function createCircuitEditor({
    board,
    nodesLayer,
    wireGroup,
    wirePreview,
    outputZone,
    getAllComponents,
    getComponents,
    getConnections,
    getInputValues,
    getSimulationNodeValues = () => null,
    getRequiredOutputCount = () => 1,
    getInteractionLocked = () => false,
    getSelectedNodeId,
    getSelectedTool,
    getConnectionStart,
    onSelectNode,
    onToggleInput,
    onPortClick,
    onMoved,
    onMoveEnd = () => {},
    onToolState
}) {
    let drag = null;
    let previewPoint = null;

    function render() {
        nodesLayer.replaceChildren();
        getAllComponents().forEach(component => nodesLayer.appendChild(createNode(component)));
        nodesLayer.querySelectorAll('.circuit-node').forEach(node => {
            node.classList.toggle('selected', node.dataset.nodeId === getSelectedNodeId());
        });
        outputZone.hidden = getComponents().filter(component => OUTPUT_TYPES.includes(component.type)).length >= getRequiredOutputCount();
        onToolState();
        drawWires();
    }

    function createNode(component) {
        const root = document.createElement('div');
        root.className = `circuit-node ${component.type === 'input' ? 'fixed-node input-node' : OUTPUT_TYPES.includes(component.type) ? `output-node ${component.type === 'led' ? 'led-node' : ''}` : 'gate-node'}`;
        root.dataset.nodeId = component.id;
        if (component.type === 'input') {
            root.dataset.tutorial = `input-${component.name.toLowerCase()}`;
            root.dataset.value = String(getInputValues()[component.name]);
            root.innerHTML = `<button type="button" class="input-state" aria-label="Basculer l’entrée ${component.name}"><span class="node-name">INPUT ${component.name}</span><strong>${getInputValues()[component.name]}</strong><small>Cliquer pour basculer</small></button>`;
            root.querySelector('.input-state').addEventListener('click', () => onToggleInput(component.name));
            root.appendChild(makePort(component, 'out', 'SORTIE'));
        } else if (OUTPUT_TYPES.includes(component.type)) {
            root.dataset.value = '?';
            root.innerHTML = component.type === 'led'
                ? `<span class="led-indicator"></span><span class="led-caption">${component.name || 'Y'} · LED</span><strong class="output-value">?</strong>`
                : `<span class="output-indicator">OUT</span><span class="led-caption">${component.name || 'Y'} · OUTPUT</span><strong class="output-value">?</strong>`;
            root.appendChild(makePort(component, 'in', `ENTRÉE ${component.name || 'Y'}`));
        } else {
            root.dataset.value = '?';
            root.innerHTML = `<span class="node-name">${component.type.toUpperCase()}</span><svg class="gate-svg" viewBox="0 0 100 70" aria-hidden="true">${gateShape(component.type)}</svg><span class="gate-value" data-gate-value>?</span>`;
            gateInputPorts(component.type).forEach((port, index) => root.appendChild(makePort(component, port, `ENTRÉE ${index + 1}`)));
            root.appendChild(makePort(component, 'out', 'SORTIE'));
        }
        root.style.left = `${component.x / 10}%`;
        root.style.top = `${component.y / 6.2}%`;
        root.addEventListener('pointerdown', event => startDrag(event, component, root));
        root.addEventListener('pointermove', event => moveDrag(event, component, root));
        root.addEventListener('pointerup', endDrag);
        root.addEventListener('pointercancel', endDrag);
        return root;
    }

    function makePort(component, port, label) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `port ${port}`;
        button.dataset.nodeId = component.id;
        button.dataset.port = port;
        button.dataset.direction = port === 'out' ? 'out' : 'in';
        button.setAttribute('aria-label', `${label} de ${component.type === 'input' ? `l’entrée ${component.name}` : component.type.toUpperCase()}`);
        button.title = `${label} · cliquer pour connecter`;
        button.addEventListener('click', event => {
            event.stopPropagation();
            onPortClick(component, port, event);
        });
        return button;
    }

    function startDrag(event, component, element) {
        if (getInteractionLocked() || event.target.closest('.port, .input-state')) return;
        onSelectNode(component.fixed ? null : component.id);
        if (component.fixed || event.button !== 0) return;
        drag = {
            id: component.id,
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            originX: component.x,
            originY: component.y
        };
        element.setPointerCapture(event.pointerId);
        event.preventDefault();
    }

    function moveDrag(event, component, element) {
        if (getInteractionLocked() || !drag || drag.id !== component.id || drag.pointerId !== event.pointerId) return;
        const rect = board.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dx = (event.clientX - drag.startX) / rect.width * CANVAS_WIDTH;
        const dy = (event.clientY - drag.startY) / rect.height * CANVAS_HEIGHT;
        component.x = clamp(Math.round((drag.originX + dx) / 20) * 20, 70, 930);
        component.y = clamp(Math.round((drag.originY + dy) / 20) * 20, 55, 565);
        element.style.left = `${component.x / 10}%`;
        element.style.top = `${component.y / 6.2}%`;
        drawWires();
        onMoved();
    }

    function endDrag(event) {
        if (!drag || drag.pointerId !== event.pointerId) return;
        drag = null;
        onMoveEnd();
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function boardPoint(clientX, clientY) {
        const rect = board.getBoundingClientRect();
        if (!rect.width || !rect.height) return { x: 0, y: 0 };
        return {
            x: (clientX - rect.left) / rect.width * CANVAS_WIDTH,
            y: (clientY - rect.top) / rect.height * CANVAS_HEIGHT
        };
    }

    function portPoint(nodeId, port) {
        const element = nodesLayer.querySelector(`.port[data-node-id="${nodeId}"][data-port="${port}"]`);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        return boardPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    }

    function wirePath(start, end) {
        const bend = Math.max(42, Math.abs(end.x - start.x) * .42);
        return `M ${start.x} ${start.y} C ${start.x + bend} ${start.y}, ${end.x - bend} ${end.y}, ${end.x} ${end.y}`;
    }

    function drawWires() {
        wireGroup.replaceChildren();
        getConnections().forEach(connection => {
            const start = portPoint(connection.fromNode, connection.fromPort);
            const end = portPoint(connection.toNode, connection.toPort);
            if (!start || !end) return;
            const d = wirePath(start, end);
            const visible = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            visible.setAttribute('d', d);
            visible.setAttribute('class', 'wire-visible');
            visible.dataset.fromNode = connection.fromNode;
            const hit = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            hit.setAttribute('d', d);
            hit.setAttribute('class', 'wire-hit');
            hit.dataset.connection = connection.id;
            wireGroup.append(visible, hit);
        });
        const start = getConnectionStart();
        if (start && previewPoint) {
            const point = portPoint(start.fromNode, start.fromPort);
            if (point) {
                wirePreview.setAttribute('d', wirePath(point, previewPoint));
                wirePreview.hidden = false;
            }
        } else {
            wirePreview.hidden = true;
        }
        const result = evaluateCircuit(getAllComponents(), getConnections(), getInputValues());
        const simulationValues = getSimulationNodeValues();
        const nodeValues = simulationValues || result.nodeValues;
        wireGroup.querySelectorAll('.wire-visible').forEach(path => {
            const value = nodeValues[path.dataset.fromNode] ?? null;
            path.dataset.value = value === null ? 'unknown' : String(value);
            path.classList.toggle('active', value === 1);
            path.classList.toggle('signal-one', value === 1);
            path.classList.toggle('signal-zero', value === 0);
            path.classList.toggle('signal-unknown', value === null);
        });
    }

    function setPreviewPoint(clientX, clientY) {
        previewPoint = boardPoint(clientX, clientY);
        const start = getConnectionStart();
        if (!start) return;
        const point = portPoint(start.fromNode, start.fromPort);
        if (!point) return;
        wirePreview.setAttribute('d', wirePath(point, previewPoint));
        wirePreview.hidden = false;
    }

    board.addEventListener('pointermove', event => {
        if (getConnectionStart()) setPreviewPoint(event.clientX, event.clientY);
    });
    window.addEventListener('resize', drawWires);
    if ('ResizeObserver' in window) new ResizeObserver(drawWires).observe(board);

    return { render, drawWires, setPreviewPoint };
}

function gateShape(type) {
    const andShape = '<path d="M12 8H44A27 27 0 0 1 44 62H12Z"/>';
    const orShape = '<path d="M10 8Q31 35 10 62Q51 62 90 35Q51 8 10 8Z"/>';
    const notShape = '<path d="M12 8 72 35 12 62Z"/><circle cx="80" cy="35" r="7"/>';
    const xorExtra = '<path class="xor-extra" d="M2 8Q23 35 2 62"/>';
    const andBubble = '<circle class="gate-bubble" cx="82" cy="35" r="6"/>';
    const orBubble = '<circle class="gate-bubble" cx="96" cy="35" r="6"/>';
    if (type === 'not') return notShape;
    if (type === 'and') return andShape;
    if (type === 'nand') return `${andShape}${andBubble}`;
    if (type === 'or') return orShape;
    if (type === 'nor') return `${orShape}${orBubble}`;
    if (type === 'xor') return `${xorExtra}${orShape}`;
    if (type === 'xnor') return `${xorExtra}${orShape}${orBubble}`;
    return GATE_TYPES.includes(type) ? andShape : '';
}
