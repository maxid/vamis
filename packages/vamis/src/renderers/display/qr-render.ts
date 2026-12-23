/**
 * QR 渲染几何（对齐 Amis 6.13.0 QRCode → qrcode-react-next@1.0.0 的 SVG / Canvas 输出）。
 * 矩阵来自 qr-codegen（与 qrcode-react-next 内置 qrcodegen 同源）；码眼 / 码点 / logo 路径按原实现。
 */
import QrBundle from './qr-codegen'

type QrCodeClass = any
const qrgen = QrBundle as { QrCode: QrCodeClass; QrSegment: any }

const ECC_MAP: Record<string, any> = {
  L: qrgen.QrCode.Ecc.LOW,
  M: qrgen.QrCode.Ecc.MEDIUM,
  Q: qrgen.QrCode.Ecc.QUARTILE,
  H: qrgen.QrCode.Ecc.HIGH,
}

export interface QrConfig {
  level?: string
  minVersion?: number
  maxVersion?: number
  mask?: number
  boostLevel?: boolean
}

export interface QrLogoConfig {
  src: string
  width?: number | null
  height?: number | null
  x?: number | null
  y?: number | null
  excavate?: boolean
}

export interface QrStyleConfig {
  size?: number
  margin?: number
  color?: string
  bgColor?: string
  eyeType?: string
  eyeBorderColor?: string
  eyeBorderSize?: string
  eyeInnerColor?: string
  pointType?: string
  pointSize?: string
  pointSizeRandom?: boolean
}

export interface QrPathResult {
  points: string
  eyeBorder: string
  eyeInner: string
}

export interface QrLogoGeometry {
  src: string
  width: number | null
  height: number | null
  x: number
  y: number
  bg: { x: number; y: number; width: number; height: number }
}

export function generateQrModules(value: string, config: QrConfig = {}): boolean[][] {
  const { level = 'L', minVersion = 2, maxVersion, mask, boostLevel } = config
  const segments = qrgen.QrSegment.makeSegments(value)
  const ecc = ECC_MAP[String(level).toUpperCase()] || ECC_MAP.L
  const qr = qrgen.QrCode.encodeSegments(segments, ecc, minVersion, maxVersion, mask, boostLevel)
  const out: boolean[][] = []
  for (let y = 0; y < qr.size; y++) {
    const row: boolean[] = []
    for (let x = 0; x < qr.size; x++) row.push(!!qr.getModule(x, y))
    out.push(row)
  }
  return out
}

export function toFixedNumber(value: number, digits = 2): number {
  return Number(value.toFixed(digits))
}

export function isQrCodeEye(modules: boolean[][], x: number, y: number): boolean {
  const n = modules.length
  const t = 8
  return (x < t && y < t) || (x < t && y > n - t) || (x > n - t && y < t)
}

export function getEyeSizeAndPositions(size: number, dotSize: number, margin: number) {
  const eyeSize = dotSize * 7
  return {
    eyeSize,
    positions: [
      { x: margin, y: margin },
      { x: margin, y: size - eyeSize - margin },
      { x: size - eyeSize - margin, y: margin },
    ],
  }
}

/* ---- utils/svgPath.js ---- */
export function createCirclePath(x: number, y: number, r: number): string {
  r = toFixedNumber(r)
  return `M ${toFixedNumber(x - r)}, ${toFixedNumber(y)} a ${r},${r} 0 1,0 ${2 * r},0 a ${r},${r} 0 1,0 ${-2 * r},0`
}

export function createSquarePath(x: number, y: number, r: number): string {
  x = toFixedNumber(x)
  y = toFixedNumber(y)
  const right = toFixedNumber(x + r)
  const bottom = toFixedNumber(y + r)
  return `M ${x}, ${y} L ${right}, ${y} L ${right}, ${bottom} L ${x}, ${bottom} Z `
}

export function createSquareBorderPath(x: number, y: number, size: number, thickness: number): string {
  x = toFixedNumber(x)
  y = toFixedNumber(y)
  const innerLeft = toFixedNumber(x + thickness)
  const innerTop = toFixedNumber(y + thickness)
  const innerRight = toFixedNumber(x + size - thickness)
  const innerBottom = toFixedNumber(y + size - thickness)
  const right = toFixedNumber(x + size)
  const bottom = toFixedNumber(y + size)
  return `M${innerLeft} ${y}L${right} ${y}L${right} ${bottom}L${x} ${bottom}L${x} ${y}L${innerLeft} ${y}L${innerLeft} ${innerBottom}L${innerRight} ${innerBottom}L${innerRight} ${innerTop}L${innerLeft} ${innerTop}Z `
}

export function createRoundedSquareBorderPath(
  x: number,
  y: number,
  size: number,
  thickness: number,
  radius: number,
): string {
  x = toFixedNumber(x)
  y = toFixedNumber(y)
  radius = toFixedNumber(radius)
  thickness = toFixedNumber(thickness)
  const u = toFixedNumber(x + thickness)
  const d = toFixedNumber(x + size - thickness)
  const c = toFixedNumber(y + thickness)
  const F = toFixedNumber(y + size - thickness)
  const m = toFixedNumber(x + radius)
  const b = toFixedNumber(y + radius)
  const a = toFixedNumber(x + size - radius)
  const N = toFixedNumber(y + size - radius)
  const xx = toFixedNumber(x + size)
  const yy = toFixedNumber(y + size)
  const i = toFixedNumber(radius - thickness / 2)
  const S = toFixedNumber(m + i)
  const L = toFixedNumber(b + i)
  const R = toFixedNumber(a - i)
  const B = toFixedNumber(N - i)
  const A = toFixedNumber(u + i)
  return (
    `M${u} ${y}L${d} ${y}A${radius} ${radius} 0 0 1 ${xx} ${c}L${xx} ${F}A${radius} ${radius} 0 0 1 ${d} ${yy}` +
    `L${u} ${yy}A${radius} ${radius} 0 0 1 ${x} ${F}L${x} ${c}A${radius} ${radius} 0 0 1 ${u} ${y}L${u} ${y}L${A} ${N}` +
    `L${R} ${N}A${i} ${i} 0 0 0 ${a} ${B}L${a} ${L}A${i} ${i} 0 0 0 ${R} ${b}L${S} ${b}` +
    `A${i} ${i} 0 0 0 ${m} ${L}L${m} ${B}A${i} ${i} 0 0 0 ${S} ${N}L${A} ${N}Z`
  )
}

export function createRingPath(x: number, y: number, r: number, thickness: number): string {
  const o = toFixedNumber(r)
  const inner = toFixedNumber(r - thickness)
  x = toFixedNumber(x)
  y = toFixedNumber(y)
  const top = toFixedNumber(y - o)
  const topIn = toFixedNumber(y - inner)
  const bottom = toFixedNumber(y + o)
  const bottomIn = toFixedNumber(y + inner)
  return `M${x},${top} A${o},${o} 0 1,1 ${x},${bottom} A${o},${o} 0 1,1 ${x},${top} M${x},${topIn} A${inner},${inner} 0 1,0 ${x},${bottomIn} A${inner},${inner} 0 1,0 ${x},${topIn} Z`
}

const BORDER_SCALE: Record<string, number> = { default: 1, sm: 0.8, xs: 0.5 }

function eyePaths(
  style: string,
  params: { size: number; dotSize: number; borderSize: number; x: number; y: number },
): { eyeBorder: string; eyeInner: string } {
  const { size, dotSize, borderSize, x, y } = params
  if (style === 'circle') {
    return {
      eyeBorder: createRingPath(x + size / 2, y + size / 2, size / 2, dotSize * borderSize),
      eyeInner: createCirclePath(x + size / 2, y + size / 2, size / 2 - dotSize * 2),
    }
  }
  if (style === 'rounded') {
    return {
      eyeBorder: createRoundedSquareBorderPath(x, y, size, dotSize * borderSize, dotSize * 2),
      eyeInner: createCirclePath(x + size / 2, y + size / 2, size / 2 - dotSize * 2),
    }
  }
  return {
    eyeBorder: createSquareBorderPath(x, y, size, dotSize * borderSize),
    eyeInner: createSquarePath(x + dotSize * 2, y + dotSize * 2, size - dotSize * 4),
  }
}

export function generateQrPath(params: {
  modules: boolean[][]
  size: number
  dotSize: number
  margin?: number
  eyeType?: string
  eyeBorderSize?: string
  pointType?: string
  pointSize?: string
  customSize?: number[][]
}): QrPathResult {
  const {
    modules,
    size,
    dotSize,
    margin = 0,
    eyeType = 'default',
    eyeBorderSize = 'default',
    pointType = 'default',
    pointSize = 'default',
    customSize,
  } = params
  const pointScale = BORDER_SCALE[pointSize] ?? 1
  const borderScale = BORDER_SCALE[eyeBorderSize] ?? 1
  let points = ''
  for (let y = 0; y < modules.length; y++) {
    for (let x = 0; x < modules.length; x++) {
      if (!modules[y][x] || isQrCodeEye(modules, x, y)) continue
      const scale = (customSize?.[y]?.[x] || 1) * pointScale
      if (pointType === 'circle') {
        const radius = (dotSize / 2) * scale
        const cx = x * dotSize + (dotSize - radius * 2) / 2 + radius + margin
        const cy = y * dotSize + (dotSize - radius * 2) / 2 + radius + margin
        points += createCirclePath(cx, cy, radius)
      } else {
        const dot = dotSize * scale
        points += createSquarePath(x * dotSize + (dotSize - dot) / 2 + margin, y * dotSize + (dotSize - dot) / 2 + margin, dot)
      }
    }
  }
  const { eyeSize, positions } = getEyeSizeAndPositions(size, dotSize, margin)
  let eyeBorder = ''
  let eyeInner = ''
  for (const pos of positions) {
    const res = eyePaths(eyeType, { size: eyeSize, dotSize, borderSize: borderScale, x: pos.x, y: pos.y })
    eyeBorder += res.eyeBorder
    eyeInner += res.eyeInner
  }
  return { points, eyeBorder, eyeInner }
}

export function computeQrRender(params: {
  value: string
  config?: QrConfig
  styleConfig?: QrStyleConfig
  logoConfig?: QrLogoConfig
}): {
  modules: boolean[][]
  path: QrPathResult
  dotSize: number
  logo?: QrLogoGeometry
  size: number
  margin: number
  customSize?: number[][]
} | null {
  const { value, config = {}, styleConfig = {}, logoConfig } = params
  const {
    size = 128,
    margin = 0,
    eyeType,
    eyeBorderSize,
    pointType,
    pointSize,
    pointSizeRandom,
  } = styleConfig
  let modules: boolean[][]
  try {
    modules = generateQrModules(value, config)
  } catch {
    return null
  }
  const dotSize = toFixedNumber((size - margin * 2) / modules.length)
  let customSize: number[][] | undefined
  if (pointSizeRandom) {
    customSize = modules.map((row) => row.map(() => (Math.random() < 0.5 ? 1 : 0.8)))
  }
  const path = generateQrPath({
    modules,
    size,
    dotSize,
    margin,
    eyeType,
    eyeBorderSize,
    pointType,
    pointSize,
    customSize,
  })
  let logo: QrLogoGeometry | undefined
  if (logoConfig) {
    const t = size - margin * 2
    const defaultWidth = t / 5
    const defaultHeight = t / 5
    const width = logoConfig.width !== undefined ? logoConfig.width : defaultWidth
    const height = logoConfig.height !== undefined ? logoConfig.height : defaultHeight
    const x = (
      logoConfig.x !== undefined ? logoConfig.x : t / 2 - (width as number) / 2 + margin
    ) as number
    const y = (
      logoConfig.y !== undefined ? logoConfig.y : t / 2 - (height as number) / 2 + margin
    ) as number
    const count = modules.length
    const positions = Array.from({ length: count }, (_, i) => i * dotSize + margin)
    const findHull = (coord: number, fallback: number) => {
      const idx = positions.findIndex((d) => d > coord)
      const found = positions[idx - 2]
      const subtract = found !== undefined ? found - 0.5 : undefined
      return Number.isFinite(subtract as number) && subtract !== 0 ? (subtract as number) : fallback
    }
    const bgX = findHull(x, x)
    const bgY = findHull(y, y)
    const bgWidth = (width as number) + (x - bgX) * 2
    const bgHeight = (height as number) + (y - bgY) * 2
    logo = {
      src: logoConfig.src,
      width,
      height,
      x: x as number,
      y: y as number,
      bg: { x: bgX, y: bgY, width: bgWidth, height: bgHeight },
    }
  }
  return { modules, path, dotSize, logo, size, margin, customSize }
}
