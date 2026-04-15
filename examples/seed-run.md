# Example Seed Run

## 1) Start dependencies

```bash
docker compose up -d postgres redis
```

## 2) Install and migrate

```bash
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
```

## 3) Run app + worker

```bash
npm run dev
npm run worker --workspace @openclaw/api
```

## 4) Submit a job

```bash
curl -X POST http://localhost:4000/api/jobs \
  -H "Content-Type: application/json" \
  -d '{"companyName":"OpenClaw","region":"North America"}'
```

## 5) Poll job status

```bash
curl http://localhost:4000/api/jobs
curl http://localhost:4000/api/jobs/<jobId>
```

## 6) Retrieve report outputs

```bash
curl http://localhost:4000/api/jobs/<jobId>/report.md
curl http://localhost:4000/api/jobs/<jobId>/report.json
```
