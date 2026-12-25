export interface HarvestRow {
  schema: unknown
  measure: { type: string; props?: string[] }
  heading?: string
  source?: string
  layer?: string
  index?: number
  [key: string]: unknown
}

export function isRenderableSchema(node: unknown): boolean
export function harvestSource(source: string, rel: string, options?: Record<string, unknown>): HarvestRow[]
export function harvestMarkdown(dir: string, options?: Record<string, unknown>): HarvestRow[]
