export interface CatalogRow {
  id: string
  title?: string
  page?: string
  group?: string
  section?: string
  bucket?: string
  source?: string
  origin?: string
  schema?: unknown
  measure?: { type?: string }
  parity?: { pass?: boolean }
  findings?: Array<{ scope?: string }>
  [key: string]: unknown
}

export function loadCatalog(options?: {
  docs?: boolean
  amisDocs?: boolean
  bucket?: string
  section?: string
  page?: string
  id?: string
  type?: string
}): CatalogRow[]
export const VIEWPORT: {
  desktop: { width: number; height: number; layout: number }
  mobile: { width: number; height: number; layout: number }
}
export function parseViewportArg(value: unknown): 'mobile' | 'desktop'
export function iframeLayoutWidth(mode: string, paneW?: number): number
export function iframeScale(mode: string, paneW: number, layoutW: number): number
export const FRAME_HEIGHT: { min: number; max: number }
export function clampFrameHeight(value: unknown): number
export function frameOverflows(value: unknown): boolean
export function compareFrameSize(
  contentHeight: unknown,
  scale?: number,
): { visual: number; iframe: number; overflow: boolean }
export function matchSelf(row: CatalogRow, query: unknown): boolean
export function matchCaseQuery(row: CatalogRow, query: unknown): boolean
export function stepCaseId(ids: unknown, currentId: unknown, delta: unknown): string
export function matchCatalog(row: CatalogRow, options?: Record<string, unknown>): boolean
export function rerunCommands(
  rows?: CatalogRow[],
  options?: { mobile?: boolean },
): Array<{ scope: string; cmd: string; note: string }>
export function toBrowserScript(cases: CatalogRow[]): string
