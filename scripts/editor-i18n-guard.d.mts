export interface EditorI18nViolation {
  file: string
  rule: 'private-translator' | 'private-locale-extend' | 'default-env-override'
  detail: string
  line: number
}

export interface EditorI18nFileAudit {
  chineseCount: number
  violations: EditorI18nViolation[]
}

export interface EditorI18nGuardOptions {
  files: Record<string, string>
  baseline: Record<string, number>
  makeTranslatorAllowlist?: Record<string, number>
  extendLocaleAllowlist?: Record<string, number>
  provideEnvAllowlist?: Record<string, string[]>
}

export interface EditorI18nGuardSummary {
  scannedFiles: number
  filesWithChinese: number
  totalChineseCount: number
  baselineFilesWithChinese: number
  baselineChineseCount: number
  reducedFiles: number
  newFilesWithChinese: string[]
  increasedFiles: Array<{ file: string; count: number; limit: number }>
  remainingByFile: Record<string, number>
}

export interface EditorI18nGuardResult {
  ok: boolean
  errors: string[]
  violations: EditorI18nViolation[]
  summary: EditorI18nGuardSummary
}

export const DEFAULT_MAKE_TRANSLATOR_ALLOWLIST: Record<string, number>
export const DEFAULT_EXTEND_LOCALE_ALLOWLIST: Record<string, number>
export const DEFAULT_PROVIDE_ENV_ALLOWLIST: Record<string, string[]>

export function isProductionEditorSourcePath(relativePath: string): boolean
export function countEditorChineseStrings(relativePath: string, content: string): number
export function scanEditorI18nFile(relativePath: string, content: string): EditorI18nFileAudit
export function collectEditorSourceFiles(srcDir: string): Record<string, string>
export function auditEditorI18n(options: EditorI18nGuardOptions): EditorI18nGuardResult
export function readEditorI18nBaseline(filePath: string): Record<string, number>
