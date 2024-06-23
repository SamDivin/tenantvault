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
