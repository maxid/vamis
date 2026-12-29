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

let bmapExtensionLoader: () => Promise<unknown> = () => import('echarts/extension/bmap/bmap')
let baiduMapLoader: (ak: string) => Promise<void> = loadBaiduMapScript
let baiduMapPending: Promise<void> | null = null

/** 注册 ECharts `bmap` 坐标系。Amis `Chart.tsx` 在 init 前 `import('echarts/extension/bmap/bmap')`。 */
export async function loadChartBmapExtension(): Promise<void> {
  await bmapExtensionLoader()
}

/**
 * 加载百度地图 JS API v3。对齐 Amis `loadScript('//api.map.baidu.com/api?v=3.0&ak=…&callback={{callback}}')`。
 * 同一页多个 Chart 共用一次脚本；已有 `window.BMap` 时直接返回。
 */
export function loadBaiduMap(ak: string): Promise<void> {
  const w = window as Window & { BMap?: unknown }
  if (w.BMap) return Promise.resolve()
  if (!baiduMapPending) {
    baiduMapPending = baiduMapLoader(ak).catch((error) => {
      baiduMapPending = null
      throw error
    })
  }
  return baiduMapPending
}

function loadBaiduMapScript(ak: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const callback = `vamisBaiduMap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`
    const w = window as unknown as Record<string, unknown>
    w[callback] = () => {
      delete w[callback]
      resolve()
    }
    const script = document.createElement('script')
    script.onerror = () => {
      delete w[callback]
      reject(new Error('baidu map script failed'))
    }
    script.src = `//api.map.baidu.com/api?v=3.0&ak=${ak}&callback=${callback}`
    document.head.appendChild(script)
  })
}

/** 测试替换 bmap 扩展与百度脚本加载器。 */
export function setChartBmapLoaders(next: {
  extension?: () => Promise<unknown>
  baiduMap?: (ak: string) => Promise<void>
}): void {
  if (next.extension) bmapExtensionLoader = next.extension
  if (next.baiduMap) baiduMapLoader = next.baiduMap
  baiduMapPending = null
}

export function resetChartBmapLoaders(): void {
  bmapExtensionLoader = () => import('echarts/extension/bmap/bmap')
  baiduMapLoader = loadBaiduMapScript
  baiduMapPending = null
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
