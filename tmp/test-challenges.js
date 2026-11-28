const fs = require('fs');
const path = require('path');

const templates = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'challenge_templates_v2.json'), 'utf8')
);
const appConfig = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'app_config_v2.json'), 'utf8')
);

// Extract evaluateCondition from js/utils/dailyChallenge.js so we test the REAL implementation
const dcPath = path.resolve(__dirname, '../js/utils/dailyChallenge.js');
const dcSrc = fs.readFileSync(dcPath, 'utf8');
const match = dcSrc.match(/export function evaluateCondition\(condition, gameStats\) \{[\s\S]*?\n\}/);
if (!match) {
    console.error('Could not extract evaluateCondition from dailyChallenge.js');
    process.exit(1);
}
const fnBody = match[0].replace('export function evaluateCondition', 'function evaluateCondition');
const evaluateCondition = new Function(`${fnBody}; return evaluateCondition;`)();

function buildPassingStats(cond) {
    const cfg = cond.config || {};
    const base = { gameId: 'test' };
    if (cfg.mode) base.mode = cfg.mode;
    if (cfg.difficulty) base.difficulty = cfg.difficulty;
    if (cfg.grid) base.grid = cfg.grid;

    switch (cond.type) {
        case 'surface_pct_gte': return { ...base, surfacePct: cond.value };
        case 'shovel_level_gte': return { ...base, shovelLevel: cond.value };
        case 'skiers_gte': return { ...base, skiers: cond.value };
        case 'coins_gte': return { ...base, coins: cond.value };
        case 'win_vs_ai': {
            const s = { ...base, wonVsAi: true };
            if (cfg.speed) s.ballSpeed = cfg.speed;
            if (cfg.paddleSize !== undefined) s.paddleSize = cfg.paddleSize;
            return s;
        }
        case 'beat_ai_expert': return { ...base, beatAiExpert: true };
        case 'survive_sec': return { ...base, survived: cond.value };
        case 'avg_reaction_lte_ms': return { ...base, avgReactionMs: cond.value };
        case 'finish_under_sec': return { ...base, finishedInSec: Math.max(0, cond.value - 1) };
        case 'finish_mode': return { ...base };
        case 'score_gte': return { ...base, score: cond.value };
        case 'tile_gte': return { ...base, maxTile: cond.value };
        case 'beat_world_record':
            if (cond.stat === 'score') return { ...base, beatWorldRecordScore: true };
            if (cond.stat === 'floors') return { ...base, beatWorldRecordFloors: true };
            return { ...base, beatWorldRecord: true };
        case 'beat_personal_best': return { ...base, beatPersonalBest: true };
        case 'wins_gte':
            if (cfg.mode === 'duo') return { ...base, mode: 'duo', wonDuo: cond.value };
            return { ...base, wins: cond.value };
        case 'altitude_and_land_km': return { ...base, landed: true, maxAltitudeKm: cond.value };
        case 'rocket_value_gte': return { ...base, rocketValue: cond.value };
        case 'altitude_km_gte': return { ...base, maxAltitudeKm: cond.value };
        case 'tickets_gte': return { ...base, totalTickets: cond.value };
        case 'win_streak_gte':
            if (cfg.game === 'scratch_card') return { ...base, scratchWinStreak: cond.value };
            return { ...base, winStreak: cond.value };
        case 'perfect_score': return { ...base, perfectMinigame: true };
        case 'distance_lte_m': return { ...base, distanceM: cond.value };
        case 'win_no_life_lost': return { ...base, noLifeLost: true };
        case 'brick_resistance_gte': return { ...base, brickResistance: cond.value };
        case 'score_lte': return { ...base, score: cond.value };
        case 'no_miss': return { ...base, noMiss: true };
        case 'play_once': return { ...base };
        case 'floors_gte': return { ...base, floors: cond.value };
        case 'reaction_lte_ms': return { ...base, reactionMs: cond.value };
        case 'balance_gte': return { ...base, balance: cond.value };
        case 'no_life_lost': return { ...base, noLifeLost: true };
        case 'rooms_no_life_lost': return { ...base, noLifeLost: true, rooms: cond.value };
        case 'grow_from_to': return { ...base, startBalance: cond.from, balance: cond.to };
        case 'lose_all': return { ...base, lostAll: true };
        case 'finish_with_brick_resistance': return { ...base, brickResistance: cond.value };
        default: return base;
    }
}

function buildFailingStats(cond) {
    if (cond.type === 'play_once') return null; // play_once always returns true
    const cfg = cond.config || {};
    const base = { gameId: 'test' };
    switch (cond.type) {
        case 'surface_pct_gte': return { ...base, surfacePct: cond.value - 1 };
        case 'shovel_level_gte': return { ...base, shovelLevel: cond.value - 1 };
        case 'skiers_gte': return { ...base, skiers: cond.value - 1 };
        case 'coins_gte': return { ...base, coins: cond.value - 1 };
        case 'win_vs_ai': return { ...base, wonVsAi: false };
        case 'beat_ai_expert': return { ...base, beatAiExpert: false };
        case 'survive_sec': return { ...base, survived: cond.value - 1 };
        case 'avg_reaction_lte_ms': return { ...base, avgReactionMs: cond.value + 1 };
        case 'finish_under_sec': return { ...base, finishedInSec: cond.value };
        case 'finish_mode': return { ...base, mode: '__wrong__' };
        case 'score_gte': return { ...base, score: cond.value - 1 };
        case 'tile_gte': return { ...base, maxTile: cond.value / 2 };
        case 'beat_world_record': return { ...base };
        case 'beat_personal_best': return { ...base, beatPersonalBest: false };
        case 'wins_gte': return { ...base, wins: cond.value - 1 };
        case 'altitude_and_land_km': return { ...base, landed: false, maxAltitudeKm: cond.value };
        case 'rocket_value_gte': return { ...base, rocketValue: cond.value - 1 };
        case 'altitude_km_gte': return { ...base, maxAltitudeKm: cond.value - 1 };
        case 'tickets_gte': return { ...base, totalTickets: cond.value - 1 };
        case 'win_streak_gte': return { ...base, winStreak: cond.value - 1 };
        case 'perfect_score': return { ...base, perfectMinigame: false };
        case 'distance_lte_m': return { ...base, distanceM: cond.value + 1 };
        case 'win_no_life_lost': return { ...base, noLifeLost: false };
        case 'brick_resistance_gte': return { ...base, brickResistance: cond.value - 1 };
        case 'score_lte': return { ...base, score: cond.value + 1 };
        case 'no_miss': return { ...base, noMiss: false };
        case 'floors_gte': return { ...base, floors: cond.value - 1 };
        case 'reaction_lte_ms': return { ...base, reactionMs: cond.value + 1 };
        case 'balance_gte': return { ...base, balance: cond.value - 1 };
        case 'no_life_lost': return { ...base, noLifeLost: false };
        case 'rooms_no_life_lost': return { ...base, noLifeLost: false, rooms: cond.value };
        case 'grow_from_to': return { ...base, startBalance: cond.from, balance: cond.to - 1 };
        case 'lose_all': return { ...base, lostAll: false };
        case 'finish_with_brick_resistance': return { ...base, brickResistance: cond.value - 1 };
        default: return base;
    }
}

let passed = 0;
let failed = 0;

if (appConfig.challenges.total !== templates.length) {
    console.error(`FAIL: appConfig total (${appConfig.challenges.total}) !== templates.length (${templates.length})`);
    process.exit(1);
}

for (const tpl of templates) {
    const passStats = buildPassingStats(tpl.condition);
    const failStats = buildFailingStats(tpl.condition);
    const okPass = evaluateCondition(tpl.condition, passStats) === true;
    const okFail = failStats === null ? true : evaluateCondition(tpl.condition, failStats) === false;
    const isNew = tpl._index >= 51;
    const hasLangs = !isNew || Boolean(tpl.title_fr && tpl.title_en && tpl.title_de && tpl.description_fr && tpl.description_en && tpl.description_de);
    const gameDirExists = fs.existsSync(path.resolve(__dirname, '..', tpl.gamePath));

    if (okPass && okFail && hasLangs && gameDirExists) {
        passed++;
    } else {
        failed++;
        console.error(`FAIL [${tpl._index}] ${tpl.gameId} (${tpl.condition.type}):`, { okPass, okFail, hasLangs, gameDirExists });
    }
}

console.log(`Tested ${templates.length} challenges: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
