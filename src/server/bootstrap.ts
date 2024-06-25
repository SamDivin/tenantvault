import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { prepareIdentity, type Principal } from "./runtime.js";
import type { Database } from "./database.js";
export const USERS: Principal[] = [
  { id: "sam", name: "Sam Divin", role: "USER" },
  { id: "ines", name: "Inès Keza", role: "USER" },
  { id: "leo", name: "Léo Mugisha", role: "USER" },
  { id: "amara", name: "Amara Uwase", role: "USER" },
  { id: "eric", name: "Eric Mugisha", role: "USER" },
];
export function safeRole(role: string) {
  if (!/^[a-z][a-z0-9_]{2,62}$/.test(role))
    throw Error("Use a safe lowercase role name");
  return '"' + role + '"';
}
export async function bootstrapDatabase(owner: Database, role: string) {
  const q = safeRole(role);
  await prepareIdentity(owner, USERS);
  await owner.transaction(async (tx) => {
    await tx.exec(
      fs.readFileSync(
        path.resolve(
          path.dirname(fileURLToPath(import.meta.url)),
          "../../db/schema.sql",
        ),
        "utf8",
      ),
    );
    for (const table of [
      "tenants",
      "memberships",
      "tenant_revisions",
      "products",
      "orders",
      "order_lines",
      "tenant_events",
    ])
      await tx.exec("ALTER TABLE " + table + " NO FORCE ROW LEVEL SECURITY");
    for (const [id, name] of [
      ["kivu", "Kivu Home Store"],
      ["nyungwe", "Nyungwe Living"],
    ]) {
      await tx.query(
        "INSERT INTO tenants VALUES($1,$2) ON CONFLICT DO NOTHING",
        [id, name],
      );
      await tx.query(
        "INSERT INTO tenant_revisions(tenant_id) VALUES($1) ON CONFLICT DO NOTHING",
        [id],
      );
    }
    for (const row of [
      ["kivu", "sam", "OWNER"],
      ["kivu", "leo", "STAFF"],
      ["kivu", "eric", "VIEWER"],
      ["nyungwe", "ines", "OWNER"],
      ["nyungwe", "amara", "STAFF"],
      ["nyungwe", "eric", "VIEWER"],
    ])
      await tx.query(
        "INSERT INTO memberships VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
        row,
      );
    for (const row of [
      ["kivu", "basket", "Agaseke woven basket", 18000, 12],
      ["kivu", "linen", "Natural linen throw", 32000, 8],
      ["kivu", "cup", "Stoneware cup", 6500, 20],
      ["nyungwe", "basket", "Forest market basket", 27000, 6],
      ["nyungwe", "linen", "Indigo cotton throw", 46000, 4],
      ["nyungwe", "lamp", "Woven shade lamp", 58000, 3],
    ])
      await tx.query(
        "INSERT INTO products(tenant_id,id,name,price_rwf,stock) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
        row,
      );
    for (const table of [
      "tenants",
      "memberships",
      "tenant_revisions",
      "products",
      "orders",
      "order_lines",
      "tenant_events",
    ])
      await tx.exec("ALTER TABLE " + table + " FORCE ROW LEVEL SECURITY");
    await tx.exec(
      `REVOKE CREATE ON SCHEMA public FROM PUBLIC;REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ${q};REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM ${q};GRANT USAGE ON SCHEMA public TO ${q};GRANT SELECT ON demo_users TO ${q};GRANT SELECT,INSERT,DELETE ON auth_sessions TO ${q};GRANT SELECT ON tenants,memberships TO ${q};GRANT SELECT,INSERT,UPDATE ON products TO ${q};GRANT SELECT,UPDATE ON tenant_revisions TO ${q};GRANT SELECT,INSERT ON orders,order_lines,tenant_events TO ${q};`,
    );
  });
}
