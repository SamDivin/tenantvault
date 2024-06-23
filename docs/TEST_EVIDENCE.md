# Executed evidence

- 9 integration cases on each of PGlite and PostgreSQL 17.12.
- Quarter aggregate: **18 domain cases × 2 DB engines + 5 pure i18n cases = 41 automated executions**. TenantVault uses actual Redis 8.0.2 and a separate restricted LOGIN in the real-DB suite; owner startup is also explicitly refused.
- Three TypeScript checks and three Next.js 16.4.6 production builds pass.
- Chromium **22 checks pass**, zero page errors and zero CSP errors. TriLingualUI has nine individual locale×section assertions for document width and heading text bounds at 360px, plus all three locale desktop/mobile screenshots. CoopGov/ TenantVault 360px checks and actual multi-user workflows are included.
