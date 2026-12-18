export function spendCost(stock, cost) {
    if (!stock || !cost || stock.a < (cost.a || 0) || stock.b < (cost.b || 0) || (stock.researchCores || 0) < (cost.researchCores || 0)) return false;
    stock.a -= cost.a || 0;
    stock.b -= cost.b || 0;
    stock.researchCores = Math.max(0, (stock.researchCores || 0) - (cost.researchCores || 0));
    return true;
}

export function depositCarriedResources(world) {
    const player = world?.player;
    if (!player?.carry) return 0;
    const amount = (player.carry.a || 0) + (player.carry.b || 0) + (player.carry.researchCores || 0);
    if (!amount) return 0;
    world.stock.a += player.carry.a || 0;
    world.stock.b += player.carry.b || 0;
    world.stock.researchCores = (world.stock.researchCores || 0) + (player.carry.researchCores || 0);
    player.carry.a = 0; player.carry.b = 0; player.carry.researchCores = 0;
    return amount;
}

export function normalizePlayerInventory(raw, fallback = {}, maxCarry = 10) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const legacy = fallback && typeof fallback === 'object' ? fallback : {};
    const a = Math.max(0, Math.min(maxCarry, Math.floor(Number.isFinite(source.a) ? source.a : Number(legacy.a) || 0)));
    const b = Math.max(0, Math.min(maxCarry - a, Math.floor(Number.isFinite(source.b) ? source.b : Number(legacy.b) || 0)));
    return { a, b, fuel: Math.max(0, Math.min(999_999, Number.isFinite(source.fuel) ? source.fuel : 0)), researchCores: Math.max(0, Math.min(999, Math.floor(Number.isFinite(source.researchCores) ? source.researchCores : 0))) };
}

export function recoverSpatialResources(inventory, resources, maxCarry = 10) {
    if (!inventory || !resources) return { alpha: 0, beta: 0, fuel: 0, researchCores: 0 };
    let free = Math.max(0, maxCarry - (inventory.a || 0) - (inventory.b || 0));
    const alpha = Math.min(free, Math.max(0, Math.floor(resources.alpha || 0)));
    inventory.a = (inventory.a || 0) + alpha; resources.alpha = Math.max(0, (resources.alpha || 0) - alpha); free -= alpha;
    const beta = Math.min(free, Math.max(0, Math.floor(resources.beta || 0)));
    inventory.b = (inventory.b || 0) + beta; resources.beta = Math.max(0, (resources.beta || 0) - beta);
    const fuel = Math.min(Math.max(0, 999_999 - (inventory.fuel || 0)), Math.max(0, Math.floor(resources.fuel || 0)));
    inventory.fuel = (inventory.fuel || 0) + fuel; resources.fuel = Math.max(0, (resources.fuel || 0) - fuel);
    const researchCores = Math.min(Math.max(0, 999 - (inventory.researchCores || 0)), Math.max(0, Math.floor(resources.researchCores || 0)));
    inventory.researchCores = (inventory.researchCores || 0) + researchCores; resources.researchCores = Math.max(0, (resources.researchCores || 0) - researchCores);
    return { alpha, beta, fuel, researchCores };
}

export function refuelTank(tank, inventory, requested = Infinity) {
    if (!tank || !inventory) return 0;
    const capacity = Math.max(0, Number(tank.capacity) || 0), current = Math.max(0, Number(tank.fuel) || 0);
    const reserve = Math.max(0, Number(inventory.fuel) || 0);
    const amount = Number.isFinite(requested) ? Math.max(0, requested) : Infinity;
    const moved = Math.min(amount, Math.max(0, capacity - current), reserve);
    tank.fuel = current + moved; inventory.fuel = reserve - moved;
    return moved;
}

export function loseUnsecuredResources(world) {
    if (!world) return;
    if (world.player?.carry) { world.player.carry.a = 0; world.player.carry.b = 0; world.player.carry.researchCores = 0; }
    for (const station of world.automation?.stations || []) station.stockA = station.stockB = 0;
    for (const robot of [...(world.automation?.collectors || []), ...(world.automation?.transporters || [])]) robot.carryA = robot.carryB = 0;
}
