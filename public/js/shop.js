// The mock grocery app shown inside the phone. It only renders screens;
// the guide decides what happens when something is tapped (every tappable element has data-tap).

import { STORES, ITEMS, PRODUCTS, getItem, getProduct, getStore, priceFor } from './data.js';
import { orderHi, orderEn } from './lines.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
    const today = new Date().toLocaleDateString('hi-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    const extras = [['📞', 'Phone'], ['💬', 'Messages'], ['📷', 'Camera'], ['🖼️', 'Photos'], ['⏰', 'Clock'], ['⚙️', 'Settings']];
    return `
      <div class="launcher">
        <p class="launcher-date">${today}</p>
        <div class="appgrid">
          ${STORES.map((s) => `
            <div class="appicon" data-tap="app-${s.id}">
              <span class="icon" style="background:${s.color}">${s.logo}</span><span>${s.name}</span>
            </div>`).join('')}
          ${extras.map(([e, n]) => `<div class="appicon" data-tap="app-other"><span class="icon plain">${e}</span><span>${n}</span></div>`).join('')}
        </div>
        <p class="launcher-note">🎙️ साथी आपके ऐप्स के ऊपर चल रहा है<br><small>Saathi runs on top of the apps you already have</small></p>
      </div>`;
  }

  showLauncher() {
    this.render(this.launcherHtml());
  }

  showCompare(order, ranked) {
    const item = getItem(order.itemId);
    const best = ranked[0].total;
    const rows = ranked.map((r, i) => {
      const diff = r.total - best;
      return `
        <button class="store-row ${i === 0 ? 'best' : ''}" data-tap="store-${r.store.id}">
          <span class="store-dot" style="background:${r.store.color}">${r.store.logo}</span>
          <span class="store-name">${r.store.name}</span>
          <span class="store-price">₹${r.total}</span>
          <span class="store-badge">${i === 0 ? (ranked[1].total > best ? `सबसे सस्ता · Cheapest` : 'Same price') : `+₹${diff}`}</span>
        </button>`;
    }).join('');
    this.render(`${this.launcherHtml()}
      <div class="sheet-backdrop">
        <div class="sheet">
          <p class="sheet-title">💰 दाम की तुलना <small>Price check across your apps</small></p>
          <p class="sheet-item"><span>${item.emoji}</span> ${orderHi(order)} <small>${orderEn(order)}</small></p>
          ${rows}
        </div>
      </div>`);
  }

  /** What Saathi heard, as a card: so "do kilo aata" is visibly 2 × 1 kg before anything happens. */
  showConfirm(order) {
    const item = getItem(order.itemId);
    const p = getProduct(order.productId);
    this.render(`${this.launcherHtml()}
      <div class="sheet-backdrop">
        <div class="sheet confirm-sheet">
          <p class="sheet-title">👂 मैंने सुना <small>Saathi heard</small></p>
          <div class="confirm-card">
            <span class="confirm-emoji">${item.emoji}</span>
            <div>
              <b>${orderHi(order)}</b>
              <small>${orderEn(order)}</small>
            </div>
            <span class="confirm-qty">${order.packs} × ${p.size}</span>
          </div>
          <p class="confirm-ask">सही है? बोलिए “हाँ” या “नहीं” <small>Is that right? Say “yes” or “no”</small></p>
        </div>
      </div>`);
  }

  showGrid(itemIds) {
    const cards = itemIds.map((id) => {
      const it = getItem(id);
      return `<button class="grid-card" data-tap="grid-${id}"><span class="grid-emoji">${it.emoji}</span><b>${it.hi}</b><small>${it.en}</small></button>`;
    }).join('');
    this.render(`${this.launcherHtml()}
      <div class="sheet-backdrop">
        <div class="sheet">
          <p class="sheet-title">👇 फ़ोटो दबाइए <small>Tap the picture of what you need</small></p>
          <div class="grid6">${cards}</div>
        </div>
      </div>`);
  }

  // ---------- Inside the store ----------

  headerHtml(title) {
    const s = getStore(this.storeId);
    const top = title
      ? `<div class="store-top"><span class="navback" data-tap="nav-back">‹</span><b>${title}</b></div>`
      : `<div class="store-top">
           <span class="navback" data-tap="nav-back">‹</span>
           <span class="store-logo">${s.logo}</span>
           <div><b>${s.name}</b><small>Delivery in 12 min · Ghar</small></div>
         </div>
         <div class="search" data-tap="search"><span>🔍</span><input id="searchInput" readonly tabindex="-1" value="${this.searchText}" placeholder='Search "atta, dal, milk"'></div>`;
    return `<header class="store-head" style="--brand:${s.color};--brand-text:${s.text}">${top}</header>`;
  }

  productCard(p) {
    const inCart = this.cart?.productId === p.id;
    const item = getItem(p.item);
    const action = inCart
      ? `<span class="stepper">− ${this.cart.packs} +</span>`
      : `<button class="add" data-tap="add-${p.id}">ADD</button>`;
    return `
      <article class="pcard">
        <div class="pimg">${item.emoji}</div>
        <p class="pname">${p.nameHi}<small>${p.nameEn}</small></p>
        <p class="psize">${p.size}</p>
        <div class="prow"><span class="pprice">₹${p.prices[this.storeId]}</span>${action}</div>
      </article>`;
  }

  async openAndSearch(storeId, word) {
    this.storeId = storeId;
    this.searchText = '';
    const cats = ITEMS.slice(0, 8).map((i) => `<div class="cat" data-tap="cat-${i.id}"><span>${i.emoji}</span>${i.en.split(' ')[0]}</div>`).join('');
    this.render(`${this.headerHtml()}
      <section class="store-home">
        <p class="section-title">Categories</p>
        <div class="cats">${cats}</div>
        <p class="section-title">Bestsellers</p>
        <div class="pgrid">${PRODUCTS.slice(2, 6).map((p) => this.productCard(p)).join('')}</div>
      </section>`);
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
    const mine = PRODUCTS.filter((p) => p.item === order.itemId);
    const others = PRODUCTS.filter((p) => p.item !== order.itemId).slice(0, 4);
    this.render(`${this.headerHtml()}
      <section class="results">
        <p class="section-title">“${this.searchText}” के नतीजे · Results</p>
        <div class="pgrid">${mine.map((p) => this.productCard(p)).join('')}</div>
        <p class="section-title">You may also need</p>
        <div class="pgrid">${others.map((p) => this.productCard(p)).join('')}</div>
      </section>
      ${this.cart ? this.cartBarHtml() : ''}`);
  }

  cartBarHtml() {
    const total = priceFor(this.cart, this.storeId);
    return `
      <div class="sticky-foot">
        <button class="cartbar" data-tap="cart-bar">
          <span>🛒 ${this.cart.packs} item · ₹${total}</span>
          <b>View cart ›<small>कार्ट देखें</small></b>
        </button>
      </div>`;
  }

  billHtml() {
    const total = priceFor(this.cart, this.storeId);
    return `
      <div class="bill">
        <p><span>Item total</span><span>₹${total}</span></p>
        <p><span>Delivery fee</span><span class="free">FREE</span></p>
        <p class="bill-total"><span>कुल · To pay</span><span>₹${total}</span></p>
      </div>`;
  }

  showCart() {
    const p = getProduct(this.cart.productId);
    const item = getItem(p.item);
    this.render(`${this.headerHtml('Cart · आपका सामान')}
      <section class="page">
        <div class="cart-row">
          <span class="cart-emoji">${item.emoji}</span>
          <div><b>${p.nameHi}</b><small>${p.nameEn} · ${p.size}</small></div>
          <span class="stepper">− ${this.cart.packs} +</span>
        </div>
        ${this.billHtml()}
      </section>
      <div class="sticky-foot"><button class="cta" data-tap="proceed">Proceed · आगे बढ़ें</button></div>`);
  }

  showAddress() {
    this.render(`${this.headerHtml('Delivery address · पता')}
      <section class="page">
        <div class="addr selected">
          <span class="addr-icon">🏠</span>
          <div><b>Ghar · घर</b><small>14, Shastri Nagar, Gorakhpur, Uttar Pradesh 273001</small></div>
          <span class="tickmark">✓</span>
        </div>
        <button class="addr add-new" data-tap="addr-new">＋ Add new address</button>
      </section>
      <div class="sticky-foot"><button class="cta" data-tap="address-confirm">Confirm · पक्का करें</button></div>`);
  }

  showPayment() {
    const total = priceFor(this.cart, this.storeId);
    this.render(`${this.headerHtml('Payment · भुगतान')}
      <section class="page">
        ${this.billHtml()}
        <div class="pay-opt selected"><span>📱</span><div><b>UPI</b><small>Pay from your bank account</small></div><span class="tickmark">✓</span></div>
        <div class="pay-opt disabled" data-tap="pay-cod"><span>💵</span><div><b>Cash on delivery</b><small>Not available in your area</small></div></div>
      </section>
      <div class="sticky-foot"><button class="cta" data-tap="pay-upi">Pay with UPI · ₹${total}<small>यूपीआई से पे करें</small></button></div>`);
  }

  /** The PIN never leaves this function: digits are kept in a local array and only "done" is reported. */
  showPin(onDone) {
    const total = priceFor(this.cart, this.storeId);
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
    this.render(`
      <section class="pin-screen">
        <p class="pin-head">🔒 UPI PIN<small>Paying ₹${total} to ${getStore(this.storeId).name}</small></p>
        <div class="pin-dots">${'<span></span>'.repeat(4)}</div>
        <p class="pin-note">Only you can see and type your PIN. Saathi never reads it.</p>
        <div class="pinpad">${keys.map((k) => `<button data-tap="pin-${k}">${k === 'del' ? '⌫' : k === 'ok' ? '✓' : k}</button>`).join('')}</div>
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
    const savings = saved > 0
      ? `<div class="done-saved"><b>आज आपने ₹${saved} बचाए!</b><small>You saved ₹${saved} today by ordering from the cheapest app</small></div>`
      : '';
    this.render(`
      <section class="done">
        <div class="done-tick">✓</div>
        <h2>ऑर्डर हो गया!<small>Order placed, all by herself</small></h2>
        ${savings}
        <p class="done-eta">🛵 15 मिनट में पहुँचेगा · Arriving in 15 min</p>
        <div class="done-card"><span>${getItem(order.itemId).emoji}</span><div><b>${orderHi(order)}</b><small>${orderEn(order)} · ${getStore(this.storeId).name}</small></div><b>₹${total}</b></div>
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
