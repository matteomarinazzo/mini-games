import { MODELS, modelOf } from './plane.js';

export const PLANES = MODELS.map((m) => ({ id: m.id, name: m.name, price: m.price }));

export const LIVERIES = [
    { id: 'base', name: 'Origine', price: 0 },
    { id: 'rouge', name: 'Rouge', price: 80, pal: ['#e63946', '#a4161a', '#ffd166'] },
    { id: 'bleu', name: 'Bleu', price: 80, pal: ['#2f7bd8', '#1b4f9c', '#ffd166'] },
    { id: 'vert', name: 'Vert', price: 100, pal: ['#2fa84f', '#1d7a38', '#f4f6fa'] },
    { id: 'jaune', name: 'Jaune', price: 100, pal: ['#ffd23f', '#d9a400', '#2b3140'] },
    { id: 'orange', name: 'Orange', price: 100, pal: ['#ff8a3d', '#c9561a', '#f4f6fa'] },
    { id: 'violet', name: 'Violet', price: 150, pal: ['#8e5be8', '#5b32a8', '#ffd166'] },
    { id: 'rose', name: 'Rose', price: 150, pal: ['#ff7eb6', '#c93f84', '#f4f6fa'] },
    { id: 'turquoise', name: 'Turquoise', price: 150, pal: ['#22c7c0', '#128a85', '#f4f6fa'] },
    { id: 'noir', name: 'Noir', price: 250, pal: ['#2b2f3a', '#14161c', '#e63946'] },
    { id: 'argent', name: 'Argent', price: 350, pal: ['#cfd6e0', '#8f9aa8', '#2f7bd8'] },
    { id: 'or', name: 'Or', price: 600, pal: ['#ffd166', '#c8962a', '#8e5be8'] },
];

export const CATS = { planes: PLANES, liveries: LIVERIES };
export const EQ = { planes: 'plane', liveries: 'livery' };
export const FREE = { plane: PLANES[0].id, livery: LIVERIES[0].id };

export const isOwned = (s, cat, it) => it.price === 0 || s.owned[cat].includes(it.id);

export const palOf = (model, livId) => {
    const l = LIVERIES.find((x) => x.id === livId);
    return l && l.pal ? l.pal : model.pal;
};

export { modelOf };
