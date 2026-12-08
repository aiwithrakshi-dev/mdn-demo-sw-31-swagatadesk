// Design and developed by https://www.mydesignnexus.in/
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "../drizzle/schema";

// The managed database closes a connection after about 340 seconds without
// traffic, and TCP keep-alive does not prevent it. Keep this pool: it closes
// idle connections first, so a request after a quiet period does not pick up
// a connection the server already dropped.
const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sql = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql);
}

function createDb(uri: string) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 12,
    maxIdle: 6,
    idleTimeout: IDLE_TIMEOUT_MS,
  });

  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }

  return { db: drizzle(pool, { schema, mode: "default" }), pool };
}

let _instance: ReturnType<typeof createDb> | null = null;

export function getDbSync() {
  if (!_instance) {
    const uri = process.env.DATABASE_URL;
    if (!uri) {
      throw new Error("DATABASE_URL is not configured");
    }
    _instance = createDb(uri);
  }
  return _instance.db;
}

export async function getDb() {
  if (!process.env.DATABASE_URL) return null;
  return getDbSync();
}

export async function closeDb() {
  if (_instance) {
    await _instance.pool.end();
    _instance = null;
  }
}

export type AppDb = ReturnType<typeof getDbSync>;
export { schema };
