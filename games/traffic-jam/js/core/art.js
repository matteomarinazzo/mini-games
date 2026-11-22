const GL = '#1b3552', C = 'var(--col)';
const wheel = (x, y) => `<rect x="${x}" y="${y}" width="34" height="13" rx="4" fill="#0a111c"/>`;
const rr = (x, y, w, h, r, f, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${extra}/>`;

function car(W, id, red) {
    const s = `url(#s${id})`, L = W - 8;
    return wheel(34, 1) + wheel(132, 1) + wheel(34, 86) + wheel(132, 86)
        + rr(112, 1, 12, 7, 3, C) + rr(112, 92, 12, 7, 3, C)
        + rr(4, 6, L, 88, 22, C)
        + (red ? rr(10, 43, W - 20, 14, 0, '#fff', 'opacity=".92"') : '')
        + rr(4, 6, L, 88, 22, s, 'stroke="#000" stroke-opacity=".4" stroke-width="2"')
        + '<path d="M150 22Q172 28 186 36M150 78Q172 72 186 64M14 40Q12 50 14 60" stroke="#000" stroke-opacity=".28" fill="none" stroke-width="2"/>'
        + rr(50, 19, 100, 62, 15, GL)
        + '<path d="M136 26L146 28L143 42L136 40ZM136 74L146 72L143 58L136 60Z" fill="#fff" opacity=".28"/>'
        + rr(68, 24, 64, 52, 11, C)
        + (red ? rr(68, 43, 64, 14, 0, '#fff', 'opacity=".92"') : '')
        + rr(68, 24, 64, 52, 11, s, 'stroke="#000" stroke-opacity=".35" stroke-width="1.5"')
        + rr(183, 16, 11, 15, 5, '#fff4b0') + rr(183, 69, 11, 15, 5, '#fff4b0')
        + rr(8, 18, 7, 14, 3, '#ff2e43') + rr(8, 68, 7, 14, 3, '#ff2e43');
}

function truck(W, id) {
    const s = `url(#s${id})`;
    let ribs = '';
    for (let x = 43; x < 190; x += 32) ribs += `M${x} 13V87`;
    return wheel(20, 1) + wheel(62, 1) + wheel(236, 1) + wheel(20, 86) + wheel(62, 86) + wheel(236, 86)
        + rr(266, 2, 12, 7, 3, C) + rr(266, 91, 12, 7, 3, C)
        + rr(4, 6, 206, 88, 10, C)
        + rr(4, 6, 206, 88, 10, s, 'stroke="#000" stroke-opacity=".4" stroke-width="2"')
        + rr(11, 13, 192, 74, 6, '#fff', 'opacity=".13" stroke="#000" stroke-opacity=".3"')
        + `<path d="${ribs}" stroke="#000" stroke-opacity=".2" stroke-width="2"/>`
        + rr(11, 46, 192, 8, 0, '#fff', 'opacity=".28"')
        + rr(206, 38, 14, 24, 0, '#141c28')
        + rr(216, 9, 80, 82, 16, C)
        + rr(216, 9, 80, 82, 16, '#000', 'opacity=".2"')
        + rr(216, 9, 80, 82, 16, s, 'stroke="#000" stroke-opacity=".4" stroke-width="2"')
        + rr(260, 17, 28, 66, 8, GL)
        + '<path d="M266 24L282 26L279 42L266 40Z" fill="#fff" opacity=".28"/>'
        + rr(226, 17, 38, 66, 8, '#fff', 'opacity=".14" stroke="#000" stroke-opacity=".3"')
        + rr(287, 14, 8, 15, 4, '#fff4b0') + rr(287, 71, 8, 15, 4, '#fff4b0')
        + rr(6, 16, 6, 15, 3, '#ff2e43') + rr(6, 69, 6, 15, 3, '#ff2e43');
}

export function vehicleSvg(id, len, h, face, red) {
    const W = len * 100;
    const defs = `<linearGradient id="s${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset=".35" stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#fff" stop-opacity=".2"/><stop offset=".65" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>`;
    let vb, tf;
    if (h) { vb = `0 0 ${W} 100`; tf = face > 0 ? '' : `translate(${W} 0) scale(-1 1)`; }
    else { vb = `0 0 100 ${W}`; tf = face > 0 ? 'translate(100 0) rotate(90)' : `translate(0 ${W}) rotate(-90)`; }
    return `<svg viewBox="${vb}" preserveAspectRatio="none" aria-hidden="true"><defs>${defs}</defs><g transform="${tf}">${len > 2 ? truck(W, id) : car(W, id, red)}</g></svg>`;
}
