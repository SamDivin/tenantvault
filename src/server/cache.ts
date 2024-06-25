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
