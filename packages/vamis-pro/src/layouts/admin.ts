import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'

export interface AdminPage {
  label: string
  url: string
  schema: SchemaObject
}

/** 复用 App 的路由语义：首个可见页是首页，isDefaultPage 是 404。 */
export function createAdminApp(brandName: string, pages: readonly AdminPage[]) {
  if (!pages.length) throw new ProCompileError('EMPTY_APP', 'pages')
  const routes = new Set<string>()
  const entries = pages.map(({ label, url, schema }, index) => {
    const path = `pages[${index}].url`
    if (typeof url !== 'string' || !/^(?:\/[\w-]+)+$/.test(url)) {
      throw new ProCompileError('INVALID_ROUTE', path)
    }
    if (routes.has(url)) throw new ProCompileError('DUPLICATE_ROUTE', path)
    routes.add(url)
    return { label, url, schema }
  })
  return { type: 'app', brandName, pages: entries } satisfies SchemaObject
}
