# Executed evidence

- 9 integration cases on each of PGlite and PostgreSQL 17.12.
- Quarter aggregate: **18 domain cases × 2 DB engines + 5 pure i18n cases = 41 automated executions**. TenantVault uses actual Redis 8.0.2 and a separate restricted LOGIN in the real-DB suite; owner startup is also explicitly refused.
- Three TypeScript checks and three Next.js 16.4.6 production builds pass.
- Chromium **22 checks pass**, zero page errors and zero CSP errors. TriLingualUI has nine individual locale×section assertions for document width and heading text bounds at 360px, plus all three locale desktop/mobile screenshots. CoopGov/ TenantVault 360px checks and actual multi-user workflows are included.
- Actual downloaded decision JSON is retained under `/home/user/evidence/2024-q2/coopgov-decision.json`.
- **31 HTTP smoke checks**, **4 LRU/socket regressions**. Root plus all 30 mounted apps return HTTP 200.
- Per-repo and shared-root Node advisory snapshots have zero known findings when checked. Root ws was upgraded through a ^8.23.0 override for a newly surfaced socket-client advisory; the actual live MenuFlow transport regression still passes. This is not an independent security certification.
- Aggregate logs/reports: `/home/user/scripts/q2-2024-final-domain-tests.log`, `q2-2024-builds.log`, `q2-2024-browser-verification.json`, `workbench-http-smoke-2024-q2.json`, `q2-2024-lru-regression.json`.

Docker/Compose, physical devices, real finance/commerce providers, production identity and independent load/security review were not exercised.
