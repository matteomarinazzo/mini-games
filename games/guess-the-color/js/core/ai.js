import { checkRealConnection } from '../../../../js/network.js';
import { getSecret } from '../../../../js/utils/secretManager.js';

const REQUEST_TIMEOUT_MS = 5500;
const COOLDOWN_MS = 60000;
const ROWS = 'ABCDEFGHIJKLMNOP';
const W = 30;

let availableModels = null;
let modelsPromise = null;
const modelCooldownUntil = new Map();

const FORBIDDEN_WORDS = new Set([
  'mot', 'mot1', 'mot2', 'mot3',
  'clair', 'claire', 'fonce', 'foncee', 'pale', 'sombre', 'vif', 'vive', 'pastel',
  'gauche', 'droite', 'haut', 'bas', 'centre', 'milieu', 'bord', 'plus', 'moins',
  'proche', 'loin', 'pres', 'cote', 'dessus', 'dessous', 'chaud', 'chaude', 'froid',
  'froide', 'doux', 'douce', 'neutre', 'rouge', 'bleu', 'bleue', 'vert', 'verte',
  'jaune', 'orange', 'violet', 'violette', 'rose', 'cyan', 'turquoise', 'indigo',
  'mauve', 'magenta', 'fuchsia', 'bordeaux', 'carmin', 'noir', 'noire', 'blanc',
  'blanche', 'gris', 'grise', 'marron', 'brun', 'brune', 'beige', 'couleur', 'teinte', 'nuance'
]);

const normalizeWord = (w) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

async function ensureGroqModels(apiKey, apiUrl) {
  if (availableModels && availableModels.length) return availableModels;
  if (!modelsPromise) {
    modelsPromise = (async () => {
      const modelsUrl = apiUrl.replace(/\/chat\/completions$/, '/models');
      const res = await fetch(modelsUrl, {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });
      if (!res.ok) {
        throw new Error(`Impossible de lister les modèles Groq (HTTP ${res.status})`);
      }
      const json = await res.json();
      const ids = (json?.data || []).map(m => m.id).filter(Boolean);
      const chatIds = ids.filter(id => !/whisper|guard|tts|embed|orpheus|playai|safeguard/i.test(id));
      if (!chatIds.length) {
        throw new Error(`Aucun modèle chat disponible sur cette clé Groq (${ids.join(', ') || 'liste vide'})`);
      }

      const priority = [
        'llama-3.1-8b-instant',
        'llama-3.3-70b-versatile',
        'meta-llama/llama-4-scout-17b-16e-instruct',
        'meta-llama/llama-4-maverick-17b-128e-instruct',
        'llama3-8b-8192',
        'llama3-70b-8192',
        'gemma2-9b-it',
        'mixtral-8x7b-32768',
        'moonshotai/kimi-k2-instruct',
        'qwen/qwen3-32b',
        'openai/gpt-oss-20b',
        'openai/gpt-oss-120b',
        'allam-2-7b'
      ];

      const ordered = [
        ...priority.filter(p => chatIds.includes(p)),
        ...chatIds.filter(id => !priority.includes(id))
      ];
      availableModels = ordered;
      return availableModels;
    })().catch(err => {
      modelsPromise = null;
      throw err;
    });
  }
  return modelsPromise;
}

function pickNextModel(models, tried) {
  const now = Date.now();
  return models.find(m => !tried.has(m) && (modelCooldownUntil.get(m) || 0) <= now)
    || models.find(m => !tried.has(m));
}

async function callGroq(messages, { maxTokens = 120, temperature = 0.7 } = {}) {
  const online = await checkRealConnection();
  if (!online) {
    throw new Error('Hors ligne (checkRealConnection = false)');
  }

  const [apiKey, apiUrl] = await Promise.all([
    getSecret('GROQ_API_KEY'),
    getSecret('GROQ_URL')
  ]);

  if (!apiKey || !apiUrl) {
    throw new Error('Clé GROQ_API_KEY ou GROQ_URL manquante dans secrets.json');
  }

  const models = await ensureGroqModels(apiKey, apiUrl);
  const tried = new Set();
  let lastError = null;

  while (tried.size < Math.min(models.length, 4)) {
    const model = pickNextModel(models, tried);
    if (!model) break;
    tried.add(model);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const payload = {
        model,
        messages,
        max_tokens: Math.max(maxTokens, 1024),
        temperature,
        stream: false
      };
      if (/^qwen\//i.test(model)) payload.reasoning_effort = 'none';
      else if (/^openai\/gpt-oss/i.test(model)) payload.reasoning_effort = 'low';

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      if (response.status === 429) {
        modelCooldownUntil.set(model, Date.now() + COOLDOWN_MS);
        const errText = await response.text().catch(() => '');
        lastError = new Error(`Groq HTTP 429 [${model}]${errText ? ` (${errText.slice(0, 120)})` : ''}`);
        continue;
      }

      if (response.status === 404) {
        availableModels = availableModels.filter(m => m !== model);
        lastError = new Error(`Groq HTTP 404 [${model}]`);
        continue;
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Groq HTTP ${response.status} [${model}]${errText ? ` (${errText.slice(0, 140)})` : ''}`);
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content?.trim();
      if (!content) {
        const reason = data?.choices?.[0]?.finish_reason || 'unknown';
        lastError = new Error(`Réponse Groq vide [${model}, finish=${reason}]`);
        continue;
      }
      return content;
    } catch (err) {
      if (err.name === 'AbortError') {
        lastError = new Error(`Timeout Groq [${model}] (> ${REQUEST_TIMEOUT_MS} ms)`);
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error('Aucun modèle Groq disponible');
}

function parseJsonObject(text) {
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '{') continue;
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let j = i; j < text.length; j++) {
      const ch = text[j];
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(text.slice(i, j + 1));
          } catch {
            break;
          }
        }
      }
    }
  }
  throw new Error(`JSON valide absent dans la réponse Groq: "${text.slice(0, 80)}"`);
}

let cachedPaletteRgb = null;

function parseHslString(hslStr) {
  const m = /hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*\)/i.exec(hslStr);
  if (!m) return null;
  return { h: Number(m[1]), s: Number(m[2]), l: Number(m[3]) };
}

function hslToRgb(h, s, l) {
  s /= 100;
  l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return [f(0), f(8), f(4)];
}

export function hslToHex(hslStr) {
  const parsed = parseHslString(hslStr);
  if (!parsed) return '';
  const [r, g, b] = hslToRgb(parsed.h, parsed.s, parsed.l);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function getPaletteRgb(colorAt) {
  if (cachedPaletteRgb) return cachedPaletteRgb;
  if (typeof colorAt !== 'function') return null;
  const arr = [];
  for (let i = 0; i < 16 * W; i++) {
    const parsed = parseHslString(colorAt(i));
    arr.push(parsed ? hslToRgb(parsed.h, parsed.s, parsed.l) : [128, 128, 128]);
  }
  cachedPaletteRgb = arr;
  return cachedPaletteRgb;
}

export function findNearestCellByHex(hex, colorAt) {
  const rgb = hexToRgb(hex);
  const palette = getPaletteRgb(colorAt);
  if (!rgb || !palette) return null;
  const [r1, g1, b1] = rgb;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const [r2, g2, b2] = palette[i];
    const rMean = (r1 + r2) / 2;
    const dr = r1 - r2;
    const dg = g1 - g2;
    const db = b1 - b2;
    const dist = (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export async function askGroqClue({ hsl, zoneLabel, wordNumber, word1, usedWords }) {
  const hex = hslToHex(hsl);
  const avoidList = [...usedWords].slice(-25).join(', ');
  const secondRule = wordNumber === 2
    ? `\n- Tu as déjà donné "${word1}" au tour 1. Propose d'autres objets/choses concrets différents qui ont exactement la MÊME couleur.`
    : '';

  const systemPrompt = `Tu joues à Guess the Color en français comme hôte.
Tu dois faire deviner la couleur exacte affichée à l'écran : ${hex ? `${hex} (${hsl})` : hsl} — ${zoneLabel}.

RÈGLES STRICTES :
- Réponds UNIQUEMENT en JSON valide (sans texte autour), par exemple : {"words":["tomate","cerise","coquelicot"]}
- Remplace par 3 vrais mots français adaptés à la couleur demandée (jamais "mot1", "mot2", "mot3").
- Chaque mot doit être UN SEUL mot en français (sans espace, sans chiffre, sans tiret, max 24 caractères).
- Chaque mot doit être une CHOSE CONCRÈTE (objet, aliment, animal, plante, minéral, matière) qui a naturellement cette couleur exacte.
- INTERDICTION ABSOLUE de donner une aide directionnelle ou de nuance (jamais "clair", "foncé", "pâle", "sombre", "vif", "pastel", "gauche", "droite", "haut", "bas", "plus", "moins").
- INTERDICTION ABSOLUE d'écrire le nom d'une couleur ("rouge", "bleu", "vert", "jaune", "orange", "violet", "rose", etc.).${secondRule}${avoidList ? `\n- Mots déjà utilisés à éviter : ${avoidList}` : ''}`;

  const raw = await callGroq([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `Donne 3 propositions pour le mot ${wordNumber} en JSON.` }
  ], { maxTokens: 80, temperature: 0.9 });

  const parsed = parseJsonObject(raw);
  const candidates = Array.isArray(parsed?.words)
    ? parsed.words
    : parsed?.word
      ? [parsed.word]
      : [];

  for (const rawWord of candidates) {
    const word = String(rawWord || '').trim().replace(/^["'«»]|["'«».,!?;:]$/g, '').toLowerCase();
    if (!/^[^\s\d-]{1,24}$/.test(word)) continue;
    const norm = normalizeWord(word);
    if (FORBIDDEN_WORDS.has(norm)) continue;
    if (usedWords.has(norm) || (word1 && norm === normalizeWord(word1))) continue;
    return word;
  }

  throw new Error(`Aucun mot Groq valide parmi: ${JSON.stringify(candidates)}`);
}

export async function askGroqGuessesBatch({ word1, word2, stage, botList, colorAt }) {
  const botsDesc = botList.map(({ id, bot }) =>
    `- ${id} (variation de teinte ${(bot.risk * 100).toFixed(0)}%)`
  ).join('\n');

  const promptUser = stage === 2
    ? `Indice 1 : "${word1}". Indice 2 : "${word2}".\nDonne la couleur hexadécimale #RRGGBB la plus fidèle à ces deux indices réunis pour chaque joueur :\n${botsDesc}`
    : `Indice 1 : "${word1}".\nDonne la couleur hexadécimale #RRGGBB la plus fidèle à cet indice pour chaque joueur :\n${botsDesc}`;

  const raw = await callGroq([
    {
      role: 'system',
      content: `Tu joues à Guess the Color en français.
Pour chaque joueur IA, devine la couleur exacte (#RRGGBB) évoquée par les indices donnés (objets, aliments, matières, etc.).
Varie légèrement la nuance #RRGGBB d'un bot à l'autre selon leur profil, tout en restant fidèle à la vraie couleur de l'indice.
Réponds UNIQUEMENT en JSON strict : {"guesses":{"bot1":"#RRGGBB","bot2":"#RRGGBB"}}`
    },
    { role: 'user', content: promptUser }
  ], { maxTokens: 120, temperature: 0.45 });

  const parsed = parseJsonObject(raw);
  const map = parsed?.guesses || parsed;
  const out = {};
  for (const { id } of botList) {
    const hex = String(map?.[id] || '').trim();
    const idx = findNearestCellByHex(hex, colorAt);
    if (Number.isInteger(idx)) {
      out[id] = idx;
    }
  }
  if (!Object.keys(out).length) {
    throw new Error(`Aucune couleur hex Groq valide dans: "${raw.slice(0, 120)}"`);
  }
  return out;
}
