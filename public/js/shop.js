// The mock grocery app shown inside the phone. It only renders screens;
// the guide decides what happens when something is tapped (every tappable element has data-tap).

import { STORES, ITEMS, PRODUCTS, getItem, getProduct, getStore, priceFor } from './data.js';
import { orderHi, orderEn } from './lines.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** CSS variables that paint a store screen in that store's own brand colour. */
const brandStyle = (s) => `--brand:${s.color};--brand-text:${s.text}`;

/** "Cart · आपका सामान" -> two lines (English, Hindi). */
const twoLine = (title) => {
  const [a, b] = title.split(' · ');
  return b ? `${a}<small>${b}</small>` : a;
};

// Small inline icons (no downloads).
const ICON = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 018 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z" fill="currentColor"/><path d="M8.5 12l2.4 2.4 4.6-4.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0012 0M12 17v4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  tick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

export class Shop {
  constructor(root) {
    this.root = root;
    this.storeId = null;
    this.cart = null;
    this.searchText = '';
  }

  reset() {
    this.storeId = null;
    this.cart = null;
    this.searchText = '';
    this.showLauncher();
  }

  setCart(order) {
    this.cart = order ? { itemId: order.itemId, productId: order.productId, packs: order.packs } : null;
  }

  render(html) {
    this.root.innerHTML = html;
    this.root.scrollTop = 0;
  }

  // ---------- Phone home screen and sheets ----------

  launcherHtml() {
    const now = new Date();
    const today = now.toLocaleDateString('hi-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    const time = document.querySelector('.statusbar span')?.textContent?.trim()
      || now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: false });
    const extras = [['📞', 'Phone'], ['💬', 'Messages'], ['📷', 'Camera'], ['🖼️', 'Photos']];
    return `
      <div class="launcher">
        <div class="lw-clock">
          <b class="lw-time">${time}</b>
          <p class="launcher-date">${today}</p>
        </div>
        <div class="lw-folder">
          <p class="lw-folder-name">किराना · Groceries</p>
          <div class="appgrid appgrid-stores">
            ${STORES.map((s) => `
              <div class="appicon" data-tap="app-${s.id}">
                <span class="icon" style="--brand:${s.color}">${s.logo}</span><span class="appname">${s.name}</span>
              </div>`).join('')}
          </div>
        </div>
        <div class="appgrid appgrid-extras">
          ${extras.map(([e, n]) => `<div class="appicon" data-tap="app-other"><span class="icon plain">${e}</span><span class="appname">${n}</span></div>`).join('')}
        </div>
      </div>`;
  }

  showLauncher() {
    this.render(this.launcherHtml());
  }

  sheetHtml(icon, titleHi, titleEn, body) {
    return `
      <div class="sheet-backdrop">
        <div class="sheet">
          <div class="sheet-bar">
            <p class="sheet-title"><span class="sheet-icon">${icon}</span><span>${titleHi}<small>${titleEn}</small></span></p>
          </div>
          <div class="sheet-body">${body}</div>
        </div>
      </div>`;
  }

  showCompare(order, ranked) {
    const item = getItem(order.itemId);
    const best = ranked[0].total;
    const saving = ranked[1].total - best;
    const rows = ranked.map((r, i) => {
      const diff = r.total - best;
      const isBest = i === 0;
      const badge = isBest
        ? (saving > 0
          ? `<span class="store-badge"><i>${ICON.tick}</i>सबसे सस्ता · Cheapest</span>`
          : `<span class="store-badge same">Same price · एक दाम</span>`)
        : `<span class="store-badge">+₹${diff} महँगा · costlier</span>`;
      return `
        <button class="store-row ${isBest ? 'best' : ''}" data-tap="store-${r.store.id}">
          <span class="store-dot" style="--brand:${r.store.color}">${r.store.logo}</span>
          <span class="store-info">
            <span class="store-name">${r.store.name}</span>
            ${badge}
          </span>
          <span class="store-price-wrap">
            <span class="store-price">₹${r.total}</span>
            ${isBest && saving > 0 ? `<span class="store-save">₹${saving} बचत</span>` : ''}
          </span>
        </button>`;
    }).join('');
    this.render(`${this.launcherHtml()}
      ${this.sheetHtml('₹', 'दाम की तुलना', 'Price check across your apps', `
        <p class="sheet-item"><span class="sheet-item-img">${item.emoji}</span><b>${orderHi(order)}</b><small>${orderEn(order)}</small></p>
        <div class="store-rows">${rows}</div>`)}`);
  }

  /** What Saathi heard, as a card: so "do kilo aata" is visibly 2 × 1 kg before anything happens. */
  showConfirm(order) {
    const item = getItem(order.itemId);
    const p = getProduct(order.productId);
    this.render(`${this.launcherHtml()}
      ${this.sheetHtml('👂', 'मैंने सुना', 'Saathi heard', `
        <div class="confirm-card">
          <span class="confirm-emoji">${item.emoji}</span>
          <div>
            <b>${orderHi(order)}</b>
            <small>${orderEn(order)}</small>
          </div>
          <span class="confirm-qty">${order.packs} × ${p.size}</span>
        </div>
        <p class="confirm-ask">सही है? बोलिए “हाँ” या “नहीं” <small>Is that right? Say “yes” or “no”</small></p>`)}`);
  }

  showGrid(itemIds) {
    const cards = itemIds.map((id) => {
      const it = getItem(id);
      return `<button class="grid-card" data-tap="grid-${id}"><span class="grid-emoji">${it.emoji}</span><b>${it.hi}</b><small>${it.en}</small></button>`;
    }).join('');
    this.render(`${this.launcherHtml()}
      ${this.sheetHtml('👆', 'फ़ोटो दबाइए', 'Tap the picture of what you need', `
        <div class="grid6 n${itemIds.length}">${cards}</div>`)}`);
  }

  // ---------- Inside the store ----------

  headerHtml(title) {
    const s = getStore(this.storeId);
    const top = title
      ? `<div class="store-top store-top-page">
           <span class="navback" data-tap="nav-back">${ICON.back}</span>
           <b class="page-title">${twoLine(title)}</b>
           <span class="page-store"><span class="page-store-dot">${s.logo}</span>${s.name}</span>
         </div>`
      : `<div class="store-top">
           <span class="navback" data-tap="nav-back">${ICON.back}</span>
           <span class="store-logo">${s.logo}</span>
           <div class="store-id"><b>${s.name}</b><span class="store-eta"><i>${ICON.bolt}</i>12 मिनट में · 12 min</span><small>🏠 Ghar · Shastri Nagar ▾</small></div>
         </div>
         <div class="search" data-tap="search"><span class="search-ico">${ICON.search}</span><input id="searchInput" readonly tabindex="-1" value="${this.searchText}" placeholder='Search "atta, dal, milk"'><span class="search-mic">🎙️</span></div>`;
    return `<header class="store-head ${title ? 'is-page' : ''}" style="${brandStyle(s)}">${top}</header>`;
  }

  productCard(p) {
    const inCart = this.cart?.productId === p.id;
    const item = getItem(p.item);
    const action = inCart
      ? `<span class="stepper"><i>−</i><b>${this.cart.packs}</b><i>+</i></span>`
      : `<button class="add" data-tap="add-${p.id}">ADD</button>`;
    return `
      <article class="pcard ${inCart ? 'in-cart' : ''}">
        <div class="pimg"><span>${item.emoji}</span><em class="ptime"><i>${ICON.bolt}</i>12 MIN</em></div>
        <p class="psize">${p.size}</p>
        <p class="pname">${p.nameHi}<small>${p.nameEn}</small></p>
        <div class="prow"><span class="pprice">₹${p.prices[this.storeId]}</span>${action}</div>
      </article>`;
  }

  async openAndSearch(storeId, word) {
    this.storeId = storeId;
    this.searchText = '';
    const s = getStore(storeId);
    const cats = ITEMS.slice(0, 8).map((i) => `<div class="cat" data-tap="cat-${i.id}"><span class="cat-img">${i.emoji}</span><b>${i.hi}</b><small>${i.en.split(' ')[0]}</small></div>`).join('');
    this.render(`<div class="store" style="${brandStyle(s)}">${this.headerHtml()}
      <section class="store-home">
        <div class="promo"><span class="promo-ico">🛵</span><span><b>FREE डिलीवरी</b><small>No delivery fee on your order today</small></span></div>
        <p class="section-title">Categories · सामान</p>
        <div class="cats">${cats}</div>
        <p class="section-title">Bestsellers · सबसे ज़्यादा बिकने वाले</p>
        <div class="pgrid">${PRODUCTS.slice(2, 6).map((p) => this.productCard(p)).join('')}</div>
      </section></div>`);
    await sleep(700);
    const input = this.root.querySelector('#searchInput');
    for (const ch of word) {
      if (!input?.isConnected) return;
      input.value += ch;
      this.searchText = input.value;
      await sleep(140);
    }
    await sleep(400);
  }

  openStoreInstant(storeId, word) {
    this.storeId = storeId;
    this.searchText = word;
  }

  showResults(order) {
    const s = getStore(this.storeId);
    const mine = PRODUCTS.filter((p) => p.item === order.itemId);
    const others = PRODUCTS.filter((p) => p.item !== order.itemId).slice(0, 4);
    this.render(`<div class="store" style="${brandStyle(s)}">${this.headerHtml()}
      <section class="results">
        <p class="section-title">“${this.searchText}” के नतीजे · Results <span class="count">${mine.length}</span></p>
        <div class="pgrid">${mine.map((p) => this.productCard(p)).join('')}</div>
        <p class="section-title">You may also need · यह भी लें</p>
        <div class="pgrid">${others.map((p) => this.productCard(p)).join('')}</div>
      </section>
      ${this.cart ? this.cartBarHtml() : ''}</div>`);
  }

  cartBarHtml() {
    const total = priceFor(this.cart, this.storeId);
    const item = getItem(getProduct(this.cart.productId).item);
    return `
      <div class="sticky-foot">
        <button class="cartbar" data-tap="cart-bar">
          <span class="cartbar-left"><span class="cartbar-img">${item.emoji}</span><span>${this.cart.packs} item · ₹${total}<small>कार्ट में</small></span></span>
          <b>View cart ›<small>कार्ट देखें</small></b>
        </button>
      </div>`;
  }

  billHtml() {
    const total = priceFor(this.cart, this.storeId);
    return `
      <div class="bill">
        <p class="bill-head">Bill details · बिल</p>
        <p><span>Item total · सामान</span><span>₹${total}</span></p>
        <p><span>Delivery fee · डिलीवरी</span><span class="free"><s>₹25</s> FREE</span></p>
        <p class="bill-total"><span>कुल · To pay</span><span>₹${total}</span></p>
      </div>`;
  }

  showCart() {
    const s = getStore(this.storeId);
    const p = getProduct(this.cart.productId);
    const item = getItem(p.item);
    const total = priceFor(this.cart, this.storeId);
    this.render(`<div class="store" style="${brandStyle(s)}">${this.headerHtml('Cart · आपका सामान')}
      <section class="page">
        <div class="eta-strip"><i>${ICON.bolt}</i><b>12 मिनट में डिलीवरी</b><small>Delivery in 12 min</small></div>
        <div class="cart-row">
          <span class="cart-emoji">${item.emoji}</span>
          <div><b>${p.nameHi}</b><small>${p.nameEn} · ${p.size}</small></div>
          <div class="cart-right"><span class="stepper"><i>−</i><b>${this.cart.packs}</b><i>+</i></span><span class="cart-price">₹${total}</span></div>
        </div>
        ${this.billHtml()}
      </section>
      <div class="sticky-foot"><button class="cta" data-tap="proceed">Proceed · आगे बढ़ें <span class="cta-arrow">›</span></button></div></div>`);
  }

  showAddress() {
    const s = getStore(this.storeId);
    this.render(`<div class="store" style="${brandStyle(s)}">${this.headerHtml('Delivery address · पता')}
      <section class="page">
        <div class="map" aria-hidden="true"><span class="map-pin">📍</span></div>
        <div class="addr selected">
          <span class="addr-icon">🏠</span>
          <div><b>Ghar · घर</b><small>14, Shastri Nagar, Gorakhpur, Uttar Pradesh 273001</small></div>
          <span class="tickmark">${ICON.tick}</span>
        </div>
        <button class="addr add-new" data-tap="addr-new">＋ Add new address · नया पता</button>
      </section>
      <div class="sticky-foot"><button class="cta" data-tap="address-confirm">Confirm · पक्का करें <span class="cta-arrow">›</span></button></div></div>`);
  }

  showPayment() {
    const s = getStore(this.storeId);
    const total = priceFor(this.cart, this.storeId);
    this.render(`<div class="store" style="${brandStyle(s)}">${this.headerHtml('Payment · भुगतान')}
      <section class="page">
        ${this.billHtml()}
        <p class="page-label">Pay using · कैसे देंगे</p>
        <div class="pay-opt selected"><span class="pay-ico">📱</span><div><b>UPI</b><small>Pay from your bank account · बैंक से</small></div><span class="tickmark">${ICON.tick}</span></div>
        <div class="pay-opt disabled" data-tap="pay-cod"><span class="pay-ico">💵</span><div><b>Cash on delivery</b><small>Not available in your area</small></div></div>
      </section>
      <div class="sticky-foot"><button class="cta" data-tap="pay-upi">Pay with UPI · ₹${total}<small>यूपीआई से पे करें</small></button></div></div>`);
  }

  /** The PIN never leaves this function: digits are kept in a local array and only "done" is reported. */
  showPin(onDone) {
    const total = priceFor(this.cart, this.storeId);
    const s = getStore(this.storeId);
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
    const label = (k) => (k === 'del' ? '⌫' : k === 'ok' ? ICON.tick : k);
    this.render(`
      <section class="pin-screen">
        <div class="pin-top"><span class="pin-upi">UPI</span><span class="pin-bank">🏦 Bharat Bank ••4821</span></div>
        <div class="pin-pay">
          <b class="pin-amount">₹${total}</b>
          <small>to ${s.name} · भुगतान</small>
        </div>
        <p class="pin-head"><i>${ICON.lock}</i>UPI PIN डालें · Enter UPI PIN</p>
        <div class="pin-dots">${'<span></span>'.repeat(4)}</div>
        <p class="pin-note"><i>${ICON.shield}</i><span>साथी आपका PIN कभी नहीं देखता<small>Saathi never sees your PIN</small></span></p>
        <div class="pinpad">${keys.map((k) => `<button class="${k === 'ok' ? 'k-ok' : k === 'del' ? 'k-del' : ''}" data-tap="pin-${k}" aria-label="${k === 'del' ? 'Delete' : k === 'ok' ? 'Done' : k}">${label(k)}</button>`).join('')}</div>
      </section>`);
    const digits = [];
    const dots = [...this.root.querySelectorAll('.pin-dots span')];
    const pad = this.root.querySelector('.pinpad');
    pad.addEventListener('click', (e) => {
      const key = e.target.closest('[data-tap]')?.dataset.tap?.slice(4);
      if (!key) return;
      if (key === 'del') digits.pop();
      else if (key !== 'ok' && digits.length < 4) digits.push(key);
      dots.forEach((d, i) => d.classList.toggle('on', i < digits.length));
      if (digits.length === 4 && (key === 'ok' || key !== 'del')) {
        digits.length = 0;
        setTimeout(onDone, 450);
      }
    });
  }

  showDone(order, saved = 0) {
    const total = priceFor(order, this.storeId);
    const s = getStore(this.storeId);
    // The saving versus the next cheapest app: the impact metric, on the last screen.
    const savings = saved > 0
      ? `<div class="done-saved"><b>आज आपने ₹${saved} बचाए!</b><small>You saved ₹${saved} today by ordering from the cheapest app</small></div>`
      : '';
    this.render(`
      <section class="done" style="${brandStyle(s)}">
        <div class="done-burst" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="done-tick">${ICON.tick}</div>
        <h2>ऑर्डर हो गया!<small>Order placed, all by herself</small></h2>
        ${savings}
        <div class="done-eta"><span class="done-eta-ico">🛵</span><span><b>15 मिनट में पहुँचेगा</b><small>Arriving in 15 min · घर पर</small></span></div>
        <div class="done-card">
          <span class="done-img">${getItem(order.itemId).emoji}</span>
          <div><b>${orderHi(order)}</b><small>${orderEn(order)} · ${s.name}</small></div>
          <span class="done-paid"><b>₹${total}</b><small>Paid · UPI</small></span>
        </div>
        <button class="cta" data-tap="new-order">नया ऑर्डर · New order</button>
      </section>`);
  }

  // ---------- Highlighting ----------

  target(key) {
    this.clearTarget();
    const el = this.root.querySelector(`[data-tap="${key}"]`);
    if (!el) return;
    el.classList.add('s-target');
    this.root.classList.add('dimmed');
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  strong(on) {
    this.root.querySelector('.s-target')?.classList.toggle('strong', on);
  }

  clearTarget() {
    this.root.querySelectorAll('.s-target').forEach((el) => el.classList.remove('s-target', 'strong'));
    this.root.classList.remove('dimmed');
  }
}
