export const CHILD_KEYS: string[]
export const LAYOUT_TYPES: Set<string>
export function shouldProbe(actions: unknown): boolean
export function collectActions(node: unknown): string[]
export function collectEvents(node: unknown): string[]
export interface SchemaTreeNode {
  path: string
  type: string
  name?: string
  schemaValue?: unknown
  actions?: string[]
  probe?: boolean
  [key: string]: unknown
}
export function walkSchemaTree(schema: unknown, options?: { limit?: number }): SchemaTreeNode[]
export function isEmptyValue(value: unknown): boolean
export function dumpValue(value: unknown): string
export function valuesEqual(left: unknown, right: unknown): boolean
export function scoreTree(
  amisTree?: Array<Record<string, unknown>>,
  vamisTree?: Array<Record<string, unknown>>,
): { pass: boolean; diffs: Array<{ prop: string; amis?: unknown; vamis?: unknown }> }
export function treeSummary(tree?: unknown[]): unknown
