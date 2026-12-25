import { describe, expect, it } from 'vitest'
import {
  applyMobileCustomDimension,
  applyMobileDevicePreset,
  applyMobileScale,
  computeMobileAutoScale,
  createMobileDeviceState,
  mobileShellBoxStyle,
  mobileShellCanvasStyle,
  rotateMobileDevice,
} from './mobile-device'

describe('mobile preview device view state', () => {
  it('defaults to iPhone SE 375x667 at 100%', () => {
    expect(createMobileDeviceState()).toEqual({ device: 'iPhone SE', width: 375, height: 667, scale: 100 })
  })

  it('switches presets, resets scale to 100, scales visually and rotates dimensions', () => {
    let state = applyMobileDevicePreset(createMobileDeviceState(), 'Pixel 7')
    expect(state).toEqual({ device: 'Pixel 7', width: 412, height: 915, scale: 100 })
    state = applyMobileDevicePreset(state, 'iPhone XR')
    expect(state.width).toBe(414)
    expect(state.height).toBe(896)
    state = applyMobileScale(state, 50)
    expect(state.scale).toBe(50)
    expect(mobileShellCanvasStyle(state).transform).toBe('scale(0.5)')
    expect(mobileShellCanvasStyle(state).width).toBe('414px')
    expect(mobileShellBoxStyle(state).width).toBe(`${(414 + 20) * 0.5}px`)

    state = rotateMobileDevice(state)
    expect(state).toMatchObject({ device: 'iPhone XR', width: 896, height: 414, scale: 50 })
    state = rotateMobileDevice(state)
    expect(state).toMatchObject({ width: 414, height: 896 })
  })

  it('handles custom dimensions and computes auto-fit scale', () => {
    let state = applyMobileDevicePreset(createMobileDeviceState(), 'custom')
    state = applyMobileCustomDimension(state, 'width', '360')
    state = applyMobileCustomDimension(state, 'height', '780')
    expect(state).toMatchObject({ device: 'custom', width: 360, height: 780 })
    state = applyMobileCustomDimension(state, 'width', 'bad')
    expect(state.width).toBe(360)
    const scale = computeMobileAutoScale(500, 500, 375, 667)
    expect(scale).toBeGreaterThanOrEqual(10)
    expect(375 * (scale / 100)).toBeLessThanOrEqual(500 - 50)
  })
})
