import type { Plugin } from 'vite'
import { handleMockApi, isMockFile, isMockRaw, waitMockDelay, type MockPayload } from './handler'
import type { MockRaw } from './raw-response'

/** Pro Mock 后端模块类型（仅类型引用，编译后完全擦除，绝不进入 Vite config 的 Node 原生导入图）。 */
type ProMockModule = typeof import('../pro/server/handler')
const PRO_SERVER_MODULE_ID = '/src/pro/server/handler.ts'

function isProMockPath(pathname: string): boolean {
  return pathname === '/api/pro-mock' || pathname.startsWith('/api/pro-mock/')
}

async function readBody(req: any): Promise<any> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  if (!chunks.length) return {}
  const text = Buffer.concat(chunks).toString('utf8')
  try {
    return JSON.parse(text)
  } catch {
    if (text.includes('=')) return Object.fromEntries(new URLSearchParams(text))
    return {}
  }
}

function send(res: any, data: MockPayload | MockRaw) {
  if (isMockRaw(data)) {
    res.statusCode = data.httpStatus
    res.setHeader('Content-Type', data.contentType)
    res.end(data.body)
    return
  }
  if (isMockFile(data)) {
    res.setHeader('Content-Type', data.contentType)
    res.setHeader('Content-Disposition', `attachment; filename="${data.filename}"`)
    res.end(data.body)
    return
  }
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(data))
}

/**
 * 传输适配层：非 Pro 接口直接走通用 handleMockApi；/api/pro-mock/ 交给 src/pro/server 后端模拟。
 * dev 通道用 Vite 官方 server.ssrLoadModule 加载后端 TS 模块（支持 workspace 源码解析与 HMR），
 * 不静态 import 进 vite.config 打包图（否则 Node 原生 ESM 无法解析裸包 TS 源码内的无扩展名相对导入）。
 * preview 通道的 Pro 接口由前端 installMockFetch 在浏览器侧兜底，这里 next() 放行。
 */
function mockMiddleware(loadProModule?: () => Promise<ProMockModule>) {
  return async (req: any, res: any, next: () => void) => {
    const url = req.url || ''
    if (!url.startsWith('/api/')) return next()

    const [pathname, queryString] = url.split('?')
    const query = Object.fromEntries(new URLSearchParams(queryString || ''))
    const method = (req.method || 'GET').toUpperCase()
    const body = method === 'GET' || method === 'HEAD' ? {} : await readBody(req)
    await waitMockDelay(query)

    if (isProMockPath(pathname)) {
      if (!loadProModule) return next()
      const pro = await loadProModule()
      await pro.waitProMockDelay({ pathname, query })
      const reqHeaders: Record<string, string> = {}
      for (const [k, v] of Object.entries(req.headers || {})) {
        reqHeaders[k.toLowerCase()] = Array.isArray(v) ? v.join(',') : String(v ?? '')
      }
      send(res, pro.handleProMock({ method, pathname, query, body, headers: reqHeaders }))
      return
    }

    send(res, handleMockApi({ method, pathname, query, body }))
  }
}

export function mockApiPlugin(): Plugin {
  return {
    name: 'vamis-mock-api',
    configureServer(server) {
      server.middlewares.use(mockMiddleware(() => server.ssrLoadModule(PRO_SERVER_MODULE_ID) as Promise<ProMockModule>))
    },
    configurePreviewServer(server) {
      server.middlewares.use(mockMiddleware())
    },
  }
}
