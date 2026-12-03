import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;
const MAXMEM = 64 * 1024 * 1024;

/** Wrap node:crypto's callback API without importing another Node module. */
function scrypt(password, salt, keyLength, options) {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keyLength, options, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(derivedKey);
    });
  });
}

/** Normalize a secret answer consistently for hashing and verification. */
function normalizeAnswer(answer) {
  if (typeof answer !== 'string') throw new TypeError('Answer must be a string');
  const normalized = answer.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
  const characterCount = [...normalized].length;
  if (characterCount < 1 || characterCount > 100) {
    throw new RangeError('Answer must contain between 1 and 100 characters');
  }
  return normalized;
}

/** Encode bytes as canonical base64 so malformed stored values are rejected. */
function decodeBase64(value, expectedLength) {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u.test(value)) {
    return null;
  }
  const decoded = Buffer.from(value, 'base64');
  if (decoded.length !== expectedLength || decoded.toString('base64') !== value) return null;
  return decoded;
}

/**
 * Hash a normalized secret answer with a fresh random salt.
 * @param {string} answer Secret answer supplied by the user.
 * @param {{ randomBytes?: (size: number) => Buffer }} [deps] Injectable salt generator.
 * @returns {Promise<string>} Encoded scrypt parameters, salt, and digest.
 */
export async function hashSecretAnswer(answer, deps = {}) {
  const normalized = normalizeAnswer(answer);
  if (deps === null || typeof deps !== 'object') throw new TypeError('Dependencies must be an object');
  const createSalt = deps.randomBytes ?? randomBytes;
  if (typeof createSalt !== 'function') throw new TypeError('randomBytes must be a function');
  const salt = createSalt(SALT_LENGTH);
  if (!Buffer.isBuffer(salt) || salt.length !== SALT_LENGTH) {
    throw new TypeError('randomBytes must return a 16-byte Buffer');
  }

  const derivedKey = await scrypt(normalized, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: MAXMEM,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64')}$${derivedKey.toString('base64')}`;
}

/**
 * Verify an answer against the supported encoded scrypt representation.
 * @param {string} answer Candidate secret answer.
 * @param {string} stored Encoded scrypt parameters, salt, and digest.
 * @returns {Promise<boolean>} Whether the normalized answer matches.
 */
export async function verifySecretAnswer(answer, stored) {
  const normalized = normalizeAnswer(answer);
  if (typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (
    parts.length !== 6 ||
    parts[0] !== 'scrypt' ||
    parts[1] !== String(SCRYPT_N) ||
    parts[2] !== String(SCRYPT_R) ||
    parts[3] !== String(SCRYPT_P)
  ) {
    return false;
  }

  const salt = decodeBase64(parts[4], SALT_LENGTH);
  const expected = decodeBase64(parts[5], KEY_LENGTH);
  if (salt === null || expected === null) return false;

  const actual = await scrypt(normalized, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: MAXMEM,
  });
  return timingSafeEqual(actual, expected);
}
