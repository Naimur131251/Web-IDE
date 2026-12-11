/** Shared limits (Phase 12) — one place, used by API routes + docs. */
export const LIMITS = {
  maxProjectsPerUser: 50,
  maxTreeBytes: 1_000_000,
  maxFilesPerProject: 500,
  maxFoldersPerProject: 200,
  maxTreeDepth: 12,
  maxFileNameLength: 100,
  maxProjectNameLength: 80,
  maxOpenTabs: 50,
  maxRunCodeBytes: 100_000,
  maxRunStdinBytes: 10_000,
  maxImportFiles: 200,
  maxImportBytes: 1_000_000,
  maxSecretsPerProject: 50,
  maxSecretValueLength: 4_000,
  maxSnapshots: 50,
  maxCommitMessageLength: 200,
} as const;
