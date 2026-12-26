import type { TranslateFn } from '@maxid-open/vamis-core'
import {
  THEME_COLOR_GROUPS,
  findThemeToken,
  type ThemeColorGroup,
  type ThemeColorToken,
} from './theme-color-tokens'

export interface PresetColorItem {
  color: string
  title?: string
}

export interface PresetColorStore {
  colors: PresetColorItem[]
  linearGradient: PresetColorItem[]
  img: PresetColorItem[]
}

export function emptyPresetColorStore(): PresetColorStore {
  return { colors: [], linearGradient: [], img: [] }
}

function toPresetItem(raw: unknown): PresetColorItem | null {
  if (typeof raw === 'string' && raw) return { color: raw }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as { color?: unknown; title?: unknown }
    if (typeof rec.color === 'string' && rec.color) {
      return {
        color: rec.color,
        ...(typeof rec.title === 'string' && rec.title ? { title: rec.title } : {}),
      }
    }
  }
  return null
}

export function readPresetColors(storage?: Pick<Storage, 'getItem'> | null): PresetColorStore {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  if (!target) return emptyPresetColorStore()
  try {
    const raw = target.getItem('presetColors')
    if (!raw) return emptyPresetColorStore()
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return emptyPresetColorStore()
    const mapList = (list: unknown) =>
      Array.isArray(list)
        ? list.map(toPresetItem).filter((item): item is PresetColorItem => !!item)
        : []
    return {
      colors: mapList(parsed.colors),
      linearGradient: mapList(parsed.linearGradient),
      img: mapList(parsed.img),
    }
  } catch {
    return emptyPresetColorStore()
  }
}

export function writePresetColors(
  store: PresetColorStore,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  if (!target) return
  try {
    target.setItem('presetColors', JSON.stringify(store))
  } catch {
    // localStorage 满或隐私模式禁用时只保留内存态
  }
}

export function presetColorTotal(store: PresetColorStore): number {
  return store.colors.length + store.linearGradient.length + store.img.length
}

/** 对齐 Amis setPresetColor：图片不入库，普通色与渐变各自去重置顶、上限 8，并持久化。 */
export function recordPresetColor(
  store: PresetColorStore,
  value: unknown,
  storage?: Pick<Storage, 'setItem'> | null,
): { store: PresetColorStore; changed: boolean } {
  if (typeof value !== 'string' || !value) return { store, changed: false }
  if (value.includes('url')) return { store, changed: false }
  const field = value.includes('linear-gradient') ? 'linearGradient' : 'colors'
  const list = store[field]
  const nextItem: PresetColorItem = {
    color: value,
    ...(value.startsWith('var(') && findThemeToken(value)?.label
      ? { title: findThemeToken(value)!.label }
      : {}),
  }
  const nextList = [nextItem, ...list.filter((item) => item.color !== value)].slice(0, 8)
  const changed =
    list.length !== nextList.length || list.some((item, index) => item.color !== nextList[index].color)
  if (!changed) return { store, changed: false }
  const next: PresetColorStore = {
    ...store,
    [field]: nextList,
  }
  writePresetColors(next, storage)
  return { store: next, changed: true }
}

export function removePresetColor(
  store: PresetColorStore,
  value: string,
  storage?: Pick<Storage, 'setItem'> | null,
): PresetColorStore {
  const next: PresetColorStore = {
    ...store,
    colors: store.colors.filter((item) => item.color !== value),
    linearGradient: store.linearGradient.filter((item) => item.color !== value),
    img: store.img.filter((item) => item.color !== value),
  }
  writePresetColors(next, storage)
  return next
}

/** 主题色板搜索：匹配 value / realValue / label，分组名命中时保留整组。 */
export function filterThemeTokens(
  groups: ThemeColorGroup[] = THEME_COLOR_GROUPS,
  keyword = '',
): ThemeColorGroup[] {
  const kw = keyword.trim()
  if (!kw) return groups.map((group) => ({ ...group, tokens: [...group.tokens] }))
  const out: ThemeColorGroup[] = []
  for (const group of groups) {
    if (group.label.includes(kw) || group.value.includes(kw)) {
      out.push({ ...group, tokens: [...group.tokens] })
      continue
    }
    const tokens = group.tokens.filter(
      (token) =>
        token.value.includes(kw) ||
        token.realValue.includes(kw) ||
        token.label.includes(kw),
    )
    if (tokens.length) out.push({ ...group, tokens })
  }
  return out
}

export function themeTokenSwatchBackground(token: ThemeColorToken): string {
  if (token.clear) return 'transparent'
  if (token.value === 'transparent') return 'transparent'
  return token.value || token.realValue || 'transparent'
}

export function swatchPreviewStyle(value: unknown): Record<string, string> {
  if (typeof value !== 'string' || !value) return { backgroundColor: 'transparent' }
  if (value.includes('gradient') || value.includes('url(')) {
    return { background: value }
  }
  return { backgroundColor: value }
}

export function splitTopLevel(input: string, separator = ','): string[] {
  const parts: string[] = []
  let depth = 0
  let quote = ''
  let current = ''
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]
    if (quote) {
      current += ch
      if (ch === '\\') {
        if (i + 1 < input.length) {
          current += input[i + 1]
          i += 1
        }
      } else if (ch === quote) {
        quote = ''
      }
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      current += ch
      continue
    }
    if (ch === '(') depth += 1
    else if (ch === ')') depth = Math.max(0, depth - 1)
    if (ch === separator && depth === 0) {
      parts.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  if (current.trim()) parts.push(current.trim())
  return parts
}

export interface GradientStop {
  color: string
  position: number
}

export interface GradientModel {
  angle: number
  stops: GradientStop[]
}

export function formatGradientValue(model: GradientModel): string {
  const angle = Number.isFinite(Number(model.angle)) ? Number(model.angle) : 90
  const stops = model.stops.length
    ? model.stops
    : [
        { color: '#ffffff', position: 0 },
        { color: '#000000', position: 100 },
      ]
  return `linear-gradient(${angle}deg,${stops
    .map((stop) => `${stop.color} ${Math.max(0, Math.min(100, Number(stop.position) || 0))}%`)
    .join(',')})`
}

export function parseGradientValue(value?: unknown): GradientModel {
  if (typeof value === 'string') {
    const text = value.trim()
    const match = text.match(/^linear-gradient\(\s*(-?\d+(?:\.\d+)?)deg\s*,([\s\S]+)\)$/i)
    if (match) {
      const stops: GradientStop[] = []
      for (const rawStop of splitTopLevel(match[2])) {
        const stopMatch = rawStop.match(/^([\s\S]+?)\s+(-?\d+(?:\.\d+)?)%$/)
        if (stopMatch) {
          stops.push({ color: stopMatch[1].trim(), position: Number(stopMatch[2]) })
        }
      }
      if (stops.length >= 2) {
        return { angle: Number(match[1]), stops }
      }
    }
  }
  const base = typeof value === 'string' && value && !value.startsWith('var(') && !value.includes('url') && value !== 'transparent'
    ? value
    : '#ffffff'
  const second = base === '#ffffff' ? '#000000' : base
  return {
    angle: 90,
    stops: [
      { color: base, position: 0 },
      { color: second, position: 100 },
    ],
  }
}

export const IMAGE_POSITION_OPTIONS = [
  { label: '居中', value: 'center center' },
  { label: '左上', value: 'left top' },
  { label: '中上', value: 'center top' },
  { label: '右上', value: 'right top' },
  { label: '左中', value: 'left center' },
  { label: '右中', value: 'right center' },
  { label: '左下', value: 'left bottom' },
  { label: '中下', value: 'center bottom' },
  { label: '右下', value: 'right bottom' },
]

export const IMAGE_MODE_OPTIONS = [
  { label: '拉伸铺满', value: '100% 100% no-repeat' },
  { label: '覆盖容器', value: 'cover no-repeat' },
  { label: '原图', value: 'auto no-repeat' },
  { label: '平铺', value: 'auto repeat' },
]

const IMAGE_POSITION_LABEL_KEYS: Record<string, string> = {
  'center center': 'Editor.imagePos.center',
  'left top': 'Editor.imagePos.leftTop',
  'center top': 'Editor.imagePos.centerTop',
  'right top': 'Editor.imagePos.rightTop',
  'left center': 'Editor.imagePos.leftCenter',
  'right center': 'Editor.imagePos.rightCenter',
  'left bottom': 'Editor.imagePos.leftBottom',
  'center bottom': 'Editor.imagePos.centerBottom',
  'right bottom': 'Editor.imagePos.rightBottom',
}

const IMAGE_MODE_LABEL_KEYS: Record<string, string> = {
  '100% 100% no-repeat': 'Editor.imageMode.stretch',
  'cover no-repeat': 'Editor.imageMode.cover',
  'auto no-repeat': 'Editor.imageMode.original',
  'auto repeat': 'Editor.imageMode.tile',
}

export function localizeImageModeOptions(translate: TranslateFn): Array<{ label: string; value: string }> {
  return IMAGE_MODE_OPTIONS.map((opt) => ({ label: translate(IMAGE_MODE_LABEL_KEYS[opt.value]), value: opt.value }))
}

export function localizeImagePositionOptions(translate: TranslateFn): Array<{ label: string; value: string }> {
  return IMAGE_POSITION_OPTIONS.map((opt) => ({
    label: translate(IMAGE_POSITION_LABEL_KEYS[opt.value]),
    value: opt.value,
  }))
}

export function formatImageBackground(url: string, position = 'center center', mode = '100% 100% no-repeat'): string {
  const cleanUrl = url.trim()
  if (!cleanUrl) return ''
  const safeUrl = cleanUrl.replace(/[<>"']/g, '')
  return `url(${safeUrl}) ${position} / ${mode}`.trim()
}

export function parseImageBackground(value: unknown): { url: string; position: string; mode: string } {
  const empty = { url: '', position: 'center center', mode: '100% 100% no-repeat' }
  if (typeof value !== 'string' || !value.includes('url(')) return empty
  const match = value.match(/url\(\s*(['"]?)([^'")]+)\1\s*\)([\s\S]*)$/)
  if (!match) return empty
  const rest = match[3].trim()
  const sizeSplit = rest.split('/')
  const position = sizeSplit[0]?.trim() || 'center center'
  const mode = sizeSplit[1]?.trim() || '100% 100% no-repeat'
  return { url: match[2], position, mode }
}

export interface RgbColor {
  r: number
  g: number
  b: number
  a: number
}

const NAMED_BASIC: Record<string, string> = {
  red: '#ff0000',
  blue: '#0000ff',
  white: '#ffffff',
  black: '#000000',
  transparent: '#00000000',
}

export function parseCssColor(input: unknown): RgbColor | null {
  if (typeof input !== 'string') return null
  const value = input.trim().toLowerCase()
  const named = NAMED_BASIC[value] || value
  const hexMatch = named.match(/^#([0-9a-f]{3,8})$/)
  if (hexMatch) {
    const h = hexMatch[1]
    if (h.length === 3 || h.length === 4) {
      const r = parseInt(h[0] + h[0], 16)
      const g = parseInt(h[1] + h[1], 16)
      const b = parseInt(h[2] + h[2], 16)
      const a = h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1
      return { r, g, b, a: Number(a.toFixed(3)) }
    }
    if (h.length === 6 || h.length === 8) {
      const r = parseInt(h.slice(0, 2), 16)
      const g = parseInt(h.slice(2, 4), 16)
      const b = parseInt(h.slice(4, 6), 16)
      const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1
      return { r, g, b, a: Number(a.toFixed(3)) }
    }
  }
  const rgbMatch = value.match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*([\d.]+)\s*)?\)$/)
  if (rgbMatch) {
    const r = Math.min(255, Math.max(0, Math.round(Number(rgbMatch[1]))))
    const g = Math.min(255, Math.max(0, Math.round(Number(rgbMatch[2]))))
    const b = Math.min(255, Math.max(0, Math.round(Number(rgbMatch[3]))))
    const a = rgbMatch[4] !== undefined ? Math.min(1, Math.max(0, Number(rgbMatch[4]))) : 1
    return { r, g, b, a: Number(a.toFixed(3)) }
  }
  const token = findThemeToken(value)
  if (token) return parseCssColor(token.realValue)
  return null
}

export function formatColorWrite(color: RgbColor): string {
  const r = Math.min(255, Math.max(0, Math.round(color.r)))
  const g = Math.min(255, Math.max(0, Math.round(color.g)))
  const b = Math.min(255, Math.max(0, Math.round(color.b)))
  const a = Math.min(1, Math.max(0, color.a))
  if (a >= 1) {
    return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`
  }
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(2))})`
}

export function rgbToHsv(color: RgbColor): { h: number; s: number; v: number } {
  const r = color.r / 255
  const g = color.g / 255
  const b = color.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h: Math.round(h), s: max === 0 ? 0 : d / max, v: max }
}

export function hsvToRgb(h: number, s: number, v: number, a = 1): RgbColor {
  const hh = ((h % 360) + 360) % 360 / 60
  const i = Math.floor(hh)
  const f = hh - i
  const p = v * (1 - s)
  const q = v * (1 - f * s)
  const t = v * (1 - (1 - f) * s)
  const sectors: Array<[number, number, number]> = [
    [v, t, p],
    [q, v, p],
    [p, v, t],
    [p, q, v],
    [t, p, v],
    [v, p, q],
  ]
  const [rv, gv, bv] = sectors[i % 6]
  return {
    r: Math.round(rv * 255),
    g: Math.round(gv * 255),
    b: Math.round(bv * 255),
    a,
  }
}

/** 便捷 RGBA 自定义色规范化（供测试与控件复用）。 */
export function normalizeCustomColorInput(input: string): string | undefined {
  const trimmed = input.trim()
  if (!trimmed) return undefined
  const parsed = parseCssColor(trimmed.startsWith('#') || trimmed.startsWith('rgb') ? trimmed : `#${trimmed}`)
  return parsed ? formatColorWrite(parsed) : undefined
}
