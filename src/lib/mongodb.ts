import { MongoClient, type Db } from "mongodb";

const uri = process.env.MONGODB_URI;

export const dbName = process.env.MONGODB_DB || "web_ide_db";
export const isDbConfigured = Boolean(uri);

declare global {
  var _webIdeMongoClient: MongoClient | undefined;
}

/**
 * One MongoClient per server container, cached on globalThis.
 * Without this, every route bundle on Vercel would open its own
 * connection pool and could exhaust the Atlas connection cap.
 */
export function getMongoClient(): MongoClient | null {
  if (!uri) return null;
  if (!globalThis._webIdeMongoClient) {
    globalThis._webIdeMongoClient = new MongoClient(uri, {
      maxPoolSize: 10,
      maxIdleTimeMS: 60_000,
      serverSelectionTimeoutMS: 30_000,
    });
  }
  return globalThis._webIdeMongoClient;
}

export function getDb(): Db | null {
  const client = getMongoClient();
  return client ? client.db(dbName) : null;
}
