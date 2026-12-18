import { MATERIAL_IDS, createMaterialBag, materialTotal } from './materials.js';

// What a death takes away and what the rewarded videos give back: the deposited stock and the material reserve.
// Ship fuel, modules, consumables and equipment are never part of it.
const whole = value => Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));

/** Photograph of everything at stake, taken just before it is lost. */
export function lossRecord(stock, materials) {
    return { a: whole(stock?.a), b: whole(stock?.b), researchCores: whole(stock?.researchCores), materials: createMaterialBag(materials), adsSeen: 0 };
}
/** Share given back once `adsSeen` videos are validated: nothing, half (rounded up), everything. */
export function recoveredLoss(record, adsSeen = record?.adsSeen || 0) {
    const share = adsSeen >= 2 ? 1 : adsSeen === 1 ? .5 : 0, part = value => Math.ceil(whole(value) * share);
    return { a: part(record?.a), b: part(record?.b), researchCores: part(record?.researchCores), materials: Object.fromEntries(MATERIAL_IDS.map(id => [id, part(record?.materials?.[id])])) };
}
/** A record read from a save; null when there is none, as in saves made before it was kept. */
export function restoreLossRecord(raw) {
    if (!raw || typeof raw !== 'object') return null;
    return { ...lossRecord(raw, raw.materials), adsSeen: Math.min(2, whole(raw.adsSeen)) };
}
export function lossMaterials(loss) { return materialTotal(loss?.materials); }
