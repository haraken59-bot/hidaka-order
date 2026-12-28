// HD-A 次ボトル登録の最小試験（隔離・モックのみ。本番接続なし）。
// 計画書第7節の10群に対応する。既存試験は再実行しない。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../supabase-connection.js', import.meta.url), 'utf8');
const appSource = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const indexSource = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const storeId = '112e03a4-8d7f-41f4-9984-d39536398f11';
const legacy1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const legacy2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
let passed = 0;
function group(name) { passed += 1; console.log(`ok ${passed} - ${name}`); }

function bottleRow(overrides = {}) {
  return {
    id: 'a8df5c2b-fce7-4233-b1b0-ff0d2b55ac92', user_id: 'user-1', store_id: storeId,
    brand: '黒霧島', volume_ml: 900, current_remaining: 40, kept_at: '2026-12-01',
    status: 'active', notes: '', legacy_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    ...overrides
  };
}

function createHarness({ bottles = [], loggedIn = true, storeLink = true, insertMode = 'ok' } = {}) {
  const calls = [];
  const stored = new Map();
  const rows = bottles.map(row => ({ ...row }));
  let insertSeq = 0;
  const url = new URL('http://127.0.0.1:8135/' + (loggedIn ? '#access_token=test-access&refresh_token=test-refresh&expires_in=3600' : ''));
  const location = { href: url.href, protocol: url.protocol, pathname: url.pathname, search: url.search, hash: url.hash };
  const window = { location, history: { replaceState() { location.hash = ''; } }, dispatchEvent() {} };
  const response = (body, status = 200) => ({
    ok: status >= 200 && status < 300, status,
    headers: { get: () => '0-0/0' },
    async json() { return body; }
  });
  async function mockFetch(rawUrl, options = {}) {
    const method = options.method || 'GET';
    const text = String(rawUrl);
    calls.push({ url: text, method, body: options.body || '' });
    if (text.startsWith('./config.local.json')) return response({
      enabled: true, mode: 'manual-backup', supabaseUrl: 'https://example.supabase.co',
      publishableKey: 'sb_publishable_test_key', appKey: 'hidaka-order',
      legacyStoreId: 'hidaka-001', supabaseStoreId: storeId
    });
    if (text.endsWith('/auth/v1/health')) return response({ version: 'test' });
    if (text.endsWith('/auth/v1/user')) return response({ id: 'user-1', email: 'person@example.test' });
    if (text.includes('/rest/v1/app_store_links')) return response(storeLink ? [{ store_id: storeId }] : []);
    if (/\/(menu_items|visits|store_settings)\?/.test(text)) return response([]);
    if (text.includes('/rest/v1/stores?')) return response([{ id: storeId, name: 'やきとり日高' }]);
    if (text.includes('/rest/v1/rpc/get_shochu_keep_reference')) {
      return response(rows
        .filter(row => row.status === 'active' && Number(row.current_remaining) > 0)
        .map(row => ({ bottle_id: row.id, store_id: row.store_id, brand: row.brand, remaining_percent: row.current_remaining, status: row.status })));
    }
    if (text.includes('/rest/v1/bottles')) {
      if (method === 'POST') {
        const body = JSON.parse(options.body || '{}');
        if (insertMode === 'http-error') return response({ message: 'insert failed' }, 500);
        insertSeq += 1;
        const row = { id: `dddddddd-dddd-4ddd-8ddd-${String(insertSeq).padStart(12, '0')}`, ...body };
        rows.push(row);
        if (insertMode === 'network-after-insert') throw new Error('NetworkError');
        return response([row], 201);
      }
      const query = new URL(text).searchParams;
      let result = rows;
      const eq = (key, field) => {
        const value = query.get(key);
        if (value?.startsWith('eq.')) result = result.filter(row => String(row[field]) === value.slice(3));
      };
      eq('legacy_id', 'legacy_id'); eq('user_id', 'user_id'); eq('store_id', 'store_id'); eq('status', 'status'); eq('id', 'id');
      if (query.get('current_remaining') === 'gt.0') result = result.filter(row => Number(row.current_remaining) > 0);
      return response(result.map(row => ({ ...row })));
    }
    throw new Error(`Unexpected request ${method} ${text}`);
  }
  vm.runInNewContext(source, {
    window, document: { title: 'test' },
    localStorage: {
      getItem: key => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
      removeItem: key => stored.delete(key)
    },
    fetch: mockFetch, CustomEvent: class {}, URL, URLSearchParams, AbortSignal,
    TextEncoder, crypto: { randomUUID: () => legacy1 }, console
  });
  return {
    api: window.HidakaSupabase, calls, rows,
    inserts: () => calls.filter(call => call.method === 'POST' && call.url.endsWith('/rest/v1/bottles'))
  };
}

// 1. 同銘柄で登録（insert送信値・legacy_id・再読み取り検証）
{
  const h = createHarness({ bottles: [bottleRow({ current_remaining: 0, status: 'finished' })] });
  await h.api.initialize();
  const preview = await h.api.previewNextShochuBottle('黒霧島');
  assert.equal(preview.candidates.length, 0);
  const result = await h.api.createNextShochuBottle('黒霧島', legacy1, preview.signature, 'user-1', storeId);
  assert.equal(result.alreadyExists, false);
  assert.equal(h.inserts().length, 1);
  const body = JSON.parse(h.inserts()[0].body);
  assert.equal(body.user_id, 'user-1');
  assert.equal(body.store_id, storeId);
  assert.equal(body.brand, '黒霧島');
  assert.equal(body.volume_ml, 900);
  assert.equal(body.current_remaining, 100);
  assert.equal(body.status, 'active');
  assert.equal(body.legacy_id, legacy1);
  assert.match(body.kept_at, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(result.refreshed.bottles.some(bottle => bottle.id === result.bottleId && bottle.remaining === 100));
  group('1 同銘柄登録・送信値・legacy_id・再読み取り');
}

// 2. 別銘柄自由入力／空入力は登録不可
{
  const h = createHarness();
  await h.api.initialize();
  const result = await h.api.createNextShochuBottle('  白波　', legacy1, null, 'user-1', storeId);
  assert.equal(result.brand, '白波');
  await assert.rejects(() => h.api.previewNextShochuBottle('   '), /銘柄を入力/);
  await assert.rejects(() => h.api.createNextShochuBottle('', legacy2, null, 'user-1', storeId), /銘柄を入力/);
  assert.equal(h.inserts().length, 1);
  group('2 別銘柄自由入力・空入力不可');
}

// 3. 終了のみ→insertなし（ダイアログ分岐の静的確認＋未呼出で書込み0）
{
  assert.ok(indexSource.includes('id="nextBottleDialog"'));
  assert.ok(appSource.includes("label: '登録せず終了'"));
  assert.ok(appSource.includes('removeNextBottleQueueItem(item.legacyId)'));
  const h = createHarness();
  await h.api.initialize();
  assert.equal(h.inserts().length, 0);
  group('3 終了のみ・insertなし（静的＋未呼出）');
}

// 4. 複数本キューを1本ずつ（キュー関数の抽出実行）
function loadQueueFunctions(stored) {
  const start = appSource.indexOf("const NEXT_BOTTLE_QUEUE_KEY");
  const end = appSource.indexOf('function setNextBottleView');
  assert.ok(start >= 0 && end > start);
  const segment = appSource.slice(start, end);
  const context = {
    localStorage: {
      getItem: key => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
      removeItem: key => stored.delete(key)
    },
    crypto: globalThis.crypto,
    todayKey: () => '2026-12-28',
    console
  };
  vm.runInNewContext(`${segment}\nthis.__queue = { loadNextBottleQueue, enqueueNextBottles, removeNextBottleQueueItem, updateNextBottleQueueItem };`, context);
  return context.__queue;
}
{
  const stored = new Map();
  const q = loadQueueFunctions(stored);
  q.enqueueNextBottles([
    { bottleId: 'old-1', brand: '黒霧島' },
    { bottleId: 'old-2', brand: '白波' },
    { bottleId: 'old-1', brand: '黒霧島' }
  ], { userId: 'user-1', storeId });
  let queue = q.loadNextBottleQueue();
  assert.equal(queue.length, 2, '重複投入なし');
  assert.notEqual(queue[0].legacyId, queue[1].legacyId);
  q.removeNextBottleQueueItem(queue[0].legacyId);
  queue = q.loadNextBottleQueue();
  assert.equal(queue.length, 1);
  assert.equal(queue[0].oldBrand, '白波', '1本終了で残りが次へ進む');
  assert.ok(appSource.includes('showHeadNextBottle'), '順次提示の接続');
  group('4 複数本キュー順次・重複投入なし');
}

// 5. 重複候補（残量>0）表示・続行登録／残量0は候補に出ない
{
  const h = createHarness({
    bottles: [
      bottleRow(),
      bottleRow({ id: 'bf4cfa04-3202-43f3-a48a-6f4b030bfbde', current_remaining: 0, status: 'finished', legacy_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' })
    ]
  });
  await h.api.initialize();
  const preview = await h.api.previewNextShochuBottle('黒霧島');
  assert.equal(preview.candidates.length, 1);
  assert.equal(preview.candidates[0].remaining, 40);
  const result = await h.api.createNextShochuBottle('黒霧島', legacy1, preview.signature, 'user-1', storeId);
  assert.equal(result.alreadyExists, false);
  assert.equal(h.rows.filter(row => row.brand === '黒霧島' && row.current_remaining > 0).length, 2, '複数キープ許容');
  assert.ok(appSource.includes("label: 'キャンセル（登録しない）'"), 'キャンセル分岐');
  group('5 重複候補・残量0除外・確認後複数登録');
}

// 6. 保存直前に候補変化→登録せず再確認
{
  const h = createHarness();
  await h.api.initialize();
  const preview = await h.api.previewNextShochuBottle('黒霧島');
  h.rows.push(bottleRow());
  await assert.rejects(
    () => h.api.createNextShochuBottle('黒霧島', legacy1, preview.signature, 'user-1', storeId),
    error => error.code === 'duplicate_changed' && error.candidates.length === 1
  );
  assert.equal(h.inserts().length, 0);
  group('6 保存直前の候補変化で登録停止');
}

// 7. 登録失敗・結果不明→確認専用で確定し再送信しない（v02/v03仕様）
{
  const httpFail = createHarness({ insertMode: 'http-error' });
  await httpFail.api.initialize();
  await assert.rejects(
    () => httpFail.api.createNextShochuBottle('黒霧島', legacy1, null, 'user-1', storeId),
    error => error.resultUnknown === true && !error.insertNotAttempted
  );
  assert.equal(httpFail.rows.length, 0);
  const unconfirmed = await httpFail.api.confirmNextShochuBottleRegistration('黒霧島', legacy1, 'user-1', storeId);
  assert.equal(unconfirmed.state, 'unconfirmed', '0件でも未登録を確定しない');
  assert.equal(httpFail.inserts().length, 1, '確認から再送信しない');

  const unknown = createHarness({ insertMode: 'network-after-insert' });
  await unknown.api.initialize();
  await assert.rejects(
    () => unknown.api.createNextShochuBottle('黒霧島', legacy1, null, 'user-1', storeId),
    error => error.resultUnknown === true
  );
  const confirmed = await unknown.api.confirmNextShochuBottleRegistration('黒霧島', legacy1, 'user-1', storeId);
  assert.equal(confirmed.state, 'registered', '確認専用経路で登録済み判定');
  assert.equal(unknown.inserts().length, 1, '二重insertなし・再送信なし');
  assert.ok(appSource.includes('注文は保存済み'), '注文分離の明示');
  group('7 失敗・結果不明・確認専用・再送信なし');
}

// 8. 未ログイン・店舗対応不一致・別店舗応答→登録経路に入らない
{
  const loggedOut = createHarness({ loggedIn: false });
  await loggedOut.api.initialize();
  await assert.rejects(() => loggedOut.api.createNextShochuBottle('黒霧島', legacy1, null, 'user-1', storeId), /ログイン/);
  assert.equal(loggedOut.inserts().length, 0);

  const mismatch = createHarness({ storeLink: false });
  await mismatch.api.initialize().catch(() => {});
  await assert.rejects(() => mismatch.api.createNextShochuBottle('黒霧島', legacy1, null, 'user-1', storeId), /ログイン|確認できません/);
  assert.equal(mismatch.inserts().length, 0);

  const otherStore = createHarness({ bottles: [bottleRow({ store_id: '8564e9a8-4e84-42df-a3a2-d462075c571c' })] });
  await otherStore.api.initialize();
  const otherPreview = await otherStore.api.previewNextShochuBottle('黒霧島');
  assert.equal(otherPreview.candidates.length, 0, '別店舗ボトルは候補に入らない');
  assert.equal(otherStore.inserts().length, 0);
  group('8 未ログイン・店舗不一致・別店舗応答で停止');
}

// 9. 連打・同時呼出でinsertは1回だけ
{
  const h = createHarness();
  await h.api.initialize();
  const [a, b] = await Promise.all([
    h.api.createNextShochuBottle('黒霧島', legacy1, null, 'user-1', storeId),
    h.api.createNextShochuBottle('黒霧島', legacy1, null, 'user-1', storeId)
  ]);
  assert.equal(a.bottleId, b.bottleId);
  assert.equal(h.inserts().length, 1);
  assert.ok(appSource.includes('if (nextBottleBusy) return;'), '画面側の連打防止');
  group('9 連打・同時呼出でinsert1回');
}

// 10. 中断キュー保持→再提示、矛盾時は破棄（保持の抽出実行＋破棄分岐の静的確認）
{
  const stored = new Map();
  const first = loadQueueFunctions(stored);
  first.enqueueNextBottles([{ bottleId: 'old-1', brand: '黒霧島' }], { userId: 'user-1', storeId });
  const legacyId = first.loadNextBottleQueue()[0].legacyId;
  first.updateNextBottleQueueItem(legacyId, { state: 'unknown', pendingBrand: '黒霧島' });
  const restarted = loadQueueFunctions(stored);
  const queue = restarted.loadNextBottleQueue();
  assert.equal(queue.length, 1, '再起動相当でも保持');
  assert.equal(queue[0].legacyId, legacyId, 'legacy_id固定');
  assert.equal(queue[0].state, 'unknown');
  assert.ok(appSource.includes('古い次ボトル登録の案内を破棄しました'), '矛盾時破棄');
  assert.ok(appSource.includes('presentNextBottleQueue(result)'), 'ログイン後再提示の接続');
  group('10 中断キュー保持・再提示・矛盾破棄');
}

assert.equal(passed, 10);
console.log('HD-A next-bottle: 10 groups passed');
