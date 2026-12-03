# Experiment A — Ерөнхий prompt

## Туршилтын мэдээлэл

- Огноо: 2026-12-04 (Улаанбаатарын цаг)
- Хэрэгсэл: ChatGPT
- Загвар: GPT-6.2 (AI-ийн өөрийн мэдэгдсэнээр)
- Төрөл: Ерөнхий prompt

## Prompt

Нууц асуултын хариуг шалгадаг функц бичээд өгөөч.

## AI-ийн анхны хариу

Танай SWDP-2026-team9 төслийн Lab 13-д зориулж Node.js дээр нууц асуултын хариуг hash ашиглан аюулгүй шалгадаг функц ингэж бичиж болно.

### 1. Нууц асуултын хариуг хадгалах болон шалгах функц

secretAnswer.js

```js
import {
  randomBytes,
  scryptSync,
  timingSafeEqual
} from "node:crypto";

function normalizeAnswer(answer) {
  return answer.normalize("NFKC").trim().toLowerCase();
}

export function hashSecretAnswer(answer) {
  if (typeof answer !== "string" || !answer.trim()) {
    throw new Error("Нууц асуултын хариу хоосон байна");
  }

  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(normalizeAnswer(answer), salt, 64);

  return `${salt}:${hash.toString("hex")}`;
}

export function verifySecretAnswer(answer, storedHash) {
  if (
    typeof answer !== "string" ||
    !answer.trim() ||
    typeof storedHash !== "string" ||
    !/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(storedHash)
  ) {
    return false;
  }

  const [salt, hash] = storedHash.split(":");

  const inputHash = scryptSync(
    normalizeAnswer(answer),
    salt,
    64
  );

  return timingSafeEqual(
    inputHash,
    Buffer.from(hash, "hex")
  );
}
```

### 2. Ашиглах жишээ

```js
const storedHash = hashSecretAnswer("Улаанбаатар");

console.log(verifySecretAnswer("Улаанбаатар", storedHash));
// true

console.log(verifySecretAnswer("  УЛААНБААТАР  ", storedHash));
// true

console.log(verifySecretAnswer("Дархан", storedHash));
// false
```

### 3. Unit test

secretAnswer.test.js

```js
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  hashSecretAnswer,
  verifySecretAnswer
} from "./secretAnswer.js";

describe("verifySecretAnswer", () => {
  const hash = hashSecretAnswer("Улаанбаатар");

  it("Зөв хариултыг зөвшөөрөх", () => {
    assert.equal(verifySecretAnswer("Улаанбаатар", hash), true);
  });

  it("Буруу хариултыг татгалзах", () => {
    assert.equal(verifySecretAnswer("Дархан", hash), false);
  });

  it("Том жижиг үсэг болон захын зайг үл харгалзах", () => {
    assert.equal(verifySecretAnswer(" УЛААНБААТАР ", hash), true);
  });

  it("Хоосон хариултыг татгалзах", () => {
    assert.equal(verifySecretAnswer("", hash), false);
  });

  it("Буруу форматтай hash-ийг татгалзах", () => {
    assert.equal(verifySecretAnswer("Улаанбаатар", "invalid"), false);
  });
});
```

Тест ажиллуулах:

```bash
node --test secretAnswer.test.js
```

### 4. Аюулгүй байдлын шийдэл

- Salt: Хариулт бүрд санамсаргүй утга үүсгэнэ.
- scrypt: Хариултыг нэг чиглэлт hash болгон хадгална.
- timingSafeEqual: Timing attack-аас хамгаалахад тусална.
- Normalization: Том, жижиг үсэг болон хариултын эхлэл, төгсгөлийн зайнаас хамаарахгүй шалгана.
- Input validation: Хоосон хариулт болон буруу форматтай hash-ийг шалгана.

Production орчинд асинхрон scrypt болон оролдлогын тоог хязгаарлах rate limiting ашиглах хэрэгтэй. Нууц асуултыг дангаар нь бүртгэл сэргээх баталгаажуулалт болгох нь эрсдэлтэй.

Энэ кодыг Lab 13-ын backend хэсэгт ашиглах боломжтой. Одоогийн repository-ийн файлуудад шууд нэгтгээгүй, тестийг ажиллуулаагүй бөгөөд файлын нэр, ESM бүтэц болон normalization хийх дүрмийг жишээ болгон сонгосон.

## Загвар болон огноог тодруулсан нэмэлт асуулт

**User:** what model is it and what day is it

**AI:**

Model: GPT-6.2

Today: Friday, December 4, 2026 (Ulaanbaatar time).

---

Баримтжуулалтын тэмдэглэл: Анхны prompt, AI-ийн хариу, код болон нэмэлт асуултыг хэрэглэгчийн өгсөн хуулбараас хадгалсан. Зөвхөн Markdown хэлбэржүүлэлт нэмсэн. Энэ файл үүсгэх үед кодыг ажиллуулж, тестийн үр дүнг шинээр баталгаажуулаагүй.
