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
