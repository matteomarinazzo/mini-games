export const K = {
    DT_MAX: .032, G: 9.81, VC: 20, E: 3.8, CLMAX: 1.55, KG: 3.2, KQ: .45, TH: 5.5, BURN: 25, H: 1280,
    V0: 15, G0: .26, ALT0: 1.4, MU: .3, STOP: .4, TANK: 50, TANK_UP: 20, POWER_UP: .08, MIN_PULL: .12,
    FALL_RATE: 1.2,
};

const A = .5 * K.G / (K.E * K.VC * K.VC), B = K.VC * K.VC / (2 * K.E * K.G);

export const tankOf = (l) => K.TANK + K.TANK_UP * l;

export function newFlight() { return { x: 0, alt: 0, vx: 0, vy: 0, fuel: 0, air: false, thr: false, gd: 0 }; }

export function launch(f, ratio, power, tank) {
    const v = K.V0 * (.35 + .65 * ratio) * (1 + K.POWER_UP * power);
    f.x = 0; f.alt = K.ALT0; f.fuel = tankOf(tank); f.air = true; f.thr = false; f.gd = 0;
    f.vx = v * Math.cos(K.G0); f.vy = v * Math.sin(K.G0);
}

function sub(f, h, hold) {
    const v = Math.max(2, Math.hypot(f.vx, f.vy)), ux = f.vx / v, uy = f.vy / v;
    const sg = Math.exp(-f.alt / K.H), gam = Math.atan2(f.vy, f.vx), ge = 1 + .3 * Math.exp(-f.alt / 2.5);
    let cl = 1 - K.KG * gam - K.KQ * f.gd;
    cl = cl < 0 ? 0 : cl > K.CLMAX ? K.CLMAX : cl;
    const r = v / K.VC, L = cl * r * r * sg * ge * K.G;
    const D = A * v * v * sg + B * L * L / (v * v * sg * ge);
    f.thr = hold && f.fuel > 0;
    let T = 0;
    if (f.thr) { T = K.TH * Math.pow(sg, .7); f.fuel -= K.BURN * h; if (f.fuel < 0) f.fuel = 0; }
    const a = T - D;
    f.vx += (a * ux - L * uy) * h;
    f.vy += (a * uy + L * ux - K.G) * h;
    f.gd = (Math.atan2(f.vy, f.vx) - gam) / h;
    const vy = (!f.thr && f.vy < 0) ? f.vy * K.FALL_RATE : f.vy;
    f.alt += vy * h; f.x += f.vx * h;
    if (f.alt <= 0 && f.vy <= 0) { f.alt = 0; f.vy = 0; f.air = false; f.thr = false; f.gd = 0; return false; }
    return true;
}

export function step(f, dt, hold) {
    if (f.air) {
        const n = Math.ceil(dt / .008), h = dt / n;
        for (let i = 0; i < n; i++) if (!sub(f, h, hold)) break;
        return false;
    }
    f.vx -= (K.MU * K.G + A * f.vx * f.vx) * dt;
    if (f.vx < K.STOP) { f.vx = 0; return true; }
    f.x += f.vx * dt;
    return false;
}
