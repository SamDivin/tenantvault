# TenantVault: architecture and trust boundaries

- Authenticated store memberships derive allowed tenants. Every scoped request sets transaction-local actor/tenant context on the **same DB connection**, verifies membership/role and executes through forced PostgreSQL RLS.
- FORCE ROW LEVEL SECURITY is enabled on seven tables: tenants, memberships, tenant_revisions, products, orders, order_lines and tenant_events. Product/order/event queries deliberately omit redundant tenant WHERE clauses in several paths; the SQL policy remains the isolation authority.
