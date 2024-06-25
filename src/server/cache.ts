import { createClient } from "redis";
import crypto from "node:crypto";
export async function createCache() {
  const redis = process.env.REDIS_URL
    ? createClient({
        url: process.env.REDIS_URL,
        socket: { connectTimeout: 1500, reconnectStrategy: () => false },
        disableOfflineQueue: true,
      })
    : null;
  redis?.on("error", () => {});
  if (redis) await redis.connect();
  const namespace =
      "tenantvault:v1:" +
      (process.env.REDIS_NAMESPACE ??
        crypto
          .createHash("sha256")
          .update(process.env.DATABASE_URL ?? crypto.randomUUID())
          .digest("hex")
          .slice(0, 20)) +
      ":",
    memory = new Map<string, string>();
  return {
    mode: redis
      ? "Redis tenant/version namespace"
      : "Explicit portable memory cache",
    key: (tenant: string, version: string) =>
      namespace +
      "tenant:" +
      encodeURIComponent(tenant) +
