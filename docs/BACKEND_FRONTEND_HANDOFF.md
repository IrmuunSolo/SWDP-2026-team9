# Frontend–Backend нэгтгэл ба хэрэгжүүлэлтийн заавар

2026-12-01 · Суурь `origin/main@adba30a`. API, storage, worker-ийн төлөвийг бодит controller/service-ээр тогтоов. Frontend ба энэ удаагийн шалгалтын үр дүнг [хүлээлгэн өгөх тэмдэглэлээс](FRONTEND_COMPLETE.md) үзнэ үү.

## Эх баримт ба хариуцлага

- HTTP DTO, enum, operationId: [contracts](../packages/contracts/src/index.ts). Generated [API хүснэгт](api/routes.md), [OpenAPI](api/openapi.json)-г гараар өөрчлөхгүй.
- Бизнес дүрэм: [ARCHITECTURE](ARCHITECTURE.md); хуваарь: [DELIVERY_PLAN](DELIVERY_PLAN.md). Энэ заавар гэрээг орлохгүй.
- Ирмүүн: frontend. Нармандах: auth/posts/chat/claim/handover/notifications/users API. Амарболд: database/storage/query/DevOps болон comments/admin API.
- [8–9 frontend](FRONTEND_W08_09.md), [10–11 frontend](FRONTEND_W10_11.md) баримтын хэрэгжилт, туршилтын түүхийг хадгал. Module бүрийн README нь нарийвчилсан ажлын эхлэл.

## Одоогийн бодит төлөв

| Хэсэг                      | Кодод байгаа зүйл                                          | Үлдсэн зүйл                                       |
| -------------------------- | ---------------------------------------------------------- | ------------------------------------------------- |
| Auth                       | Register/verify/login/logout/me, opaque HttpOnly session   | JWT нь тусдаа төлөвлөгөө; JWT болсон гэж үзэхгүй  |
| Post                       | Create/list/detail, pagination; frontend form/query/detail | Search/filter data seam идэвхтэй параметрт 501    |
| Photo                      | Preview, binary gallery, retry, delete UI                  | Нармандах HTTP permission, Амарболд storage/quota |
| Chat/Handover/Notification | Чат, polling, хоёр баталгаа, мэдэгдэл ба preference дэлгэц | Серверийн service/controller/worker               |
| Secret/Identity            | Claim, асуулт, participant identity дэлгэц                 | Participant guard, verification/identity API      |
| Edit/Close/Comments/Admin  | ACTIVE author edit/close, comment, report, moderation form | DB болон HTTP хэрэгжилт                           |

Prisma model, module README | UI болон бодит service/controller/worker |
| Secret/Identity | Input/response гэрээ, Prisma талбар | Participant guard, verification/identity API ба UI |
| Edit/Close/Comments/Admin | Contracts, module README | API хэрэгжилт ба UI |

Prisma model, contract эсвэл adapter байгаа нь feature ажиллаж байна гэсэн үг биш. `AppModule` одоогоор AuthModule, PostsModule, PlannedModule-ийг холбоно. PlannedController нь бодит resource permission шалгалтыг орлохгүй; 501 reservation юм.

## HTTP холболт

- Frontend бүх feature-д [api/client.ts](../frontend/src/api/client.ts)-ийг хэрэглэнэ. API prefix `/api/v1`, `credentials: include`, mutation-д `X-CampusFind: web`. Cookie нэр `campusfind_session`; raw token-ийг localStorage/URL-д бүү хадгал.
- Одоогийн CSRF middleware нь mutation header болон өгөгдсөн Origin-ийг `WEB_ORIGIN`-тай тулгана. CORS/CSRF-ийг алдаа дарах зорилгоор сулруулахгүй.
- JSON success: `{data: ...}`; error: `{error:{code,message,requestId,details?}}`. Validation details нь `{path,message}` жагсаалт. Status болон error code-ийг frontend consumer-тэй хамт тохирно.
- Multipart нь FormData-ийн нэг `file`; Content-Type boundary-г browser үүсгэнэ. GET photo нь JSON биш JPG/PNG binary; client энэ замыг тусад нь уншина.
- 401 нь session-expired урсгал; 403 нь эрх/бүртгэлийн хязгаар; 404 нь үл харагдах resource; 409 нь төлөвийн зөрчил; 429 нь оролдлогын хязгаар; 501 нь хэрэгжээгүй ажил. Шинэ error code-ийг contract/consumer тесттэй хамт тодорхойл.
- Identity-г `req.user.id`-аас авна; authorId/senderId/finderId/ownerId/role-ийг дурын body-оос итгэж авахгүй. Role guard дээр нэмээд resource membership шалгана.

## Frontend-ийг бүрэн холбоход дутуу гэрээнүүд

### Хамтарсан review-д оруулах optional projection

Дараах нэмэлтүүдийг энэ ажлын модны shared schema, OpenAPI ба consumer уншина. Үндсэн сервер эдгээрийг одоогоор нийлүүлэхгүй. Өмнөх payload хүчинтэй. Талбар ирээгүй үед хуучин серверийн хоосон жагсаалт, баталгаажаагүй claim, эсвэл шинэ handover бий болсон гэж дүгнэхгүй.

| Нийлүүлэгч                         | Жишээ (DTO-ийн нэмэлт хэсэг)                                  | Утга ба acceptance                                                                                                                                                                                                              |
| ---------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Нармандах + Амарболд, list/getPost | `{"photos":[],"closedReason":"AUTHOR_ARCHIVED"}`              | Зургийн массив ирвэл бүрэн жагсаалт. Хоосон массив бол зураггүй, omitted бол discovery байхгүй. Зөвхөн id/url/mimeType/bytes. List → detail → reload турших, private storageKey задруулахгүй.                                   |
| Нармандах, getChat                 | `{"handoverId":null,"claimVerified":false}`                   | Тухайн чатад оноосон handover UUID ба тухайн claimant-ийн баталгааг session эрхээр шүүнэ. Өөр чатад ID өгөхгүй. Хоёр тал reload → getHandover, гуравдагч этгээдийн lookup → 403/404.                                            |
| Амарболд, adminReports             | `{"reportedAuthorId":"11111111-1111-4111-8111-111111111111"}` | Post.authorId-аас admin list DTO-д гаргана. Reporter ба author өөр байхад зөв target; omitted эсвэл өөрийн ID бол block control гарахгүй.                                                                                       |
| Нармандах + Амарболд, getPhoto     | `Content-Type: image/png` + bytes                             | Route output `binaryImage`-ийг generator/client хамт уншина. JSON болон буруу MIME-г client татгалзана.                                                                                                                         |
| Нармандах + Амарболд, uploadPhoto  | `Idempotency-Key: 22222222-2222-4222-8222-222222222222`       | Нэг сонгосон файл, нэг түлхүүр. Ижил actor/post/key ба файлтай retry-д өмнөх DTO; өөр файлтай бол 409. Хуучин client header-гүй ажиллана. Response алга болсны дараах replay-г DB unique, quota, compensation-тай хамт батална. |

**Cursor-ийн санал.** Messages өсөх, comments/notifications/adminReports буурах `(createdAt,id)` дараалалтай. Эхний хүсэлт after-гүй, дараагийнх өмнөх сүүлийн UUID-г хассан үргэлжлэл. Default 20, дээд 50. Богино буюу хоосон page төгсгөл; message poll сүүлчийн ID-г хадгалж дахин шалгана. Танихгүй/өөр resource-ийн cursor → 400, мэдээлэл задруулахгүй. Ижил timestamp, яг 20 мөр + хоосон tail, хооронд нь шинэ мөр нэмэхэд хуучин мөр давхцахгүйг шалгана. Одоогийн array хэлбэрийг хадгална.

**Огноо.** Одоогийн frontend local calendar, PostsService UTC өдрөөр future-date шалгадаг. PO/Нармандахад санал болгож буй бодлого нь Asia/Ulaanbaatar сургуулийн календарь, date-only дамжуулалт. 00:01 болон 23:59-д frontend/server ижил өдөр зөвшөөрөх тест шаардлагатай.

**Preference.** Одоогийн гэрээ зөвхөн PATCH. UI хоёр сувгийг сонгох хүртэл одоогийн төлөв мэт утга харуулахгүй. Хадгалсан тохиргоог reload дээр уншуулах шаардлагатай бол private me DTO-д optional preferences санал болгоно.

## Модулийн хэрэгжүүлэх дараалал ба бизнес дүрэм

### 1. Query, зураг, post visibility

- Амарболд `searchWhere`, `filtersWhere`, FileStore-ийг бодит болгоно; Нармандах Posts API adapter-тэй холбоно. SQL parameterized; бүх filter AND, count ба items ижил predicate-тэй, тогтвортой order/tie-breaker хэрэглэнэ.
- ACTIVE болон харагдах author-ийн заруудыг нийтлэг жагсаана. CLOSED/HIDDEN, blocked author, өөр хүний ID-гаар detail/photo унших visibility-г нэг бодлогоор шалга. Одоогийн getPost нь CLOSED зарыг зөвхөн author-д харуулдаг; өөрчлөх бол contract/тесттэй хамт тохир.
- Upload: author, post төлөв, JPG/PNG magic bytes, файл `<5*1024*1024`, нийт ≤3. Зэрэгцээ 4 upload quota-г давахгүй. DB/file save-ийн хэсэгчилсэн алдаанд orphan cleanup/compensation хэрэгтэй; файл нь DB transaction-аар автоматаар буцдаггүй.
- Delete нь зөв post-photo холбоог шалгаж, давтан/байхгүй resource-ийн бодлогыг тогтоо. Browser preview validation нь серверийн хамгаалалт биш.

### 2. Private chat ба identity

- [Chat README](../backend/src/modules/chat/README.md): зөвхөн өөр хүний ACTIVE FOUND post дээр чат нээнэ. Author/finder ба claimant хоёр өөр хүн. `(postId,claimantId)` unique-г concurrent create үед баримтална; 200/201 бодлогыг contract-д тусга.
- list/get/messages/send/secret/identity бүрд participant шалгана. ADMIN гэсэн шалтгаанаар бусдын чат, бүтэн код уншихгүй.
- Message sender=session; cursor зөв chat-д хамаарна; `(createdAt,id)` тогтвортой дараалал. Ижил timestamp, cursor алга/буруу/өөр chat, pagination давхцлыг тестэл.
- Public view зөвхөн masked student code. Full code нь тусгай identity route-оор зөвхөн тухайн хоёр оролцогчид; browser cache/state-ийг logout/chat солиход цэвэрлэнэ.

### 3. Secret ба owner assignment

- [Verification README](../backend/src/modules/posts/verification/README.md): setSecret нь FOUND author, getSecret нь participant, verifyClaim нь зөвхөн claimant. Route-ийн PARTICIPANT metadata ганцаараа claimant-only дүрэм биш.
- Answer: trim + NFKC + Монгол lowercase normalization, salted hash. Answer/hash-ийг response, log, outbox, public comment-д бүү гарга.
- Нэг чатад 5 оролдлого/10 минутын counter/lock атомик шинэчлэгдэнэ. Exact reset/success бодлогыг тодорхой тестэл. Verified claim байвал асуулт солих 409. Асуултгүй үед гараар нотлох урсгалыг UI-д тодорхой ялга.
- assignOwner: finder session → сонгосон chat → server-ийн claimantId. Өөр post-ийн chat, өөрийн ID, баталгаажаагүй claim-ийг хоригло. Нэг post-д unique handover; өөр owner сонгох 409. Verified state ба secret өөрчлөлтийн race-ийг transaction-д шийд.

### 4. Handover ба manual archive

- [Handover README](../backend/src/modules/handover/README.md): хоёр өөр participant тус тус батална; нэг хүн хоёр талыг баталж чадахгүй. Давтан confirm idempotent.
- Зэрэг ирсэн confirm хүсэлтэд lost update үүсэхгүй lock/atomic update хэрэглэ. Хоёр баталгаа → completedAt + post CLOSED + outbox нэг transaction.
- [Editing README](../backend/src/modules/posts/editing/README.md): зөвхөн author ACTIVE post засна. type/author/status/secret-ийг update body-оос өөрчлөхгүй.
- Manual close нь CLOSED + closedReason=AUTHOR_ARCHIVED, completedAt үүсгэхгүй. Pending handover байвал 409. Close/confirm/hide/block зэрэгцэх бодлогыг owner-ууд хамт тодорхойлж тестэл.

### 5. Comments, notification, moderation

- [Comments](../backend/src/modules/comments/README.md), [Admin](../backend/src/modules/admin/README.md): Амарболдын API. Comment нь харагдах ACTIVE post-д, author=session, max1000; raw HTML render хийхгүй, нууц нотолгоо бүү бич гэсэн UI санамжтай.
- Report/moderate нь reason, эрх, төлөв шалгана. Resolution + AuditLog нэг transaction. HIDE_POST → HIDDEN; self-block 409; block → blockedAt + бүх session revoke. Нууц чатад admin bypass байхгүй.
- [Notifications](../backend/src/modules/notifications/README.md): зөвхөн өөрийн жагсаалт/read/preferences. Хоёр сувгийн preference тусдаа. Outbox producer нь бизнесийн transaction-тай хамт, worker retry/backoff ба event idempotency-тай байна.
- SMTP унасан ч post/message хадгалалт rollback хийхгүй. Хүлээн авагчийг сервер тооцно; self-notification болон давхардлыг хоригло. ≤5 минутын зорилгыг хэмжилтгүйгээр биелсэн гэж тэмдэглэхгүй.

## Шалгах матриц ба Done

Feature бүрд input/output schema, happy path, 400/401/403/404/409/429 (хамаарах нь), 501 reservation, retry ба duplicate хүсэлтийн тест нэм. Наад зах нь finder, claimant, outsider, ADMIN, blocked/unverified user гэсэн ялгаатай identity-гаар шалга.

Заавал PostgreSQL integration тест: зэрэгцээ upload quota; chat unique; claim lock; owner assignment race; хоёр confirm зэрэгцэх; manual close/confirm зөрчил; block/session revoke; notification duplicate/retry. Mock тест нь эдгээр DB race-ийг батлахгүй.

Backend module-ийг PlannedModule-ийн өмнө холбоод contract/status/docs/tests-ийг хамт шинэчил. Frontend fixture pass, бодит API integration pass, production/deploy pass-ийг тус тусад нь тайлагна. 501-г fake success болгохгүй, нэг давхарга дууссан тул story бүхэлдээ Done гэж үзэхгүй.

```powershell
# Repo root: dependency ба DB client бэлэн орчинд
npm.cmd run check
npm.cmd run lint
npm.cmd test
npm.cmd run test -w @campusfind/web
git diff --check
# Зөвхөн тусдаа campusfind_test DB тохируулсны дараа:
npm.cmd run test:integration
npm.cmd run test:browser -w @campusfind/web
npm.cmd run test:browser:api -w @campusfind/web
```

Browser script-ийн runtime/test DB env-ийг [FRONTEND_W10_11](FRONTEND_W10_11.md), серверийн setup-ийг [SETUP](SETUP.md)-аас ав. Local: web 5173/API 3000/Mailpit 8025. Compose нь одоогийн `devops/compose.lab09.yaml`-ийг шалгаж, host 15173/13000/18025 ба container service name-уудыг ялгана. Root `.env`-ийг дарж бичихгүй; secret commit хийхгүй; development DB/volume-г устгахгүй.

## PR review-д өгөх мэдээлэл

OperationId ба source файлууд; implemented/planned төлөв; request/response жишээ; resource permission; state transition; transaction/idempotency; алдааны код; schema/migration dependency; frontend consumer; ажиллуулсан тест/үр дүн; ажиллуулаагүй шалгалтын шалтгааныг бич. Хамтарсан PR-ийг supplier/consumer owner-ууд review хийнэ.

## Дэлгэцээс HTTP үйлдэл олох

Доорх файлууд `frontend/src/features/` дотор байна. Амжилттай JSON хариу `data` талбарт орно. `—` бол body байхгүй. Дэлгэрэнгүй required/nullable/enum болон HTTP status-ыг [generated OpenAPI](api/openapi.json)-аас operationId-аар олно.

| Browser зам ба consumer                          | Operation           | HTTP /api/v1                                 | Эрх         | Input → data                                                              |
| ------------------------------------------------ | ------------------- | -------------------------------------------- | ----------- | ------------------------------------------------------------------------- |
| AuthPage, App · /login, /register, /verify-email | `register`          | `POST /auth/register`                        | PUBLIC      | registerSchema → messageSchema                                            |
| AuthPage, App · /login, /register, /verify-email | `verifyEmail`       | `POST /auth/verify-email`                    | PUBLIC      | verifySchema → messageSchema                                              |
| AuthPage, App · /login, /register, /verify-email | `login`             | `POST /auth/login`                           | PUBLIC      | loginSchema → authResultSchema                                            |
| AuthPage, App · /login, /register, /verify-email | `logout`            | `POST /auth/logout`                          | MEMBER      | — → messageSchema                                                         |
| AuthPage, App · /login, /register, /verify-email | `me`                | `GET /users/me`                              | MEMBER      | — → userSchema                                                            |
| PostForm · /posts/new/{lost,found}               | `createPost`        | `POST /posts`                                | MEMBER      | createPostSchema → postSchema                                             |
| PostsPage · /posts                               | `listPosts`         | `GET /posts`                                 | MEMBER      | — → pagedPostsSchema                                                      |
| PostDetailPage, PostActions · /posts/:id         | `getPost`           | `GET /posts/{postId}`                        | MEMBER      | — → postSchema                                                            |
| PostDetailPage, PostActions · /posts/:id         | `updatePost`        | `PATCH /posts/{postId}`                      | AUTHOR      | updatePostSchema → postSchema                                             |
| PostDetailPage, PostActions · /posts/:id         | `closePost`         | `POST /posts/{postId}/close`                 | AUTHOR      | — → postSchema                                                            |
| PostDetailPage, PostActions · /posts/:id         | `uploadPhoto`       | `POST /posts/{postId}/photos`                | AUTHOR      | multipart file → photoSchema                                              |
| PostDetailPage, PostActions · /posts/:id         | `getPhoto`          | `GET /photos/{photoId}`                      | MEMBER      | — → 'binaryImage'                                                         |
| PostDetailPage, PostActions · /posts/:id         | `deletePhoto`       | `DELETE /posts/{postId}/photos/{photoId}`    | AUTHOR      | — → messageSchema                                                         |
| PostDetailPage, PostActions · /posts/:id         | `createChat`        | `POST /chats`                                | MEMBER      | chatInputSchema → chatSchema                                              |
| ChatPages · /chats                               | `listChats`         | `GET /chats`                                 | MEMBER      | — → z.array(chatSchema)                                                   |
| ChatPages · /chats/:id                           | `getChat`           | `GET /chats/{chatId}`                        | PARTICIPANT | — → chatSchema                                                            |
| ChatPages · /chats/:id                           | `listMessages`      | `GET /chats/{chatId}/messages`               | PARTICIPANT | — → z.array(chatMessageSchema)                                            |
| ChatPages · /chats/:id                           | `sendMessage`       | `POST /chats/{chatId}/messages`              | PARTICIPANT | commentInputSchema → chatMessageSchema                                    |
| PostDetailPage, PostActions · /posts/:id         | `setSecret`         | `PATCH /posts/{postId}/secret`               | FINDER      | secretInputSchema → messageSchema                                         |
| ChatPages · /chats/:id                           | `getSecret`         | `GET /chats/{chatId}/secret`                 | PARTICIPANT | — → z.object({ question: z.string().nullable(), hasSecret: z.boolean() }) |
| ChatPages · /chats/:id                           | `verifyClaim`       | `POST /chats/{chatId}/verify-claim`          | PARTICIPANT | answerInputSchema → z.object({ verified: z.boolean() })                   |
| ChatPages · /chats/:id                           | `assignOwner`       | `POST /posts/{postId}/owner`                 | FINDER      | claimInputSchema → handoverSchema                                         |
| ChatPages · /chats/:id                           | `confirmHandover`   | `POST /handovers/{handoverId}/confirm`       | PARTICIPANT | — → handoverSchema                                                        |
| ChatPages · /chats/:id                           | `getHandover`       | `GET /handovers/{handoverId}`                | PARTICIPANT | — → handoverSchema                                                        |
| NotificationsPage · /notifications               | `listNotifications` | `GET /notifications`                         | MEMBER      | — → z.array(notificationSchema)                                           |
| NotificationsPage · /notifications               | `readNotification`  | `PATCH /notifications/{notificationId}/read` | MEMBER      | — → notificationSchema                                                    |
| NotificationsPage · /notifications               | `setPreferences`    | `PATCH /users/me/notification-preferences`   | MEMBER      | preferencesSchema → preferencesSchema                                     |
| ChatPages · /chats/:id                           | `chatIdentity`      | `GET /chats/{chatId}/identity`               | PARTICIPANT | — → z.array(z.object({ userId: idSchema, studentCode: z.string() }))      |
| PostDetailPage, PostActions · /posts/:id         | `listComments`      | `GET /posts/{postId}/comments`               | MEMBER      | — → z.array(commentSchema)                                                |
| PostDetailPage, PostActions · /posts/:id         | `createComment`     | `POST /posts/{postId}/comments`              | MEMBER      | commentInputSchema → commentSchema                                        |
| PostDetailPage, PostActions · /posts/:id         | `reportPost`        | `POST /posts/{postId}/reports`               | MEMBER      | reportInputSchema → reportSchema                                          |
| ModerationPage · /admin/reports                  | `adminReports`      | `GET /admin/reports`                         | ADMIN       | — → z.array(reportSchema)                                                 |
| ModerationPage · /admin/reports                  | `moderateReport`    | `PATCH /admin/reports/{reportId}`            | ADMIN       | moderationSchema → reportSchema                                           |
| ModerationPage · /admin/reports                  | `blockUser`         | `PATCH /admin/users/{userId}/block`          | ADMIN       | blockSchema → messageSchema                                               |

### API owner-ийн хүлээн авах туршилт

- **Засвар, archive.** PATCH `{"title":"Түлхүүр"}` → шинэ PostView. Author-аас бусад болон CLOSED дээр өөрчлөлтгүй. Хүлээлцэх явцад close → `{"error":{"code":"HANDOVER_PENDING","message":"Хүлээлцэх ажиллагаа явагдаж байна","requestId":"test-id"}}` (санал, 409). Нэгэн зэрэг close/assign хийхэд барьцаалсан post-ийн нэг зөв төлөв үлдэнэ.
- **Фото.** Дөрвөн upload-ийг barrier-аас зэрэг эхлүүл. Амжилт ≤3, DB мөр ба disk файл тохирно. Хадгалсны дараа response таслаад ижил түлхүүрээр явуулахад ганц файл үлдэнэ. File write/DB commit тус бүрийг алдуулж цэвэрлэгээг шалга.
- **Chat/identity/claim.** createChat `{"postId":"…"}`, sendMessage `{"body":"Номын санд уулзъя"}`. Ижил хосын зэрэгцээ create-д нэг чат. Зургаа дахь оролдлогыг зэрэг эхлүүлсэн ч lock давуулахгүй. Verify success `{"data":{"verified":true}}`; буруу хариунд false, lock үед 429. Нэг claimant-ийн lock бусад чатад үйлчлэхгүй. Нууц хариу, hash, бүтэн код public DTO/log/outbox-д гараагүйг шалга.
- **Хүлээлцэх.** Finder POST `{"chatId":"…"}`. Өөр өөр claimant-ийн зэрэгцээ assignment-д нэг handover үлдэнэ. Хоёр connection-оос confirm хийж нэг completedAt, нэг CLOSED post, нэг completion event шалга. Нэг талаас хоёр confirm хийхэд нөгөө туг false хэвээр. Алдаа оруулж бүх бичлэг хамт rollback болохыг шалга.
- **Сэтгэгдэл.** POST `{"body":"Хаана олсон бэ?"}` → CommentView. Hidden, blocked, closed post-д бичих хүсэлт хадгалахгүй. Текстэд HTML тэмдэг оруулахад browser текстээр харуулна. Cursor ба author mask шалга.
- **Мэдэгдэл.** PATCH `{"inApp":true,"email":false}` → `{"data":{"inApp":true,"email":false}}`. Төрөл (PostCreated, ChatMessageCreated, HandoverConfirmed) ба зөвшөөрөгдсөн postId л UI-д хэрэгтэй. Үл таних type-д ерөнхий тайлбар. А, Б хэрэглэгчийн id солигдоход read cross-user нөлөөгүй. Worker нэг event-ийг хоёр удаа авбал нэг recipient/channel delivery. SMTP тасраад сэргэхэд retry нь үндсэн үйлдлийг давтахгүй.
- **Moderation.** POST `{"reason":"Зар буруу ангилалтай"}`, шийдвэр `{"action":"HIDE_POST","reason":"Давхардсан зар"}`, block `{"blocked":true,"reason":"Давтан зөрчил"}`. Хоёр admin нэг OPEN report шийдэхэд нэг audit + нэг transition, нөгөө нь 409. HIDE + audit хоёул commit/rollback. Block-той зэрэг явсан session request болон дараагийн хүсэлтийн revoke шалга. ADMIN private identity уншиж чадахгүй.
