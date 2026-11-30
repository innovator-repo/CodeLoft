// Code Loft core library: plain JS, no UI or Salesforce dependency.
export const CORE_VERSION = '0.1.0';
export { FileIndex, fuzzyScore } from './fileIndex.js';
export { Cache, MemoryStore, IdbStore, cacheKey } from './cache.js';
export { Syncer } from './sync.js';
export { SaveQueue, ConflictError } from './saveQueue.js';
