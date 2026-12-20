import { createTruthRows } from './logic-levels.js';
import { checkCircuitReadiness, evaluateCircuit } from './logic-engine.js';

const MAX_SIMULATION_INPUTS = 8;

export function simulateTruthTable(components, connections, level) {
    const inputNames = level.inputNames || [];
    if (inputNames.length > MAX_SIMULATION_INPUTS) {
        return { ok: false, rows: [], message: `La simulation est limitée à ${MAX_SIMULATION_INPUTS} entrées.` };
    }
    const ready = checkCircuitReadiness(components, connections, level);
    if (!ready.ok) return { ok: false, rows: [], message: ready.message };

    const specs = level.outputs || [{ name: 'Y', expected: level.expected || [] }];
    const rows = createTruthRows(inputNames);
    const results = rows.map(inputs => {
        const evaluation = evaluateCircuit(components, connections, inputs);
        const outputs = specs.map(spec => {
            const actual = evaluation.outputValues[spec.name];
            const expected = spec.expected[inputs.index];
            return { name: spec.name, expected, actual, ok: actual === expected };
        });
        const row = {
            ...inputs,
            inputs: Object.fromEntries(inputNames.map(name => [name, inputs[name]])),
            outputs,
            key: inputs.key,
            ok: outputs.every(output => output.ok),
            nodeValues: evaluation.nodeValues,
            evaluationOrder: evaluation.evaluationOrder
        };
        if (outputs.length === 1) {
            row.expected = outputs[0].expected;
            row.actual = outputs[0].actual;
        }
        return row;
    });

    const allCorrect = results.every(row => row.ok);
    const incorrect = results.reduce((count, row) => count + row.outputs.filter(output => !output.ok).length, 0);
    return {
        ok: allCorrect,
        rows: results,
        message: allCorrect
            ? `Circuit correct : ${results.length} combinaison(s) et ${specs.length} sortie(s) validées.`
            : `Circuit incorrect : ${incorrect} résultat(s) ne correspondent pas à la table attendue.`
    };
}

export { MAX_SIMULATION_INPUTS };
