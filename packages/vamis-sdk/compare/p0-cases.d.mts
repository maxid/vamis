export interface P0Case {
  id: string
  group?: string
  layer?: string
  title?: string
  schema?: unknown
  measure?: { type?: string; props?: string[] }
  [key: string]: unknown
}

export const p0Cases: P0Case[]
