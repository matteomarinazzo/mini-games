// js/chat-filter.js
// Moteur de modération par masquage d'astérisques (*)
// Remplace tout terme ou sous-chaîne interdite par des étoiles (*) sans rejeter le message

let bannedWordsList = [];
const compiledWordRegexes = [];
let isReady = false;

// Table de correspondance leet-speak et variantes visuelles
const CHAR_MAP = {
  a: '[a4@àáâãäå]',
  b: '[b8]',
  c: '[c(ç]',
  d: '[d]',
  e: '[e3€£éèêë]',
  f: '[f]',
  g: '[g69]',
  h: '[h]',
  i: '[i1!|lîïìí]',
  j: '[j]',
  k: '[k]',
  l: '[l1!|]',
  m: '[m]',
  n: '[n]',
  o: '[o0ôöòó]',
  p: '[p]',
  q: '[q]',
  r: '[r]',
  s: '[s5$§]',
  t: '[t7]',
  u: '[uvùúûü]', // 'v' est assimilé à 'u' en leet-speak (ex: nvde -> nude)
  v: '[vu]',
  w: '(?:w|vv|uu)',
  x: '[x]',
  y: '[y]',
  z: '[z2]'
};

// Séparateur inter-lettres (caractères non-lettres, sans traverser les espaces normaux entre deux mots distincts)
const SEP = '[^a-zA-Z0-9\\s]*';
const NON_LETTER = '[^a-zA-Z0-9\\s]';

// Regex pour liens, URLs et domaines (.com, .ch, .fr, discord.gg, etc.)
const URL_REGEX = /(?:https?:\/\/|ftp:\/\/|www\.)[^\s]+/gi;
const DOMAIN_TLD_REGEX = /\b[a-zA-Z0-9_-]+(?:\s*\.\s*|\s+dot\s+)(?:com|ch|fr|net|org|io|gg|me|be|de|ca|uk|us|xyz|top|site|online|link|live|app|dev|info|biz|tv|ru|it|es|eu|fun|pro)\b(?:\/[^\s]*)?/gi;
const ISOLATED_TLD_REGEX = /(?:\.|\bdot\s+)(?:com|ch|fr|net|org|io|gg|me|be|de|ca|uk|us|xyz|top|site|online|link|live|app|dev|info|biz|tv|ru|it|es|eu|fun|pro)\b/gi;

// Termes autorisés explicitement (exceptions / whitelist contre les faux positifs)
const WHITELIST_REGEX = /\bm[\s._-]*a[\s._-]*s[\s._-]*s[\s._-]*i[\s._-]*m[\s._-]*o+[s]?\b/gi;

function escapeRegexChar(char) {
  return /[.*+?^${}()|[\]\\]/.test(char) ? '\\' + char : char;
}

/**
 * Construit une Regex de correspondance de sous-chaîne pour un mot banni :
 * 1. Prend en compte le leet-speak pour chaque lettre
 * 2. Tolère les séparateurs / ponctuation entre les lettres (ex: n.u.d.e, n_u_d_e)
 * 3. Tolère qu'UN OU PLUSIEURS caractères soient remplacés par des points ou non-lettres (ex: n.de, n..e, ..de, s..p)
 */
function buildRegexForBannedWord(word) {
  const cleanWord = word.toLowerCase().trim();
  const letters = cleanWord.split('').map(c => CHAR_MAP[c] || (c === ' ' ? '\\s+' : escapeRegexChar(c)));
  const len = cleanWord.length;
  const patterns = [];

  // Forme 1 : Le mot complet avec séparateurs inter-lettres
  patterns.push(letters.join(SEP));

  // Forme 2 : 1 caractère remplacé par un point ou non-lettre (mots courts <= 8 lettres)
  if (len >= 3 && len <= 8) {
    for (let i = 0; i < len; i++) {
      if (cleanWord[i] === ' ') continue;
      const copy = [...letters];
      copy[i] = NON_LETTER;
      patterns.push(copy.join(SEP));
    }
  }

  // Forme 3 : 2 caractères remplacés par des points ou non-lettres (mots courts <= 7 lettres)
  if (len >= 4 && len <= 7) {
    for (let i = 0; i < len; i++) {
      if (cleanWord[i] === ' ') continue;
      for (let j = i + 1; j < len; j++) {
        if (cleanWord[j] === ' ') continue;
        const copy = [...letters];
        copy[i] = NON_LETTER;
        copy[j] = NON_LETTER;
        patterns.push(copy.join(SEP));
      }
    }
  }

  // Forme 4 : 3 caractères remplacés pour les mots de 5 lettres (ex: i...a)
  if (len === 5) {
    for (let i = 0; i < len; i++) {
      for (let j = i + 1; j < len; j++) {
        for (let k = j + 1; k < len; k++) {
          const copy = [...letters];
          copy[i] = NON_LETTER;
          copy[j] = NON_LETTER;
          copy[k] = NON_LETTER;
          patterns.push(copy.join(SEP));
        }
      }
    }
  }

  // Correspondance en sous-chaîne globale insensible à la casse
  return new RegExp('(?:' + patterns.join('|') + ')', 'gi');
}

/**
 * Charge la liste des mots bannis et précompile les expressions régulières
 */
export async function initChatFilter() {
  if (isReady && compiledWordRegexes.length > 0) return true;

  try {
    if (typeof window === 'undefined') {
      // Environnement Node / Test
      const fs = await import('fs');
      const data = JSON.parse(fs.readFileSync('./assets/data/banned-words.json', 'utf8'));
      bannedWordsList = Array.isArray(data.banned) ? data.banned : [];
    } else {
      // Environnement Navigateur
      const res = await fetch('./assets/data/banned-words.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      bannedWordsList = Array.isArray(data.banned) ? data.banned : [];
    }
  } catch (err) {
    console.warn("⚠️ Impossible de charger banned-words.json, utilisation du fallback interne", err);
    bannedWordsList = [
      "adresse", "age", "ans", "appel", "ass", "bite", "cam", "chienne", "connard",
      "couille", "cul", "discord", "encule", "facebook", "fb", "fuck", "insta",
      "instagram", "merde", "mineur", "mineure", "negger", "nigga", "nude", "numero",
      "onlyfans", "photo", "pute", "roblox", "salope", "sc", "sexe", "snap", "suce",
      "tel", "tiktok", "vocal", "whatsapp"
    ];
  }

  // Trier par longueur décroissante pour remplacer les expressions les plus longues en premier
  const sortedWords = [...bannedWordsList].sort((a, b) => b.length - a.length);

  compiledWordRegexes.length = 0;
  for (const word of sortedWords) {
    if (!word || word.length < 2) continue;
    try {
      const regex = buildRegexForBannedWord(word);
      compiledWordRegexes.push({ word, regex });
    } catch (e) {
      console.error(`Erreur compilation regex pour "${word}":`, e);
    }
  }

  isReady = true;
  return true;
}

/**
 * Masque toutes les parties sensibles d'un texte par des étoiles (*)
 * @param {string} text 
 * @returns {string} texte assaini
 */
export function maskBannedContent(text) {
  if (!text) return "";

  // 0. Protéger les termes autorisés (ex: "massimo") contre le masquage de "ass"
  const preserved = [];
  let masked = text.replace(WHITELIST_REGEX, match => {
    const placeholder = `\uE000_${preserved.length}_\uE001`;
    preserved.push(match);
    return placeholder;
  });

  // 1. Masquer les URLs, liens web et domaines (.ch, .com, .fr, discord.gg, etc.)
  masked = masked.replace(URL_REGEX, match => '*'.repeat(match.length));
  masked = masked.replace(DOMAIN_TLD_REGEX, match => '*'.repeat(match.length));
  masked = masked.replace(ISOLATED_TLD_REGEX, match => '*'.repeat(match.length));

  // 2. Masquer les coordonnées et numéros de téléphone (8 chiffres ou plus)
  masked = masked.replace(/(?:\d[\s.\-_/()]*){8,}/g, match => '*'.repeat(match.length));

  // 3. Remplacer les @ par *
  masked = masked.replace(/@/g, '*');

  // 4. Masquer chaque terme banni ou sous-chaîne interdite
  for (const { regex } of compiledWordRegexes) {
    masked = masked.replace(regex, match => '*'.repeat(match.length));
  }

  // 5. Restaurer les termes autorisés protégés
  for (let i = 0; i < preserved.length; i++) {
    masked = masked.replace(`\uE000_${i}_\uE001`, preserved[i]);
  }

  return masked;
}

/**
 * Valide et masque le message avant envoi.
 * @param {string} rawText 
 * @returns {{ valid: boolean, reason?: string, sanitizedText?: string }}
 */
export function validateChatMessage(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    return { valid: false, reasonKey: "chat.toast_empty", reason: "Le message ne peut pas être vide." };
  }

  const trimmed = rawText.trim();

  if (trimmed.length === 0) {
    return { valid: false, reasonKey: "chat.toast_empty", reason: "Le message ne peut pas être vide." };
  }

  if (trimmed.length > 140) {
    return { valid: false, reasonKey: "chat.toast_too_long", reason: "Le message ne peut pas dépasser 140 caractères." };
  }

  // Masquer tout contenu ou sous-chaîne inappropriée
  const sanitized = maskBannedContent(trimmed);

  return {
    valid: true,
    sanitizedText: sanitized
  };
}
