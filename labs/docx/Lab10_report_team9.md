# Лаборатори 10 — Minikube орчинд Deployment, Service үүсгэх

**Баг:** 9 · **Төсөл:** CampusFind / SWDP-2026-team9
**Огноо:** 2026-11-26 – [дууссан] · **Дараалал:** Г.Нармандах → Л.Ирмүүн → Э.Амарболд

**Гарын авлага:** Лаборатори 9 «Minikube орчинд Deployment, Service үүсгэх» (10-р долоо хоног). Багийн дугаарлалт долоо хоногоор явдаг тул Лаб 10 гэж нэрлэв.

## Зорилго

Лаб 9-д Docker Compose-оор ажиллуулсан CampusFind-ийг Kubernetes (Minikube) орчинд шилжүүлэх: Deployment (3 replica), Service үүсгэх, Pod устгахад Kubernetes өөрөө сэргээдэг (self-healing) болохыг батлах.

| Гишүүн | Хэсэг | Файл |
| --- | --- | --- |
| Г.Нармандах | Infra: Postgres, Mailpit, ConfigMap, Secret, migration Job | `devops/k8s/infra.yaml`, `devops/k8s/migrate-job.yaml` |
| Л.Ирмүүн | API Deployment (3 replica), Service, self-healing | `devops/k8s/deployment.yaml`, `devops/k8s/service.yaml` |
| Э.Амарболд | Web Deployment, гаднаас хандах, нийт шалгалт | `devops/k8s/web-deployment.yaml`, `service.yaml`-ийн web хэсэг |

## Г.Нармандах — Infra — Хийгдсэн

**Branch:** `lab10/narmandakh-k8s-infra` · **Reviewer:** Л.Ирмүүн

### Юу хийсэн

API нь PostgreSQL болон SMTP (Mailpit)-гүйгээр асахгүй. Тиймээс API-ийн Deployment-ээс өмнө түүний хамаарлыг Kubernetes-д бэлдэв. Compose-ийн тохиргоог (`devops/compose.lab09.yaml`) Kubernetes-ийн объект руу хөрвүүлсэн:

| Kubernetes объект | Compose-д юутай тэнцэх | Тайлбар |
| --- | --- | --- |
| ConfigMap `campusfind-config` | `api.environment` | Нууц биш тохиргоо (PORT, домэйн, SMTP host). API-ийн Deployment `envFrom`-оор уншина |
| Secret `campusfind-db` | `POSTGRES_PASSWORD`, `DATABASE_URL` | Нууц утгыг ConfigMap-аас тусгаарлав. Зөвхөн локал лабын `local_dev_only` утга |
| PersistentVolumeClaim `postgres-data` (1Gi) | `volumes: lab09_pg` | Pod дахин үүсэхэд өгөгдөл устахгүй |
| Deployment + Service `postgres` | `postgres` сервис | `pg_isready` readiness probe. Кластер дотор `postgres:5432` нэрээр хандана |
| Deployment + Service `mailpit` | `mailpit` сервис | SMTP 1025, вэб 8025 |
| Job `campusfind-migrate` | — | `campusfind:lab10` image-ээр `npm run db:deploy` (Prisma migration) нэг удаа ажиллуулна |

Compose-д `depends_on: condition: service_healthy` хүлээлт байдаг бол Kubernetes-д ийм дараалал байхгүй. Иймд migration-ийг тусдаа Job болгож, Postgres бэлэн болоогүй үед `backoffLimit: 6`-ийн хүрээнд өөрөө дахин оролдохоор хийв. API Pod-ууд readiness probe (`/api/v1/health/ready`)-ээрээ DB бэлэн болохыг хүлээнэ (Ирмүүний хэсэг).

### Ажиллуулсан команд

```
minikube start --driver=docker --cpus=2 --memory=4g
minikube image build -t campusfind:lab10 .
kubectl apply -f devops/k8s/infra.yaml
kubectl wait --for=condition=ready pod -l app=postgres --timeout=180s
kubectl apply -f devops/k8s/migrate-job.yaml
kubectl wait --for=condition=complete job/campusfind-migrate --timeout=300s
kubectl logs job/campusfind-migrate
kubectl get pods,svc,pvc,job
```

### Үр дүн

[Гаралт ирсний дараа бөглөнө: Pod-уудын төлөв, migration log-ийн мөр]

[Бүтэн гаралт](../lab10/narmandakh-infra.txt)

![Infra Pod-ууд ба migration](../lab10/00-infra-ready.png)

## Л.Ирмүүн — API Deployment, Service, self-healing

Төлөв: Хүлээгдэж байна

## Э.Амарболд — Web, гаднаас хандах, нийт шалгалт

Төлөв: Хүлээгдэж байна

## Нотолгоо

- `labs/lab10/01-apply-pods.png` — `kubectl apply`-ийн дараах 3 API Pod Running
- `labs/lab10/02-self-healing.png` — Pod устгасны дараа шинэ Pod автоматаар үүссэн
- `labs/lab10/03-app-browser.png` — CampusFind хөтөч дээр Minikube-ээс нээгдсэн

## Нийт дүгнэлт

[Сүүлийн ээлжид бөглөнө]
