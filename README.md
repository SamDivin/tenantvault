# TenantVault

**Tenant isolation that survives a forgotten SQL filter.**

NestJS · PostgreSQL RLS · Redis · Next.js  
Designed and engineered by **Kwitonda Sam Divin** · Kigali, Rwanda

[Architecture](docs/ARCHITECTURE.md) · [Verification](docs/TEST_EVIDENCE.md) · [Operations](docs/OPERATIONS.md)

![TenantVault: actual interactive application screenshot](docs/media/workspace.webp)

## Why I built it

A shared-database application should not leak one business's records because a developer forgot `WHERE tenant_id = ...`. I built TenantVault to put that boundary in PostgreSQL while keeping request authorization, connection context and cache identity aligned.

Two seeded stores deliberately share product IDs. Their prices, inventory, orders and events must remain separate even under valid but unauthorized credentials.

## Engineering highlights

- **Database-enforced scope.** FORCE ROW LEVEL SECURITY on seven tenant tables, including deliberate omitted-WHERE queries in the verification suite.
- **A genuinely restricted runtime.** Separate owner-only migrations and non-owner LOGIN; startup rejects owner/elevated credentials and missing FORCE RLS.
- **Connection-local identity.** Actor and tenant context live in the same transaction/connection as the protected SQL. Pooled success and rollback paths are tested.
- **Tenant-safe cache identity.** Dataset namespace + tenant + committed database revision; authorization occurs before cache access and envelopes are checked before replay.
- **Transactional commerce.** Server-priced orders, stock/revision guards, actor-bound retry keys and composite tenant foreign keys.

```mermaid
flowchart LR
  A[Authenticated request] --> B[Membership / business-role check]
  B --> C[Transaction-local actor + tenant]
  C --> D[FORCE RLS protected SQL]
  D --> E[Authorized revision]
  E --> F[Tenant + revision cache key]
  F --> G[Validated cache or scoped SQL]
```

## Proof, not a configuration screenshot

| Executed check | Result |
|---|---|
| Adversarial integration suite | **9 cases on PGlite + 9 on PostgreSQL 17.12** |
