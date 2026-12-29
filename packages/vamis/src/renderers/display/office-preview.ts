import './office-viewer-host.css'
import type * as OfficeViewerModule from 'office-viewer'

export type OfficeViewerNs = typeof OfficeViewerModule

let officePromise: Promise<OfficeViewerNs> | null = null

/** Office 文档解析/渲染按需加载（office-viewer ESM 很大，不进首屏）。 */
export function loadOfficeViewer(): Promise<OfficeViewerNs> {
  if (!officePromise) {
    officePromise = (import('office-viewer') as Promise<OfficeViewerNs>).catch((error) => {
      officePromise = null
      throw error
    })
  }
  return officePromise
}
