import crypto from "node:crypto";
import pg from "pg";
import { spawnSync } from "node:child_process";
import { openDatabase } from "../src/server/database.js";
import { bootstrapDatabase } from "../src/server/bootstrap.js";
const raw = process.env.ADMIN_DATABASE_URL;
if (!raw)
  throw Error(
    "Set ADMIN_DATABASE_URL with disposable CREATE DATABASE/ROLE privileges",
  );
const admin = new pg.Pool({ connectionString: raw, max: 1 }),
  suffix = crypto.randomBytes(6).toString("hex"),
  name = "test_tenant_" + suffix,
  role = "tenant_app_" + suffix,
  password = crypto.randomBytes(24).toString("hex"),
  ownerUrl = new URL(raw);
ownerUrl.pathname = "/" + name;
const appUrl = new URL(ownerUrl);
appUrl.username = role;
appUrl.password = password;
let code = 1,
  createdDb = false,
  createdRole = false;
try {
  const q = await admin.query(
    "SELECT format('CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD %L',$1::text,$2::text) AS sql",
    [role, password],
  );
  await admin.query(q.rows[0].sql);
  createdRole = true;
  await admin.query("CREATE DATABASE " + name);
  createdDb = true;
  const owner = await openDatabase(ownerUrl.toString());
  try {
    await bootstrapDatabase(owner, role);
  } finally {
    await owner.close();
  }
  // Prove startup refuses the actual owner before running through the restricted LOGIN.
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = ownerUrl.toString();
  try {
    const { createService } = await import("../src/server/service.js");
    let denied = false;
    try {
      const unsafe = await createService();
      await unsafe.dispose();
    } catch (e) {
      if (String(e).includes("TENANT_RUNTIME_ROLE_MUST_BE_RESTRICTED"))
        denied = true;
      else throw e;
    }
    if (!denied) throw Error("Owner runtime was not refused");
    console.log("PASS: actual owner/superuser application startup is refused");
  } finally {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  }
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: appUrl.toString(),
    EXPECTED_APP_ROLE: role,
  };
  delete env.MIGRATION_DATABASE_URL;
  const result = spawnSync("npm", ["test"], { stdio: "inherit", env });
  code = result.status ?? 1;
} finally {
  if (createdDb) await admin.query("DROP DATABASE " + name + " WITH (FORCE)");
  if (createdRole) await admin.query("DROP ROLE " + role);
  await admin.end();
}
process.exitCode = code;
