import { tankOf } from './physics.js';

export const UPS = [
    { id: 'power', name: 'Puissance', base: 100 },
    { id: 'tank', name: 'Réservoir', base: 100 },
    { id: 'income', name: 'Revenu', base: 100 },
    { id: 'offline', name: 'Hors ligne', base: 100 },
];

export const cost = (i, lv) => Math.round(UPS[i].base * Math.pow(1.25, lv));
export const perMeterTenths = (lvIncome) => 10 + lvIncome;
export const earn = (dist, lvIncome) => Math.round(dist * (10 + lvIncome) / 10);
export const offlineRate = (lvOffline) => lvOffline;

const dec = (n) => String(n).replace('.', ',');
export const perMeterText = (lvIncome) => dec(((10 + lvIncome) / 10).toFixed(1)).replace(/,0$/, '');

export function effectText(i, lv) {
    if (i === 0) return `×${dec((1 + .08 * lv).toFixed(2))}`;
    if (i === 1) return `${tankOf(lv)}`;
    if (i === 2) return `${perMeterText(lv)}/m`;
    return `${lv}/min`;
}

const UNITS = ['', 'k', 'M', 'G', 'T', 'P'];
export function fmt(n) {
    n = Math.floor(n);
    if (n < 10000) return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
    let u = 0, v = n;
    while (v >= 1000 && u < UNITS.length - 1) { v /= 1000; u++; }
    let t = v.toFixed(1);
    if (t === '1000.0' && u < UNITS.length - 1) { t = '1.0'; u++; }
    return dec(t).replace(/,0$/, '') + UNITS[u];
}
