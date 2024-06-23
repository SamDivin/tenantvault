import { openDatabase } from "../src/server/database.js";
import { bootstrapDatabase, safeRole } from "../src/server/bootstrap.js";
const url = process.env.MIGRATION_DATABASE_URL,
  appUrl = process.env.DATABASE_URL;
if (!url || !appUrl)
  throw Error(
    "Set MIGRATION_DATABASE_URL (owner) and DATABASE_URL (restricted application login)",
  );
const app = new URL(appUrl),
  role = decodeURIComponent(app.username),
  password = decodeURIComponent(app.password);
safeRole(role);
if (!password) throw Error("Application login requires a password");
const owner = await openDatabase(url);
try {
  const exists = (
    await owner.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [role])
  ).rows.length;
  if (!exists) {
    const q = await owner.query<any>(
      "SELECT format('CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD %L',$1::text,$2::text) AS sql",
      [role, password],
    );
    await owner.exec(q.rows[0].sql);
  }
  const check = (
    await owner.query<any>(
      "SELECT rolsuper,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname=$1",
      [role],
    )
  ).rows[0];
  if (check.rolsuper || check.rolcreatedb || check.rolcreaterole)
    throw Error("Refusing a privileged application role");
  await bootstrapDatabase(owner, role);
  console.log(
    "Tenant RLS schema and restricted-role grants provisioned. Run the API without MIGRATION_DATABASE_URL.",
  );
} finally {
  await owner.close();
}
