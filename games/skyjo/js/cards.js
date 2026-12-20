/** Cartes en SVG (60x84). Dégradés, motifs et dos partagés dans un seul sprite injecté au chargement. */
const FAM = {
    n: ['#b18cff', '#6a2be0', '#33107a'],
    z: ['#7fe3ff', '#1793db', '#064a78'],
    g: ['#6ce39a', '#0f9350', '#05492a'],
    y: ['#ffdc5e', '#f0930b', '#7d3f00'],
    r: ['#ff7d63', '#d3173b', '#73081f']
};
const fam = v => (v < 0 ? 'n' : v === 0 ? 'z' : v <= 4 ? 'g' : v <= 8 ? 'y' : 'r');
const STOCK = '#fffaf0', SPEC = ['#8b4dff', '#2bb8f5', '#1fb866', '#ffc022', '#f23a55'];

const petal = (i, k, r, w, h, o = 1) => `<ellipse cx="30" cy="${42 - r}" rx="${w}" ry="${h}" fill="${SPEC[i % 5]}" fill-opacity="${o}" transform="rotate(${i * k} 30 42)"/>`;
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const star = (x, y, s, f = '#fff', o = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-5Q.8-.8 5 0Q.8.8 0 5Q-.8.8-5 0Q-.8-.8 0-5Z" fill="${f}" fill-opacity="${o}"/>`;

const DEFS = `<svg id="skSprite" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
${Object.entries(FAM).map(([k, c]) => `<linearGradient id="sk-${k}" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>`).join('')}
<linearGradient id="sk-sp" x1="0" y1="0" x2="1" y2="1">${SPEC.map((c, i) => `<stop offset="${i / 4}" stop-color="${c}"/>`).join('')}</linearGradient>
<radialGradient id="sk-nt" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#3a4fb4"/><stop offset=".55" stop-color="#1b2669"/><stop offset="1" stop-color="#0c1238"/></radialGradient>
<pattern id="sk-lt" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="translate(30 42) rotate(45)"><path d="M0 0H6M0 0V6" stroke="#9db4ff" stroke-width=".5" stroke-opacity=".28" fill="none"/></pattern>
<clipPath id="sk-cp"><rect x="3" y="3" width="54" height="78" rx="4.6"/></clipPath>
<symbol id="sk-halo" viewBox="0 0 60 84"><g clip-path="url(#sk-cp)" fill="#fff"><circle cx="30" cy="42" r="43" fill-opacity=".07"/><circle cx="30" cy="42" r="33" fill-opacity=".09"/><circle cx="30" cy="42" r="23" fill-opacity=".13"/><path d="M3 3H57V14Q30 22 3 40Z" fill-opacity=".13"/></g></symbol>
<symbol id="sk-back" viewBox="0 0 60 84">
<rect width="60" height="84" rx="7" fill="${STOCK}"/>
<rect x="3" y="3" width="54" height="78" rx="4.6" fill="url(#sk-nt)"/>
<rect x="3" y="3" width="54" height="78" rx="4.6" fill="url(#sk-lt)"/>
<rect x="6" y="6" width="48" height="72" rx="3" fill="none" stroke="url(#sk-sp)" stroke-width="1.3"/>
<circle cx="30" cy="42" r="20.5" fill="#0c1238" fill-opacity=".75" stroke="#fffaf0" stroke-opacity=".85" stroke-width=".9"/>
${ring(10, i => petal(i, 36, 11.6, 4.1, 7.6, .95))}
${ring(10, i => `<circle cx="30" cy="24.2" r=".75" fill="#fffaf0" transform="rotate(${18 + i * 36} 30 42)"/>`)}
<circle cx="30" cy="42" r="6" fill="${STOCK}"/>${star(30, 42, .95, '#1b2669')}
${[[13, 13], [47, 13], [13, 71], [47, 71]].map(([x, y]) => star(x, y, .72, '#fffaf0', .95)).join('')}
${[[30, 12.5], [30, 71.5]].map(([x, y]) => ring(5, i => `<circle cx="${x - 7 + i * 3.5}" cy="${y}" r="1.05" fill="${SPEC[y < 42 ? i : 4 - i]}"/>`)).join('')}
</symbol></defs></svg>`;
if (!document.getElementById('skSprite')) document.body.insertAdjacentHTML('afterbegin', DEFS);

const svg = c => `<svg viewBox="0 0 60 84" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${c}</svg>`;
const twice = c => `<g class="ci">${c}<g transform="rotate(180 30 42)">${c}</g></g>`;
const num = (t, x, y, s, w, out) => `<text x="${x}" y="${y}" font-size="${s}" text-anchor="middle" fill="#fff" stroke="${out}" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke">${t}</text>`;

export function cardFace(card) {
    const o = typeof card === 'object' && card !== null, v = o ? (card.v ?? 0) : Number(card);
    if (o && card.joker) return jokerFace(card.joker);
    const k = fam(v), out = FAM[k][2], t = String(v).replace('-', '−'), s = t.length > 1 ? 36 : 47;
    const idx = num(t, 12, 17, 10.5, 2.2, out) + (v === 6 || v === 9 ? `<path d="M9.1 20H14.9" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>` : '');
    return svg(`<rect width="60" height="84" rx="7" fill="${STOCK}"/><rect x="3" y="3" width="54" height="78" rx="4.6" fill="url(#sk-${k})"/><use href="#sk-halo"/>${num(t, t.length > 1 ? 29.4 : 30, 42 + s * .35, s, 5.6, out)}${twice(idx)}`);
}

const ICON = {
    chameleon: `<g transform="translate(30 42) scale(1.13) translate(-31 -42.5)"><path d="M12 53.5Q30 57.5 49 52" fill="none" stroke="#8a5a2b" stroke-width="2.6" stroke-linecap="round"/>
<path d="M17.5 43.5C11 43 9.8 35.5 15.5 34.2C20 33.4 21.6 39 18 39.8C16 40.1 15.3 38.2 16.6 37.6" fill="none" stroke="#8b4dff" stroke-width="2.7" stroke-linecap="round"/>
<path d="M24 47L22.5 53.4M35 47L36.8 52.8" stroke="#1fb866" stroke-width="2.8" stroke-linecap="round"/>
<path d="M15.8 43.6C17 34.5 25 30 32 32.2C33.5 28.5 38 27 41 29.2C45.5 31.5 48.8 35.5 49 38.5C47 41.8 42 42.6 39.5 43.8C36 48.8 24 50.2 15.8 43.6Z" fill="url(#sk-sp)" stroke="#1b2669" stroke-width="1.2" stroke-linejoin="round"/>
<circle cx="40.5" cy="35.2" r="3.5" fill="#fff" stroke="#1b2669" stroke-width="1"/><circle cx="41.4" cy="35.2" r="1.5" fill="#1b2669"/>
<path d="M43.5 40.4Q46.5 40.4 48.6 38.7" fill="none" stroke="#1b2669" stroke-width="1" stroke-linecap="round"/></g>`,
    column: `${[26.5, 42, 57.5].map((y, i) => `<rect x="23.5" y="${y - 6.7}" width="13" height="13.4" rx="2.6" fill="url(#sk-g)" stroke="#05492a" stroke-width="1.2"/>${star(30, y, i === 1 ? .8 : .62)}`).join('')}
<path d="M16.5 33V51M43.5 33V51M13.3 36.5L16.5 32.5L19.7 36.5M13.3 47.5L16.5 51.5L19.7 47.5M40.3 36.5L43.5 32.5L46.7 36.5M40.3 47.5L43.5 51.5L46.7 47.5" fill="none" stroke="#0f9350" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
    target: `<circle cx="30" cy="42" r="14.5" fill="#fff" stroke="#d61f45" stroke-width="4"/><circle cx="30" cy="42" r="6.4" fill="#d61f45"/><circle cx="30" cy="42" r="2.3" fill="#ffdc5e"/>
<path d="M30 21.5V30M30 54V62.5M9.5 42H18M42 42H50.5" stroke="#1b2669" stroke-width="2.6" stroke-linecap="round"/>`
};
function jokerFace(type) {
    return svg(`<rect width="60" height="84" rx="7" fill="${STOCK}"/><rect x="3" y="3" width="54" height="78" rx="4.6" fill="url(#sk-sp)"/><rect x="6.5" y="6.5" width="47" height="71" rx="2.8" fill="url(#sk-z)"/><use href="#sk-halo"/><rect x="8.5" y="17.5" width="43" height="49" rx="12" fill="${STOCK}" stroke="#064a78" stroke-opacity=".35"/>${ICON[type] || ''}${twice(star(13, 12.5, .75))}`);
}

export const BACK = svg('<use href="#sk-back"/>');
