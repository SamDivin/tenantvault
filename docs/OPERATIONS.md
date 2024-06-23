# TenantVault

**Month 30 / 48 · Q2 2024 retrospective curriculum · verified local implementation**

Next.js 16.4.6 / NestJS 11.2.12 / PostgreSQL 17.12 / Redis 8.0.2. Historical month labels describe the curriculum, not when this code was implemented. No Q2 2024 publication is claimed.

## Implemented

- Authenticated store memberships derive allowed tenants. Every scoped request sets transaction-local actor/tenant context on the **same DB connection**, verifies membership/role and executes through forced PostgreSQL RLS.
- FORCE ROW LEVEL SECURITY is enabled on seven tables: tenants, memberships, tenant_revisions, products, orders, order_lines and tenant_events. Product/order/event queries deliberately omit redundant tenant WHERE clauses in several paths; the SQL policy remains the isolation authority.
- Actual separate non-owner LOGIN in PostgreSQL verification, with no BYPASSRLS/superuser/owner membership/schema CREATE/TRUNCATE/trigger-disabling privileges. Startup verifies forced RLS and privileges, and an actual owner/superuser startup is tested and rejected. Migration owner and runtime connection are separate.
- Composite tenant-scoped product/order primary and foreign keys prevent a tenant-local order line referencing another tenant's parent. Same product IDs in different stores remain distinct records. Orders use server prices, transactional inventory/CAS and tenant+actor-bound command keys.
- Redis catalog keys include dataset namespace, tenant and database revision. Product changes transactionally advance the tenant revision; subsequent catalog reads use that version. Cached envelopes and row tenant IDs are validated before replay. The 60-second cache is an optimization, not a replacement for authorization or RLS.
- Portable preview uses an explicit SET LOCAL ROLE wrapper on PGlite and a labelled memory cache. A separately executed real PostgreSQL LOGIN plus Redis 8.0.2 run validates the actual deployment boundary—not only an owner-run trigger demo.
- Adversarial tests use valid Store A/B tokens, forged tenant headers/body IDs, missing context, omitted-WHERE raw SQL, denied RLS disable/TRUNCATE, composite FK misuse, same-ID cache collisions, rollback cleanup, 36 interleaved pooled requests, and inventory races. Cross-tenant requests return no product/order evidence.

## Run

Node 20.19+ (Node 22 recommended).

