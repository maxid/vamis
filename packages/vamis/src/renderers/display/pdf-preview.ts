import type * as Pdfjs from 'pdfjs-dist'

export type PdfjsModule = typeof Pdfjs

let pdfjsPromise: Promise<PdfjsModule> | null = null
let appliedWorkerSrc = ''

/**
 * PDF.js 动态加载：主库与 worker 都按需拆包；worker 走 Vite `?url` 资产。
 * Amis 通过 setGlobalOptions({pdfjsWorkerSrc}) 注入 worker；Vamis 默认自带 worker，
 * 也允许宿主从 env.pdfjsWorkerSrc 覆盖。
 */
export async function loadPdfJs(workerOverride?: string): Promise<PdfjsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const pdfjs = (await import('pdfjs-dist')) as unknown as PdfjsModule
      const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
      if (pdfjs.GlobalWorkerOptions && !pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default
        appliedWorkerSrc = worker.default
      }
      return pdfjs
    })().catch((error) => {
      pdfjsPromise = null
      throw error
    })
  }
  const pdfjs = await pdfjsPromise
  if (workerOverride && appliedWorkerSrc !== workerOverride) {
    if (pdfjs.GlobalWorkerOptions) pdfjs.GlobalWorkerOptions.workerSrc = workerOverride
    appliedWorkerSrc = workerOverride
  }
  return pdfjs
}
