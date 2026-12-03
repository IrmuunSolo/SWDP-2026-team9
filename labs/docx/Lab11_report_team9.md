# Лаборатори 11 — Автомат тест бичих, CI Pipeline-д холбох

**Баг:** 9 · **Төсөл:** CampusFind / SWDP-2026-team9
**Огноо:** 2026-11-26 – 2026-12-01 · **Дараалал:** Г.Нармандах → Л.Ирмүүн → Э.Амарболд
**Тестийн сан:** `node:test` + `node:assert/strict` (Node 24)

## Зорилго

AAA (Arrange → Act → Assert) зарчмаар unit тест бичих, mock ашиглан гадаад хамаарлыг тусгаарлах, тестийг CI-д нэгтгэх. Бүх тест CampusFind-ийн үндсэн кодыг (`backend/`, `frontend/`, `packages/contracts/`) шууд шалгана. Тусдаа жишээ код ашиглахгүй.

Гарын авлага Jest-ийг жишээ болгосон ч «эсвэл» гэсэн сонголт өгсөн. Төсөл аль хэдийн `node:test` ашигладаг тул хоёр тестийн сан холихгүйн тулд түүнийг үргэлжлүүлэв. `t.mock.fn()` нь `jest.fn()`-тэй ижил үүрэгтэй.

## Г.Нармандах — `AuthService.login` (backend) — Хийгдсэн

**Branch:** `lab11/narmandakh-auth-tests` · **Суурь:** main `53756f7` · **Reviewer:** Л.Ирмүүн
**Файл:** `backend/test/unit/auth-login.test.ts`

### Яагаад энэ функц

`AuthService.login` нь нэвтрэлт ба 5 буруу оролдлогын дараах 10 минутын түгжээг (US-02) хариуцдаг аюулгүй байдлын гол урсгал. Өмнө нь зөвхөн PostgreSQL шаарддаг integration тестээр хамрагдаж байсан. Өгөгдлийн сангүйгээр хурдан ажиллах unit тест байгаагүй.

### Mock

`DbService` (Prisma)-ийг `t.mock.fn()`-ээр бүтээсэн хуурамч объектоор (`user.findUnique`, `user.update`, `session.create`, `$transaction`) орлуулж, `new AuthService(db, mail)` гэж шууд үүсгэсэн. Mock нь Prisma-гийн `{ increment: 1 }`-ийг дуурайж, update хийсний дараах мөрийг буцаадаг. Ингэснээр тест бүр DB-д ямар өгөгдөл бичих гэж байгааг (`mock.calls`) болон огт бичээгүйг (`mock.callCount() === 0`) шалгана. Нууц үгийн hash-ийг production-ий `hashPassword()`-оор үүсгэсэн.

### Тестүүд

| № | Тест | Төрөл | Assert |
| --- | --- | --- | --- |
| 1 | Зөв нууц үг → token, нийтийн хэрэглэгч | Хэвийн | 64 тэмдэгт hex token, 7 хоногийн хугацаа, `studentCodeMasked`, `passwordHash` ороогүй; тоолуур 0 болсон; session-д token-ий hash хадгалагдсан |
| 2 | Буруу нууц үг (1 дэх) | Хэвийн | 401 `INVALID_CREDENTIALS`, `failedAttempts: { increment: 1 }`, session үүсээгүй |
| 3 | 5 дахь буруу оролдлого | Хил | 429 `LOGIN_LOCKED`, `lockedUntil` = одоо + 10 минут |
| 4 | Бүртгэлгүй и-мэйл | Хил | Буруу нууц үгийнхтэй яг ижил status ба хариу (account enumeration-гүй), DB-д бичээгүй |
| 5 | Түгжигдсэн хэрэглэгч зөв нууц үгтэй | Mock | 429; `user.update`, `session.create`, `$transaction` нэг ч удаа дуудагдаагүй |
| 6 | Түгжээ дууссаны дараах буруу оролдлого | Хил | Тоолуур 1-ээс эхэлж, `lockedUntil: null` |
| 7 | И-мэйл normalize, баталгаажаагүй бүртгэл | Mock | `findUnique` `student@example.edu`-ээр дуудагдсан; 403 `ACCOUNT_UNAVAILABLE` |

Шаардлага (хэвийн 2, хил 2, mock 1)-аас илүү 7 тест бичсэн.

### Тест алдаа барьж чадаж байгаа эсэх

Тест үргэлж ногоон гарвал ашиггүй. Иймд production кодыг түр эвдэж (mutation), тест унаж байгааг шалгаад кодыг буцаасан:

| Эвдсэн өөрчлөлт | Унасан тест |
| --- | --- |
| Түгжих хугацаа 10 → 1 минут | 3 |
| Түгжих босго 5 → 6 | 3 |
| Түгжээний шалгалтыг алгассан | 5 |

[Mutation шалгалтын гаралт](../lab11/narmandakh-mutation-check.txt)

### Үр дүн

| Шалгалт | Үр дүн |
| --- | --- |
| `npm test -w @campusfind/api` | 32/32 (өмнө 25, +7) |
| `npx eslint backend --max-warnings=0` | exit 0 |
| `npm run check` | PASS |

[Тестийн гаралт](../lab11/narmandakh-tests.txt). Шинэ файл `npm test`-ийн `dist/test/unit/*.test.js` хэв маягт автоматаар орсон тул `foundation.yml`-ийн «Unit and HTTP tests» алхам PR бүрд ажиллуулна. Production кодыг өөрчлөөгүй.

## Л.Ирмүүн — `postUi.ts` (frontend) — Хийгдсэн

**Branch:** `lab11/irmuun-postui-tests` · **Reviewer:** Э.Амарболд

Зарлалын форм, хайлтын URL, API алдааны мессежийг хариуцдаг `postUi.ts`-ийн дөрвөн функцэд AAA (Arrange → Act → Assert) бүтэцтэй таван unit тест нэмэв. Өмнөх болон шинэ тестүүд нэг `loadPostUi.mjs` туслах файлаар төслийн TypeScript модуль болон `@campusfind/contracts`-ийг ачаалдаг. Frontend-ийн `test` скрипт хоёр файлыг хоёуланг нь ажиллуулна.

| № | Тест | Төрөл | Arrange → Act → Assert | Үр дүн |
| --- | --- | --- | --- | --- |
| 1 | Нэвтрэлтийн хугацаа дуусах | Хэвийн | `ApiError(401)` үүсгээд `postError`-т дамжуулахад дахин нэвтрэх Монгол мессеж гарсан | PASS |
| 2 | Хоосон шүүлтүүр ба анхдагч хуудаслалт | Хэвийн | Хоосон утга, `page: 1`, `pageSize: 20` өгөөд `queryParams` дуудахад зөвхөн идэвхтэй `LOST` шүүлтүүр үлдсэн | PASS |
| 3 | URL-ийн хоосон зай ба танихгүй түлхүүр | Хил | `readQuery` нь хайлтын утгын захын зайг авч, хоосон болон танихгүй параметрийг хассан | PASS |
| 4 | Өнөөдөр ба маргаашийн огноо | Хил | Тогтмол өдрийн хувьд `validatePost` өнөөдрийн зарлалыг зөвшөөрч, маргаашийн огноонд `occurredOn` алдаа өгсөн | PASS |
| 5 | Шөнө дунд он солигдох | Mock | `t.mock.timers`-аар 12-р сарын 31-ний 23:59:59.999-д цаг тогтоов. 1 мс өнгөрсний дараа 1-р сарын 1-ний ижил зарлал зөвшөөрөгдсөн | PASS |

`Date`-ийг тест дотор тогтоосноор огнооны шалгалт тест ажиллуулсан бодит өдрөөс хамаарахгүй. `npm run test -w @campusfind/web` өмнө 4/4, дараа 9/9 амжилттай ажиллав. Frontend ESLint болон `npm run check` мөн амжилттай дууссан.

[`postUi.test.mjs`](../../frontend/test/postUi.test.mjs) · [Өмнөх гаралт](../lab11/irmuun-before.txt) · [Дараах гаралт](../lab11/irmuun-after.txt)

## Э.Амарболд — Contracts схем ба CI нэгтгэл — Хийгдсэн

**Хариуцсан гишүүн** Э.Амарболд · **Branch** `lab11/amarbold-contract-tests-ci` · **Reviewer** Г.Нармандах

Бүртгэл болон зарлал үүсгэхэд frontend, backend хоёрын ашигладаг гэрээг AAA (Arrange → Act → Assert) бүтэцтэй таван unit тестээр шалгав.

| № | Тест | Төрөл | Arrange → Act → Assert |
| --- | --- | --- | --- |
| 1 | Зөв бүртгэл | Хэвийн | Захдаа зайтай нэр, и-мэйл, оюутны кодыг `registerSchema`-д өгч, зайг авсан өгөгдөл буцсаныг шалгав |
| 2 | Зөв LOST зарлал | Хэвийн | Бүрэн LOST зарлалыг `createPostSchema`-д өгч, бүх талбар хэвээр буцсаныг шалгав |
| 3 | Нууц үгийн уртын хил | Хил | 11 ба 129 тэмдэгтэд `password` алдаа гарч, 12 ба 128 тэмдэгтийг зөвшөөрснийг шалгав |
| 4 | Оюутны код ба илүү талбар | Хил | Жижиг үсэгтэй болон 8 оронтой кодын алдааг `studentCode` дээр, илүү талбарын алдааг `unrecognized_keys` кодоор шалгав |
| 5 | Frontend схемийг дуудах | Mock | `t.mock.method()`-аар жинхэнэ `safeParse` дуудлагыг бүртгэж, `validatePost` оролтыг яг нэг удаа дамжуулсныг шалгав |

`npm run test -w @campusfind/contracts` командыг нэмсэн. Foundation workflow нь API болон Лаб 7-ын тестийн дараа frontend, contracts тестийг push болон PR бүрд ажиллуулна. Contracts-ийн локал 5/5 тест, ESLint болон `npm run check` амжилттай дууссан.

[Contracts тест](../../packages/contracts/test/schemas.test.mjs) · [Foundation workflow](../../.github/workflows/foundation.yml) · [Эхлэхийн өмнөх үр дүн](../lab11/amarbold-before.txt)

## Тестийн тоо

| Хүрээ | Өмнө | Дараа |
| --- | --- | --- |
| API unit | 25 | 32 (Нармандах +7) |
| Frontend | 4 | 9 (Ирмүүн +5) |
| Contracts | 0 | 5 (Амарболд +5) |
| Лаб 7 | 15 | 15 |
| **Нийт** | **44** | **61** |

## CI

| Гүйлт | Commit SHA | Ажиглалт |
| --- | --- | --- |
| [Санаатай унагасан Foundation #69](https://github.com/IrmuunSolo/SWDP-2026-team9/actions/runs/46573617873/job/142390524279) | `27dad516d1038710e65826b7764d1be67716492a` | `safeParse`-ийн дуудлагын хүлээлтийг 1-ээс 2 болгож өөрчлөхөд `validatePost calls the shared schema once with the input` тест `1 !== 2` алдаагаар унав. Contracts 4/5 тэнцэж, алхам exit 1-ээр дууссан. |
| [Засварласан Foundation #71](https://github.com/IrmuunSolo/SWDP-2026-team9/actions/runs/46573817114/job/142391195216) | `a9bed2d5ba70e327072836f4fcb83092df405c43` | Дуудлагын хүлээлтийг 1 болгож сэргээсний дараа frontend 9/9, contracts 5/5, PostgreSQL integration болон Foundation шалгалт амжилттай дуусав. |

![CI амжилттай](../lab11/01-ci-success.png)
![Санаатай унасан CI](../lab11/02-ci-failed.png)

## Нийт дүгнэлт

Тестийн тоо 44-өөс 61 болж нэмэгдэв. Backend-д өгөгдлийн санг mock хийж нэвтрэлтийн төлөвийг шалгав. Frontend-д цагийг тогтоож огнооны хилийг шалгав. Contracts-д схемийн дуудлагыг бүртгэж, frontend шалгалтын үед хуваалцсан гэрээг ашиглаж байгааг баталгаажуулав. Санаатай буруу хүлээлт тавихад Foundation contracts алхам дээр зогссон. Засварыг буцаасны дараа бүх тестийг дахин ажиллуулав.
