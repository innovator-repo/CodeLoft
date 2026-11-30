/** Subsequence fuzzy score. Higher is better; -1 means no match. */
export function fuzzyScore(query, text) {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 0;
  let score = 0;
  let ti = 0;
  let prev = -2;
  for (let qi = 0; qi < q.length; qi++) {
    const idx = t.indexOf(q[qi], ti);
    if (idx === -1) return -1;
    score += 1;
    if (idx === prev + 1) score += 3; // consecutive run
    if (idx === 0 || /[^a-z0-9]/.test(t[idx - 1]) || text[idx] !== t[idx]) score += 2; // word start / camel hump
    prev = idx;
    ti = idx + 1;
  }
  if (t.startsWith(q)) score += 10;
  return score - t.length * 0.01; // prefer shorter names on ties
}

/** In-memory name index. Bodies are never stored here. */
export class FileIndex {
  _items = new Map();

  upsert(items) {
    for (const i of items) this._items.set(i.id, i);
  }

  /** Remove ids absent from `liveIds` (periodic reconciliation). */
  reconcile(liveIds) {
    const live = new Set(liveIds);
    const removed = [];
    for (const id of this._items.keys()) {
      if (!live.has(id)) {
        this._items.delete(id);
        removed.push(id);
      }
    }
    return removed;
  }

  get(id) {
    return this._items.get(id);
  }

  get size() {
    return this._items.size;
  }

  search(query, { limit = 50, type } = {}) {
    const hits = [];
    for (const item of this._items.values()) {
      if (type && item.type !== type) continue;
      const s = fuzzyScore(query, item.name);
      if (s >= 0) hits.push({ item, s });
    }
    hits.sort((a, b) => b.s - a.s || a.item.name.localeCompare(b.item.name));
    return hits.slice(0, limit).map((h) => h.item);
  }
}
