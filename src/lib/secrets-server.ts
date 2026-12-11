import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { getDb } from "./mongodb";
import { LIMITS } from "./limits";

/**
 * Per-project env secrets. Stored in their own collection, keyed by
 * project + owner, encrypted at rest with AES-256-GCM. The key is derived
 * from BETTER_AUTH_SECRET; without it we refuse to store secrets rather
 * than saving them in plain text.
 */
export interface SecretDoc {
  projectId: string;
  ownerId: string;
  key: string;
  /** base64(iv).base64(tag).base64(ciphertext) */
  valueEnc: string;
  updatedAt: Date;
}

export function secretsCollection() {
  const db = getDb();
  return db ? db.collection<SecretDoc>("project_secrets") : null;
}

function encryptionKey(): Buffer | null {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) return null;
  return createHash("sha256").update(`web-ide-secrets:${secret}`).digest();
}

export function secretsConfigured(): boolean {
  return encryptionKey() !== null;
}

export function encryptValue(value: string): string | null {
  const key = encryptionKey();
  if (!key) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [
    iv.toString("base64"),
    cipher.getAuthTag().toString("base64"),
    encrypted.toString("base64"),
  ].join(".");
}

export function decryptValue(stored: string): string | null {
  const key = encryptionKey();
  if (!key) return null;
  try {
    const [iv, tag, data] = stored.split(".").map((part) => Buffer.from(part, "base64"));
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export const SECRET_KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
export const MAX_SECRETS_PER_PROJECT = LIMITS.maxSecretsPerProject;
export const MAX_SECRET_VALUE_LENGTH = LIMITS.maxSecretValueLength;
