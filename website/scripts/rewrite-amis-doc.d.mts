export const SKIP_TYPES: Set<string>
export function stripFrontmatter(md: string): string
export function parseAmisFence(text: string): { keep?: boolean; text?: string; value?: unknown }
export function rewriteSchemaFences(md: string): string
export function dropVersionColumns(md: string): string
export function rewriteLinks(md: string): string
export function rewriteProse(md: string): string
export function stripProductVersions(md: string): string
export function escapeVueTemplateSyntax(md: string): string
export function rewriteAmisBody(md: string): string
export function extractH2(md: string, title: string): string
export function hasH2(md: string, title: string): boolean
export function isDiffHeading(title: string): boolean
export function moveDiffToEnd(md: string): string
export function insertBeforeDiff(md: string, section: string): string
export function replaceH2(md: string, title: string, section: string): string
export function diffSection(reason: string): string
export function progressBanner(status: string, progress: number, reason: string): string
export function resolveAmisDoc(amisDocsDir: string, link: string, type: string): string
export function buildSyncedPage(input: {
  title: string
  group: string
  type: string
  status: string
  progress: number
  reason: string
  amisMd: string
}): string
