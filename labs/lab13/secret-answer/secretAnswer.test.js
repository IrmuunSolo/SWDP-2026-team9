import test from 'node:test';
import assert from 'node:assert/strict';

import { hashSecretAnswer, verifySecretAnswer } from './secretAnswer.js';

test('accepts a matching answer', async () => {
  // Arrange
  const stored = await hashSecretAnswer('blue bicycle');

  // Act
  const matches = await verifySecretAnswer('blue bicycle', stored);

  // Assert
  assert.equal(matches, true);
});

test('rejects a different answer', async () => {
  // Arrange
  const stored = await hashSecretAnswer('blue bicycle');

  // Act
  const matches = await verifySecretAnswer('red bicycle', stored);

  // Assert
  assert.equal(matches, false);
});

test('normalizes Unicode, case, and repeated whitespace', async () => {
  // Arrange
  const stored = await hashSecretAnswer('Хар Цүнх');

  // Act
  const matches = await verifySecretAnswer('  хар   цүнх ', stored);

  // Assert
  assert.equal(matches, true);
});

test('applies Unicode NFKC normalization', async () => {
  // Arrange
  const stored = await hashSecretAnswer('ＡＢＣ');

  // Act
  const matches = await verifySecretAnswer('abc', stored);

  // Assert
  assert.equal(matches, true);
});

test('accepts one and one hundred normalized characters', async () => {
  // Arrange
  const oneCharacterHash = await hashSecretAnswer('я');
  const hundredCharacters = 'а'.repeat(100);
  const hundredCharacterHash = await hashSecretAnswer(hundredCharacters);

  // Act
  const oneMatches = await verifySecretAnswer('я', oneCharacterHash);
  const hundredMatches = await verifySecretAnswer(hundredCharacters, hundredCharacterHash);

  // Assert
  assert.equal(oneMatches, true);
  assert.equal(hundredMatches, true);
});

test('uses the injected random source to create a 16-byte salt', async (t) => {
  // Arrange
  const salt = Buffer.alloc(16, 7);
  const randomBytes = t.mock.fn(() => salt);

  // Act
  const stored = await hashSecretAnswer('my answer', { randomBytes });

  // Assert
  assert.equal(randomBytes.mock.callCount(), 1);
  assert.equal(randomBytes.mock.calls[0].arguments[0], 16);
  assert.equal(stored.split('$')[4], salt.toString('base64'));
});

test('uses a new random salt for repeated hashes', async () => {
  // Arrange
  const answer = 'same answer';

  // Act
  const first = await hashSecretAnswer(answer);
  const second = await hashSecretAnswer(answer);

  // Assert
  assert.notEqual(first, second);
});

test('rejects malformed and unsupported stored hashes without throwing', async () => {
  // Arrange
  const malformedValues = ['', 'scrypt$', 'scrypt$32768$8$1$bad$bad', 'scrypt$16384$8$1$!!!!$bad'];

  // Act
  const results = await Promise.all(malformedValues.map((value) => verifySecretAnswer('answer', value)));

  // Assert
  assert.deepEqual(results, [false, false, false, false]);
});

test('validates the answer type and normalized length', async () => {
  // Arrange
  const tooLong = 'а'.repeat(101);

  // Act + Assert
  await assert.rejects(hashSecretAnswer(null), TypeError);
  await assert.rejects(hashSecretAnswer('   '), RangeError);
  await assert.rejects(hashSecretAnswer(tooLong), RangeError);
});
