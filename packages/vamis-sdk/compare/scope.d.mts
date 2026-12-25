export function applySchemaScope(node: unknown, scope?: string): unknown
export function parseSchemaFenceMeta(info: string): { scope?: string; height?: number }
export function parseSchemaText(text: string, parseYaml?: (text: string) => unknown): unknown
