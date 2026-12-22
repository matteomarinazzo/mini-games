// Palettes par monde. Source unique : menu + jeu (fond, pièce, piques, portail, personnage, boutons mobiles).
// c = jetons utilisables dans les niveaux (c:'room', bg:'bg'...). spike : d = foncé (sur la pièce), l = clair (camouflé).
// portal = [contour, centre, milieu, bord] du dégradé.
const mk = (bg, room, portal) => ({ bg, room, done: '#8fd18f', flash: bg, hero: '#111', spike: { d: bg, l: room }, portal, c: { bg, room, dark: bg, light: room } });
export const THEMES = [
    mk('#996b07', '#feb854', ['#1a1208', '#fff6dc', '#ffc864', '#e07a00']),
    mk('#6b1038', '#f9a8c9', ['#2a0816', '#fff0f6', '#f9a8c9', '#c2477c']),
    mk('#0d1b3e', '#7fd6e8', ['#070f26', '#f2fdff', '#8ff0ff', '#2a6fe0']),
    mk('#24242c', '#c9c6bf', ['#0d0d12', '#fffaf0', '#ffd08a', '#ff7a1f'])
];
export const themeOf = wi => THEMES[wi] || THEMES[0];
export function applyTheme(wi) {
    const T = themeOf(wi), r = document.documentElement;
    r.style.setProperty('--bg', T.bg);
    r.style.setProperty('--accent', T.room);
    r.style.setProperty('--ink', T.portal[0]);
    r.style.setProperty('--done', T.done);
    let m = document.querySelector('meta[name=theme-color]'); // barre du navigateur mobile assortie au monde
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.append(m); }
    m.content = T.bg;
    r.dataset.world = document.body.dataset.world = wi + 1;
    return T;
}
