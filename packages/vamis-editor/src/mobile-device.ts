export interface MobileDevicePreset {
  name: string
  label: string
  width: number
  height: number
}

export const MOBILE_DEVICE_PRESETS: MobileDevicePreset[] = [
  { name: 'custom', label: '自定义', width: 375, height: 667 },
  { name: 'iPhone SE', label: 'iPhone SE', width: 375, height: 667 },
  { name: 'iPhone XR', label: 'iPhone XR', width: 414, height: 896 },
  { name: 'iPhone 12 Pro', label: 'iPhone 12 Pro', width: 390, height: 844 },
  { name: 'iPhone 14 Pro Max', label: 'iPhone 14 Pro Max', width: 430, height: 932 },
  { name: 'Pixel 7', label: 'Pixel 7', width: 412, height: 915 },
  { name: 'Samsung Galaxy S8+', label: 'Samsung Galaxy S8+', width: 360, height: 740 },
  { name: 'Samsung Galaxy S20 Ultra', label: 'Samsung Galaxy S20 Ultra', width: 412, height: 915 },
  { name: 'iPad Mini', label: 'iPad Mini', width: 768, height: 1024 },
  { name: 'iPad Air', label: 'iPad Air', width: 820, height: 1180 },
  { name: 'iPad Pro', label: 'iPad Pro', width: 1024, height: 1366 },
  { name: 'Surface Pro 7', label: 'Surface Pro 7', width: 912, height: 1368 },
  { name: 'Surface Duo', label: 'Surface Duo', width: 540, height: 720 },
  { name: 'Galaxy Z Fold 5', label: 'Galaxy Z Fold 5', width: 344, height: 882 },
  { name: 'Asus Zenfone Fold', label: 'Asus Zenfone Fold', width: 853, height: 1280 },
  { name: 'Samsung Galaxy A51/71', label: 'Samsung Galaxy A51/71', width: 412, height: 914 },
  { name: 'Nest Hub', label: 'Nest Hub', width: 1024, height: 600 },
  { name: 'Next Hub Max', label: 'Next Hub Max', width: 1280, height: 800 },
]

export const MOBILE_SCALE_OPTIONS = [50, 75, 100, 125, 150, 200] as const
export const MOBILE_SHELL_BORDER = 10

export interface MobileDeviceViewState {
  device: string
  width: number
  height: number
  scale: number
}

export function createMobileDeviceState(): MobileDeviceViewState {
  return { device: 'iPhone SE', width: 375, height: 667, scale: 100 }
}

export function mobileDeviceOptions(currentDevice?: string): MobileDevicePreset[] {
  return MOBILE_DEVICE_PRESETS.map((item) => ({
    ...item,
    label: item.name === currentDevice && item.name !== 'custom' ? item.name : item.label,
  }))
}

export function applyMobileDevicePreset(state: MobileDeviceViewState, name: string): MobileDeviceViewState {
  const preset = MOBILE_DEVICE_PRESETS.find((item) => item.name === name)
  if (!preset) return state
  if (preset.name === 'custom') return { ...state, device: 'custom' }
  return { device: preset.name, width: preset.width, height: preset.height, scale: 100 }
}

export function applyMobileScale(state: MobileDeviceViewState, scale: number): MobileDeviceViewState {
  if (!Number.isFinite(scale) || scale <= 0) return state
  return { ...state, scale: Math.min(400, Math.max(10, Math.round(scale))) }
}

export function rotateMobileDevice(state: MobileDeviceViewState): MobileDeviceViewState {
  return { ...state, width: state.height, height: state.width }
}

export function normalizeMobileDimension(value: unknown, fallback: number): number {
  const next = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10)
  if (!Number.isFinite(next)) return fallback
  return Math.max(50, Math.min(4096, Math.round(next)))
}

export function applyMobileCustomDimension(
  state: MobileDeviceViewState,
  key: 'width' | 'height',
  raw: unknown,
): MobileDeviceViewState {
  return { ...state, device: 'custom', [key]: normalizeMobileDimension(raw, state[key]) }
}

export function computeMobileAutoScale(
  containerWidth: number,
  containerHeight: number,
  viewWidth: number,
  viewHeight: number,
  shellExtra = MOBILE_SHELL_BORDER * 2,
): number {
  if (containerWidth <= 0 || containerHeight <= 0 || viewWidth <= 0 || viewHeight <= 0) return 100
  const fitWidth = (containerWidth - 50 - shellExtra) / viewWidth
  const fitHeight = (containerHeight * 0.9 - shellExtra) / viewHeight
  return Math.max(10, Math.min(200, Math.floor(Math.min(fitWidth, fitHeight) * 100)))
}

export function mobileShellBoxStyle(
  state: Pick<MobileDeviceViewState, 'width' | 'height' | 'scale'>,
  border = MOBILE_SHELL_BORDER,
): Record<string, string> {
  const ratio = state.scale / 100
  return {
    width: `${Math.round((state.width + border * 2) * ratio * 100) / 100}px`,
    height: `${Math.round((state.height + border * 2) * ratio * 100) / 100}px`,
  }
}

export function mobileShellCanvasStyle(
  state: Pick<MobileDeviceViewState, 'width' | 'height' | 'scale'>,
): Record<string, string> {
  return {
    width: `${state.width}px`,
    height: `${state.height}px`,
    boxSizing: 'content-box',
    transform: `scale(${state.scale / 100})`,
    transformOrigin: 'top center',
  }
}
