/**
 * Shape 路径生成器。
 * 搬运自 Amis 6.13.0 `amis-ui/src/components/Shape.tsx` + `utils/vectorComputed.ts`
 * （200×200 viewBox，radius 1–10 → radius×10；圆角点按向量夹角裁剪）。
 */

export const SHAPE_TYPES = [
  'square',
  'triangle',
  'right-triangle',
  'rectangle',
  'convex-arc-rectangle',
  'concave-arc-rectangle',
  'double-convex-arc-rectangle',
  'double-concave-arc-rectangle',
  'barrel-rectangle',
  'rhombus',
  'parallelogram',
  'rectangle-1',
  'rectangle-2',
  'rectangle-3',
  'pentagon',
  'hexagon',
  'octagon',
  'hexagon-star',
  'star',
  'heart',
  'circle',
  'arrow',
  'leaf',
] as const

export type ShapeType = (typeof SHAPE_TYPES)[number] | 'custom'
export type ShapeStrokeType = 'line' | 'dash' | 'dot'

type Point = [number, number]

export function vectorLength(v: number[]): number {
  return Math.sqrt(v.reduce((sum, cur) => sum + cur ** 2, 0))
}

export function dotProduct(v1: number[], v2: number[]): number {
  return v1.reduce((sum, cur, index) => sum + cur * v2[index], 0)
}

export function vectorAngle(v1: number[], v2: number[]): number {
  return Math.acos(dotProduct(v1, v2) / (vectorLength(v1) * vectorLength(v2)))
}

export function computeSideLength(side: number, angle: number): number {
  return side / Math.tan(angle)
}

export function radiusPoint([startX, startY]: number[], [endX, endY]: number[], distance: number) {
  const dx = endX - startX
  const dy = endY - startY
  const totalDistance = Math.sqrt(dx * dx + dy * dy)
  if (distance > totalDistance / 2) distance = totalDistance / 2
  const ratio = distance / totalDistance
  return [startX + dx * ratio, startY + dy * ratio]
}

export function radiusStartEndPoint(v1: number[], v2: number[], radius: number) {
  const angle = vectorAngle([v1[2] - v1[0], v1[3] - v1[1]], [v2[2] - v2[0], v2[3] - v2[1]])
  const sweepFlag = (v1[2] - v1[0]) * (v2[3] - v1[1]) - (v1[3] - v1[1]) * (v2[2] - v1[0]) < 0 ? 1 : 0
  const maxLength = Math.min(
    vectorLength([v1[2] - v1[0], v1[3] - v1[1]]) / 2,
    vectorLength([v2[2] - v1[0], v2[3] - v1[1]]) / 2,
  )
  const maxRadius = Math.min(radius, maxLength * Math.tan(angle / 2))
  const distance = computeSideLength(maxRadius, angle / 2)
  const [startX, startY] = radiusPoint([v1[0], v1[1]], [v1[2], v1[3]], distance)
  const [endX, endY] = radiusPoint([v2[0], v2[1]], [v2[2], v2[3]], distance)
  return { start: [startX, startY], end: [endX, endY], radius: maxRadius, sweepFlag }
}

class SvgPathGenerator {
  constructor(readonly size: number) {}

  toRadians(degrees: number) {
    return degrees * (Math.PI / 180)
  }

  radiusPath(
    radius: number,
    [endX1, endY1]: Point,
    [startX, startY]: Point,
    [endX2, endY2]: Point,
  ) {
    let flag = true
    if (radius < 0) {
      radius = radius * -1
      flag = false
    }
    const { start, end, radius: mxRadius, sweepFlag } = radiusStartEndPoint(
      [startX, startY, endX1, endY1],
      [startX, startY, endX2, endY2],
      radius,
    )
    return [
      `${start[0]},${start[1]}`,
      `${mxRadius} ${mxRadius} ${0} ${0} ${flag ? sweepFlag : sweepFlag ^ 1}
       ${end[0]},${end[1]}`,
    ]
  }

  addRoundCornersToPath(points: Point[], radius: number): string[] {
    const newPath: string[] = []
    for (let i = 0; i < points.length; i++) {
      const nextItem = points[i + 1] || points[0]
      const preItem = points[i - 1] || points[points.length - 1]
      const [startX, startY] = points[i]
      const [endX1, endY1] = nextItem
      const [endX2, endY2] = preItem
      if (!radius) {
        newPath.push(`${i === 0 ? 'M' : 'L'}${startX},${startY}`)
        continue
      }
      const [start, A] = this.radiusPath(radius, [endX2, endY2], [startX, startY], [endX1, endY1])
      newPath.push(`${i === 0 ? 'M' : 'L'}${start}`, `A${A}`)
    }
    newPath.push('Z')
    return newPath
  }

  squares(radius: number): string[][] {
    const S = this.size
    return [this.addRoundCornersToPath([[0, 0], [S, 0], [S, S], [0, S]], radius)]
  }

  triangle(radius: number): string[][] {
    const S = this.size
    const height = Math.sin(this.toRadians(60)) * S
    const maxRadius = Math.min(radius, height / 3) || 0
    const dy = (S - height - maxRadius) / 2
    return [this.addRoundCornersToPath([[0, height + dy], [S / 2, dy], [S, height + dy]], radius)]
  }

  rightTriangle(radius: number): string[][] {
    return [this.addRoundCornersToPath([[0, 0], [200, 200], [0, 200]], radius)]
  }

  rectangle(radius: number): string[][] {
    const S = this.size
    return [this.addRoundCornersToPath([[0, S / 4], [S, S / 4], [S, (S / 4) * 3], [0, (S / 4) * 3]], radius)]
  }

  convexArcRectangle(radius: number): string[][] {
    const S = this.size
    const w = S
    const h = (S / 3) * 2
    const x = (S - h) / 2 - radius / 4
    return [[`M 0 ${h + x}\n L 0 ${radius + x}\n Q ${w / 2} ${x} ${w} ${radius + x}\n L ${w} ${h + x}\n Z`]]
  }

  concaveArcRectangle(radius: number): string[][] {
    const S = this.size
    const w = S
    const h = S / 2
    const x = (S - h) / 2
    return [[`M 0 ${h + x}\n L 0 ${x}\n Q ${w / 2} ${radius + x} ${w} ${x}\n L ${w} ${h + x}\n Z`]]
  }

  doubleConvexArcRectangle(radius: number): string[][] {
    const S = this.size
    const dx = radius
    return [[`M 0 ${S / 4}\n Q ${S / 2} ${S / 4 - dx} ${S} ${S / 4}\n L ${S} ${(S / 4) * 3}\n Q ${S / 2} ${(S / 4) * 3 + dx} 0 ${(S / 4) * 3}\n Z`]]
  }

  doubleConcaveArcRectangle(radius: number): string[][] {
    const S = this.size
    const dx = radius
    return [[`M 0 ${S / 4}\n Q ${S / 2} ${S / 4 + dx} ${S} ${S / 4}\n L ${S} ${(S / 4) * 3}\n Q ${S / 2} ${(S / 4) * 3 - dx} 0 ${(S / 4) * 3}\n Z`]]
  }

  barrelRectangle(radius: number): string[][] {
    const S = this.size
    const R = radius
    const dx = R / 4
    return [[`M 0 ${S / 4 - dx}\n Q ${S / 2} ${S / 4 + R - dx} ${S} ${S / 4 - dx}\n L ${S} ${(S / 4) * 3 - dx}\n Q ${S / 2} ${(S / 4) * 3 + R - dx} 0 ${(S / 4) * 3 - dx}\n Z`]]
  }

  rhombus(radius: number): string[][] {
    return [this.addRoundCornersToPath([[100, 0], [200, 100], [100, 200], [0, 100]], radius)]
  }

  parallelogram(radius: number): string[][] {
    return [this.addRoundCornersToPath([[50, 0], [200, 0], [150, 200], [0, 200]], radius)]
  }

  rectangle1(): string[][] {
    const S = this.size
    const x = 20
    return [this.addRoundCornersToPath([
      [x, 0], [S - x, 0], [S - x, x], [S, x], [S, S - x], [S - x, S - x],
      [S - x, S], [x, S], [x, S - x], [0, S - x], [0, x], [x, x],
    ], 0)]
  }

  rectangle2(radius: number): string[][] {
    const S = this.size
    const dx = 35
    return [this.addRoundCornersToPath([[0, 0], [S - dx, 0], [S, S / 2], [S - dx, S], [0, S], [dx, S / 2]], radius)]
  }

  rectangle3(radius: number): string[][] {
    const S = this.size
    const dx = 35
    return [this.addRoundCornersToPath([[0, 0], [S - dx, 0], [S, S / 2], [S - dx, S], [0, S]], radius)]
  }

  star(radius: number): string[][] {
    return [this.addRoundCornersToPath([
      [100, 11.1297757], [129.05723, 70.0061542], [194.031171, 79.4474205],
      [147.015586, 125.27629], [158.11446, 189.987692], [100, 159.435112],
      [41.8855403, 189.987692], [52.9844145, 125.27629], [5.96882894, 79.4474205],
      [70.9427701, 70.0061542],
    ], radius)]
  }

  heart(): string[][] {
    return [[`M143.526375,12
      C132.21418,12 124.346417,16.1423074 111.598905,27.0093876
      C111.007635,27.5125184 107.668026,30.3835001 106.701139,31.2037806
      C103.410893,33.9868624 98.5891073,33.9868624 95.2988609,31.2037806
      C94.331974,30.3807731 90.9923649,27.5125184 90.4010952,27.0093876
      C77.653583,16.1423074 69.78582,12 58.4736246,12
      C24.0713382,12 2,39.4823959 2,79.1438299
      C2,109.386491 32.9900653,146.921686 95.9859458,190.440184
      C99.0044944,192.519939 102.995506,192.519939 106.014054,190.440184
      C169.009935,146.924413 200,109.386491 200,79.1438299
      C200,39.4823959 177.928662,12 143.526375,12
    Z`]]
  }

  pentagon(radius: number): string[][] {
    const S = this.size
    const a = S / (Math.tan(this.toRadians(54)) * 2)
    const b = S / 2
    const c = Math.sqrt(a * a + b * b)
    const x1 = Math.sin(this.toRadians(18)) * c
    const x2 = Math.cos(this.toRadians(18)) * c
    const dx = (S - (a + x2)) / 2
    return [this.addRoundCornersToPath([[S, a + dx], [S - x1, a + x2 + dx], [x1, a + x2 + dx], [0, a + dx], [b, dx]], radius)]
  }

  hexagon(radius: number): string[][] {
    return [this.addRoundCornersToPath([
      [100, 0.577350269], [186.10254, 50.2886751], [186.10254, 149.711325],
      [100, 199.42265], [13.8974596, 149.711325], [13.8974596, 50.2886751],
    ], radius)]
  }

  octagon(radius: number): string[][] {
    const S = this.size
    const x = S / (2 + Math.sqrt(2))
    return [this.addRoundCornersToPath([
      [x, 0], [S - x, 0], [S, x], [S, S - x], [S - x, S], [x, S], [0, S - x], [0, x],
    ], radius)]
  }

  hexagonStar(radius: number): string[][] {
    return [this.addRoundCornersToPath([
      [149.380343, 14.4707367], [142.764632, 75.3098284], [198.760686, 100],
      [142.764632, 124.690172], [149.380343, 185.529263], [100, 149.380343],
      [50.6196568, 185.529263], [57.2353684, 124.690172], [1.23931367, 100],
      [57.2353684, 75.3098284], [50.6196568, 14.4707367], [100, 50.6196568],
    ], radius)]
  }

  circle(): string[][] {
    return [[`M 100 0\n      A 100 100 0 0 1 100 200\n      A 100 100 0 0 1 100 0\n      Z`]]
  }

  arrow(radius: number): string[][] {
    return [this.addRoundCornersToPath([
      [0, 75], [110, 75], [110, 30], [200, 100], [110, 170], [110, 125], [0, 125],
    ], radius)]
  }

  leaf(): string[][] {
    return [[`M 0 140\n      Q 0 60 80 60\n      L 200 60\n      Q 200 140 120 140\n      Z`]]
  }

  static getPath(type: string, props: { radius?: number; paths?: string[] }): string[] {
    if (type === 'custom') return props.paths || []
    const generator = new SvgPathGenerator(200)
    const radius = Number(props.radius) * 10
    const union = (list: string[][]): string[] => list.map((parts) => parts.join(''))
    switch (type) {
      case 'square': return union(generator.squares(radius))
      case 'triangle': return union(generator.triangle(radius))
      case 'right-triangle': return union(generator.rightTriangle(radius))
      case 'rectangle': return union(generator.rectangle(radius))
      case 'convex-arc-rectangle': return union(generator.convexArcRectangle(radius))
      case 'concave-arc-rectangle': return union(generator.concaveArcRectangle(radius))
      case 'double-convex-arc-rectangle': return union(generator.doubleConvexArcRectangle(radius))
      case 'double-concave-arc-rectangle': return union(generator.doubleConcaveArcRectangle(radius))
      case 'barrel-rectangle': return union(generator.barrelRectangle(radius))
      case 'rhombus': return union(generator.rhombus(radius))
      case 'parallelogram': return union(generator.parallelogram(radius))
      case 'rectangle-1': return union(generator.rectangle1())
      case 'rectangle-2': return union(generator.rectangle2(radius))
      case 'rectangle-3': return union(generator.rectangle3(radius))
      case 'pentagon': return union(generator.pentagon(radius))
      case 'hexagon': return union(generator.hexagon(radius))
      case 'octagon': return union(generator.octagon(radius))
      case 'hexagon-star': return union(generator.hexagonStar(radius))
      case 'star': return union(generator.star(radius))
      case 'heart': return union(generator.heart())
      case 'circle': return union(generator.circle())
      case 'arrow': return union(generator.arrow(radius))
      case 'leaf': return union(generator.leaf())
      default: return []
    }
  }
}

export function shapePaths(type: unknown, props: { radius?: unknown; paths?: unknown } = {}): string[] {
  const kind = String(type || '')
  if (!kind) return []
  const radius = Number(props.radius)
  const paths = Array.isArray(props.paths) ? props.paths.map(String) : undefined
  return SvgPathGenerator.getPath(kind, {
    radius: Number.isFinite(radius) ? radius : undefined,
    paths,
  })
}

export function shapeStrokeProps(
  stroke = 'currentColor',
  strokeWidth = 0,
  strokeType: ShapeStrokeType = 'line',
): Record<string, string | number> {
  if (strokeType === 'dash') {
    return { stroke, 'stroke-width': strokeWidth, 'stroke-dasharray': `${strokeWidth * 2},${strokeWidth}` }
  }
  if (strokeType === 'dot') {
    return { stroke, 'stroke-width': strokeWidth, 'stroke-dasharray': `1,${strokeWidth * 2}`, 'stroke-linecap': 'round', 'stroke-linejoin': 'miter' }
  }
  return { stroke, 'stroke-width': strokeWidth }
}
