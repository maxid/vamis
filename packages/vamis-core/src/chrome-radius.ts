/**
 * `env.chromeRadius = 'round'` 时把 `data-vamis-radius="round"` 同步到 documentElement，
 * 让 Teleport 到 body 的 Dialog / Drawer / Confirm 也吃到同一套 chrome token。
 * 多根引用计数；卸载时恢复宿主原本的属性。显式写 html[data-vamis-radius] 的宿主不经过这里。
 */
const owners = new Set<symbol>()
let previousRootAttr: string | null | undefined

export function syncDocumentChromeRadius(owner: symbol, enabled: boolean): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (!root) return
  if (enabled) {
    if (!owners.size) previousRootAttr = root.getAttribute('data-vamis-radius')
    owners.add(owner)
    root.setAttribute('data-vamis-radius', 'round')
    return
  }
  if (!owners.delete(owner)) return
  if (owners.size) return
  if (previousRootAttr == null) root.removeAttribute('data-vamis-radius')
  else root.setAttribute('data-vamis-radius', previousRootAttr)
  previousRootAttr = undefined
}
