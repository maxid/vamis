import type { SchemaObject } from '@maxid-open/vamis-core'

export interface RegionHighlightHit {
  path: string
  region: string
}

export function isRegionHit(
  hit: RegionHighlightHit | null | undefined,
  ownerPath: string,
  regionKey: string,
): boolean {
  return !!hit && hit.path === ownerPath && hit.region === regionKey
}

export interface RegionCandidateLike {
  key: string
  label?: string
  hiddenOn?: (schema: SchemaObject) => boolean
}

/** 排除不可作为区域框目标的元数据集合（如 Tabs 的 tabs 数组本身，避免 tabs| 英文胶囊）。 */
export function filterRegionHighlightCandidates<T extends RegionCandidateLike>(
  regions: T[] | undefined,
  schema: SchemaObject,
): T[] {
  return (regions || []).filter(
    (region) => region.key !== 'tabs' && region.key !== 'columns' && !region.hiddenOn?.(schema),
  )
}

export function isRegionHighlightedInHits(
  hits: {
    activeRegion?: RegionHighlightHit | null
    hoverRegion?: RegionHighlightHit | null
    dropRegion?: RegionHighlightHit | null
  },
  ownerPath: string,
  regionKey: string,
): boolean {
  return (
    isRegionHit(hits.activeRegion, ownerPath, regionKey) ||
    isRegionHit(hits.hoverRegion, ownerPath, regionKey) ||
    isRegionHit(hits.dropRegion, ownerPath, regionKey)
  )
}

/**
 * 对齐 Amis rhlbox `is-highlight`：区域命中 highlight 时显示；
 * 唯一子区域（isOnlyChildRegion）在宿主自身激活时也显示。
 */
export function shouldShowRegionBox(options: {
  regionKey: string
  ownerPath: string
  hostActive: boolean
  candidateCount: number
  activeRegion?: RegionHighlightHit | null
  hoverRegion?: RegionHighlightHit | null
  dropRegion?: RegionHighlightHit | null
  tipHovered?: boolean
}): boolean {
  const highlighted = isRegionHighlightedInHits(options, options.ownerPath, options.regionKey)
  if (!options.hostActive && !highlighted && !options.tipHovered) return false
  return highlighted || options.tipHovered === true || (options.hostActive && options.candidateCount === 1)
}

export interface PlainRect {
  left: number
  top: number
  width: number
  height: number
}

export function unionRects(rects: PlainRect[]): PlainRect | null {
  let minLeft = Infinity
  let minTop = Infinity
  let maxRight = -Infinity
  let maxBottom = -Infinity

  for (const rect of rects) {
    if (!rect || rect.width <= 0 || rect.height <= 0) continue
    minLeft = Math.min(minLeft, rect.left)
    minTop = Math.min(minTop, rect.top)
    maxRight = Math.max(maxRight, rect.left + rect.width)
    maxBottom = Math.max(maxBottom, rect.top + rect.height)
  }

  if (!Number.isFinite(minLeft) || !Number.isFinite(minTop)) return null
  return {
    left: Math.round(minLeft),
    top: Math.round(minTop),
    width: Math.round(maxRight - minLeft),
    height: Math.round(maxBottom - minTop),
  }
}
