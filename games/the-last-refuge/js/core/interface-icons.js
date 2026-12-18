import { materialIconUrl } from './loot-art.js';

// V15: one family of icons for the HUD, the tools, the context panel and the shop. A symbol without a drawing
// simply stays the character it was, so nothing depends on this file to remain readable.
const PATHS = {
    '✚': '<path class="fill" d="M9.4 4h5.2v5.4H20v5.2h-5.4V20H9.4v-5.4H4V9.4h5.4z"/>',
    '⬡': '<path class="soft" d="M12 2.8 20 6v6.2c0 4.6-3.2 7.6-8 9-4.8-1.4-8-4.4-8-9V6z"/><path d="M12 2.8 20 6v6.2c0 4.6-3.2 7.6-8 9-4.8-1.4-8-4.4-8-9V6z"/><path d="M12 7.5v9M8.2 12h7.6"/>',
    '◉': '<circle class="soft" cx="12" cy="11" r="7.5"/><circle cx="12" cy="11" r="7.5"/><path d="M7.4 11.6c1.5-2.6 7.7-2.6 9.2 0"/><path d="M8.5 18v2.7h7V18"/>',
    '☣': '<circle class="fill" cx="12" cy="13" r="2.2"/><path d="M12 10.8c-3-1-4.3-4.2-2.7-7M12 10.8c3-1 4.3-4.2 2.7-7M10.1 14.1c-.7 3.1-3.9 4.6-6.7 3.3M10.1 14.1C7.8 12 4.4 12.5 3 15.2M13.9 14.1c.7 3.1 3.9 4.6 6.7 3.3M13.9 14.1c2.3-2.1 5.7-1.6 7.1 1.1"/>',
    '▤': '<path class="soft" d="M6 8h12v12H6z"/><path d="M6 8h12v12H6zM9 8V5.2A1.7 1.7 0 0 1 10.7 3.5h2.6A1.7 1.7 0 0 1 15 5.2V8M6 13h12M10.5 13v2.5h3V13"/>',
    '⛽': '<path class="soft" d="M4.5 20V6A2 2 0 0 1 6.5 4h5a2 2 0 0 1 2 2v14z"/><path d="M4.5 20V6A2 2 0 0 1 6.5 4h5a2 2 0 0 1 2 2v14zM3 20h12M7 7.5h4v3.5H7zM13.5 11h1.7a1.8 1.8 0 0 1 1.8 1.8v3.7a1.5 1.5 0 0 0 3 0V8.5L17 5.8"/>',
    '◎': '<circle cx="12" cy="12" r="6.5"/><circle class="fill" cx="12" cy="12" r="2"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>',
    '✧': '<circle class="soft" cx="12" cy="12" r="5.2"/><circle cx="12" cy="12" r="5.2"/><path d="M3.2 15.8c-1.6 2.6.9 3.3 4.7 1.8 4.6-1.7 9.7-5.2 11.9-8.2 1.9-2.6.5-3.7-2.4-3"/>',
    '⌘': '<path class="soft" d="M5 9h14l-1.2 10.5H6.2z"/><path d="M5 9h14l-1.2 10.5H6.2zM8.5 11.5V7.5a3.5 3.5 0 0 1 7 0v4"/>',
    ship: '<path class="soft" d="M3 12 8 6.5l7 .8L21 12l-6 4.7-7 .8z"/><path d="M3 12 8 6.5l7 .8L21 12l-6 4.7-7 .8zM8 6.5v11M12 9.5h3.5l2 2.5-2 2.5H12z"/>',
    '⌂': '<path class="soft" d="M4 11.5 12 4.5l8 7V20H4z"/><path d="M3 12.3 12 4.5l9 7.8M5.5 10.5V20h13v-9.5M10 20v-5h4v5"/>', '⟡': '<path class="soft" d="M3 12 8 6.5l7 .8L21 12l-6 4.7-7 .8z"/><path d="M3 12 8 6.5l7 .8L21 12l-6 4.7-7 .8z"/>', '⤢': '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
    robot: '<path class="soft" d="M5 9h14v9H5z"/><path d="M5 9h14v9H5zM12 9V5.5M9 13v1.5M15 13v1.5M3 12v3.5M21 12v3.5M8 18v2.5M16 18v2.5"/><circle class="fill" cx="12" cy="4.5" r="1.3"/>',
    '✦': '<path class="soft" d="M12 2.5 14.3 9.7 21.5 12l-7.2 2.3L12 21.5l-2.3-7.2L2.5 12l7.2-2.3z"/><path d="M12 2.5 14.3 9.7 21.5 12l-7.2 2.3L12 21.5l-2.3-7.2L2.5 12l7.2-2.3z"/>',
    '▧': '<path class="soft" d="M4 9h16v10H4z"/><path d="M4 9h16v10H4zM4 9l2-4h12l2 4M10 9v4h4V9"/>',
    '◌': '<circle cx="12" cy="12" r="8" stroke-dasharray="3.2 3.1"/><path d="M9 12h6"/>',
    '🔒': '<path class="soft" d="M5.5 11h13v9.5h-13z"/><path d="M5.5 11h13v9.5h-13zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11M12 14.5V17"/>',
    '▣': '<path class="soft" d="M5 3.5h14v17H5z"/><path d="M5 3.5h14v17H5zM12 3.5v17M9.5 11v2M14.5 11v2"/>',
    '⌬': '<path class="soft" d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><circle cx="12" cy="12" r="3.3"/><path d="M12 3v5.7M19.8 16.5l-4.9-2.9M4.2 16.5l4.9-2.9"/>',
    '⌖': '<path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/><circle cx="12" cy="12" r="5.5"/><circle class="fill" cx="12" cy="12" r="1.3"/>',
    '▦': '<path class="soft" d="M4 6h16v12H4z"/><path d="M4 6h16v12H4zM9.3 6v12M14.7 6v12M4 12h16"/>', '⇄': '<path d="M4 8.5h14M14.5 5 18 8.5 14.5 12M20 15.5H6M9.5 12 6 15.5 9.5 19"/>',
    '⌁': '<path d="M3 15l5-6 4 5 3.5-5L21 14"/><path d="M3 19h18"/>', '✳': '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/><circle class="fill" cx="12" cy="12" r="2.6"/>', '╋': '<path d="M3 10h18M3 14h18M8 6.5v11M15 6.5v11"/>',
    '⊘': '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>', '⚠': '<path class="soft" d="M12 3.5 21.5 20h-19z"/><path d="M12 3.5 21.5 20h-19zM12 10v4.5M12 17v.4"/>', '☢': '<circle class="fill" cx="12" cy="12" r="2"/><path class="soft" d="M14 8.5 17 3.5a9.8 9.8 0 0 1 4.8 8.5H16a4 4 0 0 0-2-3.5zM10 8.5 7 3.5A9.8 9.8 0 0 0 2.2 12H8a4 4 0 0 1 2-3.5zM10 15.5l-3 5a9.8 9.8 0 0 0 10 0l-3-5a4 4 0 0 1-4 0z"/>',
    'ϟ': '<path class="soft" d="M13.5 2.5 5 13.5h6L10 21.5 19 10h-6.2z"/><path d="M13.5 2.5 5 13.5h6L10 21.5 19 10h-6.2z"/>', '⌕': '<circle class="soft" cx="10.5" cy="10.5" r="6.5"/><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.3 15.3 21 21M10.5 7.5v6M7.5 10.5h6"/>',
    '⚒': '<path d="M5 20 14.5 10.5M11 4.5l8.5 8.5M14.5 3.5 20.5 9.5 18 12 12 6zM9.5 9.5 4 4.5M19.5 20l-5-5"/>', '⛏': '<path d="M4 20 14 10M6.5 5.5C11 3 17 5 20 11.5M12.5 4.2 19.5 11"/>', '⬢': '<path class="soft" d="M6 4.5 14 3l6 5.5-1.5 8L11 21l-7-4.5-.8-7z"/><path d="M6 4.5 14 3l6 5.5-1.5 8L11 21l-7-4.5-.8-7zM9 8.5l3.5 2 4-2M12.5 10.5 12 16"/>',
    '⚡': '<path class="soft" d="M13.5 2.5 5 13.5h6L10 21.5 19 10h-6.2z"/><path d="M13.5 2.5 5 13.5h6L10 21.5 19 10h-6.2z"/>', '☁': '<path class="soft" d="M6.5 18.5a4 4 0 0 1-.3-8 5.8 5.8 0 0 1 11.2-1 4.5 4.5 0 0 1 .1 9z"/><path d="M6.5 18.5a4 4 0 0 1-.3-8 5.8 5.8 0 0 1 11.2-1 4.5 4.5 0 0 1 .1 9z"/>'
};
const escape = value => String(value).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
const IMAGES = { '◇': 'a', '◈': 'b' };
/** HTML of an icon: the picture of the real remains, a drawing, or the character itself. */
export function iconMarkup(symbol) {
    const key = String(symbol ?? '').replace(/\ufe0f/g, ''); if (IMAGES[key]) return `<img class="ui-icon" src="${materialIconUrl(IMAGES[key])}" alt="" width="24" height="24">`;
    return PATHS[key] ? `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true">${PATHS[key]}</svg>` : escape(symbol ?? '');
}
/** Replaces the content of an element only when the symbol really changed. */
export function setIcon(element, symbol) { if (!element || element.dataset.icon === symbol) return; element.dataset.icon = symbol; element.innerHTML = iconMarkup(symbol); }
/** Dresses the fixed markup of game.html, whatever its cached version. */
export function dressInterface(root = document) {
    for (const element of root.querySelectorAll('.stat-icon, .shop-stock i, .space-map-quick i, .world-tools .tool-button > span')) { const symbol = element.textContent.trim(), id = element.parentElement?.id; setIcon(element, id === 'shipStatusButton' ? 'ship' : id === 'shopButton' ? '⌘' : symbol); }
    for (const orb of root.querySelectorAll('#contextOrb')) setIcon(orb, orb.textContent.trim());
}
