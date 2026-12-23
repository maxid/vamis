/** Code 128B / Code 39 SVG barcode encoders. */

const C128 = [
  '11011001100',
  '11001101100',
  '11001100110',
  '10010011000',
  '10010001100',
  '10001001100',
  '10011001000',
  '10011000100',
  '10001100100',
  '11001001000',
  '11001000100',
  '11000100100',
  '10110011100',
  '10011011100',
  '10011001110',
  '10111001100',
  '10011101100',
  '10011100110',
  '11001110010',
  '11001011100',
  '11001001110',
  '11011100100',
  '11001110100',
  '11101101110',
  '11101001100',
  '11100101100',
  '11100100110',
  '11101100100',
  '11100110100',
  '11100110010',
  '11011011000',
  '11011000110',
  '11000110110',
  '10100011000',
  '10001011000',
  '10001000110',
  '10110001000',
  '10001101000',
  '10001100010',
  '11010001000',
  '11000101000',
  '11000100010',
  '10110111000',
  '10110001110',
  '10001101110',
  '10111011000',
  '10111000110',
  '10001110110',
  '11101110110',
  '11010001110',
  '11000101110',
  '11011101000',
  '11011100010',
  '11011101110',
  '11101011000',
  '11101000110',
  '11100010110',
  '11101101000',
  '11101100010',
  '11100011010',
  '11101111010',
  '11001000010',
  '11110001010',
  '10100110000',
  '10100001100',
  '10010110000',
  '10010000110',
  '10000101100',
  '10000100110',
  '10110010000',
  '10110000100',
  '10011010000',
  '10011000010',
  '10000110100',
  '10000110010',
  '11000010010',
  '11001010000',
  '11110111010',
  '11000010100',
  '10001111010',
  '10100111100',
  '10010111100',
  '10010011110',
  '10111100100',
  '10011110100',
  '10011110010',
  '11110100100',
  '11110010100',
  '11110010010',
  '11011011110',
  '11011110110',
  '11110110110',
  '10101111000',
  '10100011110',
  '10001011110',
  '10111101000',
  '10111100010',
  '11110101000',
  '11110100010',
  '10111011110',
  '10111101110',
  '11101011110',
  '11110101110',
  '11010000100',
  '11010010000',
  '11010011100',
  '1100011101011',
]

const C39: Record<string, string> = {
  '0': 'nnnwwnwnn',
  '1': 'wnnwnnnnw',
  '2': 'nnwwnnnnw',
  '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn',
  '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn',
  '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw',
  B: 'nnwnnwnnw',
  C: 'wnwnnwnnn',
  D: 'nnnnwwnnw',
  E: 'wnnnwwnnn',
  F: 'nnwnwwnnn',
  G: 'nnnnnwwnw',
  H: 'wnnnnwwnn',
  I: 'nnwnnwwnn',
  J: 'nnnnwwwnn',
  K: 'wnnnnnnww',
  L: 'nnwnnnnww',
  M: 'wnwnnnnwn',
  N: 'nnnnwnnww',
  O: 'wnnnwnnwn',
  P: 'nnwnwnnwn',
  Q: 'nnnnnnwww',
  R: 'wnnnnnwwn',
  S: 'nnwnnnwwn',
  T: 'nnnnwnwwn',
  U: 'wwnnnnnnw',
  V: 'nwwnnnnnw',
  W: 'wwwnnnnnn',
  X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw',
  '.': 'wwnnnnwnn',
  ' ': 'nwwnnnwnn',
  $: 'nwnwnwnnn',
  '/': 'nwnwnnnwn',
  '+': 'nwnnnwnwn',
  '%': 'nnnwnwnwn',
  '*': 'nwnnwnwnn',
}

export type BarcodeOptions = {
  format?: string
  width?: number | string
  height?: number | string
  lineColor?: string
  background?: string
  displayValue?: boolean | string
  fontSize?: number | string
  textMargin?: number | string
  margin?: number | string
  marginTop?: number | string
  marginBottom?: number | string
  marginLeft?: number | string
  marginRight?: number | string
  font?: string
  textAlign?: string
  textPosition?: string
  fontOptions?: string
  text?: string
  [key: string]: unknown
}

export type BarcodeSvg = {
  svg: string
  width: number
  height: number
  src: string
  error?: string
}

function escapeXml(value: string) {
  return value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] || ch)
}

function toInt(value: unknown, fallback: number): number {
  if (value === undefined || value === null || value === '') return fallback
  const n = parseInt(String(value), 10)
  return Number.isFinite(n) ? n : fallback
}

function toBool(value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value === 'string') return value !== 'false' && value !== '0'
  return value !== false
}

function measureText(text: string, fontSize: number, font: string, fontOptions: string): number {
  try {
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (ctx && typeof ctx.measureText === 'function') {
        ctx.font = `${fontOptions} ${fontSize}px ${font}`
        const result = ctx.measureText(text)
        if (result && typeof result.width === 'number' && result.width > 0) return result.width
      }
    }
  } catch {
    /* fall through */
  }
  return text.length * fontSize * 0.6
}

function encodeCode128(text: string) {
  const START_B = 104
  const STOP = 106
  const codes: number[] = [START_B]
  for (const ch of text) {
    const code = ch.charCodeAt(0) - 32
    if (code < 0 || code > 95) return null
    codes.push(code)
  }
  let sum = START_B
  codes.slice(1).forEach((code, i) => {
    sum += code * (i + 1)
  })
  codes.push(sum % 103, STOP)
  return codes.map((c) => C128[c]).join('')
}

function encodeCode128C(text: string) {
  const START_C = 105
  const STOP = 106
  if (!/^\d+$/.test(text) || text.length % 2 !== 0) return null
  const codes: number[] = [START_C]
  for (let i = 0; i < text.length; i += 2) codes.push(Number(text.slice(i, i + 2)))
  let sum = START_C
  codes.slice(1).forEach((code, i) => {
    sum += code * (i + 1)
  })
  codes.push(sum % 103, STOP)
  return codes.map((c) => C128[c]).join('')
}

function encodeCode39(text: string) {
  const body = `*${text.toUpperCase()}*`
  const parts: string[] = []
  for (const ch of body) {
    const pat = C39[ch]
    if (!pat) return null
    let bits = ''
    for (let i = 0; i < pat.length; i++) {
      const wide = pat[i] === 'w'
      const bar = i % 2 === 0
      bits += (bar ? '1' : '0').repeat(wide ? 3 : 1)
    }
    parts.push(bits)
  }
  return parts.join('0')
}

function encodePharmacode(text: string) {
  const n = parseInt(text, 10)
  if (!Number.isFinite(n) || n < 3 || n > 131070) return null
  let z = n
  let result = ''
  while (z !== 0) {
    if (z % 2 === 0) {
      result = '11100' + result
      z = (z - 2) / 2
    } else {
      result = '100' + result
      z = (z - 1) / 2
    }
  }
  return result.slice(0, -2)
}

function patternFor(text: string, formatRaw: string): string | null {
  const format = String(formatRaw || 'auto').toUpperCase().replace(/[-_]/g, '')
  if (format === 'AUTO' || format === 'CODE128' || format === '') {
    if (/^\d+$/.test(text) && text.length % 2 === 0 && text.length >= 2) {
      const c = encodeCode128C(text)
      if (c) return c
    }
    return encodeCode128(text)
  }
  if (format === 'CODE39') return encodeCode39(text)
  if (format === 'PHARMACODE') return encodePharmacode(text)
  return encodeCode128(text)
}

function dataUrlForSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** 对齐 Amis BarCode → JsBarcode 默认值 + SVG 几何（margin / height / fontSize / textMargin）。 */
export function encodeBarcode(text: string, options: BarcodeOptions = {}): BarcodeSvg | null {
  if (!text) return null
  const pattern = patternFor(text, options.format || 'auto')
  if (!pattern) return null
  const widthUnit = toInt(options.width, 2)
  const barHeight = toInt(options.height, 100)
  const displayValue = toBool(options.displayValue, true)
  const fontSize = toInt(options.fontSize, 20)
  const textMargin = toInt(options.textMargin, 2)
  const margin = toInt(options.margin, 10)
  const marginTop = toInt(options.marginTop, margin)
  const marginBottom = toInt(options.marginBottom, margin)
  const marginLeft = toInt(options.marginLeft, margin)
  const marginRight = toInt(options.marginRight, margin)
  const lineColor = options.lineColor ? String(options.lineColor) : '#000000'
  const background = options.background ? String(options.background) : '#ffffff'
  const font = options.font ? String(options.font) : 'monospace'
  const fontOptions = options.fontOptions ? String(options.fontOptions) : ''
  const textAlign = options.textAlign ? String(options.textAlign) : 'center'
  const textPosition = options.textPosition === 'top' ? 'top' : 'bottom'
  const shownText = displayValue ? (options.text !== undefined ? String(options.text) : text) : ''

  const barcodeWidth = pattern.length * widthUnit
  let textWidth = 0
  if (displayValue && shownText) textWidth = measureText(shownText, fontSize, font, fontOptions)
  let barcodePadding = 0
  if (displayValue && barcodeWidth < textWidth) {
    if (textAlign === 'center') barcodePadding = Math.floor((textWidth - barcodeWidth) / 2)
    else if (textAlign === 'right') barcodePadding = Math.floor(textWidth - barcodeWidth)
  }
  const encodingWidth = Math.ceil(Math.max(textWidth, barcodeWidth))
  const showTextHeight = displayValue && shownText.length > 0 ? fontSize + textMargin : 0
  const height = barHeight + showTextHeight + marginTop + marginBottom
  const width = encodingWidth + marginLeft + marginRight

  const bars: string[] = []
  let run = 0
  let start = 0
  for (let i = 0; i <= pattern.length; i++) {
    if (i < pattern.length && pattern[i] === '1') {
      if (run === 0) start = i
      run++
    } else if (run > 0) {
      const x = start * widthUnit + barcodePadding
      bars.push(`<rect x="${x}" y="${textPosition === 'top' ? fontSize + textMargin : 0}" width="${run * widthUnit}" height="${barHeight}"></rect>`)
      run = 0
    }
  }

  let textEl = ''
  if (displayValue && shownText) {
    let x: number
    let anchor: string
    if (textAlign === 'left' || barcodePadding > 0) {
      x = 0
      anchor = 'start'
    } else if (textAlign === 'right') {
      x = encodingWidth - 1
      anchor = 'end'
    } else {
      x = encodingWidth / 2
      anchor = 'middle'
    }
    const y = textPosition === 'top' ? fontSize - textMargin : barHeight + textMargin + fontSize
    const weight = fontOptions.includes('bold') ? ' font-weight="bold"' : ''
    const style = fontOptions.includes('italic') ? ' font-style="italic"' : ''
    textEl = `<text font-family="${escapeXml(font)}" font-size="${fontSize}"${weight}${style} text-anchor="${anchor}" x="${x}" y="${y}">${escapeXml(shownText)}</text>`
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}px" height="${height}px" x="0px" y="0px" viewBox="0 0 ${width} ${height}" version="1.1">` +
    (background ? `<rect x="0" y="0" width="${width}" height="${height}" fill="${escapeXml(background)}"></rect>` : '') +
    `<g transform="translate(${marginLeft}, ${marginTop})" fill="${escapeXml(lineColor)}">${bars.join('')}${textEl}</g></svg>`
  return { svg, width, height, src: dataUrlForSvg(svg) }
}
