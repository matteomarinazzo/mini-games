// Single catalogue for every creature, aboard a ship or outside. The engine in game.js
// keeps one movement, damage, death and loot path; only these numbers and moods differ.
const loot = (type, min, max, chance) => ({ type, min, max, chance });

export const CREATURES = {
    skitter: { name: 'Fouisseur', hp: 34, damage: 13, interval: .78, speed: 92, range: 54, radius: 15, stepRate: 9, armor: 0, wallDamage: 11, wallInterval: 1.02, behavior: 'hunter', barY: -32, loot: [loot('a', 1, 1, 1), loot('bio', 1, 1, .12)] },
    brute: { name: 'Brute blindée', hp: 60, damage: 21, interval: .95, speed: 58, range: 54, radius: 15, stepRate: 6, armor: 0, wallDamage: 18, wallInterval: .88, behavior: 'hunter', barY: -32, loot: [loot('b', 1, 1, 1), loot('plating', 1, 1, .1)] },
    stalker: { name: 'Traqueur', hp: 28, damage: 15, interval: .62, speed: 126, range: 54, radius: 15, stepRate: 9, armor: 0, wallDamage: 13, wallInterval: .72, behavior: 'hunter', barY: -32, loot: [loot('a', 1, 1, 1), loot('bio', 1, 1, .2)] },
    mite: { name: 'Essaimeur', hp: 15, damage: 6, interval: .6, speed: 138, range: 44, radius: 10, stepRate: 14, armor: 0, wallDamage: 5, wallInterval: .8, behavior: 'swarm', sense: 400, leash: 900, group: 3, barY: -24, loot: [loot('a', 1, 1, .5), loot('bio', 1, 1, .45)] },
    gnawer: { name: 'Rongeur de filon', hp: 46, damage: 14, interval: .85, speed: 96, range: 56, radius: 16, stepRate: 8, armor: .1, wallDamage: 20, wallInterval: .9, behavior: 'prospector', sense: 720, leash: 1000, group: 1, barY: -34, loot: [loot('ore', 2, 4, 1), loot('a', 1, 2, .5), loot('osmium', 1, 1, .1)] },
    prism: { name: 'Prismatide', hp: 54, damage: 17, interval: 2.1, speed: 88, range: 270, radius: 16, stepRate: 5, armor: .2, wallDamage: 10, wallInterval: 1.1, behavior: 'sniper', sense: 480, leash: 950, group: 1, ranged: true, barY: -38, loot: [loot('crystal', 1, 3, 1), loot('b', 1, 2, .5)] },
    carapace: { name: 'Carapacier', hp: 118, damage: 27, interval: 1.25, speed: 44, range: 62, radius: 22, stepRate: 4, armor: .4, wallDamage: 26, wallInterval: 1.1, behavior: 'guardian', sense: 290, leash: 560, group: 1, barY: -42, loot: [loot('plating', 2, 4, 1), loot('b', 1, 3, .8), loot('alloy', 1, 2, .35)] },
    lurker: { name: 'Rôdeur d’épaves', hp: 44, damage: 18, interval: .7, speed: 134, range: 56, radius: 15, stepRate: 10, armor: 0, wallDamage: 12, wallInterval: .8, behavior: 'ambusher', sense: 175, leash: 850, group: 1, barY: -34, loot: [loot('component', 1, 2, .7), loot('bio', 1, 2, .6), loot('a', 1, 2, .7)] },
    blight: { name: 'Putrescent', hp: 78, damage: 12, interval: 1, speed: 70, range: 58, radius: 18, stepRate: 5, armor: .25, wallDamage: 14, wallInterval: .9, behavior: 'contaminated', sense: 540, leash: 1200, group: 1, contaminates: 5, cloud: true, barY: -38, loot: [loot('b', 2, 4, 1), loot('bio', 1, 3, .9), loot('anomaly', 1, 1, .05)] },
    matriarch: { name: 'Matriarche du vide', hp: 340, damage: 26, interval: 1.6, speed: 82, range: 86, radius: 34, stepRate: 4, armor: .25, wallDamage: 34, wallInterval: 1.1, behavior: 'matriarch', sense: 560, leash: 1300, group: 1, brood: 'mite', rare: true, barY: -66, loot: [loot('anomaly', 1, 2, 1), loot('osmium', 2, 4, 1), loot('bio', 3, 5, 1), loot('b', 2, 5, 1)] },
    medusa: { name: 'Méduse ionique', hp: 60, damage: 11, interval: 1.2, speed: 60, range: 74, radius: 17, stepRate: 3, armor: 0, wallDamage: 8, wallInterval: 1.2, behavior: 'drifter', sense: 135, leash: 620, group: 1, disrupts: 3.5, barY: -38, loot: [loot('crystal', 1, 2, 1), loot('bio', 1, 2, .6), loot('b', 1, 2, .6)] },
    wraith: { name: 'Spectre des brumes', hp: 58, damage: 23, interval: 1.15, speed: 112, range: 58, radius: 16, stepRate: 5, armor: .1, wallDamage: 14, wallInterval: .9, behavior: 'phantom', sense: 470, leash: 1150, group: 1, barY: -38, loot: [loot('osmium', 1, 2, .5), loot('bio', 1, 2, .7), loot('b', 2, 4, 1), loot('anomaly', 1, 1, .12)] }
};
export const CREATURE_IDS = Object.keys(CREATURES);
export const creatureSpec = type => CREATURES[type] || CREATURES.skitter;
export const creatureType = type => CREATURES[type] ? type : 'skitter';
const DESCRIPTIONS = {
    skitter: 'Commun · fonce sur sa proie dès qu’il la perçoit.', brute: 'Lente et résistante · frappe fort au contact.', stalker: 'Rapide et fragile · attaque en rafales.',
    mite: 'Chasse en groupe · prend la fuite une fois isolé.', gnawer: 'Paisible · attaque ceux qui forent près de son filon.', prism: 'Garde ses distances · concentre un rayon visible avant de tirer.',
    carapace: 'Protège une ressource · blindage 40 %, abandonne la poursuite si l’on s’éloigne.', lurker: 'Se cache parmi les débris · bondit après un bref signal.', blight: 'Contamine au contact · laisse un nuage toxique à sa mort.', matriarch: 'Très rare · appelle des Essaimeurs lorsqu’elle est blessée.',
    medusa: 'Paisible à distance · sa décharge coupe quelques secondes le pistolet, l’extracteur et le scanner.', wraith: 'Disparaît dans la brume · ne peut être visé que lorsqu’il redevient visible.'
};
export const creatureDescription = type => DESCRIPTIONS[type] || '';

export function rollLoot(type, random = Math.random) {
    const drops = [];
    for (const entry of creatureSpec(type).loot) {
        if (random() >= entry.chance) continue;
        drops.push({ type: entry.type, amount: entry.min + Math.floor(random() * (entry.max - entry.min + 1)) });
    }
    return drops;
}
export function damageAfterArmor(type, amount) {
    return amount * (1 - (creatureSpec(type).armor || 0));
}
export function pickWeighted(table, random = Math.random) {
    const total = table.reduce((sum, [, weight]) => sum + weight, 0);
    let value = random() * total;
    for (const [id, weight] of table) { value -= weight; if (value < 0) return id; }
    return table[table.length - 1]?.[0];
}

const angleTo = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Decides what a regional creature does this frame. Pure apart from the mood fields it keeps on
 * the creature (calm, hidden, mood, moodClock), so the same rules are unit-tested and saved.
 * Returns { heading, speed } in creature units; speed 0 means it holds its position.
 */
export function thinkCreature(enemy, { target = null, elapsed = 0, dt = 0, allies = 0, alarmed = false, noise = null } = {}) {
    const spec = creatureSpec(enemy.type), home = { x: enemy.homeX ?? enemy.x, y: enemy.homeY ?? enemy.y };
    const distance = target ? gap(enemy, target) : Infinity, homeDistance = gap(enemy, home);
    const provoked = !!enemy.tookDamage || alarmed, targetFromHome = target ? gap(target, home) : Infinity;
    const phase = Number(enemy.id) || 1;
    enemy.moodClock = Math.max(0, (enemy.moodClock || 0) - dt);
    const roam = (radius, speed) => {
        if (homeDistance > radius) return { heading: angleTo(enemy, home), speed };
        enemy.wander = (enemy.wander ?? phase) + Math.sin(elapsed * .7 + phase) * dt * .9;
        return { heading: enemy.wander, speed: speed * .55 };
    };
    const settle = mood => { enemy.calm = true; enemy.mood = mood; };
    const hunt = (speed = spec.speed, sway = 0) => {
        enemy.calm = false; enemy.mood = 'hunt';
        if (distance < spec.range * .82) return { heading: angleTo(enemy, target), speed: 0 };
        return { heading: angleTo(enemy, target) + Math.sin(elapsed * 4 + phase * 1.7) * sway, speed };
    };
    const giveUp = () => { enemy.hitAt = 0; settle('return'); };

    if (!target) { if (spec.behavior === 'ambusher' && homeDistance < 40) enemy.hidden = true; if (spec.behavior === 'phantom') enemy.hidden = false; settle(enemy.hidden ? 'ambush' : 'calm'); return enemy.hidden ? { heading: enemy.face || 0, speed: 0 } : roam(180, 46); }

    switch (spec.behavior) {
        case 'swarm': {
            if (enemy.hp < enemy.max * .5 && allies < 1) { enemy.mood = 'flee'; enemy.hitAt = 0; enemy.calm = distance > 560; return { heading: angleTo(target, enemy), speed: distance > 560 ? 0 : spec.speed * 1.05 }; }
            if ((distance < spec.sense || provoked) && targetFromHome < spec.leash) return hunt(spec.speed, .65);
            giveUp(); return roam(170, 62);
        }
        case 'guardian': {
            if ((distance < spec.sense || provoked) && targetFromHome < spec.leash) return hunt();
            if (homeDistance > 46) { giveUp(); return { heading: angleTo(enemy, home), speed: spec.speed * .8 }; }
            settle('guard'); return { heading: distance < 620 ? angleTo(enemy, target) : enemy.face || 0, speed: 0 };
        }
        case 'prospector': {
            if (provoked && distance < spec.leash) enemy.moodClock = Math.max(enemy.moodClock, 2);
            if (noise && gap(enemy, noise) < spec.sense) enemy.moodClock = 7;
            if (enemy.moodClock > 0 && targetFromHome < spec.leash) return hunt(spec.speed, .15);
            giveUp(); return roam(130, 40);
        }
        case 'sniper': {
            if (!(distance < spec.sense || (provoked && distance < spec.leash))) { giveUp(); return roam(150, 40); }
            enemy.calm = false; enemy.mood = 'aim';
            const side = phase % 2 ? 1 : -1;
            if (distance < 150) return { heading: angleTo(target, enemy) + side * .4, speed: spec.speed };
            if (distance > spec.range * .9) return { heading: angleTo(enemy, target) + side * .25, speed: spec.speed };
            return { heading: angleTo(enemy, target) + side * Math.PI / 2, speed: enemy.hitAt > spec.interval * .45 ? 0 : spec.speed * .4 };
        }
        case 'ambusher': {
            if (enemy.hidden) {
                if (distance < spec.sense || provoked) { enemy.hidden = false; enemy.calm = false; enemy.mood = 'reveal'; enemy.moodClock = .75; enemy.hitAt = 0; }
                else { settle('ambush'); return { heading: enemy.face || 0, speed: 0 }; }
            }
            if (enemy.mood === 'reveal') {
                if (enemy.moodClock > 0) { enemy.hitAt = 0; return { heading: angleTo(enemy, target), speed: 0 }; }
                enemy.mood = 'dash'; enemy.moodClock = .9;
            }
            if (enemy.mood === 'dash' && enemy.moodClock > 0 && distance > spec.range * .8) { enemy.calm = false; return { heading: angleTo(enemy, target), speed: spec.speed * 1.75 }; }
            if (targetFromHome < spec.leash) return hunt(spec.speed, .3);
            giveUp();
            if (homeDistance < 34) { enemy.hidden = true; enemy.tookDamage = false; enemy.mood = 'ambush'; return { heading: enemy.face || 0, speed: 0 }; }
            return { heading: angleTo(enemy, home), speed: spec.speed };
        }
        case 'contaminated': {
            if ((distance < spec.sense || provoked) && targetFromHome < spec.leash) return hunt(spec.speed, .1);
            giveUp(); return roam(220, 38);
        }
        case 'drifter': {
            if ((distance < spec.sense || provoked && distance < 420) && targetFromHome < spec.leash) return hunt(spec.speed * (Math.sin(elapsed * 3 + phase) > -.2 ? 1.25 : .35), .2);
            if (distance > 420) enemy.tookDamage = false;
            giveUp(); return roam(240, 34);
        }
        case 'phantom': {
            if (!((distance < spec.sense || provoked) && targetFromHome < spec.leash)) { enemy.hidden = false; giveUp(); return roam(260, 44); }
            // 2.4 s faded, 2.8 s solid: it always shows itself before it can strike.
            const faded = (elapsed + phase * .77) % 5.2 < 2.4 && distance > 120;
            if (enemy.hidden && !faded) { enemy.mood = 'reveal'; enemy.moodClock = .5; enemy.hitAt = 0; }
            enemy.hidden = faded; enemy.calm = false;
            if (faded) { enemy.mood = 'fade'; enemy.hitAt = 0; return { heading: angleTo(enemy, target) + Math.sin(elapsed + phase) * .9, speed: spec.speed * 1.2 }; }
            if (enemy.mood === 'reveal' && enemy.moodClock > 0) { enemy.hitAt = 0; return { heading: angleTo(enemy, target), speed: spec.speed * .2 }; }
            return hunt(spec.speed, .35);
        }
        case 'matriarch': {
            if ((distance < spec.sense || provoked) && targetFromHome < spec.leash) return hunt(spec.speed * (enemy.hp < enemy.max * .35 ? 1.3 : 1));
            giveUp(); return homeDistance > 90 ? { heading: angleTo(enemy, home), speed: spec.speed * .7 } : roam(90, 26);
        }
        default: return hunt();
    }
}
