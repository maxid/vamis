export const SCOPE: Record<string, { id: string; label: string; hint: string }>
export function collectClassNames(schema: unknown): string[]
export function collectTypes(schema: unknown): string[]
export function classifyIssue(diff: { prop?: string; amis?: unknown; vamis?: unknown }, item?: unknown): string
export function adviseIssue(
  diff: { prop?: string; amis?: unknown; vamis?: unknown },
  item: unknown,
  scope: string,
): string
export function attachFindings(item: unknown, diffs: unknown[]): unknown
export function summarizeFindings(rows: unknown[]): unknown
