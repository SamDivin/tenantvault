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
