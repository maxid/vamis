export const BUCKETS: Array<{ id: string; label: string }>
export function bucketLabel(id: string): string
export function pathToLink(rel: string): string
export function groupFromPath(rel: string): {
  bucket: string
  section: string
  page: string
  group: string
  link?: string
  extra?: boolean
}
export function groupP0(id: string): {
  bucket: string
  section: string
  page: string
  group: string
  extra: boolean
}
export function decorateCase(row: Record<string, unknown>): Record<string, unknown> & {
  bucket?: string
  group?: string
  page?: string
  title?: string
  measure?: { type?: string }
}
export function compareNav(a: unknown, b: unknown): number
export function numberPageTitles<T extends Record<string, unknown>>(cases: T[]): T[]
export function parseBucketArg(value: unknown): string
