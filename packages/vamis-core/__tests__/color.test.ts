import { describe, expect, it } from 'vitest'
import { colorAllowsAlpha, formatColor, parseColor } from '../src/utils/color'

describe('input color format', () => {
  it('parses hex and writes rgba / hexa', () => {
    const color = parseColor('#73E3EC')
    expect(color).toMatchObject({ r: 115, g: 227, b: 236, a: 1 })
    expect(formatColor({ r: 115, g: 227, b: 236, a: 0.5 }, 'rgba')).toBe('rgba(115, 227, 236, 0.5)')
    expect(formatColor({ r: 115, g: 227, b: 236, a: 0.533 }, 'hexa')).toBe('#73E3EC88')
    expect(colorAllowsAlpha('hex')).toBe(false)
    expect(colorAllowsAlpha('hexa')).toBe(true)
  })

  it('keeps 8-digit hex alpha', () => {
    expect(parseColor('#73E3EC88')?.a).toBeCloseTo(136 / 255, 2)
  })
})
