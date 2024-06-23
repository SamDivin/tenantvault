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

```sh
npm ci
npm run build
npm start
# http://localhost:4030/apps/tenantvault/
```

The service binds `0.0.0.0` on PORT or 4030. Browser resources and API paths are same-origin/subpath-aware. Rebuild the static export and restart after web changes; CSP hashes are derived from the matching exported HTML.

Without DATABASE_URL the service uses in-memory PGlite. DATABASE_PATH may point to a writable portable database. The aggregate Workbench keeps at most two heavy DB demos; eviction resets portable data/sessions. That policy is not durable hosting.

## PostgreSQL and Redis — separate owner/runtime credentials

The API deliberately rejects a database-owner or elevated connection. Create a dedicated empty database and provision through the owner-only migration command:

```sh
export DATABASE_URL='postgresql://tenant_app:app-secret@localhost:5432/tenantvault'
MIGRATION_DATABASE_URL='postgresql://migration_owner:owner-secret@localhost:5432/tenantvault' npm run migrate
# API receives the restricted URL only, never owner credentials.
REDIS_URL=redis://localhost:6379 DEMO_AUTH_ENABLED=true NODE_ENV=production npm start
```

Credentials must be URL-encoded as needed. The migration command creates a restricted role if missing; existing role passwords/memberships are not silently rotated. Startup checks effective privileges. The API does not perform owner DDL in real PostgreSQL mode. Configure REDIS_NAMESPACE for a dataset epoch if desired; otherwise the connection identity is hashed into a namespace. Cache keys contain no connection password or bearer token. Redis loss falls back to scoped SQL reads; Redis is not the tenant boundary.

## Demo authentication

Seeded password: `demo-progress2023`, or DEMO_PASSWORD before the first identity seed. Changing the variable does not rotate existing database hashes. The selector is a demo identity provider, not registration or SSO.

TenantVault users: sam Kivu OWNER; leo Kivu STAFF; ines Nyungwe OWNER; amara Nyungwe STAFF; eric VIEWER of both stores. Runtime login role is USER; tenant authorization comes from the membership lookup, not that global role string. `X-Tenant-Id` selects a requested context; it never creates membership.

Passwords are scrypt-hashed; opaque one-hour sessions use HttpOnly/SameSite cookies or explicit mobile bearer tokens. Mutation Origin/CSRF-header and role checks apply. Production refuses the demo provider unless DEMO_AUTH_ENABLED=true opts in; that flag is not production readiness.

## Verification

```sh
npm run typecheck
npm test
npm audit --audit-level=moderate
```

Nine integration cases pass on PGlite and the same nine on real PostgreSQL 17.12.

```sh
ADMIN_DATABASE_URL=postgresql://admin:password@localhost:5432/postgres REDIS_URL=redis://localhost:6379 npm run test:postgres
```

The test runner creates/drops isolated random databases. It also creates/drops a random restricted LOGIN, bootstraps using the owner and runs all tests as that login with actual Redis. No owner-run-only result is substituted. Requires CREATE ROLE/DATABASE only for disposable test provisioning. Never run destructive tests against production.

Aggregate: **36 backend-specific case executions + 5 pure i18n cases = 41 automated executions**; three production builds; **22 browser checks**, zero JS/CSP errors; **31 HTTP routes**, **4 LRU/socket regressions**. See the aggregate handover for source logs and exact boundaries.

[Architecture](ARCHITECTURE.md) · [Executed evidence](TEST_EVIDENCE.md) · [Advisory snapshot](DEPENDENCY_AUDIT.json) · [History provenance](HISTORY_PROVENANCE.md)

## Boundaries and deployment

RLS protects against omitted filters and unauthorized authenticated tenant selection. It is not protection from a hostile DB owner/superuser, malicious Redis administrator, or a compromised runtime credential that can spoof app.actor_id/app.tenant_id. Actor context is supplied by the trusted authenticated server; a compromised DB login is a separate threat. Business-role writes are checked by the request layer; the DB policies enforce tenant membership/scope, not a full SQL-level owner/staff/viewer permission lattice. Product cache rows are scoped, but Redis itself must remain private/authenticated in production.

No real payments, shipping, tenant onboarding, billing or external commerce integration. Viewer access to both seeded stores is intentional and read-only. Inventory and order/event windows are bounded; no full archive export or realtime push feed is claimed.

Docker/Compose and env examples are supplied, **containers not executed**. Build `web-export/` before packaging. Production identity, reviewed migrations, TLS/secrets, backups/restore, retention, monitoring, independent security/load and physical-device review remain deployment gates as applicable.

**Publication pending authentication:** planned personal owner `SamDivin`, Public `tenantvault`, no organizations. No historical Git graph, remote, PR or Issue was created. Any eventual reconstructed history must remain disclosed as retrospective.
