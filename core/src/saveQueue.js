export class ConflictError extends Error {
  constructor(id, server) {
    super(`Server copy of ${id} changed`);
    this.id = id;
    this.server = server;
  }
}

/**
 * Optimistic saves, one in flight per file, latest edit wins locally.
 * `save({id, body, baseModified})` -> { lastModified } or throws ConflictError.
 */
export class SaveQueue {
  constructor({ save, onState = () => {} }) {
    this.save = save;
    this.onState = onState;
    this.pending = new Map(); // id -> { body, base }
    this.active = new Map(); // id -> running drain promise
    this.conflicts = new Map();
    this.done = Promise.resolve();
  }

  enqueue(id, body, baseModified) {
    const prev = this.pending.get(id);
    this.pending.set(id, { body, base: prev ? prev.base : baseModified });
    this.onState(id, 'queued');
    // A running drain loop picks up the new edit; callers await the same promise.
    if (!this.active.has(id)) this.active.set(id, this._drain(id));
    return this.active.get(id);
  }

  async _drain(id) {
    try {
      while (this.pending.has(id)) {
        const { body, base } = this.pending.get(id);
        this.pending.delete(id);
        this.onState(id, 'saving');
        try {
          const r = await this.save({ id, body, baseModified: base });
          // Next queued edit builds on what the server just accepted.
          const next = this.pending.get(id);
          if (next) next.base = r.lastModified;
          this.onState(id, 'saved', r);
        } catch (e) {
          if (e instanceof ConflictError) {
            this.conflicts.set(id, e);
            this.pending.delete(id);
            this.onState(id, 'conflict', e);
          } else {
            this.onState(id, 'error', e);
            throw e;
          }
        }
      }
    } finally {
      this.active.delete(id);
    }
  }

  resolveConflict(id) {
    this.conflicts.delete(id);
  }
}
