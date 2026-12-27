export type ChartRuntime = typeof import('echarts')

let loader: () => Promise<ChartRuntime> = () => import('echarts')

export async function loadChartRuntime(): Promise<ChartRuntime> {
  const mod = await loader() as unknown as Record<string, unknown>
  return (typeof mod?.init === 'function' ? mod : (mod?.default || mod)) as ChartRuntime
}

/** 测试或宿主替换 ECharts 加载器；默认仍走动态 import('echarts')。 */
export function setChartRuntimeLoader(next: () => Promise<ChartRuntime>): void {
  loader = next
}

export function resetChartRuntimeLoader(): void {
  loader = () => import('echarts')
}

/** Amis cxd 主题 chartTheme 调色板（`amis-ui/src/themes/cxd.ts`）。 */
export const VAMIS_CHART_PALETTE = [
  '#108cee',
  '#545fc8',
  '#f38900',
  '#ea2e2e',
  '#8a58bc',
  '#04c1ba',
  '#fbbe04',
  '#5fb333',
  '#0a7eb4',
  '#304069',
  '#c4ccd3',
]

/** Amis dark 主题下 Chart 回落到 ECharts 默认调色板（cxd chartTheme 只在浅色主题注入）。 */
export const VAMIS_CHART_PALETTE_DARK = [
  '#5470c6',
  '#91cc75',
  '#fac858',
  '#ee6666',
  '#73c0de',
  '#3ba272',
  '#fc8452',
  '#9a60b4',
  '#ea7ccc',
]

export function isVamisDarkTheme(): boolean {
  if (typeof document === 'undefined') return false
  return (
    document.documentElement.classList.contains('dark') ||
    !!document.querySelector('.vamis-root.dark')
  )
}

export const VAMIS_CHART_TEXT_DARK = '#e8e9eb'
