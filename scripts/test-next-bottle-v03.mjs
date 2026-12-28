// HD-A v03 最終限定修正の関連最小試験（隔離・モックのみ。本番接続なし）。
// 1 insert前処理中状態の事前保存と再起動後の確認専用維持
// 2 読み取り0件で未登録確定・再送信へ移行しない
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const appSource = await readFile(new URL('../app.js', import.meta.url), 'utf8');
let passed = 0;
function group(name) { passed += 1; console.log(`ok ${passed} - ${name}`); }

function loadQueueFunctions(stored) {
  const start = appSource.indexOf('const NEXT_BOTTLE_QUEUE_KEY');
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
  vm.runInNewContext(
    `${segment}\nthis.__queue = { loadNextBottleQueue, enqueueNextBottles, updateNextBottleQueueItem };`,
    context
  );
  return context.__queue;
}

// 1a insert前に保存した inflight は再起動相当の再読込で unknown（確認専用）
{
  const stored = new Map();
  const storeId = '112e03a4-8d7f-41f4-9984-d39536398f11';
  const q = loadQueueFunctions(stored);
  assert.equal(q.enqueueNextBottles(
    [{ bottleId: 'old-1', brand: '黒霧島' }], { userId: 'user-1', storeId }), true);
  const item = q.loadNextBottleQueue()[0];
  assert.equal(item.state, 'pending');
  const inflight = q.updateNextBottleQueueItem(item.legacyId,
    { state: 'inflight', pendingBrand: '黒霧島', duplicateSignature: 'sig' });
  assert.ok(inflight, '処理中状態を端末へ保存できる');
  // 画面終了・再起動相当: 同じ端末保存から読み直す
  const restarted = loadQueueFunctions(stored);
  const reloaded = restarted.loadNextBottleQueue()[0];
  assert.equal(reloaded.state, 'unknown', '再起動後は確認専用状態を維持');
  assert.equal(reloaded.legacyId, item.legacyId);
  assert.equal(reloaded.ownerId, 'user-1');
  assert.equal(reloaded.storeId, storeId);
  group('1a inflight事前保存・再起動後unknown維持');
}

// 1b 事前保存は insert 呼出より前で、保存失敗時は登録へ進まない（静的順序）
{
  const createFn = appSource.slice(appSource.indexOf('async function doCreateNextBottle'));
  const saveAt = createFn.indexOf("state: 'inflight'");
  const callAt = createFn.indexOf('createNextShochuBottle(brand');
  assert.ok(saveAt >= 0 && callAt > saveAt, 'inflight保存がinsert経路呼出より前');
  assert.ok(createFn.includes('if (!inflight) { showNextBottleSaveFailure(); return; }'),
    '保存失敗時は登録へ進まない');
  assert.ok(createFn.includes("if (item.state === 'unknown') { showNextBottleUnknown(item); return; }"),
    'unknownからは登録へ進まない');
  group('1b 事前保存の順序・保存失敗時停止・unknownガード');
}

// 2 確認0件（unconfirmed）で pending へ戻さず保留を続ける（静的分岐）
{
  const confirmFn = appSource.slice(
    appSource.indexOf('async function doConfirmNextBottle'),
    appSource.indexOf('async function doCreateNextBottle'));
  assert.ok(confirmFn.includes("result.state === 'unconfirmed'"), 'unconfirmed分岐あり');
  assert.ok(!confirmFn.includes("state: 'pending'"), '確認経路からpendingへ戻さない');
  assert.ok(!confirmFn.includes('showNextBottleChoice'), '確認経路から登録選択へ移行しない');
  assert.ok(confirmFn.includes("state: 'unknown'"), '保留状態を端末へ保存し直す');
  group('2 0件でも未登録確定せず確認専用保留');
}

assert.equal(passed, 3);
console.log('HD-A next-bottle v03: 3 groups passed');
