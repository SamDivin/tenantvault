import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
export interface Tx {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<unknown>;
}
export interface Database extends Tx {
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
export async function openDatabase(url?: string): Promise<Database> {
  if (url ?? process.env.DATABASE_URL) {
    const pool = new pg.Pool({
      connectionString: url ?? process.env.DATABASE_URL,
