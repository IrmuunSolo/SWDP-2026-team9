import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadPostUi } from './loadPostUi.mjs';

const { client, postUi } = await loadPostUi();
const { ApiError } = client;
const { postError, queryParams, readQuery, validatePost } = postUi;
const validPost = {
  type: 'LOST',
  title: 'Түлхүүр',
  description: 'Ногоон оосортой',
  category: 'KEYS',
  location: 'LIBRARY',
};

test('postError shows a sign-in message for an expired session', () => {
  // Arrange
  const error = new ApiError(401, 'Unauthorized');

  // Act
  const message = postError(error);

  // Assert
  assert.equal(message, 'Нэвтрэлтийн хугацаа дууссан. Дахин нэвтэрнэ үү.');
});

test('queryParams omits empty filters and default pagination', () => {
  // Arrange
  const query = { page: 1, pageSize: 20, q: '', type: 'LOST', category: undefined };

  // Act
  const params = queryParams(query);

  // Assert
  assert.deepEqual(params, { type: 'LOST' });
});

test('readQuery trims known filters and discards whitespace-only or unknown keys', () => {
  // Arrange
  const search = '?q=+keys+&category=%20%09&unexpected=1&location=LIBRARY&page=2';

  // Act
  const query = readQuery(search);

  // Assert
  assert.deepEqual(query, { q: 'keys', location: 'LIBRARY', page: '2' });
});

test('validatePost accepts today and reports an occurredOn error for tomorrow', (t) => {
  // Arrange
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 10, 29, 12) });
  const today = { ...validPost, occurredOn: '2026-11-29' };
  const tomorrow = { ...validPost, occurredOn: '2026-11-30' };

  // Act
  const accepted = validatePost(today);
  const rejected = validatePost(tomorrow);

  // Assert
  assert.deepEqual(accepted, { result: { success: true, data: today }, errors: {} });
  assert.equal(rejected.result.success, true);
  assert.deepEqual(rejected.errors, { occurredOn: 'Ирээдүйн огноо оруулахгүй.' });
});

test('validatePost uses the mocked local day across midnight and a year boundary', (t) => {
  // Arrange
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 31, 23, 59, 59, 999) });
  const post = { ...validPost, occurredOn: '2027-01-01' };

  // Act
  const beforeMidnight = validatePost(post);
  t.mock.timers.tick(1);
  const afterMidnight = validatePost(post);

  // Assert
  assert.deepEqual(beforeMidnight.errors, { occurredOn: 'Ирээдүйн огноо оруулахгүй.' });
  assert.deepEqual(afterMidnight, { result: { success: true, data: post }, errors: {} });
});
