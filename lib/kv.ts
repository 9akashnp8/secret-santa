import { Redis } from "@upstash/redis";

/** The handful of key-value operations the app needs. Values are strings. */
export interface KV {
  get(key: string): Promise<string | null>;
  mget(keys: string[]): Promise<(string | null)[]>;
  /** With `onlyIfMissing`, returns false and writes nothing when the key exists. */
  set(key: string, value: string, options?: { onlyIfMissing?: boolean }): Promise<boolean>;
  del(keys: string[]): Promise<void>;
  incr(key: string): Promise<number>;
}

export function upstashKV(redis: Redis): KV {
  return {
    get: (key) => redis.get<string>(key),
    mget: async (keys) => (keys.length ? redis.mget<(string | null)[]>(...keys) : []),
    set: async (key, value, options) => {
      const result = options?.onlyIfMissing
        ? await redis.set(key, value, { nx: true })
        : await redis.set(key, value);
      return result === "OK";
    },
    del: async (keys) => {
      if (keys.length) await redis.del(...keys);
    },
    incr: (key) => redis.incr(key),
  };
}

export function memoryKV(store = new Map<string, string>()): KV {
  return {
    get: async (key) => store.get(key) ?? null,
    mget: async (keys) => keys.map((key) => store.get(key) ?? null),
    set: async (key, value, options) => {
      if (options?.onlyIfMissing && store.has(key)) return false;
      store.set(key, value);
      return true;
    },
    del: async (keys) => {
      for (const key of keys) store.delete(key);
    },
    incr: async (key) => {
      const next = Number(store.get(key) ?? 0) + 1;
      store.set(key, String(next));
      return next;
    },
  };
}

const globalForKV = globalThis as unknown as { secretSantaKV?: KV };

/**
 * Upstash Redis when it's configured. The Vercel Marketplace integration sets
 * KV_REST_API_URL / KV_REST_API_TOKEN; a store made on upstash.com directly
 * uses UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN. Both work.
 *
 * Without either, `next dev` falls back to an in-memory store so the app can
 * be tried locally. Production refuses to run without Redis.
 */
export function getKV(): KV {
  if (globalForKV.secretSantaKV) return globalForKV.secretSantaKV;

  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

  let kv: KV;
  if (url && token) {
    kv = upstashKV(new Redis({ url, token, automaticDeserialization: false }));
  } else if (process.env.NODE_ENV === "development") {
    console.warn("[secret-santa] No Redis configured: using an in-memory store (data resets on restart).");
    kv = memoryKV();
  } else {
    throw new Error(
      "No Redis configured. Add Upstash Redis from your Vercel project's Storage tab, then redeploy.",
    );
  }
  globalForKV.secretSantaKV = kv;
  return kv;
}
