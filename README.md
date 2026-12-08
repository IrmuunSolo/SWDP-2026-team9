# CampusFind

**Их сургуулийн гээгдсэн болон олдсон эд зүйлсийн систем · Баг 9**

Программ хангамж хөгжүүлэлтийн процесс хичээлийн багийн төсөл. CampusFind нь их сургуулийн орчинд гээгдсэн, олдсон эд зүйлсийг бүртгэх, хайх, эзэмшигчийг баталгаажуулж хүлээлгэн өгөхөд туслах веб систем юм.

## Баг ба үүргийн хуваарь

| Гишүүн | Оюутны код | Багийн үүрэг | Хөгжүүлэлтийн хүрээ |
| --- | --- | --- | --- |
| Л.Ирмүүн | B232270021 | Product Owner | Frontend (React), хэрэглэгчийн урсгал, acceptance |
| Г.Нармандах | B232270057 | Scrum Master | Үндсэн backend (NestJS), API, бизнес логик |
| Э.Амарболд | B222270048 | Developer | Database, DevOps, Comments болон Admin API |

Гишүүн бүрийн 8–15-р долоо хоногийн ажил, кодын эзэмшил, ажлын хамаарал болон нэгтгэх дарааллыг [хөгжүүлэлтийн төлөвлөгөө](docs/DELIVERY_PLAN.md)-нд тодорхойлсон. Product Backlog-ийг [GitHub Projects](https://github.com/users/IrmuunSolo/projects/2/views/1) дээр удирдана.

## Технологи ба кодын бүтэц

React + TypeScript + Vite, NestJS REST API, PostgreSQL 17 + Prisma, Zod API гэрээ, Docker Compose, Mailpit, GitHub Actions ашиглана. Хөгжүүлэлтийн орчин: **Node.js 24.x, npm 11.x**.

```text
frontend/              React UI, API client
backend/               NestJS API, нэвтрэлт, бизнес логик
  src/modules/comments/  Амарболдын хариуцах Comments API
  src/modules/admin/     Амарболдын хариуцах Admin API
database/              Prisma schema, migration, seed, query, storage
devops/                Docker Compose, дэд бүтцийн тохиргоо
packages/contracts/    Нэгдсэн request/response schema, API гэрээ
.github/workflows/     CI workflow
scripts/               Гэрээ үүсгэх, төлөвлөгөө ба бүтцийн шалгалт
docs/                  Архитектур, API, багийн хөгжүүлэлтийн заавар
labs/                  Лабораторийн ажил
  docx/                Лабораторийн тайлангууд
  lab06/               Лаб 6-ын дадлагын код
  lab07/               Лаб 7-ын модуль ба тест
```

## Ажиллуулах

Нэг repo-оос хоёр горимыг ажиллуулна. Командуудыг repo-ийн үндсэн хавтаснаас PowerShell дээр ажиллуулна.

| Горим | Команд | Веб апп | Өгөгдөл |
| --- | --- | --- | --- |
| Хэвийн | `npm.cmd start` | [localhost:15173](http://localhost:15173) | NestJS API, PostgreSQL ба Mailpit |
| Демо | `npm.cmd run demo` | [127.0.0.1:15174](http://127.0.0.1:15174) | Vite процессын санах ой дахь жишээ өгөгдөл |

### Хэвийн горим

Node.js 24, npm 11 болон Docker Desktop-ийн Linux engine хэрэгтэй. Docker Desktop-ийг асаагаад ажиллуулна.

```powershell
npm.cmd start
```

Энэ команд PostgreSQL болон Mailpit-ийг асааж, төслийн image-ийг build хийнэ. Өгөгдлийн сангийн migration амжилттай дуусмагц NestJS backend, React frontend-ийг асаана.

| Юуг шалгах | Хаяг |
| --- | --- |
| Веб апп | [http://localhost:15173](http://localhost:15173) |
| API ба PostgreSQL холболт | [http://localhost:13000/api/v1/health/ready](http://localhost:13000/api/v1/health/ready) |
| Swagger | [http://localhost:13000/docs](http://localhost:13000/docs) |
| Mailpit | [http://localhost:18025](http://localhost:18025) |

Веб апп дээр `@example.edu` хаягаар бүртгүүлж, Mailpit-ээс баталгаажуулах холбоосоо нээнэ. Нэвтэрсний дараа үүсгэсэн зар PostgreSQL-д хадгалагдана. Үйлчилгээний төлөвийг `npm.cmd run stack -- ps` командаар харж, `npm.cmd stop` командаар зогсооно. Зогсоох үед PostgreSQL volume хадгалагдана.

Хэвийн горимд бүртгэл, и-мэйл баталгаажуулалт, нэвтрэлт, зар нийтлэх болон унших урсгал бодит API ашигладаг. API гэрээнд **planned** гэж тэмдэглэсэн үйлдлүүд болон зарын хайлт, шүүлтүүрийн нөхцөлтэй хүсэлтүүд хэвийн горимд `501 NOT_IMPLEMENTED` төлөвтэй. [API замуудын хэрэгжилтийн төлөв](docs/api/routes.md)

### Демо горим

Тусдаа демо checkout авах шаардлагагүй. Docker, PostgreSQL, SMTP болон `.env`-гүйгээр дараах командыг ажиллуулна.

```powershell
npm.cmd ci
npm.cmd run demo
```

[Демо аппыг](http://127.0.0.1:15174) нээгээд Анугийн `demo01@example.edu` эсвэл Тэмүүлэнгийн `demo02@example.edu` бүртгэлээр нэвтэрнэ. Демо бүртгэлүүдийн туршилтын нууц үг `CampusDemo2026!`. Бэлэн 20 идэвхтэй зар, 10 нийтлэгч, зураг, чат, сэтгэгдэл, мэдэгдэл, эзэмшил нотлох болон хүлээлцэх жишээ бий. **Миний зарууд** хэсгээс өөрийн зарыг засаж, архивлаж үзнэ. Демо өөрчлөлтүүд серверийг дахин асаахад анхны төлөвт орно.

`15174` порт эзлэгдсэн бол `npm.cmd run demo -- --port 15175` командаар асаагаад [127.0.0.1:15175](http://127.0.0.1:15175)-ыг нээнэ. Демо бүртгэл, и-мэйл болон үзүүлэх дарааллыг [frontend-ийн заавраас](frontend/README.md) харна.

### Код өөрчилж хөгжүүлэх

Frontend, backend-ийг host дээр тусдаа терминалаар ажиллуулж өөрчлөлтөө шууд харах бол root `.env`, `infra:up`, `dev:api`, `dev:web` ашиглах дарааллыг [SETUP.md](docs/SETUP.md)-ээс харна. Энэ тохиргооны веб хаяг [localhost:5173](http://localhost:5173).

## Багаар хөгжүүлэх заавар

| Баримт | Агуулга |
| --- | --- |
| [Эндээс эхлэх](docs/START_HERE.md) | Кодын бүтэц, унших дараалал, ажил эхлэх |
| [Хөгжүүлэлтийн төлөвлөгөө](docs/DELIVERY_PLAN.md) | Хэн, ямар кодыг, хэзээ бичих; хамаарал ба review |
| [API гэрээ ба эрх](docs/API.md) | Request/response, authentication, permission, алдаа |
| [API замуудын хүснэгт](docs/api/routes.md) | Зам бүрийн owner, хугацаа, хэрэгжилтийн төлөв |
| [Архитектур](docs/ARCHITECTURE.md) | Давхарга, өгөгдлийн загвар, бизнес дүрэм |
| [Branch → PR → merge](docs/CONTRIBUTING.md) | Branch үүсгэх, код бичих, review, conflict, revert |
| [Тест ба Done шалгуур](docs/TESTING.md) | Unit, integration, acceptance шалгалт |
| [GitHub тохиргоо](docs/REPOSITORY_SETTINGS.md) | Main хамгаалалт, CODEOWNERS, Projects |

Өөрийн task-д тусдаа branch үүсгэж Pull Request (PR)-ээр нэгтгэнэ. API гэрээ, schema/migration болон dependency өөрчлөлтийг холбогдох гишүүдтэй review хийнэ. `.env`, нууц мэдээлэл, `node_modules`, build үр дүнг commit хийхгүй.

## Шалгах командууд

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run test:demo
```

`check` нь build, формат, API гэрээ, төлөвлөгөө болон давхаргын хамаарлыг шалгана. PostgreSQL integration тестийг тусдаа тестийн өгөгдлийн сантайгаар [TESTING.md](docs/TESTING.md)-ийн дагуу ажиллуулна. Шалгалтын үр дүн, ажиллуулаагүй шалгалтуудыг [VERIFICATION.md](docs/VERIFICATION.md)-д тэмдэглэсэн.

## Лабораторийн тайлангууд

Тайлангууд [`labs/docx/`](labs/docx/) хавтаст байрлана.

| Лаборатори | Тайлан |
| --- | --- |
| Лаб 1–2 | [Lab1,2_report_team 9.pdf](<labs/docx/Lab1,2_report_team 9.pdf>) |
| Лаб 3 | [Lab3_report_team9.pdf](labs/docx/Lab3_report_team9.pdf) |
| Лаб 4 | [Lab4_report_team9.pdf](labs/docx/Lab4_report_team9.pdf) |
| Лаб 5 | [Lab5_report_team9.pdf](labs/docx/Lab5_report_team9.pdf) |
| Лаб 6 | [Lab6_report_team9.pdf](labs/docx/Lab6_report_team9.pdf) |
| Лаб 7 | [Lab7_report_team9.pdf](labs/docx/Lab7_report_team9.pdf) |

Нэмэлт баримт: [Sprint 1](<labs/docx/Sprint 1.md>).

[Frontend хүлээлгэн өгөх](docs/FRONTEND_COMPLETE.md) · [API хэрэгжүүлэх заавар](docs/BACKEND_FRONTEND_HANDOFF.md)
