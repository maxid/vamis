/**
 * 编辑器单测全局 setup：
 * 默认拦截会被解析到 happy-dom 默认基址（http://localhost:3000）的相对 URL 的 fetch 请求，直接返回轻量 404 Response。
 * 背景：PdfViewer / OfficeViewer 等组件在挂载与 undo/redo 改 src 时会经 defaultFetcher 调用全局 fetch 下载文档字节，
 * happy-dom 的 fetch 走真实 Node http 套接字访问 localhost:3000，产生大量 socket hang up (ECONNRESET) 与报错栈日志（单文件 15MB+），
 * 并引入网络时序抖动。测试若显式 stub / spy fetch 或传入自定义 env.fetcher，均在运行时优先覆盖/绕过本拦截。
 */
const realFetch = globalThis.fetch

const guardedFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (typeof raw === 'string' && (raw.startsWith('/') || raw.startsWith('http://localhost:3000/'))) {
    return new Response('', { status: 404, statusText: 'Not Found (mocked in editor tests)' })
  }
  return realFetch(input as RequestInfo, init)
}) as typeof fetch

globalThis.fetch = guardedFetch
if (typeof window !== 'undefined') {
  ;(window as unknown as { fetch: typeof fetch }).fetch = guardedFetch
}
