import type { SchemaCollection, SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
import { createExceptionPageTemplate } from '../presets/profile-status'
import { isDisplayText, putDisplay, type ProDisplayText } from '../locale'
import { assertSafeUrl, clonePlainJson, fail, nonEmptyText, requireObject } from '../presets/shared'
import { compileLoginPage, type LoginPageConfig } from './login'
import { compilePageLayout, type PageLayoutConfig } from './page'
import {
  applyProAdminShellChrome,
  applyProPageChrome,
  normalizeProPageChrome,
  type ProPageChrome,
} from './page-chrome'

export interface AdminPage {
  label: ProDisplayText
  url: string
  schema: SchemaObject
}

function writeLabel(node: SchemaObject, raw: unknown, path: string): SchemaObject {
  if (!isDisplayText(raw)) fail(path)
  return putDisplay(node, 'label', raw)
}

/** 复用 App 的路由语义：首个可见页是首页，isDefaultPage 是 404。 */
function legacyApp(brandName: ProDisplayText, pages: readonly AdminPage[]) {
  if (!pages.length) throw new ProCompileError('EMPTY_APP', 'pages')
  const routes = new Set<string>()
  const entries = pages.map(({ label, url, schema }, index) => {
    const path = `pages[${index}]`
    if (typeof url !== 'string' || !/^(?:\/[\w-]+)+$/.test(url)) {
      throw new ProCompileError('INVALID_ROUTE', `${path}.url`)
    }
    if (routes.has(url)) throw new ProCompileError('DUPLICATE_ROUTE', `${path}.url`)
    routes.add(url)
    return writeLabel({ url, schema }, label, `${path}.label`)
  })
  const app: SchemaObject = { type: 'app', pages: entries }
  return putDisplay(app, 'brandName', brandName) satisfies SchemaObject
}

export interface AdminAppearance {
  theme?: 'cxd' | 'antd' | 'ang' | 'green' | 'amber' | 'gold'
  dark?: boolean
  density?: 'compact' | 'comfortable'
  chromeRadius?: 'default' | 'round'
  brandColor?: string
  /** 色弱辅助模式（降低饱和度并增强明暗对比，作用于 pro-admin 壳及其壳内浮层）。 */
  colorWeak?: boolean
  /** 灰色模式（全壳灰度滤镜，作用于 pro-admin 壳及其壳内浮层）。 */
  grayMode?: boolean
}

export interface AdminStyleConfig {
  layout?: 'side' | 'top' | 'mix'
  /** 默认顶栏品牌；`aside` 时把 Logo / 系统名放到侧栏品牌区。 */
  brandPlacement?: 'header' | 'aside'
  /** 默认 `main`：面包屑在内容区。`header` 时放到顶栏，桌面折叠钮一并移到顶栏。 */
  breadcrumbPlacement?: 'main' | 'header'
  /** 侧栏单独深色，不切换整页深色。默认 false。 */
  asideDark?: boolean
  sidebarWidth?: number
  headerHeight?: number
  sidebarFolded?: boolean
  /** 默认隐藏页脚。`true` 时才把 `footer` 槽写进 App Schema。 */
  showFooter?: boolean
  /** 默认隐藏侧栏下部功能区。`true` 时才把 `asideFooter` 槽写进 App Schema。 */
  showAsideFooter?: boolean
  appearance?: AdminAppearance
  /** 内容区宽度模式：`'fluid'`（默认自适应）| `'fixed'`（居中限宽，宽上限取 `contentMaxWidth`，默认 1200px）。 */
  contentWidth?: 'fluid' | 'fixed'
  /** `contentWidth: 'fixed'` 时的内容区最大宽度 px（960–1920，缺省 1200）。 */
  contentMaxWidth?: number
  /** 是否显示应用顶栏（默认 true）。 */
  showHeader?: boolean
  /** 是否显示侧栏/导航菜单（默认 true）。 */
  showMenu?: boolean
  /** 是否显示顶栏/侧栏菜单头里的品牌 Logo 与名称（默认 true）。 */
  menuHeader?: boolean
  /** 壳顶栏吸顶（默认 false，保持原布局行为）。 */
  fixedHeader?: boolean
  /** 默认页面外壳模板：`'blocks'`（默认分块白卡）| `'flat'`（整页白纸）| `false`（纯原生页）。 */
  pageChrome?: ProPageChrome
}

type AdminPageSchema = SchemaObject | PageLayoutConfig | LoginPageConfig
export type AdminRoute = {
  label: ProDisplayText
  icon?: string
  visible?: boolean
  flatMenu?: boolean
  hideChildrenInMenu?: boolean
  hideInBreadcrumb?: boolean
} & (
  | { children: readonly AdminRoute[] }
  | ({ url: string; bare?: boolean; isDefaultPage?: boolean } & (
    | { schema: AdminPageSchema; schemaApi?: never }
    | { schemaApi: string; schema?: never }
  ))
)

export interface AdminAppConfig extends AdminStyleConfig {
  brandName: ProDisplayText
  mode?: 'admin' | 'embed'
  logo?: string
  collapsibleSidebar?: boolean
  showBreadcrumb?: boolean
  header?: SchemaCollection
  asideHeader?: SchemaCollection
  asideBefore?: SchemaCollection
  asideAfter?: SchemaCollection
  asideFooter?: SchemaCollection
  footer?: SchemaCollection
  pages: readonly AdminRoute[]
}

function validateStyle(config: AdminStyleConfig) {
  if (config.layout !== undefined && !['side', 'top', 'mix'].includes(config.layout)) fail('layout')
  if (config.brandPlacement !== undefined && config.brandPlacement !== 'header' && config.brandPlacement !== 'aside') {
    fail('brandPlacement')
  }
  if (config.breadcrumbPlacement !== undefined && config.breadcrumbPlacement !== 'main' && config.breadcrumbPlacement !== 'header') {
    fail('breadcrumbPlacement')
  }
  if (config.asideDark !== undefined && typeof config.asideDark !== 'boolean') fail('asideDark')
  if (config.showFooter !== undefined && typeof config.showFooter !== 'boolean') fail('showFooter')
  if (config.showAsideFooter !== undefined && typeof config.showAsideFooter !== 'boolean') fail('showAsideFooter')
  normalizeProPageChrome(config.pageChrome, 'pageChrome')
  if (config.contentWidth !== undefined && config.contentWidth !== 'fluid' && config.contentWidth !== 'fixed') {
    fail('contentWidth')
  }
  for (const key of ['showHeader', 'showMenu', 'menuHeader', 'fixedHeader'] as const) {
    if (config[key] !== undefined && typeof config[key] !== 'boolean') fail(key)
  }
  for (const [key, min, max] of [['sidebarWidth', 160, 480], ['headerHeight', 48, 96], ['contentMaxWidth', 960, 1920]] as const) {
    const n = config[key]
    if (n !== undefined && (!Number.isInteger(n) || n < min || n > max)) fail(key)
  }
  if (config.appearance === undefined) return
  const style = requireObject(config.appearance, 'appearance')
  const choices: Record<string, readonly unknown[]> = {
    theme: ['cxd', 'antd', 'ang', 'green', 'amber', 'gold'],
    dark: [true, false], density: ['compact', 'comfortable'], chromeRadius: ['default', 'round'],
    colorWeak: [true, false], grayMode: [true, false],
  }
  for (const [key, value] of Object.entries(style)) {
    if (key === 'brandColor') {
      if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) fail('appearance.brandColor')
    } else if (!Object.hasOwn(choices, key) || !choices[key].includes(value)) fail(`appearance.${key}`)
  }
}

function compileInline(schema: AdminPageSchema, path: string, pageChrome: ProPageChrome, isBare: boolean): SchemaObject {
  const raw = requireObject(schema, path)
  if ('type' in raw) {
    if (!nonEmptyText(raw.type)) fail(`${path}.type`)
    if (isBare) return { schema }
    if (raw.type === 'page') return { schema: applyProPageChrome(schema, pageChrome) }
    if ((raw.type === 'pro-page' || raw.type === 'pro-resource') && raw.pageChrome === undefined) {
      return { schema: { ...schema, pageChrome } }
    }
    return { schema }
  }
  try {
    if (raw.layout === 'login' || ['password', 'sms', 'verify', 'sso'].includes(String(raw.mode))) {
      return { schema: compileLoginPage(schema as LoginPageConfig), bare: true, visible: false }
    }
    const chrome = raw.pageChrome !== undefined ? normalizeProPageChrome(raw.pageChrome, `${path}.pageChrome`) : pageChrome
    return { schema: applyProPageChrome(compilePageLayout(schema as PageLayoutConfig), chrome) }
  } catch (e) {
    if (e instanceof ProCompileError) throw new ProCompileError(e.code, `${path}.${e.path}`)
    throw e
  }
}

function compileRoutes(pages: readonly AdminRoute[], pageChrome: ProPageChrome) {
  const routes = new Set<string>()
  let fallback = false
  function visit(items: readonly AdminRoute[], prefix: string): SchemaObject[] {
    if (!Array.isArray(items) || !items.length) throw new ProCompileError('EMPTY_APP', prefix)
    return items.map((item: AdminRoute, index) => {
      const path = `${prefix}[${index}]`
      requireObject(item, path)
      if (!isDisplayText(item.label)) fail(`${path}.label`)
      try { putDisplay({}, 'label', item.label) } catch { fail(`${path}.label`) }
      if (item.icon !== undefined && typeof item.icon !== 'string') fail(`${path}.icon`)
      if (item.visible !== undefined && typeof item.visible !== 'boolean') fail(`${path}.visible`)
      for (const key of ['flatMenu', 'hideChildrenInMenu', 'hideInBreadcrumb'] as const) {
        if (item[key] !== undefined && typeof item[key] !== 'boolean') fail(`${path}.${key}`)
      }
      if ('children' in item) {
        if ('url' in item || 'schema' in item || 'schemaApi' in item) fail(`${path}.children`)
        const { label, children, ...rest } = item
        return writeLabel({ ...rest, children: visit(children, `${path}.children`) }, label, `${path}.label`)
      }
      const { url } = item
      if (typeof url !== 'string' || !/^(?:\/(?:[\w-]+|:[a-zA-Z]\w*))+$/u.test(url)) {
        throw new ProCompileError('INVALID_ROUTE', `${path}.url`)
      }
      const pattern = url.replace(/:\w+/g, ':')
      if (routes.has(pattern)) throw new ProCompileError('DUPLICATE_ROUTE', `${path}.url`)
      routes.add(pattern)
      for (const key of ['bare', 'isDefaultPage'] as const) {
        if (item[key] !== undefined && typeof item[key] !== 'boolean') fail(`${path}.${key}`)
      }
      if (item.isDefaultPage) {
        if (fallback) fail(`${path}.isDefaultPage`)
        fallback = true
      }
      if (('schemaApi' in item) === ('schema' in item)) fail(`${path}.schema`)
      if (item.schemaApi !== undefined) {
        assertSafeUrl(item.schemaApi, `${path}.schemaApi`)
        const { label, ...rest } = item
        return writeLabel({ ...rest }, label, `${path}.label`)
      }
      const { label, schema, ...rest } = item
      return writeLabel({ ...rest, ...compileInline(schema, `${path}.schema`, pageChrome, item.bare === true) }, label, `${path}.label`)
    })
  }
  const result = visit(pages, 'pages')
  if (!fallback) {
    const existing = routes.has('/404')
    if (existing) fail('pages.404.isDefaultPage')
    result.push({ url: '/404', label: '404', visible: false, isDefaultPage: true,
      schema: createExceptionPageTemplate({ kind: '404', showBack: false }) })
  }
  return result
}

/** 仅在生成期调用。原生 Schema 的 mode/layout 归各自渲染器解释。 */
export function createAdminApp(brandName: ProDisplayText, pages: readonly AdminPage[]): ReturnType<typeof legacyApp>
export function createAdminApp(config: AdminAppConfig & { mode?: 'admin' }): SchemaObject & { pages: SchemaObject[] }
export function createAdminApp(config: AdminAppConfig): SchemaObject
export function createAdminApp(input: ProDisplayText | AdminAppConfig, pages?: readonly AdminPage[]): SchemaObject {
  if (typeof input === 'string') return legacyApp(input, pages ?? [])
  requireObject(input, 'config')
  if (!isDisplayText(input.brandName)) fail('brandName')
  try { putDisplay({}, 'brandName', input.brandName) } catch { fail('brandName') }
  if (input.mode !== undefined && input.mode !== 'admin' && input.mode !== 'embed') fail('mode')
  if (input.logo !== undefined && !nonEmptyText(input.logo)) fail('logo')
  for (const key of ['sidebarFolded', 'collapsibleSidebar', 'showBreadcrumb', 'showFooter', 'showAsideFooter', 'asideDark', 'showHeader', 'showMenu', 'menuHeader', 'fixedHeader'] as const) {
    if (input[key] !== undefined && typeof input[key] !== 'boolean') fail(key)
  }
  if (input.brandPlacement !== undefined && input.brandPlacement !== 'header' && input.brandPlacement !== 'aside') {
    fail('brandPlacement')
  }
  if (input.breadcrumbPlacement !== undefined && input.breadcrumbPlacement !== 'main' && input.breadcrumbPlacement !== 'header') {
    fail('breadcrumbPlacement')
  }
  validateStyle(input)
  const { mode, pages: entries, showFooter, showAsideFooter, footer, asideFooter, pageChrome: rawPageChrome, ...shell } = input
  const pageChrome = normalizeProPageChrome(rawPageChrome)
  if (mode === 'embed' && (!Array.isArray(entries) || entries.length !== 1 || !entries[0] || !('schema' in entries[0]))) fail('pages')
  const routes = compileRoutes(clonePlainJson(entries, 'pages'), pageChrome)
  if (mode === 'embed') return routes[0].schema
  const app: SchemaObject = applyProAdminShellChrome({
    layout: 'side', collapsibleSidebar: true, showBreadcrumb: true,
    ...clonePlainJson(shell, 'config'), type: 'app', viewport: true, pages: routes,
  }, pageChrome)
  if (showFooter === true && footer !== undefined) app.footer = clonePlainJson(footer, 'footer')
  if (showAsideFooter === true && asideFooter !== undefined) app.asideFooter = clonePlainJson(asideFooter, 'asideFooter')
  return putDisplay(app, 'brandName', input.brandName)
}
