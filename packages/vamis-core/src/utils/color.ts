import type { PlainObject } from '../types'

/** InputColor 的格式转换。对齐 Amis ColorPicker：hex / hexa / rgb / rgba / hsl。 */

export interface RgbaColor {
  r: number
  g: number
  b: number
  a: number
}

export const INPUT_COLOR_PRESETS = [
  '#D0021B',
  '#F5A623',
  '#F8E71C',
  '#8B572A',
  '#7ED321',
  '#417505',
  '#BD10E0',
  '#9013FE',
  '#4A90E2',
  '#50E3C2',
  '#B8E986',
  '#000000',
  '#4A4A4A',
  '#9B9B9B',
  '#FFFFFF',
]

export function colorFormatOf(schema: PlainObject = {}): string {
  const format = schema.format != null ? String(schema.format) : 'hex'
  return format === 'hls' ? 'hsl' : format
}

export function colorAllowsAlpha(format: string): boolean {
  return format === 'rgba' || format === 'hexa' || format === 'hsla'
}

export function parseColor(input: string): RgbaColor | null {
  const text = input.trim()
  const hex = text.match(/^#([0-9a-f]{3,8})$/i)
  if (hex) return parseHex(hex[1])
  const rgb = text.match(/^rgba?\(([^)]+)\)$/i)
  if (rgb) return parseRgb(rgb[1])
  const hsl = text.match(/^hsla?\(([^)]+)\)$/i)
  if (hsl) return parseHsl(hsl[1])
  return null
}

export function formatColor(color: RgbaColor, format: string): string {
  const r = clampByte(color.r)
  const g = clampByte(color.g)
  const b = clampByte(color.b)
  const a = clampUnit(color.a)
  if (format === 'rgba') return `rgba(${r}, ${g}, ${b}, ${trimAlpha(a)})`
  if (format === 'rgb') return `rgb(${r}, ${g}, ${b})`
  if (format === 'hexa') return rgbaToHex(r, g, b, a)
  if (format === 'hsl' || format === 'hsla') {
    const { h, s, l } = rgbToHsl(r, g, b)
    return format === 'hsla'
      ? `hsla(${h}, ${s}%, ${l}%, ${trimAlpha(a)})`
      : `hsl(${h}, ${s}%, ${l}%)`
  }
  return rgbToHex(r, g, b)
}

export function rgbToHsv(color: RgbaColor): { h: number; s: number; v: number } {
  const r = clampByte(color.r) / 255
  const g = clampByte(color.g) / 255
  const b = clampByte(color.b) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h = Math.round(h * 60)
    if (h < 0) h += 360
  }
  return { h, s: max ? d / max : 0, v: max }
}

export function hsvToRgb(h: number, s: number, v: number, a = 1): RgbaColor {
  const c = v * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = v - c
  let r = 0
  let g = 0
  let b = 0
  if (h < 60) [r, g, b] = [c, x, 0]
  else if (h < 120) [r, g, b] = [x, c, 0]
  else if (h < 180) [r, g, b] = [0, c, x]
  else if (h < 240) [r, g, b] = [0, x, c]
  else if (h < 300) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
    a: clampUnit(a),
  }
}

function parseHex(body: string): RgbaColor | null {
  const text = body.length === 3 || body.length === 4
    ? body.split('').map((ch) => ch + ch).join('')
    : body
  if (text.length !== 6 && text.length !== 8) return null
  const r = Number.parseInt(text.slice(0, 2), 16)
  const g = Number.parseInt(text.slice(2, 4), 16)
  const b = Number.parseInt(text.slice(4, 6), 16)
  const a = text.length === 8 ? Number.parseInt(text.slice(6, 8), 16) / 255 : 1
  if ([r, g, b].some((n) => Number.isNaN(n))) return null
  return { r, g, b, a }
}

function parseRgb(body: string): RgbaColor | null {
  const parts = body.split(',').map((part) => part.trim())
  if (parts.length < 3) return null
  const r = Number(parts[0])
  const g = Number(parts[1])
  const b = Number(parts[2])
  const a = parts[3] != null ? Number(parts[3]) : 1
  if ([r, g, b, a].some((n) => Number.isNaN(n))) return null
  return { r, g, b, a: clampUnit(a) }
}

function parseHsl(body: string): RgbaColor | null {
  const parts = body.split(',').map((part) => part.trim())
  if (parts.length < 3) return null
  const h = Number(parts[0])
  const s = Number(parts[1].replace('%', ''))
  const l = Number(parts[2].replace('%', ''))
  const a = parts[3] != null ? Number(parts[3]) : 1
  if ([h, s, l, a].some((n) => Number.isNaN(n))) return null
  const color = hslToRgb(h, s, l)
  return { ...color, a: clampUnit(a) }
}

function hslToRgb(h: number, s: number, l: number): RgbaColor {
  const sat = s / 100
  const lig = l / 100
  const c = (1 - Math.abs(2 * lig - 1)) * sat
  const hp = h / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  const m = lig - c / 2
  let r = 0
  let g = 0
  let b = 0
  if (hp < 1) [r, g, b] = [c, x, 0]
  else if (hp < 2) [r, g, b] = [x, c, 0]
  else if (hp < 3) [r, g, b] = [0, c, x]
  else if (hp < 4) [r, g, b] = [0, x, c]
  else if (hp < 5) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255), a: 1 }
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  const d = max - min
  if (!d) return { h: 0, s: 0, l: Math.round(l * 100) }
  const s = d / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (max === rn) h = ((gn - bn) / d) % 6
  else if (max === gn) h = (bn - rn) / d + 2
  else h = (rn - gn) / d + 4
  h = Math.round(h * 60)
  if (h < 0) h += 360
  return { h, s: Math.round(s * 100), l: Math.round(l * 100) }
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

function rgbaToHex(r: number, g: number, b: number, a: number): string {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}${toHex(Math.round(clampUnit(a) * 255))}`.toUpperCase()
}

function toHex(n: number): string {
  return clampByte(n).toString(16).padStart(2, '0')
}

function trimAlpha(a: number): string {
  return String(Math.round(a * 100) / 100)
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)))
}

function clampUnit(n: number): number {
  return Math.max(0, Math.min(1, n))
}
