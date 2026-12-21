import test from 'node:test';
import assert from 'node:assert/strict';
import { isStoragePartitionAuthError } from './authHelpers';

test('isStoragePartitionAuthError detects missing initial state and partitioned storage codes', () => {
  assert.equal(
    isStoragePartitionAuthError(
      new Error('Unable to process request due to missing initial state. browser sessionStorage is inaccessible')
    ),
    true
  );
  assert.equal(isStoragePartitionAuthError({ code: 'auth/internal-error' }), true);
  assert.equal(isStoragePartitionAuthError({ code: 'auth/web-storage-unsupported' }), true);
  assert.equal(isStoragePartitionAuthError({ code: 'auth/popup-blocked' }), true);
  assert.equal(isStoragePartitionAuthError({ code: 'auth/network-request-failed' }), false);
});
