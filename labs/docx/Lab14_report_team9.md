# Лаборатори 14 — Prometheus, Grafana ашиглан хяналтын самбар

**Баг:** 9 · **Төсөл:** CampusFind / SWDP-2026-team9

**Огноо:** 2026-12-07 – 2026-12-08 · **Гүйцэтгэгч:** Г.Нармандах

**Branch:** `lab14/narmandakh-metrics-endpoint`

**Эх сурвалж:** repository root дахь лабораторийн PDF-ийн 16-р хуудас, «Лаборатори 13 — Prometheus, Grafana ашиглан хяналтын самбар байгуулах», 14-р долоо хоног, CLO4. Баг долоо хоногоор дугаарладаг учраас Lab 14 гэж нэрлэсэн. Дэлгэрүүлсэн шаардлага: [багийн заавар](../lab14/LAB14_TEAM9_GUIDE.md).

## Зорилго

CampusFind API-аас хүсэлтийн тоо, хариу өгөх хугацаа болон процессын хэмжилт цуглуулж, Prometheus-д хадгалах; Grafana-д дөрвөн panel-аар дүрслэх; хяналттай ачааллаар alert-ийн Pending, Firing болон сэргэлтийг шалгах. Үр дүнг эх код, provisioning тохиргоо, терминалын гаралт, бодит screenshot-оор баталгаажуулах.

## Анхны хуваарилалт ба бодит гүйцэтгэл

| Гишүүн      | Анх оноосон ажил                                        | Анх төлөвлөсөн reviewer |
| ----------- | ------------------------------------------------------- | ----------------------- |
| Г.Нармандах | Backend `/metrics`, Counter, Histogram, process metrics | Э.Амарболд              |
| Э.Амарболд  | Prometheus, Grafana, Compose, datasource, alert         | Л.Ирмүүн                |
| Л.Ирмүүн    | Dashboard, load generator, screenshot, дүгнэлт          | Г.Нармандах             |

Lab 14-ийн ажлыг Г.Нармандах бие даан гүйцээж байгаа бөгөөд бусад гишүүд Labs 15, 16-ыг хариуцна. Энэ хүснэгт анхны төлөвлөгөөг илэрхийлнэ; Амарболд, Ирмүүн эдгээр өөрчлөлтийг хэрэгжүүлсэн, тестэлсэн эсвэл review/approval өгсөн гэсэн баталгаа биш. Багийн review болон PR хараахан хийгдээгүй.

Нармандахын ажлын session-д өмнөх AI агент backend ба infrastructure-ийн ажлыг бэлтгэсэн; дараагийн Codex session dashboard/load-ийн дуусаагүй файлуудаас үргэлжлүүлж, хамгаалалтыг сайжруулан, бодит Docker/HTTP/Prometheus шалгалт, screenshot, тайланг бэлтгэв. AI тусламж ашигласныг ил тод тэмдэглэж байна. Нармандах commit-уудыг гараар хийсэн; агент commit, push, PR эсвэл merge хийгээгүй.

| Commit    | Баталгаажсан агуулга                                                    |
| --------- | ----------------------------------------------------------------------- |
| `ef0f62c` | Backend HTTP metrics, dependency/lockfile, HTTP тест                    |
| `78df76a` | Compose, Prometheus, alert, Grafana provisioning, эхний нотолгоо        |
| `c51ac22` | Дөрвөн panel, ачааллын скрипт, PromQL тест, бодит хэмжилт ба screenshot |

## Архитектур ба өгөгдлийн урсгал

```mermaid
flowchart LR
  Client[Web / load.mjs] --> API[NestJS API :3000]
  API --> DB[(PostgreSQL)]
  API --> Mail[Mailpit]
  Prom[Prometheus :9090] -->|GET /metrics, 5s| API
  Graf[Grafana :3001] -->|PromQL, datasource proxy| Prom
  Prom --> Rules[Alert evaluation, 5s]
  Prom --> TSDB[(Prometheus volume)]
  Graf --> Store[(Grafana volume)]
```

Backend хүсэлт дуусахад metric-ээ санах ойд шинэчилнэ. Prometheus өөрөө таван секунд тутам `/metrics`-ийг уншиж time series хадгалдаг pull загвартай. Grafana нь Prometheus-оос query хийж дүрслэнэ; backend-ээс шууд metric авахгүй. Alert rule-ийг Prometheus үнэлнэ. Alertmanager, и-мэйл эсвэл чат мэдэгдэл энэ лабораторид тохируулаагүй.

[Lab 9 Compose](../../devops/compose.lab09.yaml)-ийг [Lab 14 override](../../devops/compose.lab14.yaml)-тай хамт ажиллуулна. PostgreSQL, Mailpit, API, web, Prometheus, Grafana гэсэн зургаан сервис байна. API `13000`, web `15173`, Prometheus `9090`, Grafana `3001`, Mailpit `18025` портууд host-ийн `127.0.0.1` хаягт холбогдоно; PostgreSQL host порт нээгээгүй. Container сүлжээнд Prometheus API-г `api:3000`, Grafana Prometheus-ийг `prometheus:9090` гэж олно.

## Backend metric хэрэгжүүлэлт

[metrics.ts](../../backend/src/common/metrics.ts), [app.ts](../../backend/src/app.ts), [HTTP тест](../../backend/test/unit/metrics.test.ts).

Backend workspace-д `prom-client` **15.1.3** суулгаж root lockfile-тай нийцүүлсэн. `configureMetrics()` нь application бүрд тусдаа `Registry` үүсгэдэг. Нийтлэг глобал registry-д metric дахин бүртгэхээс зайлсхийсэн; ижил app дээр configure-ийг давтан дуудах зориулалтгүй.

| Metric                          | Төрөл                     | Label / нэгж                             | Зориулалт                                          |
| ------------------------------- | ------------------------- | ---------------------------------------- | -------------------------------------------------- |
| `http_requests_total`           | Counter                   | `method`, `route`, `status_code`; хүсэлт | Дууссан HTTP хариуг тоолно                         |
| `http_request_duration_seconds` | Histogram                 | Дээрх label; секунд                      | Хүсэлт эхэлснээс response `finish` хүртэлх хугацаа |
| `process_resident_memory_bytes` | Gauge                     | Байт                                     | Процессын RSS; V8 heap-ээс өргөн хэмжилт           |
| Default process/Node metrics    | Counter, Gauge, Histogram | Metric-ээс хамаарна                      | CPU, heap, event loop зэрэг нэмэлт хяналт          |

Histogram-ийн finite bucket хил: `0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5` секунд; client `+Inf`, `_sum`, `_count`-ийг экспортлоно. `res.once('finish')` ашигласнаар амжилттай хариунаас гадна 4xx/5xx дууссан хариу тоологдоно. Middleware нь CSRF болон throttle-оос өмнө байрлана. Холболт тасарч `finish` хүрээгүй хүсэлт тусдаа тоологдохгүй.

Route label нь Express-ийн бүртгэлтэй pattern (`/api/v1/posts/:postId` гэх мэт); бодит ID, query string, и-мэйл, token-ийг ашиглахгүй. Зам таараагүй бол `unmatched`, танигдаагүй HTTP method бол `OTHER` хэрэглэнэ. Энэ нь label-ийн cardinality-г хязгаарлана. Middleware-д эрт таслагдсан хүсэлтийн route мөн `unmatched` байж болно.

`GET /metrics` нь `api/v1` prefix-ээс гадуур Prometheus text format буцаана. Prometheus-ийн яг `/metrics` scrape хүсэлтийг application статистикаас хассан. Registry цуглуулах Promise алдаа өгвөл хувийн алдааны мэдээлэл задлахгүйгээр `500 Metrics unavailable` буцаана. Эхний бодит экспорт [narmandakh-metrics.txt](../lab14/narmandakh-metrics.txt), эцсийн Content-Type, health, 404 болон бүтэн экспорт [phase4-http.txt](../lab14/phase4-http.txt)-д байна.

## Prometheus, Grafana ба persistent storage

- Prometheus image: `prom/prometheus:v3.5.0`; retention **2 өдөр**.
- Grafana image: `grafana/grafana:12.1.0`.
- [prometheus.yml](../../devops/prometheus/prometheus.yml): scrape ба evaluation interval **5 секунд**, job `campusfind-api`, target `api:3000`, metrics path `/metrics`.
- [Datasource](../../devops/grafana/provisioning/datasources/prometheus.yaml): UID `prometheus`, URL `http://prometheus:9090`, server-side proxy.
- [Dashboard provider](../../devops/grafana/provisioning/dashboards/campusfind.yaml): `CampusFind` folder, файл дээр суурилсан provisioning.
- `campusfind-lab14_lab09_pg`, `campusfind-lab14_lab14_prometheus`, `campusfind-lab14_lab14_grafana` volume-ууд DB, time series болон Grafana төлөвийг хадгална. Тохиргоо, dashboard-ийг read-only bind mount-аар өгсөн.

Давтан асаахад өмнөх volume-уудыг ашигласан; бусад database, Docker volume, Kubernetes resource-ийг устгаагүй. Эцсийн `db:deploy` шалгалтаар pending migration байгаагүй. Readiness endpoint нь `SELECT 1` шалгадаг тул зөвхөн readiness ногоон байгаагаар schema migration бүрэн гэж үзэхгүй.

## Dashboard ба PromQL

Dashboard: **CampusFind API**, UID `campusfind-api`, refresh **5s**, time range **Last 15 minutes**. [Provisioned JSON](../../devops/grafana/dashboards/campusfind-api.json) нь дахин үүсгэх үндсэн эх сурвалж.

Бүх panel `job="campusfind-api"`-гаар хязгаарлагдана. Query төгсгөлийн `and on() (min(up{job="campusfind-api"}) == 1)` нь scrape down эсвэл target series байхгүй үед хуучин хэмжилтийг одоогийн амжилт мэт харуулахаас хамгаална. Олон instance нэмбэл энэ нөхцөл бүх instance эрүүл байхыг шаарддаг тул дахин загварчлах хэрэгтэй.

### Хүсэлтийн хурд

Нэгж: `req/s`. Counter-ийн 1 минутын rate-ийг route-аар нийлүүлнэ. Counter reset-ийг rate тооцоолол боловсруулна.

```promql
sum by (route) (rate(http_requests_total{job="campusfind-api"}[1m])) and on() (min(up{job="campusfind-api"}) == 1)
```

### Хариу өгөх хугацаа p95

Нэгж: `s`. Histogram bucket-ийн rate-ийг le хилээр нийлүүлж 0.95 quantile тооцно. Traffic байхгүй үед NaN/өгөгдөлгүй; 0 ms амжилт гэж орлуулахгүй.

```promql
histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{job="campusfind-api"}[1m]))) and on() (min(up{job="campusfind-api"}) == 1)
```

### HTTP 4xx/5xx хувь

Нэгж: `percentunit, 0–1`. Алдааны rate-ийг нийт rate-д хуваана. Алдааны series үүсээгүй боловч нийт traffic эерэг үед numerator-ийг 0 гэж үзнэ. Denominator 0 эсвэл missing үед утга гаргахгүй.

```promql
((sum(rate(http_requests_total{job="campusfind-api",status_code=~"4..|5.."}[1m])) or vector(0)) / sum(rate(http_requests_total{job="campusfind-api"}[1m]))) and on() (sum(rate(http_requests_total{job="campusfind-api"}[1m])) > 0) and on() (min(up{job="campusfind-api"}) == 1)
```

### Процессын RSS

Нэгж: `bytes`. API процессын resident memory. Host эсвэл бүх контейнерийн нийт санах ой биш.

```promql
process_resident_memory_bytes{job="campusfind-api"} and on() (min(up{job="campusfind-api"}) == 1)
```

Missing series, zero traffic, healthy traffic without error series, 50% error, scrape down гэсэн таван нөхцөлийг [PromQL fixture](../lab14/dashboard.promql.test.json)-ээр `promtool test rules` ажиллуулж баталгаажуулсан. Missing data-г бүхэлд нь `or vector(0)`-оор орлуулахгүй; графикийн тасарсан хэсгийг `spanNulls: false`-аар холбоогүй.

## Alert дүрэм ба бодит төлөвийн шилжилт

[alert.rules.yml](../../devops/prometheus/alert.rules.yml)-д хоёр дүрэм бий.

| Alert                       | Нөхцөл                                   | Үргэлжлэх хугацаа | Severity |
| --------------------------- | ---------------------------------------- | ----------------- | -------- |
| `CampusFindApiDown`         | `up{job="campusfind-api"} == 0`          | 30s               | critical |
| `CampusFindHighRequestRate` | `sum(rate(http_requests_total[1m])) > 5` | 30s               | warning  |

Эхний alert нь scrape амжилтгүй болохыг илэрхийлнэ; API-ийн бизнес үйлдэл эсвэл DB бүхэлдээ эрүүл байгааг батлахгүй. Хоёр дахь alert нь сүүлийн минутын дундаж **5 хүсэлт/секундээс их** төлөв 30 секунд үргэлжилбэл асна. Threshold нь сургалтын ачааллаар өдөөх зориулалттай; production хүчин чадлын дээд хязгаар гэж үзэхгүй. Одоогоор нэг scrape job бий; өөр job нэмэхэд high-rate rule-д job filter нэмэх шаардлагатай.

| Үйл явдал                           | Улаанбаатарын цаг, 2026-12-08 | Нотолгоо              |
| ----------------------------------- | ----------------------------- | --------------------- |
| Ачаалал эхэлсэн                     | 00:25:44 орчим                | Load log              |
| Pending нөхцөл эхэлсэн (`activeAt`) | 00:26:04.780                  | Prometheus rules API  |
| Firing анх ажигласан                | 00:26:39.531                  | Rules API, screenshot |
| Ачаалал дууссан                     | 00:27:20.901                  | 1800 хүсэлтийн log    |
| Inactive сэргэлт ажигласан          | 00:28:11.839                  | Rules API             |

5 секундийн evaluation болон polling-ийн улмаас ажигласан цаг яг transition болсон мөчөөс хойш байж болно. Нэг минутын rate цонх ачааллыг хэсэг хугацаанд хадгалдаг учир ачаалал зогсоод шууд alert арилахгүй. `CampusFindApiDown`-ийг энэ туршилтаар зориуд өдөөгөөгүй; rule ачаалагдсан, inactive байгааг шалгасан. [Төлөвийн бүрэн гаралт](../lab14/phase3-verification.txt).

## Ачааллын туршилт ба idle/load харьцуулалт

[load.mjs](../lab14/load.mjs) нь зөвхөн `localhost`, `127.0.0.1` эсвэл loopback IPv6-ийн **13000** порт руу HTTP GET илгээнэ. Гадаад host, өөр порт, URL дахь credential/query/hash-ийг хориглоно; redirect дагахгүй. Хүсэлт бүр 5 секунд timeout-тай, 1–10000 хүсэлтийн төгсгөлтэй, завсарлага хамгийн багадаа 50ms. POST/DELETE ашиглахгүй, бодит хэрэглэгчийн өгөгдөл өөрчлөхгүй.

```bash
node labs/lab14/load.mjs 1800 50
```

Дарааллаар `/api/v1/health`, `/api/v1/health/ready`, `/does-not-exist` замуудыг дуудсан. **96.4 секундэд 1800 хүсэлт**, **1200 × HTTP 200**, **600 × HTTP 404**, transport failure **0**, дундаж **18.67 хүсэлт/секунд** гарсан. [Бодит load log](../lab14/phase3-load-resumed.txt).

Доорх нь `phase3-verification.txt` дахь idle **00:25:44**, load **00:26:39** агшны query үр дүн. Ачааллын дундаж хурд болон нэг минутын PromQL хурд нь өөр хэмжилт тул заавал тэнцэхгүй.

| Хэмжилт                       |                      Idle |                       Load |
| ----------------------------- | ------------------------: | -------------------------: |
| Нийт HTTP хурд                |             0.20384 req/s |             17.49254 req/s |
| `/api/v1/health/ready`        |             0.20384 req/s |              6.13338 req/s |
| `/api/v1/health`              |           Series үүсээгүй |              5.67233 req/s |
| `unmatched` буюу зориудын 404 |           Series үүсээгүй |              5.68683 req/s |
| p95                           |                4.75000 ms |                 4.75048 ms |
| 4xx/5xx харьцаа               |                        0% |                  32.51084% |
| RSS                           | 103,428,096 B (98.64 MiB) | 111,325,184 B (106.17 MiB) |

Idle үед Docker healthcheck өөрөө ойролцоогоор 0.2 req/s үүсгэдэг. 404 нь зориудын зам тул 32.51%-ийг серверийн эвдрэл гэж дүгнэхгүй. Load generator-ийн яг 1/3 хүсэлт 404 боловч query цонх, healthcheck-ийн нэмэлт 200 болон series үүссэн хугацаанаас dashboard хувь бага зэрэг ялгаатай.

p95 нь эхний 5ms bucket доторх interpolation бөгөөд яг 4.75ms хугацаатай хүсэлт хэмжсэн гэсэн үг биш. Ийм богино health хүсэлт дээр latency bucket-ийн нарийвчлал хязгаарлагдмал. RSS өсөлт нь энэ туршилтын ажиглалт; ганц хэмжилтээр memory leak гэж дүгнэхгүй.

### Screenshot нотолгоо

![Prometheus target UP](../lab14/01-prometheus-targets.png)

![Хоёр alert rule ачаалагдсан](../lab14/02-prometheus-alerts.png)

![Энэ удаагийн ачааллын өмнөх dashboard](../lab14/03-dashboard-idle-resumed.png)

![Ачааллын үеийн dashboard](../lab14/04-dashboard-load.png)

![High request rate Firing](../lab14/05-alert-firing.png)

Зааварт нэрлэсэн [03-dashboard-idle.png](../lab14/03-dashboard-idle.png) нь өмнөх агентын эхний туршилтын зураг бөгөөд хэвээр хадгалсан. Энэ тайлангийн load зурагтай харьцуулсан idle нь `03-dashboard-idle-resumed.png`. Сүүлийн гурван зургийг Chrome-оор бодит локал UI-аас авсан; synthetic зураг ашиглаагүй. Зургийн 15 минутын цонхон дахь хоосон хэсэг нь stack зогссон хугацаа болохоос 0 traffic хэмжилт биш.

## Тест, lint ба эцсийн шалгалт

| Шалгалт                                        | Бодит үр дүн                                                  | Нотолгоо                                                    |
| ---------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------- |
| `npm run check`                                | Exit 1: build давсан, untracked хувийн файл Prettier-д унасан | [phase3-checks.txt](../lab14/phase3-checks.txt)             |
| `npm test`                                     | Зөвшөөрөлтэй давталтаар backend 41/41, Lab 7 15/15            | Дээрх log                                                   |
| `npm run lint`                                 | Exit 0, warning 0                                             | Дээрх log                                                   |
| `contract:check`, `check:plan`, `check:layout` | Тус тус exit 0                                                | Дээрх log                                                   |
| Git-д бүртгэлтэй файлуудын Prettier            | Бүгд давсан                                                   | Дээрх log                                                   |
| `npm run test:integration`                     | 1/1, тусдаа `campusfind_test`                                 | [phase3-integration.txt](../lab14/phase3-integration.txt)   |
| PromQL-ийн 5 нөхцөл                            | `SUCCESS`                                                     | Fixture, phase3 checks                                      |
| Compose config, promtool config/rules          | Exit 0, хоёр alert rule зөв                                   | [phase4-verification.txt](../lab14/phase4-verification.txt) |
| Migration төлөв                                | Pending migration байхгүй                                     | Дээрх log                                                   |
| API health/ready, metrics, 404                 | 200/200/200/404; Prometheus text format                       | [phase4-http.txt](../lab14/phase4-http.txt)                 |
| Target, datasource                             | Target UP; datasource API `status: OK`                        | Phase4 HTTP, phase3 verification                            |
| `npm audit --omit=dev`                         | 5 High, 0 Critical; exit 1                                    | Phase4 verification, main audit                             |

`npm run check`-ийг бүрэн ногоон гэж тайлагнахгүй: `Claude outputs/TEAM9_LABS_1-13_TAILBAR.md` нь энэ өөрчлөлтөөс өмнө байсан untracked хувийн файл бөгөөд формат нь шалгалт унагасан. Уг файлыг өөрчлөх, commit хийхээс зайлсхийж, tracked файлууд болон Lab 14-ийн шинэ файлуудыг тусад нь шалгасан. Эхний HTTP тест sandbox-ийн localhost `listen EPERM` хоригт унасан; зөвшөөрөлтэй дахин ажиллуулсан бодит амжилт log-д тусдаа байна.

Integration тест нь backend өөрчлөгдөөгүй 1-р шатны Docker image дээр ажилласан. DB migration тусдаа test DB-д хэрэглэгдсэн; үндсэн DB-д тестийн өгөгдөл бичээгүй. Remote CI эсвэл бусад гишүүний review ажилласан гэж үзэх нотолгоо байхгүй.

## Аюулгүй байдал ба хязгаарлалт

1. `/metrics` нь authentication шаардахгүй тул production-д зөвхөн дотоод monitoring сүлжээгээр нээх хэрэгтэй. Энэ лабораторийн host портууд localhost-д холбогдсон. Metrics нь business record экспортлохгүй боловч route, runtime, process-ийн ажиллагааны мэдээлэл агуулдаг.
2. Grafana-ийн хувийн admin нууц үгийг repository-д хадгалахгүй. 3-р шатны шалгалтаар анхны нэвтрэлт ажиллаж байсан; нууц үг солих алхам дууссан гэх баталгаа одоогоор байхгүй. Хэрэглэгч Grafana UI дээр шинэ нууц үгээ өөрөө тохируулна.
3. `npm audit`-д `body-parser`, `effect`, `zod`, тэдгээртэй холбоотой `@prisma/config`, `prisma` гэсэн **5 High** dependency бүртгэгдсэн. Энэ нь таван тусдаа advisory гэсэн үг биш. `origin/main` (`6146ce9`)-ийн lockfile дээр ижил таван dependency, ижил advisory гарсан; Lab 14-өөс шинээр нэмэгдсэн audit finding илрээгүй. [Main-ийн audit](../lab14/phase4-main-audit.json). Одоо байгаа High эрсдэлийг арилсан гэж үзэхгүй; dependency шинэчлэлийг тусдаа coordinated PR-аар шалгана. `audit fix --force` ажиллуулаагүй.
4. Default process metrics нь нэг Node процессынх; олон replica эсвэл cluster горимын нийлбэрийг энэ хэрэгжүүлэлт батлахгүй. Monitoring service өөрөө унтарсныг өөр гаднын мониторгүйгээр илрүүлэхгүй.
5. HTTP тест нь Counter, Histogram count, 200/404/503, normalized route, query/ID задрахгүй байх, яг `/metrics` хасагдах, Content-Type-ийг хамарсан. Registry isolation болон collector failure-ийн тусгай regression тест энэ хувилбарт байхгүй. `/metrics/` эсвэл case хувилбаруудын scrape exclusion тусад нь баталгаажаагүй; Prometheus заасан яг `/metrics`-ийг ашигладаг.
6. Snapshot-аар ажиллагааг баталсан боловч capacity benchmark, урт хугацааны memory test, browser E2E, TLS, image vulnerability scan, `CampusFindApiDown` outage туршилт хийгээгүй. Persistent volume нь backup биш; retention хоёр өдөр тул хуучин time series автоматаар цэвэрлэгдэнэ.

## Дахин ажиллуулах заавар

Node.js 24, npm 11, Docker/Colima шаардлагатай. Командыг repository root-оос ажиллуулна. Одоо байгаа `.env`, volume, DB-г дарж бичихгүй. Dependency суулгах анхны тохиргоог [SETUP.md](../../docs/SETUP.md)-ийн дагуу хийнэ.

```bash
colima start --profile lab14

docker --context colima-lab14 compose -p campusfind-lab14 \
  -f devops/compose.lab09.yaml -f devops/compose.lab14.yaml config --quiet

docker --context colima-lab14 compose -p campusfind-lab14 \
  -f devops/compose.lab09.yaml -f devops/compose.lab14.yaml up -d --build --wait

# Шинэ database дээр schema-г хэрэглэнэ; дахин ажиллуулахад pending migration л хэрэглэнэ.
docker --context colima-lab14 compose -p campusfind-lab14 \
  -f devops/compose.lab09.yaml -f devops/compose.lab14.yaml exec api npm run db:deploy

curl -i http://localhost:13000/api/v1/health/ready
curl -sS http://localhost:13000/metrics

docker --context colima-lab14 exec campusfind-lab14-prometheus-1 \
  promtool check config /etc/prometheus/prometheus.yml

docker --context colima-lab14 cp labs/lab14/dashboard.promql.test.json \
  campusfind-lab14-prometheus-1:/tmp/lab14-promql-tests.json
docker --context colima-lab14 exec campusfind-lab14-prometheus-1 \
  promtool test rules /tmp/lab14-promql-tests.json

node labs/lab14/load.mjs 1800 50
```

Prometheus: `http://localhost:9090/targets`, `http://localhost:9090/alerts`. Grafana: `http://localhost:3001/d/campusfind-api/campusfind-api`. Эхлээд idle зураг авч, load ажиллах үед график ба alert-ийг ажиглана. Ачаалал дууссанаас хойш rate цонх цэвэрлэгдэхийг хүлээж recovery-г шалгана. Бүх сервисийг зогсоохдоо ижил Compose командын `stop` үйлдлийг хэрэглэж болно; `down -v` хэрэглэхгүй.

## Эх зааврын шаардлага бүрийн тулгалт

| PDF-ийн алхам / нэмэлт шаардлага            | Төлөв ба баталгаа                                        |
| ------------------------------------------- | -------------------------------------------------------- |
| 1. Compose-д monitoring сервис нэмэх        | Lab 9 + Lab 14 override, pinned images                   |
| 2. Аппын `/metrics` endpoint                | Counter, Histogram, default metrics, HTTP экспорт        |
| 3. Scrape target тохируулах                 | `api:3000/metrics`, 5s                                   |
| 4. Бүх сервисийг нэг дор асаах              | Зургаан сервис ажилласан, Compose ps нотолгоо            |
| 5. Prometheus цуглуулалтыг шалгах           | Target UP screenshot + API                               |
| 6. Grafana datasource холбох                | Provisioning + health API OK                             |
| 7. Dashboard үүсгэх                         | Дөрвөн panel, JSON repository-д                          |
| 8. Threshold alert                          | Хоёр rule; high-rate Pending/Firing/Inactive батлагдсан  |
| Бие даалт: хоёр өөр metric                  | Counter ба Histogram                                     |
| Бие даалт: дор хаяж гурван panel            | Дөрвөн panel                                             |
| Бие даалт: load ба real-time screenshot     | 1800 GET, idle/load/Firing зураг                         |
| Deliverable: compose + screenshot + тайлбар | Тохиргоо, зургууд, энэ тайлан                            |
| Багийн нэмэлт: route privacy                | Pattern label, HTTP тест                                 |
| Багийн нэмэлт: checks бүгд ногоон           | Хэсэгчлэн: хувийн untracked файл root check-ийг унагасан |
| Багийн нэмэлт: Grafana нууц үг солих        | Баталгаажаагүй, хэрэглэгчийн алхам үлдсэн                |
| Багийн нэмэлт: өөр гишүүний PR review       | Хүлээгдэж буй; хийгдээгүйг ил тод тэмдэглэв              |

## Дүгнэлт

CampusFind-ийн дууссан HTTP хүсэлтийг Prometheus Counter, Histogram-аар экспортолж, 5 секундийн scrape болон provisioned Grafana dashboard-тай холбов. Хяналттай ачааллаар хүсэлтийн хурд, зориудын 404 хувь, RSS өөрчлөгдөж, high-rate alert Pending → Firing → Inactive болсон нь бодит өгөгдлөөр батлагдсан. PDF-ийн үндсэн monitoring deliverable-ууд бэлэн. Харин багийн workflow-ийн review, Grafana нууц үг солих баталгаа, root check-ийн хувийн файлын формат болон өмнөхөөс байсан dependency эрсдэлүүдийг шийдсэн гэж тайлагнахгүй.
