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
