import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FileIndex,
  fuzzyScore,
  Cache,
  MemoryStore,
  cacheKey,
  Syncer,
  SaveQueue,
  ConflictError
} from '../src/index.js';

const mk = (id, name, type = 'ApexClass') => ({ id, name, type });

test('fuzzy: subsequence, prefix and camel-hump ranking', () => {
  assert.equal(fuzzyScore('zz', 'Account'), -1);
  assert.ok(fuzzyScore('acc', 'AccountService') > fuzzyScore('acc', 'MyAccountService'));
  assert.ok(fuzzyScore('as', 'AccountService') > fuzzyScore('as', 'Casual'));
});

test('index: search, type filter, limit, reconcile', () => {
  const ix = new FileIndex();
  ix.upsert([
    mk('1', 'AccountService'),
    mk('2', 'AccountTrigger', 'ApexTrigger'),
    mk('3', 'Other')
  ]);
  assert.deepEqual(
    ix
      .search('acct')
      .map((i) => i.id)
      .sort(),
    ['1', '2']
  );
  assert.deepEqual(
    ix.search('acct', { type: 'ApexTrigger' }).map((i) => i.id),
    ['2']
  );
  assert.equal(ix.search('', { limit: 2 }).length, 2);
  assert.deepEqual(ix.reconcile(['1', '3']), ['2']);
  assert.equal(ix.size, 2);
});

test('index: 10k names search well under budget', () => {
  const ix = new FileIndex();
  ix.upsert(Array.from({ length: 10000 }, (_, i) => mk(String(i), `Component${i}Service`)));
  const t = performance.now();
  ix.search('cmp12sv');
  assert.ok(performance.now() - t < 100, 'search too slow');
});

test('cache: scoped per org/user, clear only touches own scope', async () => {
  const store = new MemoryStore();
  const a = new Cache(store, cacheKey('00D1', '005A'));
  const b = new Cache(store, cacheKey('00D1', '005B'));
  await a.set('x', { body: 'A' });
  await b.set('x', { body: 'B' });
  await a.clear();
  assert.equal(await a.get('x'), undefined);
  assert.deepEqual(await b.get('x'), { body: 'B' });
});

test('cache: non-persistent mode never touches the store', async () => {
  const store = new MemoryStore();
  const c = new Cache(store, 's', { persistent: false });
  await c.set('x', 1);
  assert.deepEqual(await store.keys(), []);
  assert.equal(await c.get('x'), 1);
});

test('sync: delta upserts, backs off when idle, resets on focus', async () => {
  const ix = new FileIndex();
  let batches = [[mk('1', 'A')], [], [], []];
  const s = new Syncer({
    index: ix,
    intervalMs: 1000,
    fetchDelta: async (since) => ({ items: batches.shift() ?? [], serverTime: (since ?? 0) + 1 }),
    fetchIds: async () => ['1']
  });
  assert.equal(await s.tick(), 1);
  assert.equal(s.nextDelayMs(), 1000);
  await s.tick();
  await s.tick();
  assert.equal(s.nextDelayMs(), 4000);
  batches = [[mk('2', 'B')]];
  await s.onFocus();
  assert.equal(s.nextDelayMs(), 1000);
  assert.equal(ix.size, 2);
  assert.equal(s.since, 4);
});

test('sync: ticks never overlap', async () => {
  let calls = 0;
  let release;
  const s = new Syncer({
    index: new FileIndex(),
    fetchDelta: () => {
      calls++;
      return new Promise((r) => (release = () => r({ items: [], serverTime: 1 })));
    },
    fetchIds: async () => []
  });
  const first = s.tick();
  assert.equal(await s.tick(), 0);
  release();
  await first;
  assert.equal(calls, 1);
});

test('saveQueue: coalesces rapid edits and chains base timestamps', async () => {
  const seen = [];
  const q = new SaveQueue({
    save: async (r) => {
      seen.push(r);
      await new Promise((x) => setTimeout(x, 5));
      return { lastModified: r.baseModified + 1 };
    }
  });
  const p = q.enqueue('f', 'v1', 10);
  q.enqueue('f', 'v2', 10);
  q.enqueue('f', 'v3', 10);
  await p;
  assert.deepEqual(
    seen.map((r) => [r.body, r.baseModified]),
    [
      ['v1', 10],
      ['v3', 11]
    ]
  );
});

test('saveQueue: conflict is surfaced, not retried; other errors throw', async () => {
  const states = [];
  const q = new SaveQueue({
    save: async ({ id }) => {
      if (id === 'c') throw new ConflictError(id, { body: 'server' });
      throw new Error('boom');
    },
    onState: (id, s) => states.push(`${id}:${s}`)
  });
  await q.enqueue('c', 'x', 1);
  assert.ok(q.conflicts.has('c'));
  assert.ok(states.includes('c:conflict'));
  await assert.rejects(q.enqueue('e', 'x', 1), /boom/);
  q.resolveConflict('c');
  assert.equal(q.conflicts.size, 0);
});
