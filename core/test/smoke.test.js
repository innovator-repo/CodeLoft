import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CORE_VERSION } from '../src/index.js';

test('core exports a version', () => {
  assert.match(CORE_VERSION, /^\d+\.\d+\.\d+$/);
});
