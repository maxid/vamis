/**
 * RTL 方向模型。
 *
 * `direction` 是 Vamis 的扩展（Amis 6.13.0 没有全局 RTL 开关）：
 * - `ltr` / `rtl` 显式设置根方向；
 * - `auto`（缺省）先按 locale 的语种判断 RTL（ar / he / fa / ur 等），
 *   否则不写 `dir`，继承宿主页面的方向；
 * - `env.direction` 始终给组件层一个已解析的 `'ltr' | 'rtl'`，
 *   用于 Teleport 浮层与需要反推鼠标坐标的组件。
 */
export type Direction = 'ltr' | 'rtl'
export type DirectionInput = Direction | 'auto'

/** ISO 639-1/639-3 中常规书写方向为从右到左的语种。 */
const RTL_LANGUAGES = new Set([
  'ar', // Arabic
  'ckb', // Central Kurdish
  'dv', // Divehi
  'fa', // Persian
  'he', // Hebrew
  'iw', // legacy Hebrew code
  'ps', // Pashto
  'sd', // Sindhi
  'ug', // Uyghur
  'ur', // Urdu
  'yi', // Yiddish
])

export function normalizeDirection(value?: string | null): Direction | undefined {
  if (!value) return undefined
  const normalized = String(value).trim().toLowerCase()
  if (normalized === 'ltr' || normalized === 'rtl') return normalized
  return undefined
}

/** `zh-CN` / `ar_EG` → 语种主标签（`zh` / `ar`）。 */
export function languageOfLocale(locale?: string | null): string {
  if (!locale) return ''
  return String(locale)
    .trim()
    .toLowerCase()
    .replace(/_/g, '-')
    .split('-')[0]
}

export function isRtlLocale(locale?: string | null): boolean {
  return RTL_LANGUAGES.has(languageOfLocale(locale))
}

/**
 * 解析根方向：显式 ltr/rtl 优先；`auto` / 空值按 locale 判断是否 RTL；
 * 否则返回 undefined，表示继承宿主 DOM 的 direction。
 */
export function resolveDirection(
  direction?: DirectionInput | string | null,
  locale?: string | null,
): Direction | undefined {
  const explicit = normalizeDirection(direction)
  if (explicit) return explicit
  if (isRtlLocale(locale)) return 'rtl'
  return undefined
}

/** 读取元素（含继承）的实际书写方向，优先浏览器计算值。 */
export function readElementDirection(el?: Element | null): Direction {
  if (!el || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return 'ltr'
  try {
    return window.getComputedStyle(el).direction === 'rtl' ? 'rtl' : 'ltr'
  } catch {
    return 'ltr'
  }
}

/**
 * 把一个横向滚动容器的 `scrollLeft` 归一成「距 inline-start / inline-end」的像素数。
 * Chromium / Firefox / Safari 在现代 RTL 下用负值模型（0 = 最右 / inline-start，-max = 最左）。
 * 非 RTL 仍保持 `scrollLeft` 原义。
 */
export function scrollEdges(
  el: Pick<HTMLElement, 'scrollLeft' | 'scrollWidth' | 'clientWidth'>,
  direction: Direction = 'ltr',
): { fromStart: number; fromEnd: number } {
  const max = Math.max(0, (Number(el.scrollWidth) || 0) - (Number(el.clientWidth) || 0))
  if (max <= 0) return { fromStart: 0, fromEnd: 0 }
  const raw = Number(el.scrollLeft) || 0
  if (direction !== 'rtl') {
    const fromStart = Math.min(Math.max(raw, 0), max)
    return { fromStart, fromEnd: max - fromStart }
  }
  if (raw <= 0) {
    const fromStart = Math.min(Math.max(-raw, 0), max)
    return { fromStart, fromEnd: max - fromStart }
  }
  // 旧 WebKit 的正值模型：0 在 inline-start，向 inline-end 递增。
  const fromEnd = Math.min(Math.max(raw, 0), max)
  return { fromStart: max - fromEnd, fromEnd }
}

/**
 * 把 schema 中的水平对齐值按书写方向换算成实际 CSS 值。
 * LTR 原样返回（保证 LTR computed style 不变）；RTL 时 left/right、start/end 互换。
 */
export function textAlignForDirection(value: unknown, direction?: Direction): string | undefined {
  if (value == null || value === '') return undefined
  const raw = String(value)
  if (direction !== 'rtl') return raw
  if (raw === 'left') return 'right'
  if (raw === 'right') return 'left'
  if (raw === 'start') return 'end'
  if (raw === 'end') return 'start'
  return raw
}
