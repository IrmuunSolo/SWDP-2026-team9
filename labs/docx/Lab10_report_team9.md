# Лаборатори 10 — Minikube орчинд Deployment, Service үүсгэх

**Баг:** 9 · **Төсөл:** CampusFind / SWDP-2026-team9
**Огноо:** 2026-11-26 – 2026-12-04 · **Дараалал:** Г.Нармандах → Л.Ирмүүн → Э.Амарболд

**Гарын авлага:** Лаборатори 9 «Minikube орчинд Deployment, Service үүсгэх» (10-р долоо хоног). Багийн дугаарлалт долоо хоногоор явдаг тул Лаб 10 гэж нэрлэв.

## Зорилго

Лаб 9-ийн CampusFind image-ийг Minikube-д ажиллуулж, PostgreSQL болон Mailpit-ийн хамаарлыг бэлдэх, Prisma migration ажиллуулах, API-г гурван replica-тай Deployment ба Service-ээр, web-ийг нэг replica-тай Deployment ба NodePort Service-ээр ажиллуулах. Pod устахад Deployment controller replica-г автоматаар нөхөж байгааг шалгав.

## Хуваарилалт ба бодит оролцоо

Анхны төлөвлөгөөнд Г.Нармандах infra ба migration Job, Л.Ирмүүн API Deployment/Service ба self-healing, Э.Амарболд web Deployment/Service ба нийт шалгалтыг тус тус хариуцахаар хуваарилсан. Энэ нь анхны даалгаврын хуваарилалт юм.

Одоогийн branch-ийн git түүхэд `infra.yaml`, `migrate-job.yaml`-ийн өмнөх commit бий; API, web manifest болон лабораторийн screenshot-ууд энэ ажлын эхэнд untracked байсан тул файл тус бүрийн анхны зохиогчийг git-ээр батлах боломжгүй. Энэ тайланг гүйцээх, одоогийн Minikube шалгалт, readiness хүсэлт болон тайлангийн шинэчлэлийг Г.Нармандах хийв. Screenshot-уудыг хэрэглэгч өөрөө авсан гэж мэдээлсэн. Бусдын ажлыг өөрийнх гэж тайлагнаагүй; анхны эзэмшигчийн хуваарилалтыг бодит хувь нэмрийн баталгаа гэж үзээгүй.

## Архитектур ба хэрэгжүүлэлт

`infra.yaml` нь `campusfind-config` ConfigMap, лабораторийн локал зориулалттай `campusfind-db` Secret, PostgreSQL Deployment/ClusterIP Service ба өгөгдөл хадгалах 1Gi PVC, Mailpit Deployment/Service үүсгэнэ. `migrate-job.yaml` нь `campusfind:lab10` image-ээс `npm run db:deploy`-г нэг удаа ажиллуулдаг Job. PostgreSQL бэлэн болмогц migration амжилттай дууссан.

`deployment.yaml` нь API-г `campusfind-api` label-тэй гурван Pod болгон ажиллуулж, ConfigMap болон Secret-ээс орчны хувьсагч авна. `/api/v1/health/ready` readiness probe, `/api/v1/health` liveness probe ашиглана. `service.yaml` дахь `api` ClusterIP Service 3000 портыг API Pod-ууд руу чиглүүлнэ. Мөн `web` нь нэг replica-тай Vite Deployment; NodePort Service-ийн 5173 портод холбогдсон. Web-ийн `API_PROXY_TARGET` нь `http://api:3000`.

## Гүйцэтгэл ба бодит үр дүн

2026-12-04-ний шалгалтаар Minikube node `Ready`; API Deployment `3/3`, web `1/1`, PostgreSQL `1/1`, Mailpit `1/1` бэлэн байв. `postgres-data` PVC `Bound`, `campusfind-migrate` Job `Complete (1/1)` төлөвтэй байсан. Migration log-д `20261020000000_init` амжилттай хэрэглэгдэж, “All migrations have been successfully applied.” гэж гарсан. Бүрэн командын гаралт [final-verification.txt](../lab10/final-verification.txt)-д байна.

Өмнөх self-healing туршилтаар `api-7968d7849f-7gglc` Pod-ийг устгахад deployment rollout дуусч, түүний оронд 6 секундийн настай шинэ Pod `api-7968d7849f-sqpwk` Running болсон. Үлдсэн хоёр Pod ажиллаж, API Deployment `3/3` болсон. Эхний ба дараах төлөв [narmandakh-self-healing.txt](../lab10/narmandakh-self-healing.txt)-д байна.

Одоогийн API Service рүү port-forward хийж `GET /api/v1/health/ready` хүсэлт явуулахад `{"data":{"status":"ready"}}` авсан. `api` Service-ийн гурван endpoint, `web` Service-ийн нэг endpoint байгааг шалгав. Хөтөчийн screenshot-д CampusFind нүүр хуудас харагдана. Docker driver дээр `minikube service web --url` terminal ажиллаж байх хугацаанд proxy URL өгөхийг сануулсан; browser-ийн бэлэн screenshot байгаа тул нэмэлт screenshot шаардлагагүй.

## Нотолгоо

- [00-infra-ready.png](../lab10/00-infra-ready.png) — PostgreSQL, Mailpit, migration Job, PVC.
- [01-apply-pods.png](../lab10/01-apply-pods.png) — API гурван Pod бэлэн.
- [02-self-healing.png](../lab10/02-self-healing.png) — Pod устгалын дараах автоматаар сэргэлт.
- [03-app-browser.png](../lab10/03-app-browser.png) — CampusFind нүүр хуудас хөтөч дээр.
- [narmandakh-infra.txt](../lab10/narmandakh-infra.txt), [narmandakh-self-healing.txt](../lab10/narmandakh-self-healing.txt), [final-verification.txt](../lab10/final-verification.txt) — командын гаралт.

## Хязгаарлалт

Web нь лабораторийн орчинд Vite development server-ээр ажиллаж байгаа. PostgreSQL credential нь зөвхөн локал лабораторийн утга. Сүүлийн Docker image build-ийн vulnerability мэдээллийг build-ийн бүрэн гаралтаас тоон утгаар сэргээх боломжгүй; build-аас vulnerability findings гарсан тул энэ image-ийн аюулгүй байдлын нарийвчилсан тоон дүгнэлт тайланд баталгаажаагүй үлдэв. Энэ нь бүрэн production security scan хийсэн гэсэн үг биш.

## Дүгнэлт

Compose дахь нэг үйлчилгээний урсгалыг Kubernetes объектуудад хувааснаар тохиргоо, нууц утга, persistent өгөгдөл, migration, API ба web-ийн сүлжээ тус тусын объект болж, replica удирдлагыг Deployment хариуцаж байна. API Pod-ийг гар аргаар устгасны дараа Kubernetes хүссэн replica тоог 3 болгон сэргээж, health probe-ууд бэлэн байдлыг ялгаж байгааг бодитоор ажиглав. Одоогийн кластер дээр API health болон web хандалт ажилласан. Энэ нь локал Minikube-ийн сургалтын баталгаа бөгөөд production орчны нөөцлөлт, ingress/TLS, image vulnerability-ийн нарийвчилсан үнэлгээг хамраагүй.
