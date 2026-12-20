function maskComments(source) {
    return source.replace(/--[^\r\n]*/g, comment => comment.replace(/[^\r\n]/g, ' '));
}

function findRegion(source, name) {
    const searchable = maskComments(source);
    if (name === 'ports') {
        const open = /\bport\s*\(/i.exec(searchable);
        if (!open) return null;
        const start = open.index + open[0].length;
        const close = /\)\s*;/g;
        close.lastIndex = start;
        const match = close.exec(searchable);
        return match ? { start, end: match.index } : null;
    }
    if (name === 'declarations') {
        const architecture = /\barchitecture\s+[a-z][a-z0-9_]*\s+of\s+[a-z][a-z0-9_]*\s+is\b/i.exec(searchable);
        if (!architecture) return null;
        const begin = /\bbegin\b/ig;
        begin.lastIndex = architecture.index + architecture[0].length;
        const match = begin.exec(searchable);
        return match ? { start: architecture.index + architecture[0].length, end: match.index } : null;
    }
    if (name === 'body') {
        const begin = /\bbegin\b[\t ]*\r?\n/i.exec(searchable);
        if (!begin) return null;
        const end = /\bend\s+architecture\b/ig;
        end.lastIndex = begin.index + begin[0].length;
        const match = end.exec(searchable);
        return match ? { start: begin.index + begin[0].length, end: match.index } : null;
    }
    return null;
}

export function getVhdlEditableRanges(source, editableRegions = ['body']) {
    if (editableRegions.includes('all')) return [{ start: 0, end: source.length }];
    const ranges = editableRegions.map(name => findRegion(source, name));
    if (ranges.some(range => !range)) return null;
    return ranges.sort((left, right) => left.start - right.start);
}

function findEditDelta(previous, next) {
    let start = 0;
    while (start < previous.length && start < next.length && previous[start] === next[start]) start += 1;
    let suffix = 0;
    while (suffix < previous.length - start && suffix < next.length - start
        && previous[previous.length - suffix - 1] === next[next.length - suffix - 1]) suffix += 1;
    return { start, previousEnd: previous.length - suffix };
}

export function isVhdlEditAllowed(previous, next, editableRegions = ['body']) {
    if (previous === next || editableRegions.includes('all')) return true;
    const ranges = getVhdlEditableRanges(previous, editableRegions);
    if (!ranges) return false;
    const change = findEditDelta(previous, next);
    return ranges.some(range => change.start >= range.start && change.previousEnd <= range.end);
}

export function checkVhdlTutorialRequirement(source, check) {
    const code = String(source || '').replace(/--[^\r\n]*/g, '');
    const test = pattern => pattern.test(code);
    switch (check) {
        case 'entity': return test(/\bentity\s+logic_block\s+is\b/i);
        case 'ports': {
            const clause = /\bport\s*\(([\s\S]*?)\)\s*;/i.exec(code);
            return Boolean(clause && /\bA\s*:\s*in\s+std_logic\b/i.test(clause[1]) && /\bY\s*:\s*out\s+std_logic\b/i.test(clause[1]));
        }
        case 'ports-three-inputs': {
            const clause = /\bport\s*\(([\s\S]*?)\)\s*;/i.exec(code);
            return Boolean(clause
                && ['A', 'B', 'C'].every(name => new RegExp(`\\b${name}\\s*:\\s*in\\s+std_logic\\b`, 'i').test(clause[1]))
                && /\bY\s*:\s*out\s+std_logic\b/i.test(clause[1]));
        }
        case 'entity-end': return test(/\bend\s+entity\s*;/i);
        case 'architecture': return test(/\barchitecture\s+rtl\s+of\s+logic_block\s+is\b/i) && test(/\bbegin\b/i) && test(/\bend\s+architecture\s*;/i);
        case 'assignment': return test(/\bY\s*<=\s*A\s*;/i);
        case 'operator-and': return test(/\bY\s*<=\s*[^;]*\band\b[^;]*;/i);
        case 'operator-or': return test(/\bY\s*<=\s*[^;]*\bor\b[^;]*;/i);
        case 'parenthesized-mix': return test(/\band\b/i) && test(/\bor\b/i) && test(/\([^()]*\b(?:and|or)\b[^()]*\)/i);
        case 'operator-not': return test(/\bY\s*<=\s*not\s+A\s*;/i);
        case 'uses-three-inputs': return test(/\bC\s*:\s*in\s+std_logic\b/i) && test(/\bY\s*<=\s*[^;]*\bC\b[^;]*;/i);
        case 'operator-nand': return test(/\bY\s*<=\s*[^;]*\bnand\b[^;]*;/i);
        case 'operator-nor': return test(/\bY\s*<=\s*[^;]*\bnor\b[^;]*;/i);
        case 'operator-xor': return test(/\bY\s*<=\s*[^;]*\bxor\b[^;]*;/i);
        case 'operator-xnor': return test(/\bY\s*<=\s*[^;]*\bxnor\b[^;]*;/i);
        case 'signal-declaration': return test(/\bsignal\s+AB\s*:\s*std_logic\s*;/i);
        case 'signal-assignments': return test(/\bAB\s*<=\s*A\s+and\s+B\s*;/i) && test(/\bY\s*<=\s*AB\s+or\s+C\s*;/i);
        case 'intermediate-signal': return test(/\bsignal\s+AB\s*:\s*std_logic\s*;/i) && test(/\bAB\s*<=\s*A\s+and\s+B\s*;/i) && test(/\bY\s*<=\s*AB\s+or\s+C\s*;/i);
        case 'multiple-output-ports': return test(/\bA\s*:\s*in\s+std_logic\b/i) && test(/\bB\s*:\s*in\s+std_logic\b/i) && test(/\bSUM\s*:\s*out\s+std_logic\b/i) && test(/\bCARRY\s*:\s*out\s+std_logic\b/i);
        case 'multiple-outputs': return test(/\bSUM\s*<=\s*A\s+xor\s+B\s*;/i) && test(/\bCARRY\s*<=\s*A\s+and\s+B\s*;/i);
        case 'when-else': return test(/\bY\s*<=\s*A\s+when\s+SEL\s*=\s*'1'\s+else\s+B\s*;/i);
        case 'with-select': return test(/\bwith\s+SEL\s+select\s+Y\s*<=\s*A\s+when\s+'0'\s*,\s*B\s+when\s+others\s*;/i);
        default: return false;
    }
}

export function preservesVhdlScaffold(source, level) {
    const template = level?.starterCode;
    const regions = level?.editableRegions || ['body'];
    if (typeof template !== 'string' || regions.includes('all')) return true;
    const expectedRanges = getVhdlEditableRanges(template, regions);
    const actualRanges = getVhdlEditableRanges(source, regions);
    if (!expectedRanges || !actualRanges || expectedRanges.length !== actualRanges.length) return false;

    let expectedStart = 0;
    let actualStart = 0;
    for (let index = 0; index < expectedRanges.length; index += 1) {
        const expectedRange = expectedRanges[index];
        const actualRange = actualRanges[index];
        if (template.slice(expectedStart, expectedRange.start) !== source.slice(actualStart, actualRange.start)) return false;
        expectedStart = expectedRange.end;
        actualStart = actualRange.end;
    }
    return template.slice(expectedStart) === source.slice(actualStart);
}
