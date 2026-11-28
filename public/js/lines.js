// Everything Saathi says. hi = subtitle and speech, en = English subtitle,
// speak = optional spoken form when the subtitle has Latin text the Hindi voice would spell out.

import { getItem, getProduct, getStore, UNITS, priceFor } from './data.js';

const NUM_HI = { 1: 'एक', 2: 'दो', 3: 'तीन', 4: 'चार', 5: 'पाँच' };
const NUM_EN = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five' };

export function qtyHi(order) {
  if (order.productId === 'milk500') return 'आधा लीटर';
  const unit = UNITS[getItem(order.itemId).unit];
  return `${NUM_HI[order.packs] ?? order.packs} ${unit.hi}`;
}

export function qtyEn(order) {
  if (order.productId === 'milk500') return 'half a litre';
  const unit = UNITS[getItem(order.itemId).unit];
  return `${NUM_EN[order.packs] ?? order.packs} ${order.packs > 1 ? unit.enPlural : unit.en}`;
}

export const orderHi = (o) => `${qtyHi(o)} ${getItem(o.itemId).hi}`;
export const orderEn = (o) => `${qtyEn(o)} of ${getItem(o.itemId).en}`;

export const greet = () => ({ hi: 'नमस्ते! मैं साथी हूँ। बोलिए, क्या मँगवाना है?', en: "Namaste! I'm Saathi. Tell me, what do you need?" });
export const askItem = () => ({ hi: 'बोलिए, क्या मँगवाना है?', en: 'Tell me, what do you need?' });
export const retry = () => ({ hi: 'ठीक है। फिर से बोलिए, क्या चाहिए?', en: 'Okay. Please say again what you need.' });

export function askQty(itemId) {
  const item = getItem(itemId);
  if (itemId === 'milk') return { hi: 'आधा लीटर या एक लीटर?', en: 'Half a litre or one litre?' };
  const u = UNITS[item.unit];
  return { hi: `कितना ${item.hi} चाहिए? एक ${u.hi} या दो ${u.hi}?`, en: `How much ${item.en}? One ${u.en} or two?` };
}

export const confirmItem = (o) => ({ hi: `आपने कहा: ${orderHi(o)}। सही है?`, en: `You said: ${orderEn(o)}. Is that right?` });
export const grid = () => ({ hi: 'इनमें से जो चाहिए, उसकी फ़ोटो दबाइए।', en: 'Tap the picture of what you need.' });

export function compare(o, ranked) {
  const item = getItem(o.itemId);
  const [best, next] = ranked;
  const diff = next.total - best.total;
  if (diff === 0) return { hi: `सब जगह दाम एक जैसा है। ${best.store.hi} से मँगवाएँ?`, en: `The price is the same everywhere. Order from ${best.store.name}?` };
  return { hi: `${best.store.hi} पर ${item.hi} ${diff} रुपये सस्ता है। वहाँ ऑर्डर करें?`, en: `${cap(item.en)} is ₹${diff} cheaper on ${best.store.name}. Order there?` };
}

export const pickStore = (ranked) => ({
  hi: `ठीक है। ${ranked.map((r) => `${r.store.hi} पर ${r.total} रुपये`).join(', ')}। कौन सी दुकान?`,
  en: `Okay. ${ranked.map((r) => `${r.store.name} ₹${r.total}`).join(', ')}. Which shop?`,
});

export const opening = (storeId) => ({ hi: `${getStore(storeId).hi} खोल रही हूँ।`, en: `Opening ${getStore(storeId).name}.` });

export const tapAdd = (o) => {
  const item = getItem(o.itemId);
  return { hi: `${item.hi} के आगे हरा ADD बटन दबाइए, दाईं तरफ़।`, speak: `${item.hi} के आगे हरा ऐड बटन दबाइए, दाईं तरफ़।`, en: `Tap the green ADD button next to the ${item.en}, on the right.` };
};
export const hintAdd = (o) => {
  const item = getItem(o.itemId);
  return { hi: `${item.hi} की फ़ोटो के नीचे, दाईं तरफ़ वाला हरा बटन।`, en: `The green button on the right, below the ${item.en} picture.` };
};
export const tapCart = () => ({ hi: 'अब नीचे की लंबी हरी पट्टी दबाइए।', en: 'Now tap the long green bar at the bottom.' });
export const hintCart = () => ({ hi: 'स्क्रीन के सबसे नीचे, पूरी चौड़ाई वाली हरी पट्टी।', en: 'At the very bottom of the screen, the full-width green bar.' });
export const tapProceed = () => ({ hi: 'यह आपका सामान है। नीचे हरा Proceed बटन दबाइए।', speak: 'यह आपका सामान है। नीचे हरा प्रोसीड बटन दबाइए।', en: 'This is your cart. Tap the green Proceed button at the bottom.' });
export const tapAddress = () => ({ hi: 'पता सही है। नीचे हरा Confirm बटन दबाइए।', speak: 'पता सही है। नीचे हरा कन्फ़र्म बटन दबाइए।', en: 'Your address is right. Tap the green Confirm button at the bottom.' });
export const hintBottom = () => ({ hi: 'स्क्रीन के सबसे नीचे, बड़ा हरा बटन।', en: 'At the very bottom of the screen, the big green button.' });

export const confirmOrder = (o, storeId) => ({
  hi: `${orderHi(o)}, कुल ${priceFor(o, storeId)} रुपये। ऑर्डर करें?`,
  en: `${cap(orderEn(o))}, total ₹${priceFor(o, storeId)}. Place the order?`,
});
export const orderNo = () => ({ hi: 'ठीक है, अभी ऑर्डर नहीं किया। पीछे जाने के लिए "वापस" बोलिए।', en: 'Okay, not ordered yet. Say "wapas" to go back, or "cancel".' });
export const tapPay = () => ({ hi: 'नीचे हरा "UPI से पे करें" बटन दबाइए।', speak: 'नीचे हरा यूपीआई से पे करें बटन दबाइए।', en: 'Tap the green "Pay with UPI" button at the bottom.' });
export const pin = () => ({ hi: 'अब अपना UPI पिन ख़ुद डालिए। मैं इसे नहीं देखती।', speak: 'अब अपना यूपीआई पिन ख़ुद डालिए। मैं इसे नहीं देखती।', en: "Now enter your UPI PIN yourself. I don't see it." });
export const pinHint = () => ({ hi: 'नंबर वाले बटन से अपना चार अंक का पिन दबाइए।', en: 'Use the number buttons to enter your 4-digit PIN.' });
export const done = () => ({ hi: 'ऑर्डर हो गया! सामान 15 मिनट में आ जाएगा। कुछ और चाहिए तो बोलिए।', en: 'Order placed! It will arrive in 15 minutes. Tell me if you need anything else.' });

export const shabash = () => ({ hi: 'शाबाश!', en: 'Well done!' });
export const wrongTap = () => ({ hi: 'यह नहीं। चमकता हुआ हरा बटन दबाइए।', en: 'Not that one. Tap the glowing green button.' });
export const notHeard = () => ({ hi: 'ठीक से सुनाई नहीं दिया। फ़ोन पास लाकर धीरे बोलिए।', en: "I couldn't hear clearly. Bring the phone closer and speak slowly." });
export const notInList = () => ({ hi: 'यह अभी नहीं मिलता। कुछ और चाहिए?', en: "That isn't available right now. Do you need anything else?" });
export const paused = () => ({ hi: 'ठीक है, मैं रुक गई। तैयार हों तो "आगे" बोलिए।', en: 'Okay, I have paused. Say "aage" when you are ready.' });
export const cancelAsk = () => ({ hi: 'क्या ऑर्डर कैंसल करना है?', en: 'Do you want to cancel the order?' });
export const cancelled = () => ({ hi: 'ऑर्डर कैंसल हो गया। बोलिए, क्या मँगवाना है?', en: 'Order cancelled. Tell me what you need.' });
export const nothingToCancel = () => ({ hi: 'अभी कोई ऑर्डर नहीं चल रहा। बोलिए, क्या मँगवाना है?', en: 'No order is in progress. Tell me what you need.' });
export const noReorder = () => ({ hi: 'पिछला कोई ऑर्डर नहीं मिला। बोलिए, क्या मँगवाना है?', en: "I couldn't find a previous order. Tell me what you need." });
export const reorderAsk = (last) => ({
  hi: `पिछली बार: ${orderHi(last)}, ${getStore(last.storeId).hi} से, ${priceFor(last, last.storeId)} रुपये। वही मँगवाएँ?`,
  en: `Last time: ${orderEn(last)} from ${getStore(last.storeId).name}, ₹${priceFor(last, last.storeId)}. Order the same?`,
});
export const backPrefix = () => ({ hi: 'ठीक है, पीछे चलते हैं।', en: 'Okay, going back.' });
export const micBlocked = () => ({ hi: 'माइक बंद है। नीचे के बटन दबाकर जवाब दीजिए।', en: 'The microphone is blocked. Answer using the buttons below.' });

export function join(a, b) {
  return { hi: `${a.hi} ${b.hi}`, en: `${a.en} ${b.en}`, speak: `${a.speak ?? a.hi} ${b.speak ?? b.hi}` };
}

function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const productLabel = (productId) => {
  const p = getProduct(productId);
  return `${p.nameEn} ${p.size}`;
};
