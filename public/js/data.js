// Mock catalogue for the prototype: three fictional stores and ten everyday items.
// Prices differ by a few rupees between stores so the price check has something to say.

export const STORES = [
  { id: 'qb', name: 'QuickBasket', hi: 'क्विकबास्केट', color: '#f5b700', text: '#2b2000', logo: '🧺' },
  { id: 'dc', name: 'DailyCart', hi: 'डेलीकार्ट', color: '#6c3fc5', text: '#ffffff', logo: '🛒' },
  { id: 'fn', name: 'FreshNow', hi: 'फ्रेशनाउ', color: '#0f7a55', text: '#ffffff', logo: '🥬' },
];

// words: every spelling, accent variant, English word and Devanagari form we accept.
export const ITEMS = [
  { id: 'milk', hi: 'दूध', en: 'milk', search: 'doodh', emoji: '🥛', unit: 'litre',
    words: ['doodh', 'dudh', 'dudhwa', 'doodha', 'dood', 'milk', 'दूध', 'दुध', 'मिल्क'] },
  { id: 'atta', hi: 'आटा', en: 'atta (wheat flour)', search: 'atta', emoji: '🌾', unit: 'kilo',
    words: ['atta', 'aata', 'ata', 'aataa', 'pisan', 'gehun', 'flour', 'आटा', 'आट्टा'] },
  { id: 'rice', hi: 'चावल', en: 'rice', search: 'chawal', emoji: '🍚', unit: 'kilo',
    words: ['chawal', 'chaawal', 'chaval', 'chaaval', 'chawl', 'rice', 'चावल', 'राइस'] },
  { id: 'aloo', hi: 'आलू', en: 'potatoes', search: 'aloo', emoji: '🥔', unit: 'kilo',
    words: ['aloo', 'alu', 'aaloo', 'aalu', 'potato', 'potatoes', 'आलू', 'आलु'] },
  { id: 'onion', hi: 'प्याज़', en: 'onions', search: 'pyaaz', emoji: '🧅', unit: 'kilo',
    words: ['pyaaz', 'pyaz', 'piyaj', 'piyaz', 'pyaj', 'pyaaj', 'onion', 'onions', 'kanda', 'प्याज', 'प्याज़'] },
  { id: 'dal', hi: 'दाल', en: 'dal', search: 'daal', emoji: '🫘', unit: 'kilo',
    words: ['daal', 'dal', 'dhal', 'arhar', 'toor', 'tuar', 'दाल', 'अरहर'] },
  { id: 'sugar', hi: 'चीनी', en: 'sugar', search: 'cheeni', emoji: '🍬', unit: 'kilo',
    words: ['cheeni', 'chini', 'shakkar', 'sugar', 'चीनी', 'शक्कर'] },
  { id: 'oil', hi: 'सरसों तेल', en: 'mustard oil', search: 'tel', emoji: '🛢️', unit: 'litre',
    words: ['tel', 'oil', 'sarson', 'sarso', 'तेल', 'सरसों'] },
  { id: 'salt', hi: 'नमक', en: 'salt', search: 'namak', emoji: '🧂', unit: 'kilo',
    words: ['namak', 'nimak', 'salt', 'नमक'] },
  { id: 'bread', hi: 'ब्रेड', en: 'bread', search: 'bread', emoji: '🍞', unit: 'packet',
    words: ['bread', 'bred', 'breads', 'ब्रेड'] },
];

export const UNITS = {
  litre: { hi: 'लीटर', en: 'litre', enPlural: 'litres' },
  kilo: { hi: 'किलो', en: 'kg', enPlural: 'kg' },
  packet: { hi: 'पैकेट', en: 'packet', enPlural: 'packets' },
};

// prices: qb = QuickBasket, dc = DailyCart, fn = FreshNow (rupees per pack)
export const PRODUCTS = [
  { id: 'milk1l', item: 'milk', nameHi: 'टोंड दूध', nameEn: 'Toned Milk', size: '1 L', prices: { qb: 68, dc: 66, fn: 69 } },
  { id: 'milk500', item: 'milk', nameHi: 'टोंड दूध', nameEn: 'Toned Milk', size: '500 ml', prices: { qb: 35, dc: 34, fn: 35 } },
  { id: 'atta1', item: 'atta', nameHi: 'गेहूँ का आटा', nameEn: 'Wheat Atta', size: '1 kg', prices: { qb: 48, dc: 52, fn: 50 } },
  { id: 'rice1', item: 'rice', nameHi: 'चावल', nameEn: 'Rice', size: '1 kg', prices: { qb: 72, dc: 70, fn: 65 } },
  { id: 'aloo1', item: 'aloo', nameHi: 'आलू', nameEn: 'Potatoes', size: '1 kg', prices: { qb: 32, dc: 30, fn: 35 } },
  { id: 'onion1', item: 'onion', nameHi: 'प्याज़', nameEn: 'Onions', size: '1 kg', prices: { qb: 45, dc: 42, fn: 40 } },
  { id: 'dal1', item: 'dal', nameHi: 'अरहर दाल', nameEn: 'Toor Dal', size: '1 kg', prices: { qb: 145, dc: 150, fn: 139 } },
  { id: 'sugar1', item: 'sugar', nameHi: 'चीनी', nameEn: 'Sugar', size: '1 kg', prices: { qb: 48, dc: 46, fn: 47 } },
  { id: 'oil1', item: 'oil', nameHi: 'सरसों तेल', nameEn: 'Mustard Oil', size: '1 L', prices: { qb: 175, dc: 169, fn: 172 } },
  { id: 'salt1', item: 'salt', nameHi: 'नमक', nameEn: 'Salt', size: '1 kg', prices: { qb: 28, dc: 27, fn: 28 } },
  { id: 'bread1', item: 'bread', nameHi: 'ब्रेड', nameEn: 'Bread', size: '1 packet', prices: { qb: 45, dc: 45, fn: 42 } },
];

export const POPULAR = ['milk', 'atta', 'rice', 'aloo', 'onion', 'dal'];

export const getItem = (id) => ITEMS.find((i) => i.id === id);
export const getProduct = (id) => PRODUCTS.find((p) => p.id === id);
export const getStore = (id) => STORES.find((s) => s.id === id);
export const defaultProductFor = (itemId) => PRODUCTS.find((p) => p.item === itemId).id;
export const priceFor = (order, storeId) => getProduct(order.productId).prices[storeId] * order.packs;

/** Stores sorted cheapest first for this order. */
export function rankStores(order) {
  return STORES.map((store) => ({ store, total: priceFor(order, store.id) })).sort((a, b) => a.total - b.total);
}
