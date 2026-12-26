// NeuroDrive – brain.js : réseau neuronal à propagation avant et algorithme génétique. Ne connaît ni les voitures ni le circuit.
import { VERSION, PROFILES, layersFor, RAY_SETS, HIDDEN_SETS } from './config.js';
import { tanh } from './math.js';

export const weightCount = (layers) => { let n = 0; for (let l = 1; l < layers.length; l++) n += (layers[l - 1] + 1) * layers[l]; return n; };

/** Cerveau = couches + un seul Float32Array (pour chaque neurone : ses poids puis son biais). Couches cachées en tanh ; sorties en tanh, ramenées à 0–1 pour les pédales. */
export class Brain {
    constructor(layers, weights) { this.layers = layers; this.w = weights || new Float32Array(weightCount(layers)); this.act = null; }
    static random(layers, rng) {
        const b = new Brain(layers); let k = 0;
        for (let l = 1; l < layers.length; l++) { const g = 1.35 / Math.sqrt(layers[l - 1]); for (let n = 0; n < layers[l]; n++) { for (let j = 0; j < layers[l - 1]; j++) b.w[k++] = rng.gauss() * g; b.w[k++] = rng.gauss() * .35; } }
        return b;
    }
    clone() { return new Brain(this.layers, this.w.slice()); }
    /** @returns {Float64Array} sorties brutes entre -1 et 1. */
    run(input, at = 0) {
        const L = this.layers, w = this.w, act = this.act || (this.act = L.map((n) => new Float64Array(n)));
        const a0 = act[0]; for (let j = 0; j < L[0]; j++) a0[j] = input[at + j];
        for (let l = 1, k = 0; l < L.length; l++) { const a = act[l - 1], b = act[l], m = L[l - 1]; for (let n = 0; n < L[l]; n++) { let s = 0; for (let j = 0; j < m; j++) s += a[j] * w[k++]; b[n] = tanh(s + w[k++]); } }
        return act[L.length - 1];
    }
    valid() { if (this.w.length !== weightCount(this.layers)) return false; for (const v of this.w) if (!Number.isFinite(v) || Math.abs(v) > 60) return false; return true; }
    toJSON() { return { v: VERSION.net, layers: this.layers, w: packWeights(this.w) }; }
    /** Reconstruit un cerveau en vérifiant format, dimensions et valeurs ; lève une erreur explicite sinon. */
    static fromJSON(o) {
        if (!o || o.v !== VERSION.net) throw new Error('net-version');
        if (!validLayers(o.layers)) throw new Error('net-layers');
        const w = typeof o.w === 'string' ? unpackWeights(o.w) : o.w instanceof Float32Array ? o.w.slice() : null;
        if (!w || w.length !== weightCount(o.layers)) throw new Error('net-size');
        const b = new Brain(o.layers.slice(), w); if (!b.valid()) throw new Error('net-values');
        return b;
    }
}
export function validLayers(l) {
    if (!Array.isArray(l)) return false;
    for (const r of Object.keys(RAY_SETS)) for (const h of Object.keys(HIDDEN_SETS)) if (layersFor(+r, h).join() === l.join()) return true;
    return false;
}
/** Compare deux architectures. Renvoie null si un cerveau peut passer de l'une à l'autre, sinon la première différence : 'inputs' (capteurs) ou 'hidden' (neurones). */
export function mismatch(a, b) { return a.join() === b.join() ? null : a[0] !== b[0] ? 'inputs' : 'hidden'; }
export function packWeights(w) { const u = new Uint8Array(w.buffer, w.byteOffset, w.byteLength); let s = ''; for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode(...u.subarray(i, i + 4096)); return btoa(s); }
export function unpackWeights(s) { const b = atob(s); if (b.length % 4) throw new Error('net-size'); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Float32Array(u.buffer); }

/** Écart moyen entre deux cerveaux, rapporté à l'amplitude de leurs poids : 0 = identiques, environ 1 = sans rapport. */
export function distance(a, b) { let d = 0, s = 0; for (let i = 0; i < a.w.length; i++) { const e = a.w[i] - b.w[i]; d += e * e; s += a.w[i] * a.w[i] + b.w[i] * b.w[i]; } return s ? Math.sqrt(d / s) : 0; }
export function diversity(pop) { const n = pop.length; if (n < 2) return 0; let s = 0, c = 0; const jump = Math.max(1, Math.floor(n / 14)); for (let i = 0; i < n; i += jump) for (let j = i + jump; j < n; j += jump) { s += distance(pop[i], pop[j]); c++; } return c ? s / c : distance(pop[0], pop[n - 1]); }

/** Croisement par neurone : l'enfant reçoit chaque neurone entier (poids entrants et biais) de l'un des deux parents, ce qui garde les détecteurs déjà appris. */
export function cross(a, b, rng) {
    const c = a.clone(), L = a.layers;
    for (let l = 1, k = 0; l < L.length; l++) for (let n = 0; n < L[l]; n++) { const m = L[l - 1] + 1; if (rng.next() < .5) c.w.set(b.w.subarray(k, k + m), k); k += m; }
    return c;
}
/** Mutation gaussienne ; `strong` remplace un poids par une valeur neuve. */
export function mutate(b, rng, rate, power, strong) {
    for (let i = 0; i < b.w.length; i++) {
        const u = rng.next();
        if (u < strong) b.w[i] = rng.gauss() * .6; else if (u < strong + rate) b.w[i] += rng.gauss() * power;
        if (b.w[i] > 12) b.w[i] = 12; else if (b.w[i] < -12) b.w[i] = -12;
    }
    return b;
}

/** Facteurs d'amplitude, de 0,12 à 1,8. */
const SPREAD = [.12, .18, .26, .38, .55, .8, 1.2, 1.8];

/**
 * Génération suivante. ranked : [{ brain, fit, id }] du meilleur au moins bon ; best : meilleur cerveau historique (toujours réinséré).
 * boost ≥ 1 : mutation adaptative en cas de stagnation. Renvoie [{ brain, from, parents }].
 */
export function evolve(ranked, best, size, profile, boost, rng, layers, tune) {
    const p = { ...PROFILES[profile], ...tune }, out = [], add = (brain, from, parents) => out.push({ brain, from, parents });
    if (best) add(best.brain.clone(), 'best', [best.id]);
    /* Élites : les meilleurs, en sautant les quasi-copies pour garder plusieurs façons de conduire. */
    const keep = Math.max(2, Math.round(size * p.elite)), elite = [];
    for (const c of ranked) { if (out.length >= Math.min(size, keep + 1)) break; if (elite.some((e) => distance(e.brain, c.brain) < .02) || (best && distance(best.brain, c.brain) < 1e-6)) continue; elite.push(c); add(c.brain.clone(), 'elite', [c.id]); }
    const fresh = Math.min(size - out.length, Math.round(size * p.fresh * Math.min(2, boost)));
    for (let i = 0; i < fresh; i++) add(Brain.random(layers, rng), 'new', []);
    const pick = () => { let b = rng.int(ranked.length); for (let k = 1; k < p.pick; k++) b = Math.min(b, rng.int(ranked.length)); return ranked[b]; };
    while (out.length < size) {
        const a = pick(); let brain, parents = [a.id];
        if (rng.next() < p.cross) { const b = pick(); brain = cross(a.brain, b.brain, rng); parents.push(b.id); } else brain = a.brain.clone();
        /* Amplitude tirée au sort par enfant : beaucoup de réglages fins, quelques sauts. En stagnation, seuls les sauts grandissent. */
        const q = rng.int(SPREAD.length), k = SPREAD[q] * (q > 4 ? boost : 1);
        add(mutate(brain, rng, p.rate, p.power * k, p.strong * boost), 'child', parents);
    }
    return out;
}
