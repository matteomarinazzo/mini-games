// NeuroDrive – math.js : fonctions déterministes (opérations IEEE seulement) et générateur aléatoire à graine. Même résultat dans tous les navigateurs.
export const PI = 3.141592653589793, TAU = 6.283185307179586;

export function wrap(a) { a -= TAU * Math.floor(a / TAU + .5); return a; }
export function sin(a) {
    a = wrap(a);
    if (a > PI / 2) a = PI - a; else if (a < -PI / 2) a = -PI - a;
    const x = a * a;
    return a * (1 + x * (-1.6666666666666666e-1 + x * (8.333333333333333e-3 + x * (-1.984126984126984e-4 + x * (2.7557319223985893e-6 - x * 2.505210838544172e-8)))));
}
export const cos = (a) => sin(a + PI / 2);
function atanCore(x) { const z = x * x; return x * (.9999993329 + z * (-.3332985605 + z * (.1994653599 + z * (-.1390853351 + z * (.0964200441 + z * (-.0559098861 + z * (.0218612288 - z * .0040540580))))))); }
export function atan(x) { const a = Math.abs(x), r = a > 1 ? PI / 2 - atanCore(1 / a) : atanCore(a); return x < 0 ? -r : r; }
export function atan2(y, x) {
    if (x === 0 && y === 0) return 0;
    const ax = Math.abs(x), ay = Math.abs(y);
    let r = ax >= ay ? atanCore(ay / ax) : PI / 2 - atanCore(ax / ay);
    if (x < 0) r = PI - r;
    return y < 0 ? -r : r;
}
/** Tangente hyperbolique approchée (Padé), saturée à ±1 au-delà de 3. */
export function tanh(x) { if (x >= 3) return 1; if (x <= -3) return -1; const z = x * x; return x * (27 + z) / (27 + 9 * z); }

/** sfc32 : état de 4 entiers, sérialisable. Une instance par usage (évolution, simulation) ; le rendu ne s'en sert jamais. */
export class Rng {
    constructor(seed = 1) {
        if (Array.isArray(seed)) { this.s = Uint32Array.from(seed); return; }
        this.s = new Uint32Array([0x9e3779b9, 0x243f6a88, 0xb7e15162, seed >>> 0]);
        for (let i = 0; i < 16; i++) this.next();
    }
    next() {
        const s = this.s, t = (((s[0] + s[1]) | 0) + s[3]) | 0;
        s[3] = s[3] + 1; s[0] = s[1] ^ (s[1] >>> 9); s[1] = (s[2] + (s[2] << 3)) | 0; s[2] = (s[2] << 21) | (s[2] >>> 11); s[2] = (s[2] + t) | 0;
        return (t >>> 0) / 4294967296;
    }
    int(n) { return Math.floor(this.next() * n); }
    /** Loi normale centrée réduite approchée par somme de six tirages. */
    gauss() { let v = 0; for (let i = 0; i < 6; i++) v += this.next(); return (v - 3) * 1.4142135623730951; }
    state() { return Array.from(this.s); }
}
