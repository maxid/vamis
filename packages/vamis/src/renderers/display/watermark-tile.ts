export interface WatermarkTileOptions {
  text: string
  imageUrl?: string
  rotate: number
  fontSize: number
  color?: string
  fallbackColor: string
  opacity: number
  tileWidth: number
  tileHeight: number
  imageWidth: number
  imageHeight: number
}

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

function drawTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fontSize: number,
  color: string,
): void {
  const lines = String(text || '').split(/\r?\n/).filter((line) => line.length > 0).slice(0, 8)
  if (!lines.length) return
  const lineHeight = fontSize * 1.4
  const total = lineHeight * lines.length
  const startY = y - total / 2 + lineHeight / 2
  ctx.fillStyle = color
  ctx.font = `${fontSize}px system-ui, -apple-system, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  lines.forEach((line, index) => {
    ctx.fillText(line, x, startY + index * lineHeight)
  })
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined' || !url) {
      resolve(null)
      return
    }
    try {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = url
    } catch {
      resolve(null)
    }
  })
}

/**
 * 离屏 Canvas 生成水印平铺 `dataURL`（纯函数异步接口）：
 * - 无 `document` / 无 2D context / `toDataURL` 受限（如 SSR、happy-dom）时安全返回 `''`，不抛异常；
 * - 颜色支持任意浏览器可解析 CSS 色值（含 `var()` 计算后的 token 色值），不支持时回退 `fallbackColor`。
 */
export async function buildWatermarkTileDataUrl(raw: WatermarkTileOptions): Promise<string> {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return ''
  try {
    const width = Math.round(clampNumber(raw.tileWidth, 60, 1200, 200))
    const height = Math.round(clampNumber(raw.tileHeight, 40, 1200, 120))
    const fontSize = clampNumber(raw.fontSize, 8, 96, 14)
    const rotate = clampNumber(raw.rotate, -180, 180, -22)
    const opacity = clampNumber(raw.opacity, 0.01, 1, 0.15)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext ? canvas.getContext('2d') : null
    if (!ctx) return ''

    ctx.clearRect(0, 0, width, height)
    const pickColor = (candidate?: string): string => {
      const fallback = raw.fallbackColor || ''
      const test = candidate || fallback
      if (!test) return fallback
      ctx.fillStyle = 'black'
      const blackNorm = String(ctx.fillStyle)
      ctx.fillStyle = test
      const normalized = String(ctx.fillStyle)
      if (normalized === blackNorm) {
        const isBlackish = /#?0{3,6}|black|rgb\(0,\s*0,\s*0\)/i.test(test)
        if (!isBlackish) ctx.fillStyle = fallback || 'gray'
      }
      return String(ctx.fillStyle)
    }
    const color = pickColor(raw.color)

    ctx.save()
    ctx.globalAlpha = opacity
    ctx.translate(width / 2, height / 2)
    ctx.rotate((rotate * Math.PI) / 180)
    if (raw.imageUrl) {
      const img = await loadImage(raw.imageUrl)
      if (img) {
        const iw = clampNumber(raw.imageWidth, 16, width, 120)
        const ih = clampNumber(raw.imageHeight, 16, height, 60)
        ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih)
        if (raw.text) drawTextLines(ctx, raw.text, 0, ih / 2 + fontSize, fontSize, color)
      } else if (raw.text) {
        drawTextLines(ctx, raw.text, 0, 0, fontSize, color)
      }
    } else if (raw.text) {
      drawTextLines(ctx, raw.text, 0, 0, fontSize, color)
    }
    ctx.restore()

    const dataUrl = canvas.toDataURL('image/png')
    return dataUrl && dataUrl !== 'data:,' ? dataUrl : ''
  } catch {
    return ''
  }
}
