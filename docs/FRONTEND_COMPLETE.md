# CampusFind · Frontend хүлээлгэн өгөх

2026-12-01. Л.Ирмүүн, frontend/PO. Суурь `origin/main@adba30a`, ажлын branch `feat/frontend-complete`. Энэ тэмдэглэл 8–15-р долоо хоногийн нэгтгэлийг хамарна. [Нэгдсэн API handoff](BACKEND_FRONTEND_HANDOFF.md) нь producer, permission, transaction, discovery, retry-ийн үндсэн заавар.

## Gap matrix

| Story    | Аудит эхлэхэд                                      | Одоо ашиглах UI                                                                                               | Серверийн үлдэгдэл                                       | Шалгалтын түвшин                                            | Owner                         |
| -------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------- |
| US-01/02 | Auth form, HttpOnly cookie                         | Login/logout, expired, blocked session; өөр tab-д нэвтрэлт солигдоход дахин уншина                            | SMTP delivery, JWT тусдаа ажил                           | Login/logout real browser; verify, lock, revoke PostgreSQL  | Ирмүүн / Нармандах            |
| US-03/08 | Public mask, secret contract                       | Зөвхөн participant бүтэн код үзнэ; finder асуулт тохируулна, claimant зөв/буруу/429 болон асуултгүй урсгалтай | Participant projection, hash, atomic lock, claimVerified | Fixture; бодит security acceptance хүлээнэ                  | Ирмүүн / Нармандах            |
| US-04/07 | LOST/FOUND form, validation, detail                | Existing form, local date, GUARD                                                                              | Campus timezone дүрэм                                    | Real create/list/detail, fixture boundary                   | Ирмүүн / Нармандах            |
| US-05    | Preview, хэсэгчлэн upload, retry                   | Optional photos байвал gallery, reload, зохиогч нэмэх/устгах, quota                                           | Storage, projection, idempotency                         | Fixture success; real upload 501                            | Ирмүүн / Нармандах / Амарболд |
| US-06    | Update/close гэрээ                                 | ACTIVE author 5 талбар засах, archive confirmation, 409 ба төлөв шинэчлэх                                     | Author permission, pending handover transaction          | Fixture edit/conflict; production route 501                 | Ирмүүн / Нармандах            |
| US-09/10 | URL query, filter, page, stale-response хамгаалалт | Бодит API client параметр дамжуулна                                                                           | Амарболдын query, Нармандахын facade                     | Baseline list real; filter/search success fixture, real 501 | Ирмүүн / Нармандах / Амарболд |
| US-11    | Contract                                           | Public comment, санамж, after/limit, submit хамгаалалт                                                        | Comments API                                             | Fixture comment render/write                                | Ирмүүн / Амарболд             |
| US-12    | Chat adapter                                       | Өөрийн чатууд, send/history, 5 секундийн polling, pagination                                                  | Participant-only CRUD                                    | Fixture send, poll, cleanup, role                           | Ирмүүн / Нармандах            |
| US-13    | Handover adapter                                   | Finder тухайн claimant-ийн чатыг сонгоно, хоёр тусдаа баталгаа ба reload                                      | Assignment unique, getChat.handoverId, atomic confirm    | Fixture хоёр хэрэглэгч; DB concurrency хүлээнэ              | Ирмүүн / Нармандах / Амарболд |
| US-14    | Notification adapter                               | List/read/after, хоёр сувгийн сонголт                                                                         | Өөрийн feed, outbox worker, SMTP                         | Fixture read/preferences; бодит delivery хүлээнэ            | Ирмүүн / Нармандах / Амарболд |
| US-15    | Report/moderation гэрээ                            | Report, ADMIN list/action/reason, баталгаатай target-аар block                                                | Moderation, audit/revoke transaction                     | Fixture report/resolve, self-block UI gate                  | Ирмүүн / Амарболд             |

## Код ба дараалал

1. Shared review — `packages/contracts/src/index.ts`, `scripts/generate-contract.mjs`, generated OpenAPI, contracts test. Хуучин response хүчинтэй; серверийн route status өөрчлөгдөөгүй.
2. App/shell review — `frontend/src/App.tsx`, `src/api/client.ts`. Public/auth болон private route gate, cookie/CSRF, 404/deep-link, session солиход цэвэрлэх.
3. Зар — `/posts`, `/posts/new/lost`, `/posts/new/found`, `/posts/:id`. `features/posts/{PostsPage,PostDetailPage,PostActions}.tsx` болон `shared/`. Засвар, зураг, comment, report, chat эхлүүлэхийг detail дээрээс ашиглана.
4. Чат — `/chats`, `/chats/:id`, `features/chat/ChatPages.tsx`. Сонгосон чатын participant ба зөв post дээр claim, assignment, handover. Private код зөвхөн тусад нь нээсэн үед ачаална.
5. `/notifications` → `features/notifications/NotificationsPage.tsx`; `/admin/reports` → `features/ModerationPage.tsx`. Async form, cursor, алдаа ба request cleanup → `features/workflow.tsx`. Замууд нь `frontend/src/`-ээс эхэлнэ.

## Ажиллуулах

Node 24/npm 11. Worktree-ийн root дээр доорх командыг ажиллуулна. API ажиллуулахын өмнө [SETUP](SETUP.md)-ийн DB, origin, mail тохиргоог бэлдэнэ. Байгаа .env-ээ хадгална.

```powershell
npm.cmd ci
npm.cmd run db:generate
npm.cmd run build
npm.cmd run dev:api
# Өөр терминал, ижил worktree
npm.cmd run dev:web
```

Вэб localhost:5173, API localhost:3000. Fixture нь зөвхөн `frontend/test/browser.mjs`, `workflow-browser.mjs`-д request intercept хийдэг. Энгийн dev/build үйлдвэрлэлийн client-ийг ашиглана. Planned route-тай локал сервер 501 үзүүлнэ.

```powershell
npm.cmd run check
npm.cmd run lint
npm.cmd test
npm.cmd run test -w @campusfind/web
npm.cmd run test -w @campusfind/contracts
git diff --check
# Playwright runtime/Chromium болон тусдаа test DB тохируулсны дараа
npm.cmd run test:browser -w @campusfind/web
if (([uri]$env:TEST_DATABASE_URL).AbsolutePath -ne '/campusfind_test') { throw 'Тусдаа test DB шаардлагатай' }
$env:DATABASE_URL = $env:TEST_DATABASE_URL
npm.cmd run db:deploy
npm.cmd run test:integration
npm.cmd run test:browser:api -w @campusfind/web
```

[Туршилтын орчин бэлдэх PowerShell заавар](FRONTEND_W10_11.md) дахь tmpfs PostgreSQL ба PLAYWRIGHT_MODULE/QA_CHROMIUM тохиргоог хэрэглэнэ. CI foundation-д frontend/contracts тус бүрийн unit болон тусдаа PostgreSQL integration алхам бий. Browser CI нэмэх бол Амарболд Chromium version, тусдаа DB service, screenshot retention-тай PR бэлтгэнэ.

## PO demo ба хүлээн авах дараалал

- [ ] Баталгаажсан хоёр өөр хэрэглэгчээр нэвтрэх. Finder FOUND/GUARD зар ба зураг нийтлэх. Нүүр, жагсаалт, detail дээр masked code, reload-д зураг; title, location, огноо, URL filter ба back/forward шалгах.
- [ ] Author зураг устгаж дахин нэмэх; upload дундаас таслах, retry-д зар давхардахгүй. Author зар засах, archive баталгаанаас буцах. Claimant-д edit/close байхгүй.
- [ ] Нийтийн comment бичих, шидэт HTML тэмдэг текстээр харагдах. Claimant чатаа нээж мессеж бичих; polling ба cursor үргэлжлүүлэх. Private кодоо нээж хаах. Чат солих, logout/back хийхэд өмнөх хүний код, мессеж харагдахгүй.
- [ ] Асуулттай үед буруу/locked/зөв хариуг шалгах. Асуултгүй зар дээр гараар тохиролцох. Finder тухайн чатаас эзэмшигч сонгоно. Pending үед archive → 409. Нэг тал батлаад reload, нөгөө тал батлахад completed. Гараар архивласан өөр зар дээр completed харагдахгүй.
- [ ] Мэдэгдлийг уншсан болгох, дараагийн хуудас нээх; хоёр сувгийг эсрэг утгаар хадгалах. Өөр хэрэглэгчийн feed өмнөх мэдэгдлийг агуулж болохгүй.
- [ ] MEMBER report гаргана. ADMIN шалтгаантай DISMISS/HIDE_POST, дараа нь зөв нийтлэгчийг блоклоно. Self-block, бусдын чат, шийдэгдсэн report дахин шийдэхийг тус бүр шалгах.
- [ ] 390px ба 1280px, Tab/Enter, хоосон жагсаалт, сүлжээ тасрах, session дуусах, retry, 404/deep-link шалгана. Staging дээр backend эзэдтэй хийсний дараа PO тэмдэглэнэ.

## Баталгаажуулалтын хүрээ

2026-12-01-нд локал Chromium fixture desktop 1280×900, mobile 390×844 дээр ажилласан. Page title, keyboard focus, overflow, runtime exception болон зориуд үүсгэсэн HTTP алдааг шалгадаг. Browser plugin энэ сессэд байгаагүй тул repo-ийн Playwright script ашиглав. Real browser болон PostgreSQL integration нь зөвхөн тусдаа `campusfind_test` (QA port 15439) ашигласан. Real browser login → LOST/FOUND → list/detail/reload → search/upload 501 → retry → logout/revoke дамжсан. Сервер хэрэгжээгүй story-ийн амжилтыг зөвхөн fixture дээр үзүүлнэ.

SMTP, staging deploy, олон хэрэглэгчийн бодит claim/confirm/moderation, storage compensation болон outbox concurrency нь backend/data owner-ийн дараагийн acceptance. Түүхэн Lab 11–13 тайлангийн тестийн тоог энэ шалгалтад нэмээгүй.

| 2026-12-01-нд ажиллуулсан шалгалт       | Үр дүн                                                                                                                                                                                                                                |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| npm run check, lint, git diff --check   | Тэнцсэн. 34 operation, 15 story, build/format/layer шалгасан.                                                                                                                                                                         |
| npm test                                | Backend unit/HTTP болон Lab 7 тэнцсэн. HTTP suite-д localhost холболт зөвшөөрсөн орчин ашиглав.                                                                                                                                       |
| Frontend unit/transport; contracts unit | 9/9, 6/6 тэнцсэн.                                                                                                                                                                                                                     |
| PostgreSQL integration                  | 1/1 тэнцсэн. Тусгаарласан tmpfs DB, нэг migration.                                                                                                                                                                                    |
| Playwright fixture                      | Desktop/mobile, keyboard, reload, partial upload, comments, report, participant-only identity, 429, хоёр талын confirm, 409, notification read/preferences, moderation gate, удаан хүсэлтийн үеийн polling ба чат солих тест тэнцсэн. |
| Real API/browser                        | Login, хоёр төрлийн зар, detail/reload, бодит 501, retry, logout тэнцсэн.                                                                                                                                                             |
| Хүлээгдэж буй баталгаа                  | Дээрх PO checklist-ийг staging-д бүтнээр хийх; шинэ API/DB транзакц, имэйлийн delivery, browser CI, бусад browser engine.                                                                                                             |

Chromium fixture-ийн 16 console error нь зориуд тасалсан эсвэл алдаа буцаасан HTTP хүсэлттэй холбоотой. Баригдаагүй JavaScript exception илрээгүй. Эхний regression StrictMode effect дахин mount хийхэд message GET давхар эхэлж байгааг илрүүлсэн. Эхний хүсэлтээс өмнө цуцлагдсан effect-ийг алгасдаг болгосны дараа удаан GET дээр дараагийн poll давхцаагүй.
