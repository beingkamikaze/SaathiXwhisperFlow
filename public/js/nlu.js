// Understanding what the user said, without any API.
// 1. Devanagari is transliterated to Roman, so "दूध", "doodh" and "dudh" meet in one form.
// 2. Every word is reduced to a "canonical" spelling that ignores accent-driven differences
//    (aa/a, ee/i, oo/u, w/v, aspirated consonants, doubled letters).
// 3. Keywords are matched exactly, and item names also fuzzily (small edit distance).

import { ITEMS, STORES, POPULAR } from './data.js';

const VOWELS = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऋ': 'ri', 'ऑ': 'o', 'ऍ': 'e' };
const MATRAS = { 'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॉ': 'o', 'ॅ': 'e' };
const CONSONANTS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
};
const NUKTA = { 'क': 'q', 'ख': 'kh', 'ग': 'g', 'ज': 'z', 'ड': 'r', 'ढ': 'rh', 'फ': 'f' };
const SCHWA = '\u0001';

export function translit(str) {
  const chars = [...str.normalize('NFD')];
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (CONSONANTS[ch]) {
      let c = CONSONANTS[ch];
      let j = i + 1;
      if (chars[j] === '़') { c = NUKTA[ch] || c; j++; }
      const next = chars[j];
      if (MATRAS[next]) { out += c + MATRAS[next]; i = j; }
      else if (next === '्') { out += c; i = j; }
      else { out += c + 'a' + SCHWA; i = j - 1; }
    } else if (VOWELS[ch]) out += VOWELS[ch];
    else if (MATRAS[ch]) out += MATRAS[ch];
    else if (ch === 'ं' || ch === 'ँ') out += 'n';
    else if (ch === 'ः') out += 'h';
    else if (ch === '़' || ch === '्') { /* stray nukta / virama */ }
    else if (ch >= '०' && ch <= '९') out += String(ch.charCodeAt(0) - 0x966);
    else out += ch;
  }
  // Hindi drops the final inherent "a" (दूध = doodh, not doodha) except in very short words (न = na).
  return out
    .split(/(\s+)/)
    .map((w) => {
      const plain = w.replaceAll(SCHWA, '');
      return w.endsWith('a' + SCHWA) && plain.length > 2 ? plain.slice(0, -1) : plain;
    })
    .join('');
}

export function canon(word) {
  return word
    .toLowerCase()
    .replace(/w/g, 'v')
    .replace(/ph/g, 'f')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/([kgcjtdpbs])h+/g, '$1')
    .replace(/(.)\1+/g, '$1');
}

export function tokenize(text) {
  const cleaned = text.replace(/[.,!?;:"'“”‘’()\[\]।॥\-–—…]/g, ' ');
  return translit(cleaned)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(canon);
}

export function lev(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return prev[b.length];
}

const toSet = (words) => new Set(words.flatMap((w) => (tokenize(w).length === 1 ? tokenize(w) : [])));

// Command priority: the first listed wins when a sentence has several ("ruko, kaunsa button?" → WHICH).
const COMMANDS = [
  ['WHICH', ['kaunsa', 'kaunsi', 'konsa', 'konsi', 'kaun', 'kon', 'which', 'kahan', 'kidhar', 'where', 'कौनसा', 'कौनसी', 'कौन', 'कहाँ', 'कहां', 'किधर']],
  ['PAUSE', ['ruko', 'ruk', 'rukiye', 'rukie', 'rukna', 'wait', 'hold', 'stop', 'pause', 'रुको', 'रुकिए', 'रुकिये', 'रुक']],
  ['CANCEL', ['cancel', 'cancal', 'cancil', 'kensal', 'kainsal', 'kansal', 'radd', 'कैंसल', 'कैंसिल', 'केंसल', 'रद्द']],
  ['BACK', ['wapas', 'vapas', 'vaapas', 'wapis', 'peeche', 'piche', 'back', 'वापस', 'पीछे']],
  ['REPEAT', ['dobara', 'dubara', 'dobaara', 'repeat', 'again', 'दोबारा', 'दुबारा']],
  ['REORDER', ['pichli', 'pichhli', 'pichle', 'pichhle', 'pichhali', 'previous', 'usual', 'पिछली', 'पिछले']],
  ['RESUME', ['aage', 'chalo', 'continue', 'resume', 'go', 'ready', 'next', 'आगे', 'चलो']],
].map(([name, words]) => [name, toSet(words)]);

const YES = toSet(['haan', 'han', 'ha', 'haa', 'haanji', 'hanji', 'ji', 'jee', 'yes', 'yeah', 'yep', 'ok', 'okay', 'oke', 'sure', 'correct', 'yup', 'yah', 'theek', 'thik', 'sahi', 'bilkul', 'हाँ', 'हां', 'जी', 'ठीक', 'सही', 'बिल्कुल', 'ओके']);
const NO = toSet(['nahi', 'nahin', 'nai', 'nahee', 'na', 'naa', 'no', 'nope', 'wrong', 'mat', 'galat', 'नहीं', 'नही', 'ना', 'गलत', 'ग़लत']);
const HALF = toSet(['aadha', 'adha', 'aadhaa', 'aadhe', 'adhe', 'half', 'आधा', 'आधे']);
const UNITS = toSet(['litre', 'liter', 'leetar', 'litar', 'ltr', 'lit', 'kilo', 'kg', 'kilogram', 'kilu', 'kila', 'packet', 'pack', 'paket', 'packat', 'packets', 'kilos', 'kgs', 'litres', 'liters', 'kilograms', 'लीटर', 'लिटर', 'किलो', 'केजी', 'पैकेट']);
const NUMBERS = new Map(Object.entries({
  ek: 1, ik: 1, one: 1, 1: 1, 'एक': 1,
  do: 2, two: 2, 2: 2, 'दो': 2,
  teen: 3, tin: 3, three: 3, 3: 3, 'तीन': 3,
  chaar: 4, char: 4, four: 4, 4: 4, 'चार': 4,
  paanch: 5, panch: 5, five: 5, 5: 5, 'पाँच': 5, 'पांच': 5,
}).map(([w, n]) => [tokenize(String(w))[0], n]));
const REQUEST_PREFIXES = ['cahi', 'cai', 'cah', 'mang', 'order', 'ordar', 'kharid', 'krid', 'want', 'need', 'buy', 'get', 'den', 'dij', 'lao', 'lana', 'bhej', 'bej'].map(canon);
const FUZZY_STOP = toSet(['chahiye', 'mujhe', 'humko', 'hamko', 'order', 'karo', 'karna', 'wala', 'bhaiya', 'please', 'zara', 'thoda', 'phir', 'button', 'batao', 'bolo', 'saathi', 'accha', 'mangwana', 'mangwao', 'chaiye', 'dijiye', 'litre', 'kilo', 'packet', 'wapas', 'dobara', 'pichli', 'cancel', 'theek']);

const ITEM_WORDS = ITEMS.map((item) => ({ id: item.id, set: toSet(item.words) }));
const STORE_WORDS = [
  ['qb', ['quickbasket', 'quick', 'kwik', 'kvik', 'quik', 'kuik', 'basket', 'baskit', 'क्विक', 'क्विकबास्केट', 'बास्केट']],
  ['dc', ['dailycart', 'daily', 'deli', 'dely', 'daili', 'delhi', 'डेली', 'डेलीकार्ट', 'डेल्ही']],
  ['fn', ['freshnow', 'fresh', 'fres', 'phresh', 'फ्रेश', 'फ्रेशनाउ']],
].map(([id, words]) => ({ id, set: toSet(words) }));

/** Distance from a token to a word set: 0 exact, small number fuzzy, Infinity no match. */
function distance(token, set, fuzzy) {
  if (set.has(token)) return 0;
  if (!fuzzy || token.length < 4 || FUZZY_STOP.has(token)) return Infinity;
  let best = Infinity;
  for (const v of set) {
    if (v.length < 4) continue;
    const d = lev(token, v);
    if (d <= (v.length >= 6 ? 2 : 1)) best = Math.min(best, d);
  }
  return best;
}

function bestMatch(tokens, entries, fuzzy) {
  let best = null;
  for (const t of tokens) {
    for (const e of entries) {
      const d = distance(t, e.set, fuzzy);
      if (d < (best?.d ?? Infinity)) best = { id: e.id, d };
    }
  }
  return best;
}

const hasPair = (tokens, a, b) => tokens.some((t, i) => t === a && tokens[i + 1] === b);

export function parse(text) {
  const tokens = tokenize(text);
  const cmds = COMMANDS.filter(([, set]) => tokens.some((t) => set.has(t))).map(([name]) => name);
  if (hasPair(tokens, 'fir', 'se') || hasPair(tokens, 'pir', 'se')) cmds.push('REPEAT');
  if (hasPair(tokens, 'last', 'time') || hasPair(tokens, 'same', 'as') || hasPair(tokens, 'pehle', 'jaisa') || hasPair(tokens, 'pahle', 'jaisa')) {
    if (!cmds.includes('REORDER')) cmds.push('REORDER');
  }
  const order = COMMANDS.map(([n]) => n);
  cmds.sort((a, b) => order.indexOf(a) - order.indexOf(b));

  const no = tokens.some((t) => NO.has(t));
  const yes = !no && tokens.some((t) => YES.has(t));
  const item = bestMatch(tokens, ITEM_WORDS, true);
  const store = bestMatch(tokens, STORE_WORDS, false);

  // A number only counts as a quantity when a unit or item follows it ("do kilo aloo"),
  // so the verb in "doodh do" (give milk) is not read as "two".
  let packs = null;
  let half = false;
  let bareNum = null;
  tokens.forEach((t, i) => {
    const isHalf = HALF.has(t);
    const n = NUMBERS.get(t);
    if (!isHalf && n === undefined) return;
    if (bareNum === null && n !== undefined) bareNum = n;
    const after = tokens.slice(i + 1, i + 3);
    const quantified = after.some((a) => UNITS.has(a) || ITEM_WORDS.some((e) => distance(a, e.set, true) < Infinity));
    if (!quantified) return;
    if (isHalf) half = true;
    else if (packs === null) packs = n;
  });
  if (!bareNum && tokens.some((t) => HALF.has(t))) half = half || tokens.length <= 2;

  const request = tokens.some((t) => REQUEST_PREFIXES.some((p) => t.startsWith(p)));
  const keyword = Boolean(item || store || cmds.length || yes || no || packs || half);

  return { text, tokens, cmds, yes, no, item: item?.id ?? null, itemDistance: item?.d ?? null, store: store?.id ?? null, packs, half, bareNum, request, keyword, closest: closestItems(tokens) };
}

/** Six items whose names sound closest to what was heard, for the picture fallback. */
export function closestItems(tokens) {
  const words = tokens.filter((t) => t.length >= 3);
  if (!words.length) return POPULAR;
  return ITEMS.map((item) => {
    const vs = [...ITEM_WORDS.find((e) => e.id === item.id).set];
    const d = Math.min(...words.flatMap((t) => vs.map((v) => lev(t, v) / Math.max(v.length, 1))));
    return { id: item.id, d };
  })
    .sort((a, b) => a.d - b.d)
    .slice(0, 6)
    .map((x) => x.id);
}
