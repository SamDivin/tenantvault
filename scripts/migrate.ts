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
