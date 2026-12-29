/** 百度地图 JS API v3 动态加载（仅 LocationPicker 打开地图时按需加载，ak 由 schema 提供）。 */
let bmapPromise: Promise<any> | null = null
let bmapAk = ''
let callbackSeq = 0

export function loadBMap(ak: string): Promise<any> {
  const existing = typeof window !== 'undefined' ? (window as any).BMap : undefined
  if (existing && typeof existing.Map === 'function') return Promise.resolve(existing)
  if (!ak) return Promise.reject(new Error('Baidu Map ak is required'))
  if (bmapPromise && bmapAk === ak) return bmapPromise
  if (typeof document === 'undefined') return Promise.reject(new Error('Document unavailable'))
  bmapAk = ak
  const callback = `__vamisBMapReady_${++callbackSeq}`
  bmapPromise = new Promise((resolve, reject) => {
    const win = window as any
    let settled = false
    const cleanup = () => {
      try {
        delete win[callback]
      } catch {
        // ignore
      }
    }
    const fail = (message: string) => {
      if (settled) return
      settled = true
      cleanup()
      bmapPromise = null
      bmapAk = ''
      reject(new Error(message))
    }
    win[callback] = () => {
      if (settled) return
      settled = true
      cleanup()
      if (win.BMap && typeof win.BMap.Map === 'function') resolve(win.BMap)
      else fail('Baidu Map SDK unavailable')
    }
    const script = document.createElement('script')
    script.async = true
    script.dataset.vamisBMap = '1'
    script.src = `https://api.map.baidu.com/api?v=3.0&ak=${encodeURIComponent(ak)}&callback=${callback}`
    script.onerror = () => fail('Baidu Map SDK failed to load')
    document.head.appendChild(script)
  })
  return bmapPromise
}
