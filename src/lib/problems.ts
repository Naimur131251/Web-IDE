/** One diagnostic shown in the Problems panel / as a Monaco squiggle. */
export interface Problem {
  path: string;
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  severity: "error" | "warning" | "info";
  message: string;
  /** e.g. "ESLint" or "TypeScript" */
  source: string;
  ruleId?: string;
}
