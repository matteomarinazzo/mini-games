const CARD_X = { switches: -2.05, gates: 0, leds: 2.05 };
// Même ordre que les sorties des consignes (S est réservé à une entrée).
const LED_NAMES = ['Y', 'Z', 'W', 'X', 'V', 'U', 'T', 'R'];
const point = (x, y, z = 0) => [x, y, z];

export function buildCmosBench(workspace, readout, selectedWire = null, selectedConnector = null) {
    const boxes = [];
    const spheres = [];
    const connectors = [];
    const labels = [];
    const cardAnchors = {};
    const addBox = (x, y, z, w, h, d, color) => boxes.push({ position: [x, y, z], size: [w, h, d], color });
    const addSphere = (x, y, z, radius, color) => spheres.push({ position: [x, y, z], radius, color });
    const addConnector = (id, pos, kind, label, card) => connectors.push({ id, position: pos, kind, label, card });
    const addLabel = (text, pos, type = '') => labels.push({ text, position: pos, type });

    // Plateau, longerons and guides. The interchangeable cards rest flat inside the rails.
    addBox(0, .15, 0, 6.55, .3, 2.85, '#899399');
    addBox(0, .32, 0, 6.3, .12, 2.62, '#263641');
    addBox(0, .42, -1.2, 6.2, .16, .16, '#bec6c8');
    addBox(0, .42, 1.2, 6.2, .16, .16, '#d0d5d5');
    addBox(-1.04, .42, 0, .12, .16, 2.2, '#929da1');
    addBox(1.04, .42, 0, .12, .16, 2.2, '#929da1');
    for (const x of [-2.95, 2.95]) for (const z of [-1.12, 1.12]) {
        addBox(x, .18, z, .28, .43, .28, '#536067');
        addSphere(x, .4, z, .075, '#30383d');
    }
    addBox(0, .39, -1.29, 6.1, .09, .1, '#66747a');
    addBox(0, .39, 1.29, 6.1, .09, .1, '#66747a');

    // The common supply strip sits along the back of the horizontal working surface.
    addBox(-2.57, .58, -1.03, 1.02, .22, .31, '#56636a');
    addBox(-2.57, .7, -1.03, 1.02, .04, .31, '#818d91');
    addLabel('ALIMENTATION · 5 V', [-2.57, .76, -1.03], 'bench-label');
    const supplyVcc = point(-2.84, .73, -1.02);
    const supplyGnd = point(-2.31, .73, -1.02);
    addConnector('bench:vcc', supplyVcc, 'power-source', '+5 V', 'bench');
    addConnector('bench:gnd', supplyGnd, 'ground-source', 'GND', 'bench');
    addSphere(...supplyVcc, .105, '#c9473d');
    addSphere(...supplyGnd, .105, '#26333a');
    addLabel('+5 V', [-2.84, .78, -.84], 'power-label');
    addLabel('GND', [-2.31, .78, -.84], 'ground-label');

    for (const [card, width, color] of [['switches', 1.82, '#285148'], ['gates', 1.94, '#254d45'], ['leds', 1.82, '#285148']]) {
        const x = CARD_X[card];
        const inserted = workspace.cards[card] !== false;
        cardAnchors[card] = [x, .58, .75];
        // Thin horizontal PCB placed directly on the metal support.
        addBox(x, .54, 0, width, .08, 1.78, inserted ? color : '#263640');
        addBox(x, .55, -.84, width - .1, .035, .08, inserted ? '#b4c1b4' : '#536069');
        addBox(x, .55, .84, width - .1, .035, .08, inserted ? '#c29457' : '#536069');
        for (const dx of [-width / 2 + .11, width / 2 - .11]) for (const z of [-.75, .75]) addSphere(x + dx, .58, z, .038, '#b7c0b8');
        addLabel(card === 'switches' ? '8 ENTRÉES' : card === 'gates' ? '6 PORTES' : '8 LED', [x, .63, .72], 'card-label');

        if (!inserted) {
            addLabel('EMPLACEMENT LIBRE', [x, .62, .35], 'insert-hint');
            continue;
        }
        addConnector(`card:${card}:vcc`, point(x - .34, .62, -.69), 'power-input', '+5 V', card);
        addConnector(`card:${card}:gnd`, point(x + .34, .62, -.69), 'ground-input', 'GND', card);
        addSphere(x - .34, .62, -.69, .065, '#a63e37');
        addSphere(x + .34, .62, -.69, .065, '#303940');

        if (card === 'switches') {
            for (let index = 0; index < 8; index += 1) {
                const gx = x - .64 + index * .18;
                const value = workspace.switchValues[index];
                addBox(gx, .59, -.2, .12, .07, .22, '#1a292d');
                addSphere(gx, .65, -.2 + (value ? .055 : -.055), .052, value ? '#e0aa4d' : '#a4adb0');
                addLabel(`${readout.inputNames?.[index] || index + 1}=${value}`, [gx, .71, .04], 'switch-value');
                addConnector(`switch:${index}:out`, point(gx, .62, .39), 'signal-output', `S${index + 1}`, card);
                addSphere(gx, .62, .39, .052, '#50c9d1');
            }
        } else if (card === 'leds') {
            for (let index = 0; index < 8; index += 1) {
                const gx = x - .64 + index * .18;
                const active = readout.leds[index] === 1;
                addBox(gx, .59, -.2, .13, .08, .2, '#202c2f');
                addSphere(gx, .65, -.2, .071, active ? '#ffcc58' : '#63747a');
                addConnector(`led:${index}:in`, point(gx, .62, .39), 'signal-input', `LED ${LED_NAMES[index]}`, card);
                addSphere(gx, .62, .39, .052, '#58d19c');
                addLabel(LED_NAMES[index], [gx, .7, -.43], 'index-label');
            }
        } else {
            for (let index = 0; index < 6; index += 1) {
                const column = index % 3;
                const row = Math.floor(index / 3);
                const gx = x - .62 + column * .62;
                const gz = row === 0 ? -.36 : .37;
                const type = workspace.gateTypes[index];
                addBox(gx, .59, gz, .49, .08, .4, '#17272d');
                addBox(gx, .64, gz, .4, .025, .3, '#556a64');
                const gateOutput = readout.gates[index];
                addSphere(gx + .2, .67, gz, .037, gateOutput === 1 ? '#62d99e' : gateOutput === 0 ? '#62747b' : '#d4ad61');
                addConnector(`gate:${index}:a`, point(gx - .22, .65, gz - .09), 'signal-input', `${index + 1}A`, card);
                addSphere(gx - .22, .65, gz - .09, .036, '#58c9d2');
                addLabel('A', [gx - .32, .69, gz - .09], 'port-label');
                if (type !== 'not') {
                    addConnector(`gate:${index}:b`, point(gx - .22, .65, gz + .09), 'signal-input', `${index + 1}B`, card);
                    addSphere(gx - .22, .65, gz + .09, .036, '#58c9d2');
                    addLabel('B', [gx - .32, .69, gz + .09], 'port-label');
                }
                addConnector(`gate:${index}:y`, point(gx + .22, .65, gz), 'signal-output', `${index + 1}Y`, card);
                addSphere(gx + .22, .65, gz, .036, '#d6aa51');
                addLabel('Y', [gx + .31, .69, gz], 'port-label');
                addLabel(type.toUpperCase(), [gx, .69, gz + .21], 'gate-label');
            }
        }
    }

    const highlighted = connectors.find(connector => connector.id === selectedConnector);
    if (highlighted) addSphere(...highlighted.position, .09, '#6ee6f0');
    const wireTargets = [];
    const cables = [];
    const connectorMap = new Map(connectors.map(connector => [connector.id, connector]));
    workspace.wires.forEach((wire, index) => {
        const from = connectorMap.get(wire.from);
        const to = connectorMap.get(wire.to);
        if (!from || !to) return;
        const value = wire.kind === 'signal' ? readout.values?.get(wire.from) : null;
        const color = wire.kind === 'power' ? '#d64c43' : wire.kind === 'ground' ? '#353d42'
            : value === 1 ? '#54e7f4' : value === 0 ? '#8392a3' : '#46586b';
        cables.push({ start: from.position, end: to.position, color, radius: selectedWire === wire.id ? .052 : .033 });
        const middle = from.position.map((coordinate, axis) => (coordinate + to.position[axis]) / 2 + (axis === 1 ? .14 : 0));
        wireTargets.push({ id: wire.id, kind: 'wire', position: middle });
        if (wire.kind === 'signal') {
            const state = value === 1 ? 'wire-state-one' : value === 0 ? 'wire-state-zero' : 'wire-state-unknown';
            addLabel(value === null || value === undefined ? '—' : String(value), [middle[0], middle[1] + .08, middle[2]], `wire-state ${state}`);
        }
    });
    const targets = connectors.map(connector => ({ id: connector.id, kind: 'connector', position: connector.position, connector }))
        .concat(Array.from({ length: 8 }, (_, index) => workspace.cards.switches ? ({ id: `switch:${index}`, kind: 'switch', position: point(CARD_X.switches - .64 + index * .18, .7, -.2 + (workspace.switchValues[index] ? .055 : -.055)), index }) : null).filter(Boolean))
        .concat(Object.entries(cardAnchors).map(([card, position]) => ({ id: `card:${card}`, kind: 'card', position, card })), wireTargets);
    return { boxes, spheres, cables, targets, labels, connectors, connectorMap };
}

export function signalWireExists(workspace, first, second) {
    return workspace.wires.some(wire => wire.from === first && wire.to === second || wire.from === second && wire.to === first);
}
