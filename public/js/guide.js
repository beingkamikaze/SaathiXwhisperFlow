// Saathi's brain: a state machine that listens, confirms, guides each tap and recovers from mistakes.

import { parse, tokenize } from './nlu.js';
import { getItem, defaultProductFor, rankStores } from './data.js';
import * as L from './lines.js';

const TAP_STATES = new Set(['TAP_ADD', 'TAP_CART', 'TAP_PROCEED', 'TAP_CONFIRM_ADDRESS', 'TAP_PAY']);
const WAITING_STATES = new Set([
  'ASK_ITEM', 'ASK_QTY', 'CONFIRM_ITEM', 'GRID', 'COMPARE', 'PICK_STORE', 'CONFIRM_ORDER',
  'CONFIRM_CANCEL', 'CONFIRM_REORDER', 'PIN', ...TAP_STATES,
]);
const INTERRUPTS = new Set(['WHICH', 'PAUSE', 'CANCEL']);
const NEXT_AFTER_TAP = { TAP_ADD: 'TAP_CART', TAP_CART: 'TAP_PROCEED', TAP_PROCEED: 'TAP_CONFIRM_ADDRESS', TAP_CONFIRM_ADDRESS: 'CONFIRM_ORDER', TAP_PAY: 'PIN' };
const BACK_TO = {
  ASK_QTY: 'ASK_ITEM', CONFIRM_ITEM: 'ASK_ITEM', GRID: 'ASK_ITEM', COMPARE: 'ASK_ITEM', PICK_STORE: 'COMPARE',
  TAP_ADD: 'COMPARE', TAP_CART: 'TAP_ADD', TAP_PROCEED: 'TAP_CART', TAP_CONFIRM_ADDRESS: 'TAP_PROCEED',
  CONFIRM_ORDER: 'TAP_CONFIRM_ADDRESS', TAP_PAY: 'CONFIRM_ORDER', PIN: 'TAP_PAY', CONFIRM_REORDER: 'ASK_ITEM',
};
const SILENCE_MS = 8000;
const ECHO_WINDOW_MS = 2000;
const MIN_CONFIDENCE = 0.5;
const STORAGE_KEY = 'saathi.lastOrder';
const LANG_KEY = 'saathi.lang';

// Answer buttons. Hindi and Hinglish share Roman-script phrases (what people type and tap); English has its own.
const CHIPS = {
  hg: {
    items: ['Ek litre doodh chahiye', 'Do kilo aloo chahiye', 'Pichli baar jaisa', 'Dawai chahiye'],
    milkQty: ['Aadha litre', 'Ek litre'],
    qty: (unit) => [`Ek ${unit}`, `Do ${unit}`],
    yesNo: ['Haan', 'Nahi'],
    tapHelp: ['Kaunsa button?', 'Dobara bolo', 'Wapas', 'Ruko', 'Cancel'],
    pin: ['Kaunsa button?', 'Cancel'],
    back: ['Wapas'],
    resume: ['Aage chalo'],
  },
  en: {
    items: ['I need 1 litre of milk', '2 kg potatoes please', 'Same as last time', 'I need medicine'],
    milkQty: ['Half a litre', 'One litre'],
    qty: (unit) => [`One ${unit}`, `Two ${unit}`],
    yesNo: ['Yes', 'No'],
    tapHelp: ['Which button?', 'Repeat', 'Go back', 'Wait', 'Cancel'],
    pin: ['Which button?', 'Cancel'],
    back: ['Go back'],
    resume: ['Go on'],
  },
};

/** Rupees saved by ordering from storeId instead of the next cheapest app (0 if it wasn't the cheapest). */
export function savingFor(order, storeId) {
  const ranked = rankStores(order);
  const chosen = ranked.find((r) => r.store.id === storeId)?.total ?? 0;
  const others = ranked.filter((r) => r.store.id !== storeId).map((r) => r.total);
  return Math.max(0, Math.min(...others) - chosen);
}

function savedLang() {
  try {
    const l = localStorage.getItem(LANG_KEY);
    return L.LANGS[l] ? l : 'hi';
  } catch {
    return 'hi';
  }
}

export class Guide {
  constructor({ voice, shop, ui }) {
    this.voice = voice;
    this.shop = shop;
    this.ui = ui;
    this.state = 'IDLE';
    this.flow = 0;
    this.order = null;
    this.storeId = null;
    this.fails = 0;
    this.paused = false;
    this.prompt = null;
    this.targetKey = null;
    this.silStage = 0;
    this.lastWrongTap = 0;
    this.prevState = null;
    this.gridIds = [];
    this.lang = savedLang();
    this.speed = 1; // the auto demo raises this; real use stays at Dadi's pace
    this.voice.setListenLang(this.lang === 'en' ? 'en-IN' : 'hi-IN');
  }

  start() {
    this.goto('ASK_ITEM', { line: L.greet() });
  }

  reset() {
    this.voice.cancelSpeech();
    this.paused = false;
    this.ui.paused(false);
    this.order = null;
    this.fails = 0;
    this.shop.reset();
    this.goto('ASK_ITEM', { line: L.greet() });
  }

  // ---------- Speaking and silence ----------

  async say(line, opts = {}) {
    const v = L.view(line, this.lang);
    this.ui.subtitle(v);
    clearTimeout(this.silenceTimer);
    const finished = await this.voice.speak(v.speak, { ...opts, lang: v.voice, rate: (opts.rate ?? (v.voice === 'en' ? 0.92 : 0.85)) * this.speed });
    if (finished) this.armSilence();
    return finished;
  }

  waiting() {
    return WAITING_STATES.has(this.state) && !this.paused;
  }

  armSilence() {
    clearTimeout(this.silenceTimer);
    if (!this.waiting() || this.silStage >= 2) return;
    this.silenceTimer = setTimeout(() => this.onSilence(), SILENCE_MS);
  }

  onSilence() {
    if (!this.waiting()) return;
    this.silStage++;
    if (this.silStage === 1) {
      this.ui.log({ note: 'silence 8s → repeat instruction' });
      this.say(this.prompt);
    } else {
      this.ui.log({ note: 'silence 16s → show mic hint' });
      this.ui.nudge(true);
    }
  }

  activity() {
    this.silStage = 0;
    clearTimeout(this.silenceTimer);
    this.ui.nudge(false);
  }

  // ---------- States ----------

  goto(state, { line, prefix } = {}) {
    this.flow++;
    this.state = state;
    this.targetKey = null;
    this.activity();
    this.shop.clearTarget();
    const statePrompt = this.setup(state);
    if (this.targetKey) this.shop.target(this.targetKey);
    this.prompt = statePrompt ?? line;
    this.ui.state(state);
    this.ui.chips(this.chipsFor(state));
    let toSay = line ?? statePrompt;
    if (prefix) toSay = L.join(prefix, toSay);
    if (toSay) this.say(toSay);
  }

  setup(state) {
    const o = this.order;
    switch (state) {
      case 'ASK_ITEM':
        this.shop.reset();
        return L.askItem();
      case 'ASK_QTY':
        return L.askQty(o.itemId);
      case 'CONFIRM_ITEM':
        this.shop.showConfirm(o);
        return L.confirmItem(o);
      case 'GRID':
        this.shop.showGrid(this.gridIds);
        return L.grid();
      case 'COMPARE':
        this.shop.reset();
        this.shop.showCompare(o, rankStores(o));
        return L.compare(o, rankStores(o));
      case 'PICK_STORE':
        this.shop.showCompare(o, rankStores(o));
        return L.pickStore(rankStores(o));
      case 'SEARCH':
        this.runSearch();
        return L.opening(this.storeId);
      case 'TAP_ADD':
        this.shop.setCart(null);
        this.shop.showResults(o);
        this.targetKey = `add-${o.productId}`;
        return L.tapAdd(o);
      case 'TAP_CART':
        this.shop.setCart(o);
        this.shop.showResults(o);
        this.targetKey = 'cart-bar';
        return L.tapCart();
      case 'TAP_PROCEED':
        this.shop.setCart(o);
        this.shop.showCart();
        this.targetKey = 'proceed';
        return L.tapProceed();
      case 'TAP_CONFIRM_ADDRESS':
        this.shop.showAddress();
        this.targetKey = 'address-confirm';
        return L.tapAddress();
      case 'CONFIRM_ORDER':
        this.shop.showPayment();
        return L.confirmOrder(o, this.storeId);
      case 'TAP_PAY':
        this.shop.showPayment();
        this.targetKey = 'pay-upi';
        return L.tapPay();
      case 'PIN':
        this.shop.showPin(() => this.onPinDone());
        return L.pin();
      case 'DONE': {
        const saved = savingFor(o, this.storeId);
        this.shop.showDone(o, saved);
        this.saveOrder();
        return L.done(saved);
      }
      case 'CONFIRM_CANCEL':
        return L.cancelAsk();
      case 'CONFIRM_REORDER':
        return L.reorderAsk(this.lastOrder);
      default:
        return null;
    }
  }

  async runSearch() {
    const flow = this.flow;
    await this.shop.openAndSearch(this.storeId, getItem(this.order.itemId).search);
    // Let "opening the store…" finish first, or the next instruction talks over it.
    while (this.voice.speaking && flow === this.flow) await new Promise((r) => setTimeout(r, 100));
    if (flow === this.flow) this.goto('TAP_ADD');
  }

  chipsFor(state) {
    const C = CHIPS[this.lang === 'en' ? 'en' : 'hg'];
    if (this.paused) return C.resume;
    switch (state) {
      case 'ASK_ITEM':
      case 'DONE':
        return C.items;
      case 'ASK_QTY': {
        if (this.order.itemId === 'milk') return C.milkQty;
        const unit = getItem(this.order.itemId).unit;
        return C.qty(unit === 'kilo' && this.lang === 'en' ? 'kg' : unit);
      }
      case 'GRID':
        return C.back;
      case 'PICK_STORE':
        return ['QuickBasket', 'DailyCart', 'FreshNow'];
      case 'CONFIRM_ITEM':
      case 'COMPARE':
      case 'CONFIRM_ORDER':
      case 'CONFIRM_CANCEL':
      case 'CONFIRM_REORDER':
        return C.yesNo;
      case 'PIN':
        return C.pin;
      default:
        return TAP_STATES.has(state) ? C.tapHelp : [];
    }
  }

  /** Switches Saathi's language: what it says, the answer buttons and what the mic listens for. */
  setLang(lang) {
    if (!L.LANGS[lang] || lang === this.lang) return;
    this.lang = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* not remembered */
    }
    this.voice.setListenLang(lang === 'en' ? 'en-IN' : 'hi-IN');
    this.ui.chips(this.chipsFor(this.state));
    if (this.state === 'IDLE') return;
    this.voice.cancelSpeech();
    const prompt = this.prompt;
    this.say(L.languageSet()).then((done) => { if (done && prompt) this.say(prompt); });
  }

  // ---------- Input from voice, chips or the text box ----------

  isEcho(tokens) {
    if (!tokens.length) return false;
    const recent = this.voice.speaking || Date.now() - this.voice.lastSpokeAt < ECHO_WINDOW_MS;
    if (!recent) return false;
    const spoken = new Set(tokenize(this.voice.lastText || ''));
    return tokens.filter((t) => spoken.has(t)).length / tokens.length >= 0.6;
  }

  /** Interim results are only used to stop Saathi talking the moment she says "ruko" or "kaunsa button". */
  onInterim(text) {
    if (!this.voice.speaking) return;
    const p = parse(text);
    if (this.isEcho(p.tokens)) return;
    if (p.cmds.some((c) => INTERRUPTS.has(c))) {
      this.voice.cancelSpeech();
      this.ui.log({ heard: text, note: 'barge-in → stopped speaking' });
    }
  }

  handleInput(alts, source) {
    if (this.state === 'IDLE') return;
    const results = alts.map((a) => ({ ...a, p: parse(a.text) }));
    const first = results[0];
    const conf = source === 'voice' ? first.confidence : null;

    if (source === 'voice' && this.isEcho(first.p.tokens)) {
      return this.ui.log({ heard: first.text, conf, note: "ignored: Saathi's own voice" });
    }
    if (source === 'voice' && this.voice.speaking) {
      const interrupt = results.find((r) => r.p.cmds.some((c) => INTERRUPTS.has(c)));
      if (!interrupt) return this.ui.log({ heard: first.text, conf, note: 'ignored: not an interruption word while speaking' });
      this.voice.cancelSpeech();
      this.ui.heard(interrupt.text);
      this.ui.log({ heard: interrupt.text, conf, note: `interruption: ${interrupt.p.cmds[0]}` });
      return this.act(interrupt.p);
    }

    this.activity();
    let chosen = null;
    let lowConfidence = false;
    for (const r of results) {
      if (r.confidence > 0 && r.confidence < MIN_CONFIDENCE) { lowConfidence = true; continue; }
      if (this.usable(r.p)) { chosen = r; break; }
    }
    this.ui.heard(first.text);

    if (!chosen) {
      if (!lowConfidence && results.some((r) => r.p.request && !r.p.item) && ['ASK_ITEM', 'GRID', 'DONE'].includes(this.state)) {
        this.ui.log({ heard: first.text, conf, note: 'item not in list' });
        return this.say(L.notInList());
      }
      this.ui.log({ heard: first.text, conf, note: lowConfidence ? `low confidence (< ${MIN_CONFIDENCE})` : 'no matching keyword' });
      return this.notHeard(first.p);
    }
    const alt = results.indexOf(chosen);
    this.ui.log({ heard: chosen.text, conf: source === 'voice' ? chosen.confidence : null, note: describe(chosen.p) + (alt > 0 ? ` (alternative ${alt + 1})` : '') });
    this.act(chosen.p);
  }

  usable(p) {
    if (this.paused || p.cmds.length) return p.keyword;
    switch (this.state) {
      case 'ASK_ITEM':
      case 'GRID':
      case 'DONE':
        return Boolean(p.item);
      case 'ASK_QTY':
        return Boolean(p.item || p.packs || p.half || p.bareNum);
      case 'CONFIRM_ITEM':
        return p.yes || p.no || Boolean(p.item);
      case 'COMPARE':
        return p.yes || p.no || Boolean(p.store);
      case 'PICK_STORE':
        return Boolean(p.store) || p.no;
      case 'CONFIRM_ORDER':
      case 'CONFIRM_CANCEL':
      case 'CONFIRM_REORDER':
        return p.yes || p.no;
      default:
        return false;
    }
  }

  act(p) {
    this.activity();
    if (this.paused) {
      if (p.cmds[0] === 'PAUSE') return;
      this.paused = false;
      this.ui.paused(false);
      this.ui.chips(this.chipsFor(this.state));
      if (!p.cmds.length || p.cmds[0] === 'RESUME' || p.yes) return this.say(this.prompt);
    }
    const st = this.state;
    if (st === 'CONFIRM_CANCEL' && (p.yes || p.no) && p.cmds[0] !== 'WHICH') {
      return p.yes ? this.doCancel() : this.goto(this.prevState);
    }
    switch (p.cmds[0]) {
      case 'WHICH': return this.which();
      case 'PAUSE': return this.pause();
      case 'CANCEL': return this.askCancel();
      case 'BACK': return this.back();
      case 'REPEAT': return this.say(this.prompt);
      case 'REORDER':
        if (['ASK_ITEM', 'GRID', 'DONE', 'CONFIRM_ITEM', 'ASK_QTY'].includes(st)) return this.reorder();
        break;
      case 'RESUME':
        if (!p.yes && !p.item && !p.store) return this.say(this.prompt);
        break;
      default:
    }

    switch (st) {
      case 'ASK_ITEM':
      case 'GRID':
      case 'DONE':
        return this.takeItem(p);
      case 'ASK_QTY': {
        if (p.item && p.item !== this.order.itemId) return this.takeItem(p);
        const q = this.quantity(p, this.order.itemId, true);
        if (!q) return this.notHeard(p);
        Object.assign(this.order, q);
        return this.goto('CONFIRM_ITEM');
      }
      case 'CONFIRM_ITEM':
        if (p.item && !p.yes) return this.takeItem(p); // "nahi, do litre doodh" corrects in one go
        if (p.yes) { this.fails = 0; return this.goto('COMPARE'); }
        if (p.no) {
          this.fails++;
          this.order = null;
          return this.fails >= 2 ? this.showGrid(p) : this.goto('ASK_ITEM', { line: L.retry() });
        }
        break;
      case 'COMPARE':
        if (p.store) { this.storeId = p.store; return this.goto('SEARCH'); }
        if (p.yes) { this.storeId = rankStores(this.order)[0].store.id; return this.goto('SEARCH'); }
        if (p.no) return this.goto('PICK_STORE');
        break;
      case 'PICK_STORE':
        if (p.store) { this.storeId = p.store; return this.goto('SEARCH'); }
        if (p.no) return this.askCancel();
        break;
      case 'CONFIRM_ORDER':
        if (p.yes) return this.goto('TAP_PAY');
        if (p.no) return this.say(L.orderNo());
        break;
      case 'CONFIRM_REORDER':
        if (p.yes) {
          // Same items as last time, but prices change: check every app again before ordering.
          const { itemId, productId, packs } = this.lastOrder;
          this.order = { itemId, productId, packs };
          return this.goto('COMPARE');
        }
        if (p.no) return this.goto('ASK_ITEM');
        break;
      default:
    }
    return this.notHeard(p);
  }

  takeItem(p) {
    if (!p.item) {
      if (p.request) return this.say(L.notInList());
      return this.notHeard(p);
    }
    const q = this.quantity(p, p.item, false);
    this.order = { itemId: p.item, productId: defaultProductFor(p.item), packs: 1, ...(q ?? {}) };
    return this.goto(q ? 'CONFIRM_ITEM' : 'ASK_QTY');
  }

  quantity(p, itemId, allowBareNumber) {
    if (p.half) return itemId === 'milk' ? { productId: 'milk500', packs: 1 } : null;
    const n = p.packs ?? (allowBareNumber ? p.bareNum : null);
    if (!n) return null;
    return { productId: defaultProductFor(itemId), packs: Math.min(n, 5) };
  }

  notHeard(p) {
    if (TAP_STATES.has(this.state)) return this.say(this.hintFor(this.state));
    if (this.state === 'ASK_ITEM' || this.state === 'GRID') {
      this.fails++;
      if (this.fails >= 2 && this.state === 'ASK_ITEM') return this.showGrid(p);
    }
    return this.say(L.notHeard());
  }

  showGrid(p) {
    this.gridIds = p?.closest ?? [];
    this.fails = 0;
    this.goto('GRID');
  }

  // ---------- Commands ----------

  hintFor(state) {
    if (state === 'TAP_ADD') return L.hintAdd(this.order);
    if (state === 'TAP_CART') return L.hintCart();
    return L.hintBottom();
  }

  which() {
    this.voice.cancelSpeech();
    if (TAP_STATES.has(this.state)) {
      this.shop.strong(true);
      return this.say(this.hintFor(this.state), { rate: 0.7 });
    }
    if (this.state === 'PIN') return this.say(L.pinHint(), { rate: 0.7 });
    return this.say(this.prompt, { rate: 0.7 });
  }

  pause() {
    this.voice.cancelSpeech();
    this.paused = true;
    clearTimeout(this.silenceTimer);
    this.ui.paused(true);
    this.ui.chips(this.chipsFor(this.state));
    this.say(L.paused());
  }

  back() {
    this.voice.cancelSpeech();
    const to = this.state === 'CONFIRM_CANCEL' ? this.prevState : BACK_TO[this.state];
    if (!to) return this.say(this.prompt);
    if (to === 'ASK_ITEM') this.order = null;
    this.goto(to, { prefix: L.backPrefix() });
  }

  askCancel() {
    this.voice.cancelSpeech();
    if (this.state === 'CONFIRM_CANCEL') return this.say(this.prompt);
    if (!this.order || this.state === 'DONE') return this.goto('ASK_ITEM', { line: L.nothingToCancel() });
    this.prevState = this.state === 'SEARCH' ? 'COMPARE' : this.state;
    this.goto('CONFIRM_CANCEL');
  }

  doCancel() {
    this.order = null;
    this.goto('ASK_ITEM', { line: L.cancelled() });
  }

  reorder() {
    this.lastOrder = this.loadOrder();
    if (!this.lastOrder) return this.goto('ASK_ITEM', { line: L.noReorder() });
    this.goto('CONFIRM_REORDER');
  }

  // ---------- Taps inside the phone ----------

  onAppClick(e) {
    const el = e.target.closest('[data-tap]');
    if (!el || this.state === 'IDLE') return;
    const key = el.dataset.tap;
    if (this.state === 'PIN' && key.startsWith('pin-')) {
      this.activity(); // the PIN pad handles its own digits; Saathi never sees them
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    this.activity();

    if (TAP_STATES.has(this.state)) {
      return key === this.targetKey ? this.correctTap() : this.wrongTap(key);
    }
    if ((this.state === 'COMPARE' || this.state === 'PICK_STORE') && key.startsWith('store-')) {
      this.storeId = key.slice(6);
      return this.goto('SEARCH');
    }
    if (this.state === 'GRID' && key.startsWith('grid-')) {
      const itemId = key.slice(5);
      this.order = { itemId, productId: defaultProductFor(itemId), packs: 1 };
      return this.goto('CONFIRM_ITEM');
    }
    if (this.state === 'DONE' && key === 'new-order') return this.goto('ASK_ITEM');
  }

  async correctTap() {
    const from = this.state;
    this.state = 'TRANSITION';
    const flow = ++this.flow;
    this.voice.cancelSpeech();
    this.shop.clearTarget();
    if (from === 'TAP_ADD') {
      this.shop.setCart(this.order);
      this.shop.showResults(this.order);
    }
    this.ui.tick();
    this.ui.log({ note: `correct tap (${from})` });
    await this.say(L.shabash());
    if (flow === this.flow) this.goto(NEXT_AFTER_TAP[from]);
  }

  wrongTap(key) {
    this.ui.log({ note: `wrong tap on "${key}"` });
    this.shop.strong(true);
    setTimeout(() => this.shop.strong(false), 2500);
    if (Date.now() - this.lastWrongTap < 2500) return;
    this.lastWrongTap = Date.now();
    this.voice.cancelSpeech();
    this.say(L.wrongTap());
  }

  onPinDone() {
    if (this.state !== 'PIN') return;
    this.goto('DONE');
  }

  onMicProblem() {
    this.say(L.micBlocked());
  }

  // ---------- Saved order ----------

  saveOrder() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...this.order, storeId: this.storeId }));
    } catch {
      /* storage unavailable: repeat order just won't be remembered */
    }
  }

  loadOrder() {
    try {
      const o = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return o && getItem(o.itemId) ? o : null;
    } catch {
      return null;
    }
  }
}

function describe(p) {
  const parts = [];
  if (p.cmds.length) parts.push(`command ${p.cmds[0]}`);
  if (p.item) parts.push(`item ${p.item}${p.itemDistance ? ` (fuzzy, distance ${p.itemDistance})` : ''}`);
  if (p.packs) parts.push(`qty ${p.packs}`);
  if (p.half) parts.push('half');
  if (p.store) parts.push(`store ${p.store}`);
  if (p.yes) parts.push('yes');
  if (p.no) parts.push('no');
  return parts.join(', ') || 'understood';
}
