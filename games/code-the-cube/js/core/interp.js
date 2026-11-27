export const COLORS = ['vide', 'rouge', 'bleu', 'vert', 'jaune', 'blanc'];
const ALIAS = Object.create(null);
[['rouge', 'red', 'rot'], ['bleu', 'blue', 'blau'], ['vert', 'green', 'grün', 'gruen'], ['jaune', 'yellow', 'gelb'], ['blanc', 'white', 'weiß', 'weiss'], ['vide', 'empty', 'leer']].forEach(a => a.forEach(n => { ALIAS[n] = a[0]; }));
const KW = ['if', 'elif', 'else', 'return', 'and', 'or', 'not'];
const MAXOPS = 600;
class E extends Error { constructor(m, l) { super(m); this.line = l; } }
class RT extends Error { }
const LIM = {};
const TK = /\s*(?:(\d+)|(["“”'‘’])([^"“”'‘’]*)["“”'‘’]|([A-Za-z_]\w*)|(==|!=|<=|>=|[<>+\-*%():]))/y;

function lex(s, ln) {
    const t = []; let pos = 0;
    for (; ;) {
        TK.lastIndex = pos;
        const m = TK.exec(s);
        if (!m) {
            const c = s.slice(pos).trim();
            if (!c) break;
            const h = c[0];
            throw new E(h === '=' ? 'Utilise == pour comparer' : h === '/' ? 'Division non autorisée' : /["“”'‘’]/.test(h) ? 'Guillemet fermant manquant' : 'Caractère non autorisé : ' + h, ln);
        }
        pos = TK.lastIndex;
        if (m[1] !== undefined) t.push(['n', +m[1]]);
        else if (m[3] !== undefined) t.push(['s', m[3]]);
        else if (m[4] !== undefined) t.push([KW.includes(m[4]) ? 'k' : 'i', m[4]]);
        else t.push(['o', m[5]]);
    }
    return t;
}

function parser(T, ln) {
    let p = 0;
    const er = m => new E(m, ln);
    const o = v => T[p] && T[p][0] === 'o' && T[p][1] === v;
    const k = v => T[p] && T[p][0] === 'k' && T[p][1] === v;
    const atom = () => {
        const t = T[p++];
        if (!t) throw er('Expression incomplète');
        if (t[0] === 'n') return t;
        if (t[0] === 's') { const c = ALIAS[t[1].trim().toLowerCase()]; if (!c) throw er('Couleur inconnue : ' + t[1]); return ['s', c]; }
        if (t[0] === 'i') { if (t[1] === 'x' || t[1] === 'y' || t[1] === 'z') return ['v', t[1]]; throw er('Nom inconnu : ' + t[1]); }
        if (t[0] === 'o' && t[1] === '(') { const e = or(); if (!o(')')) throw er('Parenthèse ) manquante'); p++; return e; }
        throw er('Symbole inattendu : ' + t[1]);
    };
    const un = () => { if (o('-')) { p++; return ['u', '-', un()]; } return atom(); };
    const mul = () => { let a = un(); while (o('*') || o('%')) { const op = T[p++][1]; a = ['b', op, a, un()]; } return a; };
    const add = () => { let a = mul(); while (o('+') || o('-')) { const op = T[p++][1]; a = ['b', op, a, mul()]; } return a; };
    const cmp = () => {
        let a = add(); const t = T[p];
        if (t && t[0] === 'o' && ['==', '!=', '<', '>', '<=', '>='].includes(t[1])) { p++; a = ['b', t[1], a, add()]; }
        return a;
    };
    const not = () => { if (k('not')) { p++; return ['u', 'not', not()]; } return cmp(); };
    const and = () => { let a = not(); while (k('and')) { p++; a = ['b', 'and', a, not()]; } return a; };
    const or = () => { let a = and(); while (k('or')) { p++; a = ['b', 'or', a, and()]; } return a; };
    return {
        or, adv: () => { p++; }, done: () => p >= T.length,
        colon: () => {
            if (!o(':')) throw er('Il manque : à la fin');
            p++;
            if (p < T.length) throw er('Rien ne doit suivre :');
        }
    };
}

export function compile(src) {
    try {
        const L = [];
        src.replace(/\r/g, '').split('\n').forEach((s, k) => {
            if (!s.trim()) return;
            if (s.includes('\t')) throw new E('Tabulation interdite', k + 1);
            const ind = s.length - s.trimStart().length;
            if (ind % 4 || ind < 4) throw new E('Indente avec 4 espaces', k + 1);
            L.push({ d: ind / 4, t: lex(s, k + 1), n: k + 1 });
        });
        let i = 0;
        const isKw = (l, w) => l.t[0][0] === 'k' && l.t[0][1] === w;
        const body = (d, ln) => {
            if (!(i < L.length && L[i].d === d + 1)) throw new E('Bloc indenté attendu après :', ln);
            return block(d + 1);
        };
        const block = d => {
            const out = [];
            while (i < L.length && L[i].d === d) out.push(stmt(d));
            if (i < L.length && L[i].d > d) throw new E('Indentation inattendue', L[i].n);
            return out;
        };
        const stmt = d => {
            const l = L[i++], P = parser(l.t, l.n), t = l.t[0];
            if (t[0] !== 'k') throw new E('Ligne non valide (if, elif, else, return)', l.n);
            if (t[1] === 'return') {
                P.adv();
                const e = P.done() ? ['s', 'vide'] : P.or();
                if (!P.done()) throw new E('Symbole inattendu après return', l.n);
                return ['r', e];
            }
            if (t[1] === 'if') {
                const br = []; let els = null;
                P.adv(); const c = P.or(); P.colon(); br.push([c, body(d, l.n)]);
                while (i < L.length && L[i].d === d && isKw(L[i], 'elif')) {
                    const l2 = L[i++], Q = parser(l2.t, l2.n);
                    Q.adv(); const c2 = Q.or(); Q.colon(); br.push([c2, body(d, l2.n)]);
                }
                if (i < L.length && L[i].d === d && isKw(L[i], 'else')) {
                    const l3 = L[i++], Q = parser(l3.t, l3.n);
                    Q.adv(); Q.colon(); els = body(d, l3.n);
                }
                return ['i', br, els];
            }
            throw new E(t[1] === 'elif' || t[1] === 'else' ? t[1] + ' sans if avant' : 'Ligne non valide', l.n);
        };
        const prog = block(1);
        if (i < L.length) throw new E('Indentation incorrecte', L[i].n);
        return { ok: true, prog };
    } catch (e) {
        if (e instanceof E) return { ok: false, msg: e.message, line: e.line };
        throw e;
    }
}

let ops = 0;
function ev(n, V) {
    if (++ops > MAXOPS) throw LIM;
    switch (n[0]) {
        case 'n': case 's': return n[1];
        case 'v': return V[n[1]];
        case 'u': {
            const a = ev(n[2], V);
            if (n[1] === 'not') return !a;
            if (typeof a !== 'number') throw new RT('Calcul impossible sur une couleur');
            return -a;
        }
        default: {
            const op = n[1];
            if (op === 'and') { const a = ev(n[2], V); return a ? ev(n[3], V) : a; }
            if (op === 'or') { const a = ev(n[2], V); return a ? a : ev(n[3], V); }
            const a = ev(n[2], V), b = ev(n[3], V);
            if (op === '==') return a === b;
            if (op === '!=') return a !== b;
            if (typeof a !== 'number' || typeof b !== 'number') throw new RT('Calcul impossible sur une couleur');
            switch (op) {
                case '+': return a + b;
                case '-': return a - b;
                case '*': return a * b;
                case '%': if (!b) throw new RT('Modulo par 0'); return ((a % b) + b) % b;
                case '<': return a < b;
                case '>': return a > b;
                case '<=': return a <= b;
                default: return a >= b;
            }
        }
    }
}
function ex(B, V) {
    for (const s of B) {
        if (s[0] === 'r') {
            const v = ev(s[1], V), c = typeof v === 'string' ? COLORS.indexOf(v) : -1;
            if (c < 0) throw new RT('return doit donner une couleur');
            return c;
        }
        let hit = false;
        for (const [c, b] of s[1]) {
            if (ev(c, V)) { hit = true; const r = ex(b, V); if (r !== undefined) return r; break; }
        }
        if (!hit && s[2]) { const r = ex(s[2], V); if (r !== undefined) return r; }
    }
}

export function runCube(prog, N) {
    const cells = new Uint8Array(N * N * N), V = { x: 0, y: 0, z: 0 };
    let err = null, i = 0;
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
        ops = 0; V.x = x; V.y = y; V.z = z;
        try { const r = ex(prog, V); cells[i] = r === undefined ? 0 : r; }
        catch (e) {
            if (e !== LIM && !(e instanceof RT)) throw e;
            if (!err) err = (e === LIM ? 'Trop d’opérations' : e.message) + ' (case ' + x + ', ' + y + ', ' + z + ')';
        }
    }
    return { cells, err };
}

export function count(src) {
    const l = src.split('\n').map(s => s.trim()).filter(Boolean);
    return l.reduce((a, s) => a + s.length, 0) + Math.max(0, l.length - 1);
}
