/**
 * Moteur V4 de course : simulation tour par tour, pneus, usure, dépassements,
 * incidents, arrêts aux stands, DNF. Aucune dépendance au DOM.
 *
 * Fonctions publiques :
 *   initRaceState(save, roundId, startReactions, playerOptions)
 *   simulateLap(state)
 *   canPitThisLap(state, driverId)
 *   orderPitStop(state, driverId, compound, { pace, riskLevel })
 *   changePace(state, driverId, pace)
 *   finishRace(state, save)
 */
import {
  TYRE_DATA, TYRE_COMPOUNDS, RACE_POINTS, PACE_MULTIPLIERS,
  PIT_STOP_BASE, PIT_STOP_VARIANCE, DOUBLE_STACK_PENALTY,
  COMPOUND_RULE_PENALTY_SECONDS, MIN_DRY_COMPOUNDS,
  PUNCTURE_THRESHOLD, CLIFF_PENALTY_MAX_MS,
} from './constants.js';
import { circuitFor } from '../data/circuits-2026.js';
import { hashString, round2, weatherLabel } from './utils.js';
import { createWeatherState, advanceWeather, weatherCategory, recommendedCompound, normalizeRainProbability } from './weather.js';
import { weekendFor } from './weekend.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Pseudo-random déterministe basé sur une seed string.
 * Retourne un nombre dans [0, 1).
 */
function seededRandom(seed) {
  return (hashString(String(seed)) % 10_000) / 10_000;
}

/**
 * Ordre de classement : les pilotes en course d'abord (temps total croissant), puis les abandons,
 * celui qui a tenu le plus de tours en premier (égalité : position sur la grille).
 */
function compareClassification(a, b) {
  const aOut = a.status === 'dnf';
  const bOut = b.status === 'dnf';
  if (aOut !== bOut) return aOut ? 1 : -1;
  if (aOut) return (b.dnfLap || 0) - (a.dnfLap || 0) || a.gridPosition - b.gridPosition;
  return a.totalTime - b.totalTime;
}

/** Moyenne des 3 départements d'une équipe. */
function teamRating(team) {
  return (team.departmentRatings.aero + team.departmentRatings.chassis + team.departmentRatings.power) / 3;
}

// ────────────────────────────────────────────────────────
// Initialisation
// ────────────────────────────────────────────────────────

/**
 * Crée l'état de course à partir de la sauvegarde et de la grille de départ.
 *
 * @param {object} save           La sauvegarde complète.
 * @param {string} roundId        ID de la manche (ex: 'australia').
 * @param {object} startReactions Map driverId → bonus [-1, 1] issu du mini-jeu Lights Out.
 * @param {object} playerOptions  Map driverId → { compound, pace, riskLevel, plannedStops: [{ lap, compound }] }
 * @returns {object} raceState
 */
export function initRaceState(save, roundId, startReactions = {}, playerOptions = {}) {
  const weekend = weekendFor(save, roundId);
  const circuit = circuitFor(roundId);
  const grid = weekend.qualifying.grid;
  const driversMap = new Map(save.drivers.map((d) => [d.id, d]));
  const teamsMap = new Map(save.teams.map((t) => [t.id, t]));

  // La météo de départ est calculée une seule fois par weekendFor et persistée.
  // Ne jamais refaire un tirage ici : la stratégie et le moteur lisent la même valeur.
  const weatherChanges = [];
  const startMm = Number.isFinite(weekend.startMm) ? weekend.startMm : 0;
  const startCategory = weatherCategory(startMm);

  // Construire les entrées de course
  const entries = grid.map((row) => {
    const driver = driversMap.get(row.driverId);
    const team = teamsMap.get(driver.teamId);
    const isPlayer = driver.teamId === save.playerTeamId;
    const opts = playerOptions[driver.id];
    const aiStrat = isPlayer ? null : generateAiRaceStrategy(save.saveId, roundId, driver, team, weekend, circuit, { mm: startMm, category: startCategory });

    const startCompound = opts?.compound || aiStrat?.compound || 'medium';
    const pace = opts?.pace || aiStrat?.pace || 'balanced';
    const riskLevel = opts?.riskLevel || aiStrat?.riskLevel || 'normal';
    const plannedStops = opts?.plannedStops || aiStrat?.plannedStops || [];

    return {
      driverId: driver.id,
      teamId: driver.teamId,
      position: row.position,
      gridPosition: row.position,
      gap: 0,
      lapTime: 0,
      tyres: { compound: startCompound, wear: 100, lapsOn: 0 },
      compoundsUsed: new Set([startCompound]),
      pitStops: [],
      pitThisLap: false,
      status: 'racing',
      dnfReason: null,
      damage: 0,
      pace,
      riskLevel,
      plannedStops,
      totalTime: 0,
      isPlayer,
    };
  });

  // Appliquer le départ (premier tour simulé à l'init)
  applyRaceStart(entries, driversMap, startReactions, save.saveId, roundId);

  const state = {
    roundId,
    circuitId: circuit.id,
    laps: circuit.laps,
    currentLap: 0,
    weather: startCategory,
    startMm,
    currentMm: startMm,
    rainProbability: normalizeRainProbability(circuit.rainProbability),
    weatherState: createWeatherState(startMm, circuit.rainProbability),
    weatherChanges,
    entries,
    log: [],
    completed: false,
    results: null,
    _circuit: circuit,
    _driversMap: driversMap,
    _teamsMap: teamsMap,
    _saveId: save.saveId,
    _playerTeamId: save.playerTeamId,
  };

  return state;
}

/**
 * Sérialise l'état de course pour la sauvegarde (supprime les objets Map et Set).
 */
export function serializeRaceState(state) {
  if (!state) return null;
  return {
    ...state,
    entries: state.entries.map((e) => ({
      ...e,
      compoundsUsed: [...e.compoundsUsed],
    })),
    _circuit: undefined,
    _driversMap: undefined,
    _teamsMap: undefined,
  };
}

/**
 * Restaure un état de course depuis la sauvegarde.
 */
export function deserializeRaceState(data, save, roundId) {
  if (!data) return null;
  const circuit = circuitFor(roundId);
  const driversMap = new Map(save.drivers.map((d) => [d.id, d]));
  const teamsMap = new Map(save.teams.map((t) => [t.id, t]));
  return {
    ...data,
    startMm: Number.isFinite(data.startMm) ? data.startMm : (save.weekends?.[roundId]?.startMm ?? 0),
    currentMm: Math.min(6, Math.max(0, Number.isFinite(data.currentMm) ? data.currentMm : (save.weekends?.[roundId]?.currentMm ?? data.startMm ?? 0))),
    weatherState: data.weatherState && typeof data.weatherState === 'object'
      ? { ...data.weatherState, mm: Math.min(6, Math.max(0, Number(data.weatherState.mm ?? data.currentMm ?? 0))) }
      : createWeatherState(Number.isFinite(data.currentMm) ? data.currentMm : (save.weekends?.[roundId]?.currentMm ?? data.startMm ?? 0), circuit.rainProbability),
    weather: weatherCategory(Number.isFinite(data.currentMm) ? data.currentMm : (save.weekends?.[roundId]?.currentMm ?? data.startMm ?? 0)),
    entries: data.entries.map((e) => ({
      ...e,
      compoundsUsed: new Set(e.compoundsUsed),
    })),
    _circuit: circuit,
    _driversMap: driversMap,
    _teamsMap: teamsMap,
    _saveId: save.saveId,
    _playerTeamId: save.playerTeamId,
  };
}

// ────────────────────────────────────────────────────────
// Météo
// ────────────────────────────────────────────────────────

function getCurrentWeather(state) { return weatherCategory(state.currentMm, state.weather); }
function updateTrackWater(state, lap) {
  const old = state.currentMm;
  let randomIndex = 0;
  const rng = () => seededRandom(`${state._saveId}-${state.roundId}-weather-${lap}-${randomIndex++}-${Math.floor(state.weatherState?.remaining || 0)}-${state.weatherState?.state || 'stable'}`);
  // Seed distinct par tour : la météo reste déterministe, mais sa machine est sérialisable.
  state.weatherState = advanceWeather(state.weatherState || createWeatherState(old, state.rainProbability), state.rainProbability, rng);
  state.currentMm = clamp(state.weatherState.mm, 0, 6);
  state.weather = weatherCategory(state.currentMm, state.weather);
  return old;
}

// ────────────────────────────────────────────────────────
// Départ de course
// ────────────────────────────────────────────────────────

function applyRaceStart(entries, driversMap, reactions, saveId, roundId) {
  for (const entry of entries) {
    const driver = driversMap.get(entry.driverId);
    const reactionBonus = clamp(Number(reactions[entry.driverId]) || 0, -1, 1);
    const startSkill = (driver.stats.start / 100) * 3;
    const aggressionFactor = driver.stats.aggression > 85 ? 1.2 : 1;
    const rng = (seededRandom(`${saveId}-${roundId}-start-${entry.driverId}`) - 0.5) * 3;
    const delta = Math.round((reactionBonus * 2 + startSkill + rng) * aggressionFactor);
    entry._startDelta = clamp(delta, -5, 5);
  }

  // Trier par position initiale + delta, en gardant les bornes [1, entries.length]
  const sorted = [...entries].sort((a, b) => {
    const posA = a.gridPosition - (a._startDelta || 0);
    const posB = b.gridPosition - (b._startDelta || 0);
    return posA - posB || a.gridPosition - b.gridPosition;
  });

  sorted.forEach((entry, i) => {
    entry.position = i + 1;
    delete entry._startDelta;
  });

  // Réattribuer dans le tableau d'origine
  const posMap = new Map(sorted.map((e) => [e.driverId, e.position]));
  for (const entry of entries) {
    entry.position = posMap.get(entry.driverId);
  }
}

// ────────────────────────────────────────────────────────
// Stratégie IA
// ────────────────────────────────────────────────────────

function generateAiRaceStrategy(saveId, roundId, driver, team, weekend, circuit, startingWeather) {
  const roll = seededRandom(`${saveId}-${roundId}-racestrat-${driver.id}`);
  const weather = startingWeather?.category || weatherCategory(Number(weekend.currentMm ?? weekend.startMm ?? 0));

  if (weather === 'wet') {
    return { compound: 'wet', pace: 'balanced', riskLevel: 'normal', plannedStops: [{ lap: Math.floor(circuit.laps * 0.5), compound: 'intermediate' }] };
  }
  if (weather === 'damp') {
    return { compound: 'intermediate', pace: 'balanced', riskLevel: 'normal', plannedStops: [{ lap: Math.floor(circuit.laps * 0.45), compound: 'medium' }] };
  }

  // Sec : choisir en fonction du circuit et du profil
  const tyreSkill = driver.stats.tyres;
  if (roll > 0.7) {
    // Stratégie agressive : soft → hard
    const stopLap = Math.floor(circuit.laps * (0.28 + (roll - 0.7) * 0.3));
    return { compound: 'soft', pace: tyreSkill > 85 ? 'aggressive' : 'balanced', riskLevel: 'normal', plannedStops: [{ lap: stopLap, compound: 'hard' }] };
  }
  if (roll > 0.35) {
    // Stratégie standard : medium → hard
    const stopLap = Math.floor(circuit.laps * (0.42 + (roll - 0.35) * 0.2));
    return { compound: 'medium', pace: 'balanced', riskLevel: 'normal', plannedStops: [{ lap: stopLap, compound: 'hard' }] };
  }
  // Stratégie conservative : hard → medium (rare, circuits à faible usure)
  const stopLap = Math.floor(circuit.laps * (0.55 + roll * 0.15));
  return { compound: 'hard', pace: 'cautious', riskLevel: 'low', plannedStops: [{ lap: stopLap, compound: 'medium' }] };
}

// ────────────────────────────────────────────────────────
// Simulation d'un tour
// ────────────────────────────────────────────────────────

/**
 * Simule un tour de course. Modifie `state` en place.
 * @returns {{ events: string[], completed: boolean }}
 */
export function simulateLap(state) {
  // Snapshot taken before any lap computation: this is the only baseline used
  // to identify a position change in the standings rendered after this lap.
  const oldPositions = new Map(state.entries.map((e) => [e.driverId, e.position]));
  for (const entry of state.entries) entry._posDiff = 0;

  state.currentLap++;
  const lap = state.currentLap;
  const circuit = state._circuit;
  const events = [];
  const previousWeather = state._lastWeather || state.weather;
  updateTrackWater(state, lap);
  const weather = getCurrentWeather(state);

  // Annoncer un changement de météo
  if (weather !== previousWeather) {
    events.push(`Météo : la piste passe à ${weatherLabel(weather).toLowerCase()} (${state.currentMm.toFixed(1)} mm).`);
  }
  state._lastWeather = weather;

  const active = state.entries.filter((e) => e.status === 'racing');
  const pitsThisLap = new Map(); // teamId → count (pour double-stack)

  for (const entry of active) {
    const driver = state._driversMap.get(entry.driverId);
    const team = state._teamsMap.get(entry.teamId);
    const paceM = PACE_MULTIPLIERS[entry.pace] || PACE_MULTIPLIERS.balanced;
    const tyreD = TYRE_DATA[entry.tyres.compound] || TYRE_DATA.medium;
    entry.pitThisLap = false;

    if (entry._orderedPitCompound) {
      entry.pitThisLap = true;
      entry._pitCompound = entry._orderedPitCompound;
      entry._pitPace = entry._orderedPitPace;
      entry._pitRisk = entry._orderedPitRisk;
      delete entry._orderedPitCompound;
      delete entry._orderedPitPace;
      delete entry._orderedPitRisk;
    }

    // ── Arrêt aux stands planifié ──
    if (entry.plannedStops.length > 0) {
      const nextStop = entry.plannedStops[0];
      if (lap >= nextStop.lap || entry.tyres.wear <= tyreD.cliff + 5) {
        if (!entry.isPlayer) {
          entry.pitThisLap = true;
          entry._pitCompound = nextStop.compound;
          entry.plannedStops.shift();
        } else if (lap === nextStop.lap) {
          entry._needsPitWarning = true;
          // On ne le shift pas ici, on le laissera pour que le joueur gère, 
          // ou on le retire quand le joueur clique sur Pit.
        }
      }
    }

    // ── IA : arrêt d'urgence si usure critique ──
    if (!entry.isPlayer && !entry.pitThisLap && entry.tyres.wear <= 8) {
      entry.pitThisLap = true;
      entry._pitCompound = recommendedCompound(state.currentMm);
    }

    // ── IA : changement de pneus si météo change ──
    if (!entry.isPlayer && !entry.pitThisLap && weather !== previousWeather) {
      const currentIsWet = entry.tyres.compound === 'wet' || entry.tyres.compound === 'intermediate';
      const recommended = recommendedCompound(state.currentMm);
      if (entry.tyres.compound !== recommended && ((weather === 'wet' && recommended === 'wet') || (weather === 'damp' && recommended === 'intermediate') || (weather === 'dry' && currentIsWet))) {
        entry.pitThisLap = true;
        entry._pitCompound = recommended;
      }
    }

    // ── Usure des pneus ──
    const wearLoss = tyreD.wearRate * circuit.tyreWear * paceM.wear * (1 + entry.damage * 0.003);
    entry.tyres.wear = Math.max(0, round2(entry.tyres.wear - wearLoss));
    entry.tyres.lapsOn++;

    // ── Temps au tour (V4.1 : formule additive) ──
    // 1) Performance pilote+écurie → timeFactor (1.0 = parfait, ~1.03 = faible)
    const driverPerf = (
      driver.stats.raceManagement * 0.25 +
      driver.stats.attack * 0.20 +
      driver.stats.overtaking * 0.10 +
      driver.stats.tyres * 0.20 +
      teamRating(team) * 0.25
    ) / 100;
    const timeFactor = 1.0 + (1.0 - driverPerf) * 0.03;

    // 2) Composé de pneu → malus additif en ms
    const tyrePenalty = tyreD.gripPenaltyMs;

    // 3) Usure au-delà du cliff → pénalité progressive (0 au cliff → CLIFF_PENALTY_MAX_MS à 0%)
    let wearPenalty = 0;
    if (entry.tyres.wear < tyreD.cliff) {
      const degradation = 1 - (entry.tyres.wear / tyreD.cliff);
      wearPenalty = Math.round(CLIFF_PENALTY_MAX_MS * degradation);
    }

    // 4) Pénalité de pneus inadéquats à la météo
    const wetCompound = entry.tyres.compound === 'wet' || entry.tyres.compound === 'intermediate';
    let weatherPenalty = 0;
    if (weather === 'wet' && entry.tyres.compound !== 'wet') weatherPenalty = 6000;
    else if (weather === 'damp' && entry.tyres.compound !== 'intermediate') weatherPenalty = 2000;
    else if (weather === 'dry' && wetCompound) weatherPenalty = 4000;

    // 5) Dégâts, variance
    const damagePenalty = entry.damage * 15;
    const variance = (seededRandom(`${state._saveId}-${state.roundId}-lap${lap}-${entry.driverId}`) - 0.5) * 800;

    const lapTimeMs = Math.round(
      circuit.lapTimeBase * timeFactor * paceM.lapTimeFactor
      + tyrePenalty + wearPenalty + weatherPenalty + damagePenalty + variance
    );
    entry.lapTime = lapTimeMs;

    // ── Arrêt aux stands ──
    if (entry.pitThisLap) {
      const teamPits = pitsThisLap.get(entry.teamId) || 0;
      pitsThisLap.set(entry.teamId, teamPits + 1);
      const stackPenalty = teamPits > 0 ? DOUBLE_STACK_PENALTY : 0;
      const pitVariance = seededRandom(`${state._saveId}-pit-${lap}-${entry.driverId}`) * PIT_STOP_VARIANCE;
      const pitTime = (circuit.pitLossSeconds + PIT_STOP_BASE + pitVariance + stackPenalty) * 1000;

      const newCompound = entry._pitCompound || 'medium';
      const oldCompound = entry.tyres.compound;
      entry.tyres = { compound: newCompound, wear: 100, lapsOn: 0 };
      entry.compoundsUsed.add(newCompound);
      entry.pitStops.push({ lap, fromCompound: oldCompound, toCompound: newCompound, durationMs: Math.round(pitTime) });
      entry.totalTime += Math.round(pitTime);
      delete entry._pitCompound;

      // Rythme et risque choisis pour le relais suivant (arrêt ordonné par le joueur) : effectifs dès le tour d'après.
      if (entry._pitPace && PACE_MULTIPLIERS[entry._pitPace]) entry.pace = entry._pitPace;
      if (entry._pitRisk) entry.riskLevel = entry._pitRisk;
      delete entry._pitPace;
      delete entry._pitRisk;

      events.push(`Tour ${lap} : 🔧 ${driver.name} s'arrête aux stands → ${TYRE_DATA[newCompound] ? newCompound.charAt(0).toUpperCase() + newCompound.slice(1) : newCompound}.${stackPenalty > 0 ? ' (double arrêt !)' : ''}`);
    }

    // Sauvegarder pour l'interpolation de l'UI
    entry._oldTotalTime = entry.totalTime;
    entry.totalTime += lapTimeMs;

    // ── Incidents ──
    const incidentResult = checkIncident(state, entry, driver, weather, lap, paceM);
    if (incidentResult) {
      events.push(incidentResult.message);
      if (incidentResult.dnf) {
        entry.status = 'dnf';
        entry.dnfReason = incidentResult.reason;
        entry.dnfKind = incidentResult.kind || 'mechanical';
        entry.dnfLap = lap;
        entry.totalTime = Infinity;
      }
    }
  }

  // ── Dépassements ──
  const racingEntries = state.entries.filter((e) => e.status === 'racing');
  racingEntries.sort((a, b) => a.totalTime - b.totalTime);

  for (let i = 1; i < racingEntries.length; i++) {
    const attacker = racingEntries[i];
    const defender = racingEntries[i - 1];
    const gapMs = attacker.totalTime - defender.totalTime;

    // Possibilité de dépassement si l'écart est serré et l'attaquant est plus rapide ce tour
    if (gapMs < 1200 && attacker.lapTime < defender.lapTime) {
      const attackerDriver = state._driversMap.get(attacker.driverId);
      const defenderDriver = state._driversMap.get(defender.driverId);
      const overtakingSkill = attackerDriver.stats.overtaking / 100;
      const defenseSkill = defenderDriver.stats.aggression / 100;
      const speedAdvantage = attacker.lapTime < defender.lapTime ? 0.12 : -0.08;
      const circuitFactor = 1 - circuit.overtakingDifficulty;

      const chance = ((overtakingSkill - defenseSkill * 0.6) * 0.15 + speedAdvantage * circuitFactor) / 3;
      const roll = seededRandom(`${state._saveId}-overtake-${lap}-${attacker.driverId}-${defender.driverId}`);

      if (roll < Math.max(0.01, chance)) {
        // Place the attacker just ahead so the pass is reflected by the standings.
        const passMarginMs = Math.max(30, Math.min(150, Math.round(gapMs * 0.15)));
        const gainedPosition = defender.position;
        const lostPosition = attacker.position;
        attacker.totalTime = defender.totalTime - passMarginMs;

        events.push(`Tour ${lap} : 🏎️ ${attackerDriver.name} gagne P${gainedPosition}, ${defenderDriver.name} perd P${lostPosition}.`);

        // Contact possible lors du dépassement
        const contactRoll = seededRandom(`${state._saveId}-contact-${lap}-${attacker.driverId}`);
        if (contactRoll < chance * 0.15) {
          const damageAmount = Math.round(5 + contactRoll * 25);
          defender.damage = Math.min(100, defender.damage + damageAmount);
          events.push(`Tour ${lap} : 💥 Contact ! ${defenderDriver.name} subit des dégâts (${damageAmount}).`);
        }
      }
    }
  }

  // ── Mise à jour des positions ──
  const allSorted = [...state.entries].sort(compareClassification);

  const playerOvertakes = [];

  allSorted.forEach((entry, i) => {
    const newPos = i + 1;
    const oldPos = oldPositions.get(entry.driverId) || newPos;
    entry.position = newPos;
    entry._posDiff = oldPos - newPos; // >0 si gagné, <0 si perdu

    if (entry.status === 'racing' && entry.isPlayer && entry._posDiff !== 0) {
      if (entry._posDiff > 0) {
        const overtaken = allSorted.find(e => oldPositions.get(e.driverId) < oldPos && e.position > newPos);
        if (overtaken) playerOvertakes.push({ type: 'gained', driverId: entry.driverId, otherId: overtaken.driverId, pos: newPos });
      } else {
        const passedBy = allSorted.find(e => oldPositions.get(e.driverId) > oldPos && e.position < newPos);
        if (passedBy) playerOvertakes.push({ type: 'lost', driverId: entry.driverId, otherId: passedBy.driverId, pos: newPos });
      }
    }
  });

  // Calculer les écarts
  const leader = allSorted.find((e) => e.status === 'racing');
  if (leader) {
    for (const entry of allSorted) {
      entry.gap = entry.status === 'racing' ? round2((entry.totalTime - leader.totalTime) / 1000) : null;
    }
  }

  // ── Course terminée ? ──
  const completed = lap >= state.laps;
  if (completed) state.completed = true;

  return { events, completed, playerOvertakes };
}

// ────────────────────────────────────────────────────────
// Incidents
// ────────────────────────────────────────────────────────

function checkIncident(state, entry, driver, weather, lap, paceM) {
  const seed = `${state._saveId}-incident-${lap}-${entry.driverId}`;
  const roll = seededRandom(seed);

  // Probabilité de base : ~0.2% par tour
  let prob = 0.002;

  // V4.1 — Risque progressif de crevaison basé sur PUNCTURE_THRESHOLD (30%)
  if (entry.tyres.wear <= 0) {
    prob = 0.80; // 80% à 0% d'état
  } else if (entry.tyres.wear < 5) {
    prob *= 6.0;
  } else if (entry.tyres.wear < 15) {
    prob *= 3.0;
  } else if (entry.tyres.wear < PUNCTURE_THRESHOLD) {
    // Progression graduelle : ×1 à 30% → ×1.5 à 15%
    prob *= (1 + (PUNCTURE_THRESHOLD - entry.tyres.wear) / PUNCTURE_THRESHOLD);
  }
  // Au-dessus du seuil : pas de malus d'usure sur les incidents

  if (weather === 'wet') prob *= 1.8;
  if (weather === 'damp') prob *= 1.3;
  if (entry.tyres.wear > 0) prob *= paceM.incident;
  if (entry.damage > 0) prob *= (1 + entry.damage / 50);
  if (lap === 1) prob *= 2.5;

  // La compétence réduit les incidents
  const safetyFactor = (driver.stats.raceManagement / 100) * 0.4 + 0.6;
  prob /= safetyFactor;

  if (roll >= prob) return null;

  // Déterminer le type d'incident
  const typeRoll = seededRandom(seed + '-type');
  const driverName = driver.name;

  // Si les pneus sont sous le seuil de crevaison, la crevaison est plus probable
  const punctureBias = entry.tyres.wear < PUNCTURE_THRESHOLD ? 0.15 : 0;

  if (typeRoll < 0.40 - punctureBias) {
    const timeLoss = Math.round(1000 + typeRoll * 4000);
    entry.totalTime += timeLoss;
    return { message: `Tour ${lap} : ⚠️ ${driverName} fait une erreur et perd ${(timeLoss / 1000).toFixed(1)}s.`, reason: null, dnf: false };
  }
  if (typeRoll < 0.55 - punctureBias) {
    const dmg = Math.round(10 + typeRoll * 30);
    entry.damage = Math.min(100, entry.damage + dmg);
    return { message: `Tour ${lap} : 🔶 ${driverName} endommage son aileron (+${dmg} dégâts).`, reason: null, dnf: false };
  }
  if (typeRoll < 0.80) {
    // Crevaison → pit stop forcé
    entry.pitThisLap = true;
    entry._pitCompound = recommendedCompound(state.currentMm);
    entry.totalTime += 15_000;
    return { message: `Tour ${lap} : 💨 Crevaison pour ${driverName} ! Arrêt forcé.`, reason: null, dnf: false };
  }
  const cause = pickDnfCause(entry, driver, weather, lap, seed);
  const message = cause.kind === 'accident'
    ? `Tour ${lap} : 💥 ${driverName} est victime d'un accident et abandonne (${cause.reason}).`
    : `Tour ${lap} : ❌ ${driverName} abandonne (${cause.reason}).`;
  return { message, reason: cause.reason, kind: cause.kind, dnf: true };
}

/** Causes d'abandon : `weight` = poids de base, ajusté par le contexte dans pickDnfCause. */
const DNF_CAUSES = Object.freeze([
  { reason: 'Problème moteur', kind: 'mechanical', weight: 10 },
  { reason: 'Problème de boîte de vitesses', kind: 'mechanical', weight: 8 },
  { reason: 'Panne hydraulique', kind: 'mechanical', weight: 6 },
  { reason: 'Surchauffe', kind: 'mechanical', weight: 6 },
  { reason: 'Problème de freins', kind: 'mechanical', weight: 6 },
  { reason: 'Panne électrique', kind: 'mechanical', weight: 5 },
  { reason: 'Fuite d’huile', kind: 'mechanical', weight: 4 },
  { reason: 'Sortie de piste', kind: 'accident', weight: 12 },
  { reason: 'Tête-à-queue', kind: 'accident', weight: 6 },
  { reason: 'Contact avec le mur', kind: 'accident', weight: 6 },
  { reason: 'Collision', kind: 'accident', weight: 8 },
  { reason: 'Suspension cassée', kind: 'damage', weight: 0 },
  { reason: 'Dommages accumulés', kind: 'damage', weight: 0 },
]);

/**
 * Choisit la cause d'un abandon, de façon déterministe (seed) mais selon le contexte :
 * pluie, pneus usés et pilote peu fiable favorisent les accidents ; les dégâts favorisent la casse mécanique.
 */
function pickDnfCause(entry, driver, weather, lap, seed) {
  const skill = 1.6 - driver.stats.raceManagement / 100;
  const wetFactor = weather === 'wet' ? 2 : weather === 'damp' ? 1.4 : 1;
  const wornTyres = entry.tyres.wear < PUNCTURE_THRESHOLD ? 1.4 : 1;
  const weights = DNF_CAUSES.map((cause) => {
    if (cause.kind === 'accident') {
      let w = cause.weight * skill * wetFactor * wornTyres;
      if (cause.reason === 'Collision' && lap === 1) w *= 3;
      if (cause.reason === 'Tête-à-queue') w *= wetFactor;
      return w;
    }
    if (cause.kind === 'mechanical') return cause.weight * (1 + entry.damage / 100);
    if (cause.reason === 'Suspension cassée') return entry.damage >= 25 ? 10 : 0;
    return entry.damage >= 40 ? 14 : 0; // Dommages accumulés
  });
  const total = weights.reduce((sum, w) => sum + w, 0);
  let pick = seededRandom(`${seed}-cause`) * total;
  for (let i = 0; i < DNF_CAUSES.length; i++) {
    pick -= weights[i];
    if (pick <= 0 && weights[i] > 0) return DNF_CAUSES[i];
  }
  return DNF_CAUSES[0];
}

// ────────────────────────────────────────────────────────
// Actions du joueur
// ────────────────────────────────────────────────────────

/** Vérifie si un pilote peut faire un arrêt au prochain tour. */
export function canPitThisLap(state, driverId) {
  const entry = state.entries.find((e) => e.driverId === driverId);
  if (!entry || entry.status !== 'racing') return false;
  if (state.currentLap >= state.laps - 1) return false; // pas d'arrêt au dernier tour
  return true;
}

/**
 * Programme un arrêt aux stands pour le prochain tour simulé.
 * `options.pace` et `options.riskLevel` (facultatifs) s'appliquent au relais qui suit l'arrêt.
 */
export function orderPitStop(state, driverId, compound, options = {}) {
  if (!TYRE_COMPOUNDS.includes(compound)) return { ok: false, error: 'Composé invalide.' };
  const { pace, riskLevel } = options;
  if (pace != null && !PACE_MULTIPLIERS[pace]) return { ok: false, error: 'Rythme invalide.' };
  if (riskLevel != null && !['low', 'normal', 'high'].includes(riskLevel)) return { ok: false, error: 'Niveau de risque invalide.' };
  const entry = state.entries.find((e) => e.driverId === driverId);
  if (!entry) return { ok: false, error: 'Pilote introuvable.' };
  if (entry.status !== 'racing') return { ok: false, error: 'Ce pilote a abandonné.' };

  // Un arrêt manuel remplace le prochain arrêt planifié (une seule fois, même si l'ordre est modifié ensuite).
  const alreadyOrdered = Boolean(entry._orderedPitCompound);
  entry._orderedPitCompound = compound;
  if (pace != null) entry._orderedPitPace = pace; else delete entry._orderedPitPace;
  if (riskLevel != null) entry._orderedPitRisk = riskLevel; else delete entry._orderedPitRisk;

  if (!alreadyOrdered && entry.plannedStops.length > 0) {
    entry.plannedStops.shift();
  }

  return { ok: true };
}

/** Change le rythme de course d'un pilote. */
export function changePace(state, driverId, pace) {
  if (!PACE_MULTIPLIERS[pace]) return { ok: false, error: 'Rythme invalide.' };
  const entry = state.entries.find((e) => e.driverId === driverId);
  if (!entry) return { ok: false, error: 'Pilote introuvable.' };
  if (entry.status !== 'racing') return { ok: false, error: 'Ce pilote a abandonné.' };
  entry.pace = pace;
  return { ok: true };
}

// ────────────────────────────────────────────────────────
// Fin de course
// ────────────────────────────────────────────────────────

/**
 * Finalise la course : applique les pénalités, calcule les points,
 * met à jour les classements et les gains.
 */
export function finishRace(state, save) {
  const weekend = weekendFor(save, state.roundId);
  if (weekend.race?.results) return { ok: false, error: 'Cette course est déjà terminée.' };
  if (typeof window !== 'undefined') import('../../../../js/utils/dailyChallenge.js').then(m => m.checkDailyChallenge({ gameId: 'race-manager' })).catch(() => {});

  const weather = getCurrentWeather(state);
  const wasDry = weatherCategory(state.currentMm, state.weather) === 'dry';

  // Appliquer la pénalité des composés si course sèche
  for (const entry of state.entries) {
    if (entry.status === 'dnf') continue;
    if (wasDry) {
      const dryCompounds = [...entry.compoundsUsed].filter((c) => c !== 'wet' && c !== 'intermediate');
      if (dryCompounds.length < MIN_DRY_COMPOUNDS) {
        entry.totalTime += COMPOUND_RULE_PENALTY_SECONDS * 1000;
        state.log.push(`Pénalité de ${COMPOUND_RULE_PENALTY_SECONDS}s pour ${state._driversMap.get(entry.driverId).name} : règle des 2 composés non respectée.`);
      }
    }
  }

  // Tri final
  const sorted = [...state.entries].sort(compareClassification);

  const results = sorted.map((entry, i) => {
    const points = entry.status === 'racing' ? (RACE_POINTS[i] || 0) : 0;
    return {
      driverId: entry.driverId,
      teamId: entry.teamId,
      position: i + 1,
      gridPosition: entry.gridPosition,
      points,
      status: entry.status,
      dnfReason: entry.dnfReason,
      dnfLap: entry.dnfLap ?? null,
      dnfKind: entry.dnfKind ?? null,
      totalTimeMs: entry.status === 'racing' ? entry.totalTime : null,
      gap: entry.status === 'racing' && i > 0 ? round2((entry.totalTime - sorted[0].totalTime) / 1000) : 0,
      tyresUsed: [...entry.compoundsUsed],
      pitStops: entry.pitStops.length,
      damage: entry.damage,
    };
  });

  // Gains financiers pour l'écurie du joueur
  const playerResults = results.filter((r) => r.teamId === state._playerTeamId);
  const bestFinish = Math.min(...playerResults.map((r) => r.position));
  const totalPoints = playerResults.reduce((sum, r) => sum + r.points, 0);
  const positionsGained = playerResults.reduce((sum, r) => sum + Math.max(0, r.gridPosition - r.position), 0);
  const moneyGain = round2((RACE_POINTS[bestFinish - 1] || 0) * 0.5 + positionsGained * 0.1);

  const playerTeam = save.teams.find((t) => t.id === save.playerTeamId);
  if (playerTeam) playerTeam.balance = round2(playerTeam.balance + moneyGain);

  // Mise à jour des classements
  updateStandings(save, results);

  // Évolution des stats pilotes
  const statChanges = applyRaceStatChanges(save, results);

  // Marquer la course comme terminée
  if (!save.calendar.completedRounds.includes(state.roundId)) {
    save.calendar.completedRounds.push(state.roundId);
  }

  const rewards = { points: totalPoints, money: moneyGain, statChanges };

  weekend.race = {
    state: null, // On ne garde pas l'état complet après la fin
    results,
    completedAt: save.gameDate,
    rewards,
    log: state.log.slice(0, 100),
  };

  save.eventLog.unshift({
    id: `${state.roundId}-race`,
    date: save.gameDate,
    type: 'race',
    message: `Course R${save.calendar.currentRound} terminée. ${playerResults.map((r) => `${state._driversMap.get(r.driverId).name} P${r.position}`).join(', ')}. +${formatPoints(totalPoints)} pts, +${round2(moneyGain)} M€.`,
  });
  save.eventLog = save.eventLog.slice(0, 60);

  state.results = results;
  return { ok: true, results, rewards };
}

function formatPoints(pts) { return pts === 1 ? '1 pt' : `${pts} pts`; }

function updateStandings(save, results) {
  const driverPoints = new Map(save.standings.drivers.map((e) => [e.driverId, e.points]));
  for (const r of results) driverPoints.set(r.driverId, (driverPoints.get(r.driverId) || 0) + r.points);
  save.standings.drivers = [...driverPoints].map(([driverId, points]) => ({ driverId, points })).sort((a, b) => b.points - a.points);

  const driversMap = new Map(save.drivers.map((d) => [d.id, d]));
  const teamPoints = new Map();
  for (const e of save.standings.drivers) {
    const teamId = driversMap.get(e.driverId)?.teamId;
    if (teamId) teamPoints.set(teamId, (teamPoints.get(teamId) || 0) + e.points);
  }
  save.standings.teams = [...teamPoints].map(([teamId, points]) => ({ teamId, points })).sort((a, b) => b.points - a.points);
}

function applyRaceStatChanges(save, results) {
  const changes = [];
  const sorted = [...save.drivers].sort((a, b) => {
    const avg = (d) => (d.stats.raceManagement + d.stats.attack + d.stats.overtaking) / 3;
    return avg(b) - avg(a);
  });
  const expectedRank = new Map(sorted.map((d, i) => [d.id, i + 1]));

  for (const r of results) {
    if (r.status === 'dnf') continue;
    const driver = save.drivers.find((d) => d.id === r.driverId);
    if (!driver) continue;
    const expected = expectedRank.get(r.driverId) || 12;
    const delta = clamp((expected - r.position) * 0.02, -0.15, 0.15);
    if (Math.abs(delta) > 0.01) {
      const before = { ...driver.stats };
      driver.stats.raceManagement = clampStat(driver.stats.raceManagement + delta);
      driver.stats.tyres = clampStat(driver.stats.tyres + delta / 2);
      driver.stats.overtaking = clampStat(driver.stats.overtaking + delta / 3);
      changes.push({ driverId: r.driverId, before, after: { ...driver.stats } });
    }
  }
  return changes;
}

function clampStat(v) { return round2(clamp(v, 50, 100)); }

// ────────────────────────────────────────────────────────
// Prévisions de stratégie (pour l'UI)
// ────────────────────────────────────────────────────────

/** Estime la perte d'état (%) par tour pour un composé et un rythme donnés. */
export function estimateWearPerLap(circuitId, compound, pace) {
  const circuit = circuitFor(circuitId);
  const tyreD = TYRE_DATA[compound] || TYRE_DATA.medium;
  const paceM = PACE_MULTIPLIERS[pace] || PACE_MULTIPLIERS.balanced;
  if (!circuit) return 2.0;
  return tyreD.wearRate * circuit.tyreWear * paceM.wear;
}

export { recommendedCompound };
