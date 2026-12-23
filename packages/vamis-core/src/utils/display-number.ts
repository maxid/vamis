/**
 * NumberField 展示计算（对齐 Amis 6.13.0 `Number.tsx`）：
 * unitOptions 后缀剥离、percent 小数位、precision 精度、kilobitSeparator 千分位、prefix/affix/suffix。
 */
import { normalizeOptions } from './options'
import { numberFormatter } from './input-number'

export interface NumberDisplayOptions {
  precision?: unknown
  prefix?: unknown
  suffix?: unknown
  affix?: unknown
  percent?: unknown
  kilobitSeparator?: unknown
  unitOptions?: unknown
  placeholder?: unknown
}

export interface NumberDisplayResult {
  kind: 'placeholder' | 'invalid' | 'value'
  text: string
  prefix: string
  suffix: string
}

/** 十进制字符串展开：对齐 num2str，避免 toExponential 给 1e-7 这类值截断。 */
export function expandNumberString(input: number | string): string {
  const raw = typeof input === 'number' ? String(input) : String(input).trim()
  if (/[eE]/.test(raw)) {
    const n = Number(raw)
    if (!Number.isFinite(n)) return raw
    return expandExponential(raw)
  }
  return raw
}

function expandExponential(raw: string): string {
  const match = /^([+-])?(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/.exec(raw)
  if (!match) return raw
  const sign = match[1] || ''
  const intPart = match[2]
  const fracPart = match[3] || ''
  const exp = Number(match[4])
  const digits = intPart + fracPart
  const point = intPart.length + exp
  let out: string
  if (point <= 0) out = `0.${'0'.repeat(-point)}${digits}`
  else if (point >= digits.length) out = `${digits}${'0'.repeat(point - digits.length)}`
  else out = `${digits.slice(0, point)}.${digits.slice(point)}`
  return `${sign}${out}`
}

/** mini-decimal toFixed 的 round-half-up 十进制实现。 */
export function decimalToFixed(value: number, precision: number): string {
  const places = Math.max(0, Math.trunc(precision) || 0)
  const text = expandNumberString(value)
  if (!/^[+-]?\d+(\.\d+)?$/.test(text)) return text
  const negative = text.startsWith('-')
  const unsigned = text.replace(/^[+-]/, '')
  const [intPartRaw = '0', fracRaw = ''] = unsigned.split('.')
  const intPart = intPartRaw.replace(/^0+(?=\d)/, '') || '0'
  if (fracRaw.length <= places) {
    const frac = fracRaw.padEnd(places, '0')
    return `${negative && (intPart !== '0' || /[1-9]/.test(frac)) ? '-' : ''}${intPart}${places ? `.${frac}` : ''}`
  }
  const keep = fracRaw.slice(0, places)
  const next = fracRaw.charCodeAt(places) - 48
  let digits = BigInt(intPart + keep)
  if (next >= 5) digits += 1n
  let out = digits.toString().padStart(places + 1, '0')
  if (places > 0) out = `${out.slice(0, -places)}.${out.slice(-places)}`
  return `${negative && digits !== 0n ? '-' : ''}${out}`
}

export function numberDisplay(value: unknown, options: NumberDisplayOptions = {}): NumberDisplayResult {
  const placeholderRaw = options.placeholder
  const placeholder = placeholderRaw !== undefined ? String(placeholderRaw) : '-'
  const empty = (): NumberDisplayResult => ({
    kind: placeholder ? 'placeholder' : 'invalid',
    text: placeholder || '数字无效',
    prefix: '',
    suffix: '',
  })
  const prefix = options.prefix != null ? String(options.prefix) : ''
  const suffixValue = options.affix != null ? options.affix : options.suffix
  const suffix = suffixValue != null ? String(suffixValue) : ''
  if (typeof value !== 'number' && typeof value !== 'string') return empty()

  let current: string | number = value
  let unit = ''
  if (typeof current === 'string' && options.unitOptions && String(options.unitOptions).length && (Array.isArray(options.unitOptions) || typeof options.unitOptions === 'object' || typeof options.unitOptions === 'string')) {
    const units = normalizeOptions(options.unitOptions).map((item) => String(item.value))
    unit = units.find((item) => item && String(current).endsWith(item)) || ''
    if (unit) current = String(current).replace(unit, '')
  }

  const precision = options.precision
  const hasPrecision = typeof precision === 'number' && Number.isFinite(precision) && precision > 0
  if (typeof current === 'string' && precision) current = parseFloat(current)

  const numeric = Number(current)
  if (Number.isNaN(numeric) || (typeof current === 'string' && current.trim() === '' && false)) {
    return { kind: 'invalid', text: '数字无效', prefix: '', suffix: '' }
  }

  let text: string
  if (options.percent) {
    const base = parseFloat(String(current)) || 0
    const decimals = typeof options.percent === 'number' ? options.percent : 0
    const whole = base * 100
    const multiplier = Math.pow(10, decimals)
    text = `${(Math.round(whole * multiplier) / multiplier).toFixed(decimals)}%`
  } else {
    let display: string | number = current
    if (typeof current === 'number' && hasPrecision) {
      display = decimalToFixed(current, Number(precision))
    }
    if (options.kilobitSeparator !== false) {
      display = numberFormatter(display, hasPrecision ? Number(precision) : undefined)
    }
    text = String(display)
  }
  return { kind: 'value', text, prefix, suffix: `${unit}${suffix}` }
}
