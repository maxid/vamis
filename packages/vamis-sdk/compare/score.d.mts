export interface ScoreDiff {
  prop: string
  amis?: unknown
  vamis?: unknown
}

export interface ScoreResult {
  pass: boolean
  reason?: string
  diffs: ScoreDiff[]
}

export function measureKind(measure: unknown): string
export function fontColumns(): Array<{ key: string; label: string }>
export function resultColumns(measure: { type?: string; props?: string[] } | null | undefined): Array<{ key: string; label: string }>
export function measureLabel(measure: { type?: string; props?: string[] } | null | undefined): string
export function collectFontDiffs(amis: unknown, vamis: unknown): ScoreDiff[]
export function scoreCase(item: unknown, amis: unknown, vamis: unknown): ScoreResult
export function summarizeReport(rows: unknown[]): unknown
