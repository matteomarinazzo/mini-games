const S = (c, w = 3) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

export const ART = {
    shades: `<rect x="10" y="38" width="36" height="25" rx="9" fill="#0b0b12" ${S('#000')}/><rect x="54" y="38" width="36" height="25" rx="9" fill="#0b0b12" ${S('#000')}/><path d="M46 45h8" ${S('#0b0b12', 5)}/><path d="M17 44h12" ${S('#fff')} opacity=".5"/>`,
    mustache: `<path d="M50 70Q38 60 18 68Q26 84 44 77Q50 75 50 75Q50 75 56 77Q74 84 82 68Q62 60 50 70Z" fill="#2b1608" ${S('#120a03', 2)}/>`,
    monocle: `<circle cx="70" cy="50" r="17" fill="rgba(186,230,253,.3)" ${S('#facc15', 4)}/><path d="M82 63Q92 82 86 100" fill="none" ${S('#facc15', 2.5)}/>`,
    beard: `<path d="M10 60Q10 104 50 108Q90 104 90 60Q78 76 50 74Q22 76 10 60Z" fill="#78350f" ${S('#451a03')}/>`,
    bowtie: `<path d="M50 106L26 94V118Z" fill="#dc2626" ${S('#7f1d1d')}/><path d="M50 106L74 94V118Z" fill="#dc2626" ${S('#7f1d1d')}/><circle cx="50" cy="106" r="6" fill="#b91c1c" ${S('#7f1d1d')}/>`,
    headband: `<rect x="6" y="12" width="88" height="13" rx="5" fill="#ef4444" ${S('#7f1d1d')}/><path d="M90 18l14 12M90 18l13-12" ${S('#ef4444', 5)}/>`,
    antenna: `<path d="M50 8L58-26" ${S('#e5e7eb', 4)}/><circle cx="58" cy="-31" r="8" fill="#ef4444" ${S('#7f1d1d')}/>`,
    flower: `<g transform="translate(72 0)"><g fill="#f472b6" ${S('#be185d', 2)}><circle cy="-10" r="7"/><circle cx="9.5" cy="-3" r="7"/><circle cx="6" cy="8" r="7"/><circle cx="-6" cy="8" r="7"/><circle cx="-9.5" cy="-3" r="7"/></g><circle r="5.5" fill="#fde047" ${S('#a16207', 2)}/></g>`,
    cap: `<path d="M16 14Q16-24 50-24Q84-24 84 14Z" fill="#e11d48" ${S('#881337')}/><path d="M12 14H88Q94 26 80 26H20Q6 26 12 14Z" fill="#be123c" ${S('#881337')}/><circle cx="50" cy="-24" r="3.5" fill="#881337"/>`,
    beanie: `<path d="M16 10Q14-26 50-28Q86-26 84 10Z" fill="#2563eb" ${S('#1e3a8a')}/><rect x="12" y="6" width="76" height="15" rx="6" fill="#1d4ed8" ${S('#1e3a8a')}/><circle cx="50" cy="-32" r="8" fill="#f8fafc" ${S('#94a3b8', 2)}/>`,
    party: `<path d="M28 12L50-36L72 12Z" fill="#a855f7" ${S('#581c87')}/><path d="M39-8H61M34 3H66" ${S('#fde047', 4)}/><circle cx="50" cy="-38" r="6" fill="#fde047" ${S('#a16207', 2)}/>`,
    catears: `<path d="M16 14L16-22L46 4Z" fill="#374151" ${S('#111827')}/><path d="M84 14L84-22L54 4Z" fill="#374151" ${S('#111827')}/><path d="M23 6L23-9L35 3Z" fill="#f9a8d4"/><path d="M77 6L77-9L65 3Z" fill="#f9a8d4"/>`,
    bunny: `<rect x="22" y="-44" width="16" height="54" rx="8" fill="#f1f5f9" ${S('#94a3b8')}/><rect x="62" y="-44" width="16" height="54" rx="8" fill="#f1f5f9" ${S('#94a3b8')}/><rect x="26" y="-36" width="8" height="38" rx="4" fill="#f9a8d4"/><rect x="66" y="-36" width="8" height="38" rx="4" fill="#f9a8d4"/>`,
    horns: `<path d="M20 12Q8-6 14-32Q34-16 40 12Z" fill="#dc2626" ${S('#7f1d1d')}/><path d="M80 12Q92-6 86-32Q66-16 60 12Z" fill="#dc2626" ${S('#7f1d1d')}/>`,
    cowboy: `<path d="M26 8Q24-20 38-18Q50-10 62-18Q76-20 74 8Z" fill="#b45309" ${S('#713f12')}/><rect x="27" y="-2" width="46" height="6" fill="#451a03"/><path d="M0 14Q50 28 100 14Q96 4 78 7H22Q4 4 0 14Z" fill="#a16207" ${S('#713f12')}/>`,
    halo: `<ellipse cx="50" cy="-12" rx="30" ry="9" fill="none" stroke="#fde047" stroke-width="12" opacity=".35"/><ellipse cx="50" cy="-12" rx="30" ry="9" fill="none" stroke="#fde047" stroke-width="5"/>`,
    tophat: `<rect x="26" y="-34" width="48" height="44" fill="#18181b" ${S('#000')}/><rect x="26" y="-3" width="48" height="9" fill="#dc2626"/><rect x="12" y="8" width="76" height="10" rx="4" fill="#18181b" ${S('#000')}/>`,
    wizard: `<ellipse cx="50" cy="12" rx="44" ry="9" fill="#5b21b6" ${S('#2e1065')}/><path d="M26 10L54-46L74 10Z" fill="#4c1d95" ${S('#2e1065')}/><path d="M50-8l3 7 7 .6-5 5 2 7-7-4-7 4 2-7-5-5 7-.6z" fill="#fde047"/>`,
    crown: `<path d="M18 12L14-22L36-4L50-30L64-4L86-22L82 12Z" fill="#facc15" ${S('#a16207')}/><circle cx="50" cy="-6" r="4.5" fill="#ef4444"/><circle cx="28" cy="2" r="3" fill="#38bdf8"/><circle cx="72" cy="2" r="3" fill="#38bdf8"/>`,
};

const url = (inner) => 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="170" viewBox="-30 -70 160 170">' + inner + '</svg>');
const cache = {};

export function gearImage(id) {
    if (!ART[id]) return null;
    if (!cache[id]) {
        cache[id] = new Image();
        cache[id].src = url(ART[id]);
    }
    return cache[id].complete && cache[id].naturalWidth ? cache[id] : null;
}

export const preview = (id, color) => url('<circle cx="50" cy="50" r="50" fill="' + color + '" stroke="#e0f4ff" stroke-width="6"/>' + (ART[id] || ''));
