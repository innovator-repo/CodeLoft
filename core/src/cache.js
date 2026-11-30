/** Cache key scoped by org and user so switching either never leaks code. */
export const cacheKey = (orgId, userId) => `codeloft:${orgId}:${userId}`;

export class MemoryStore {
  _m = new Map();
  async get(k) {
    return this._m.get(k);
  }
  async set(k, v) {
    this._m.set(k, v);
  }
  async delete(k) {
    this._m.delete(k);
  }
  async keys() {
    return [...this._m.keys()];
  }
}

/** IndexedDB store. Untested outside a browser; quota behavior is a Phase 0 [VERIFY]. */
export class IdbStore {
  constructor(name = 'codeloft', idb = globalThis.indexedDB) {
    this.name = name;
    this.idb = idb;
    this.dbp = null;
  }
  _db() {
    this.dbp ??= new Promise((res, rej) => {
      const r = this.idb.open(this.name, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return this.dbp;
  }
  async _tx(mode, fn) {
    const db = await this._db();
    return new Promise((res, rej) => {
      const req = fn(db.transaction('kv', mode).objectStore('kv'));
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
  }
  get(k) {
    return this._tx('readonly', (s) => s.get(k));
  }
  set(k, v) {
    return this._tx('readwrite', (s) => s.put(v, k));
  }
  delete(k) {
    return this._tx('readwrite', (s) => s.delete(k));
  }
  keys() {
    return this._tx('readonly', (s) => s.getAllKeys());
  }
}

/** Scoped cache of file bodies. `persistent: false` keeps everything in memory only. */
export class Cache {
  constructor(store, scope, { persistent = true } = {}) {
    this.store = persistent ? store : new MemoryStore();
    this.prefix = scope + ':';
  }
  get(id) {
    return this.store.get(this.prefix + id);
  }
  set(id, record) {
    return this.store.set(this.prefix + id, record);
  }
  delete(id) {
    return this.store.delete(this.prefix + id);
  }
  /** Clear this scope only (logout or org switch). */
  async clear() {
    for (const k of await this.store.keys()) {
      if (String(k).startsWith(this.prefix)) await this.store.delete(k);
    }
  }
}
