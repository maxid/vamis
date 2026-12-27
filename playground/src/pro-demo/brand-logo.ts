import type { AdminStyleConfig } from '@maxid-open/vamis-pro'
import { themeBrandColor } from './appearance'

export const BRAND_MARK_LIGHT = '#ffffff'
export const BRAND_MARK_DARK = '#182230'

function channelLuminance(value: number): number {
  const c = value / 255
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

export function relativeLuminance(hex: string): number {
  const match = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex.trim())
  if (!match) return 0
  return (
    0.2126 * channelLuminance(parseInt(match[1], 16))
    + 0.7152 * channelLuminance(parseInt(match[2], 16))
    + 0.0722 * channelLuminance(parseInt(match[3], 16))
  )
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** 色块上的字形颜色：白字与深墨字取对比度更高者，亮黄等亮色自定义品牌色也不会白字糊底。 */
export function brandMarkColor(brandHex: string): string {
  return contrastRatio(brandHex, BRAND_MARK_LIGHT) >= contrastRatio(brandHex, BRAND_MARK_DARK)
    ? BRAND_MARK_LIGHT
    : BRAND_MARK_DARK
}

export function proDemoBrandColor(style?: AdminStyleConfig): string {
  const custom = style?.appearance?.brandColor
  if (typeof custom === 'string' && /^#[\da-f]{6}$/i.test(custom)) return custom.toLowerCase()
  return themeBrandColor(style?.appearance?.theme)
}

/**
 * 白边万能徽章（Keyline）data URI，纯函数生成、零 DOM 读取，供 `<img>` / 登录页 Image 使用：
 * - 浅色卡片底上白边融进背景，等同普通色块徽章；
 * - 深色模式、深色侧栏、同色 / 近似色底（含 `brandStyle: 'accent'` 的 `--primary` 品牌区）上，白边自动托出色块外轮廓；
 * - 字形按色块对比度自动取白 / 深墨，保证任意自定义品牌色下字标本体都清晰。
 * `encodeURIComponent` 输出兼容 `auth-login.ts` 的 data URI 字符白名单。
 */
export function buildKeylineLogoUri(brandHex: string): string {
  const plate = /^#[\da-f]{6}$/i.test(brandHex) ? brandHex.toLowerCase() : themeBrandColor('cxd')
  const mark = brandMarkColor(plate)
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    '<rect width="64" height="64" rx="12" fill="#ffffff"/>' +
    `<rect x="4" y="4" width="56" height="56" rx="8" fill="${plate}"/>` +
    `<g transform="translate(4 4) scale(0.875)" fill="${mark}">` +
    '<path d="M6 16H18L30 38L36 27L46 34L38 52H22Z"/>' +
    '<path d="M39 23L45 12H57L49 30Z"/>' +
    '</g></svg>'
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}
