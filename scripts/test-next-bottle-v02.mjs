// HD-A v02 限定修正の関連最小試験（隔離・モックのみ。本番接続なし）。
// 1 結果不明の読み取り専用確認 / 2 所有者・店舗分離 / 3 端末保存失敗。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../supabase-connection.js', import.meta.url), 'utf8');
const appSource = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const storeId = '112e03a4-8d7f-41f4-9984-d39536398f11';
const legacy1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
let passed = 0;
function group(name) { passed += 1; console.log(`ok ${passed} - ${name}`); }

function harness({ bottles = [], insertMode = 'ok', lookupFail = false } = {}) {
  const calls = [];
  const rows = bottles.map(row => ({ ...row }));
  const stored = new Map();
  const url = new URL('http://127.0.0.1:8135/' + (true ? '#access_token=test-access&refresh_token=test-refresh&expires_in=3600' : ''));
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
    if (text.includes('/rest/v1/app_store_links')) return response([{ store_id: storeId }]);
    if (/\/(menu_items|visits|store_settings)\?/.test(text)) return response([]);
    if (text.includes('/rest/v1/stores?')) return response([{ id: storeId, name: 'やきとり日高' }]);
    if (text.includes('/rest/v1/rpc/get_shochu_keep_reference')) {
      return response(rows.filter(r => r.status === 'active' && Number(r.current_remaining) > 0)
        .map(r => ({ bottle_id: r.id, store_id: r.store_id, brand: r.brand, remaining_percent: r.current_remaining, status: r.status })));
    }
    if (text.includes('/rest/v1/bottles')) {
      if (method === 'POST') {
        const body = JSON.parse(options.body || '{}');
        if (insertMode === 'http-error') return response({ message: 'insert failed' }, 500);
        const row = { id: 'dddddddd-dddd-4ddd-8ddd-000000000001', ...body };
        rows.push(row);
        if (insertMode === 'http-error-after-insert') return response({ message: 'gateway error' }, 502);
        return response([row], 201);
      }
      if (lookupFail && text.includes('legacy_id=')) return response({ message: 'lookup failed' }, 500);
      const query = new URL(text).searchParams;
      let result = rows;
      for (const key of ['legacy_id', 'user_id', 'store_id', 'status', 'id']) {
        const value = query.get(key);
        if (value?.startsWith('eq.')) result = result.filter(r => String(r[key]) === value.slice(3));
      }
      if (query.get('current_remaining') === 'gt.0') result = result.filter(r => Number(r.current_remaining) > 0);
      return response(result.map(r => ({ ...r })));
    }
    throw new Error(`Unexpected request ${method} ${text}`);
  }
  vm.runInNewContext(source, {
    window, document: { title: 'test' },
    localStorage: {
      getItem: k => stored.get(k) ?? null,
      setItem: (k, v) => stored.set(k, v),
      removeItem: k => stored.delete(k)
    },
    fetch: mockFetch, CustomEvent: class {}, URL, URLSearchParams, AbortSignal,
    TextEncoder, crypto: globalThis.crypto, console
  });
  return { api: window.HidakaSupabase, calls, rows,
    inserts: () => calls.filter(c => c.method === 'POST' && c.url.endsWith('/rest/v1/bottles')) };
}
const registeredRow = () => ({
  id: 'dddddddd-dddd-4ddd-8ddd-000000000001', user_id: 'user-1', store_id: storeId,
  brand: '黒霧島', volume_ml: 900, current_remaining: 100, kept_at: '2026-12-28',
  status: 'active', notes: '', legacy_id: legacy1
});

// 1a 確認: 登録済み→registered、insert 0
{
  const h = harness({ bottles: [registeredRow()] });
  await h.api.initialize();
  const r = await h.api.confirmNextShochuBottleRegistration('黒霧島', legacy1, 'user-1', storeId);
  assert.equal(r.state, 'registered');
  assert.equal(h.inserts().length, 0);
  group('1a 登録済み確認は読み取り専用・insertなし');
}
// 1b 確認: 0件→unconfirmed（未登録を確定しない）、insertへ進まない（v03仕様）
{
  const h = harness();
  await h.api.initialize();
  const r = await h.api.confirmNextShochuBottleRegistration('黒霧島', legacy1, 'user-1', storeId);
  assert.equal(r.state, 'unconfirmed');
  assert.equal(h.inserts().length, 0);
  group('1b 0件でも未登録確定せずinsertへ進まない');
}
// 1c 確認自体の失敗→結果不明で保留（未登録と判断しない）
{
  const h = harness({ lookupFail: true });
  await h.api.initialize();
  await assert.rejects(
    () => h.api.confirmNextShochuBottleRegistration('黒霧島', legacy1, 'user-1', storeId),
    e => e.resultUnknown === true);
  assert.equal(h.inserts().length, 0);
  group('1c 確認失敗は結果不明・再送信なし');
}
// 1d insert HTTPエラー→結果不明。確認0件でも未登録確定せず保留・再送信なし（v03仕様）
{
  const h = harness({ insertMode: 'http-error' });
  await h.api.initialize();
  await assert.rejects(
    () => h.api.createNextShochuBottle('黒霧島', legacy1, null, 'user-1', storeId),
    e => e.resultUnknown === true);
  assert.equal(h.inserts().length, 1);
  const r = await h.api.confirmNextShochuBottleRegistration('黒霧島', legacy1, 'user-1', storeId);
  assert.equal(r.state, 'unconfirmed');
  assert.equal(h.inserts().length, 1, '確認で再送信しない');
  group('1d HTTPエラーは結果不明・0件でも保留');
}
// 1e insert成立後にHTTPエラー→結果不明、確認で登録済み確定、二重insertなし
{
  const h = harness({ insertMode: 'http-error-after-insert' });
  await h.api.initialize();
  await assert.rejects(
    () => h.api.createNextShochuBottle('黒霧島', legacy1, null, 'user-1', storeId),
    e => e.resultUnknown === true);
  const r = await h.api.confirmNextShochuBottleRegistration('黒霧島', legacy1, 'user-1', storeId);
  assert.equal(r.state, 'registered');
  assert.equal(h.inserts().length, 1);
  group('1e 成立後HTTPエラーは確認で登録済み確定');
}
// 2 所有者・店舗の不一致／欠落→確認・登録とも停止、insert 0
{
  const h = harness();
  await h.api.initialize();
  await assert.rejects(() => h.api.confirmNextShochuBottleRegistration('黒霧島', legacy1, 'user-2', storeId),
    e => e.code === 'owner_store_mismatch');
  await assert.rejects(() => h.api.createNextShochuBottle('黒霧島', legacy1, null, 'user-2', storeId),
    e => e.code === 'owner_store_mismatch');
  await assert.rejects(() => h.api.createNextShochuBottle('黒霧島', legacy1, null, '', storeId),
    e => e.code === 'owner_store_missing');
  await assert.rejects(() => h.api.createNextShochuBottle('黒霧島', legacy1, null, 'user-1', '8564e9a8-4e84-42df-a3a2-d462075c571c'),
    e => e.code === 'owner_store_mismatch');
  assert.equal(h.inserts().length, 0);
  group('2 所有者・店舗不一致／欠落で停止');
}
// 3 キュー: 所有者・店舗保持、保存失敗検知（抽出実行）
{
  const start = appSource.indexOf('const NEXT_BOTTLE_QUEUE_KEY');
  const end = appSource.indexOf('function setNextBottleView');
  assert.ok(start >= 0 && end > start);
  const segment = appSource.slice(start, end);
  function loadQueue(stored, failSave) {
    const context = {
      localStorage: {
        getItem: k => stored.get(k) ?? null,
        setItem: (k, v) => { if (failSave) throw new Error('QuotaExceededError'); stored.set(k, v); },
        removeItem: k => { if (failSave) throw new Error('QuotaExceededError'); stored.delete(k); }
      },
      crypto: globalThis.crypto, todayKey: () => '2026-12-28', console
    };
    vm.runInNewContext(`${segment}\nthis.__q = { loadNextBottleQueue, enqueueNextBottles, updateNextBottleQueueItem, removeNextBottleQueueItem, nextBottleIdentityState };`, context);
    return context.__q;
  }
  const stored = new Map();
  const q = loadQueue(stored, false);
  assert.equal(q.enqueueNextBottles([{ bottleId: 'old-1', brand: '黒霧島' }], { userId: 'user-1', storeId }), true);
  const item = q.loadNextBottleQueue()[0];
  assert.equal(item.ownerId, 'user-1');
  assert.equal(item.storeId, storeId);
  assert.equal(q.nextBottleIdentityState(item, { userId: 'user-1', storeId }), 'ok');
  assert.equal(q.nextBottleIdentityState(item, { userId: 'user-2', storeId }), 'mismatch');
  assert.equal(q.nextBottleIdentityState({ ...item, ownerId: '' }, { userId: 'user-1', storeId }), 'missing');
  assert.equal(q.nextBottleIdentityState(item, null), 'unverified');

  const failing = loadQueue(new Map(), true);
  assert.equal(failing.enqueueNextBottles([{ bottleId: 'old-1', brand: '黒霧島' }], { userId: 'user-1', storeId }), false, '保存失敗を検知');
  assert.equal(failing.loadNextBottleQueue().length, 0);
  const stored2 = new Map();
  const q2 = loadQueue(stored2, false);
  q2.enqueueNextBottles([{ bottleId: 'old-1', brand: '黒霧島' }], { userId: 'user-1', storeId });
  const failingUpdate = loadQueue(stored2, true);
  assert.equal(failingUpdate.updateNextBottleQueueItem(q2.loadNextBottleQueue()[0].legacyId, { state: 'unknown' }), null, '更新保存失敗はnull');
  assert.equal(failingUpdate.removeNextBottleQueueItem(q2.loadNextBottleQueue()[0].legacyId), false, '削除保存失敗はfalse');
  group('3 キュー所有者・店舗保持と保存失敗検知');
}
// 3b 保存失敗時に登録へ進まない接続・明示文言（静的）
{
  assert.ok(appSource.includes('showNextBottleSaveFailure'));
  assert.ok(appSource.includes('次ボトル案内を端末に保存できませんでした'));
  assert.ok(appSource.includes('保存済みの注文・旧ボトル・履歴は変更していません'));
  assert.ok(appSource.includes('handler: () => doConfirmNextBottle(item, brand)'), '確認は読み取り専用経路');
  assert.ok(!appSource.includes("handler: () => doCreateNextBottle(item, brand, item.duplicateSignature)"), '確認からinsertへ進まない');
  group('3b 保存失敗の明示と確認経路分離（静的）');
}
console.log(`HD-A v02 related tests: ${passed} groups passed`);
