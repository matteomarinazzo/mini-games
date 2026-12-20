import { createVhdlTruthRows } from './vhdl-levels.js';
import { preservesVhdlScaffold } from './vhdl-editor.js';

const LOGICAL_OPERATORS = new Set(['and', 'or', 'nand', 'nor', 'xor', 'xnor']);

function sourceLine(source, offset) {
    return source.slice(0, Math.max(0, offset)).split(/\r?\n/).length;
}

function maskComments(source) {
    return source.replace(/--[^\r\n]*/g, comment => comment.replace(/[^\r\n]/g, ' '));
}

function diagnostic(source, message, offset = 0) {
    return { line: sourceLine(source, offset), message };
}

function findEnd(source, start, keyword) {
    const pattern = keyword === 'entity'
        ? /\bend(?:\s+entity)?(?:\s+[a-z][a-z0-9_]*)?\s*;/ig
        : /\bend(?:\s+architecture)?(?:\s+[a-z][a-z0-9_]*)?\s*;/ig;
    pattern.lastIndex = start;
    return pattern.exec(source);
}

function tokenize(expression, source, offset) {
    const tokens = [];
    const pattern = /\s+|'[^'\r\n]*'|\/=|<=|[=(),]|[a-z_][a-z0-9_]*|./gi;
    let match;
    while ((match = pattern.exec(expression))) {
        const text = match[0];
        if (/^\s+$/.test(text)) continue;
        tokens.push({ text, lower: text.toLowerCase(), offset: offset + match.index });
    }
    return tokens;
}

class ExpressionParser {
    constructor(tokens, source) {
        this.tokens = tokens;
        this.source = source;
        this.index = 0;
    }

    current() { return this.tokens[this.index] || null; }
    take() { return this.tokens[this.index++] || null; }
    accepts(value) {
        if (this.current()?.lower !== value) return false;
        this.index += 1;
        return true;
    }

    fail(message, token = this.current()) {
        throw diagnostic(this.source, message, token?.offset || this.tokens.at(-1)?.offset || 0);
    }

    parse() {
        const ast = this.parseConditional();
        if (this.current()) this.fail(`Élément inattendu « ${this.current().text} » dans l’expression.`);
        return ast;
    }

    parseConditional() {
        const value = this.parseLogical();
        if (!this.accepts('when')) return value;
        const left = this.parseLogical();
        const operator = this.take();
        if (!operator || !['=', '/='].includes(operator.text)) {
            this.fail('Après when, compare un signal à une valeur, par exemple SEL = \'1\'.', operator);
        }
        const right = this.parseLogical();
        if (!this.accepts('else')) this.fail('Une affectation when doit comporter else et une valeur alternative.');
        const alternate = this.parseConditional();
        return { kind: 'conditional', value, condition: { kind: 'compare', operator: operator.text, left, right }, alternate };
    }

    parseLogical() {
        let left = this.parseUnary();
        let firstOperator = null;
        while (LOGICAL_OPERATORS.has(this.current()?.lower)) {
            const operator = this.take();
            if (firstOperator && firstOperator !== operator.lower) {
                this.fail('Place des parenthèses lorsque tu combines des opérateurs logiques différents.', operator);
            }
            firstOperator ||= operator.lower;
            const right = this.parseUnary();
            left = { kind: 'binary', operator: operator.lower, left, right };
        }
        return left;
    }

    parseUnary() {
        if (this.accepts('not')) return { kind: 'not', value: this.parseUnary() };
        return this.parsePrimary();
    }

    parsePrimary() {
        const token = this.take();
        if (!token) this.fail('Expression incomplète : ajoute un signal ou une valeur.');
        if (token.text === '(') {
            const expression = this.parseConditional();
            if (!this.accepts(')')) this.fail('Parenthèse fermante manquante.', token);
            return expression;
        }
        if (token.text === "'0'" || token.text === "'1'") return { kind: 'literal', value: Number(token.text[1]) };
        if (token.text.startsWith("'") && token.text.endsWith("'")) {
            this.fail('Le moteur pédagogique prend en charge uniquement les valeurs std_logic \'0\' et \'1\'.', token);
        }
        if (/^[a-z_][a-z0-9_]*$/i.test(token.text)) return { kind: 'name', name: token.text, offset: token.offset };
        this.fail(`Symbole « ${token.text} » non pris en charge dans une expression logique.`, token);
    }
}

function parseExpression(text, source, offset) {
    return new ExpressionParser(tokenize(text, source, offset), source).parse();
}

function collectNames(ast, names = []) {
    if (!ast) return names;
    if (ast.kind === 'name') names.push(ast);
    else if (ast.kind === 'binary' || ast.kind === 'compare') {
        collectNames(ast.left, names);
        collectNames(ast.right, names);
    } else if (ast.kind === 'not') collectNames(ast.value, names);
    else if (ast.kind === 'conditional') {
        collectNames(ast.value, names);
        collectNames(ast.condition, names);
        collectNames(ast.alternate, names);
    } else if (ast.kind === 'select') {
        names.push({ name: ast.signalName, offset: ast.offset });
        ast.associations.forEach(item => collectNames(item.value, names));
    }
    return names;
}

function validateNames(ast, declared, errors, source) {
    collectNames(ast).forEach(item => {
        if (!declared.has(item.name.toLowerCase())) errors.push(diagnostic(source, `Le signal « ${item.name} » n’est déclaré ni dans les ports ni dans les signaux de l’architecture.`, item.offset));
    });
}

function parsePortDeclarations(text, source, offset, errors) {
    const ports = [];
    const portPattern = /\bport\s*\(([\s\S]*?)\)\s*;?/i;
    const block = portPattern.exec(text);
    if (!block) {
        errors.push(diagnostic(source, 'L’entité doit déclarer ses ports dans une clause port (...);', offset));
        return ports;
    }
    const declarationText = text.replace(portPattern, '').trim();
    if (declarationText) errors.push(diagnostic(source, 'Cette déclaration d’entité n’est pas prise en charge ; vérifie les ports et leur type std_logic.', offset));
    let searchOffset = offset + block.index + block[0].indexOf(block[1]);
    for (const part of block[1].split(';')) {
        const declaration = part.trim();
        if (!declaration) continue;
        const parsed = /^([a-z_][a-z0-9_]*(?:\s*,\s*[a-z_][a-z0-9_]*)*)\s*:\s*(in|out)\s+([a-z_][a-z0-9_]*)$/i.exec(declaration);
        if (!parsed) {
            errors.push(diagnostic(source, `Déclaration de port invalide : « ${declaration} ». Exemple : A : in std_logic.`, searchOffset));
        } else {
            if (parsed[3].toLowerCase() !== 'std_logic') errors.push(diagnostic(source, `Le type « ${parsed[3]} » n’est pas pris en charge ici ; utilise std_logic.`, searchOffset));
            parsed[1].split(',').map(name => name.trim()).forEach(name => ports.push({ name, direction: parsed[2].toLowerCase(), offset: searchOffset }));
        }
        searchOffset += part.length + 1;
    }
    const duplicateNames = ports.map(port => port.name.toLowerCase()).filter((name, index, all) => all.indexOf(name) !== index);
    if (duplicateNames.length) errors.push(diagnostic(source, `Le port « ${duplicateNames[0]} » est déclaré plusieurs fois.`, offset));
    return ports;
}

function parseSignalDeclarations(text, source, offset, errors) {
    const signals = [];
    let remainder = text;
    const pattern = /\bsignal\s+([a-z_][a-z0-9_]*(?:\s*,\s*[a-z_][a-z0-9_]*)*)\s*:\s*([a-z_][a-z0-9_]*)\s*;/ig;
    let match;
    while ((match = pattern.exec(text))) {
        if (match[2].toLowerCase() !== 'std_logic') errors.push(diagnostic(source, `Le type « ${match[2]} » n’est pas pris en charge pour ce signal ; utilise std_logic.`, offset + match.index));
        match[1].split(',').map(name => name.trim()).forEach(name => signals.push({ name, offset: offset + match.index }));
    }
    remainder = remainder.replace(pattern, '').trim();
    if (remainder) errors.push(diagnostic(source, 'Dans la partie déclarative, le moteur prend en charge les déclarations « signal ... : std_logic; ».', offset));
    const duplicateNames = signals.map(signal => signal.name.toLowerCase()).filter((name, index, all) => all.indexOf(name) !== index);
    if (duplicateNames.length) errors.push(diagnostic(source, `Le signal « ${duplicateNames[0]} » est déclaré plusieurs fois.`, offset));
    return signals;
}

function parseSelectAssignment(text, source, offset, errors) {
    const match = /\bwith\s+([a-z_][a-z0-9_]*)\s+select\s+([a-z_][a-z0-9_]*)\s*<=\s*([\s\S]*?);/i.exec(text);
    if (!match) return null;
    const signalName = match[1];
    const target = match[2];
    const associations = [];
    const valueText = match[3];
    let valueOffset = offset + match.index + match[0].indexOf(valueText);
    for (const item of valueText.split(',')) {
        const association = /^\s*([\s\S]+?)\s+when\s+('(?:0|1)'|others)\s*$/i.exec(item);
        if (!association) {
            errors.push(diagnostic(source, 'Une association with select doit suivre la forme « valeur when \'0\' » ou « valeur when others ».', valueOffset));
        } else {
            try {
                associations.push({
                    value: parseExpression(association[1].trim(), source, valueOffset + item.indexOf(association[1])),
                    choice: association[2].toLowerCase() === 'others' ? 'others' : Number(association[2][1]),
                    offset: valueOffset
                });
            } catch (error) { errors.push(error); }
        }
        valueOffset += item.length + 1;
    }
    if (!associations.some(item => item.choice === 'others')) errors.push(diagnostic(source, 'Ajoute une branche when others pour couvrir les autres valeurs.', offset + match.index));
    return { match, target, signalName, associations, ast: { kind: 'select', signalName, associations, offset: offset + match.index } };
}

function parseAssignments(text, source, offset, errors) {
    const assignments = new Map();
    const selected = parseSelectAssignment(text, source, offset, errors);
    let remainder = text;
    if (selected) {
        assignments.set(selected.target.toLowerCase(), { target: selected.target, ast: selected.ast, offset: offset + selected.match.index });
        remainder = remainder.slice(0, selected.match.index) + selected.match[0].replace(/[^\r\n]/g, ' ') + remainder.slice(selected.match.index + selected.match[0].length);
    }
    const assignmentPattern = /\b([a-z_][a-z0-9_]*)\s*<=\s*([\s\S]*?);/ig;
    let match;
    while ((match = assignmentPattern.exec(remainder))) {
        const target = match[1];
        try {
            const expressionOffset = offset + match.index + match[0].indexOf(match[2]);
            const ast = parseExpression(match[2], source, expressionOffset);
            const key = target.toLowerCase();
            if (assignments.has(key)) errors.push(diagnostic(source, `Le signal « ${target} » reçoit plusieurs affectations, ce moteur accepte un seul pilote par signal.`, offset + match.index));
            else assignments.set(key, { target, ast, offset: offset + match.index });
        } catch (error) { errors.push(error); }
    }
    const residue = remainder.replace(assignmentPattern, matchText => matchText.replace(/[^\r\n]/g, ' ')).trim();
    if (residue) {
        const residueOffset = offset + remainder.indexOf(residue);
        const message = /\b(process|case|if|elsif|loop)\b/i.test(residue)
            ? 'Les blocs process/if/case ne sont pas pris en charge ; utilise une affectation concurrente ou when ... else.'
            : 'Instruction non reconnue. Termine chaque affectation de signal par un point-virgule.';
        errors.push(diagnostic(source, message, residueOffset));
    }
    return assignments;
}

export function compileVhdl(source, level) {
    if (!preservesVhdlScaffold(String(source || ''), level)) {
        return { ok: false, errors: [diagnostic(source, 'La structure fournie par le jeu a été modifiée. Restaure le squelette et écris dans les zones prévues.') ] };
    }
    const clean = maskComments(String(source || ''));
    const errors = [];
    const entityMatch = /\bentity\s+([a-z_][a-z0-9_]*)\s+is\b/i.exec(clean);
    if (!entityMatch) return { ok: false, errors: [diagnostic(source, 'Entité manquante. Commence par « entity logic_block is ».')] };
    const entityEnd = findEnd(clean, entityMatch.index + entityMatch[0].length, 'entity');
    if (!entityEnd) return { ok: false, errors: [diagnostic(source, 'L’entité n’est pas terminée. Ajoute « end entity; ».', entityMatch.index)] };
    const entityName = entityMatch[1];
    const entityBodyOffset = entityMatch.index + entityMatch[0].length;
    const ports = parsePortDeclarations(clean.slice(entityBodyOffset, entityEnd.index), source, entityBodyOffset, errors);
    if (entityName.toLowerCase() !== 'logic_block') errors.push(diagnostic(source, 'Dans ce parcours, le nom d’entité attendu est logic_block.', entityMatch.index));

    const expectedPorts = new Map([
        ...(level.inputNames || []).map(name => [name.toLowerCase(), 'in']),
        ...(level.outputNames || []).map(name => [name.toLowerCase(), 'out'])
    ]);
    const actualPorts = new Map(ports.map(port => [port.name.toLowerCase(), port.direction]));
    for (const [name, direction] of expectedPorts) {
        if (actualPorts.get(name) !== direction) errors.push(diagnostic(source, `Le port ${name.toUpperCase()} doit être déclaré en ${direction === 'in' ? 'entrée' : 'sortie'} avec std_logic.`, ports.find(port => port.name.toLowerCase() === name)?.offset || entityBodyOffset));
    }
    for (const port of ports) {
        if (!expectedPorts.has(port.name.toLowerCase())) errors.push(diagnostic(source, `Le port « ${port.name} » ne fait pas partie de l’interface demandée.`, port.offset));
    }

    const architectureStart = /\barchitecture\s+([a-z_][a-z0-9_]*)\s+of\s+([a-z_][a-z0-9_]*)\s+is\b/i.exec(clean.slice(entityEnd.index + entityEnd[0].length));
    if (!architectureStart) return { ok: false, errors: [...errors, diagnostic(source, 'Architecture manquante. Ajoute « architecture rtl of logic_block is ... begin ... end architecture; ».', entityEnd.index + entityEnd[0].length)] };
    const architectureOffset = entityEnd.index + entityEnd[0].length + architectureStart.index;
    const architectureBodyStart = architectureOffset + architectureStart[0].length;
    const architectureEnd = findEnd(clean, architectureBodyStart, 'architecture');
    if (!architectureEnd) return { ok: false, errors: [...errors, diagnostic(source, 'L’architecture n’est pas terminée. Ajoute « end architecture; ».', architectureOffset)] };
    if (architectureStart[2].toLowerCase() !== entityName.toLowerCase()) errors.push(diagnostic(source, `Cette architecture doit être écrite « of ${entityName} ».`, architectureOffset));

    const architectureRegion = clean.slice(architectureBodyStart, architectureEnd.index);
    const beginMatch = /\bbegin\b/i.exec(architectureRegion);
    if (!beginMatch) return { ok: false, errors: [...errors, diagnostic(source, 'Il manque begin avant les affectations de signaux.', architectureBodyStart)] };
    const declarationsText = architectureRegion.slice(0, beginMatch.index);
    const declarationsOffset = architectureBodyStart;
    const signals = parseSignalDeclarations(declarationsText, source, declarationsOffset, errors);
    const statementOffset = architectureBodyStart + beginMatch.index + beginMatch[0].length;
    const statementsText = architectureRegion.slice(beginMatch.index + beginMatch[0].length);
    const assignments = parseAssignments(statementsText, source, statementOffset, errors);

    const declared = new Map([
        ...ports.map(port => [port.name.toLowerCase(), port]),
        ...signals.map(signal => [signal.name.toLowerCase(), signal])
    ]);
    assignments.forEach((assignment, key) => {
        if (!declared.has(key)) errors.push(diagnostic(source, `Déclare le signal « ${assignment.target} » avant de lui affecter une valeur.`, assignment.offset));
        const targetPort = ports.find(port => port.name.toLowerCase() === key);
        if (targetPort?.direction === 'in') errors.push(diagnostic(source, `L’entrée « ${assignment.target} » ne peut pas être la cible d’une affectation.`, assignment.offset));
        validateNames(assignment.ast, new Set(declared.keys()), errors, source);
    });
    for (const outputName of level.outputNames || []) {
        if (!assignments.has(outputName.toLowerCase())) errors.push(diagnostic(source, `La sortie ${outputName} ne reçoit aucune affectation.`, architectureOffset));
    }

    const prefix = clean.slice(0, entityMatch.index).replace(/\b(?:library\s+[a-z_][a-z0-9_]*|use\s+[a-z_][a-z0-9_.]*)\s*;/ig, '').trim();
    if (prefix) errors.push(diagnostic(source, 'Contenu inattendu avant l’entité. Les clauses library/use ne sont pas nécessaires dans ce laboratoire.', 0));
    const suffix = clean.slice(architectureEnd.index + architectureEnd[0].length).trim();
    if (suffix) errors.push(diagnostic(source, 'Contenu inattendu après end architecture.', architectureEnd.index + architectureEnd[0].length));

    if (errors.length) return { ok: false, errors, entityName, ports, signals };
    return {
        ok: true,
        errors: [],
        program: {
            entityName,
            ports,
            signals,
            assignments,
            inputs: ports.filter(port => port.direction === 'in').map(port => port.name),
            outputs: ports.filter(port => port.direction === 'out').map(port => port.name)
        }
    };
}

function evaluateAst(ast, readSignal) {
    if (ast.kind === 'literal') return ast.value;
    if (ast.kind === 'name') return readSignal(ast.name);
    if (ast.kind === 'not') return Number(!evaluateAst(ast.value, readSignal));
    if (ast.kind === 'binary') {
        const left = evaluateAst(ast.left, readSignal);
        const right = evaluateAst(ast.right, readSignal);
        switch (ast.operator) {
            case 'and': return Number(left === 1 && right === 1);
            case 'or': return Number(left === 1 || right === 1);
            case 'nand': return Number(!(left === 1 && right === 1));
            case 'nor': return Number(!(left === 1 || right === 1));
            case 'xor': return Number(left !== right);
            case 'xnor': return Number(left === right);
            default: throw new Error(`Opérateur logique non pris en charge : ${ast.operator}.`);
        }
    }
    if (ast.kind === 'compare') {
        const left = evaluateAst(ast.left, readSignal);
        const right = evaluateAst(ast.right, readSignal);
        return ast.operator === '=' ? left === right : left !== right;
    }
    if (ast.kind === 'conditional') return evaluateAst(ast.condition, readSignal) ? evaluateAst(ast.value, readSignal) : evaluateAst(ast.alternate, readSignal);
    if (ast.kind === 'select') {
        const selected = readSignal(ast.signalName);
        const match = ast.associations.find(item => item.choice === selected) || ast.associations.find(item => item.choice === 'others');
        if (!match) throw new Error(`Aucune branche with select ne correspond à ${ast.signalName}.`);
        return evaluateAst(match.value, readSignal);
    }
    throw new Error('Expression VHDL inconnue.');
}

export function evaluateVhdl(program, inputValues) {
    const assignments = program.assignments;
    const inputs = new Map(Object.entries(inputValues).map(([name, value]) => [name.toLowerCase(), value]));
    const cache = new Map(inputs);
    const evaluating = new Set();
    function readSignal(name) {
        const key = name.toLowerCase();
        if (cache.has(key)) return cache.get(key);
        if (evaluating.has(key)) throw new Error(`Boucle détectée dans les affectations du signal ${name}.`);
        const assignment = assignments.get(key);
        if (!assignment) throw new Error(`Le signal ${name} ne reçoit aucune valeur.`);
        evaluating.add(key);
        try {
            const value = assignment.ast.kind === 'select' && !inputs.has(assignment.ast.signalName.toLowerCase())
                ? evaluateAst(assignment.ast, readSignal)
                : evaluateAst(assignment.ast, readSignal);
            cache.set(key, value);
            return value;
        } finally { evaluating.delete(key); }
    }
    const outputs = Object.fromEntries(program.outputs.map(name => [name, readSignal(name)]));
    const intermediates = Object.fromEntries(program.signals.map(signal => [signal.name, readSignal(signal.name)]));
    return { outputs, intermediates };
}

export function simulateVhdl(source, level) {
    const compilation = compileVhdl(source, level);
    if (!compilation.ok) return { ok: false, rows: [], errors: compilation.errors, message: compilation.errors.map(item => `Ligne ${item.line} : ${item.message}`).join(' ') };
    const truthRows = createVhdlTruthRows(level.inputNames);
    const rows = [];
    for (const inputRow of truthRows) {
        try {
            const evaluation = evaluateVhdl(compilation.program, inputRow);
            const outputs = level.outputs.map(spec => {
                const actual = evaluation.outputs[spec.name];
                const expected = spec.expected[inputRow.index];
                return { name: spec.name, actual, expected, ok: actual === expected };
            });
            rows.push({ ...inputRow, inputs: Object.fromEntries(level.inputNames.map(name => [name, inputRow[name]])), outputs, intermediates: evaluation.intermediates, ok: outputs.every(item => item.ok), error: null });
        } catch (error) {
            rows.push({ ...inputRow, inputs: Object.fromEntries(level.inputNames.map(name => [name, inputRow[name]])), outputs: [], intermediates: {}, ok: false, error: error.message });
        }
    }
    const ok = rows.length === truthRows.length && rows.every(row => row.ok);
    const incorrect = rows.reduce((count, row) => count + (row.outputs.length ? row.outputs.filter(item => !item.ok).length : 1), 0);
    return { ok, rows, errors: [], program: compilation.program, message: ok
        ? `Code correct : ${rows.length} combinaison(s) et ${level.outputs.length} sortie(s) validées.`
        : `Code incorrect : ${incorrect} résultat(s) à corriger dans la table de vérité.` };
}
