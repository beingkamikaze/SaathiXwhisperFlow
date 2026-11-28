// Everything Saathi says, in three forms:
//   hi = Hindi in Devanagari, hg = Hinglish in Roman letters (the same sentence, as people text it),
//   en = English. speak = optional Devanagari spoken form when hi has Latin text the Hindi voice would spell out;
//   hgSpeak = optional spoken form for Hinglish when it must differ from the Hindi audio.
// view() picks what to show and say for the chosen language.

import { getItem, getProduct, getStore, UNITS, priceFor } from './data.js';

const NUM_HI = { 1: 'एक', 2: 'दो', 3: 'तीन', 4: 'चार', 5: 'पाँच' };
const NUM_HG = { 1: 'ek', 2: 'do', 3: 'teen', 4: 'chaar', 5: 'paanch' };
const NUM_EN = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five' };
const ITEM_HG = { milk: 'doodh', atta: 'aata', rice: 'chawal', aloo: 'aloo', onion: 'pyaaz', dal: 'daal', sugar: 'cheeni', oil: 'sarson tel', salt: 'namak', bread: 'bread' };
const UNIT_HG = { litre: 'litre', kilo: 'kilo', packet: 'packet' };

export const LANGS = {
  hi: { label: 'हिंदी', name: 'Hindi' },
  hg: { label: 'Hinglish', name: 'Hinglish' },
  en: { label: 'English', name: 'English' },
};

/** What to display (big line, small line) and speak (text + which voice) for a line in a language. */
export function view(line, lang) {
  if (lang === 'en') return { big: line.en, small: line.hi, speak: spokenEnglish(line.en), voice: 'en' };
  if (lang === 'hg') return { big: line.hg ?? line.hi, small: line.en, speak: line.hgSpeak ?? line.speak ?? line.hi, voice: 'hi' };
  return { big: line.hi, small: line.en, speak: line.speak ?? line.hi, voice: 'hi' };
}

const spokenEnglish = (s) => s.replace(/₹\s?(\d+)/g, '$1 rupees');
const itemHg = (id) => ITEM_HG[id] ?? getItem(id).en;

export function qtyHi(order) {
  if (order.productId === 'milk500') return 'आधा लीटर';
  return `${NUM_HI[order.packs] ?? order.packs} ${UNITS[getItem(order.itemId).unit].hi}`;
}
export function qtyHg(order) {
  if (order.productId === 'milk500') return 'aadha litre';
  return `${NUM_HG[order.packs] ?? order.packs} ${UNIT_HG[getItem(order.itemId).unit]}`;
}
export function qtyEn(order) {
  if (order.productId === 'milk500') return 'half a litre';
  const unit = UNITS[getItem(order.itemId).unit];
  return `${NUM_EN[order.packs] ?? order.packs} ${order.packs > 1 ? unit.enPlural : unit.en}`;
}

export const orderHi = (o) => `${qtyHi(o)} ${getItem(o.itemId).hi}`;
export const orderHg = (o) => `${qtyHg(o)} ${itemHg(o.itemId)}`;
export const orderEn = (o) => `${qtyEn(o)} of ${getItem(o.itemId).en}`;

export const greet = () => ({
  hi: 'नमस्ते! मैं साथी हूँ। बोलिए, क्या मँगवाना है?',
  hg: 'Namaste! Main Saathi hoon. Boliye, kya mangwana hai?',
  en: "Namaste! I'm Saathi. Tell me, what do you need?",
});
export const askItem = () => ({ hi: 'बोलिए, क्या मँगवाना है?', hg: 'Boliye, kya mangwana hai?', en: 'Tell me, what do you need?' });
export const retry = () => ({ hi: 'ठीक है। फिर से बोलिए, क्या चाहिए?', hg: 'Theek hai. Phir se boliye, kya chahiye?', en: 'Okay. Please tell me again what you need.' });

export function askQty(itemId) {
  if (itemId === 'milk') return { hi: 'आधा लीटर या एक लीटर?', hg: 'Aadha litre ya ek litre?', en: 'Half a litre or one litre?' };
  const item = getItem(itemId);
  const u = UNITS[item.unit];
  return {
    hi: `कितना ${item.hi} चाहिए? एक ${u.hi} या दो ${u.hi}?`,
    hg: `Kitna ${itemHg(itemId)} chahiye? Ek ${UNIT_HG[item.unit]} ya do ${UNIT_HG[item.unit]}?`,
    en: `How much ${item.en}? One ${u.en} or two?`,
  };
}

export const confirmItem = (o) => ({ hi: `आपने कहा: ${orderHi(o)}। सही है?`, hg: `Aapne kaha: ${orderHg(o)}. Sahi hai?`, en: `You said: ${orderEn(o)}. Is that right?` });
export const grid = () => ({ hi: 'इनमें से जो चाहिए, उसकी फ़ोटो दबाइए।', hg: 'Inmein se jo chahiye, uski photo dabaiye.', en: 'Tap the picture of what you need.' });

export function compare(o, ranked) {
  const item = getItem(o.itemId);
  const [best, next] = ranked;
  const diff = next.total - best.total;
  if (diff === 0) {
    return {
      hi: `सब जगह दाम एक जैसा है। ${best.store.hi} से मँगवाएँ?`,
      hg: `Sab jagah daam ek jaisa hai. ${best.store.name} se mangwayein?`,
      en: `The price is the same everywhere. Order from ${best.store.name}?`,
    };
  }
  return {
    hi: `${best.store.hi} पर ${item.hi} ${diff} रुपये सस्ता है। वहाँ ऑर्डर करें?`,
    hg: `${best.store.name} par ${itemHg(o.itemId)} ${diff} rupaye sasta hai. Wahan order karein?`,
    en: `${cap(item.en)} is ₹${diff} cheaper on ${best.store.name}. Order there?`,
  };
}

export const pickStore = (ranked) => ({
  hi: `ठीक है। ${ranked.map((r) => `${r.store.hi} पर ${r.total} रुपये`).join(', ')}। कौन सी दुकान?`,
  hg: `Theek hai. ${ranked.map((r) => `${r.store.name} par ${r.total} rupaye`).join(', ')}. Kaun si dukaan?`,
  en: `Okay. ${ranked.map((r) => `${r.store.name} ₹${r.total}`).join(', ')}. Which shop?`,
});

export const opening = (storeId) => ({ hi: `${getStore(storeId).hi} खोल रही हूँ।`, hg: `${getStore(storeId).name} khol rahi hoon.`, en: `Opening ${getStore(storeId).name}.` });

export const tapAdd = (o) => {
  const item = getItem(o.itemId);
  return {
    hi: `${item.hi} के आगे हरा ADD बटन दबाइए, दाईं तरफ़।`,
    speak: `${item.hi} के आगे हरा ऐड बटन दबाइए, दाईं तरफ़।`,
    hg: `${cap(itemHg(o.itemId))} ke aage hara ADD button dabaiye, right side mein.`,
    en: `Tap the green ADD button next to the ${item.en}, on the right.`,
  };
};
export const hintAdd = (o) => {
  const item = getItem(o.itemId);
  return {
    hi: `${item.hi} की फ़ोटो के नीचे, दाईं तरफ़ वाला हरा बटन।`,
    hg: `${cap(itemHg(o.itemId))} ki photo ke neeche, right side wala hara button.`,
    en: `The green button on the right, below the ${item.en} picture.`,
  };
};
export const tapCart = () => ({ hi: 'अब नीचे की लंबी हरी पट्टी दबाइए।', hg: 'Ab neeche ki lambi hari patti dabaiye.', en: 'Now tap the long green bar at the bottom.' });
export const hintCart = () => ({ hi: 'स्क्रीन के सबसे नीचे, पूरी चौड़ाई वाली हरी पट्टी।', hg: 'Screen ke sabse neeche, poori chaudai wali hari patti.', en: 'At the very bottom of the screen, the full-width green bar.' });
export const tapProceed = () => ({
  hi: 'यह आपका सामान है। नीचे हरा Proceed बटन दबाइए।',
  speak: 'यह आपका सामान है। नीचे हरा प्रोसीड बटन दबाइए।',
  hg: 'Yeh aapka saamaan hai. Neeche hara Proceed button dabaiye.',
  en: 'This is your cart. Tap the green Proceed button at the bottom.',
});
export const tapAddress = () => ({
  hi: 'पता सही है। नीचे हरा Confirm बटन दबाइए।',
  speak: 'पता सही है। नीचे हरा कन्फ़र्म बटन दबाइए।',
  hg: 'Pata sahi hai. Neeche hara Confirm button dabaiye.',
  en: 'Your address is right. Tap the green Confirm button at the bottom.',
});
export const hintBottom = () => ({ hi: 'स्क्रीन के सबसे नीचे, बड़ा हरा बटन।', hg: 'Screen ke sabse neeche, bada hara button.', en: 'At the very bottom of the screen, the big green button.' });

export const confirmOrder = (o, storeId) => ({
  hi: `${orderHi(o)}, कुल ${priceFor(o, storeId)} रुपये। ऑर्डर करें?`,
  hg: `${cap(orderHg(o))}, kul ${priceFor(o, storeId)} rupaye. Order karein?`,
  en: `${cap(orderEn(o))}, total ₹${priceFor(o, storeId)}. Place the order?`,
});
export const orderNo = () => ({
  hi: 'ठीक है, अभी ऑर्डर नहीं किया। पीछे जाने के लिए "वापस" बोलिए।',
  hg: 'Theek hai, abhi order nahi kiya. Peeche jaane ke liye "wapas" boliye.',
  en: 'Okay, not ordered yet. Say "back" to go back, or "cancel".',
});
export const tapPay = () => ({
  hi: 'नीचे हरा "UPI से पे करें" बटन दबाइए।',
  speak: 'नीचे हरा यूपीआई से पे करें बटन दबाइए।',
  hg: 'Neeche hara "Pay with UPI" button dabaiye.',
  en: 'Tap the green "Pay with UPI" button at the bottom.',
});
export const pin = () => ({
  hi: 'अब अपना UPI पिन ख़ुद डालिए। मैं इसे नहीं देखती।',
  speak: 'अब अपना यूपीआई पिन ख़ुद डालिए। मैं इसे नहीं देखती।',
  hg: 'Ab apna UPI PIN khud daaliye. Main ise nahi dekhti.',
  en: "Now enter your UPI PIN yourself. I don't see it.",
});
export const pinHint = () => ({ hi: 'नंबर वाले बटन से अपना चार अंक का पिन दबाइए।', hg: 'Number wale button se apna chaar ank ka PIN dabaiye.', en: 'Use the number buttons to enter your 4-digit PIN.' });
export const done = (saved = 0) => ({
  hi: `ऑर्डर हो गया!${saved > 0 ? ` आज आपने ${saved} रुपये बचाए।` : ''} सामान 15 मिनट में आ जाएगा। कुछ और चाहिए तो बोलिए।`,
  hg: `Order ho gaya!${saved > 0 ? ` Aaj aapne ${saved} rupaye bachaye.` : ''} Saamaan 15 minute mein aa jayega. Kuch aur chahiye toh boliye.`,
  en: `Order placed!${saved > 0 ? ` You saved ₹${saved} today.` : ''} It will arrive in 15 minutes. Tell me if you need anything else.`,
});

export const shabash = () => ({ hi: 'शाबाश!', hg: 'Shabash!', en: 'Well done!' });
export const wrongTap = () => ({ hi: 'यह नहीं। चमकता हुआ हरा बटन दबाइए।', hg: 'Yeh nahi. Chamakta hua hara button dabaiye.', en: 'Not that one. Tap the glowing green button.' });
export const notHeard = () => ({ hi: 'ठीक से सुनाई नहीं दिया। फ़ोन पास लाकर धीरे बोलिए।', hg: 'Theek se sunai nahi diya. Phone paas laakar dheere boliye.', en: "I couldn't hear clearly. Bring the phone closer and speak slowly." });
export const notInList = () => ({ hi: 'यह अभी नहीं मिलता। कुछ और चाहिए?', hg: 'Yeh abhi nahi milta. Kuch aur chahiye?', en: "That isn't available right now. Do you need anything else?" });
export const paused = () => ({ hi: 'ठीक है, मैं रुक गई। तैयार हों तो "आगे" बोलिए।', hg: 'Theek hai, main ruk gayi. Taiyaar hon toh "aage" boliye.', en: 'Okay, I have paused. Say "go on" when you are ready.' });
export const cancelAsk = () => ({ hi: 'क्या ऑर्डर कैंसल करना है?', hg: 'Kya order cancel karna hai?', en: 'Do you want to cancel the order?' });
export const cancelled = () => ({ hi: 'ऑर्डर कैंसल हो गया। बोलिए, क्या मँगवाना है?', hg: 'Order cancel ho gaya. Boliye, kya mangwana hai?', en: 'Order cancelled. Tell me what you need.' });
export const nothingToCancel = () => ({ hi: 'अभी कोई ऑर्डर नहीं चल रहा। बोलिए, क्या मँगवाना है?', hg: 'Abhi koi order nahi chal raha. Boliye, kya mangwana hai?', en: 'No order is in progress. Tell me what you need.' });
export const noReorder = () => ({ hi: 'पिछला कोई ऑर्डर नहीं मिला। बोलिए, क्या मँगवाना है?', hg: 'Pichhla koi order nahi mila. Boliye, kya mangwana hai?', en: "I couldn't find a previous order. Tell me what you need." });
export const reorderAsk = (last) => ({
  hi: `पिछली बार: ${orderHi(last)}, ${getStore(last.storeId).hi} से, ${priceFor(last, last.storeId)} रुपये। वही मँगवाएँ?`,
  hg: `Pichhli baar: ${orderHg(last)}, ${getStore(last.storeId).name} se, ${priceFor(last, last.storeId)} rupaye. Wahi mangwayein?`,
  en: `Last time: ${orderEn(last)} from ${getStore(last.storeId).name}, ₹${priceFor(last, last.storeId)}. Order the same?`,
});
export const backPrefix = () => ({ hi: 'ठीक है, पीछे चलते हैं।', hg: 'Theek hai, peeche chalte hain.', en: 'Okay, going back.' });
export const micBlocked = () => ({ hi: 'माइक बंद है। नीचे के बटन दबाकर जवाब दीजिए।', hg: 'Mic band hai. Neeche ke button dabakar jawab dijiye.', en: 'The microphone is blocked. Answer using the buttons below.' });
// Each language reads its own field, so one line confirms whichever language was picked.
export const languageSet = () => ({
  hi: 'ठीक है, अब मैं हिंदी में बोलूँगी।',
  hg: 'Theek hai, ab main Hinglish mein bolungi.',
  hgSpeak: 'ठीक है, अब मैं हिंग्लिश में बोलूँगी।',
  en: "Okay, I'll speak English now.",
});

export function join(a, b) {
  return {
    hi: `${a.hi} ${b.hi}`,
    hg: `${a.hg ?? a.hi} ${b.hg ?? b.hi}`,
    en: `${a.en} ${b.en}`,
    speak: `${a.speak ?? a.hi} ${b.speak ?? b.hi}`,
  };
}

function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const productLabel = (productId) => {
  const p = getProduct(productId);
  return `${p.nameEn} ${p.size}`;
};
