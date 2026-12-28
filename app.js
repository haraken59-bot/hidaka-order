(() => {
  'use strict';

// Email OTP state: no credential logging or persistence; no automatic retry.
const emailOtpState={email:'',busy:false,until:0};
function emailOtpError(error){
 if(error?.status===429||error?.code==='over_email_send_rate_limit')return '短時間に送信回数が多いため、少し待ってから再度お試しください。';
 if(error?.code==='otp_expired')return '認証コードが無効か、有効期限が切れています。時間をおいて再送してください。';
 return '認証を完了できませんでした。コードと通信状態を確認してください。';
}


  const STORAGE_KEY = 'hidaka-order-v1';
  const FULL_BACKUP_FORMAT = 'hidaka-order-full-backup';
  const FULL_BACKUP_SCHEMA_VERSION = 6;
  const MIN_SUPPORTED_BACKUP_SCHEMA_VERSION = 1;
  const DATA_SCHEMA_VERSION = 6;
  const APP_VERSION = '1.23.0';
  const BEFORE_CLOUD_RESTORE_KEY = 'hidaka-order-before-cloud-restore-v1';
  const DEFAULT_MENU_VERSION = 'hidaka-menu-2026-09-04-v1';
  const MENU_DATA_UPDATED_AT = '2026-09-04';
  const FALLBACK_MENU_VERSION = 'fallback-menu-v1';
  const DEFAULT_STORE_ID = 'hidaka-001';
  const FALLBACK_STORE = { id: DEFAULT_STORE_ID, name: 'やきとり ひだか', area: '', memo: '' };
  const CATEGORY_LABEL = { drink: 'お酒', small: '小皿・つまみ', skewer: '串', main: '一品', finish: '締め', dessert: 'デザート', fee: '割代' };
  const OFFERING_TYPE_LABEL = { regular: '通常', seasonal: '季節', limited: '期間限定' };
  const SEASON_LABEL = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
  const SEASON_CANONICAL = { spring: 'spring', '春': 'spring', summer: 'summer', '夏': 'summer', autumn: 'autumn', fall: 'autumn', '秋': 'autumn', winter: 'winter', '冬': 'winter' };
  const MOOD_LABEL = { pork: '豚', chicken: '鶏', seafood: '魚介', vegetable: '野菜', spicy: '辛いもの' };
  const TAG_LABEL = { pork: '豚', chicken: '鶏', beef: '牛', seafood: '魚介', vegetable: '野菜', spicy: '辛いもの', light: '軽め', drink: '飲み物', finish: '締め', rice: 'ご飯', noodle: '麺', soup: '汁物', dessert: 'デザート', sweet: '甘いもの', alcohol: 'アルコール', nonalcohol: 'ノンアルコール', shishito: 'ししとう' };
  const TAG_CANONICAL = { pork: 'pork', '豚': 'pork', chicken: 'chicken', '鶏': 'chicken', beef: 'beef', '牛': 'beef', seafood: 'seafood', '魚介': 'seafood', vegetable: 'vegetable', '野菜': 'vegetable', spicy: 'spicy', '辛いもの': 'spicy', light: 'light', '軽め': 'light', drink: 'drink', '飲み物': 'drink', finish: 'finish', '締め': 'finish', rice: 'rice', 'ご飯': 'rice', noodle: 'noodle', '麺': 'noodle', soup: 'soup', '汁物': 'soup', dessert: 'dessert', 'デザート': 'dessert', sweet: 'sweet', '甘いもの': 'sweet', alcohol: 'alcohol', 'アルコール': 'alcohol', nonalcohol: 'nonalcohol', 'ノンアルコール': 'nonalcohol', shishito: 'shishito', 'ししとう': 'shishito' };
  Object.assign(TAG_LABEL, { offal: '内臓', egg: '卵' });
  Object.assign(TAG_CANONICAL, { offal: 'offal', '内臓': 'offal', egg: 'egg', '卵': 'egg' });
  const MENU_CATEGORY_OPTIONS = ['drink', 'small', 'skewer', 'main', 'finish', 'dessert'];
  const MENU_TAG_GROUPS = [
    { label: '食材', tags: ['pork', 'chicken', 'beef', 'seafood', 'vegetable'] },
    { label: '食材の補助タグ', tags: ['offal', 'egg'] },
    { label: '内容・用途', tags: ['drink', 'finish', 'rice', 'noodle', 'soup', 'dessert'] },
    { label: '特徴', tags: ['spicy', 'light', 'sweet', 'alcohol', 'nonalcohol', 'shishito'] }
  ];
  const MENU_TAG_SORT_ORDER = MENU_TAG_GROUPS.flatMap(group => group.tags);
  const FOOD_MOOD_TAGS = new Set(['pork', 'chicken', 'beef', 'seafood', 'vegetable', 'spicy']);
  const KEEP_SHOCHU_FEE = { id: 'keep-shochu-fee', storeId: DEFAULT_STORE_ID, name: '割代（焼酎キープ）', price: 220, category: 'fee', tags: [], actual: true };
  const ORDER_BUDGET = 3000;
  const HUNGER_LABEL = { light: '軽め', normal: '普通' };
  const HUNGER_DISH_COUNT = { light: 1, normal: 2 };
  const FIXED_SKEWER_COUNT = 5;
  const SKEWER_MAIN_TAGS = Object.freeze(['chicken', 'pork', 'beef', 'vegetable', 'seafood']);
  const MENU_CORRECTION_ID = 'confirmed-skewer-tags-2026-09-04-v1';
  // 原材料は利用者に一品ずつ確認済み。牛さがりは内臓系に含めない。
  const CONFIRMED_SKEWER_CORRECTIONS = [
    { id: 'base-043', names: ['しそ巻き'], tags: ['pork', 'vegetable'] },
    { id: 'base-018', names: ['ピーマン肉詰め串'], tags: ['beef', 'pork', 'vegetable'] },
    { id: 'base-044', names: ['オクラ巻'], tags: ['pork', 'vegetable'] },
    { id: 'base-045', names: ['エノキ巻'], tags: ['pork', 'vegetable'] },
    { id: 'base-022', names: ['春蘭の牛バラ巻', '春菊の牛バラ巻'], name: '春菊の牛バラ巻', tags: ['beef', 'vegetable'] },
    { id: 'base-030', names: ['うずらの卵'], tags: ['egg'] },
    { id: 'base-015', names: ['赤センマイ串（ギアラ）牛の第4胃袋'], tags: ['beef', 'offal'] },
    { id: 'base-027', names: ['はつ（心臓）'], tags: ['chicken', 'offal'] },
    { id: 'base-031', names: ['砂ずり'], tags: ['chicken', 'offal'] },
    { id: 'base-032', names: ['きも（レバー）'], tags: ['chicken', 'offal'] },
    { id: 'base-039', names: ['しろ'], tags: ['pork', 'offal'] },
    { id: 'base-035', names: ['牛さがり'], tags: ['beef'] }
  ];
  const PENDING_REMINDER_MS = 10 * 60 * 1000;
  const fallbackMenu = [
    { id: 'highball', name: 'ハイボール', price: 380, category: 'drink', tags: ['drink', 'light'], actual: false },
    { id: 'beer', name: '生ビール（中）', price: 520, category: 'drink', tags: ['drink'], actual: false },
    { id: 'lemon-sour', name: 'レモンサワー', price: 390, category: 'drink', tags: ['drink', 'light'], actual: false },
    { id: 'shochu', name: '焼酎 水割り', price: 360, category: 'drink', tags: ['drink'], actual: false },
    { id: 'vinegar-motsu', name: '酢モツ', price: 360, category: 'small', tags: ['pork', 'light'], actual: false },
    { id: 'edamame', name: '枝豆', price: 300, category: 'small', tags: ['vegetable', 'light'], actual: false },
    { id: 'chilled-tofu', name: '冷奴', price: 300, category: 'small', tags: ['vegetable', 'light'], actual: false },
    { id: 'potato-salad', name: 'ポテトサラダ', price: 350, category: 'small', tags: ['vegetable'], actual: false },
    { id: 'kimchi', name: '白菜キムチ', price: 280, category: 'small', tags: ['vegetable', 'spicy', 'light'], actual: false },
    { id: 'sesame-mackerel', name: 'ゴマサバ', price: 680, category: 'small', tags: ['seafood'], actual: false },
    { id: 'shishito', name: 'ししとう串', price: 180, category: 'skewer', tags: ['vegetable', 'light'], actual: false },
    { id: 'pork-tongue', name: '豚タン串', price: 190, category: 'skewer', tags: ['pork'], actual: false },
    { id: 'pork-kashira', name: 'かしら串', price: 180, category: 'skewer', tags: ['pork'], actual: false },
    { id: 'pork-harumaki', name: 'ハラミ串', price: 200, category: 'skewer', tags: ['pork'], actual: false },
    { id: 'liver', name: 'レバー串', price: 180, category: 'skewer', tags: ['pork'], actual: false },
    { id: 'chicken-thigh', name: 'もも串', price: 190, category: 'skewer', tags: ['chicken'], actual: false },
    { id: 'chicken-skin', name: '皮串', price: 180, category: 'skewer', tags: ['chicken'], actual: false },
    { id: 'chicken-wing', name: '手羽先', price: 250, category: 'skewer', tags: ['chicken'], actual: false },
    { id: 'green-onion', name: 'ねぎま串', price: 190, category: 'skewer', tags: ['chicken', 'vegetable'], actual: false },
    { id: 'spicy-chorizo', name: 'チョリソー串', price: 230, category: 'skewer', tags: ['pork', 'spicy'], actual: false },
    { id: 'fried-chicken', name: '若鶏の唐揚げ', price: 490, category: 'main', tags: ['chicken'], actual: false },
    { id: 'motsu-stew', name: 'もつ煮込み', price: 480, category: 'main', tags: ['pork'], actual: false },
    { id: 'fried-potato', name: 'ポテトフライ', price: 390, category: 'main', tags: ['vegetable'], actual: false },
    { id: 'yakisoba', name: 'ソース焼きそば', price: 520, category: 'finish', tags: ['pork'], actual: false },
    { id: 'rice-bowl', name: 'おにぎり（鮭）', price: 250, category: 'finish', tags: ['seafood', 'light'], actual: false },
    { id: 'ramen', name: '中華そば', price: 550, category: 'finish', tags: ['finish'], actual: false }
  ];

  let defaultMenu = fallbackMenu;
  let defaultStores = [FALLBACK_STORE];
  let activeDefaultMenuVersion = FALLBACK_MENU_VERSION;

  function cloneMenu(menu) { return menu.map(item => ({ ...item, tags: [...item.tags] })); }
  function cloneStores(stores) { return stores.map(store => ({ ...store })); }
  function normalizeHungerPreference(value) { return value === 'light' ? 'light' : 'normal'; }
  function defaultState() {
    const stores = cloneStores(defaultStores);
    const activeStoreId = stores.some(store => store.id === DEFAULT_STORE_ID) ? DEFAULT_STORE_ID : stores[0].id;
    const menu = defaultMenu.map(item => ({ ...item, storeId: item.storeId || activeStoreId, tags: item.tags.map(localizeTag) }));
    return { dataSchemaVersion: DATA_SCHEMA_VERSION, defaultMenuVersion: activeDefaultMenuVersion, appliedMenuCorrections: [MENU_CORRECTION_ID], stores, activeStoreId, menu, initialMenu: cloneMenu(menu), history: [], preferences: { budget: ORDER_BUDGET, hunger: 'normal', selectedDishId: '', featuredDishId: '', featuredDishDate: '', includeFeaturedDish: false, skewerCount: FIXED_SKEWER_COUNT, drink: 'highball', moods: [], mustShishito: true, wantFinish: false, avoidRecent: true }, menuSortMode: 'tag', outOfStock: { date: todayKey(), ids: [] }, pendingOrder: null };
  }
  let state;
  let currentOrder = null;
  let cloudBusy = false;
  let preparedCloudRestore = null;
  let pendingReminderTimer = null;
  let shochuKeepRequestId = 0;
  let recordOrderBusy = false;

  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const yen = (value) => `¥${Math.round(value).toLocaleString('ja-JP')}`;
  function todayKey() { return new Intl.DateTimeFormat('sv-SE').format(new Date()); }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved || !Array.isArray(saved.menu) || !Array.isArray(saved.history)) return defaultState();
      const base = defaultState();
      const savedStores = normalizeStores(saved.stores);
      const stores = savedStores.length ? savedStores : base.stores;
      const requestedStoreId = String(saved.activeStoreId || base.activeStoreId);
      const activeStoreId = stores.some(store => store.id === requestedStoreId) ? requestedStoreId : base.activeStoreId;
      const outOfStock = saved.outOfStock && typeof saved.outOfStock.date === 'string' && Array.isArray(saved.outOfStock.ids) ? { date: saved.outOfStock.date, ids: saved.outOfStock.ids.map(String) } : base.outOfStock;
      // 配布CSVの版や一時的な読込失敗を理由に、端末のメニューを置換しない。
      const menu = saved.menu.map(normalizeMenuItem).filter(Boolean);
      const initialMenu = Array.isArray(saved.initialMenu) ? saved.initialMenu.map(normalizeMenuItem).filter(Boolean) : cloneMenu(menu);
      const menuSortMode = ['tag', 'category'].includes(saved.menuSortMode) ? saved.menuSortMode : base.menuSortMode;
      const preferences = { ...base.preferences, ...(saved.preferences || {}), avoidRecent: true };
      preferences.hunger = normalizeHungerPreference(preferences.hunger);
      preferences.selectedDishId = '';
      preferences.featuredDishId = String(preferences.featuredDishId || '');
      preferences.featuredDishDate = String(preferences.featuredDishDate || '');
      preferences.includeFeaturedDish = preferences.featuredDishDate === todayKey() && preferences.includeFeaturedDish === true;
      preferences.skewerCount = FIXED_SKEWER_COUNT;
      preferences.mustShishito = true;
      preferences.wantFinish = false;
      return applyConfirmedMenuCorrections({ ...base, ...saved, appliedMenuCorrections: saved.appliedMenuCorrections, dataSchemaVersion: DATA_SCHEMA_VERSION, defaultMenuVersion: activeDefaultMenuVersion, stores, activeStoreId, preferences, menuSortMode, outOfStock, menu, initialMenu, history: saved.history.map(entry => normalizeHistoryItem(entry, menu)).filter(Boolean), pendingOrder: normalizePendingOrder(saved.pendingOrder) });
    } catch { return defaultState(); }
  }

  async function loadDefaultMenu() {
    try {
      const response = await fetch('./data/hidaka-menu.csv', { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const rows = parseCsv(await response.text());
      return { menu: normalizeDefaultMenuRows(rows), version: DEFAULT_MENU_VERSION };
    } catch (error) {
      console.warn('基本メニューCSVを読み込めないため、内蔵メニューを使います。', error);
      return { menu: fallbackMenu, version: FALLBACK_MENU_VERSION };
    }
  }

  async function loadDefaultStores() {
    try {
      const response = await fetch('./data/stores.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const stores = normalizeStores(await response.json());
      if (!stores.length) throw new Error('店舗情報が空です。');
      return stores;
    } catch (error) {
      console.warn('店舗情報を読み込めないため、内蔵の店舗情報を使います。', error);
      return [FALLBACK_STORE];
    }
  }

  function normalizeDefaultMenuRows(rows) {
    const menu = rows.map((row, index) => normalizeMenuItem({ ...row, id: row['メニューID'] || row.ID || `base-${String(index + 1).padStart(3, '0')}` })).filter(Boolean);
    if (!menu.length) throw new Error('基本メニューが空です。');
    if (new Set(menu.map(item => item.id)).size !== menu.length) throw new Error('基本メニューのメニューIDが重複しています。');
    return menu;
  }

  function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  function applyConfirmedMenuCorrections(saved) {
    const applied = Array.isArray(saved.appliedMenuCorrections) ? saved.appliedMenuCorrections.filter(id => typeof id === 'string') : [];
    if (applied.includes(MENU_CORRECTION_ID)) return saved;
    const foodTags = new Set(['pork', 'chicken', 'beef', 'seafood', 'vegetable', 'offal', 'egg']);
    const correctMenu = menu => menu.map(item => {
      if (item.storeId !== DEFAULT_STORE_ID) return item;
      // IDの流用・別商品への改名を誤更新しない。該当しない商品は追加しない。
      const correction = CONFIRMED_SKEWER_CORRECTIONS.find(rule => rule.id === item.id && rule.names.some(name => historyNameKey(name) === historyNameKey(item.name)));
      if (!correction) return item;
      const otherTags = item.tags.filter(tag => !foodTags.has(canonicalTag(tag)));
      return { ...item, name: correction.name || item.name, tags: [...correction.tags.map(localizeTag), ...otherTags] };
    });
    // 履歴・未記録注文の当時の商品名、価格、タグには触れない。
    return { ...saved, menu: correctMenu(saved.menu), initialMenu: correctMenu(saved.initialMenu), appliedMenuCorrections: [...applied, MENU_CORRECTION_ID] };
  }
  function getTodayOutOfStockIds() {
    const today = todayKey();
    if (state.outOfStock.date !== today) { state.outOfStock = { date: today, ids: [] }; saveState(); }
    return state.outOfStock.ids;
  }
  function markOutOfStock(ids) {
    const current = new Set(getTodayOutOfStockIds());
    ids.forEach(id => current.add(id));
    state.outOfStock = { date: todayKey(), ids: [...current] };
    saveState();
    return state.outOfStock.ids;
  }
  function uid(prefix = 'item') { return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`; }
  function normalizeStore(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = String(raw.id ?? raw.storeId ?? raw['店舗ID'] ?? '').trim();
    const name = String(raw.name ?? raw['店名'] ?? raw['店舗名'] ?? '').trim();
    if (!id || !name) return null;
    return { id, name: name === 'やきとり日高' ? 'やきとり ひだか' : name, area: String(raw.area ?? raw['エリア'] ?? '').trim(), memo: String(raw.memo ?? raw['メモ'] ?? '').trim() };
  }
  function normalizeStores(raw) {
    const rows = Array.isArray(raw) ? raw : (Array.isArray(raw?.stores) ? raw.stores : []);
    const stores = rows.map(normalizeStore).filter(Boolean);
    return new Set(stores.map(store => store.id)).size === stores.length ? stores : [];
  }
  function getActiveStoreId() { return state?.activeStoreId || DEFAULT_STORE_ID; }
  function getActiveStore() { return state?.stores?.find(store => store.id === getActiveStoreId()) || FALLBACK_STORE; }
  function canonicalTag(tag) { return TAG_CANONICAL[String(tag || '').trim().toLowerCase()] || String(tag || '').trim().toLowerCase(); }
  function localizeTag(tag) { const original = String(tag || '').trim(); return TAG_LABEL[canonicalTag(original)] || original; }
  function hasTag(item, target) { return item.tags.some(tag => canonicalTag(tag) === canonicalTag(target)); }
  function skewerBalancePenalty(item, selectedItems) {
    if (item?.category !== 'skewer') return 0;
    const selectedSkewers = selectedItems.filter(selected => selected.category === 'skewer');
    const mostSelectedMainTagCount = SKEWER_MAIN_TAGS
      .filter(tag => hasTag(item, tag))
      .reduce((highest, tag) => Math.max(highest, selectedSkewers.filter(selected => hasTag(selected, tag)).length), 0);
    const mainTagPenalty = mostSelectedMainTagCount >= 3 ? 4 : (mostSelectedMainTagCount >= 2 ? 2 : 0);
    const selectedOffalCount = selectedSkewers.filter(selected => hasTag(selected, 'offal')).length;
    const offalPenalty = hasTag(item, 'offal') && selectedOffalCount >= 2 ? 2 : 0;
    return mainTagPenalty + offalPenalty;
  }
  function rankOrderCandidates(options, score) {
    return options
      .map((item, index) => ({ item, index, value: score(item) + Math.random() * 0.8 }))
      .sort((a, b) => b.value - a.value || a.index - b.index)
      .map(candidate => candidate.item);
  }
  function isMenuManuallyAvailable(item) { return item?.available !== false; }
  function isMenuWithinOfferingPeriod(item, date = todayKey()) {
    if (item?.availableFrom && date < item.availableFrom) return false;
    if (item?.availableUntil && date > item.availableUntil) return false;
    return true;
  }
  function isMenuAvailable(item) { return isMenuManuallyAvailable(item) && isMenuWithinOfferingPeriod(item); }
  function hasAvailabilityField(raw) { return raw && ['available', '提供中', '提供状態'].some(key => Object.prototype.hasOwnProperty.call(raw, key)); }
  function hasOfferingFields(raw) { return raw && ['offeringType', '提供区分', 'seasons', '季節', 'availableFrom', '提供開始日', 'availableUntil', '提供終了日', 'memo', 'メモ', 'updatedAt', '最終更新日'].some(key => Object.prototype.hasOwnProperty.call(raw, key)); }
  function normalizeAvailability(raw) {
    const value = raw.available ?? raw['提供中'] ?? raw['提供状態'];
    if (value === undefined || value === null || value === '') return true;
    if (value === false) return false;
    return !['false', '0', '休止', '休止中', '停止', '提供休止'].includes(String(value).trim().toLowerCase());
  }
  function normalizeTags(tags) {
    const rawTags = Array.isArray(tags) ? tags : String(tags || '').split(/[|,、]/);
    return rawTags.map(localizeTag).filter(Boolean);
  }
  function normalizeOfferingType(value) {
    const normalized = String(value || '').trim().toLowerCase();
    const aliases = { '通常': 'regular', '通常メニュー': 'regular', '季節': 'seasonal', '季節メニュー': 'seasonal', '期間限定': 'limited', '期間限定メニュー': 'limited' };
    return OFFERING_TYPE_LABEL[normalized] ? normalized : (aliases[normalized] || 'regular');
  }
  function normalizeSeasons(value) {
    const values = Array.isArray(value) ? value : String(value || '').split(/[|,、]/);
    return [...new Set(values.map(season => SEASON_CANONICAL[String(season).trim().toLowerCase()]).filter(Boolean))];
  }
  function normalizeOptionalDate(value) {
    const normalized = String(value || '').trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : '';
  }
  function normalizeMenuItem(raw) {
    const name = String(raw.name ?? raw['料理名'] ?? raw['メニュー名'] ?? '').trim();
    const price = Number(raw.price ?? raw['価格'] ?? raw['値段']);
    if (!name || !Number.isFinite(price) || price < 0) return null;
    const categoryValue = String(raw.category ?? raw['分類'] ?? 'small').toLowerCase();
    const categoryMap = { 'お酒': 'drink', '飲み物': 'drink', '小皿': 'small', '小皿・つまみ': 'small', 'つまみ': 'small', '串': 'skewer', '焼き鳥': 'skewer', '一品': 'main', '主菜': 'main', '締め': 'finish', 'ご飯': 'finish', 'デザート': 'dessert', '甘味': 'dessert' };
    const category = CATEGORY_LABEL[categoryValue] ? categoryValue : (categoryMap[categoryValue] || 'small');
    const actualValue = raw.actual ?? raw['実額'] ?? raw['実売価格'];
    const storeId = String(raw.storeId ?? raw['店舗ID'] ?? DEFAULT_STORE_ID).trim() || DEFAULT_STORE_ID;
    const offeringType = normalizeOfferingType(raw.offeringType ?? raw['提供区分']);
    const seasons = offeringType === 'seasonal' ? normalizeSeasons(raw.seasons ?? raw['季節']) : [];
    const availableFrom = offeringType === 'regular' ? '' : normalizeOptionalDate(raw.availableFrom ?? raw['提供開始日']);
    const availableUntil = offeringType === 'regular' ? '' : normalizeOptionalDate(raw.availableUntil ?? raw['提供終了日']);
    const memo = String(raw.memo ?? raw['メモ'] ?? '').trim();
    const updatedAt = String(raw.updatedAt ?? raw['最終更新日'] ?? '').trim();
    return { id: String(raw.id || raw['ID'] || raw['メニューID'] || uid()), storeId, name, price: Math.round(price), category, tags: normalizeTags(raw.tags ?? raw['タグ']), actual: actualValue === true || String(actualValue).toLowerCase() === 'true' || String(actualValue) === '1', available: normalizeAvailability(raw), offeringType, seasons, availableFrom, availableUntil, memo, updatedAt };
  }
  function normalizeSuggestedItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const name = String(raw.name ?? raw['メニュー名'] ?? '').trim();
    if (!name) return null;
    const priceValue = raw.price ?? raw.unitPrice ?? raw['提案時価格'];
    const price = priceValue !== null && priceValue !== undefined && priceValue !== '' && Number.isFinite(Number(priceValue)) ? Math.round(Number(priceValue)) : null;
    return {
      menuId: String(raw.menuId ?? raw.id ?? raw['メニューID'] ?? '').trim(),
      name,
      price,
      category: String(raw.category ?? raw['分類'] ?? '').trim(),
      recommendationReason: String(raw.recommendationReason ?? raw['選定理由'] ?? '').trim()
    };
  }
  function historyUnitPrice(item) {
    const value = item?.unitPrice ?? item?.price;
    return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)) ? Math.round(Number(value)) : null;
  }
  function normalizeHistoryLine(raw, index, historyId, storeId, menu) {
    const source = typeof raw === 'string' ? { name: raw } : (raw && typeof raw === 'object' ? raw : {});
    const name = String(source.name ?? source['料理名'] ?? source['メニュー名'] ?? '').trim();
    if (!name) return null;
    const menuMatch = menu.find(item => item.storeId === storeId && historyNameKey(item.name) === historyNameKey(name))
      || menu.find(item => historyNameKey(item.name) === historyNameKey(name));
    const menuId = String(source.menuId ?? source['メニューID'] ?? menuMatch?.id ?? '').trim();
    const orderIndexValue = Number(source.orderIndex ?? source['注文順'] ?? index + 1);
    const orderIndex = Number.isFinite(orderIndexValue) && orderIndexValue > 0 ? Math.round(orderIndexValue) : index + 1;
    const quantityValue = Number(source.quantity ?? source['数量'] ?? 1);
    const quantity = Number.isFinite(quantityValue) && quantityValue > 0 ? Math.round(quantityValue) : 1;
    const rawPrice = source.unitPrice ?? source.price ?? source['注文時価格'] ?? source['価格'];
    const unitPrice = rawPrice !== null && rawPrice !== undefined && rawPrice !== '' && Number.isFinite(Number(rawPrice)) && Number(rawPrice) >= 0 ? Math.round(Number(rawPrice)) : null;
    const sourceValue = String(source.source ?? source['追加区分'] ?? (source.manuallyAdded ? 'manual' : 'legacy')).toLowerCase();
    const selectionSource = ['recommended', 'manual', 'changed', 'fixed', 'legacy'].includes(sourceValue) ? sourceValue : 'legacy';
    const recommendationReason = String(source.recommendationReason ?? source['選定理由'] ?? '').trim();
    const aiSuggestion = normalizeSuggestedItem(source.aiSuggestion ?? source['AI提案']);
    const changeReason = String(source.changeReason ?? source['変更理由'] ?? '').trim();
    return {
      lineId: String(source.lineId ?? source['注文明細ID'] ?? `${historyId}-line-${orderIndex}`),
      menuId,
      name,
      category: String(source.category || menuMatch?.category || 'unknown'),
      orderIndex,
      quantity,
      unitPrice,
      price: unitPrice,
      subtotal: unitPrice === null ? null : unitPrice * quantity,
      source: selectionSource,
      ...(recommendationReason ? { recommendationReason } : {}),
      ...(aiSuggestion ? { aiSuggestion } : {}),
      ...(changeReason ? { changeReason } : {})
    };
  }
  function normalizeBooleanOrNull(value) {
    if (value === true || value === false) return value;
    if (value === null || value === undefined || value === '') return null;
    const normalized = String(value).trim().toLowerCase();
    if (['true', '1', 'yes', 'on', 'はい', 'あり', '利用'].includes(normalized)) return true;
    if (['false', '0', 'no', 'off', 'いいえ', 'なし', '未利用'].includes(normalized)) return false;
    return null;
  }
  function normalizeFeedback(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const satisfactionValue = Number(source.satisfaction ?? source['満足度']);
    const satisfaction = Number.isInteger(satisfactionValue) && satisfactionValue >= 1 && satisfactionValue <= 5 ? satisfactionValue : null;
    const repeatValue = String(source.repeatPreference ?? source['次回意向'] ?? '').trim().toLowerCase();
    let repeatPreference = ['again', 'avoid', 'none'].includes(repeatValue) ? repeatValue : '';
    if (!repeatPreference) {
      const wouldOrderAgain = normalizeBooleanOrNull(source.wouldOrderAgain ?? source['また頼みたい']);
      const avoidNextTime = normalizeBooleanOrNull(source.avoidNextTime ?? source['次回は避けたい']);
      repeatPreference = wouldOrderAgain === true ? 'again' : (avoidNextTime === true ? 'avoid' : (wouldOrderAgain === false || avoidNextTime === false ? 'none' : ''));
    }
    const amountValue = String(source.amount ?? source['量'] ?? '').trim().toLowerCase();
    const amountMap = { '少ない': 'small', 'ちょうどよい': 'just', 'ちょうど良い': 'just', '多い': 'large' };
    const amount = ['small', 'just', 'large'].includes(amountValue) ? amountValue : (amountMap[amountValue] || '');
    const priceValue = String(source.priceFeeling ?? source['金額感'] ?? '').trim().toLowerCase();
    const priceMap = { '安い': 'cheap', '適切': 'fair', '高い': 'expensive' };
    const priceFeeling = ['cheap', 'fair', 'expensive'].includes(priceValue) ? priceValue : (priceMap[priceValue] || '');
    const updatedAtValue = String(source.updatedAt ?? source['更新日時'] ?? '').trim();
    return {
      satisfaction,
      repeatPreference,
      wouldOrderAgain: repeatPreference ? repeatPreference === 'again' : null,
      avoidNextTime: repeatPreference ? repeatPreference === 'avoid' : null,
      amount,
      priceFeeling,
      comment: String(source.comment ?? source['コメント'] ?? '').trim().slice(0, 300),
      updatedAt: Number.isFinite(new Date(updatedAtValue).getTime()) ? updatedAtValue : ''
    };
  }
  function hasFeedback(feedback) {
    return Boolean(feedback && (feedback.satisfaction !== null || (feedback.repeatPreference && feedback.repeatPreference !== 'none') || feedback.amount || feedback.priceFeeling || feedback.comment));
  }
  function normalizeVisitContext(raw, menu = state?.menu || defaultMenu) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const budgetValue = source.budget ?? source['予算'];
    const budgetNumber = budgetValue === null || budgetValue === undefined || budgetValue === '' ? NaN : Number(budgetValue);
    const hungerValue = String(source.hunger ?? source['空腹度'] ?? '').trim().toLowerCase();
    const hungerMap = { '軽め': 'light', '普通': 'normal', 'しっかり': 'hearty', 'がっつり': 'hearty' };
    const hunger = ['light', 'normal', 'hearty'].includes(hungerValue) ? hungerValue : (hungerMap[hungerValue] || '');
    const skewerValue = source.skewerCount ?? source['串本数'];
    const skewerNumber = skewerValue === null || skewerValue === undefined || skewerValue === '' ? NaN : Number(skewerValue);
    const moodValue = source.moods ?? source['今日の気分'] ?? source['食べたいジャンル'];
    const moods = (Array.isArray(moodValue) ? moodValue : String(moodValue || '').split(/[|,、]/)).map(String).map(value => value.trim()).filter(Boolean);
    const startingDrinkId = String(source.startingDrinkId ?? source['開始飲み物ID'] ?? '').trim();
    const drinkMatch = startingDrinkId ? menu.find(item => item.id === startingDrinkId) : null;
    const startingDrinkName = String(source.startingDrinkName ?? source['最初の飲み物'] ?? drinkMatch?.name ?? '').trim();
    const stayDurationValue = source.stayDurationMinutes ?? source['滞在時間（分）'];
    const stayDurationNumber = stayDurationValue === null || stayDurationValue === undefined || stayDurationValue === '' ? NaN : Number(stayDurationValue);
    return {
      budget: Number.isFinite(budgetNumber) && budgetNumber >= 0 ? Math.round(budgetNumber) : null,
      hunger,
      skewerCount: Number.isFinite(skewerNumber) && skewerNumber >= 0 ? Math.round(skewerNumber) : null,
      moods,
      startingDrinkId,
      startingDrinkName,
      mustShishito: normalizeBooleanOrNull(source.mustShishito ?? source['ししとう必須']),
      wantFinish: normalizeBooleanOrNull(source.wantFinish ?? source['締め希望']),
      avoidRecent: normalizeBooleanOrNull(source.avoidRecent ?? source['最近の重複回避']),
      shochuKeepUsed: normalizeBooleanOrNull(source.shochuKeepUsed ?? source['焼酎キープ利用']),
      visitStage: String(source.visitStage ?? source['来店段階'] ?? '').trim(),
      plansSecondVenue: normalizeBooleanOrNull(source.plansSecondVenue ?? source['2軒目予定']),
      seafoodRequested: normalizeBooleanOrNull(source.seafoodRequested ?? source['魚介希望']),
      meatRequested: normalizeBooleanOrNull(source.meatRequested ?? source['肉希望']),
      seasonalRequested: normalizeBooleanOrNull(source.seasonalRequested ?? source['旬のもの希望']),
      stayDurationMinutes: Number.isFinite(stayDurationNumber) && stayDurationNumber >= 0 ? Math.round(stayDurationNumber) : null,
      otherWishes: String(source.otherWishes ?? source['その他の希望'] ?? '').trim()
    };
  }
  function createVisitContext(order) {
    const preferences = order?.preferences && typeof order.preferences === 'object' ? order.preferences : {};
    const selectedDrink = preferences.drink && preferences.drink !== 'none'
      ? order.items?.find(item => item.category === 'drink' && (item.id === preferences.drink || matchesSelectedDrink(item, preferences.drink)))
      : null;
    return normalizeVisitContext({
      budget: preferences.budget,
      hunger: preferences.hunger,
      skewerCount: preferences.skewerCount,
      moods: preferences.moods,
      startingDrinkId: selectedDrink?.id || '',
      startingDrinkName: selectedDrink?.name || '',
      mustShishito: preferences.mustShishito,
      wantFinish: preferences.wantFinish,
      avoidRecent: preferences.avoidRecent,
      shochuKeepUsed: Boolean(order.items?.some(item => item.id === KEEP_SHOCHU_FEE.id || item.category === 'fee')),
      visitStage: '',
      plansSecondVenue: null,
      seafoodRequested: null,
      meatRequested: null,
      seasonalRequested: null,
      stayDurationMinutes: null,
      otherWishes: ''
    }, state.menu);
  }
  function normalizeHistoryItem(raw, menu = state?.menu || defaultMenu) {
    if (!raw || typeof raw !== 'object') return null;
    const visitedAtInput = String(raw.visitedAt ?? raw['来店日時'] ?? '').trim();
    const date = String(raw.date ?? raw['日付'] ?? visitedAtInput).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    const id = String(raw.id ?? raw.orderHistoryId ?? raw['注文履歴ID'] ?? uid('history'));
    const storeId = String(raw.storeId ?? raw['店舗ID'] ?? DEFAULT_STORE_ID).trim() || DEFAULT_STORE_ID;
    const visitId = String(raw.visitId ?? raw['来店ID'] ?? `visit-${id}`);
    const hasVisitTime = /^\d{4}-\d{2}-\d{2}T/.test(visitedAtInput) && Number.isFinite(new Date(visitedAtInput).getTime());
    const visitedAt = hasVisitTime ? visitedAtInput : `${date}T00:00:00+09:00`;
    const order = raw.items ?? raw.order ?? raw['注文'] ?? raw['注文内容'];
    const rawItems = Array.isArray(order) ? order : String(order || '').split(/[|｜]/).map(name => name.trim()).filter(Boolean);
    const items = rawItems.map((item, index) => normalizeHistoryLine(item, index, id, storeId, menu)).filter(Boolean).sort((a, b) => a.orderIndex - b.orderIndex);
    if (!items.length) return null;
    const calculatedTotal = items.every(item => historyUnitPrice(item) !== null) ? items.reduce((sum, item) => sum + historyUnitPrice(item) * item.quantity, 0) : null;
    const totalInput = raw.total ?? raw['会計金額'];
    const rawTotal = totalInput === null || totalInput === undefined || totalInput === '' ? NaN : Number(totalInput);
    const total = Number.isFinite(rawTotal) && rawTotal >= 0 ? Math.round(rawTotal) : calculatedTotal;
    const recordedAtInput = String(raw.recordedAt ?? raw['記録日時'] ?? '').trim();
    const recordedAt = Number.isFinite(new Date(recordedAtInput).getTime()) ? recordedAtInput : '';
    const context = normalizeVisitContext(raw.context ?? raw['状況'], menu);
    const feedback = normalizeFeedback(raw.feedback ?? raw['フィードバック']);
    const removedItems = Array.isArray(raw.removedItems) ? raw.removedItems.map(item => { const normalized = normalizeSuggestedItem(item); return normalized ? { ...normalized, quantity: item.quantity || 1 } : null; }).filter(Boolean) : [];
    const proposedItems = Array.isArray(raw.proposedItems) ? raw.proposedItems.map((item, index) => normalizeHistoryLine(item, index, id, storeId, menu)).filter(Boolean) : null;
    return { deletedAt: raw.deletedAt || null, id, visitId, storeId, date, visitedAt, visitTimeKnown: raw.visitTimeKnown === true || hasVisitTime, recordedAt, total, context, items, proposedItems, includeFeaturedDish: raw.includeFeaturedDish === true, cloudSave: raw.cloudSave && typeof raw.cloudSave === 'object' ? { ...raw.cloudSave } : null, ...(removedItems.length ? { removedItems } : {}), ...(hasFeedback(feedback) ? { feedback } : {}) };
  }
  function normalizePendingOrder(raw) {
    if (!raw || !raw.order || !Array.isArray(raw.order.items)) return null;
    const items = raw.order.items.map(item => {
      const normalized = normalizeMenuItem(item);
      if (!normalized) return null;
      return {
        ...normalized,
        ...(item.manuallyAdded ? { manuallyAdded: true } : {}),
        ...(item.manuallyChanged ? { manuallyChanged: true } : {}),
        ...(item.userSelectedCandidate ? { userSelectedCandidate: true } : {}),
        ...(item.featuredDishCandidate ? { featuredDishCandidate: true } : {}),
        ...(normalizeSuggestedItem(item.changedFrom) ? { changedFrom: normalizeSuggestedItem(item.changedFrom) } : {}),
        ...(item.changeReason ? { changeReason: String(item.changeReason) } : {}),
        ...(item.recommendationReason ? { recommendationReason: String(item.recommendationReason) } : {})
      };
    }).filter(Boolean);
    if (!items.length) return null;
    const basePreferences = defaultState().preferences;
    const preferences = { ...basePreferences, ...(raw.order.preferences || {}), budget: ORDER_BUDGET, avoidRecent: true };
    preferences.hunger = normalizeHungerPreference(preferences.hunger);
    preferences.selectedDishId = String(preferences.selectedDishId || '');
    preferences.featuredDishId = String(preferences.featuredDishId || '');
    preferences.featuredDishDate = String(preferences.featuredDishDate || '');
    preferences.includeFeaturedDish = preferences.includeFeaturedDish === true;
    preferences.moods = Array.isArray(preferences.moods) ? preferences.moods.map(String) : [];
    preferences.skewerCount = Math.max(0, Math.round(Number(preferences.skewerCount) || 0));
    const savedAtValue = String(raw.savedAt || '');
    const savedAt = Number.isFinite(new Date(savedAtValue).getTime()) ? savedAtValue : new Date().toISOString();
    const storeId = String(raw.order.storeId ?? raw.storeId ?? DEFAULT_STORE_ID).trim() || DEFAULT_STORE_ID;
    return {
      storeId,
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || '')) ? String(raw.date) : todayKey(),
      savedAt,
      order: {
        storeId,
        items,
        proposedItems: Array.isArray(raw.order.proposedItems) ? raw.order.proposedItems.map(normalizeMenuItem).filter(Boolean) : null,
        removedItems: Array.isArray(raw.order.removedItems) ? raw.order.removedItems.map(entry => {
          const restored = normalizePendingOrder({ order: { items: [entry.item] } });
          return restored ? { item: restored.order.items[0], index: Math.max(0, Math.round(Number(entry.index) || 0)) } : null;
        }).filter(Boolean) : [],
        total: items.reduce((sum, item) => sum + item.price, 0),
        budget: ORDER_BUDGET,
        unavailable: Array.isArray(raw.order.unavailable) ? raw.order.unavailable.map(String) : [],
        preferences,
        excludedIds: Array.isArray(raw.order.excludedIds) ? raw.order.excludedIds.map(String) : []
      }
    };
  }
  function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[character])); }

  function init() {
    $('#appVersion').textContent = `v${APP_VERSION}`;
    $('#menuDataVersion').textContent = MENU_DATA_UPDATED_AT;
    const activeStore = getActiveStore();
    $('#storeInfo').textContent = `${activeStore.name}（${activeStore.id}）`;
    $('#todayLabel').textContent = new Intl.DateTimeFormat('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date());
    getTodayOutOfStockIds();
    renderMoodChoices();
    applyPreferences();
    saveState();
    $('#preferenceForm').addEventListener('submit', event => {
      event.preventDefault();
      const preferences = readPreferences();
      currentOrder = createOrder(preferences);
      renderOrder(currentOrder, 'new');
    });
    $$('input[name="hunger"]').forEach(input => input.addEventListener('change', () => {
      if (!input.checked) return;
      state.preferences.hunger = normalizeHungerPreference(input.value);
      saveState();
    }));
    $('#includeFeaturedDish').addEventListener('change', event => {
      state.preferences.includeFeaturedDish = event.currentTarget.checked;
      saveState();
    });
    window.addEventListener('hidaka:supabase-status', event => {
      cloudHistoryView = { state: '未取得', storeId: '', records: [], request: cloudHistoryView.request + 1 };
      renderHistorySummary();
      if ($('#historyDialog').open) openHistoryDialog();
      renderSupabaseStatus(event.detail);
      void refreshShochuKeepStatus(event.detail);
    });
    $('#cloudLoginButton').addEventListener('click', openCloudLoginDialog);
    $('#cloudLoginForm').addEventListener('submit', submitCloudLogin);
    $('#verifyCloudMagicLink').addEventListener('click', verifyCloudMagicLink);
    $('#changeCloudEmail').addEventListener('click',()=>{if(emailOtpState.busy)return;emailOtpState.email='';$('#cloudMagicLink').value='';setCloudLoginBusy(false);$('#cloudEmail').focus();});
    $('#cancelCloudLogin').addEventListener('click', () => $('#cloudLoginDialog').close());
    $('#cloudVerifyButton').addEventListener('click', verifyCloudRead);
    $('#cloudLogoutButton').addEventListener('click', logoutCloud);
    $('#cloudBackupButton').addEventListener('click', backupToCloud);
    $('#cloudRestoreButton').addEventListener('click', previewCloudRestore);
    $('#confirmCloudRestore').addEventListener('click', confirmCloudRestore);
    $('#cancelCloudRestore').addEventListener('click', () => $('#cloudRestoreDialog').close());
    $('#cloudRestoreDialog').addEventListener('close', () => { preparedCloudRestore = null; });
    $('#cloudRestoreDialog').addEventListener('cancel', event => { if (cloudBusy) event.preventDefault(); });
    $('#downloadBeforeCloudRestore').addEventListener('click', downloadBeforeCloudRestore);
    $('#dataButton').addEventListener('click', openDataDialog);
    $$('[data-open-management]').forEach(button => button.addEventListener('click', () => showDataPage(button.dataset.openManagement)));
    $('#dataBackButton').addEventListener('click', () => showDataPage('home'));
    $$('input[name="menuSortMode"]').forEach(input => input.addEventListener('change', () => {
      if (!input.checked) return;
      state.menuSortMode = input.value;
      saveState();
      renderMenuEditor();
    }));
    $('#addMenuItem').addEventListener('click', () => openMenuForm());
    $('#menuItemForm').addEventListener('submit', saveMenuItem);
    $('#cancelMenuEdit').addEventListener('click', () => $('#menuItemDialog').close());
    $('#addToOrderForm').addEventListener('submit', addItemToCurrentOrder);
    $('#cancelOrderAddition').addEventListener('click', () => $('#addToOrderDialog').close());
    $('#changeOrderItemForm').addEventListener('submit', changeCurrentOrderItem);
    $('#cancelOrderChange').addEventListener('click', () => $('#changeOrderItemDialog').close());
    $('#feedbackForm').addEventListener('submit', saveFeedback);
    $('#feedbackLater').addEventListener('click', closeFeedbackDialog);
    $('#clearSatisfaction').addEventListener('click', () => $$('input[name="satisfaction"]').forEach(input => { input.checked = false; }));
    $('#downloadFullBackup').addEventListener('click', downloadFullBackup);
    $('#restoreFullBackupFile').addEventListener('change', restoreFullBackup);
    $('#importFile').addEventListener('change', importFile);
    $('#downloadCurrentMenu').addEventListener('click', downloadCurrentMenuBackup);
    $('#downloadMenuTemplate').addEventListener('click', downloadDefaultMenu);
    $('#downloadHistoryTemplate').addEventListener('click', () => {
      download('hidaka-history-sample.csv', `店舗ID,日付,注文\n${getActiveStoreId()},2026-08-01,ハイボール|酢モツ|ししとう串|手羽先\n`);
      $('#exportStatus').textContent = '履歴CSVの入力用見本を保存しました。';
    });
    $('#resetData').addEventListener('click', resetData);
    $('#registerInitialMenu').addEventListener('click', registerInitialMenu);
    $('#pendingOrderForm').addEventListener('submit', event => { event.preventDefault(); void recordCurrentOrder(); });
    $('#nextBottleDialog').addEventListener('cancel', event => {
      if (nextBottleBusy) { event.preventDefault(); return; }
      nextBottleHeldPresented = true;
      nextBottlePresenting = false;
    });
    $('#nextBottleDialog').addEventListener('close', () => { nextBottlePresenting = false; });
    $('#inspectPendingOrder').addEventListener('click', inspectPendingOrder);
    $('#discardPendingOrder').addEventListener('click', discardPendingOrder);
    renderHistorySummary();
    restorePendingOrder();
  }

  function applyPreferences() {
    const p = state.preferences;
    p.budget = ORDER_BUDGET;
    p.skewerCount = FIXED_SKEWER_COUNT;
    p.mustShishito = true;
    p.wantFinish = false;
    p.selectedDishId = '';
    p.hunger = normalizeHungerPreference(p.hunger);
    $(`input[name="hunger"][value="${p.hunger}"]`).checked = true;
    p.drink = renderDrinkOptions(p.drink);
    $$('input[name="mood"]').forEach(input => { input.checked = p.moods.includes(input.value); });
    p.avoidRecent = true;
    renderFeaturedDishCandidate();
  }

  function renderMoodChoices() {
    const container = $('#moodChoices');
    const selected = new Set(state.preferences?.moods || []);
    const tags = new Map();
    state.menu.filter(isMenuAvailable).forEach(item => item.tags.forEach(tag => {
      const canonical = canonicalTag(tag);
      if (!FOOD_MOOD_TAGS.has(canonical)) return;
      const current = tags.get(canonical) || { label: localizeTag(tag), count: 0 };
      current.count += 1;
      tags.set(canonical, current);
    }));
    const choices = [...tags.entries()].sort((a, b) => b[1].count - a[1].count || a[1].label.localeCompare(b[1].label, 'ja')).slice(0, 5);
    container.replaceChildren(...choices.map(([value, tagInfo]) => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.name = 'mood';
      input.value = value;
      input.checked = selected.has(value);
      label.append(input, ` ${tagInfo.label}`);
      return label;
    }));
  }

  function readPreferences() {
    const featuredToggle = $('#includeFeaturedDish');
    const preferences = {
      budget: ORDER_BUDGET, hunger: normalizeHungerPreference($('input[name="hunger"]:checked')?.value), selectedDishId: '',
      featuredDishId: String(featuredToggle.dataset.itemId || ''), featuredDishDate: todayKey(), includeFeaturedDish: featuredToggle.checked,
      skewerCount: FIXED_SKEWER_COUNT, drink: $('#drink').value, moods: $$('input[name="mood"]:checked').map(input => input.value),
      mustShishito: true, wantFinish: false, avoidRecent: true
    };
    state.preferences = preferences;
    saveState();
    return preferences;
  }

  function stableCandidateJitter(item, context = '') {
    const seed = `${todayKey()}|${context}|${item.id}|${item.name}`;
    let hash = 2166136261;
    for (let index = 0; index < seed.length; index += 1) {
      hash ^= seed.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0) / 4294967295;
  }

  function recentFeaturedDishNames(visitLimit = 3) {
    const mainById = new Map(state.menu.filter(item => item.category === 'main').map(item => [String(item.id), item]));
    const mainByName = new Map(state.menu.filter(item => item.category === 'main').map(item => [historyNameKey(item.name), item]));
    const names = new Set();
    sortedHistory().slice(0, visitLimit).forEach(entry => entry.items.forEach(line => {
      const matched = mainById.get(String(line.menuId || '')) || mainByName.get(historyNameKey(line.name));
      if (matched) names.add(historyNameKey(matched.name));
    }));
    return names;
  }

  function getFeaturedDishCandidate(preferredId = '', excludedIds = getTodayOutOfStockIds()) {
    const excluded = new Set(excludedIds.map(String));
    const recent = recentOrderStats();
    const options = state.menu.filter(item =>
      isMenuAvailable(item) &&
      item.category === 'main' &&
      !excluded.has(String(item.id))
    );
    const preferred = state.preferences.featuredDishDate === todayKey()
      ? options.find(item => String(item.id) === String(preferredId))
      : null;
    if (preferred) return preferred;
    const recentNames = recentFeaturedDishNames(3);
    const notRecentlyOrdered = options.filter(item => !recentNames.has(historyNameKey(item.name)));
    const pool = notRecentlyOrdered.length ? notRecentlyOrdered : options;
    return pool.sort((a, b) => {
      const penaltyDifference = recent.penalty(a) - recent.penalty(b);
      if (penaltyDifference) return penaltyDifference;
      return stableCandidateJitter(b, 'featured-main') - stableCandidateJitter(a, 'featured-main') || a.name.localeCompare(b.name, 'ja');
    })[0] || null;
  }

  function renderFeaturedDishCandidate() {
    const container = $('#featuredDishCandidate');
    const toggle = $('#includeFeaturedDish');
    const candidate = getFeaturedDishCandidate(state.preferences.featuredDishId);
    if (!candidate) {
      state.preferences.featuredDishId = '';
      state.preferences.featuredDishDate = '';
      state.preferences.includeFeaturedDish = false;
      toggle.dataset.itemId = '';
      toggle.checked = false;
      toggle.disabled = true;
      container.innerHTML = '<p>現在選べる一品料理がありません。</p>';
      saveState();
      return;
    }
    const sameCandidate = state.preferences.featuredDishDate === todayKey() && String(state.preferences.featuredDishId) === String(candidate.id);
    state.preferences.featuredDishId = String(candidate.id);
    state.preferences.featuredDishDate = todayKey();
    state.preferences.includeFeaturedDish = sameCandidate && state.preferences.includeFeaturedDish === true;
    toggle.dataset.itemId = String(candidate.id);
    toggle.checked = state.preferences.includeFeaturedDish;
    toggle.disabled = false;
    const offeringLabel = OFFERING_TYPE_LABEL[candidate.offeringType];
    const detail = offeringLabel && candidate.offeringType !== 'regular' ? `<small>${escapeHtml(offeringLabel)}</small>` : '';
    container.innerHTML = `<div><strong>${escapeHtml(candidate.name)}</strong>${detail}</div><b>${yen(candidate.price)}</b>`;
    saveState();
  }

  const MENU_CATEGORY_ORDER = ['skewer', 'small', 'main', 'finish', 'dessert', 'drink', 'fee'];

  function buildGroupedMenuOptions(items, labelForItem) {
    const unknown = items.find(item => !MENU_CATEGORY_ORDER.includes(item.category));
    if (unknown) throw new Error(`未知のカテゴリの商品があります: ${unknown.category}`);
    const nodes = [];
    for (const category of MENU_CATEGORY_ORDER) {
      const groupItems = items.filter(item => item.category === category);
      if (!groupItems.length) continue;
      const group = document.createElement('optgroup');
      group.label = CATEGORY_LABEL[category];
      group.replaceChildren(...groupItems.map(item => {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = labelForItem(item);
        return option;
      }));
      nodes.push(group);
    }
    return nodes;
  }

  function renderDrinkOptions(selectedValue) {
    const select = $('#drink');
    const drinks = state.menu.filter(item => isMenuAvailable(item) && item.category === 'drink');
    const currentValue = selectedValue ?? select.value ?? state.preferences.drink;
    const directMatch = drinks.find(item => item.id === currentValue);
    const legacyMatch = drinks.find(item => matchesSelectedDrink(item, currentValue));
    const value = directMatch?.id || legacyMatch?.id || 'none';
    const noneOption = document.createElement('option');
    noneOption.value = 'none';
    noneOption.textContent = 'なし';
    select.replaceChildren(noneOption, ...buildGroupedMenuOptions(drinks, item => `${item.name}（${yen(item.price)}）`));
    select.value = value;
    return value;
  }

  function historyNameKey(name) {
    const key = String(name || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
    // 保存済み履歴は書き換えず、訂正前の名前でも重複回避を継続する。
    return key === '春蘭の牛バラ巻' ? '春菊の牛バラ巻' : key;
  }

  function sortedHistory() {
    return state.history
      .filter(entry => !entry.deletedAt && (entry.storeId || DEFAULT_STORE_ID) === getActiveStoreId())
      .map((entry, index) => ({ entry, index }))
      .sort((a, b) => b.entry.date.localeCompare(a.entry.date) || b.index - a.index)
      .map(({ entry }) => entry);
  }

  function recentOrderStats() {
    const weights = [9, 5, 2];
    const penalties = new Map();
    const latest = new Set();
    const orders = sortedHistory().slice(0, weights.length);
    orders.forEach((entry, orderIndex) => {
      const names = new Set(entry.items.map(item => historyNameKey(item.name)).filter(Boolean));
      names.forEach(name => penalties.set(name, (penalties.get(name) || 0) + weights[orderIndex]));
      if (orderIndex === 0) names.forEach(name => latest.add(name));
    });
    return {
      penalty: item => penalties.get(historyNameKey(item.name)) || 0,
      preferNotLatest: options => {
        const alternatives = options.filter(item => !latest.has(historyNameKey(item.name)));
        return alternatives.length ? alternatives : options;
      }
    };
  }

  function matchesSelectedDrink(item, drink) {
    const text = `${item.name}|${item.tags.join('|')}`.toLowerCase();
    const patterns = {
      highball: /ハイボール|highball/,
      beer: /ビール|beer/,
      sour: /サワー|酎ハイ|sour|chu-?hai/
    };
    return Boolean(patterns[drink]?.test(text));
  }

  function budgetGuidance(items, budget) {
    const recommendedItems = items.filter(item => !item.manuallyAdded);
    const recommendedTotal = recommendedItems.reduce((sum, item) => sum + item.price, 0);
    if (recommendedTotal <= budget) return '';
    const highPriced = recommendedItems.filter(item => item.category !== 'fee' && item.price >= budget * 0.3);
    const details = highPriced.length
      ? ` 高額品: ${highPriced.map(item => `${item.name}（${item.recommendationReason || '指定条件を優先'}）`).join('・')}`
      : '';
    return `目安予算 ${yen(budget)} を ${yen(recommendedTotal - budget)} 超えています。指定した条件と各商品の選定理由を優先しました。${details}`;
  }

  function offeringReason(item) {
    if (item?.offeringType === 'seasonal') return '現在提供中の季節メニュー';
    if (item?.offeringType === 'limited') return '現在提供中の期間限定メニュー';
    return '';
  }
  function appendOfferingReason(reason, item) {
    const offering = offeringReason(item);
    return offering ? `${reason ? `${reason}／` : ''}${offering}` : reason;
  }

  function createOrder(p, excludedIds = getTodayOutOfStockIds()) {
    p = {
      ...p,
      hunger: normalizeHungerPreference(p.hunger),
      selectedDishId: '',
      featuredDishId: String(p.featuredDishId || ''),
      featuredDishDate: String(p.featuredDishDate || todayKey()),
      includeFeaturedDish: p.includeFeaturedDish === true,
      skewerCount: FIXED_SKEWER_COUNT,
      moods: Array.isArray(p.moods) ? p.moods : [],
      mustShishito: true,
      wantFinish: false
    };
    const excluded = new Set(excludedIds.map(String));
    const selected = [];
    const add = (item, recommendationReason = '') => {
      if (item && isMenuAvailable(item) && !excluded.has(String(item.id)) && !selected.some(choice => choice.name === item.name)) selected.push({ ...item, recommendationReason: appendOfferingReason(recommendationReason, item) });
      return item;
    };
    const recent = recentOrderStats();
    const candidates = (category) => state.menu.filter(item => isMenuAvailable(item) && (!category || item.category === category) && !excluded.has(String(item.id))).filter(item => !selected.some(choice => choice.name === item.name));
    const score = (item, kind) => {
      let value = 0;
      if (p.moods.some(tag => hasTag(item, tag))) value += 5;
      value -= recent.penalty(item);
      if (kind === 'skewer') value -= skewerBalancePenalty(item, selected);
      value -= item.price / 12000;
      return value;
    };
    const reasonFor = (item, kind) => {
      if (!item) return '';
      const moodMatches = p.moods.filter(tag => hasTag(item, tag)).map(tag => MOOD_LABEL[tag] || TAG_LABEL[tag] || tag);
      if (moodMatches.length) return `食べたいもの「${moodMatches.join('・')}」に合うため`;
      if (item.price >= p.budget * 0.3) return '高額品ですが、普段と違う一品を楽しむ変化枠として';
      if (recent.penalty(item) === 0 && state.history.length) return '最近の注文と重ならないため';
      if (kind === 'main') return '食事全体にボリュームを加えるため';
      if (kind === 'finish') return '指定された締めとして';
      if (kind === 'fallback') return '料理全体のバランスを補うため';
      return '料理全体のバランスを整えるため';
    };
    const choose = (category, kind, allowRecent = false) => {
      let options = candidates(category);
      if (!allowRecent) options = recent.preferNotLatest(options);
      return rankOrderCandidates(options, item => score(item, kind))[0];
    };

    const unavailable = [];
    const dishTarget = HUNGER_DISH_COUNT[p.hunger] || HUNGER_DISH_COUNT.normal;
    add(KEEP_SHOCHU_FEE, '焼酎キープの固定割代');
    if (p.drink !== 'none') {
      const selectedDrink = state.menu.find(item => item.id === p.drink && item.category === 'drink');
      if (!selectedDrink) unavailable.push('選択した飲み物がメニューに登録されていないため、入れられませんでした。');
      else if (!isMenuAvailable(selectedDrink)) unavailable.push(`選択した飲み物「${selectedDrink.name}」は休止中または提供期間外のため、入れられませんでした。`);
      else if (excluded.has(selectedDrink.id)) unavailable.push(`選択した飲み物「${selectedDrink.name}」は品切れとして除外しました。`);
      else add(selectedDrink, '最初の飲み物として指定');
    }
    const registeredShishito = state.menu.find(item => item.name === 'ししとう串') || state.menu.find(item => item.category === 'skewer' && (/ししとう/.test(item.name) || hasTag(item, 'shishito')));
    if (!registeredShishito) unavailable.push('固定ルールのししとうがメニューに登録されていないため、入れられませんでした。');
    else if (!isMenuAvailable(registeredShishito)) unavailable.push('固定ルールのししとうは休止中または提供期間外のため、入れられませんでした。');
    else if (excluded.has(String(registeredShishito.id))) unavailable.push('固定ルールのししとうは品切れとして除外しました。');
    else add(registeredShishito, '串5本の固定ルールで必ず入れる1本');

    while (selected.filter(item => item.category === 'skewer').length < p.skewerCount) {
      const skewer = choose('skewer', 'skewer');
      if (!skewer) break;
      add(skewer, `固定ルールの串 ${p.skewerCount}本を構成するため`);
    }

    const selectedDishCount = () => selected.filter(item => item.category === 'small').length;
    while (selectedDishCount() < dishTarget) {
      let dishOptions = candidates('small');
      dishOptions = recent.preferNotLatest(dishOptions);
      const dish = rankOrderCandidates(dishOptions, item => score(item, 'dish'))[0];
      if (!dish) break;
      const baseReason = reasonFor(dish, 'dish');
      add(dish, `${baseReason}／つまみの量「${HUNGER_LABEL[p.hunger] || HUNGER_LABEL.normal}」に合わせたつまみ・小鉢 ${dishTarget}品のうちの1品`);
    }
    if (p.includeFeaturedDish) {
      const featuredDish = state.menu.find(item => String(item.id) === p.featuredDishId && item.category === 'main');
      if (!featuredDish) unavailable.push('今日の一品候補がメニューに見つからないため、入れられませんでした。');
      else if (!isMenuAvailable(featuredDish)) unavailable.push(`今日の一品候補「${featuredDish.name}」は休止中または提供期間外のため、入れられませんでした。`);
      else if (excluded.has(String(featuredDish.id))) unavailable.push(`今日の一品候補「${featuredDish.name}」は品切れのため、入れられませんでした。`);
      else add({ ...featuredDish, featuredDishCandidate: true }, '今日の一品候補で「注文に入れる」を選択');
    }
    selected.sort((a, b) => ({ drink: 1, small: 2, skewer: 3, main: 4, finish: 5, dessert: 6, fee: 7 }[a.category] - { drink: 1, small: 2, skewer: 3, main: 4, finish: 5, dessert: 6, fee: 7 }[b.category]));
    const total = selected.reduce((sum, item) => sum + item.price, 0);
    const actualSkewerCount = selected.filter(item => item.category === 'skewer').length;
    const actualDishCount = selectedDishCount();
    if (actualSkewerCount < p.skewerCount) unavailable.push(`利用可能な串が不足しているため、希望の ${p.skewerCount}本に届かず ${actualSkewerCount}本までとなりました。`);
    if (actualDishCount < dishTarget) unavailable.push(`利用可能なつまみ・小鉢が不足しているため、希望の ${dishTarget}品に届かず ${actualDishCount}品までとなりました。`);
    const budgetMessage = budgetGuidance(selected, p.budget);
    if (budgetMessage) unavailable.unshift(budgetMessage);
    const excludedNames = state.menu.filter(item => excluded.has(item.id)).map(item => item.name);
    if (excludedNames.length) unavailable.unshift(`品切れとして除外中: ${excludedNames.join('・')}`);
    return { storeId: getActiveStoreId(), items: selected, proposedItems: selected.map(item => ({ ...item })), total, budget: p.budget, unavailable, preferences: p, excludedIds: [...excluded] };
  }

  function replaceOutOfStockItems(order, checkedIds, excludedIds = getTodayOutOfStockIds()) {
    const targets = new Set(checkedIds.map(String));
    const excluded = new Set(excludedIds.map(String));
    const recent = recentOrderStats();
    const preferences = order.preferences;
    const usedIds = new Set(order.items.filter(item => !targets.has(String(item.id))).map(item => String(item.id)));
    const usedNames = new Set(order.items.filter(item => !targets.has(String(item.id))).map(item => item.name));
    const notices = order.unavailable.filter(message => !message.startsWith('品切れとして除外中:') && !message.startsWith('目安予算 '));
    let runningTotal = order.total;

    const retainedItems = order.items.filter(item => !targets.has(String(item.id)));
    const replacementBalanceItems = [...retainedItems];

    const replacementScore = (item, original) => {
      let value = item.category === original.category ? 8 : 0;
      if (preferences.moods.some(tag => hasTag(item, tag))) value += 5;
      value -= recent.penalty(item);
      if (item.category === 'skewer') value -= skewerBalancePenalty(item, replacementBalanceItems);
      value -= Math.abs(item.price - original.price) / 1000;
      return value;
    };

    const findReplacement = (original) => {
      const available = state.menu.filter(item =>
        isMenuAvailable(item) &&
        !excluded.has(String(item.id)) &&
        !usedIds.has(String(item.id)) &&
        !usedNames.has(item.name) &&
        item.category !== 'fee' &&
        (preferences.wantFinish || item.category !== 'finish')
      );
      const sameCategory = available.filter(item => item.category === original.category);
      let candidates = sameCategory;
      if (!candidates.length && !['drink', 'skewer', 'fee'].includes(original.category)) {
        candidates = available.filter(item => !['drink', 'skewer', 'fee'].includes(item.category));
      }
      candidates = recent.preferNotLatest(candidates);
      return rankOrderCandidates(candidates, item => replacementScore(item, original))[0];
    };

    const items = [];
    order.items.forEach(item => {
      if (!targets.has(String(item.id))) {
        items.push(item);
        return;
      }

      const replacement = findReplacement(item);
      runningTotal -= item.price;
      if (!replacement) {
        notices.push(`品切れの「${item.name}」は代わりが見つからなかったため、この品だけ外しました。`);
        return;
      }

      const retainedManualState = item.manuallyAdded
        ? { manuallyAdded: true }
        : (item.manuallyChanged ? { manuallyChanged: true, changedFrom: item.changedFrom, changeReason: item.changeReason || '' } : {});
      const retainedCandidateState = item.featuredDishCandidate ? { featuredDishCandidate: true } : {};
      items.push({ ...replacement, ...retainedManualState, ...retainedCandidateState, recommendationReason: appendOfferingReason(`品切れの「${item.name}」と同じ分類から代替`, replacement) });
      usedIds.add(String(replacement.id));
      usedNames.add(replacement.name);
      replacementBalanceItems.push(replacement);
      runningTotal += replacement.price;
      notices.push(`品切れの「${item.name}」を「${replacement.name}」に変更しました。`);
    });

    const excludedNames = state.menu.filter(item => excluded.has(String(item.id))).map(item => item.name);
    if (excludedNames.length) notices.unshift(`品切れとして除外中: ${excludedNames.join('・')}`);
    const budgetMessage = budgetGuidance(items, order.budget);
    if (budgetMessage) notices.unshift(budgetMessage);
    return { ...order, items, total: runningTotal, unavailable: notices, excludedIds: [...excluded] };
  }

  function regenerateOrderKeepingManualItems(order, preferences) {
    const manualItems = order?.items.filter(item => item.manuallyAdded) || [];
    const changedItems = order?.items.filter(item => item.manuallyChanged) || [];
    const regenerated = createOrder(preferences);
    if (!manualItems.length && !changedItems.length) return regenerated;
    changedItems.forEach(changedItem => {
      const changedFrom = changedItem.changedFrom || {};
      let replaceIndex = regenerated.items.findIndex(item => String(item.id) === String(changedFrom.menuId || changedFrom.id));
      if (replaceIndex < 0 && changedFrom.category) replaceIndex = regenerated.items.findIndex(item => item.category === changedFrom.category && item.category !== 'fee');
      if (replaceIndex >= 0) regenerated.items.splice(replaceIndex, 1);
    });
    const priority = { drink: 1, small: 2, skewer: 3, main: 4, finish: 5, dessert: 6, fee: 7 };
    const items = [...regenerated.items, ...changedItems, ...manualItems].sort((a, b) => priority[a.category] - priority[b.category]);
    const total = items.reduce((sum, item) => sum + item.price, 0);
    return { ...regenerated, items, total };
  }

  function replaceOrderItemManually(order, itemIndex, replacement, changeReason = '') {
    if (!order?.items?.[itemIndex] || !replacement) return order;
    const original = order.items[itemIndex];
    const changedFrom = normalizeSuggestedItem(original.changedFrom) || normalizeSuggestedItem({
      id: original.id,
      name: original.name,
      price: original.price,
      category: original.category,
      recommendationReason: original.recommendationReason || ''
    });
    const reason = String(changeReason || '').trim();
    const changedItem = {
      ...replacement,
      manuallyChanged: true,
      changedFrom,
      changeReason: reason,
      recommendationReason: `「${changedFrom.name}」から手動で変更${reason ? `（${reason}）` : ''}`
    };
    const items = [...order.items];
    items[itemIndex] = changedItem;
    const notices = order.unavailable.filter(message => !message.startsWith('目安予算 '));
    const budgetMessage = budgetGuidance(items, order.budget);
    if (budgetMessage) notices.unshift(budgetMessage);
    return { ...order, items, total: items.reduce((sum, item) => sum + item.price, 0), unavailable: notices };
  }

  function orderHeading(order) {
    const mood = order.preferences.moods.map(value => MOOD_LABEL[value] || TAG_LABEL[value] || value).join('・');
    const base = mood ? `${mood}を優先したおすすめ` : order.preferences.hunger === 'light' ? 'つまみ軽めのおすすめ' : order.preferences.hunger === 'hearty' ? 'つまみ多めのおすすめ' : 'バランスのよいおすすめ';
    return `${base}（串 ${order.items.filter(item => item.category === 'skewer').length}本・${order.items.filter(item => item.category !== 'fee').length}品）`;
  }

  function adjustOrderItem(order, index, restore = false) {
    const items = [...order.items];
    const removedItems = [...(order.removedItems || [])];
    if (restore) {
      const entry = removedItems[index];
      if (!entry) return order;
      items.splice(Math.min(entry.index, items.length), 0, entry.item);
      removedItems.splice(index, 1);
    } else {
      if (!items[index] || items[index].category === 'fee') return order;
      removedItems.push({ item: items[index], index });
      items.splice(index, 1);
    }
    const unavailable = order.unavailable.filter(message => !message.startsWith('目安予算 '));
    const guidance = budgetGuidance(items, order.budget);
    if (guidance) unavailable.unshift(guidance);
    return { ...order, items, removedItems, total: items.reduce((sum, item) => sum + item.price, 0), unavailable };
  }

  function clearPendingReminderTimer() {
    if (pendingReminderTimer !== null) clearTimeout(pendingReminderTimer);
    pendingReminderTimer = null;
  }

  function schedulePendingReminder(savedAt = new Date().toISOString()) {
    clearPendingReminderTimer();
    if (!state.pendingOrder) return;
    const savedTime = new Date(savedAt).getTime();
    const elapsed = Number.isFinite(savedTime) ? Math.max(0, Date.now() - savedTime) : 0;
    const delay = Math.max(250, PENDING_REMINDER_MS - elapsed);
    pendingReminderTimer = setTimeout(() => {
      pendingReminderTimer = null;
      openPendingOrderDialog();
    }, delay);
  }

  function savePendingOrder(order, date = state.pendingOrder?.date || todayKey()) {
    if (!order?.items.length) return;
    const savedAt = new Date().toISOString();
    state.pendingOrder = normalizePendingOrder({ date, savedAt, order });
    saveState();
    schedulePendingReminder(savedAt);
  }

  function openPendingOrderDialog() {
    if (!state.pendingOrder) return;
    const { date, order } = state.pendingOrder;
    $('#pendingOrderDate').textContent = `${date}に作った注文案が、まだ注文履歴に記録されていません。`;
    $('#pendingOrderSummary').innerHTML = `<strong>${order.items.length}品・合計 ${yen(order.total)}</strong><span>${order.items.map(item => escapeHtml(item.name)).join('・')}</span>`;
    $('#recordOrderStatus').textContent = '';
    $('#recordOrderStatus').className = 'dialog-note';
    renderPendingShochuRemainingFields();
    setRecordOrderBusy(false);
    const dialog = $('#pendingOrderDialog');
    if (!dialog.open) dialog.showModal();
  }

  function restorePendingOrder() {
    if (!state.pendingOrder) return;
    currentOrder = state.pendingOrder.order;
    renderOrder(currentOrder, false);
    openPendingOrderDialog();
    schedulePendingReminder(state.pendingOrder.savedAt);
  }

  function inspectPendingOrder() {
    const dialog = $('#pendingOrderDialog');
    if (dialog.open) dialog.close();
    $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
    schedulePendingReminder();
  }

  function discardPendingOrder() {
    state.pendingOrder = null;
    saveState();
    clearPendingReminderTimer();
    const dialog = $('#pendingOrderDialog');
    if (dialog.open) dialog.close();
    const button = $('#recordOrder');
    if (button) {
      button.textContent = '今回は記録しません';
      button.disabled = true;
      button.classList.remove('pending-record-button');
    }
  }

  function renderOrder(order, pendingMode = 'update') {
    if (pendingMode) savePendingOrder(order, pendingMode === 'new' ? todayKey() : undefined);
    const isEstimate = order.items.some(item => !item.actual);
    const recommendedTotal = order.items.filter(item => !item.manuallyAdded).reduce((sum, item) => sum + item.price, 0);
    const budgetDifference = recommendedTotal - order.budget;
    const budgetStatus = budgetDifference > 0 ? `目安超過 ${yen(budgetDifference)}` : `目安まで ${yen(-budgetDifference)}`;
    const list = order.items.length ? order.items.map((item, index) => {
      const moodMatches = order.preferences.moods.filter(tag => hasTag(item, tag));
      const moodMark = moodMatches.length ? '<span class="mood-match">★ 希望に合う</span>' : '';
      const selectedMark = item.featuredDishCandidate ? '<span class="candidate-selected-mark">今日の一品</span>' : (item.userSelectedCandidate ? '<span class="candidate-selected-mark">選んだ1品</span>' : '');
      const reason = item.recommendationReason ? `<small class="recommendation-reason">理由: ${escapeHtml(item.recommendationReason)}</small>` : '';
      const stockControl = item.category === 'fee' ? '' : `<label class="out-of-stock"><input class="out-of-stock-check" type="checkbox" data-item-id="${escapeHtml(item.id)}" /> 品切れ</label>`;
      const changedMark = item.manuallyChanged ? '<span class="manual-change-mark">変更済み</span>' : '';
      const changeControl = (item.category === 'fee' || item.manuallyAdded ? '' : `<button class="change-order-item" type="button" data-item-index="${index}">変更</button>`) + (item.category === 'fee' ? '' : `<button class="adjust-order-item" type="button" data-item-index="${index}" aria-label="${escapeHtml(item.name)}を外す">外す</button>`);
      return `<li class="order-item"><span class="order-number">${index + 1}</span><div class="order-details"><strong>${escapeHtml(item.name)}${moodMark}${selectedMark}${changedMark}</strong><small>${CATEGORY_LABEL[item.category]}</small>${reason}</div><div class="order-item-controls"><span class="order-price">${yen(item.price)}</span><div>${changeControl}${stockControl}</div></div></li>`;
    }).join('') : '<li class="order-item"><div class="order-details"><strong>この条件ではメニューを組めませんでした</strong><small>メニュー登録や品切れ状況を確認してください。</small></div></li>';
    const unavailable = order.unavailable.length ? `<p class="notice">${order.unavailable.map(escapeHtml).join('<br>')}</p>` : '';
    $('#result').innerHTML = `<article class="result-card"><div class="result-top"><p>頼む順番まで、このままどうぞ</p><h2>${orderHeading(order)}</h2><div class="price-summary"><strong>${yen(order.total)}</strong><small>目安 ${yen(order.budget)}<br>${budgetStatus}${isEstimate ? '（価格は目安）' : ''}</small></div></div><ol class="order-list">${list}</ol>${unavailable}<div class="result-actions"><button class="secondary-button" type="button" id="regenerate">組み直す</button><button class="secondary-button" type="button" id="reconsiderOutOfStock" disabled>品切れを除いて組み直す</button><button class="secondary-button" type="button" id="addFromMenu">メニューから追加</button><button class="secondary-button start-over-button" type="button" id="startOver">条件をリセットして最初から</button><button class="primary-button pending-record-button" type="button" id="recordOrder">この注文を記録</button></div></article>`;
    const reconsiderButton = $('#reconsiderOutOfStock');
    const removedList = (order.removedItems || []).map((entry, index) => `<div class="removed-order-item"><span>${escapeHtml(entry.item.name)}（外した商品）</span><button class="restore-order-item" type="button" data-item-index="${index}" aria-label="${escapeHtml(entry.item.name)}を戻す">戻す</button></div>`).join('');
    $('.order-list').insertAdjacentHTML('afterend', `<div class="removed-order-list">${removedList}</div>`);
    for (const [selector, restore] of [['.adjust-order-item', false], ['.restore-order-item', true]]) {
      $$(selector).forEach(button => button.addEventListener('click', () => {
        currentOrder = adjustOrderItem(currentOrder, Number(button.dataset.itemIndex), restore);
        renderOrder(currentOrder);
      }));
    }
    const stockChecks = $$('.out-of-stock-check');
    stockChecks.forEach(check => check.addEventListener('change', () => { reconsiderButton.disabled = !stockChecks.some(input => input.checked); }));
    $$('.change-order-item').forEach(button => button.addEventListener('click', () => openChangeOrderItemDialog(Number(button.dataset.itemIndex))));
    reconsiderButton.addEventListener('click', () => {
      const checkedIds = stockChecks.filter(input => input.checked).map(input => input.dataset.itemId);
      const excludedIds = markOutOfStock(checkedIds);
      currentOrder = replaceOutOfStockItems(currentOrder, checkedIds, excludedIds);
      renderOrder(currentOrder);
    });
    $('#regenerate').addEventListener('click', () => { currentOrder = regenerateOrderKeepingManualItems(currentOrder, readPreferences()); renderOrder(currentOrder); });
    $('#addFromMenu').addEventListener('click', openAddToOrderDialog);
    $('#startOver').addEventListener('click', resetOrderPlanning);
    $('#recordOrder').addEventListener('click', openPendingOrderDialog);
  }

  function resetOrderPlanning() {
    clearPendingReminderTimer();
    state.pendingOrder = null;
    state.preferences = { ...defaultState().preferences, moods: [] };
    currentOrder = null;
    const pendingDialog = $('#pendingOrderDialog');
    if (pendingDialog.open) pendingDialog.close();
    saveState();
    applyPreferences();
    $('#result').innerHTML = '<div class="empty-state"><span class="empty-illustration"><img src="icons/yakitori.svg" width="84" height="56" alt="焼き鳥とねぎまの串" /></span><h2>条件を選んで注文案を作ろう</h2><p>つまみの量と食べたいものから、バランスよく選びます。</p></div>';
    $('#preferenceForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function createHistoryRecord(order, date = todayKey(), pendingSavedAt = '') {
    const id = uid('history');
    const visitId = uid('visit');
    const recordedAt = new Date().toISOString();
    const savedAtDate = String(pendingSavedAt || '').slice(0, 10);
    const hasVisitTime = savedAtDate === date && Number.isFinite(new Date(pendingSavedAt).getTime());
    const visitedAt = hasVisitTime ? pendingSavedAt : `${date}T00:00:00+09:00`;
    const items = order.items.map((item, index) => ({
      lineId: `${id}-line-${index + 1}`,
      menuId: item.id || '',
      name: item.name,
      category: item.category,
      orderIndex: index + 1,
      quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
      unitPrice: item.price,
      source: item.manuallyAdded ? 'manual' : (item.manuallyChanged ? 'changed' : (item.category === 'fee' ? 'fixed' : 'recommended')),
      recommendationReason: item.recommendationReason || '',
      ...(item.manuallyChanged && item.changedFrom ? { aiSuggestion: item.changedFrom, changeReason: item.changeReason || '' } : {})
    }));
    return normalizeHistoryItem({ id, visitId, storeId: order.storeId || getActiveStoreId(), date, visitedAt, visitTimeKnown: hasVisitTime, recordedAt, total: order.total, context: createVisitContext(order), items, proposedItems: order.proposedItems?.map(item => ({ ...item, menuId: item.id, unitPrice: item.price, source: item.category === 'fee' ? 'fixed' : 'recommended' })) ?? null, includeFeaturedDish: order.preferences.includeFeaturedDish, removedItems: (order.removedItems || []).map(entry => entry.item) }, state.menu);
  }

  function buildCloudOrderRecord(entry) {
    const lines = items => items.map((item, index) => ({ menu_id: item.menuId || item.id || '', name: item.name, category: item.category || 'unknown', order_index: index + 1, quantity: item.quantity || 1, unit_price: item.unitPrice ?? item.price, source: item.source || 'recommended', change_reason: item.changeReason || null, ai_suggestion: item.aiSuggestion || null }));
    const items = lines(entry.items);
    return {
      schema_version: 1, id: entry.id, visit_id: entry.visitId, local_store_id: entry.storeId,
      visited_at: entry.visitedAt, recorded_at: entry.recordedAt || entry.visitedAt,
      context: entry.context, starting_drink: entry.context.startingDrinkName || null,
      proposed_items: entry.proposedItems === null ? null : lines(entry.proposedItems || []),
      included_featured_dish: entry.includeFeaturedDish, items,
      removed_items: lines(entry.removedItems || []),
      feedback: entry.feedback || null,
      known_total: entry.total ?? null,
      operation: entry.deletedAt ? 'delete' : (entry.cloudSave?.pendingAction || 'save')
    };
  }

  async function saveHistoryToCloud(entry) {
    const pendingCloudSave = { ...entry.cloudSave };
    try {
      if (!window.HidakaSupabase?.saveOrderHistory) throw new Error('クラウド接続を利用できません。');
      const result = await window.HidakaSupabase.saveOrderHistory(buildCloudOrderRecord(entry), entry.cloudSave?.ownerId || '');
      entry.cloudSave = { state: 'saved', ownerId: result.user_id, savedAt: result.saved_at };
      saveState();
      return { state: 'success', alreadyExists: result.already_exists === true, message: '注文履歴を端末とクラウドに保存しました。' };
    } catch (error) {
      entry.cloudSave = { ...pendingCloudSave, state: 'failed' };
      try { saveState(); } catch { /* Keep the pending operation in memory; never discard the local history. */ }
      return { state: 'error', message: `注文履歴は端末に保存しましたが、クラウド保存に失敗しました。${friendlyCloudError(error)}` };
    }
  }

  function cloudHistoryStatus(entry) {
    if (entry.cloudSave?.state === 'saved') return 'クラウド保存済み';
    if (entry.cloudSave?.state === 'failed') return '端末保存済み・クラウド保存失敗';
    return 'クラウド保存状況は未確認';
  }

  function showPersistentRecordOutcome(outcome) {
    const result = $('#result .result-card');
    if (!result) return;
    let status = $('#persistentRecordStatus');
    if (!status) {
      status = document.createElement('p');
      status.id = 'persistentRecordStatus';
      status.setAttribute('role', 'status');
      result.prepend(status);
    }
    status.className = `notice is-${outcome.state}`;
    status.textContent = outcome.message;
  }

  async function recordCurrentOrder() {
    if (recordOrderBusy || !currentOrder?.items.length) return;
    let remainingUpdates;
    try {
      remainingUpdates = collectPendingShochuRemainingUpdates();
    } catch (error) {
      const status = $('#recordOrderStatus');
      status.textContent = error instanceof Error ? error.message : String(error);
      status.className = 'dialog-note is-error';
      return;
    }
    recordOrderBusy = true;
    setRecordOrderBusy(true);
    const orderDate = state.pendingOrder?.date || todayKey();
    const historyRecord = createHistoryRecord(currentOrder, orderDate, state.pendingOrder?.savedAt || '');
    if (!historyRecord) {
      recordOrderBusy = false;
      setRecordOrderBusy(false);
      return;
    }
    state.history.push(historyRecord);
    // Retain history and pending deletion markers for explicit cloud retries.
    state.pendingOrder = null;
    state.preferences.selectedDishId = '';
    state.preferences.includeFeaturedDish = false;
    saveState();
    clearPendingReminderTimer();
    const recordStatus = $('#recordOrderStatus');
    recordStatus.textContent = remainingUpdates.length ? '注文履歴を保存しました。焼酎残量を更新しています…' : '注文履歴を保存しました。';
    recordStatus.className = 'dialog-note is-success';
    let recordOutcome = { state: 'success', message: remainingUpdates.length ? '注文履歴と焼酎残量を保存しました。' : '注文履歴を保存しました。焼酎残量は変更していません。' };
    if (remainingUpdates.length) {
      const remainingResult = await saveRecordedOrderShochuRemaining(remainingUpdates);
      if (remainingResult.refreshed) renderShochuKeepStatus(remainingResult.refreshed);
      if (remainingResult.finishedZero?.length) {
        const queueSaved = enqueueNextBottles(remainingResult.finishedZero, remainingResult.refreshed);
        nextBottleDeferred = queueSaved;
        nextBottleLastStatus = remainingResult.refreshed;
        if (!queueSaved) {
          recordOutcome = {
            state: 'error',
            message: `${recordOutcome.message} 次ボトル案内を端末に保存できませんでした。次ボトルの登録は行っていません。保存済みの注文・旧ボトル・履歴は変更していません。`
          };
        }
      }
      if (remainingResult.failures.length) {
        recordOutcome = {
          state: 'error',
          message: `注文履歴は保存しましたが、焼酎残量の一部または全部を更新できませんでした。失敗した残量の表示は変更していません。${remainingResult.failures.map(failure => `${failure.brand}: ${friendlyCloudError(failure.error)}`).join('／')}`
        };
      }
    }
    const cloudOutcome = await saveHistoryToCloud(historyRecord);
    recordOutcome = { state: recordOutcome.state === 'error' || cloudOutcome.state === 'error' ? 'error' : 'success', message: `${recordOutcome.message} ${cloudOutcome.message}` };
    recordOrderBusy = false;
    const dialog = $('#pendingOrderDialog');
    if (dialog.open) dialog.close();
    renderHistorySummary();
    renderFeaturedDishCandidate();
    const button = $('#recordOrder');
    if (button) {
      button.textContent = '記録しました ✓';
      button.disabled = true;
      button.classList.remove('pending-record-button');
    }
    showPersistentRecordOutcome(recordOutcome);
    openFeedbackDialog(historyRecord.id, false, recordOutcome);
  }

  function openAddToOrderDialog() {
    if (!currentOrder) return;
    const excludedIds = new Set(getTodayOutOfStockIds());
    const choices = state.menu.filter(item => isMenuAvailable(item) && !excludedIds.has(item.id));
    const select = $('#additionalItem');
    select.replaceChildren(...buildGroupedMenuOptions(choices, item => `${item.name}（${yen(item.price)}）`));
    $('#addOrderStatus').textContent = choices.length ? '追加額は注文合計にのみ反映されます。' : '追加できる商品がありません。';
    $('#confirmOrderAddition').disabled = choices.length === 0;
    $('#addToOrderDialog').showModal();
  }

  function addItemToCurrentOrder(event) {
    event.preventDefault();
    if (!currentOrder) return;
    const item = state.menu.find(menuItem => menuItem.id === $('#additionalItem').value);
    if (!item || !isMenuAvailable(item) || getTodayOutOfStockIds().includes(item.id)) { $('#addOrderStatus').textContent = 'この商品は休止中・提供期間外または品切れのため追加できません。'; return; }
    const priority = { drink: 1, small: 2, skewer: 3, main: 4, finish: 5, dessert: 6, fee: 7 };
    const manuallyAddedItem = { ...item, manuallyAdded: true, recommendationReason: 'メニューから手動で追加' };
    const items = [...currentOrder.items, manuallyAddedItem].sort((a, b) => priority[a.category] - priority[b.category]);
    currentOrder = { ...currentOrder, items, total: currentOrder.total + manuallyAddedItem.price };
    $('#addToOrderDialog').close();
    renderOrder(currentOrder);
  }

  function openChangeOrderItemDialog(itemIndex) {
    const original = currentOrder?.items?.[itemIndex];
    if (!original || original.category === 'fee' || original.manuallyAdded) return;
    const excludedIds = new Set(getTodayOutOfStockIds());
    const choices = state.menu.filter(item => isMenuAvailable(item) && !excludedIds.has(item.id) && item.id !== original.id);
    const select = $('#replacementItem');
    select.replaceChildren(...buildGroupedMenuOptions(choices, item => `${item.name}（${CATEGORY_LABEL[item.category]}・${yen(item.price)}）`));
    $('#changeSourceItem').textContent = `${original.name}（${yen(original.price)}）`;
    $('#orderChangeReason').value = '';
    $('#changeOrderStatus').textContent = choices.length ? '品切れには登録されず、今回の注文だけを変更します。' : '変更先に選べる商品がありません。';
    $('#confirmOrderChange').disabled = choices.length === 0;
    const dialog = $('#changeOrderItemDialog');
    dialog.dataset.itemIndex = String(itemIndex);
    dialog.showModal();
  }

  function changeCurrentOrderItem(event) {
    event.preventDefault();
    if (!currentOrder) return;
    const dialog = $('#changeOrderItemDialog');
    const itemIndex = Number(dialog.dataset.itemIndex);
    const replacement = state.menu.find(item => item.id === $('#replacementItem').value);
    if (!Number.isInteger(itemIndex) || !replacement || !isMenuAvailable(replacement) || getTodayOutOfStockIds().includes(replacement.id)) {
      $('#changeOrderStatus').textContent = 'この商品には変更できません。メニューの提供状態を確認してください。';
      return;
    }
    currentOrder = replaceOrderItemManually(currentOrder, itemIndex, replacement, $('#orderChangeReason').value);
    dialog.close();
    renderOrder(currentOrder);
  }

  let cloudHistoryView = { state: '未取得', storeId: '', records: [], request: 0 };

  function cloudOnlyHistory() {
    if (cloudHistoryView.storeId !== getActiveStoreId()) return [];
    const ids = new Set(state.history.map(entry => entry.id));
    return cloudHistoryView.records.filter(row => {
      if (row.deleted_at || ids.has(row.order_history_id)) return false;
      ids.add(row.order_history_id); return true;
    });
  }

  async function displayCloudHistory() {
    const storeId = getActiveStoreId();
    const request = cloudHistoryView.request + 1;
    cloudHistoryView = { state: '取得中', storeId, records: [], request };
    renderHistorySummary();
    try {
      const result = await window.HidakaSupabase.readOrderHistory(storeId);
      if (request !== cloudHistoryView.request || storeId !== getActiveStoreId()) return;
      cloudHistoryView.records = result.records;
      cloudHistoryView.state = `取得済み・${result.records.length}件`;
      renderHistorySummary(); openHistoryDialog();
    } catch (error) {
      if (request !== cloudHistoryView.request) return;
      cloudHistoryView.state = `取得失敗：${friendlyCloudError(error)}`;
      renderHistorySummary();
    }
  }

  function renderHistorySummary() {
    const history = sortedHistory();
    const cloudCount = cloudOnlyHistory().length;
    const cloudState = cloudHistoryView.storeId === getActiveStoreId() ? cloudHistoryView.state : '未取得';
    const latest = history[0];
    $('#historySummary').innerHTML = (latest ? `<h2>前回の注文 <span>(${escapeHtml(latest.date)})</span></h2><p>${latest.items.map(item => escapeHtml(item.name)).join('・')}</p>` : '<h2>注文履歴</h2><p>この端末には履歴がありません。</p>') + `<p role="status">クラウド：${escapeHtml(cloudState)}</p><button class="text-button" id="loadCloudHistory" type="button" ${cloudState === '取得中' ? 'disabled' : ''}>クラウドの注文履歴を表示</button><button class="text-button history-open-button" type="button" id="viewHistory">すべての履歴を見る（${history.length + cloudCount}件）</button>`;
    $('#viewHistory').onclick = openHistoryDialog;
    $('#loadCloudHistory').onclick = displayCloudHistory;
  }

  const FEEDBACK_REPEAT_LABEL = { again: 'また頼みたい', avoid: '次回は避けたい', none: '特になし' };
  const FEEDBACK_AMOUNT_LABEL = { small: '量が少ない', just: '量はちょうどよい', large: '量が多い' };
  const FEEDBACK_PRICE_LABEL = { cheap: '金額は安い', fair: '金額は適切', expensive: '金額は高い' };

  function feedbackSummary(feedback) {
    if (!hasFeedback(feedback)) return '';
    return [
      feedback.satisfaction !== null ? `満足度 ${feedback.satisfaction}/5` : '',
      FEEDBACK_REPEAT_LABEL[feedback.repeatPreference] || '',
      FEEDBACK_AMOUNT_LABEL[feedback.amount] || '',
      FEEDBACK_PRICE_LABEL[feedback.priceFeeling] || ''
    ].filter(Boolean).join('・');
  }

  function openFeedbackDialog(historyId, returnToHistory = false, recordOutcome = null) {
    if (historyManagementBusy) return;
    const entry = state.history.find(item => item.id === historyId);
    if (!entry || entry.deletedAt) return;
    const historyDialog = $('#historyDialog');
    if (historyDialog.open) historyDialog.close();
    const form = $('#feedbackForm');
    form.reset();
    const feedback = normalizeFeedback(entry.feedback);
    if (feedback.satisfaction !== null) {
      const satisfaction = $(`input[name="satisfaction"][value="${feedback.satisfaction}"]`);
      if (satisfaction) satisfaction.checked = true;
    }
    const repeatPreference = $(`input[name="repeatPreference"][value="${feedback.repeatPreference || 'none'}"]`);
    if (repeatPreference) repeatPreference.checked = true;
    const amount = $(`input[name="feedbackAmount"][value="${feedback.amount || 'none'}"]`);
    if (amount) amount.checked = true;
    const priceFeeling = $(`input[name="priceFeeling"][value="${feedback.priceFeeling || 'none'}"]`);
    if (priceFeeling) priceFeeling.checked = true;
    $('#feedbackComment').value = feedback.comment || '';
    $('#feedbackOrderInfo').textContent = `${entry.date}・${entry.items.length}品・${entry.total !== null ? yen(entry.total) : '金額記録なし'}`;
    const feedbackStatus = $('#feedbackStatus');
    feedbackStatus.textContent = recordOutcome?.message || (hasFeedback(feedback) ? '保存済みの内容を編集できます。' : 'すべて任意です。入力しない項目があっても構いません。');
    feedbackStatus.className = `dialog-note${recordOutcome ? ` is-${recordOutcome.state}` : ''}`;
    $('#feedbackLater').textContent = returnToHistory ? 'キャンセル' : '後で入力';
    const dialog = $('#feedbackDialog');
    dialog.dataset.historyId = historyId;
    dialog.dataset.returnToHistory = returnToHistory ? 'true' : 'false';
    dialog.showModal();
  }

  function closeFeedbackDialog() {
    const dialog = $('#feedbackDialog');
    const returnToHistory = dialog.dataset.returnToHistory === 'true';
    if (dialog.open) dialog.close();
    if (returnToHistory) { openHistoryDialog(); return; }
    nextBottleDeferred = false;
    void presentNextBottleQueue(nextBottleLastStatus, { force: true });
  }

  async function saveFeedback(event) {
    event.preventDefault();
    if (historyManagementBusy) return;
    const dialog = $('#feedbackDialog');
    const entry = state.history.find(item => item.id === dialog.dataset.historyId);
    if (!entry || entry.deletedAt) return;
    const satisfaction = $('input[name="satisfaction"]:checked');
    const repeatPreference = $('input[name="repeatPreference"]:checked')?.value || 'none';
    const amountValue = $('input[name="feedbackAmount"]:checked')?.value || 'none';
    const priceValue = $('input[name="priceFeeling"]:checked')?.value || 'none';
    const feedback = normalizeFeedback({
      satisfaction: satisfaction ? Number(satisfaction.value) : null,
      repeatPreference: repeatPreference === 'none' ? '' : repeatPreference,
      amount: amountValue === 'none' ? '' : amountValue,
      priceFeeling: priceValue === 'none' ? '' : priceValue,
      comment: $('#feedbackComment').value,
      updatedAt: new Date().toISOString()
    });
    entry.feedback = feedback;
    saveState();
    const button = event.submitter;
    if (button) button.disabled = true;
    $('#feedbackStatus').textContent = '感想を端末に保存しました。クラウドへ保存しています…';
    historyManagementBusy = true;
    const outcome = await saveHistoryToCloud(entry);
    historyManagementBusy = false;
    showPersistentRecordOutcome(outcome);
    if (button) button.disabled = false;
    $('#feedbackStatus').textContent = outcome.message;
    $('#feedbackStatus').className = `dialog-note is-${outcome.state}`;
    if (outcome.state === 'success') closeFeedbackDialog();
  }

  let historyManagementBusy = false;
  let historyEditDraft = null;

  function historyEditTotal(items) {
    if (!items.length || items.some(i => i.unitPrice === null || i.unitPrice === '' || !Number.isSafeInteger(Number(i.unitPrice)) || Number(i.unitPrice) < 0 || !Number.isInteger(Number(i.quantity)) || Number(i.quantity) < 1 || Number(i.quantity) > 32767)) return null;
    const total = items.reduce((sum, i) => sum + Number(i.unitPrice) * Number(i.quantity), 0);
    return Number.isSafeInteger(total) && total <= 2147483647 ? total : null;
  }

  function applyHistoryEdit(entry, draft) {
    if (draft.items.length > 200) throw new Error('明細は200行までです。');
    const total = historyEditTotal(draft.items);
    if (total === null) throw new Error('1品以上の商品と、正しい注文時単価・数量を入力してください。');
    const remaining = new Map();
    draft.items.forEach(i => { const key = i.menuId || i.name; remaining.set(key, (remaining.get(key) || 0) + Number(i.quantity)); });
    const removedItems = entry.proposedItems ? entry.proposedItems.flatMap(i => {
      const key = i.menuId || i.name, quantity = Number(i.quantity || 1), used = Math.min(remaining.get(key) || 0, quantity);
      remaining.set(key, (remaining.get(key) || 0) - used);
      return quantity > used ? [{ ...i, quantity: quantity - used }] : [];
    }) : (entry.removedItems || []);
    return { ...entry, total, removedItems, items: draft.items.map((i, index) => ({ ...i, orderIndex: index + 1, quantity: Number(i.quantity), unitPrice: Number(i.unitPrice), price: Number(i.unitPrice), subtotal: Number(i.unitPrice) * Number(i.quantity) })),
      feedback: normalizeFeedback({ ...entry.feedback, satisfaction: draft.satisfaction, comment: draft.comment, updatedAt: new Date().toISOString() }),
      cloudSave: { ...entry.cloudSave, state: 'pending', pendingAction: 'edit' } };
  }

  function openHistoryEditor(id) {
    if (historyManagementBusy) return;
    const entry = state.history.find(i => i.id === id && !i.deletedAt);
    if (!entry) return;
    historyEditDraft = { id, items: entry.items.map(i => ({ ...i })), original: JSON.stringify(entry) };
    $('#historyEditRating').value = entry.feedback?.satisfaction || '';
    $('#historyEditComment').value = entry.feedback?.comment || '';
    $('#historyEditStatus').textContent = '';
    $('#historyAddMenu').replaceChildren(...buildGroupedMenuOptions(state.menu.filter(i => (i.storeId || DEFAULT_STORE_ID) === entry.storeId), item => `${item.name} (${yen(item.price)})`));
    $('#historyAddLine').onclick = () => {
      const item = state.menu.find(i => i.id === $('#historyAddMenu').value);
      if (!item) return;
      historyEditDraft.items.push({ lineId: uid('line'), menuId: item.id, name: item.name, category: item.category, quantity: 1, unitPrice: item.price, source: 'manual' });
      renderHistoryEditLines();
    };
    $('#cancelHistoryEdit').onclick = () => { if (!historyManagementBusy) $('#historyEditDialog').close(); };
    $('#historyEditDialog').oncancel = event => { if (historyManagementBusy) event.preventDefault(); };
    $('#historyEditForm').onsubmit = saveHistoryEdit;
    renderHistoryEditLines();
    $('#historyEditDialog').showModal();
  }

  function renderHistoryEditLines() {
    $('#historyEditLines').innerHTML = historyEditDraft.items.map((i, index) => `<div class="history-edit-line"><strong>${escapeHtml(i.name)}</strong><label>数量<input type="number" min="1" max="32767" step="1" required data-index="${index}" data-field="quantity" value="${i.quantity}"></label><label>注文時単価<input type="number" min="0" step="1" required data-index="${index}" data-field="unitPrice" value="${i.unitPrice ?? ''}"></label><button type="button" class="text-button" data-remove="${index}">外す</button></div>`).join('');
    const updateTotal = () => { const total = historyEditTotal(historyEditDraft.items); $('#historyEditTotal').textContent = total === null ? '注文時単価・数量を確認してください（不明な価格は自動補完しません）' : `合計 ${yen(total)}`; };
    $$('#historyEditLines input').forEach(input => input.oninput = () => { historyEditDraft.items[Number(input.dataset.index)][input.dataset.field] = input.value === '' ? null : Number(input.value); updateTotal(); });
    $$('#historyEditLines [data-remove]').forEach(button => button.onclick = () => { historyEditDraft.items.splice(Number(button.dataset.remove), 1); renderHistoryEditLines(); });
    updateTotal();
  }

  async function saveHistoryEdit(event) {
    event.preventDefault();
    if (historyManagementBusy) return;
    const index = state.history.findIndex(i => i.id === historyEditDraft.id);
    const old = state.history[index];
    try {
      if (!old || old.deletedAt || JSON.stringify(old) !== historyEditDraft.original) throw new Error('履歴が変更されています。閉じてから開き直してください。');
      const updated = applyHistoryEdit(old, { ...historyEditDraft, satisfaction: $('#historyEditRating').value, comment: $('#historyEditComment').value });
      state.history[index] = updated;
      try { saveState(); } catch (error) { state.history[index] = old; throw error; }
      historyManagementBusy = true;
      $('#saveHistoryEdit').disabled = true;
      $('#historyEditStatus').textContent = '端末では更新済み／クラウドへ保存中…';
      const outcome = await saveHistoryToCloud(updated);
      $('#historyEditDialog').close();
      $('#historyManagementStatus').textContent = outcome.state === 'success' ? '注文履歴を更新しました。' : '端末では更新済み／クラウド更新失敗。再送できます。';
      renderHistorySummary(); openHistoryDialog();
    } catch (error) { $('#historyEditStatus').textContent = error.message; }
    finally { historyManagementBusy = false; $('#saveHistoryEdit').disabled = false; }
  }

  async function deleteHistoryEntry(id) {
    if (historyManagementBusy) return;
    const entry = state.history.find(i => i.id === id && !i.deletedAt);
    if (!entry || !window.confirm('この注文履歴を削除しますか？\n端末内履歴とクラウド履歴の両方に反映されます。\n焼酎残量履歴は別途残ります。')) return;
    const old = { ...entry };
    try {
      entry.deletedAt = new Date().toISOString();
      entry.cloudSave = { ...entry.cloudSave, state: 'pending', pendingAction: 'delete' };
      try { saveState(); } catch (error) { Object.assign(entry, old); if (!old.deletedAt) delete entry.deletedAt; throw error; }
      historyManagementBusy = true;
      renderHistorySummary(); openHistoryDialog();
      const result = await saveHistoryToCloud(entry);
      $('#historyManagementStatus').textContent = result.state === 'success' ? '端末とクラウドの履歴を削除しました。' : '端末では削除済み／クラウド削除失敗。再送してください。';
    } catch (error) { $('#historyManagementStatus').textContent = error.message; }
    finally { historyManagementBusy = false; }
  }

  function planHistoryTransfer(entries, inventory, retry) {
    const known = new Map(inventory.records.map(i => [i.id, i]));
    let existing = 0, deletedInCloud = 0;
    const confirmedDeletes = [];
    const targets = [];
    for (const entry of entries) {
      if (entry.cloudSave?.ownerId && entry.cloudSave.ownerId !== inventory.user_id) throw new Error('別アカウントに保存した履歴が含まれます。元のアカウントでログインしてください。');
      const remote = known.get(entry.id);
      if (remote && remote.visit_id !== entry.visitId) throw new Error('履歴IDと来店IDの対応が一致しません。送信を中止しました。');
      if (remote) existing++;
      if (remote?.deleted_at) {
        deletedInCloud++;
        if (entry.deletedAt) confirmedDeletes.push(entry);
        continue; // never resurrect cloud tombstones
      }
      if (retry && entry.cloudSave?.state !== 'saved' && (entry.deletedAt || entry.cloudSave?.pendingAction === 'edit' || entry.cloudSave?.state === 'failed')) targets.push(entry);
      else if (!entry.deletedAt && !remote) targets.push(entry);
    }
    return { targets, existing, deletedInCloud, confirmedDeletes };
  }

  async function transferHistory(retry = false) {
    if (historyManagementBusy) return;
    historyManagementBusy = true;
    const status = $('#historyManagementStatus');
    try {
      status.textContent = 'クラウドの履歴IDを確認しています…';
      const entries = state.history.filter(i => (i.storeId || DEFAULT_STORE_ID) === getActiveStoreId());
      const inventory = await window.HidakaSupabase.readHistoryInventory(entries.map(i => i.id));
      const plan = planHistoryTransfer(entries, inventory, retry);
      plan.confirmedDeletes.forEach(entry => { entry.cloudSave = { state: 'saved', ownerId: inventory.user_id, savedAt: new Date().toISOString() }; });
      if (plan.confirmedDeletes.length) saveState();
      const deletedNote = plan.deletedInCloud ? ` クラウド削除済み ${plan.deletedInCloud}件は再送しません。` : '';
      if (!plan.targets.length) { status.textContent = `未送信履歴はありません（クラウド登録済み ${plan.existing}件）。${deletedNote}`; return; }
      if (!window.confirm(`対象 ${plan.targets.length}件／クラウド登録済み ${plan.existing}件\n${retry ? '更新・削除の失敗分も含めて再送' : '未登録の過去履歴を送信'}しますか？`)) { status.textContent = '送信をキャンセルしました。'; return; }
      let success = 0, failed = 0, skipped = 0;
      for (const entry of plan.targets) {
        entry.cloudSave = { ...entry.cloudSave, ownerId: inventory.user_id, pendingAction: entry.deletedAt ? 'delete' : (entry.cloudSave?.pendingAction || (retry && entry.cloudSave?.state === 'failed' ? 'save' : 'import')) };
        const result = await saveHistoryToCloud(entry);
        if (result.alreadyExists) skipped++; else if (result.state === 'success') success++; else failed++;
        status.textContent = `成功 ${success}件・失敗 ${failed}件／対象 ${plan.targets.length}件`;
      }
      status.textContent += `（送信前の登録済み ${plan.existing}件・送信時に登録済み ${skipped}件）。失敗分は再送できます。${deletedNote}`;
      openHistoryDialog();
    } catch (error) { status.textContent = friendlyCloudError(error); }
    finally { historyManagementBusy = false; }
  }

  function openHistoryDialog() {
    $('#uploadOldHistory').onclick = () => transferHistory(false);
    $('#retryHistory').onclick = () => transferHistory(true);
    const history = sortedHistory();
    const list = $('#historyList');
    if (!history.length) {
      list.innerHTML = '<p class="history-empty">まだ注文履歴はありません。</p>';
    } else {
      list.innerHTML = history.map((entry, index) => {
        const hasPrices = entry.items.length > 0 && entry.items.every(item => historyUnitPrice(item) !== null);
        const calculatedTotal = hasPrices ? entry.items.reduce((sum, item) => sum + historyUnitPrice(item) * item.quantity, 0) : null;
        const total = Number.isFinite(Number(entry.total)) && entry.total !== null ? Number(entry.total) : calculatedTotal;
        const totalQuantity = entry.items.reduce((sum, item) => sum + item.quantity, 0);
        const summary = `${totalQuantity}品・${total !== null ? `合計 ${yen(total)}` : '金額記録なし'}<br>${cloudHistoryStatus(entry)}`;
        const items = entry.items.map(item => {
          const unitPrice = historyUnitPrice(item);
          const quantity = item.quantity > 1 ? ` ×${item.quantity}` : '';
          const price = unitPrice !== null ? `<span>${yen(unitPrice * item.quantity)}</span>` : '';
          const changeNote = item.source === 'changed' && item.aiSuggestion
            ? `<small class="history-change-note">AI提案「${escapeHtml(item.aiSuggestion.name)}」から変更${item.changeReason ? `（${escapeHtml(item.changeReason)}）` : ''}</small>`
            : '';
          return `<li>${escapeHtml(item.name)}${quantity}${price}${changeNote}</li>`;
        }).join('');
        const feedbackText = feedbackSummary(entry.feedback);
        const feedbackBlock = feedbackText || entry.feedback?.comment
          ? `<div class="history-feedback"><strong>${escapeHtml(feedbackText || '感想')}</strong>${entry.feedback?.comment ? `<p>${escapeHtml(entry.feedback.comment)}</p>` : ''}</div>`
          : '<p class="history-feedback-empty">感想はまだありません。</p>';
        return `<article class="history-entry"><div class="history-entry-header"><strong>${escapeHtml(entry.date)}${index === 0 ? '（前回）' : ''}</strong><span>${summary}</span></div><ol>${items}</ol>${feedbackBlock}<button class="text-button edit-feedback" type="button" data-history-id="${escapeHtml(entry.id)}">${hasFeedback(entry.feedback) ? '感想を編集' : '感想を入力'}</button></article>`;
      }).join('');
      $$('.edit-feedback', list).forEach(button => button.addEventListener('click', () => openFeedbackDialog(button.dataset.historyId, true)));
      $$('.history-entry', list).forEach((card, index) => {
        const actions = document.createElement('div'); actions.className = 'history-card-actions';
        actions.append($('.edit-feedback', card));
        const row = document.createElement('div'); row.className = 'history-card-actions-row';
        const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'text-button'; edit.textContent = '編集'; edit.onclick = () => openHistoryEditor(history[index].id); row.append(edit);
        const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'text-button history-card-delete'; remove.textContent = '削除'; remove.onclick = () => deleteHistoryEntry(history[index].id); row.append(remove);
        actions.append(row); card.append(actions);
      });
    }
    const dialog = $('#historyDialog');
    const cloudRows = cloudOnlyHistory();
    if (cloudRows.length) {
      if (!history.length) list.innerHTML = '';
      list.insertAdjacentHTML('beforeend', '<h3>クラウド履歴（参照専用・端末保存なし）</h3>' + cloudRows.map(row => {
        const snapshot = row.order_snapshot || {};
        const items = Array.isArray(snapshot.items) ? snapshot.items : [];
        const date = row.visited_at ? new Date(row.visited_at).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo' }) : '日付未設定';
        return `<article class="history-entry"><strong>${escapeHtml(date)}</strong><p>${row.total_amount == null ? '金額記録なし' : yen(row.total_amount)}</p><ol>${items.map(item => `<li>${escapeHtml(item.name || '商品名未設定')} ×${escapeHtml(String(item.quantity ?? 1))}</li>`).join('')}</ol>${!items.length ? '<p>商品明細未保存</p>' : ''}<p>${escapeHtml(snapshot.feedback?.comment || '')}</p></article>`;
      }).join(''));
    }
    if (!dialog.open) dialog.showModal();
  }

  function openDataDialog() {
    const sortInput = $(`input[name="menuSortMode"][value="${state.menuSortMode || 'tag'}"]`);
    if (sortInput) sortInput.checked = true;
    renderMenuEditor();
    showDataPage('home', false);
    $('#dataDialog').showModal();
  }

  function showDataPage(page, focus = true) {
    const titles = { home: 'データ管理', cloud: 'クラウド管理', backup: 'バックアップ・復元', import: 'データ取り込み', export: 'データ書き出し' };
    if (!Object.hasOwn(titles, page)) return;
    $('#dataManagementHome').hidden = page !== 'home';
    $$('[data-management-page]').forEach(section => { section.hidden = section.dataset.managementPage !== page; });
    $('#dataBackButton').hidden = page === 'home';
    $('#dataPageTitle').textContent = titles[page];
    if (focus) $('#dataPageTitle').focus();
    $('#downloadBeforeCloudRestore').hidden = !localStorage.getItem(BEFORE_CLOUD_RESTORE_KEY);
    if (page === 'cloud' && window.HidakaSupabase?.getStatus?.().authenticated) refreshCloudBackupInfo();
  }
  function menuTagSortKey(item) {
    const tags = (item.tags || []).map(canonicalTag).filter(Boolean);
    const standardTags = tags.map(tag => ({ tag, index: MENU_TAG_SORT_ORDER.indexOf(tag) })).filter(entry => entry.index >= 0).sort((a, b) => a.index - b.index);
    if (standardTags.length) return { index: standardTags[0].index, label: localizeTag(standardTags[0].tag) };
    const customTags = tags.map(localizeTag).sort((a, b) => a.localeCompare(b, 'ja'));
    return customTags.length ? { index: MENU_TAG_SORT_ORDER.length, label: customTags[0] } : { index: MENU_TAG_SORT_ORDER.length + 1, label: '' };
  }
  function compareMenuEditorItems(a, b) {
    const aTag = menuTagSortKey(a);
    const bTag = menuTagSortKey(b);
    return aTag.index - bTag.index
      || aTag.label.localeCompare(bTag.label, 'ja')
      || Number(isMenuAvailable(b)) - Number(isMenuAvailable(a))
      || a.name.localeCompare(b.name, 'ja');
  }
  function compareMenuEditorItemsByCategory(a, b) {
    const aIndex = MENU_CATEGORY_OPTIONS.indexOf(a.category);
    const bIndex = MENU_CATEGORY_OPTIONS.indexOf(b.category);
    return (aIndex < 0 ? MENU_CATEGORY_OPTIONS.length : aIndex) - (bIndex < 0 ? MENU_CATEGORY_OPTIONS.length : bIndex)
      || Number(isMenuAvailable(b)) - Number(isMenuAvailable(a))
      || a.name.localeCompare(b.name, 'ja');
  }
  function renderMenuEditor() {
    const availableCount = state.menu.filter(isMenuAvailable).length;
    const pausedCount = state.menu.filter(item => !isMenuManuallyAvailable(item)).length;
    const outOfPeriodCount = state.menu.length - availableCount - pausedCount;
    $('#menuCount').textContent = `提供中 ${availableCount}品・期間外 ${outOfPeriodCount}品・休止 ${pausedCount}品`;
    const editor = $('#menuEditor');
    editor.innerHTML = '';
    const template = $('#menuRowTemplate');
    const comparator = state.menuSortMode === 'category' ? compareMenuEditorItemsByCategory : compareMenuEditorItems;
    state.menu.slice().sort(comparator).forEach(item => {
      const row = template.content.cloneNode(true);
      const available = isMenuAvailable(item);
      const manuallyAvailable = isMenuManuallyAvailable(item);
      const offeringLabel = item.offeringType && item.offeringType !== 'regular' ? ` ・ ${OFFERING_TYPE_LABEL[item.offeringType]}` : '';
      const seasonLabel = item.seasons?.length ? `（${item.seasons.map(season => SEASON_LABEL[season]).join('・')}）` : '';
      const periodLabel = item.availableFrom || item.availableUntil ? ` ・ ${item.availableFrom || '開始未定'}〜${item.availableUntil || '終了未定'}` : '';
      const availabilityLabel = manuallyAvailable ? (available ? '' : ' ・ 期間外') : ' ・ 休止中';
      const tagLabel = item.tags?.length ? ` ・ タグ: ${item.tags.map(localizeTag).join('・')}` : ' ・ タグなし';
      const rowElement = $('.menu-row', row);
      rowElement.classList.toggle('is-inactive', !available);
      $('.menu-name', row).textContent = item.name;
      $('.menu-meta', row).textContent = `${yen(item.price)} ・ ${CATEGORY_LABEL[item.category]}${tagLabel}${offeringLabel}${seasonLabel}${periodLabel}${item.actual ? '' : ' ・ 目安'}${availabilityLabel}`;
      $('.edit-menu-item', row).addEventListener('click', () => openMenuForm(item));
      const availabilityButton = $('.availability-menu-item', row);
      availabilityButton.textContent = manuallyAvailable ? '休止' : '再開';
      availabilityButton.setAttribute('aria-label', `${item.name}を${manuallyAvailable ? '提供休止' : '提供再開'}`);
      availabilityButton.addEventListener('click', () => toggleMenuAvailability(item));
      editor.append(row);
    });
  }

  function openMenuForm(item) {
    $('#menuFormTitle').textContent = item ? 'メニューを編集' : 'メニューを追加';
    $('#itemId').value = item?.id || '';
    $('#itemName').value = item?.name || '';
    $('#itemPrice').value = item?.price ?? '';
    renderMenuCategoryChoices(item?.category || 'small');
    renderMenuTagChoices(item?.tags || []);
    renderOfferingTypeChoices(item?.offeringType || 'regular');
    renderSeasonChoices(item?.seasons || []);
    $('#itemAvailableFrom').value = item?.availableFrom || '';
    $('#itemAvailableUntil').value = item?.availableUntil || '';
    $('#itemMemo').value = item?.memo || '';
    $('#itemActual').checked = item?.actual || false;
    $('#itemAvailable').checked = isMenuManuallyAvailable(item);
    syncOfferingFields();
    $('#menuItemDialog').showModal();
    $('#itemName').focus();
  }
  function createMenuSwitch(name, value, labelText, checked, type) {
    const label = document.createElement('label');
    label.className = 'menu-switch-choice';
    const input = document.createElement('input');
    input.type = type;
    input.name = name;
    input.value = value;
    input.checked = checked;
    const labelSpan = document.createElement('span');
    labelSpan.textContent = labelText;
    label.append(input, labelSpan);
    return label;
  }
  function renderMenuCategoryChoices(selectedCategory) {
    const selected = MENU_CATEGORY_OPTIONS.includes(selectedCategory) ? selectedCategory : 'small';
    $('#itemCategoryChoices').replaceChildren(...MENU_CATEGORY_OPTIONS.map(category => createMenuSwitch('itemCategory', category, CATEGORY_LABEL[category], category === selected, 'radio')));
  }
  function renderOfferingTypeChoices(selectedType) {
    const selected = OFFERING_TYPE_LABEL[selectedType] ? selectedType : 'regular';
    const choices = Object.keys(OFFERING_TYPE_LABEL).map(type => createMenuSwitch('itemOfferingType', type, `${OFFERING_TYPE_LABEL[type]}メニュー`, type === selected, 'radio'));
    choices.forEach(choice => $('input', choice).addEventListener('change', syncOfferingFields));
    $('#itemOfferingTypeChoices').replaceChildren(...choices);
  }
  function renderSeasonChoices(selectedSeasons) {
    const selected = new Set(normalizeSeasons(selectedSeasons));
    $('#itemSeasonChoices').replaceChildren(...Object.keys(SEASON_LABEL).map(season => createMenuSwitch('itemSeason', season, SEASON_LABEL[season], selected.has(season), 'checkbox')));
  }
  function syncOfferingFields() {
    const type = $('input[name="itemOfferingType"]:checked', $('#menuItemForm'))?.value || 'regular';
    $('#seasonSettings').hidden = type !== 'seasonal';
    $('#periodSettings').hidden = type === 'regular';
  }
  function renderMenuTagChoices(selectedTags) {
    const selected = new Set((selectedTags || []).map(canonicalTag));
    const standardTags = new Set(MENU_TAG_GROUPS.flatMap(group => group.tags));
    const registeredTags = state.menu.flatMap(item => item.tags.map(canonicalTag));
    const customTags = [...new Set([...registeredTags, ...selected])].filter(tag => tag && !standardTags.has(tag)).sort((a, b) => localizeTag(a).localeCompare(localizeTag(b), 'ja'));
    const groups = customTags.length ? [...MENU_TAG_GROUPS, { label: 'その他の登録済みタグ', tags: customTags }] : MENU_TAG_GROUPS;
    const fragments = groups.map(group => {
      const section = document.createElement('section');
      section.className = 'menu-tag-group';
      const heading = document.createElement('h3');
      heading.textContent = group.label;
      const choices = document.createElement('div');
      choices.className = 'menu-switch-grid';
      choices.append(...group.tags.map(tag => createMenuSwitch('itemTag', tag, localizeTag(tag), selected.has(tag), 'checkbox')));
      section.append(heading, choices);
      return section;
    });
    $('#itemTagChoices').replaceChildren(...fragments);
  }
  function saveMenuItem(event) {
    event.preventDefault();
    const itemId = $('#itemId').value || uid();
    const existingItem = state.menu.find(menuItem => menuItem.id === itemId);
    const category = $('input[name="itemCategory"]:checked', $('#menuItemForm'))?.value || 'small';
    const tags = $$('input[name="itemTag"]:checked', $('#menuItemForm')).map(input => input.value);
    const offeringType = $('input[name="itemOfferingType"]:checked', $('#menuItemForm'))?.value || 'regular';
    const seasons = $$('input[name="itemSeason"]:checked', $('#menuItemForm')).map(input => input.value);
    const availableFrom = offeringType === 'regular' ? '' : $('#itemAvailableFrom').value;
    const availableUntil = offeringType === 'regular' ? '' : $('#itemAvailableUntil').value;
    if (availableFrom && availableUntil && availableFrom > availableUntil) {
      $('#itemAvailableUntil').setCustomValidity('終了日は開始日以降にしてください。');
      $('#itemAvailableUntil').reportValidity();
      return;
    }
    $('#itemAvailableUntil').setCustomValidity('');
    const item = normalizeMenuItem({ id: itemId, storeId: existingItem?.storeId || getActiveStoreId(), name: $('#itemName').value, price: $('#itemPrice').value, category, tags, actual: $('#itemActual').checked, available: $('#itemAvailable').checked, offeringType, seasons, availableFrom, availableUntil, memo: $('#itemMemo').value, updatedAt: new Date().toISOString() });
    if (!item) return;
    const index = state.menu.findIndex(menuItem => menuItem.id === item.id);
    if (index >= 0) state.menu[index] = item; else state.menu.push(item);
    state.preferences.drink = renderDrinkOptions(state.preferences.drink);
    saveState(); renderMenuEditor(); renderMoodChoices(); renderFeaturedDishCandidate(); $('#menuItemDialog').close();
  }
  function toggleMenuAvailability(item) {
    const nextAvailable = !isMenuManuallyAvailable(item);
    const action = nextAvailable ? '提供を再開' : '提供休止に変更';
    if (!confirm(`「${item.name}」を${action}しますか？${nextAvailable ? '' : '\n休止中は注文候補に表示されません。'}`)) return;
    item.available = nextAvailable;
    state.preferences.drink = renderDrinkOptions(state.preferences.drink);
    saveState(); renderMenuEditor(); renderMoodChoices(); renderFeaturedDishCandidate();
  }

  async function importFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    const status = $('#importStatus');
    try {
      const text = await file.text();
      const data = file.name.toLowerCase().endsWith('.json') ? JSON.parse(text) : parseCsv(text);
      const requestedTarget = $('#importTarget').value;
      const mode = $('input[name="importMode"]:checked').value;
      const result = mergeImportedData(data, requestedTarget, mode);
      saveState(); renderMenuEditor(); renderDrinkOptions(); renderMoodChoices(); renderFeaturedDishCandidate(); renderHistorySummary();
      status.textContent = `${result}を読み込みました。`;
    } catch (error) { status.textContent = `読み込めませんでした: ${error.message}`; }
    event.target.value = '';
  }

  function parseCsv(text) {
    const rows = []; let row = []; let value = ''; let quoted = false;
    const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (let i = 0; i < normalized.length; i += 1) {
      const char = normalized[i];
      if (char === '"' && quoted && normalized[i + 1] === '"') { value += '"'; i += 1; }
      else if (char === '"') quoted = !quoted;
      else if (char === ',' && !quoted) { row.push(value); value = ''; }
      else if (char === '\n' && !quoted) { row.push(value); if (row.some(cell => cell.trim())) rows.push(row); row = []; value = ''; }
      else value += char;
    }
    row.push(value); if (row.some(cell => cell.trim())) rows.push(row);
    if (rows.length < 2) throw new Error('見出しと1行以上のデータが必要です');
    return rows.slice(1).map(rowValues => Object.fromEntries(rows[0].map((heading, index) => [heading.trim(), rowValues[index]?.trim() || ''])));
  }

  function mergeImportedData(data, requestedTarget, mode) {
    const isBundle = !Array.isArray(data) && data && (Array.isArray(data.menu) || Array.isArray(data.history));
    const rows = Array.isArray(data) ? data : (isBundle ? [] : [data]);
    const hasMenuFields = rows.some(item => item.name || item['料理名'] || item['メニュー名'] || item.price || item['価格']);
    const target = requestedTarget === 'auto' ? (isBundle ? 'bundle' : hasMenuFields ? 'menu' : 'history') : requestedTarget;
    let importedMenu = 0; let importedHistory = 0;
    const putMenu = entries => {
      const normalizedEntries = entries.map(raw => ({ item: normalizeMenuItem(raw), hasAvailability: hasAvailabilityField(raw), hasOffering: hasOfferingFields(raw) })).filter(entry => entry.item);
      const valid = normalizedEntries.map(entry => entry.item);
      importedMenu += valid.length;
      if (!valid.length) throw new Error('メニューとして使える「料理名」と「価格」が見つかりません');
      if (mode === 'replace') state.menu = [];
      normalizedEntries.forEach(({ item, hasAvailability, hasOffering }) => {
        const index = state.menu.findIndex(existing => existing.storeId === item.storeId && existing.name === item.name);
        if (index < 0) { state.menu.push(item); return; }
        const existing = state.menu[index];
        const existingOffering = { offeringType: existing.offeringType, seasons: existing.seasons, availableFrom: existing.availableFrom, availableUntil: existing.availableUntil, memo: existing.memo, updatedAt: existing.updatedAt };
        state.menu[index] = { ...existing, ...item, ...(hasOffering ? {} : existingOffering), id: existing.id, available: hasAvailability ? item.available : isMenuManuallyAvailable(existing) };
      });
    };
    const putHistory = entries => {
      const valid = entries.map(entry => normalizeHistoryItem(entry, state.menu)).filter(Boolean);
      importedHistory += valid.length;
      if (!valid.length) throw new Error('履歴として使える「日付」と「注文」が見つかりません');
      if (mode === 'replace') state.history = [];
      valid.forEach(item => { const index = state.history.findIndex(existing => existing.id === item.id || (existing.storeId === item.storeId && existing.date === item.date && existing.items.map(i => i.name).join('|') === item.items.map(i => i.name).join('|'))); if (index < 0) state.history.push(item); });
    };
    if (target === 'bundle') { if (Array.isArray(data.menu)) putMenu(data.menu); if (Array.isArray(data.history)) putHistory(data.history); }
    else if (target === 'menu') putMenu(Array.isArray(data?.menu) ? data.menu : rows);
    else putHistory(Array.isArray(data?.history) ? data.history : rows);
    const parts = []; if (target === 'menu' || target === 'bundle') parts.push(`メニュー ${importedMenu}件`); if (target === 'history' || target === 'bundle') parts.push(`履歴 ${importedHistory}件`); return parts.join('、');
  }

  function createFullBackupPayload() {
    return {
      format: FULL_BACKUP_FORMAT,
      schemaVersion: FULL_BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      source: { app: '日高オーダー', appVersion: APP_VERSION, storageKey: STORAGE_KEY, storeId: getActiveStoreId() },
      data: JSON.parse(JSON.stringify(state))
    };
  }

  function normalizeFullBackup(raw) {
    if (!raw || raw.format !== FULL_BACKUP_FORMAT) throw new Error('日高オーダーの完全バックアップではありません');
    const schemaVersion = Number(raw.schemaVersion);
    if (!Number.isInteger(schemaVersion) || schemaVersion < MIN_SUPPORTED_BACKUP_SCHEMA_VERSION || schemaVersion > FULL_BACKUP_SCHEMA_VERSION) throw new Error(`未対応のバックアップ形式です（バージョン ${raw.schemaVersion ?? '不明'}）`);
    const saved = raw.data;
    if (!saved || !Array.isArray(saved.menu) || !Array.isArray(saved.initialMenu) || !Array.isArray(saved.history)) throw new Error('バックアップに必要なデータが不足しています');
    const base = defaultState();
    const normalizedStores = normalizeStores(saved.stores);
    const stores = normalizedStores.length ? normalizedStores : base.stores;
    const requestedStoreId = String(saved.activeStoreId || raw.source?.storeId || base.activeStoreId);
    const activeStoreId = stores.some(store => store.id === requestedStoreId) ? requestedStoreId : base.activeStoreId;
    const menu = saved.menu.map(normalizeMenuItem).filter(Boolean);
    const initialMenu = saved.initialMenu.map(normalizeMenuItem).filter(Boolean);
    const history = saved.history.map(entry => normalizeHistoryItem(entry, menu)).filter(Boolean);
    if (menu.length !== saved.menu.length || initialMenu.length !== saved.initialMenu.length || history.length !== saved.history.length) throw new Error('壊れているメニューまたは注文履歴が含まれています');
    const preferences = { ...base.preferences, ...(saved.preferences || {}), budget: ORDER_BUDGET, avoidRecent: true };
    preferences.hunger = normalizeHungerPreference(preferences.hunger);
    preferences.selectedDishId = '';
    preferences.featuredDishId = String(preferences.featuredDishId || '');
    preferences.featuredDishDate = String(preferences.featuredDishDate || '');
    preferences.includeFeaturedDish = preferences.featuredDishDate === todayKey() && preferences.includeFeaturedDish === true;
    preferences.moods = Array.isArray(preferences.moods) ? preferences.moods.map(String) : [];
    preferences.skewerCount = FIXED_SKEWER_COUNT;
    preferences.mustShishito = true;
    preferences.wantFinish = false;
    const outOfStock = saved.outOfStock && typeof saved.outOfStock.date === 'string' && Array.isArray(saved.outOfStock.ids)
      ? { date: saved.outOfStock.date, ids: saved.outOfStock.ids.map(String) }
      : base.outOfStock;
    const pendingOrder = normalizePendingOrder(saved.pendingOrder);
    if (saved.pendingOrder && !pendingOrder) throw new Error('未記録注文のデータが壊れています');
    const exportedAt = String(raw.exportedAt || '');
    return {
      exportedAt: Number.isFinite(new Date(exportedAt).getTime()) ? exportedAt : '',
      state: applyConfirmedMenuCorrections({ ...base, appliedMenuCorrections: saved.appliedMenuCorrections, dataSchemaVersion: DATA_SCHEMA_VERSION, defaultMenuVersion: activeDefaultMenuVersion, stores, activeStoreId, menu, initialMenu, history, preferences, menuSortMode: ['tag', 'category'].includes(saved.menuSortMode) ? saved.menuSortMode : base.menuSortMode, outOfStock, pendingOrder })
    };
  }

  function downloadFullBackup() {
    const payload = createFullBackupPayload();
    download(`日高オーダー_全データ_${todayKey()}.json`, `${JSON.stringify(payload, null, 2)}\n`, 'application/json;charset=utf-8', false);
    $('#fullBackupStatus').textContent = `メニュー ${state.menu.length}品・履歴 ${state.history.length}件を保存しました。`;
  }

  async function restoreFullBackup(event) {
    const file = event.target.files[0];
    if (!file) return;
    const status = $('#fullBackupStatus');
    try {
      const restored = normalizeFullBackup(JSON.parse(await file.text()));
      const backupState = restored.state;
      const exportedAt = restored.exportedAt ? new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(restored.exportedAt)) : '日時不明';
      const message = [
        `バックアップ日時: ${exportedAt}`,
        `現在: メニュー ${state.menu.length}品・履歴 ${state.history.length}件`,
        `復元後: メニュー ${backupState.menu.length}品・履歴 ${backupState.history.length}件`,
        `未記録注文: ${backupState.pendingOrder ? 'あり' : 'なし'}`,
        '',
        '現在の端末データを上書きして復元しますか？'
      ].join('\n');
      if (!confirm(message)) { status.textContent = '復元をキャンセルしました。'; return; }
      applyRestoredState(backupState);
      status.textContent = `メニュー ${state.menu.length}品・履歴 ${state.history.length}件を復元しました。`;
    } catch (error) {
      status.textContent = `復元できませんでした: ${error.message}`;
    } finally {
      event.target.value = '';
    }
  }

  function applyRestoredState(backupState) {
    // 書込み失敗時に画面内のデータだけ復元後へ変わらないよう、保存を先に行う。
    const next = JSON.parse(JSON.stringify(backupState));
    if (next.outOfStock.date !== todayKey()) next.outOfStock = { date: todayKey(), ids: [] };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    clearPendingReminderTimer();
    state = next;
    currentOrder = state.pendingOrder?.order || null;
    renderMoodChoices();
    applyPreferences();
    renderMenuEditor();
    renderHistorySummary();
    const store = getActiveStore();
    $('#storeInfo').textContent = `${store.name}（${store.id}）`;
    if (currentOrder) {
      renderOrder(currentOrder, false);
      schedulePendingReminder();
    } else {
      $('#result').innerHTML = '<div class="empty-state"><span class="empty-illustration"><img src="icons/yakitori.svg" width="84" height="56" alt="焼き鳥とねぎまの串" /></span><h2>条件を選んで注文案を作ろう</h2><p>つまみの量と食べたいものから、バランスよく選びます。</p></div>';
    }
  }

  function backupDateLabel(value) {
    return Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '日時不明';
  }

  function backupCountsLabel(data) {
    const latest = data.history.map(entry => String(entry.date || entry.visitedAt || '').slice(0, 10)).sort().at(-1) || 'なし';
    return `メニュー ${data.menu.length}品（休止 ${data.menu.filter(item => item.available === false).length}品）・初期メニュー ${data.initialMenu.length}品\n履歴 ${data.history.length}件・最新の注文日 ${latest}\n店舗 ${data.stores.length}件・品切れ ${data.outOfStock.ids.length}品（${data.outOfStock.date}）・未記録注文 ${data.pendingOrder ? 'あり' : 'なし'}`;
  }

  function setCloudBusy(value) {
    cloudBusy = value;
    renderCloudAuthStatus(window.HidakaSupabase?.getStatus?.() || {});
    $('#confirmCloudRestore').disabled = value;
    $('#cancelCloudRestore').disabled = value;
  }

  function renderCloudBackupInfo(info) {
    $('#cloudBackupTime').textContent = info ? backupDateLabel(info.updated_at) : 'まだバックアップはありません';
    $('#cloudBackupCounts').textContent = info ? `保存済み: メニュー ${info.menu_count}品・初期メニュー ${info.initial_menu_count}品・履歴 ${info.history_count}件・店舗 ${info.store_count}件・品切れ ${info.stock_count}品` : '「クラウドへバックアップ」でこの端末のデータを保存できます。';
  }

  async function refreshCloudBackupInfo() {
    if (cloudBusy || !window.HidakaSupabase?.readBackupInfo) return;
    setCloudBusy(true);
    $('#cloudBackupTime').textContent = '確認中…';
    try {
      renderCloudBackupInfo(await window.HidakaSupabase.readBackupInfo());
    } catch (error) {
      $('#cloudBackupTime').textContent = '確認できませんでした';
      $('#cloudBackupCounts').textContent = friendlyCloudError(error);
    } finally { setCloudBusy(false); }
  }

  async function backupToCloud() {
    if (cloudBusy || !window.HidakaSupabase?.saveManualBackup) return;
    setCloudBusy(true);
    $('#cloudActionStatus').textContent = '現在の端末データをクラウドへバックアップしています…';
    try {
      const payload = createFullBackupPayload();
      normalizeFullBackup(payload); // 壊れたデータでクラウドの正常なバックアップを置換しない。
      const info = await window.HidakaSupabase.saveManualBackup(payload);
      renderCloudBackupInfo(info);
      $('#cloudActionStatus').textContent = 'クラウドへバックアップしました。操作開始時点の全データを保存しました。';
    } catch (error) {
      $('#cloudActionStatus').textContent = `バックアップを完了できませんでした: ${friendlyCloudError(error)} 通信が途切れた場合は、件数確認で保存結果を確認してください。自動再送はしません。`;
    } finally { setCloudBusy(false); }
  }

  async function previewCloudRestore() {
    if (cloudBusy || !window.HidakaSupabase?.readBackup) return;
    preparedCloudRestore = null;
    setCloudBusy(true);
    $('#cloudActionStatus').textContent = 'クラウドのバックアップを取得しています（端末データは変更しません）…';
    try {
      const info = await window.HidakaSupabase.readBackup();
      if (!info) { renderCloudBackupInfo(null); $('#cloudActionStatus').textContent = '復元できるクラウドバックアップがまだありません。'; return; }
      const restored = normalizeFullBackup(info.payload);
      preparedCloudRestore = { state: restored.state, userId: info.user_id, localState: JSON.stringify(state), localSaved: localStorage.getItem(STORAGE_KEY) };
      renderCloudBackupInfo(info);
      $('#cloudRestoreComparison').textContent = `クラウド最終更新: ${backupDateLabel(info.updated_at)}\n元の端末での保存日時: ${backupDateLabel(info.payload.exportedAt)}\n\n【この端末の現在のデータ】\n${backupCountsLabel(state)}\n\n【クラウドから復元するデータ】\n${backupCountsLabel(restored.state)}\n\n設定・タグ・提供期間・感想・更新済み印も含めて上書きします。品切れは当日分のみ有効です。`;
      $('#cloudRestoreStatus').textContent = '';
      $('#cloudRestoreDialog').showModal();
      $('#cancelCloudRestore').focus();
      $('#cloudActionStatus').textContent = '確認画面を開きました。まだ復元していません。';
    } catch (error) {
      preparedCloudRestore = null;
      $('#cloudActionStatus').textContent = `復元データを取得できませんでした: ${friendlyCloudError(error)}`;
    } finally { setCloudBusy(false); }
  }

  async function confirmCloudRestore() {
    if (cloudBusy || !preparedCloudRestore) return;
    const prepared = preparedCloudRestore;
    setCloudBusy(true);
    try {
      await window.HidakaSupabase.confirmBackupOwner(prepared.userId);
      if (JSON.stringify(state) !== prepared.localState || localStorage.getItem(STORAGE_KEY) !== prepared.localSaved) {
        throw new Error('確認画面を開いた後に端末データが変わりました。キャンセルして、もう一度復元内容を確認してください。');
      }
      // 復元操作に伴う端末内の安全コピー。クラウドへは送信しない。
      localStorage.setItem(BEFORE_CLOUD_RESTORE_KEY, JSON.stringify(createFullBackupPayload()));
      applyRestoredState(prepared.state);
      preparedCloudRestore = null;
      $('#cloudRestoreDialog').close();
      $('#cloudActionStatus').textContent = 'クラウドから復元しました。復元前のデータは「バックアップ・復元」からJSONで保存できます。';
    } catch (error) {
      $('#cloudRestoreStatus').textContent = `復元できませんでした: ${friendlyCloudError(error)}`;
    } finally { setCloudBusy(false); }
  }

  function downloadBeforeCloudRestore() {
    const json = localStorage.getItem(BEFORE_CLOUD_RESTORE_KEY);
    if (!json) return;
    download(`日高オーダー_クラウド復元前_${todayKey()}.json`, json, 'application/json;charset=utf-8', false);
    $('#fullBackupStatus').textContent = 'クラウド復元前の端末データをJSONに保存しました。必要なら「全データを復元」から戻せます。';
  }

  function download(filename, content, mimeType = 'text/csv;charset=utf-8', includeBom = true) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([includeBom ? `\uFEFF${content}` : content], { type: mimeType }));
    link.download = filename; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function csvCell(value) {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }
  function buildMenuCsv(menu) {
    const rows = [
      ['メニューID', '店舗ID', '料理名', '価格', '分類', 'タグ', '実額', '提供状態', '提供区分', '季節', '提供開始日', '提供終了日', 'メモ', '最終更新日'],
      ...menu.map(item => [item.id, item.storeId || getActiveStoreId(), item.name, item.price, item.category, item.tags.join('|'), item.actual, isMenuManuallyAvailable(item) ? '提供中' : '休止中', OFFERING_TYPE_LABEL[item.offeringType] || '通常', (item.seasons || []).map(season => SEASON_LABEL[season]).join('|'), item.availableFrom || '', item.availableUntil || '', item.memo || '', item.updatedAt || ''])
    ];
    return `${rows.map(row => row.map(csvCell).join(',')).join('\n')}\n`;
  }
  function downloadCurrentMenuBackup() {
    download(`やきとり ひだか_メニューバックアップ_${todayKey()}.csv`, buildMenuCsv(state.menu));
    $('#exportStatus').textContent = `現在のメニュー ${state.menu.length}品をCSVに保存しました。`;
  }
  async function downloadDefaultMenu() {
    try {
      const response = await fetch('./data/hidaka-menu.csv', { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      download('やきとり ひだか_メニュー.csv', await response.text());
      $('#exportStatus').textContent = '基本メニューCSVを保存しました。';
    } catch (error) {
      $('#exportStatus').textContent = `基本メニューCSVを保存できませんでした: ${error.message}`;
    }
  }
  function resetData() {
    if (!confirm('メニューを登録済みの初期メニューへ戻し、注文履歴と設定を初期化しますか？')) return;
    clearPendingReminderTimer();
    const base = defaultState();
    const initialMenu = cloneMenu(state.initialMenu?.length ? state.initialMenu : base.initialMenu);
    state = { ...base, menu: initialMenu, initialMenu: cloneMenu(initialMenu) }; currentOrder = null; saveState(); renderMoodChoices(); applyPreferences(); renderMenuEditor(); renderHistorySummary();
    $('#dataDialog').close();
    $('#result').innerHTML = '<div class="empty-state"><span class="empty-illustration"><img src="icons/yakitori.svg" width="84" height="56" alt="焼き鳥とねぎまの串" /></span><h2>条件を選んで注文案を作ろう</h2><p>つまみの量と食べたいものから、バランスよく選びます。</p></div>';
  }

  function registerInitialMenu() {
    if (!state.menu.length) { $('#initialDataStatus').textContent = 'メニューが空のため登録できません。'; return; }
    if (!confirm('現在のメニューを、今後の初期メニューとして登録しますか？')) return;
    state.initialMenu = cloneMenu(state.menu);
    saveState();
    $('#initialDataStatus').textContent = `${state.initialMenu.length}品を初期メニューとして登録しました。`;
  }

  function renderSupabaseStatus(status) {
    const statusElement = $('#supabaseStatus');
    if (statusElement) {
      statusElement.textContent = status?.label || '未確認（保存は端末）';
      statusElement.dataset.state = status?.state || 'idle';
      statusElement.title = status?.error || '現在の保存先は端末内です。';
    }
    renderCloudAuthStatus(status || {});
  }

  function shochuKeepMessage(message, state = 'idle', title = '') {
    const container = $('#shochuKeepStatus');
    if (!container) return;
    const paragraph = document.createElement('p');
    paragraph.textContent = message;
    container.replaceChildren(paragraph);
    container.className = `shochu-keep-card is-${state}`;
    container.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
    container.title = title;
    renderPendingShochuRemainingFields();
  }

  let shochuKeepResult = null;

  function formatShochuDate(value) {
    const parts = String(value || '').split('-');
    return parts.length === 3 ? `${parts[0]}/${Number(parts[1])}/${Number(parts[2])}` : String(value || '不明');
  }

  function renderShochuKeepStatus(result) {
    const container = $('#shochuKeepStatus');
    if (!container) return;
    shochuKeepResult = result;
    const bottles = Array.isArray(result?.bottles) ? result.bottles : [];
    if (!bottles.length) {
      shochuKeepMessage(`現在キープなし・割代 ${yen(KEEP_SHOCHU_FEE.price)}（固定）`, 'empty');
      return;
    }
    const summary = bottles.length > 1 ? document.createElement('p') : null;
    if (summary) summary.textContent = `キープ中 ${bottles.length}本`;
    const list = document.createElement('div');
    list.className = 'shochu-keep-bottle-list';
    for (const bottle of bottles) {
      const card = document.createElement('article');
      card.className = 'shochu-keep-bottle';
      const brand = document.createElement('strong');
      brand.textContent = bottle.brand;
      const remaining = document.createElement('span');
      remaining.className = 'shochu-remaining';
      remaining.textContent = `残量 約${bottle.remaining}%`;
      const started = document.createElement('small');
      started.textContent = `開始 ${formatShochuDate(bottle.keptAt)}`;
      const fee = document.createElement('small');
      fee.className = 'shochu-fee';
      fee.textContent = `割代 ${yen(KEEP_SHOCHU_FEE.price)}（固定）`;
      card.append(brand, remaining, started, fee);
      list.append(card);
    }
    container.replaceChildren(...(summary ? [summary, list] : [list]));
    container.className = 'shochu-keep-card is-success';
    container.setAttribute('aria-busy', 'false');
    container.title = `${result.storeName || 'やきとり ひだか'}の焼酎キープ参照情報です。`;
    renderPendingShochuRemainingFields();
  }

  function parseShochuRemainingInput(value) {
    const text = String(value ?? '').trim();
    if (!text) return null;
    const remaining = Number(text);
    if (!Number.isInteger(remaining) || remaining < 0 || remaining > 100) throw new Error('焼酎残量は0〜100%の整数で入力してください。');
    return remaining;
  }

  function renderPendingShochuRemainingFields() {
    const field = $('#pendingShochuRemainingField');
    const list = $('#pendingShochuRemainingInputs');
    if (!field || !list) return;
    const bottles = Array.isArray(shochuKeepResult?.bottles) ? shochuKeepResult.bottles : [];
    field.hidden = bottles.length === 0;
    list.replaceChildren(...bottles.map(bottle => {
      const row = document.createElement('div');
      row.className = 'pending-shochu-row';
      const details = document.createElement('div');
      const brand = document.createElement('strong');
      brand.textContent = bottle.brand;
      const current = document.createElement('small');
      current.textContent = `現在 約${bottle.remaining}%`;
      details.append(brand, current);
      const label = document.createElement('label');
      label.textContent = '記録後';
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '0';
      input.max = '100';
      input.step = '1';
      input.inputMode = 'numeric';
      input.placeholder = '未入力';
      input.dataset.pendingShochuBottle = bottle.id;
      input.dataset.brand = bottle.brand;
      input.dataset.currentRemaining = String(bottle.remaining);
      input.setAttribute('aria-label', `${bottle.brand}の記録後の残量（任意）`);
      const unit = document.createElement('span');
      unit.textContent = '%';
      label.append(input, unit);
      row.append(details, label);
      return row;
    }));
  }

  function collectPendingShochuRemainingUpdates() {
    const list = $('#pendingShochuRemainingInputs');
    if (!list) return [];
    return $$('input[data-pending-shochu-bottle]', list).map(input => {
      const remaining = parseShochuRemainingInput(input.value);
      if (remaining === null || remaining === Number(input.dataset.currentRemaining)) return null;
      return {
        bottleId: String(input.dataset.pendingShochuBottle || ''),
        brand: String(input.dataset.brand || '焼酎'),
        remaining
      };
    }).filter(Boolean);
  }

  function setRecordOrderBusy(busy) {
    const form = $('#pendingOrderForm');
    if (!form) return;
    $$('button', form).forEach(button => { button.disabled = busy; });
    const submit = $('#confirmRecordOrder');
    if (submit) submit.textContent = busy ? '保存中…' : '注文を記録する';
  }

  async function saveRecordedOrderShochuRemaining(updates) {
    const failures = [];
    const finishedZero = [];
    let refreshed = null;
    const updateRemaining = window.HidakaSupabase?.updateShochuKeepRemaining;
    if (typeof updateRemaining !== 'function') {
      return { refreshed, finishedZero, failures: updates.map(update => ({ ...update, error: new Error('焼酎残量の保存機能を利用できません。') })) };
    }
    for (const update of updates) {
      try {
        refreshed = await updateRemaining(update.bottleId, update.remaining);
        if (update.remaining === 0) finishedZero.push({ bottleId: update.bottleId, brand: update.brand });
      } catch (error) {
        failures.push({ ...update, error });
      }
    }
    return { refreshed, finishedZero, failures };
  }

  // HD-A: 次ボトル登録キュー。注文保存・残量0%更新の成功後にだけ投入し、
  // 登録の成否で注文履歴・旧ボトル・残量履歴を巻き戻さない。中断分は
  // 端末に保持して再提示するが、自動登録はしない。
  const NEXT_BOTTLE_QUEUE_KEY = 'hidaka-next-bottle-queue-v1';
  let nextBottlePresenting = false;
  let nextBottleBusy = false;
  let nextBottleDeferred = false;
  let nextBottleHeldPresented = false;
  let nextBottleLastStatus = null;

  function nextBottleUuid() {
    if (crypto?.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function loadNextBottleQueue() {
    try {
      const raw = JSON.parse(localStorage.getItem(NEXT_BOTTLE_QUEUE_KEY));
      if (!Array.isArray(raw)) return [];
      return raw.filter(item => item && typeof item.oldBottleId === 'string' && item.oldBottleId
        && typeof item.oldBrand === 'string' && item.oldBrand
        && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(item.legacyId || '')))
        .map(item => ({
          oldBottleId: item.oldBottleId,
          oldBrand: item.oldBrand,
          legacyId: item.legacyId,
          createdDate: typeof item.createdDate === 'string' ? item.createdDate : todayKey(),
          ownerId: typeof item.ownerId === 'string' ? item.ownerId : '',
          storeId: typeof item.storeId === 'string' ? item.storeId : '',
          // HD-A v03: insert開始前に保存した処理中状態は、通信断・画面終了・
          // 再起動後も確認専用（unknown）として維持し、再送信へ戻さない。
          state: item.state === 'unknown' || item.state === 'inflight' ? 'unknown' : 'pending',
          pendingBrand: typeof item.pendingBrand === 'string' ? item.pendingBrand : '',
          duplicateSignature: typeof item.duplicateSignature === 'string' ? item.duplicateSignature : null
        }));
    } catch {
      return [];
    }
  }

  // HD-A v02: 保存失敗を検知して呼び出し側へ返す。失敗した状態では
  // 登録処理を進めない。注文・旧ボトル・履歴には触れない。
  function saveNextBottleQueue(queue) {
    try {
      if (queue.length) {
        const serialized = JSON.stringify(queue);
        localStorage.setItem(NEXT_BOTTLE_QUEUE_KEY, serialized);
        return localStorage.getItem(NEXT_BOTTLE_QUEUE_KEY) === serialized;
      }
      localStorage.removeItem(NEXT_BOTTLE_QUEUE_KEY);
      return localStorage.getItem(NEXT_BOTTLE_QUEUE_KEY) === null;
    } catch {
      return false;
    }
  }

  function enqueueNextBottles(finishedZero, status = null) {
    if (!Array.isArray(finishedZero) || !finishedZero.length) return true;
    const queue = loadNextBottleQueue();
    let added = 0;
    for (const finished of finishedZero) {
      if (!finished?.bottleId || queue.some(item => item.oldBottleId === finished.bottleId)) continue;
      queue.push({
        oldBottleId: finished.bottleId,
        oldBrand: String(finished.brand || '焼酎'),
        legacyId: nextBottleUuid(),
        ownerId: typeof status?.userId === 'string' ? status.userId : '',
        storeId: typeof status?.storeId === 'string' ? status.storeId : '',
        createdDate: todayKey(),
        state: 'pending',
        pendingBrand: '',
        duplicateSignature: null
      });
      added += 1;
    }
    if (!added) return true;
    const saved = saveNextBottleQueue(queue);
    if (saved) nextBottleHeldPresented = false;
    return saved;
  }

  function updateNextBottleQueueItem(legacyId, patch) {
    const queue = loadNextBottleQueue();
    const item = queue.find(entry => entry.legacyId === legacyId);
    if (!item) return null;
    Object.assign(item, patch);
    return saveNextBottleQueue(queue) ? item : null;
  }

  function removeNextBottleQueueItem(legacyId) {
    return saveNextBottleQueue(loadNextBottleQueue().filter(item => item.legacyId !== legacyId));
  }

  function showNextBottleSaveFailure(note = '') {
    setNextBottleBusy(false);
    nextBottleHeldPresented = true;
    setNextBottleView({
      message: `${note ? `${note}\n` : ''}次ボトル案内を端末に保存できませんでした。登録処理は進めていません。保存済みの注文・旧ボトル・履歴は変更していません。端末の空き容量などを確認してから、もう一度お試しください。`,
      actions: [
        { label: '閉じる', className: 'primary-button', handler: () => closeNextBottleDialog() }
      ]
    });
  }

  function nextBottleIdentityState(item, status) {
    if (!item?.ownerId || !item?.storeId) return 'missing';
    if (!status?.userId || !status?.storeId) return 'unverified';
    return item.ownerId === status.userId && item.storeId === status.storeId ? 'ok' : 'mismatch';
  }

  function showNextBottleIdentityStop(item, state) {
    nextBottleHeldPresented = true;
    const reason = state === 'missing'
      ? 'この案内には所有者・店舗の識別情報がないため、登録を停止しました。'
      : state === 'mismatch'
        ? 'この案内の所有者・店舗が現在のログインと異なるため、登録を停止しました。'
        : '現在の所有者・店舗を確認できないため、登録を停止しました。';
    setNextBottleView({
      message: `${reason}注文・旧ボトル・履歴は変更していません。`,
      actions: [
        { label: '後で確認する', handler: () => { nextBottleHeldPresented = true; closeNextBottleDialog(); } },
        { label: '登録せず終了', handler: () => finishNextBottleItem(item) }
      ]
    });
  }

  function setNextBottleView({ message, actions = [], showBrand = false, brandValue = '', duplicates = null }) {
    const dialog = $('#nextBottleDialog');
    if (!dialog) return;
    $('#nextBottleMessage').textContent = message;
    const duplicateList = $('#nextBottleDuplicateList');
    if (duplicates?.length) {
      duplicateList.hidden = false;
      duplicateList.replaceChildren(
        Object.assign(document.createElement('strong'), { textContent: '同じ銘柄のキープが残っています' }),
        ...duplicates.map(bottle => {
          const row = document.createElement('span');
          row.textContent = `${bottle.brand}・残量 約${bottle.remaining}%・開始 ${formatShochuDate(bottle.keptAt)}`;
          return row;
        })
      );
    } else {
      duplicateList.hidden = true;
      duplicateList.replaceChildren();
    }
    const brandField = $('#nextBottleBrandField');
    brandField.hidden = !showBrand;
    if (showBrand) $('#nextBottleBrand').value = brandValue;
    const container = $('#nextBottleActions');
    container.replaceChildren(...actions.map(action => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = action.className || 'secondary-button';
      button.textContent = action.label;
      button.disabled = nextBottleBusy;
      button.addEventListener('click', () => { void action.handler(); });
      return button;
    }));
    if (!dialog.open) dialog.showModal();
    if (showBrand) $('#nextBottleBrand').focus();
  }

  function setNextBottleBusy(busy) {
    nextBottleBusy = busy;
    $$('#nextBottleActions button').forEach(button => { button.disabled = busy; });
    const brandInput = $('#nextBottleBrand');
    if (brandInput) brandInput.disabled = busy;
  }

  function closeNextBottleDialog() {
    const dialog = $('#nextBottleDialog');
    if (dialog?.open) dialog.close();
    nextBottlePresenting = false;
  }

  function showNextBottleChoice(item, note = '') {
    setNextBottleView({
      message: `${note ? `${note}\n` : ''}「${item.oldBrand}」が飲み切りになりました。次のボトルを登録しますか？注文は保存済みです。`,
      actions: [
        { label: `同じ銘柄「${item.oldBrand}」を登録`, className: 'primary-button', handler: () => startNextBottleRegister(item, item.oldBrand) },
        { label: '別の銘柄を登録', handler: () => showNextBottleBrandInput(item) },
        { label: '登録せず終了', handler: () => finishNextBottleItem(item) },
        { label: '後で決める', handler: () => { nextBottleHeldPresented = true; closeNextBottleDialog(); } }
      ]
    });
  }

  function showNextBottleBrandInput(item, note = '') {
    setNextBottleView({
      message: note || '新しい銘柄名を入力してください。',
      showBrand: true,
      brandValue: item.pendingBrand && item.pendingBrand !== item.oldBrand ? item.pendingBrand : '',
      actions: [
        {
          label: 'この銘柄で登録', className: 'primary-button',
          handler: () => {
            const brand = $('#nextBottleBrand').value.normalize('NFKC').trim().replace(/\s+/g, ' ');
            if (!brand) { showNextBottleBrandInput(item, '銘柄を入力してください。空欄では登録できません。'); return; }
            void startNextBottleRegister(item, brand);
          }
        },
        { label: '戻る', handler: () => showNextBottleChoice(item) }
      ]
    });
  }

  function showNextBottleDuplicate(item, brand, candidates, signature) {
    setNextBottleView({
      message: `「${brand}」は既にキープ中です。別のボトルとして追加登録しますか？`,
      duplicates: candidates,
      actions: [
        {
          label: '追加で登録する', className: 'primary-button',
          handler: () => {
            const updated = updateNextBottleQueueItem(item.legacyId, { pendingBrand: brand, duplicateSignature: signature });
            if (!updated) { showNextBottleSaveFailure(); return; }
            void doCreateNextBottle(updated, brand, signature);
          }
        },
        { label: 'キャンセル（登録しない）', handler: () => showNextBottleChoice(item) }
      ]
    });
  }

  function showNextBottleUnknown(item) {
    const brand = item.pendingBrand || item.oldBrand;
    setNextBottleView({
      message: `「${brand}」の登録結果を確認できませんでした。注文は保存済みです。再送信はせず、登録済みかどうかを確認してください。確認で見つからなくても未登録とは確定せず、保留を続けます。`,
      actions: [
        { label: '登録済みか確認する', className: 'primary-button', handler: () => doConfirmNextBottle(item, brand) },
        { label: '後で確認する', handler: () => { nextBottleHeldPresented = true; closeNextBottleDialog(); } }
      ]
    });
  }

  function showNextBottleError(item, brand, error) {
    setNextBottleView({
      message: `次ボトルを登録できませんでした。注文は保存済みで、旧ボトル・履歴は変更していません。${friendlyCloudError(error)}`,
      actions: [
        { label: 'もう一度試す', className: 'primary-button', handler: () => startNextBottleRegister(item, brand) },
        { label: '後で試す', handler: () => { nextBottleHeldPresented = true; closeNextBottleDialog(); } },
        { label: '登録せず終了', handler: () => finishNextBottleItem(item) }
      ]
    });
  }

  async function startNextBottleRegister(item, brand) {
    if (nextBottleBusy) return;
    if (item.state === 'unknown') { showNextBottleUnknown(item); return; }
    const name = String(brand || '').normalize('NFKC').trim().replace(/\s+/g, ' ');
    if (!name) { showNextBottleBrandInput(item, '銘柄を入力してください。空欄では登録できません。'); return; }
    const updated = updateNextBottleQueueItem(item.legacyId, { pendingBrand: name, duplicateSignature: null });
    if (!updated) { showNextBottleSaveFailure(); return; }
    item = updated;
    setNextBottleBusy(true);
    try {
      if (!window.HidakaSupabase?.previewNextShochuBottle) throw new Error('次ボトル登録機能を利用できません。');
      const preview = await window.HidakaSupabase.previewNextShochuBottle(name);
      nextBottleLastStatus = preview.status;
      setNextBottleBusy(false);
      const identity = nextBottleIdentityState(item, preview.status);
      if (identity !== 'ok') { showNextBottleIdentityStop(item, identity); return; }
      if (preview.candidates.length) {
        showNextBottleDuplicate(item, name, preview.candidates, preview.signature);
        return;
      }
      await doCreateNextBottle(item, name, preview.signature);
    } catch (error) {
      setNextBottleBusy(false);
      showNextBottleError(item, name, error);
    }
  }

  async function doConfirmNextBottle(item, brand) {
    if (nextBottleBusy) return;
    const identity = nextBottleIdentityState(item, nextBottleLastStatus);
    if (identity === 'missing' || identity === 'mismatch') { showNextBottleIdentityStop(item, identity); return; }
    setNextBottleBusy(true);
    setNextBottleView({ message: `「${brand}」が登録済みか確認しています…（登録は行いません）`, actions: [] });
    try {
      if (!window.HidakaSupabase?.confirmNextShochuBottleRegistration) throw new Error('登録済み確認機能を利用できません。');
      const result = await window.HidakaSupabase.confirmNextShochuBottleRegistration(brand, item.legacyId, item.ownerId, item.storeId);
      setNextBottleBusy(false);
      if (result.state === 'registered') {
        nextBottleLastStatus = result.refreshed;
        renderShochuKeepStatus(result.refreshed);
        if (!removeNextBottleQueueItem(item.legacyId)) {
          showNextBottleSaveFailure(`「${brand}」は登録済みであることを確認しました。`);
          return;
        }
        const remaining = loadNextBottleQueue();
        if (remaining.length) await showHeadNextBottle(result.refreshed, `「${brand}」は登録済みでした。`);
        else setNextBottleView({
          message: `「${brand}」は登録済みであることを確認しました。追加の登録は行っていません。`,
          actions: [{ label: '閉じる', className: 'primary-button', handler: () => closeNextBottleDialog() }]
        });
        return;
      }
      if (result.state === 'unconfirmed' || result.state === 'not_registered') {
        // HD-A v03: 読み取り結果0件だけでは未登録を確定しない。insertが
        // 遅れて成立する可能性を否定できないため、自動・手動の再送信へ
        // 移行せず、確認専用の保留を続ける。
        const held = updateNextBottleQueueItem(item.legacyId, { state: 'unknown', pendingBrand: brand });
        if (!held) { showNextBottleSaveFailure(`「${brand}」の登録は確認できませんでした。再送信は行っていません。`); return; }
        showNextBottleUnknown(held);
        return;
      }
      showNextBottleUnknown(item);
    } catch (error) {
      setNextBottleBusy(false);
      if (error?.code === 'owner_store_missing' || error?.code === 'owner_store_mismatch') {
        showNextBottleIdentityStop(item, error.code === 'owner_store_missing' ? 'missing' : 'mismatch');
        return;
      }
      // 確定できない場合は再送信せず unknown のまま保留する。
      showNextBottleUnknown(item);
    }
  }

  async function doCreateNextBottle(item, brand, signature) {
    if (nextBottleBusy) return;
    if (item.state === 'unknown') { showNextBottleUnknown(item); return; }
    const identity = nextBottleIdentityState(item, nextBottleLastStatus);
    if (identity === 'missing' || identity === 'mismatch') { showNextBottleIdentityStop(item, identity); return; }
    // HD-A v03: insert開始前に処理中状態を端末へ確実に保存する。保存に
    // 失敗したら登録へ進まない。保存後に通信断・画面終了・再起動しても
    // unknownとして読み戻され、確認専用状態を維持する。
    const inflight = updateNextBottleQueueItem(item.legacyId, { state: 'inflight', pendingBrand: brand, duplicateSignature: signature });
    if (!inflight) { showNextBottleSaveFailure(); return; }
    item = inflight;
    setNextBottleBusy(true);
    setNextBottleView({ message: `「${brand}」を登録しています…`, actions: [] });
    try {
      if (!window.HidakaSupabase?.createNextShochuBottle) throw new Error('次ボトル登録機能を利用できません。');
      const result = await window.HidakaSupabase.createNextShochuBottle(brand, item.legacyId, signature, item.ownerId, item.storeId);
      nextBottleLastStatus = result.refreshed;
      renderShochuKeepStatus(result.refreshed);
      const queueRemoved = removeNextBottleQueueItem(item.legacyId);
      setNextBottleBusy(false);
      if (!queueRemoved) {
        showNextBottleSaveFailure(`「${brand}」を次のボトルとして登録しました。`);
        return;
      }
      const remaining = loadNextBottleQueue();
      if (remaining.length) {
        await showHeadNextBottle(result.refreshed, `「${brand}」を登録しました。`);
      } else {
        setNextBottleView({
          message: `「${brand}」を次のボトルとして登録しました（残量100%）。`,
          actions: [{ label: '閉じる', className: 'primary-button', handler: () => closeNextBottleDialog() }]
        });
      }
    } catch (error) {
      setNextBottleBusy(false);
      if (error?.code === 'owner_store_missing' || error?.code === 'owner_store_mismatch') {
        showNextBottleIdentityStop(item, error.code === 'owner_store_missing' ? 'missing' : 'mismatch');
        return;
      }
      if (error?.code === 'duplicate_changed') {
        // insert未送信が確定している場合のみ pending へ戻す。
        const updated = updateNextBottleQueueItem(item.legacyId, { state: 'pending', pendingBrand: brand, duplicateSignature: null });
        if (!updated) { showNextBottleSaveFailure(); return; }
        showNextBottleDuplicate(updated, brand, error.candidates || [], error.signature);
        return;
      }
      if (error?.insertNotAttempted) {
        // insert開始前の失敗が確定している場合のみ、再試行可能な状態へ戻す。
        const updated = updateNextBottleQueueItem(item.legacyId, { state: 'pending', pendingBrand: brand, duplicateSignature: null });
        if (!updated) { showNextBottleSaveFailure(); return; }
        showNextBottleError(updated, brand, error);
        return;
      }
      // 結果不明・判定不能な失敗はすべて確認専用の保留とし、再送信しない。
      const updated = updateNextBottleQueueItem(item.legacyId, { state: 'unknown', pendingBrand: brand });
      if (!updated) {
        showNextBottleSaveFailure(`「${brand}」の登録結果を確認できませんでした。再送信は行っていません。`);
        return;
      }
      showNextBottleUnknown(updated);
    }
  }

  async function finishNextBottleItem(item) {
    if (nextBottleBusy) return;
    if (!removeNextBottleQueueItem(item.legacyId)) { showNextBottleSaveFailure(); return; }
    if (loadNextBottleQueue().length) await showHeadNextBottle(nextBottleLastStatus);
    else closeNextBottleDialog();
  }

  async function showHeadNextBottle(statusHint = null, note = '') {
    const item = loadNextBottleQueue()[0];
    if (!item) { closeNextBottleDialog(); return; }
    let status = statusHint;
    if (!status && window.HidakaSupabase?.readShochuKeepStatus) {
      try { status = await window.HidakaSupabase.readShochuKeepStatus(); } catch { status = null; }
    }
    if (status) nextBottleLastStatus = status;
    const identity = nextBottleIdentityState(item, status);
    if (identity !== 'ok') { showNextBottleIdentityStop(item, identity); return; }
    // 矛盾確認: 旧ボトルが残量ありで戻っている場合は古いキューを破棄する。
    const revived = status?.bottles?.find(bottle => bottle.id === item.oldBottleId && Number(bottle.remaining) > 0);
    if (revived && item.state !== 'unknown') {
      if (!removeNextBottleQueueItem(item.legacyId)) { showNextBottleSaveFailure(); return; }
      const remaining = loadNextBottleQueue();
      setNextBottleView({
        message: `「${item.oldBrand}」は現在キープ中（残量 約${revived.remaining}%）のため、古い次ボトル登録の案内を破棄しました。登録は行っていません。`,
        actions: [remaining.length
          ? { label: '次へ', className: 'primary-button', handler: () => showHeadNextBottle(status) }
          : { label: '閉じる', className: 'primary-button', handler: () => closeNextBottleDialog() }]
      });
      return;
    }
    if (item.state === 'unknown') { showNextBottleUnknown(item); return; }
    showNextBottleChoice(item, note);
  }

  async function presentNextBottleQueue(statusHint = null, { force = false } = {}) {
    if (nextBottlePresenting || nextBottleBusy || nextBottleDeferred) return;
    if (!force && nextBottleHeldPresented) return;
    if (!loadNextBottleQueue().length) return;
    if ($('#feedbackDialog')?.open || $('#pendingOrderDialog')?.open || $('#nextBottleDialog')?.open) return;
    nextBottlePresenting = true;
    nextBottleHeldPresented = true;
    await showHeadNextBottle(statusHint);
    if (!$('#nextBottleDialog')?.open) nextBottlePresenting = false;
  }

  async function refreshShochuKeepStatus(status = window.HidakaSupabase?.getStatus?.() || {}) {
    const requestId = ++shochuKeepRequestId;
    if (status.state === 'checking') {
      shochuKeepMessage(`キープ確認中…・割代 ${yen(KEEP_SHOCHU_FEE.price)}`, 'loading');
      return;
    }
    if (status.authenticated !== true) {
      shochuKeepResult = null;
      shochuKeepMessage(`ログインすると確認できます・割代 ${yen(KEEP_SHOCHU_FEE.price)}`, 'logged-out');
      return;
    }
    if (!window.HidakaSupabase?.readShochuKeepStatus) {
      shochuKeepResult = null;
      shochuKeepMessage('焼酎キープ情報を取得できません。注文機能はそのまま利用できます。', 'error');
      return;
    }
    shochuKeepMessage(`キープ確認中…・割代 ${yen(KEEP_SHOCHU_FEE.price)}`, 'loading');
    try {
      const result = await window.HidakaSupabase.readShochuKeepStatus();
      if (requestId !== shochuKeepRequestId) return;
      renderShochuKeepStatus(result);
      void presentNextBottleQueue(result);
    } catch (error) {
      if (requestId !== shochuKeepRequestId) return;
      shochuKeepResult = null;
      shochuKeepMessage('焼酎キープ情報を取得できません。注文機能はそのまま利用できます。', 'error', friendlyCloudError(error));
    }
  }

  function renderCloudAuthStatus(status) {
    const summary = $('#cloudAuthSummary');
    const counts = $('#cloudDataCounts');
    const loginButton = $('#cloudLoginButton');
    const verifyButton = $('#cloudVerifyButton');
    const logoutButton = $('#cloudLogoutButton');
    if (!summary || !counts || !loginButton || !verifyButton || !logoutButton) return;

    const isChecking = status.state === 'checking' || cloudBusy;
    const isSignedIn = status.authenticated === true;
    if (isChecking) {
      summary.textContent = 'クラウドを確認しています';
      counts.textContent = '完了までそのままお待ちください。';
    } else if (isSignedIn && status.cloudCounts) {
      summary.textContent = status.userEmail ? `ログイン済み：${status.userEmail}` : '同じ利用者としてログイン済み';
      counts.textContent = `連携用データ（バックアップとは別）: メニュー ${status.cloudCounts.menuItems}件・来店履歴 ${status.cloudCounts.visits}件・店舗設定 ${status.cloudCounts.storeSettings}件。`;
    } else if (isSignedIn) {
      summary.textContent = status.userEmail ? `ログイン済み：${status.userEmail}` : 'ログイン済み・読み取りを再確認してください';
      counts.textContent = status.error || 'クラウドデータを読み取れませんでした。';
    } else if (status.state === 'link-sent') {
      summary.textContent = 'ログイン用メールを送信しました';
      counts.textContent = '届いたメールのリンクを押すと、日高オーダーへ戻って読み取り確認を行います。';
    } else if (!status.configured) {
      summary.textContent = 'この端末ではクラウド接続が未設定です';
      counts.textContent = '端末内保存のまま利用できます。';
    } else if (!status.reachable || status.state === 'error') {
      summary.textContent = 'クラウドへ接続できませんでした';
      counts.textContent = '端末内のメニューと履歴には影響ありません。';
    } else {
      summary.textContent = status.label?.startsWith('再ログイン') ? 'もう一度ログインしてください' : '接続済み・未ログイン';
      counts.textContent = 'ログインすると、対象データの件数だけを確認します。';
    }

    loginButton.hidden = isSignedIn;
    loginButton.disabled = isChecking || !status.configured || !status.reachable;
    loginButton.textContent = status.state === 'link-sent' ? 'メールをもう一度送る' : 'クラウドへログイン';
    verifyButton.hidden = !isSignedIn;
    verifyButton.disabled = isChecking;
    logoutButton.hidden = !isSignedIn;
    logoutButton.disabled = isChecking;
    $('#cloudBackupButton').disabled = isChecking || !isSignedIn || !status.manualBackupEnabled;
    $('#cloudRestoreButton').disabled = isChecking || !isSignedIn;
    $('#cloudBackupButton').title = status.manualBackupEnabled ? '' : '手動バックアップの接続設定を有効にする必要があります';
    if (!isSignedIn) {
      $('#cloudBackupTime').textContent = '未確認（ログインが必要です）';
      $('#cloudBackupCounts').textContent = 'ログイン後に確認できます。';
      preparedCloudRestore = null;
    }
  }

  function friendlyCloudError(error) {
    const message = error instanceof Error ? error.message : String(error || '');
    if (/email not confirmed/i.test(message)) return 'メールアドレスの確認がまだ完了していません。';
    if (/otp_expired|token.*expired|expired.*token/i.test(message)) return 'ログインリンクの有効期限が切れています。もう一度メールを送ってください。';
    if (/rate limit|too many requests/i.test(message)) return 'メールの送信回数が多いため、少し待ってからもう一度お試しください。';
    if (/failed to fetch|networkerror/i.test(message)) return '通信できませんでした。接続を確認してもう一度お試しください。';
    return message || 'クラウドを確認できませんでした。';
  }

  function setCloudLoginBusy(busy) {
    emailOtpState.busy=busy;
    const wait=Math.max(0,Math.ceil((emailOtpState.until-Date.now())/1000));
    $('#cloudEmail').disabled=busy||Boolean(emailOtpState.email);
    $('#cloudMagicLink').disabled=busy;
    $('#submitCloudLogin').disabled=busy||wait>0;
    $('#verifyCloudMagicLink').disabled=busy||!emailOtpState.email;
    $('#cancelCloudLogin').disabled=busy;
    $('#changeCloudEmail').disabled=busy;
    $('#submitCloudLogin').textContent=wait?`再送まで${wait}秒`:emailOtpState.email?'コードを再送':'認証コードを送信';
  }
  globalThis.setInterval?.(()=>setCloudLoginBusy(emailOtpState.busy),1000);

  function setCloudLoginMessage(message, success = false) {
    const statusElement = $('#cloudLoginStatus');
    statusElement.textContent = message;
    statusElement.classList.toggle('is-success', success);
  }

  function openCloudLoginDialog() {
    const currentStatus = window.HidakaSupabase?.getStatus?.() || {};
    if (!currentStatus.configured || !currentStatus.reachable) {
      $('#cloudActionStatus').textContent = 'クラウド接続の確認が完了していません。';
      return;
    }
    $('#cloudLoginForm').reset();
    emailOtpState.email='';
    setCloudLoginMessage('');
    setCloudLoginBusy(false);
    $('#cloudLoginDialog').showModal();
    $('#cloudEmail').focus();
  }

  async function submitCloudLogin(event) {
    event.preventDefault();
    if (!window.HidakaSupabase?.sendEmailOtp||emailOtpState.busy||Date.now()<emailOtpState.until) return;
    const email = $('#cloudEmail').value;
    setCloudLoginBusy(true);
    setCloudLoginMessage('ログイン用メールを送信しています。');
    try {
      const nextStatus = await window.HidakaSupabase.sendEmailOtp(email);
      emailOtpState.email=email.trim();emailOtpState.until=Date.now()+60000;
      setCloudLoginMessage('認証コードをメールに送りました。', true);
      $('#cloudActionStatus').textContent = 'ログイン用メールを送信しました。保存先は端末内のままです。';
    } catch (error) {
      if(error?.status===429)emailOtpState.until=Date.now()+60000;setCloudLoginMessage(emailOtpError(error));
    } finally {
      setCloudLoginBusy(false);
    }
  }

  async function verifyCloudMagicLink() {
    if (!window.HidakaSupabase?.verifyEmailOtp||emailOtpState.busy||!emailOtpState.email) return;
    const magicLink = $('#cloudMagicLink').value.trim();
    setCloudLoginBusy(true);
    setCloudLoginMessage('コードを確認しています。');
    try {
      const nextStatus = await window.HidakaSupabase.verifyEmailOtp(emailOtpState.email,magicLink);
      renderSupabaseStatus(nextStatus);
      $('#cloudActionStatus').textContent = 'クラウドへログインし、日高のデータを読み取り確認しました。保存先は端末内のままです。';
      $('#cloudLoginForm').reset();
      $('#cloudLoginDialog').close();
      await refreshCloudBackupInfo();
    } catch (error) {
      if(error?.status===429)emailOtpState.until=Date.now()+60000;setCloudLoginMessage(emailOtpError(error));
    } finally {
      $('#cloudMagicLink').value = '';
      setCloudLoginBusy(false);
    }
  }

  async function verifyCloudRead() {
    if (!window.HidakaSupabase?.verifyRead) return;
    $('#cloudActionStatus').textContent = 'クラウドデータを読み取り確認しています。';
    try {
      const nextStatus = await window.HidakaSupabase.verifyRead();
      renderSupabaseStatus(nextStatus);
      $('#cloudActionStatus').textContent = 'もう一度読み取り確認しました。保存先は端末内のままです。';
      await refreshCloudBackupInfo();
    } catch (error) {
      $('#cloudActionStatus').textContent = friendlyCloudError(error);
      renderSupabaseStatus(window.HidakaSupabase.getStatus());
    }
  }

  async function logoutCloud() {
    if (!window.HidakaSupabase?.signOut) return;
    $('#cloudActionStatus').textContent = 'ログアウトしています。';
    try {
      const nextStatus = await window.HidakaSupabase.signOut();
      renderSupabaseStatus(nextStatus);
      $('#cloudActionStatus').textContent = 'この端末のクラウドログインを解除しました。';
    } catch (error) {
      $('#cloudActionStatus').textContent = friendlyCloudError(error);
    }
  }

  async function initializeSupabaseStatus() {
    if (!window.HidakaSupabase?.initialize) {
      const nextStatus = { state: 'not-configured', label: '未設定（保存は端末）' };
      renderSupabaseStatus(nextStatus);
      await refreshShochuKeepStatus(nextStatus);
      return;
    }
    renderSupabaseStatus({ state: 'checking', label: '確認中（保存は端末）' });
    renderSupabaseStatus(await window.HidakaSupabase.initialize());
  }

  let deferredInstallPrompt = null;

  function setupInstallPrompt() {
    const installButton = $('#installButton');
    if (!installButton) return;

    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true) {
      installButton.hidden = true;
      return;
    }

    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault();
      deferredInstallPrompt = event;
      installButton.hidden = false;
    });

    installButton.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installButton.hidden = true;
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      installButton.hidden = true;
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch(error => {
        console.warn('Service Workerを登録できませんでした。', error);
      });
    });
  }

  async function boot() {
    const [loadedStores, loadedDefault] = await Promise.all([loadDefaultStores(), loadDefaultMenu()]);
    defaultStores = loadedStores;
    defaultMenu = loadedDefault.menu;
    activeDefaultMenuVersion = loadedDefault.version;
    state = loadState();
    init();
    void initializeSupabaseStatus();
    setupInstallPrompt();
    registerServiceWorker();
  }

  boot();
})();

