import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { memoryAdapter } from "better-auth/adapters/memory";
import { getDb, getMongoClient, isDbConfigured } from "./mongodb";

/**
 * Better Auth (email + password).
 *
 * When MONGODB_URI is not set yet, an in-memory adapter is used as a
 * placeholder so the app still builds and runs in guest mode.
 * The UI checks /api/config and tells the user database setup is
 * pending instead of letting them create a throwaway account.
 */
function createDatabase() {
  const db = getDb();
  const client = getMongoClient();
  if (!db || !client) {
    console.warn(
      "[auth] MONGODB_URI is not set — guest mode only. " +
        "Set it in client/.env.local to enable login.",
    );
    return memoryAdapter({ user: [], session: [], account: [], verification: [] });
  }
  return mongodbAdapter(db, {
    client,
    // Standalone MongoDB (local dev) does not support transactions.
    transaction: false,
  });
}

export const auth = betterAuth({
  appName: "Web IDE",
  baseURL: process.env.BETTER_AUTH_URL,
  // Secret comes from BETTER_AUTH_SECRET env var automatically.
  database: createDatabase(),
  emailAndPassword: {
    enabled: true,
    // No email verification for now — keeps signup one step.
    // (Can be turned on later with a mail sender.)
    requireEmailVerification: false,
    minPasswordLength: 6,
  },
});

export { isDbConfigured };
