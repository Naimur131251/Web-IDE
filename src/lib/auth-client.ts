import { createAuthClient } from "better-auth/react";

/**
 * Browser auth client. No baseURL: requests go to the same
 * origin's /api/auth, where the Better Auth route handler lives.
 */
export const authClient = createAuthClient();

export const { useSession, signIn, signUp, signOut } = authClient;
