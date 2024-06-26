import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { openDatabase, type Database, type Tx } from "./database.js";
import { bootstrapDatabase, USERS, safeRole } from "./bootstrap.js";
import { createCache } from "./cache.js";
import {
  runtime,
  fail,
  hash,
  uid,
  type Route,
  type Context,
} from "./runtime.js";
const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const canonical = (v: any): string =>
  v === null || typeof v !== "object"
    ? JSON.stringify(v)
    : Array.isArray(v)
      ? "[" + v.map(canonical).join(",") + "]"
      : "{" +
        Object.keys(v)
          .sort()
          .map((k) => JSON.stringify(k) + ":" + canonical(v[k]))
          .join(",") +
        "}";
export async function createService(injected?: Database) {
  let owner: Database | null = null,
    db: Database,
    portable = false;
  if (injected || !process.env.DATABASE_URL) {
    portable = true;
    owner = injected ?? (await openDatabase());
    await owner.exec(
      "DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='tenant_preview_app') THEN CREATE ROLE tenant_preview_app NOLOGIN;END IF;END $$;",
    );
    await bootstrapDatabase(owner, "tenant_preview_app");
    const source = owner;
    const scoped = <T>(fn: (tx: Tx) => Promise<T>) =>
      source.transaction(async (tx) => {
        await tx.exec("SET LOCAL ROLE " + safeRole("tenant_preview_app"));
        return fn(tx);
      });
    db = {
      query: (sql, p) => scoped((tx) => tx.query(sql, p)),
      exec: (sql) => scoped((tx) => tx.exec(sql)),
      transaction: scoped,
      close: async () => {},
    };
  } else db = await openDatabase();
  const security = (
    await db.query<any>(
      "SELECT current_user AS role,session_user AS login,(SELECT rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication FROM pg_roles WHERE rolname=current_user) AS elevated,has_schema_privilege(current_user,'public','CREATE') AS schema_create,has_table_privilege(current_user,'products','TRUNCATE') AS can_truncate,has_parameter_privilege(current_user,'session_replication_role','SET') AS can_disable_triggers,pg_has_role(current_user,(SELECT tableowner FROM pg_tables WHERE schemaname='public' AND tablename='products'),'MEMBER') AS owner_member,(SELECT bool_and(relrowsecurity AND relforcerowsecurity) FROM pg_class WHERE oid IN ('products'::regclass,'orders'::regclass,'order_lines'::regclass,'tenant_events'::regclass,'tenant_revisions'::regclass,'memberships'::regclass,'tenants'::regclass)) AS forced_rls",
    )
  ).rows[0];
  if (
    security.elevated ||
    security.schema_create ||
    security.can_truncate ||
    security.can_disable_triggers ||
    security.owner_member ||
    !security.forced_rls
  ) {
    await db.close();
    if (owner) await owner.close();
    throw Error("TENANT_RUNTIME_ROLE_MUST_BE_RESTRICTED_AND_RLS_FORCED");
  }
  const cache = await createCache();
  async function tenant<T>(
    c: Context,
    write: "OWNER" | "STAFF" | null,
    fn: (tx: Tx, id: string, role: string) => Promise<T>,
  ) {
    const id = z
      .string()
      .regex(/^[a-z][a-z0-9-]{1,40}$/)
      .parse(c.req.get("X-Tenant-Id"));
    return db.transaction(async (tx) => {
      await tx.query(
        "SELECT set_config('app.actor_id',$1,true),set_config('app.tenant_id',$2,true)",
        [c.user.id, id],
      );
      const membership = (
        await tx.query<any>(
          "SELECT role FROM memberships WHERE tenant_id=$1 AND user_id=$2",
          [id, c.user.id],
        )
      ).rows[0];
      if (!membership) fail(403, "TENANT_ACCESS_FORBIDDEN");
      if (
        (write === "OWNER" && membership.role !== "OWNER") ||
        (write === "STAFF" && !["OWNER", "STAFF"].includes(membership.role))
      )
        fail(403, "TENANT_ROLE_FORBIDDEN");
      return fn(tx, id, membership.role);
    });
  }
  async function event(
    tx: Tx,
    id: string,
    c: Context,
    name: string,
    detail: any,
  ) {
    await tx.query("INSERT INTO tenant_events VALUES($1,$2,$3,$4,$5,now())", [
      id,
      uid("evt"),
      c.user.id,
      name,
      JSON.stringify(detail),
    ]);
  }
  const routes: Route[] = [
    {
      method: "GET",
      path: "tenants",
      handle: async (c) =>
        db.transaction(async (tx) => {
          await tx.query("SELECT set_config('app.actor_id',$1,true)", [
            c.user.id,
          ]);
          return {
            tenants: (
              await tx.query(
                "SELECT t.*,m.role FROM tenants t JOIN memberships m ON m.tenant_id=t.id ORDER BY t.id",
              )
            ).rows,
            security: {
              ...security,
              mode: portable
                ? "PGlite SET LOCAL ROLE preview"
                : "PostgreSQL restricted login",
            },
            cache: cache.mode,
          };
        }),
    },
    {
      method: "GET",
      path: "workspace",
      handle: async (c) =>
        tenant(c, null, async (tx, id, role) => {
          const version = (
            await tx.query<any>("SELECT version::text FROM tenant_revisions")
          ).rows[0]?.version;
          const key = cache.key(id, version),
            raw = await cache.get(key);
          let products: any[] | null = null,
            hit = false;
          if (raw)
            try {
              const value = JSON.parse(raw);
              if (
                value.tenantId === id &&
                value.version === version &&
                Array.isArray(value.products) &&
                value.products.every((p: any) => p.tenant_id === id)
              ) {
                products = value.products;
                hit = true;
              }
            } catch {}
          if (!products) {
            products = (
              await tx.query(
                "SELECT tenant_id,id,name,price_rwf::text,stock,revision FROM products ORDER BY id",
              )
            ).rows;
            await cache.set(
              key,
              JSON.stringify({ tenantId: id, version, products }),
            );
          }
          return {
            tenant: (await tx.query("SELECT * FROM tenants WHERE id=$1", [id]))
              .rows[0],
            role,
            products,
            orders: (
              await tx.query(
                "SELECT tenant_id,id,actor_id,total_rwf::text,created_at FROM orders ORDER BY created_at DESC,id DESC LIMIT 60",
              )
            ).rows,
            events: (
              await tx.query(
                "SELECT * FROM tenant_events ORDER BY created_at DESC,id DESC LIMIT 40",
              )
            ).rows,
            cache: { mode: cache.mode, hit, version, key },
            security: {
              ...security,
              mode: portable
                ? "PGlite SET LOCAL ROLE preview"
                : "PostgreSQL restricted login",
            },
          };
        }),
    },
    {
      method: "GET",
      path: "products/:id",
      handle: async (c) =>
        tenant(c, null, async (tx) => {
          const p = (
            await tx.query(
              "SELECT tenant_id,id,name,price_rwf::text,stock,revision FROM products WHERE id=$1",
              [c.req.params.id],
            )
          ).rows[0];
          if (!p) fail(404, "PRODUCT_NOT_FOUND");
          return p;
        }),
    },
    {
      method: "POST",
      path: "products",
      handle: async (c) => {
        const d = z
          .object({
            id: z.string().regex(/^[a-z][a-z0-9-]{1,40}$/),
            name: z.string().trim().min(3).max(120),
            priceRwf: z.number().int().min(1).max(1000000000),
            stock: z.number().int().min(0).max(1000000),
          })
          .strict()
          .parse(c.req.body);
        return tenant(c, "OWNER", async (tx, id) => {
          await tx.query(
            "INSERT INTO products(tenant_id,id,name,price_rwf,stock) VALUES($1,$2,$3,$4,$5)",
            [id, d.id, d.name, d.priceRwf, d.stock],
          );
          await event(tx, id, c, "PRODUCT_CREATED", { id: d.id });
          return { id: d.id };
        });
      },
    },
    {
      method: "PATCH",
      path: "products/:id",
      handle: async (c) => {
        const d = z
          .object({
            name: z.string().trim().min(3).max(120),
            priceRwf: z.number().int().min(1).max(1000000000),
            stock: z.number().int().min(0).max(1000000),
            expectedRevision: z.number().int().min(1),
          })
          .strict()
          .parse(c.req.body);
        return tenant(c, "OWNER", async (tx, id) => {
          const row = (
            await tx.query(
              "UPDATE products SET name=$1,price_rwf=$2,stock=$3,revision=revision+1 WHERE id=$4 AND revision=$5 RETURNING id",
              [
                d.name,
                d.priceRwf,
                d.stock,
                c.req.params.id,
                d.expectedRevision,
              ],
            )
          ).rows[0];
          if (!row) fail(409, "PRODUCT_CHANGED_OR_NOT_FOUND");
          await event(tx, id, c, "PRODUCT_UPDATED", { id: c.req.params.id });
          return row;
        });
      },
    },
    {
      method: "POST",
      path: "orders",
      handle: async (c) => {
        const d = z
          .object({
            key: z.string().uuid(),
            items: z
              .array(
                z
                  .object({
                    productId: z.string().max(50),
                    quantity: z.number().int().min(1).max(100),
                    expectedRevision: z.number().int().min(1),
                  })
                  .strict(),
              )
              .min(1)
              .max(15),
          })
          .strict()
          .parse(c.req.body);
        if (new Set(d.items.map((i) => i.productId)).size !== d.items.length)
          fail(400, "DUPLICATE_LINE");
        return tenant(c, "STAFF", async (tx, id) => {
