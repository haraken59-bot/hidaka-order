(() => {
  'use strict';

  const CONFIG_PATH = './config.local.json';
  const CONNECTION_MODE = 'connection-check-only';
  const MANUAL_BACKUP_MODE = 'manual-backup';
  const BACKUP_TABLE = 'hidaka_manual_backups';
  const SESSION_KEY = 'hidaka-order-supabase-session-v1';
  const SESSION_REFRESH_MARGIN_SECONDS = 60;
  let activeConfig = null;
  let initializationPromise = null;
  let status = {
    state: 'idle',
    label: '未確認（保存は端末）',
    configured: false,
    reachable: false,
    authenticated: false,
    userEmail: '',
    storageMode: 'local-only'
  };

  function updateStatus(next) {
    status = { ...status, ...next, storageMode: 'local-only', manualBackupEnabled: activeConfig?.mode === MANUAL_BACKUP_MODE };
    window.dispatchEvent(new CustomEvent('hidaka:supabase-status', { detail: { ...status } }));
    return { ...status };
  }

  function validSupabaseUrl(value) {
    try {
      const url = new URL(String(value || ''));
      return url.protocol === 'https:' && /\.supabase\.co$/i.test(url.hostname);
    } catch {
      return false;
    }
  }

  function validateConfig(raw) {
    if (!raw || raw.enabled !== true) return { enabled: false };
    if (![CONNECTION_MODE, MANUAL_BACKUP_MODE].includes(raw.mode)) throw new Error('未対応のクラウド接続モードです。');
    if (!validSupabaseUrl(raw.supabaseUrl)) throw new Error('Supabase URLが不正です。');
    if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(String(raw.publishableKey || ''))) {
      throw new Error('公開用接続キーが不正です。');
    }
    if (String(raw.appKey || '') !== 'hidaka-order') throw new Error('アプリ識別子が一致しません。');
    if (String(raw.legacyStoreId || '') !== 'hidaka-001') throw new Error('旧店舗IDが一致しません。');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(raw.supabaseStoreId || ''))) {
      throw new Error('Supabase店舗IDが不正です。');
    }
    return {
      enabled: true,
      mode: raw.mode,
      supabaseUrl: String(raw.supabaseUrl).replace(/\/$/, ''),
      publishableKey: String(raw.publishableKey),
      appKey: String(raw.appKey),
      legacyStoreId: String(raw.legacyStoreId),
      supabaseStoreId: String(raw.supabaseStoreId)
    };
  }

  async function loadConfig() {
    const response = await fetch(`${CONFIG_PATH}?v=2`, { cache: 'no-store' });
    if (response.status === 404) return { enabled: false };
    if (!response.ok) throw new Error(`設定ファイルを読み込めません（HTTP ${response.status}）。`);
    return validateConfig(await response.json());
  }

  function normalizeSession(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const accessToken = String(raw.access_token || '');
    const refreshToken = String(raw.refresh_token || '');
    const expiresAt = Number(raw.expires_at || (Date.now() / 1000 + Number(raw.expires_in || 0)));
    if (!accessToken || !refreshToken || !Number.isFinite(expiresAt)) return null;
    return { access_token: accessToken, refresh_token: refreshToken, expires_at: expiresAt };
  }

  function authRedirectUrl() {
    const url = new URL(window.location.href);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('メールリンクを受け取れるURLではありません。');
    url.search = '';
    url.hash = '';
    return url.href;
  }

  function clearAuthRedirect() {
    if (!window.history?.replaceState) return;
    window.history.replaceState(null, document.title, `${window.location.pathname}${window.location.search}`);
  }

  function consumeAuthRedirect() {
    const params = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
    const authError = params.get('error_description') || params.get('error');
    if (authError) {
      clearAuthRedirect();
      throw new Error(authError);
    }
    if (!params.get('access_token') || !params.get('refresh_token')) return null;
    const session = saveSession({
      access_token: params.get('access_token'),
      refresh_token: params.get('refresh_token'),
      expires_in: params.get('expires_in'),
      expires_at: params.get('expires_at')
    });
    clearAuthRedirect();
    return session;
  }

  function loadSession() {
    try {
      return normalizeSession(JSON.parse(localStorage.getItem(SESSION_KEY)));
    } catch {
      return null;
    }
  }

  function saveSession(session) {
    const normalized = normalizeSession(session);
    if (!normalized) throw new Error('ログイン情報を確認できませんでした。');
    localStorage.setItem(SESSION_KEY, JSON.stringify(normalized));
    return normalized;
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  async function responseError(response, fallback) {
    try {
      const body = await response.json();
      return new Error(String(body.error_description || body.msg || body.message || body.error || fallback));
    } catch {
      return new Error(fallback);
    }
  }

  function requireConfig() {
    if (!activeConfig?.enabled) throw new Error('クラウド接続がまだ設定されていません。');
    return activeConfig;
  }

  async function refreshSession(session) {
    const config = requireConfig();
    const response = await fetch(`${config.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        apikey: config.publishableKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    });
    if (!response.ok) throw await responseError(response, 'ログインの有効期限を更新できませんでした。');
    return saveSession(await response.json());
  }

  async function getFreshSession() {
    const session = loadSession();
    if (!session) return null;
    if (session.expires_at > Date.now() / 1000 + SESSION_REFRESH_MARGIN_SECONDS) return session;
    return refreshSession(session);
  }

  function countFromResponse(response) {
    const contentRange = response.headers.get('content-range') || '';
    const total = Number(contentRange.split('/').pop());
    if (!Number.isFinite(total)) throw new Error('クラウドの件数を確認できませんでした。');
    return total;
  }

  async function authenticatedFetch(path, session, options = {}) {
    const config = requireConfig();
    const response = await fetch(`${config.supabaseUrl}${path}`, {
      ...options,
      cache: 'no-store',
      headers: {
        apikey: config.publishableKey,
        Authorization: `Bearer ${session.access_token}`,
        ...(options.headers || {})
      }
    });
    if (!response.ok) {
      const error = await responseError(response, `クラウドデータを処理できません（HTTP ${response.status}）。`);
      error.status = response.status;
      throw error;
    }
    return response;
  }

  async function countRows(table, filters, session) {
    const query = new URLSearchParams({ select: 'id', ...filters });
    const response = await authenticatedFetch(`/rest/v1/${table}?${query}`, session, {
      method: 'GET',
      headers: { Prefer: 'count=exact', Range: '0-0', 'Range-Unit': 'items' }
    });
    return countFromResponse(response);
  }

  async function readAuthenticatedUser(session) {
    const response = await authenticatedFetch('/auth/v1/user', session, { method: 'GET' });
    const user = await response.json();
    return { id: String(user?.id || ''), email: String(user?.email || '') };
  }

  async function verifyStoreLink(session) {
    const config = requireConfig();
    const query = new URLSearchParams({
      select: 'store_id',
      app_key: `eq.${config.appKey}`,
      legacy_store_id: `eq.${config.legacyStoreId}`,
      store_id: `eq.${config.supabaseStoreId}`,
      limit: '1'
    });
    const response = await authenticatedFetch(`/rest/v1/app_store_links?${query}`, session, { method: 'GET' });
    const rows = await response.json();
    return Array.isArray(rows) && rows.length === 1;
  }

  async function readCloudCounts(session) {
    const config = requireConfig();
    if (!await verifyStoreLink(session)) throw new Error('このログインでは、やきとり ひだかのデータを確認できません。');
    const storeFilter = { store_id: `eq.${config.supabaseStoreId}` };
    const [menuItems, visits, storeSettings] = await Promise.all([
      countRows('menu_items', { ...storeFilter, deleted_at: 'is.null' }, session),
      countRows('visits', { ...storeFilter, deleted_at: 'is.null' }, session),
      countRows('store_settings', storeFilter, session)
    ]);
    return { menuItems, visits, storeSettings };
  }

  function validUuid(value) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || ''));
  }

  function normalizedDate(value) {
    const text = String(value || '');
    if (!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(text) || !Number.isFinite(Date.parse(text))) return '';
    return text.slice(0, 10);
  }

  function normalizeShochuBottle(row, expectedStoreId) {
    if (!row || !validUuid(row.id) || row.store_id !== expectedStoreId || row.status !== 'active') {
      throw new Error('焼酎キープ情報の店舗または状態を確認できません。');
    }
    const brand = String(row.brand || '').trim();
    const remaining = Number(row.current_remaining);
    const keptAt = normalizedDate(row.kept_at);
    if (!brand || !Number.isInteger(remaining) || remaining <= 0 || remaining > 100 || !keptAt) {
      throw new Error('焼酎キープ情報の内容を確認できません。');
    }
    return { id: row.id, storeId: row.store_id, brand, remaining, keptAt, status: row.status };
  }

  // 焼酎キープ帖の既存RPCとテーブルを参照する。
  async function readShochuKeepStatus() {
    const config = requireConfig();
    const session = await getFreshSession();
    if (!session) throw new Error('先にクラウドへログインしてください。');
    const user = await readAuthenticatedUser(session);
    if (!user.id || !await verifyStoreLink(session)) throw new Error('このログインでは、やきとり ひだかのデータを確認できません。');

    const storeQuery = new URLSearchParams({ select: 'id,name', id: `eq.${config.supabaseStoreId}`, limit: '1' });
    const bottleQuery = new URLSearchParams({
      select: 'id,store_id,brand,current_remaining,kept_at,status',
      store_id: `eq.${config.supabaseStoreId}`,
      status: 'eq.active',
      current_remaining: 'gt.0',
      order: 'kept_at.desc'
    });
    const [storeResponse, referenceResponse, bottleResponse] = await Promise.all([
      authenticatedFetch(`/rest/v1/stores?${storeQuery}`, session, { method: 'GET' }),
      authenticatedFetch('/rest/v1/rpc/get_shochu_keep_reference', session, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_include_finished: false })
      }),
      authenticatedFetch(`/rest/v1/bottles?${bottleQuery}`, session, { method: 'GET' })
    ]);
    const [stores, referenceRows, bottleRows] = await Promise.all([
      storeResponse.json(),
      referenceResponse.json(),
      bottleResponse.json()
    ]);
    assertActiveSession(session);
    if (!Array.isArray(stores) || stores.length !== 1 || stores[0].id !== config.supabaseStoreId || !String(stores[0].name || '').trim()) {
      throw new Error('焼酎キープ帖の店舗情報を確認できません。');
    }
    if (!Array.isArray(referenceRows) || !Array.isArray(bottleRows)) throw new Error('焼酎キープ情報の応答が不正です。');

    const references = new Map(referenceRows
      .filter(row => row?.store_id === config.supabaseStoreId)
      .map(row => [row.bottle_id, row]));
    const bottles = bottleRows.map(row => normalizeShochuBottle(row, config.supabaseStoreId));
    for (const bottle of bottles) {
      const reference = references.get(bottle.id);
      if (!reference || reference.status !== 'active' || String(reference.brand || '').trim() !== bottle.brand
        || Number(reference.remaining_percent) !== bottle.remaining) {
        throw new Error('焼酎キープ帖の参照結果と現在ボトルが一致しません。もう一度お試しください。');
      }
    }
    if (references.size !== bottles.length) {
      throw new Error('焼酎キープ帖の参照結果が更新中です。もう一度お試しください。');
    }
    bottles.sort((left, right) => right.keptAt.localeCompare(left.keptAt) || left.brand.localeCompare(right.brand, 'ja'));
    return { userId: user.id, storeId: config.supabaseStoreId, storeName: String(stores[0].name).trim(), bottles };
  }

  function normalizeHarakenNaviContext(raw, expectedStoreId) {
    const result = Array.isArray(raw) && raw.length === 1 ? raw[0] : raw;
    if (!result || Number(result.schema_version) !== 1 || !result.store || result.store.id !== expectedStoreId) {
      throw new Error('ハラケンナビ参照データの店舗または形式を確認できません。');
    }
    if (!['manual_backup', 'normalized_tables'].includes(result.data_source)
      || !Array.isArray(result.current_menu) || !Array.isArray(result.recent_orders)
      || !result.order_summary || typeof result.order_summary !== 'object'
      || !result.bottle_status || typeof result.bottle_status !== 'object'
      || !Array.isArray(result.bottle_status.bottles)) {
      throw new Error('ハラケンナビ参照データの内容を確認できません。');
    }
    return result;
  }

  // 将来のハラケンナビ接続用。本人限定RPCを読み取るだけで、端末・クラウドとも変更しない。
  async function readHarakenNaviContext({ recentLimit = 5 } = {}) {
    const config = requireConfig();
    const limit = Number(recentLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 20) throw new Error('取得する履歴件数は1〜20件で指定してください。');
    const session = await getFreshSession();
    if (!session) throw new Error('先にクラウドへログインしてください。');
    const user = await readAuthenticatedUser(session);
    if (!user.id || !await verifyStoreLink(session)) throw new Error('このログインでは、やきとり ひだかのデータを確認できません。');
    const response = await authenticatedFetch('/rest/v1/rpc/get_hidaka_ai_context', session, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_app_key: config.appKey,
        p_legacy_store_id: config.legacyStoreId,
        p_recent_limit: limit
      })
    });
    const result = normalizeHarakenNaviContext(await response.json(), config.supabaseStoreId);
    assertActiveSession(session);
    return result;
  }

  async function saveOrderHistory(record, expectedOwnerId = '') {
    const config = requireConfig();
    if (record?.local_store_id !== config.legacyStoreId) throw new Error('注文履歴の店舗が接続先と一致しません。');
    const session = await getFreshSession();
    if (!session) throw new Error('クラウドへログインしてください。');
    const user = await readAuthenticatedUser(session);
    if (!user.id || (expectedOwnerId && expectedOwnerId !== user.id)) throw new Error('履歴を保存したアカウントでログインしてください。');
    if (!await verifyStoreLink(session)) throw new Error('店舗の対応を確認できません。');
    assertActiveSession(session);
    const rpc = ['edit', 'delete', 'import'].includes(record.operation) ? 'manage_hidaka_order_history' : 'save_hidaka_order_history';
    const response = await authenticatedFetch(`/rest/v1/rpc/${rpc}`, session, {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_order: record, p_app_key: config.appKey, p_legacy_store_id: config.legacyStoreId })
    });
    const result = await response.json();
    if (result?.user_id !== user.id || result?.id !== record.id) throw new Error('クラウド保存結果を確認できません。');
    assertActiveSession(session);
    return result;
  }

  async function readOrderHistory(localStoreId) {
    const config = requireConfig();
    if (localStoreId !== config.legacyStoreId) throw new Error('現在の店舗はクラウド接続先と一致しません。');
    const session = await getFreshSession();
    if (!session) throw new Error('クラウドへログインしてください。');
    const user = await readAuthenticatedUser(session);
    if (!user.id || !await verifyStoreLink(session)) throw new Error('本人・店舗の対応を確認できません。');
    const records = [];
    for (let offset = 0; ; offset += 100) {
      assertActiveSession(session);
      const query = new URLSearchParams({ select: 'id,order_history_id,user_id,store_id,visited_at,recorded_at,total_amount,order_snapshot,deleted_at', user_id: `eq.${user.id}`, store_id: `eq.${config.supabaseStoreId}`, deleted_at: 'is.null', order: 'visited_at.desc,id.asc', limit: '100', offset: String(offset) });
      const response = await authenticatedFetch(`/rest/v1/visits?${query}`, session, { method: 'GET', signal: AbortSignal.timeout(15000) });
      const rows = await response.json();
      if (!Array.isArray(rows) || rows.some(row => row.user_id !== user.id || row.store_id !== config.supabaseStoreId)) throw new Error('履歴の本人・店舗が一致しません。');
      records.push(...rows.filter(row => row.deleted_at === null));
      if (rows.length < 100) break;
    }
    assertActiveSession(session);
    const finalUser = await readAuthenticatedUser(session);
    if (finalUser.id !== user.id) throw new Error('取得中に利用者が変わりました。');
    return { user_id: user.id, records };
  }

  async function readHistoryInventory(ids) {
    const config = requireConfig();
    const session = await getFreshSession();
    if (!session) throw new Error('クラウドへログインしてください。');
    const user = await readAuthenticatedUser(session);
    if (!await verifyStoreLink(session)) throw new Error('店舗の対応を確認できません。');
    const records = [];
    for (let offset = 0; offset < ids.length; offset += 100) {
      assertActiveSession(session);
      const response = await authenticatedFetch('/rest/v1/rpc/list_hidaka_order_history', session, {
        method: 'POST', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_ids: ids.slice(offset, offset + 100), p_app_key: config.appKey, p_legacy_store_id: config.legacyStoreId })
      });
      const result = await response.json();
      if (result?.user_id !== user.id || !Array.isArray(result.records)) throw new Error('クラウド履歴一覧を確認できません。');
      records.push(...result.records);
    }
    assertActiveSession(session);
    return { user_id: user.id, records };
  }

  function todayLocalDate() {
    return new Intl.DateTimeFormat('sv-SE').format(new Date());
  }

  async function updateShochuKeepRemaining(bottleId, newRemaining) {
    const config = requireConfig();
    const session = await getFreshSession();
    if (!session) throw new Error('先にクラウドへログインしてください。');
    const normalizedBottleId = String(bottleId || '');
    const remaining = Number(newRemaining);
    if (!validUuid(normalizedBottleId)) throw new Error('更新するボトルを確認できません。');
    if (!Number.isInteger(remaining) || remaining < 0 || remaining > 100) throw new Error('残量は0〜100%で指定してください。');
    const user = await readAuthenticatedUser(session);
    if (!user.id || !await verifyStoreLink(session)) throw new Error('このログインでは、やきとり ひだかのデータを確認できません。');

    const bottleQuery = new URLSearchParams({
      select: 'id,store_id,current_remaining,status',
      id: `eq.${normalizedBottleId}`,
      store_id: `eq.${config.supabaseStoreId}`,
      status: 'eq.active',
      limit: '1'
    });
    const bottleResponse = await authenticatedFetch(`/rest/v1/bottles?${bottleQuery}`, session, { method: 'GET' });
    const bottleRows = await bottleResponse.json();
    assertActiveSession(session);
    if (!Array.isArray(bottleRows) || bottleRows.length !== 1 || bottleRows[0].id !== normalizedBottleId) {
      throw new Error('現在使用中のボトルを確認できません。情報を再読み込みしてください。');
    }
    if (Number(bottleRows[0].current_remaining) === remaining) return readShochuKeepStatus();

    await authenticatedFetch('/rest/v1/rpc/update_bottle_remaining', session, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_bottle_id: normalizedBottleId,
        p_new_remaining: remaining,
        p_notes: '日高オーダーから更新',
        p_image_path: null,
        p_visited_on: todayLocalDate()
      })
    });
    assertActiveSession(session);
    const refreshed = await readShochuKeepStatus();
    if (remaining > 0 && !refreshed.bottles.some(bottle => bottle.id === normalizedBottleId && bottle.remaining === remaining)) {
      throw new Error('保存後の残量を確認できませんでした。もう一度情報を確認してください。');
    }
    if (remaining === 0 && refreshed.bottles.some(bottle => bottle.id === normalizedBottleId)) {
      throw new Error('飲み切り後の状態を確認できませんでした。もう一度情報を確認してください。');
    }
    return refreshed;
  }


  function normalizeBrandName(value) {
    return String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ');
  }

  // Ver.35.3準拠: 同一店舗（この経路では店舗固定）・同一銘柄・残量ありのみ重複候補。
  function nextBottleDuplicateCandidates(bottles, brand) {
    const name = normalizeBrandName(brand);
    if (!name || !Array.isArray(bottles)) return [];
    return bottles.filter(bottle => bottle
      && normalizeBrandName(bottle.brand) === name
      && Number(bottle.remaining) > 0);
  }

  function nextBottleCandidateSignature(candidates, brand) {
    const rows = (candidates || []).map(bottle => `${bottle.id}:${Number(bottle.remaining)}`).sort();
    return [normalizeBrandName(brand), ...rows].join('\u0000');
  }

  async function previewNextShochuBottle(brand) {
    const name = normalizeBrandName(brand);
    if (!name) throw new Error('銘柄を入力してください。');
    const status = await readShochuKeepStatus();
    const candidates = nextBottleDuplicateCandidates(status.bottles, name);
    return { brand: name, candidates, signature: nextBottleCandidateSignature(candidates, name), status };
  }

  // HD-A: DB変更なしの直接insert。legacy_idはキュー項目ごとに固定し、
  // 再試行時は必ず既存行を先に検索して二重登録を防ぐ。結果不明時は
  // error.resultUnknown=true を付け、呼び出し側は安易に再送信しない。
  const nextBottleInFlight = new Map();
  function createNextShochuBottle(brand, legacyId, expectedSignature = null, expectedOwnerId = '', expectedStoreId = '') {
    const key = String(legacyId || '');
    if (nextBottleInFlight.has(key)) return nextBottleInFlight.get(key);
    const promise = createNextShochuBottleOnce(brand, legacyId, expectedSignature, expectedOwnerId, expectedStoreId)
      .finally(() => { nextBottleInFlight.delete(key); });
    nextBottleInFlight.set(key, promise);
    return promise;
  }

  function nextBottleUnknownError(message, cause) {
    const error = new Error(message);
    error.resultUnknown = true;
    if (cause) error.cause = cause;
    return error;
  }

  // HD-A v02: 登録済み確認は読み取り専用経路に分離する。この経路からは
  // insertへ進まない。確認できない場合は結果不明として保留し、未登録とは
  // 判断しない（HTTPエラーも同様）。
  async function lookupNextBottleRegistration(name, legacyId, config, session, user) {
    const existingQuery = new URLSearchParams({
      select: 'id,user_id,store_id,brand,volume_ml,current_remaining,kept_at,status,legacy_id',
      legacy_id: `eq.${legacyId}`,
      user_id: `eq.${user.id}`,
      store_id: `eq.${config.supabaseStoreId}`,
      limit: '2'
    });
    let existingRows;
    try {
      const existingResponse = await authenticatedFetch(`/rest/v1/bottles?${existingQuery}`, session, { method: 'GET' });
      existingRows = await existingResponse.json();
    } catch (error) {
      throw nextBottleUnknownError('登録済みかどうかを確認できませんでした。再送信せず保留してください。', error);
    }
    assertActiveSession(session);
    if (!Array.isArray(existingRows) || existingRows.length > 1) {
      throw nextBottleUnknownError('登録済みボトルの確認結果が不正です。再送信せず保留してください。');
    }
    if (existingRows.length === 0) return { state: 'not_registered', legacyId, brand: name };
    const row = existingRows[0];
    if (!validUuid(row.id) || row.legacy_id !== legacyId || row.user_id !== user.id
      || row.store_id !== config.supabaseStoreId
      || normalizeBrandName(row.brand) !== name || row.status !== 'active'
      || Number(row.current_remaining) !== 100) {
      throw nextBottleUnknownError('同じ登録識別子のボトルが想定と異なります。追加登録は行わず保留してください。');
    }
    let refreshed;
    try {
      refreshed = await readShochuKeepStatus();
    } catch (error) {
      throw nextBottleUnknownError('登録済みボトルを一覧で確認できませんでした。再送信せず保留してください。', error);
    }
    if (refreshed.userId !== user.id || refreshed.storeId !== config.supabaseStoreId
      || !refreshed.bottles.some(bottle => bottle.id === row.id)) {
      throw nextBottleUnknownError('登録済みボトルを一覧で確認できませんでした。再送信せず保留してください。');
    }
    return { state: 'registered', alreadyExists: true, bottleId: row.id, legacyId, brand: name, refreshed };
  }

  async function nextBottleContext(expectedOwnerId, expectedStoreId) {
    const config = requireConfig();
    if (!expectedOwnerId || !expectedStoreId) {
      const error = new Error('次ボトル案内の所有者・店舗を確認できないため、登録を停止しました。');
      error.code = 'owner_store_missing';
      throw error;
    }
    if (expectedStoreId !== config.supabaseStoreId) {
      const error = new Error('次ボトル案内の店舗が現在の店舗と異なるため、登録を停止しました。');
      error.code = 'owner_store_mismatch';
      throw error;
    }
    const session = await getFreshSession();
    if (!session) throw new Error('先にクラウドへログインしてください。');
    const user = await readAuthenticatedUser(session);
    if (!user.id || !await verifyStoreLink(session)) throw new Error('このログインでは、やきとり ひだかのデータを確認できません。');
    if (user.id !== expectedOwnerId) {
      const error = new Error('次ボトル案内の所有者が現在のログインと異なるため、登録を停止しました。');
      error.code = 'owner_store_mismatch';
      throw error;
    }
    assertActiveSession(session);
    return { config, session, user };
  }

  // 読み取り専用: 登録済みかだけを返し、未登録でもinsertしない。
  async function confirmNextShochuBottleRegistration(brand, legacyId, expectedOwnerId, expectedStoreId) {
    const name = normalizeBrandName(brand);
    if (!name) throw new Error('銘柄を入力してください。');
    if (!validUuid(legacyId)) throw new Error('次ボトルの登録識別子を確認できません。');
    const { config, session, user } = await nextBottleContext(expectedOwnerId, expectedStoreId);
    const result = await lookupNextBottleRegistration(name, legacyId, config, session, user);
    // HD-A v03: 読み取り結果0件だけでは未登録を確定しない。確認経路では
    // unconfirmedとして返し、呼び出し側は再送信へ移行せず保留を続ける。
    if (result.state === 'not_registered') return { state: 'unconfirmed', legacyId, brand: name };
    return result;
  }

  async function createNextShochuBottleOnce(brand, legacyId, expectedSignature = null, expectedOwnerId = '', expectedStoreId = '') {
    const name = normalizeBrandName(brand);
    if (!name) throw new Error('銘柄を入力してください。');
    if (!validUuid(legacyId)) throw new Error('次ボトルの登録識別子を確認できません。');
    // HD-A v03: insert開始前の失敗は insertNotAttempted を付け、呼び出し側が
    // 処理中状態を安全に戻せるようにする。insert開始後は付けない。
    let config; let session; let user; let preview;
    try {
      ({ config, session, user } = await nextBottleContext(expectedOwnerId, expectedStoreId));
      const existing = await lookupNextBottleRegistration(name, legacyId, config, session, user);
      if (existing.state === 'registered') return existing;
      // 保存直前に最新一覧で重複候補を再照合する（確認時と変われば登録しない）。
      preview = await previewNextShochuBottle(name);
      if (expectedSignature !== null && preview.signature !== expectedSignature) {
        const error = new Error('重複候補が変わりました。もう一度確認してください。');
        error.code = 'duplicate_changed';
        error.candidates = preview.candidates;
        error.signature = preview.signature;
        throw error;
      }
      assertActiveSession(session);
    } catch (error) {
      if (error && typeof error === 'object') error.insertNotAttempted = true;
      throw error;
    }

    let insertedRows;
    try {
      const response = await authenticatedFetch('/rest/v1/bottles', session, {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({
          user_id: user.id,
          store_id: config.supabaseStoreId,
          brand: name,
          volume_ml: 900,
          current_remaining: 100,
          kept_at: todayLocalDate(),
          status: 'active',
          notes: '',
          legacy_id: legacyId,
          last_updated_at: new Date().toISOString()
        })
      });
      insertedRows = await response.json();
    } catch (error) {
      // HD-A v02: HTTPエラー応答でも、サーバー側で登録が成立した可能性を
      // 一律には否定できないため未登録と判断しない。結果不明として保留し、
      // 読み取り専用の登録済み確認でのみ確定させる。再送信はしない。
      throw nextBottleUnknownError('登録結果を確認できませんでした。安易に再送信せず、登録済みか確認してください。', error);
    }
    try { assertActiveSession(session); } catch (error) {
      throw nextBottleUnknownError('登録結果を確認できませんでした。安易に再送信せず、登録済みか確認してください。', error);
    }
    const row = Array.isArray(insertedRows) && insertedRows.length === 1 ? insertedRows[0] : null;
    if (!row || !validUuid(row.id) || row.legacy_id !== legacyId
      || row.store_id !== config.supabaseStoreId
      || (row.user_id !== undefined && row.user_id !== user.id)
      || normalizeBrandName(row.brand) !== name
      || Number(row.current_remaining) !== 100 || row.status !== 'active') {
      const error = new Error('登録結果を確認できませんでした。安易に再送信せず、登録済みか確認してください。');
      error.resultUnknown = true;
      throw error;
    }
    let refreshed;
    try {
      refreshed = await readShochuKeepStatus();
    } catch (error) {
      const unknown = new Error('登録後の確認ができませんでした。安易に再送信せず、登録済みか確認してください。');
      unknown.resultUnknown = true;
      unknown.cause = error;
      throw unknown;
    }
    if (!refreshed.bottles.some(bottle => bottle.id === row.id && bottle.remaining === 100)) {
      const error = new Error('登録したボトルを一覧で確認できませんでした。安易に再送信せず、登録済みか確認してください。');
      error.resultUnknown = true;
      throw error;
    }
    return { alreadyExists: false, bottleId: row.id, legacyId, brand: name, refreshed };
  }

  function assertActiveSession(session) {
    if (loadSession()?.access_token !== session.access_token) throw new Error('ログイン状態が変わりました。もう一度操作してください。');
  }

  async function backupContext() {
    const config = requireConfig();
    const session = await getFreshSession();
    if (!session) throw new Error('先にクラウドへログインしてください。');
    const user = await readAuthenticatedUser(session);
    if (!user.id || !await verifyStoreLink(session)) throw new Error('このログインでは、やきとり ひだかのデータを確認できません。');
    assertActiveSession(session);
    return { config, session, user };
  }

  async function backupFetch(path, session, options) {
    try {
      return await authenticatedFetch(path, session, options);
    } catch (error) {
      if (/PGRST205|42P01|could not find the table.*hidaka_manual_backups|relation .*hidaka_manual_backups.*does not exist/i.test(error.message)) {
        throw new Error('クラウドのバックアップ保存先が未設定です。専用テーブルの設定後にご利用ください。端末データは変更していません。');
      }
      throw error;
    }
  }

  function validateBackupRow(row, { config, user }, includePayload) {
    if (!row || row.user_id !== user.id || row.app_key !== config.appKey || row.store_id !== config.supabaseStoreId
      || !/^[0-9a-f-]{36}$/i.test(row.backup_id || '') || !Number.isFinite(Date.parse(row.updated_at))) {
      throw new Error('クラウドバックアップの所有者または日時を確認できません。');
    }
    for (const key of ['menu_count', 'initial_menu_count', 'history_count', 'store_count', 'stock_count']) {
      if (!Number.isInteger(row[key]) || row[key] < 0) throw new Error('クラウドバックアップの件数が不正です。');
    }
    if (includePayload) {
      const data = row.payload?.data;
      if (row.payload?.format !== 'hidaka-order-full-backup' || row.payload.schemaVersion !== 6 || !data
        || !Array.isArray(data.menu) || !Array.isArray(data.initialMenu) || !Array.isArray(data.history)
        || !Array.isArray(data.stores) || !Array.isArray(data.outOfStock?.ids)
        || data.menu.length !== row.menu_count || data.initialMenu.length !== row.initial_menu_count
        || data.history.length !== row.history_count || data.stores.length !== row.store_count
        || data.outOfStock.ids.length !== row.stock_count) throw new Error('クラウドバックアップの内容と件数が一致しません。');
    }
    return row;
  }

  const BACKUP_METADATA = 'user_id,app_key,store_id,backup_id,updated_at,menu_count,initial_menu_count,history_count,store_count,stock_count';
  async function readManualBackup(includePayload = false) {
    const context = await backupContext();
    const { config, session, user } = context;
    const query = new URLSearchParams({ select: BACKUP_METADATA + (includePayload ? ',payload' : ''), user_id: `eq.${user.id}`, app_key: `eq.${config.appKey}`, store_id: `eq.${config.supabaseStoreId}`, limit: '1' });
    const response = await backupFetch(`/rest/v1/${BACKUP_TABLE}?${query}`, session, { method: 'GET' });
    const rows = await response.json();
    assertActiveSession(session);
    if (!Array.isArray(rows) || rows.length > 1) throw new Error('バックアップの応答が不正です。');
    return rows.length ? validateBackupRow(rows[0], context, includePayload) : null;
  }

  // 呼び出し元は「クラウドへバックアップ」クリック時のみ。再送キューは持たない。
  async function saveManualBackup(payload) {
    if (requireConfig().mode !== MANUAL_BACKUP_MODE) throw new Error('手動バックアップの接続設定がまだ有効になっていません。');
    const frozenPayload = JSON.parse(JSON.stringify(payload));
    if (frozenPayload?.format !== 'hidaka-order-full-backup' || frozenPayload.schemaVersion !== 6
      || !Array.isArray(frozenPayload.data?.menu) || !Array.isArray(frozenPayload.data?.history)) throw new Error('完全バックアップの形式を確認できません。');
    if (new TextEncoder().encode(JSON.stringify(frozenPayload)).length > 8 * 1024 * 1024) throw new Error('バックアップが大きすぎます（上限8MB）。端末JSONバックアップをご利用ください。');
    const context = await backupContext();
    const { config, session, user } = context;
    const backupId = crypto.randomUUID();
    const query = new URLSearchParams({ on_conflict: 'user_id,app_key,store_id', select: BACKUP_METADATA });
    const response = await backupFetch(`/rest/v1/${BACKUP_TABLE}?${query}`, session, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({ user_id: user.id, app_key: config.appKey, store_id: config.supabaseStoreId, backup_id: backupId, payload: frozenPayload })
    });
    const rows = await response.json();
    assertActiveSession(session);
    if (!Array.isArray(rows) || rows.length !== 1 || rows[0].backup_id !== backupId) throw new Error('保存結果を確認できません。件数確認で最新バックアップを確認してください。');
    return validateBackupRow(rows[0], context, false);
  }

  async function confirmBackupOwner(userId) {
    const { user } = await backupContext();
    if (user.id !== userId) throw new Error('確認画面を開いた時と利用者が異なります。もう一度復元を選んでください。');
  }

  async function verifyRead() {
    const session = await getFreshSession();
    if (!session) throw new Error('先にクラウドへログインしてください。');
    updateStatus({ state: 'checking', label: 'クラウド読取確認中（保存は端末）', authenticated: true });
    let userEmail = '';
    try {
      const user = await readAuthenticatedUser(session);
      userEmail = user.email;
      const cloudCounts = await readCloudCounts(session);
      return updateStatus({
        state: 'signed-in',
        label: 'ログイン・読取確認済み（保存は端末）',
        configured: true,
        reachable: true,
        authenticated: true,
        userEmail,
        cloudCounts,
        error: ''
      });
    } catch (error) {
      const nextError = Object.assign(error instanceof Error ? error : new Error(String(error)), { signedIn: true });
      updateStatus({
        state: 'read-error',
        label: 'ログイン済み・読取未確認（保存は端末）',
        authenticated: true,
        userEmail,
        error: nextError.message
      });
      throw nextError;
    }
  }

  async function sendMagicLink(email) {
    const config = requireConfig();
    const normalizedEmail = String(email || '').trim();
    if (!normalizedEmail) throw new Error('メールアドレスを入力してください。');
    updateStatus({ state: 'checking', label: 'ログイン用メール送信中（保存は端末）', authenticated: false, error: '' });
    const redirectTo = authRedirectUrl();
    const response = await fetch(`${config.supabaseUrl}/auth/v1/otp?redirect_to=${encodeURIComponent(redirectTo)}`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        apikey: config.publishableKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email: normalizedEmail, create_user: false })
    });
    if (!response.ok) {
      const error = await responseError(response, 'ログイン用メールを送信できませんでした。');
      updateStatus({ state: 'auth-error', label: '未ログイン（保存は端末）', authenticated: false, userEmail: '', error: error.message });
      throw error;
    }
    return updateStatus({
      state: 'link-sent',
      label: 'ログイン用メール送信済み（保存は端末）',
      configured: true,
      reachable: true,
      authenticated: false,
      userEmail: '',
      loginEmailSent: true,
      error: ''
    });
  }

  function parseMagicLink(value) {
    const config = requireConfig();
    let url;
    try {
      url = new URL(String(value || '').trim());
    } catch {
      throw new Error('メールに届いたログインリンクを貼り付けてください。');
    }
    if (url.origin !== config.supabaseUrl || url.pathname !== '/auth/v1/verify') {
      throw new Error('この日高オーダー用のログインリンクではありません。');
    }
    const tokenHash = String(url.searchParams.get('token') || '');
    const type = String(url.searchParams.get('type') || '');
    if (!tokenHash || type !== 'magiclink') throw new Error('ログインリンクの内容を確認できません。');
    return { tokenHash, type };
  }

  async function verifyMagicLink(value) {
    const config = requireConfig();
    const { tokenHash, type } = parseMagicLink(value);
    updateStatus({ state: 'checking', label: 'ログイン確認中（保存は端末）', authenticated: false, error: '' });
    const response = await fetch(`${config.supabaseUrl}/auth/v1/verify`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        apikey: config.publishableKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ token_hash: tokenHash, type })
    });
    if (!response.ok) {
      clearSession();
      const error = await responseError(response, 'ログインリンクを確認できませんでした。');
      updateStatus({ state: 'auth-error', label: '未ログイン（保存は端末）', authenticated: false, userEmail: '', error: error.message });
      throw error;
    }
    saveSession(await response.json());
    try {
      return await verifyRead();
    } catch (error) {
      clearSession();
      updateStatus({ state: 'auth-error', label: '対象データ未確認（保存は端末）', authenticated: false, userEmail: '', cloudCounts: null, error: error.message });
      throw error;
    }
  }

  async function emailOtpRequest(path, body) {
    const config=requireConfig(); let response;
    try { response=await fetch(config.supabaseUrl+path,{method:'POST',cache:'no-store',headers:{apikey:config.publishableKey,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)}); }
    catch { throw new Error('認証通信に失敗しました。'); }
    if(!response.ok){let code;try{code=(await response.json()).error_code;}catch{}const error=new Error('認証できませんでした。');error.status=response.status;error.code=code==='otp_expired'?'otp_expired':undefined;throw error;}
    try{return await response.json();}catch{throw new Error('認証結果を確認できませんでした。');}
  }
  async function sendEmailOtp(email){return emailOtpRequest('/auth/v1/otp',{email:String(email).trim(),create_user:false});}
  async function verifyEmailOtp(email,token){
    if(!/^\d{6,10}$/.test(token))throw new Error('認証コードが正しくありません。');
    const session=await emailOtpRequest('/auth/v1/verify',{email,token,type:'email'});
    if(session?.user?.is_anonymous!==false||session?.user?.role!=='authenticated')throw new Error('本人認証を確認できませんでした。');
    saveSession(session);
    return verifyRead();
  }

  async function signOut() {
    const config = requireConfig();
    const session = loadSession();
    try {
      if (session) {
        await fetch(`${config.supabaseUrl}/auth/v1/logout?scope=local`, {
          method: 'POST',
          cache: 'no-store',
          headers: {
            apikey: config.publishableKey,
            Authorization: `Bearer ${session.access_token}`
          }
        });
      }
    } finally {
      clearSession();
    }
    return updateStatus({
      state: 'ready',
      label: '接続確認済み・未ログイン（保存は端末）',
      authenticated: false,
      userEmail: '',
      cloudCounts: null,
      error: ''
    });
  }

  async function initializeOnce() {
    updateStatus({ state: 'checking', label: '確認中（保存は端末）' });
    try {
      const config = await loadConfig();
      activeConfig = config.enabled ? config : null;
      if (!config.enabled) {
        return updateStatus({
          state: 'not-configured',
          label: '未設定（保存は端末）',
          configured: false,
          reachable: false,
          authenticated: false,
          userEmail: ''
        });
      }

      const response = await fetch(`${config.supabaseUrl}/auth/v1/health`, {
        method: 'GET',
        cache: 'no-store',
        headers: { apikey: config.publishableKey }
      });
      if (!response.ok) throw new Error(`接続確認に失敗しました（HTTP ${response.status}）。`);

      const readyStatus = {
        state: 'ready',
        label: '接続確認済み・未ログイン（保存は端末）',
        configured: true,
        reachable: true,
        authenticated: false,
        userEmail: '',
        projectHost: new URL(config.supabaseUrl).hostname,
        appKey: config.appKey,
        legacyStoreId: config.legacyStoreId,
        supabaseStoreId: config.supabaseStoreId,
        cloudCounts: null,
        error: ''
      };
      updateStatus(readyStatus);
      let session;
      try {
        session = consumeAuthRedirect() || loadSession();
      } catch (error) {
        clearSession();
        return updateStatus({ ...readyStatus, state: 'auth-error', label: 'ログインリンクを確認できません（保存は端末）', error: error.message });
      }
      if (!session) return { ...status };

      try {
        return await verifyRead();
      } catch (error) {
        console.warn('前回のクラウドログインを復元できませんでした。', error);
        clearSession();
        return updateStatus({ ...readyStatus, label: '再ログインが必要（保存は端末）' });
      }
    } catch (error) {
      console.warn('Supabase接続はまだ有効化されていません。端末内保存を継続します。', error);
      activeConfig = null;
      return updateStatus({
        state: 'error',
        label: '接続未確認（保存は端末）',
        configured: true,
        reachable: false,
        authenticated: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  function initialize() {
    if (!initializationPromise) initializationPromise = initializeOnce();
    return initializationPromise;
  }

  window.HidakaSupabase = {
    initialize,
    sendMagicLink,
    sendEmailOtp,
    verifyEmailOtp,
    verifyMagicLink,
    signOut,
    verifyRead,
    readBackupInfo: () => readManualBackup(false),
    readBackup: () => readManualBackup(true),
    readShochuKeepStatus,
    readHarakenNaviContext,
    saveOrderHistory,
    readHistoryInventory,
    readOrderHistory,
    updateShochuKeepRemaining,
    previewNextShochuBottle,
    createNextShochuBottle,
    confirmNextShochuBottleRegistration,
    saveManualBackup,
    confirmBackupOwner,
    getStatus: () => ({ ...status })
  };
})();
