# Production Hardening TODO

- Replace placeholder search adapter with real Tavily/SerpAPI HTTP clients, request signing, and response normalization.
- Add per-provider rate-limit budget manager and token-aware throttling.
- Add structured OpenTelemetry traces across API, queue, tools, and provider calls.
- Add authN/authZ (RBAC) for dashboard/API and signed export links.
- Isolate worker into separate deployable service with health probes and auto-scaling.
- Add dead-letter queue and replay tooling for failed jobs.
- Add deterministic step replay support with immutable step input snapshots.
- Add PII/safety redaction layer in logs and report output.
- Implement reviewer checkpoint UI with human approve/reject controls.
- Add rigorous schema-constrained decoding for LLM output (JSON mode + validators).
- Add unit/integration/e2e tests (API routes, queue workflow, provider/tool mocks).
- Add Playwright sandbox hardening (URL allowlist, network policy, timeout caps).
- Add Notion export implementation with explicit workspace allowlist + user opt-in.
- Add secrets manager integration and key rotation policy.
- Add infra IaC and production deployment manifests.
