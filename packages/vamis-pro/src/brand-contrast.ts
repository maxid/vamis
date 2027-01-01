/**
 * 品牌色对比度可访问性纯函数（S2 / SD-02）。
 * 纯计算、无 DOM / Vue 依赖；不修改 brandScaleVars 派生算法，只给非阻断式可读性建议。
 */

export interface BrandContrastOptions {
  /** 参考表面背景色（6 位 hex，如卡片底 `--card`）；默认浅色卡片白 `#ffffff`，深色环境可由调用方传入计算色。 */
  surface?: string
  /** 最小对比度阈值：默认 3（WCAG AA 非文本组件/UI 边界基准）；文本级校验可传 4.5。 */
  minRatio?: number
}

export interface BrandContrastResult {
  /** 是否满足建议阈值（非阻断：始终允许应用品牌色，仅提示）。 */
  ok: boolean
  color: string
  surface: string
  /** 品牌色与参考背景表面的对比度。 */
  ratio: number
  /** 品牌色实底上对比度更高的字色（自动选白或深墨）。 */
  onBrandText: string
  /** 自动字色在品牌色实底上的对比度。 */
  onBrandTextRatio: number
  level: 'good' | 'warning' | 'invalid'
  message: string
}

const HEX6_RE = /^#[\da-f]{6}$/i

export function relativeLuminance(hex: string): number {
  if (!HEX6_RE.test(hex)) return NaN
  const values = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * values[0]! + 0.7152 * values[1]! + 0.0722 * values[2]!
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  if (!Number.isFinite(la) || !Number.isFinite(lb)) return 0
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** 品牌色实底上的字色自动取白 / 深墨（与 Logo 徽章字色策略一致）。 */
export function brandOnColorText(color: string): string {
  if (!HEX6_RE.test(color)) return '#ffffff'
  return contrastRatio(color, '#ffffff') >= contrastRatio(color, '#182230') ? '#ffffff' : '#182230'
}

export function checkBrandColorContrast(color: string, options: BrandContrastOptions = {}): BrandContrastResult {
  const surface = typeof options.surface === 'string' && HEX6_RE.test(options.surface)
    ? options.surface.toLowerCase()
    : '#ffffff'
  const minRatio = typeof options.minRatio === 'number' && Number.isFinite(options.minRatio) && options.minRatio > 0
    ? options.minRatio
    : 3

  if (typeof color !== 'string' || !HEX6_RE.test(color)) {
    return {
      ok: false,
      color: String(color ?? ''),
      surface,
      ratio: 0,
      onBrandText: '#ffffff',
      onBrandTextRatio: 0,
      level: 'invalid',
      message: '品牌色须为 6 位 hex（如 #2468f2）',
    }
  }

  const normalized = color.toLowerCase()
  const ratio = contrastRatio(normalized, surface)
  const onBrandText = brandOnColorText(normalized)
  const onBrandTextRatio = contrastRatio(normalized, onBrandText)

  if (ratio >= minRatio) {
    return {
      ok: true,
      color: normalized,
      surface,
      ratio,
      onBrandText,
      onBrandTextRatio,
      level: 'good',
      message: `品牌色与背景对比度 ${ratio.toFixed(2)}:1，满足阈值 ${minRatio}:1`,
    }
  }

  const hints: string[] = [`品牌色与当前背景对比度 ${ratio.toFixed(2)}:1 低于建议 ${minRatio}:1，按钮轮廓与浅底色块可能不够明显`]
  if (onBrandTextRatio < 4.5) {
    hints.push(`实底自动字色对比度 ${onBrandTextRatio.toFixed(2)}:1 低于 4.5:1，长文本可读性较弱`)
  } else {
    hints.push(`实底文字已自动使用${onBrandText === '#ffffff' ? '白色' : '深墨'}（${onBrandTextRatio.toFixed(2)}:1）可读`)
  }
  return {
    ok: false,
    color: normalized,
    surface,
    ratio,
    onBrandText,
    onBrandTextRatio,
    level: 'warning',
    message: hints.join('；'),
  }
}
