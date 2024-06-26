import { beforeAll, afterAll, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import crypto from "node:crypto";
import { createService } from "../src/server/service.js";
import type { Tx } from "../src/server/database.js";
let s: Awaited<ReturnType<typeof createService>>, host: express.Express;
const tokens: Record<string, string> = {},
  base = "/apps/tenantvault/api",
  key = () => crypto.randomUUID();
const get = (p: string, u = "sam", tenant = "kivu") =>
  request(host)
    .get(base + "/" + p)
    .set("Authorization", "Bearer " + tokens[u])
    .set("X-Tenant-Id", tenant);
const write = (
  p: string,
  d: any,
  u = "sam",
  tenant = "kivu",
  method = "post",
) =>
  (request(host) as any)
    [method](base + "/" + p)
    .set("Authorization", "Bearer " + tokens[u])
    .set("X-Tenant-Id", tenant)
    .send(d);
const scoped = <T>(actor: string, tenant: string, fn: (tx: Tx) => Promise<T>) =>
  s.db.transaction(async (tx) => {
    await tx.query(
      "SELECT set_config('app.actor_id',$1,true),set_config('app.tenant_id',$2,true)",
      [actor, tenant],
    );
    return fn(tx);
  });
let orderA: string;
beforeAll(async () => {
  s = await createService();
  host = express();
  host.use("/apps/tenantvault", s.app);
  for (const userId of ["sam", "ines", "leo", "amara", "eric"])
    tokens[userId] = (
      await request(host)
        .post(base + "/session")
        .set("X-Requested-With", "progression")
        .send({ userId, password: "demo-progress2023", channel: "mobile" })
    ).body.token;
}, 30000);
afterAll(async () => {
  await s?.dispose();
});
it("runs as a restricted non-owner with FORCE RLS, no elevated flags or truncate privilege", async () => {
  expect(s.security).toMatchObject({
    elevated: false,
    schema_create: false,
    can_truncate: false,
    can_disable_triggers: false,
    owner_member: false,
    forced_rls: true,
  });
  if (process.env.EXPECTED_APP_ROLE) {
    expect(s.security.role).toBe(process.env.EXPECTED_APP_ROLE);
    expect(s.security.login).toBe(process.env.EXPECTED_APP_ROLE);
  }
  await expect(s.db.exec("TRUNCATE products")).rejects.toThrow(
    /permission denied/,
  );
  await expect(
    s.db.exec("ALTER TABLE products DISABLE ROW LEVEL SECURITY"),
  ).rejects.toThrow(/owner/);
});
it("fails closed with no context and blocks omitted-WHERE reads, updates and forbidden inserts across tenants", async () => {
  expect((await s.db.query("SELECT * FROM products")).rows).toHaveLength(0);
  const rows = await scoped("sam", "kivu", (tx) =>
    tx.query<any>("SELECT * FROM products"),
  );
  expect(rows.rows).toHaveLength(3);
  expect(rows.rows.every((p) => p.tenant_id === "kivu")).toBe(true);
  expect(
    (await scoped("sam", "nyungwe", (tx) => tx.query("SELECT * FROM products")))
      .rows,
  ).toHaveLength(0);
  await expect(
    scoped("sam", "kivu", (tx) =>
      tx.query(
        "INSERT INTO products(tenant_id,id,name,price_rwf,stock) VALUES('nyungwe','evil','Cross tenant write',1,1)",
      ),
    ),
  ).rejects.toThrow(/row-level security/);
  expect(
    (
      await scoped("sam", "kivu", (tx) =>
        tx.query(
          "UPDATE products SET stock=999 WHERE tenant_id='nyungwe' RETURNING id",
        ),
      )
    ).rows,
  ).toHaveLength(0);
  await expect(
    scoped("sam", "kivu", (tx) =>
      tx.query("UPDATE products SET tenant_id='nyungwe' WHERE id='cup'"),
    ),
  ).rejects.toThrow();
});
it("valid Store A credentials cannot select or mutate Store B even with forged tenant/body identifiers", async () => {
  expect((await get("workspace", "sam", "nyungwe")).status).toBe(403);
  expect((await get("products/lamp")).status).toBe(404);
  expect(
    (
      await write("products", {
        id: "evil",
        name: "Cross store item",
        priceRwf: 1,
        stock: 1,
        tenantId: "nyungwe",
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await write(
        "products",
        { id: "evil", name: "Cross store item", priceRwf: 1, stock: 1 },
        "sam",
        "nyungwe",
      )
    ).status,
  ).toBe(403);
  const tenants = (await get("tenants")).body.tenants;
  expect(tenants.map((t: any) => t.id)).toEqual(["kivu"]);
});
it("same IDs do not collide; cache keys contain tenant and version and never replay the other store", async () => {
  const a = (await get("workspace")).body,
    b = (await get("workspace", "ines", "nyungwe")).body;
  expect(a.products.find((p: any) => p.id === "basket").price_rwf).toBe(
    "18000",
  );
  expect(b.products.find((p: any) => p.id === "basket").price_rwf).toBe(
    "27000",
  );
  expect(a.cache.key).not.toBe(b.cache.key);
  await s.cache.set(
    a.cache.key,
    JSON.stringify({
      tenantId: "nyungwe",
      version: a.cache.version,
      products: b.products,
    }),
  );
  const again = (await get("workspace")).body;
  expect(again.products.every((p: any) => p.tenant_id === "kivu")).toBe(true);
  expect(again.products.find((p: any) => p.id === "basket").price_rwf).toBe(
    "18000",
  );
  expect((await get("workspace")).body.cache.hit).toBe(true);
  if (process.env.REDIS_URL) expect(again.cache.mode).toContain("Redis");
});
it("tenant-bound idempotent orders price from SQL, decrement only local stock and isolate evidence/foreign keys", async () => {
  const body = {
    key: key(),
