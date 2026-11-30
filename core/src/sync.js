/**
 * Delta sync. `fetchDelta(since)` -> { items, serverTime }; `fetchIds()` -> all live ids.
 * Backs off (doubles up to 8x) while idle, snaps back when something changed or on focus.
 */
export class Syncer {
  constructor({ index, fetchDelta, fetchIds, intervalMs = 45000, onChange = () => {} }) {
    Object.assign(this, { index, fetchDelta, fetchIds, baseMs: intervalMs, onChange });
    this.since = null;
    this.idleRounds = 0;
    this.running = false;
  }

  async tick() {
    if (this.running) return 0; // never overlap
    this.running = true;
    try {
      const { items, serverTime } = await this.fetchDelta(this.since);
      this.since = serverTime;
      if (items.length) {
        this.index.upsert(items);
        this.idleRounds = 0;
        this.onChange(items);
      } else {
        this.idleRounds = Math.min(this.idleRounds + 1, 3);
      }
      return items.length;
    } finally {
      this.running = false;
    }
  }

  async reconcile() {
    return this.index.reconcile(await this.fetchIds());
  }

  onFocus() {
    this.idleRounds = 0;
    return this.tick();
  }

  nextDelayMs() {
    return this.baseMs * 2 ** this.idleRounds;
  }
}
