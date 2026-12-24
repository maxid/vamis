export function normalizeColWidth(value: unknown): string | undefined {
  if (value == null || value === '') return undefined
  if (typeof value === 'number') return Number.isFinite(value) ? `${value}px` : undefined
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return undefined
    return /^-?\d+(\.\d+)?$/.test(trimmed) ? `${trimmed}px` : trimmed
  }
  return undefined
}

export function columnWidthBoxStyle(
  width: unknown,
): { width: string; minWidth: string; maxWidth: string } | undefined {
  const value = normalizeColWidth(width)
  if (!value) return undefined
  return { width: value, minWidth: value, maxWidth: value }
}
