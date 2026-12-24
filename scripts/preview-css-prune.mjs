/**
 * 文档移动预览 iframe 固定 375×812 CSS 视口（见 playground/src/docs/preview-frame.ts）。
 * 该视口下永远不会命中的 `@media (min-width: >375px)` 块（Tailwind sm:/md:/lg/…、
 * 显式 helper 的 pc: 变体、组件桌面断点）可以在生产构建里整块裁掉。
 *
 * 只裁单个 media query 的 min-width 合取（没有逗号、没有 not）；拿不准就保留。
 */

export const PREVIEW_FRAME_WIDTH = 375

function minWidthOfMediaPrelude(prelude) {
  if (prelude.includes(',') || /\bnot\b/i.test(prelude)) return null
  let max = null
  for (const match of prelude.matchAll(/\(\s*min-width\s*:\s*([\d.]+)\s*(px|rem|em)\s*\)/gi)) {
    const value = Number.parseFloat(match[1]) * (match[2].toLowerCase() === 'px' ? 1 : 16)
    if (!Number.isFinite(value)) return null
    max = max == null ? value : Math.max(max, value)
  }
  return max
}

function pruneRange(css, viewportWidth, stats) {
  let out = ''
  let i = 0
  while (i < css.length) {
    const at = css.indexOf('@media', i)
    if (at < 0) {
      out += css.slice(i)
      break
    }
    const brace = css.indexOf('{', at)
    if (brace < 0) {
      out += css.slice(i)
      break
    }
    const prelude = css.slice(at + '@media'.length, brace).trim()
    let depth = 0
    let end = -1
    for (let j = brace; j < css.length; j++) {
      const ch = css[j]
      if (ch === '{') depth++
      else if (ch === '}') {
        depth--
        if (depth === 0) {
          end = j + 1
          break
        }
      }
    }
    if (end < 0) {
      out += css.slice(i)
      break
    }
    const minWidth = minWidthOfMediaPrelude(prelude)
    if (minWidth != null && minWidth > viewportWidth) {
      out += css.slice(i, at)
      stats.removedBlocks++
      stats.removedBytes += end - at
    } else {
      const inner = css.slice(brace + 1, end - 1)
      out += css.slice(i, brace + 1) + pruneRange(inner, viewportWidth, stats) + '}'
    }
    i = end
  }
  return out
}

/** @returns {{ css: string, removedBlocks: number, removedBytes: number }} */
export function pruneUnreachableMinWidth(css, viewportWidth = PREVIEW_FRAME_WIDTH) {
  const stats = { removedBlocks: 0, removedBytes: 0 }
  const pruned = pruneRange(css, viewportWidth, stats)
  return { css: pruned, ...stats }
}
