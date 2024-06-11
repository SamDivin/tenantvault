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
