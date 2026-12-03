# Experiment B — Тодорхой prompt

## Туршилтын мэдээлэл

- Огноо: 2026-12-04 (Улаанбаатарын цаг)
- Хэрэгсэл: ChatGPT
- Загвар: GPT-6.2 (AI-ийн өөрийн мэдэгдсэнээр)
- Төрөл: Тодорхой prompt

## Prompt

Write an independent secret-answer hashing and verification module for the CampusFind project.

Requirements:
- Node.js 24, JavaScript ESM.
- Implement normalizeSecretAnswer, hashSecretAnswer and verifySecretAnswer.
- Normalize with Unicode NFKC, trim, collapse whitespace and lowercase.
- Validate answer length: 1–100 characters.
- Use node:crypto scrypt with N=16384, r=8, p=1, a 16-byte random salt and a 32-byte derived key.
- Use timingSafeEqual for verification.
- Store algorithm, parameters, salt and hash in a structured string.
- Reject malformed hashes and unsupported parameters safely.
- Throw TypeError for invalid answer types and RangeError for invalid lengths when hashing.
- Allow randomBytes dependency injection for deterministic tests.
- Never log or store plaintext answers.
- Include AAA-style unit tests using node:test and node:assert/strict, covering successful verification, incorrect answers, normalization, invalid inputs, malformed hashes and unique salts.
- Do not modify production application code.

Provide complete implementation and test code, followed by a brief explanation.

## AI-ийн анхны хариу

Worked for 35s
Below is a standalone secret-answer hashing and verification module for CampusFind, using JavaScript ESM and built-in Node.js APIs. It requires no external dependencies and does not modify any production application code.
12/12 tests passed
Tested on Node.js 22.16.0; designed for Node.js 24.
### 1. Module implementation

File: `secret-answer.mjs`

```js
import {
  randomBytes,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';

import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

const N = 16384;
const r = 8;
const p = 1;

const SALT_BYTES = 16;
const KEY_BYTES = 32;

const ALGORITHM = 'scrypt';
const PARAMETERS = `N=${N},r=${r},p=${p}`;

const FORMAT_LENGTH =
  ALGORITHM.length +
  PARAMETERS.length +
  3 +
  SALT_BYTES * 2 +
  KEY_BYTES * 2;

const OPTIONS = {
  N,
  r,
  p,
  maxmem: 32 * 1024 * 1024,
};

/**
 * Normalizes and validates a secret answer.
 *
 * @param {string} answer
 * @returns {string} Normalized answer
 * @throws {TypeError} If the answer is not a string
 * @throws {RangeError} If its normalized length is invalid
 */
export function normalizeSecretAnswer(answer) {
  if (typeof answer !== 'string') {
    throw new TypeError('Secret answer must be a string');
  }

  const normalized = answer
    .normalize('NFKC')
    .replace(/[\p{White_Space}\uFEFF]+/gu, ' ')
    .trim()
    .toLowerCase();

  const length = [...normalized].length;

  if (length < 1 || length > 100) {
    throw new RangeError(
      'Secret answer must contain 1–100 characters'
    );
  }

  return normalized;
}

/**
 * Hashes a secret answer using scrypt and a random salt.
 *
 * @param {string} answer
 * @param {object} [options]
 * @param {Function} [options.randomBytes] Salt generator
 * @returns {Promise<string>} Structured hash
 */
export async function hashSecretAnswer(
  answer,
  { randomBytes: generateSalt = randomBytes } = {},
) {
  const normalized = normalizeSecretAnswer(answer);

  const salt = generateSalt(SALT_BYTES);

  if (!Buffer.isBuffer(salt) || salt.length !== SALT_BYTES) {
    throw new TypeError(
      'Salt generator must return a 16-byte Buffer'
    );
  }

  const key = await scryptAsync(
    normalized,
    salt,
    KEY_BYTES,
    OPTIONS,
  );

  return [
    ALGORITHM,
    PARAMETERS,
    salt.toString('hex'),
    key.toString('hex'),
  ].join('$');
}

/**
 * Parses and validates a stored hash.
 *
 * @param {string} storedHash
 * @returns {{salt: Buffer, key: Buffer} | null}
 */
function parseStoredHash(storedHash) {
  if (
    typeof storedHash !== 'string' ||
    storedHash.length !== FORMAT_LENGTH
  ) {
    return null;
  }

  const [
    algorithm,
    parameters,
    saltHex,
    keyHex,
    ...extra
  ] = storedHash.split('$');

  if (
    extra.length !== 0 ||
    algorithm !== ALGORITHM ||
    parameters !== PARAMETERS ||
    !/^[0-9a-f]{32}$/.test(saltHex) ||
    !/^[0-9a-f]{64}$/.test(keyHex)
  ) {
    return null;
  }

  return {
    salt: Buffer.from(saltHex, 'hex'),
    key: Buffer.from(keyHex, 'hex'),
  };
}

/**
 * Verifies an answer against a stored hash.
 *
 * Invalid answers and malformed hashes return false.
 *
 * @param {string} answer
 * @param {string} storedHash
 * @returns {Promise<boolean>}
 */
export async function verifySecretAnswer(answer, storedHash) {
  const parsed = parseStoredHash(storedHash);

  if (!parsed) {
    return false;
  }

  let normalized;

  try {
    normalized = normalizeSecretAnswer(answer);
  } catch (error) {
    if (
      error instanceof TypeError ||
      error instanceof RangeError
    ) {
      return false;
    }

    throw error;
  }

  const candidate = await scryptAsync(
    normalized,
    parsed.salt,
    KEY_BYTES,
    OPTIONS,
  );

  return timingSafeEqual(candidate, parsed.key);
}

```

### 2. AAA-style unit tests

File: `secret-answer.test.mjs`

The tests follow the Arrange–Act–Assert (AAA) pattern and use only the built-in Node.js testing modules. Deterministic tests inject a fixed salt generator, while the unique-salt test uses the real cryptographic random generator.

```js
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizeSecretAnswer,
  hashSecretAnswer,
  verifySecretAnswer,
} from './secret-answer.mjs';

const fixedRandomBytes = (size) => Buffer.alloc(size, 0xab);

const fixedOptions = {
  randomBytes: fixedRandomBytes,
};

test('verifies a correct answer', async () => {
  // Arrange
  const answer = 'Blue Sky';
  const storedHash = await hashSecretAnswer(
    answer,
    fixedOptions,
  );

  // Act
  const result = await verifySecretAnswer(answer, storedHash);

  // Assert
  assert.equal(result, true);
});

test('rejects an incorrect answer', async () => {
  // Arrange
  const storedHash = await hashSecretAnswer(
    'Blue Sky',
    fixedOptions,
  );

  // Act
  const result = await verifySecretAnswer(
    'Green Sky',
    storedHash,
  );

  // Assert
  assert.equal(result, false);
});

test('normalizes NFKC, whitespace and case', () => {
  // Arrange
  const answer = '  ＣＡＦÉ\t\n  ＤＯＧ\u0085 ';

  // Act
  const result = normalizeSecretAnswer(answer);

  // Assert
  assert.equal(result, 'café dog');
});

test('equivalent Unicode answers verify', async () => {
  // Arrange
  const storedHash = await hashSecretAnswer(
    ' ＣＡＦÉ  DOG ',
    fixedOptions,
  );

  // Act
  const result = await verifySecretAnswer(
    'cafe\u0301\tdog',
    storedHash,
  );

  // Assert
  assert.equal(result, true);
});

test('rejects invalid answer types when hashing', async () => {
  // Arrange
  const inputs = [
    null,
    undefined,
    42,
    true,
    {},
    [],
    new String('answer'),
  ];

  // Act & Assert
  for (const input of inputs) {
    assert.throws(
      () => normalizeSecretAnswer(input),
      TypeError,
    );

    await assert.rejects(
      hashSecretAnswer(input, fixedOptions),
      TypeError,
    );
  }
});

test('rejects invalid normalized lengths when hashing', async () => {
  // Arrange
  const inputs = [
    '',
    ' \n\t ',
    'a'.repeat(101),
    '😀'.repeat(101),
    'ﬃ'.repeat(34),
  ];

  // Act & Assert
  for (const input of inputs) {
    assert.throws(
      () => normalizeSecretAnswer(input),
      RangeError,
    );

    await assert.rejects(
      hashSecretAnswer(input, fixedOptions),
      RangeError,
    );
  }
});

test('accepts both length boundaries after normalization', async () => {
  // Arrange
  const inputs = [
    '  a  ',
    '😀'.repeat(100),
  ];

  // Act
  const results = await Promise.all(
    inputs.map(async (answer) => {
      const storedHash = await hashSecretAnswer(
        answer,
        fixedOptions,
      );

      return verifySecretAnswer(answer, storedHash);
    }),
  );

  // Assert
  assert.deepEqual(results, [true, true]);
});

test('returns false for invalid verification answers', async () => {
  // Arrange
  const storedHash = await hashSecretAnswer(
    'answer',
    fixedOptions,
  );

  const inputs = [
    null,
    undefined,
    42,
    {},
    '',
    '  ',
    'a'.repeat(101),
  ];

  // Act
  const results = await Promise.all(
    inputs.map((answer) =>
      verifySecretAnswer(answer, storedHash)
    ),
  );

  // Assert
  assert.deepEqual(
    results,
    inputs.map(() => false),
  );
});

test('rejects malformed hashes and unsupported parameters', async () => {
  // Arrange
  const valid = await hashSecretAnswer(
    'answer',
    fixedOptions,
  );

  const [algorithm, params, salt, key] = valid.split('$');

  const inputs = [
    null,
    undefined,
    42,
    {},
    '',
    'not-a-hash',

    // Invalid format
    `${valid}$extra`,
    `${valid}\n`,

    // Unsupported algorithm
    valid.replace('scrypt', 'argon2'),

    // Unsupported parameters
    valid.replace('N=16384', 'N=32768'),
    valid.replace('r=8', 'r=9'),
    valid.replace('p=1', 'p=2'),

    // Invalid salt length
    [algorithm, params, salt.slice(2), key].join('$'),

    // Invalid hash length
    [algorithm, params, salt, key.slice(2)].join('$'),

    // Invalid salt encoding
    [
      algorithm,
      params,
      `zz${salt.slice(2)}`,
      key,
    ].join('$'),

    // Invalid hash encoding
    [
      algorithm,
      params,
      salt,
      `zz${key.slice(2)}`,
    ].join('$'),

    // Invalid trailing character
    [
      algorithm,
      params,
      salt,
      `${key.slice(0, -1)}\n`,
    ].join('$'),
  ];

  // Act
  const results = await Promise.all(
    inputs.map((hash) =>
      verifySecretAnswer('answer', hash)
    ),
  );

  // Assert
  assert.deepEqual(
    results,
    inputs.map(() => false),
  );
});

test('uses injected salt and produces a deterministic structured hash', async () => {
  // Arrange
  const sizes = [];

  const options = {
    randomBytes(size) {
      sizes.push(size);
      return Buffer.alloc(size, 0xab);
    },
  };

  // Act
  const first = await hashSecretAnswer('answer', options);
  const second = await hashSecretAnswer('answer', options);

  // Assert
  assert.deepEqual(sizes, [16, 16]);
  assert.equal(first, second);

  assert.match(
    first,
    /^scrypt\$N=16384,r=8,p=1\$(?:ab){16}\$[0-9a-f]{64}$/,
  );
});

test('generates unique salts for repeated answers by default', async () => {
  // Arrange
  const answer = 'same answer';

  // Act
  const first = await hashSecretAnswer(answer);
  const second = await hashSecretAnswer(answer);

  // Assert
  assert.notEqual(
    first.split('$')[2],
    second.split('$')[2],
  );

  assert.notEqual(first, second);

  assert.equal(
    await verifySecretAnswer(answer, first),
    true,
  );

  assert.equal(
    await verifySecretAnswer(answer, second),
    true,
  );
});

test('rejects invalid injected salt generators', async () => {
  // Arrange
  const generators = [
    () => Buffer.alloc(15),
    () => Buffer.alloc(17),
    () => 'not a buffer',
  ];

  // Act & Assert
  for (const generateSalt of generators) {
    await assert.rejects(
      hashSecretAnswer('answer', {
        randomBytes: generateSalt,
      }),
      TypeError,
    );
  }
});

```

### 3. Running the tests

Keep both files in the same directory, independently of the production application.
```text
secret-answer/
secret-answer.mjs
secret-answer.test.mjs
```

Run:

```bash
node --version
node --test secret-answer.test.mjs
```

Actual test results from my execution:
All tests passed
12 unit tests · 0.85 seconds
Passed
12
Failed
0
Skipped
0

### 4. Brief explanation

Hashing and verification flow

Stored hash format
`scrypt$N=16384,r=8,p=1$<salt_hex>$<hash_hex>`
Algorithm
Parameters
Salt
Derived key
Algorithm
scrypt
Parameters
N=16384, r=8, p=1
Random salt
16 bytes / 32 hex characters
Derived key
32 bytes / 64 hex characters
The stored string contains everything necessary for verification without persisting the plaintext answer.
#### Requirements compliance

| Requirement | Implementation |
| --- | --- |
| JavaScript ESM | ES module imports and exports |
| Unicode NFKC normalization | normalize('NFKC') |
| Trim and collapse whitespace | Unicode-aware regular expression and trim() |
| Lowercase | toLowerCase() |
| Length validation | 1–100 Unicode code points |
| scrypt parameters | N=16384, r=8, p=1 |
| Random salt | 16 bytes |
| Derived key | 32 bytes |
| Timing-safe comparison | timingSafeEqual() |
| Structured storage | Algorithm, parameters, salt, hash |
| Malformed hash rejection | Strict parsing before derivation |
| Invalid answer types | TypeError when hashing |
| Invalid answer lengths | RangeError when hashing |
| Dependency injection | Optional randomBytes generator |
| Plaintext logging or storage | None |
| AAA unit tests | 12 passing tests |
| Production code changes | None |

#### Design decisions

Length is measured in Unicode code points after normalization, rather than JavaScript UTF-16 code units.
Verification returns false for invalid answers, malformed hashes and unsupported parameters.
Stored parameters are strictly validated before running scrypt, preventing malicious hash strings from requesting excessive computational resources.
Asynchronous scrypt avoids performing the expensive derivation synchronously on the main JavaScript thread.
Fixed salts are used exclusively for deterministic testing.
Security note: Secret answers can have low entropy and may be easy to guess. When eventually integrating this module into CampusFind, verification endpoints should also enforce rate limiting.
Testing limitation: All 12 tests were executed successfully in an isolated Node.js 22.16.0 environment. The implementation uses APIs supported by Node.js 24, but execution specifically under Node.js 24 remains to be verified. No production files or repository contents were modified.

## Загвар болон огноог тодруулсан нэмэлт асуулт

**User:** what model is it and what day is it

**AI:**

Model: GPT-6.2
Date: Friday, December 4, 2026
Timezone: Ulaanbaatar, Mongolia (UTC+8)


---

Баримтжуулалтын тэмдэглэл: Анхны prompt, AI-ийн хариу, код болон нэмэлт асуултыг хэрэглэгчийн өгсөн хуулбараас хадгалсан. Зөвхөн Markdown хэлбэржүүлэлт нэмсэн. Хариунд дурдсан 12/12 тестийн үр дүн нь AI-ийн тухайн туршилтын мэдэгдэл бөгөөд Node.js 22.16.0 орчинд ажиллуулсан гэж тэмдэглэсэн. Энэ файл үүсгэх үед кодыг дахин ажиллуулаагүй.
