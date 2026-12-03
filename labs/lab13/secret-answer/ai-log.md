# AI ашиглалтын тэмдэглэл — `hashSecretAnswer` / `verifySecretAnswer`

**Гүйцэтгэгч:** Г.Нармандах · **Анхны хуваарилалт:** Э.Амарболд
**Эцсийн implementation/test-д ашигласан хэрэгсэл:** Codex (GPT-6), үргэлжилсэн ажлын session, 2026-12-04; цаг тусад нь тэмдэглэгдээгүй.
**Хоёр шинэ-session prompt туршилт:** хийгдээгүй.

> Доорх A/B prompt-уудыг энэ ажлын туршилтын session-д явуулаагүй. Иймээс шинэ-session хариу байхгүй; зохиомол хариу нэмээгүй. Эцсийн implementation болон тестийг үргэлжилсэн Codex session-д боловсруулсан.

## 1. Тодорхойгүй prompt

Гарын авлагад заасан боловч шинэ, өмнөх түүхгүй AI session-д өгөөгүй prompt:

```text
Нууц асуултын хариуг шалгадаг функц бичээд өгөөч
```

### AI-ийн хариу (өөрчлөлтгүй)

Шинэ-session хариу аваагүй. Энэ туршилтыг гүйцэтгээгүй.

## 2. Тодорхой prompt

Гарын авлагад заасан боловч шинэ, өмнөх түүхгүй AI session-д өгөөгүй prompt:

```text
Node.js 24, ESM (export), зөвхөн node:crypto ашигласан, гадны dependency-гүй JavaScript дээр secretAnswer.js модуль бичээрэй. Их сургуулийн гээгдэл эд зүйлийн системд олдсон эд зүйлийн эзнийг нууц асуултын хариугаар шалгах цэвэр логик; HTTP, өгөгдлийн сан хамаарахгүй.

Функцүүд:
- export async function hashSecretAnswer(answer, deps) → string
- export async function verifySecretAnswer(answer, stored) → boolean
- deps: { randomBytes: (size) => Buffer } — salt үүсгэгчийг гаднаас өгнө (тестэд mock хийхийн тулд); өгөөгүй бол crypto.randomBytes.

Дүрэм:
1. Хариуг normalize хийнэ: Unicode NFKC, trim, дотрох олон хоосон зайг нэг болгох, жижиг үсэг (кирилл үсэг зөв ажиллах ёстой: "Хар Цүнх" ба "  хар   цүнх " ижил).
2. Normalize хийсний дараа 1–100 тэмдэгт; эс бол RangeError. answer string биш бол TypeError.
3. Hash: scrypt (N=16384, r=8, p=1, keylen=32), 16 байт санамсаргүй salt. Хадгалах формат: "scrypt$16384$8$1$<salt base64>$<hash base64>".
4. verifySecretAnswer нь crypto.timingSafeEqual ашиглаж харьцуулна.
5. stored формат буруу эсвэл параметр нь дэмжигдэхгүй бол алдаа шидэхгүй, false буцаана.
6. Нэг хариуг хоёр удаа hash хийхэд өөр үр дүн гарна (salt-аас болж).

Аюулгүй байдал: хариу болон hash-ийг log хийхгүй.

Мөн node:test ба node:assert/strict ашигласан, Arrange-Act-Assert бүтэцтэй secretAnswer.test.js бичээрэй: хэвийн 2 (зөв/буруу хариу), хилийн 2 (normalize, 1 ба 100 тэмдэгтийн хил), t.mock.fn()-ээр randomBytes-ийг mock хийж тогтмол salt ашиглагдсаныг шалгах 1 тест. ESLint recommended-д нийцсэн, JSDoc-той байна.
```

### AI-ийн хариу (өөрчлөлтгүй)

Шинэ-session хариу аваагүй. Энэ туршилтыг гүйцэтгээгүй.

## 3. Харьцуулалт

Харьцуулах хоёр хариу байхгүй тул ерөнхий ба тодорхой prompt-ийн туршилтын харьцуулалт хийгдээгүй.

## 4. Review

Гарын авлагын тодорхой prompt-ийн эх хариу байхгүй тул эцсийн тестүүдийг анхны AI хариу дээр ажиллуулаагүй. Байгаа implementation-д хийсэн final review-ийн зөрүү ба засвар:

| Байршил | Олдсон зүйл | Засвар |
| --- | --- | --- |
| `secretAnswer.js` — scrypt wrapper | Эхний implementation `node:util`-ийн `promisify` импортолсон нь зөвхөн `node:crypto` ашиглах шаардлагыг зөрчсөн. | `node:crypto` scrypt callback-ийг Promise-д ороосон helper ашигласан. |

Мөн final review-ээр зөвшөөрөгдсөн N/r/p утга, base64/буферийн уртын шалгалт, 32 байтын digest-ийн дараах `timingSafeEqual` хэрэглээг батлав. Эдгээр нь илэрсэн нэмэлт алдаа биш. Энэ нь хадгалагдсан кодын review; эх AI хариуны бүрэн review гэж ойлгож болохгүй.

## 5. Өөрийн хийсэн засвар

Эцсийн хувилбарт `node:util` import-ийг авч, crypto-only шаардлагад нийцүүлсэн. Final тестийн evidence [test-output.txt](./test-output.txt)-д: Lab 13 нийт 31/31, ESLint exit 0. Эх AI response хадгалагдаагүй, тусдаа prompt туршилт хийгдээгүй тул анхны хариутай мөр мөрөөр харьцуулсан засварын бүртгэл байхгүй.
