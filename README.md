# OpenClaw Competitive Intelligence Agent (MVP)

Production-style multi-agent workflow app that accepts a target company and generates a competitive intelligence brief in markdown and JSON.

## 1) Project Structure

```text
openclaw-competitive-intelligence-agent/
  apps/
    api/
      prisma/
        schema.prisma
        seed.ts
      src/
        agents/
          orchestrator.ts
          prompts.ts
          types.ts
        config/
          env.ts
        db/
          prisma.ts
        lib/
          logger.ts
          retry.ts
        providers/
          adapter-provider.ts
          llm-provider.ts
          openai-provider.ts
        queue/
          queue.ts
          worker.ts
        routes/
          jobs.ts
        server.ts
      Dockerfile
      package.json
      tsconfig.json
    web/
      app/
        jobs/[id]/page.tsx
        layout.tsx
        page.tsx
      lib/
        api.ts
      Dockerfile
      next.config.ts
      package.json
      tsconfig.json
  packages/
    shared/
      src/index.ts
      package.json
      tsconfig.json
  .env.example
  docker-compose.yml
  package.json
  tsconfig.base.json
  TODO.production.md
```

## 2) Core Architecture

- Backend: Fastify + TypeScript (`apps/api`)
- Agent runtime: modular orchestration with strict schemas (`packages/shared`)
- Persistence: PostgreSQL via Prisma (`Job`, `JobStep`, `ToolCall`)
- Queue: BullMQ + Redis
- Browser tasks: Playwright tool adapter
- Search tasks: Tavily/SerpAPI abstraction stubbed in `SearchTool`
- LLM: configurable provider via `LLMProvider` (`adapter` free default, `openai` optional)
- Optional provider path: `AdapterProvider` (no external API calls)
- Frontend: Next.js dashboard (`apps/web`)

## 3) Environment Setup

1. Copy env template:
   - `cp .env.example .env`
2. Configure provider and optional keys:
   - default free mode: `LLM_PROVIDER=adapter` (no LLM API key required)
   - optional paid mode: set `LLM_PROVIDER=openai` and `OPENAI_API_KEY`
   - optional search keys: `TAVILY_API_KEY` or `SERPAPI_API_KEY`
3. Install dependencies:
   - `npm install`
4. Generate Prisma client and migrate:
   - `npm run db:generate`
   - `npm run db:migrate`
5. (Optional) seed sample data:
   - `npm run db:seed`

## 4) Run Locally (without Docker)

Start infra:
- `docker compose up -d postgres redis`

Start API and web:
- `npm run dev`

Start queue worker in another terminal:
- `npm run worker --workspace @openclaw/api`

Endpoints:
- API health: `http://localhost:4000/health`
- Web dashboard: `http://localhost:3000`

### Free mode (no paid APIs)

Use the default values in `.env`:
- `LLM_PROVIDER=adapter`
- `OPENAI_API_KEY=` (empty)

Then run normally:
```bash
docker compose up -d postgres redis
npm install
npm run db:generate
npm run db:migrate
npm run dev
```

In another terminal:
```bash
npm run worker --workspace @openclaw/api
```

## 5) Run Fully with Docker Compose

```bash
docker compose up --build
```

Note: for production-like queue behavior, run a dedicated worker container/service (left as TODO hardening).

## 6) Functional Workflow

1. User submits company and optional region (`POST /api/jobs`)
2. Planner step defines graph
3. Research step identifies competitors
4. Signal step gathers recent public signals
5. Analyst step synthesizes patterns + opportunities/risks
6. Writer step assembles markdown + JSON report
7. Reviewer step validates quality before completion
8. Job can be resumed (`POST /api/jobs/:id/resume`)

All step outputs and tool calls are persisted and resumable via `Job.runState`, `JobStep`, and `ToolCall`.

## 7) API Routes

- `POST /api/jobs`
- `GET /api/jobs`
- `GET /api/jobs/:id`
- `POST /api/jobs/:id/resume`
- `GET /api/jobs/:id/report.md`
- `GET /api/jobs/:id/report.json`

## 8) Example Prompts

Defined in `apps/api/src/agents/prompts.ts`:
- Planner prompt
- Research prompt
- Signal prompt
- Analyst prompt
- Writer prompt
- Reviewer prompt

## 9) Example Seed Run

After seeding:
1. Open dashboard and inspect seeded completed run
2. Submit `OpenClaw` with region `North America`
3. Track step completion in `/jobs/:id`
4. Download outputs:
   - `GET /api/jobs/:id/report.md`
   - `GET /api/jobs/:id/report.json`

## 10) Security Guardrails

- No autonomous email sending
- No destructive actions
- Tooling is explicit and whitelisted
- External actions are read-only (search/browser) in MVP
- Strict Zod schemas at workflow boundaries

## 11) Future OpenClaw Integration Notes

- Agent/tool/provider/memory separation is explicit
- Runtime can be swapped with OpenClaw-native orchestrator by replacing `orchestrator.ts` and queue handlers
- Provider abstraction allows model/router replacement without route changes
