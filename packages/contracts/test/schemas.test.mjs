import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  chatSchema,
  reportSchema,
  postSchema,
  routes,
  createPostSchema,
  registerSchema,
} from '../dist/index.js';
import { loadPostUi } from '../../../frontend/test/loadPostUi.mjs';

test('optional discovery preserves legacy DTOs and limits public projections', () => {
  const id = '22222222-2222-4222-8222-222222222222',
    second = '33333333-3333-4333-8333-333333333333',
    createdAt = '2026-12-01T00:00:00.000Z';
  const author = {
    id,
    displayName: 'Тест',
    studentCodeMasked: 'T***',
    role: 'MEMBER',
    studentCode: 'private',
  };
  const post = {
    id,
    author,
    type: 'LOST',
    status: 'ACTIVE',
    title: 'Зар',
    description: 'Тайлбар',
    category: 'KEYS',
    location: 'MAIN',
    occurredOn: '2026-12-01',
    handoverMethod: null,
    guardLocation: null,
    createdAt,
  };
  assert.equal(postSchema.parse(post).photos, undefined);
  const photo = { id, mimeType: 'image/png', url: '/unused', bytes: 42, storageKey: 'private' };
  assert.equal(postSchema.parse({ ...post, photos: [photo] }).photos[0].storageKey, undefined);
  assert.equal(postSchema.parse(post).author.studentCode, undefined);
  const chat = { id, postId: id, createdAt, participants: [author, { ...author, id: second }] };
  assert.equal(chatSchema.parse(chat).claimVerified, undefined);
  const current = chatSchema.parse({
    ...chat,
    claimVerified: false,
    handoverId: null,
    answerHash: 'private',
  });
  assert.equal(current.answerHash, undefined);
  assert.equal(current.handoverId, null);
  assert.equal(
    reportSchema.parse({ id, postId: id, reason: 'Зөрчил', status: 'OPEN', createdAt })
      .reportedAuthorId,
    undefined,
  );
  assert.equal(routes.find((r) => r.id === 'getPhoto').output, 'binaryImage');
});
const registration = {
  displayName: 'Оюутан',
  email: 'student@example.edu',
  studentCode: 'B232270021',
  password: 'x'.repeat(12),
};
const lostPost = {
  type: 'LOST',
  title: 'Түлхүүр',
  description: 'Ногоон оосортой',
  category: 'KEYS',
  location: 'LIBRARY',
  occurredOn: '2026-01-15',
};

test('registerSchema accepts and trims a valid registration', () => {
  // Arrange
  const input = {
    ...registration,
    displayName: ' Оюутан ',
    email: ' student@example.edu ',
    studentCode: ' B232270021 ',
  };

  // Act
  const result = registerSchema.safeParse(input);

  // Assert
  assert.deepEqual(result, { success: true, data: registration });
});

test('createPostSchema accepts a valid LOST post', () => {
  // Arrange
  const input = { ...lostPost };

  // Act
  const result = createPostSchema.safeParse(input);

  // Assert
  assert.deepEqual(result, { success: true, data: lostPost });
});

test('registerSchema enforces the password length boundaries', () => {
  for (const [length, expected] of [
    [11, 'too_small'],
    [12, 'accepted'],
    [128, 'accepted'],
    [129, 'too_big'],
  ]) {
    // Arrange
    const input = { ...registration, password: 'x'.repeat(length) };

    // Act
    const result = registerSchema.safeParse(input);

    // Assert
    if (expected === 'accepted') {
      assert.deepEqual(result, { success: true, data: input });
    } else {
      assert.equal(result.success, false, `length ${length}`);
      const issues = result.error.issues.map(({ path, code }) => ({ path, code }));
      assert.deepEqual(issues, [{ path: ['password'], code: expected }]);
    }
  }
});

test('registerSchema rejects malformed student codes and unknown fields', () => {
  // Arrange
  const inputs = [
    { ...registration, studentCode: 'b232270021' },
    { ...registration, studentCode: 'B23227002' },
    { ...registration, extra: true },
  ];

  // Act
  const results = inputs.map((input) => registerSchema.safeParse(input));

  // Assert
  for (const result of results) assert.equal(result.success, false);
  const issues = results.map(({ error }) => error.issues.map(({ code, path }) => ({ code, path })));
  assert.deepEqual(issues, [
    [{ code: 'invalid_string', path: ['studentCode'] }],
    [{ code: 'invalid_string', path: ['studentCode'] }],
    [{ code: 'unrecognized_keys', path: [] }],
  ]);
  assert.deepEqual(results[2].error.issues[0].keys, ['extra']);
});

test('validatePost calls the shared schema once with the input', async (t) => {
  // Arrange
  const input = { ...lostPost, title: ' Түлхүүр ' };
  const { postUi } = await loadPostUi();
  const safeParse = t.mock.method(createPostSchema, 'safeParse');

  // Act
  const validation = postUi.validatePost(input);

  // Assert
  assert.equal(safeParse.mock.callCount(), 1);
  assert.deepEqual(safeParse.mock.calls[0].arguments, [input]);
  assert.deepEqual(validation, { result: { success: true, data: lostPost }, errors: {} });
});
