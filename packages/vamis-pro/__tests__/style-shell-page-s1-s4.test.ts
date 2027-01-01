// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PRO_PERSIST_KEYS,
  PRO_STYLE_URL_PARAM_KEYS,
  checkBrandColorContrast,
  compilePageLayout,
  compileProPageNode,
  createAdminApp,
  createProPreferencesForm,
  parseProStyleUrlParams,
  pickPersistablePreferences,
  serializeProStyleUrlParams,
  type PageLayoutConfig,
} from '../src/index'
import { proLocaleZhCN } from '../src/locales/zh-CN'
import { proLocaleEnUS } from '../src/locales/en-US'

const home = { label: '首页', url: '/home', schema: { type: 'page' as const, body: 'hi' } }

describe('S1 壳布局与内容区配置白名单', () => {
  it('createAdminApp 透传新壳字段到普通 app Schema，默认值不额外注入新键', () => {
    const plain = createAdminApp({ brandName: '演示', pages: [home] })
    expect(plain).not.toHaveProperty('contentWidth')
    expect(plain).not.toHaveProperty('contentMaxWidth')
    expect(plain).not.toHaveProperty('showHeader')

    const next = createAdminApp({
      brandName: '演示',
      pages: [home],
      contentWidth: 'fixed',
      contentMaxWidth: 1280,
      showHeader: false,
      showMenu: true,
      menuHeader: false,
      fixedHeader: true,
    })
    expect(next).toMatchObject({
      type: 'app',
      contentWidth: 'fixed',
      contentMaxWidth: 1280,
      showHeader: false,
      showMenu: true,
      menuHeader: false,
      fixedHeader: true,
    })
  })

  it('非法壳字段值在编译期抛错并指向输入路径', () => {
    for (const [patch, key] of [
      [{ contentWidth: 'wide' }, 'contentWidth'],
      [{ contentMaxWidth: 800 }, 'contentMaxWidth'],
      [{ contentMaxWidth: 2000 }, 'contentMaxWidth'],
      [{ contentMaxWidth: 1280.5 }, 'contentMaxWidth'],
      [{ showHeader: 'yes' }, 'showHeader'],
      [{ showMenu: 1 }, 'showMenu'],
      [{ menuHeader: 'true' }, 'menuHeader'],
      [{ fixedHeader: 'no' }, 'fixedHeader'],
      [{ appearance: { colorWeak: 'yes' } }, 'appearance.colorWeak'],
      [{ appearance: { grayMode: 0 } }, 'appearance.grayMode'],
    ] as Array<[Record<string, unknown>, string]>) {
      expect(() => createAdminApp({ brandName: '演示', pages: [home], ...patch } as never)).toThrow(key)
    }
  })
})

describe('S2 品牌色对比度纯函数与辅助模式偏好字段', () => {
  it('checkBrandColorContrast 分级明确且不阻断：高对比 good、浅黄 warning、非法 hex invalid', () => {
    const good = checkBrandColorContrast('#2468F2')
    expect(good.ok).toBe(true)
    expect(good.level).toBe('good')
    expect(good.color).toBe('#2468f2')
    expect(good.ratio).toBeGreaterThan(3)

    const yellow = checkBrandColorContrast('#ffff00')
    expect(yellow.ok).toBe(false)
    expect(yellow.level).toBe('warning')
    expect(yellow.onBrandText).toBe('#182230')
    expect(yellow.onBrandTextRatio).toBeGreaterThan(4.5)
    expect(yellow.message).toContain('对比度')

    const darkSurface = checkBrandColorContrast('#69b1ff', { surface: '#1f2937' })
    expect(darkSurface.surface).toBe('#1f2937')
    expect(darkSurface.ratio).not.toBe(good.ratio)

    const invalid = checkBrandColorContrast('red')
    expect(invalid.ok).toBe(false)
    expect(invalid.level).toBe('invalid')
    expect(invalid.ratio).toBe(0)
  })

  it('createProPreferencesForm 同步 S1/S2 扩展字段与双语文案，withShellExtras:false 可关闭；默认持久化白名单保持不变', () => {
    const form = createProPreferencesForm()
    const body = form.body as Array<Record<string, unknown>>
    const labels = body.map((f) => String(f.label))
    for (const key of ['contentWidth', 'contentMaxWidth', 'showHeader', 'showMenu', 'menuHeader', 'fixedHeader', 'colorWeak', 'grayMode']) {
      expect(body.some((f) => f.name === key)).toBe(true)
      const field = body.find((f) => f.name === key)!
      expect(proLocaleZhCN[field.label as keyof typeof proLocaleZhCN]).toBeTruthy()
      expect(proLocaleEnUS[field.label as keyof typeof proLocaleEnUS]).toBeTruthy()
    }
    expect(labels).toContain('Pro.preferences.grayMode')

    const off = createProPreferencesForm({ withShellExtras: false }).body as Array<Record<string, unknown>>
    expect(off.some((f) => f.name === 'contentWidth' || f.name === 'grayMode')).toBe(false)

    // 默认白名单保持 C5 语义：新键必须显式列入 persistKeys 才会入库
    expect(DEFAULT_PRO_PERSIST_KEYS).not.toContain('contentWidth')
    const pickedDefault = pickPersistablePreferences({ showHeader: false, dark: true })
    expect(pickedDefault).toEqual({ dark: true })
    const pickedExplicit = pickPersistablePreferences({ showHeader: false, grayMode: true }, ['showHeader', 'grayMode'])
    expect(pickedExplicit).toEqual({ showHeader: false, grayMode: true })
  })
})

describe('S3 URL 外观分享白名单纯函数', () => {
  it('序列化只输出合法外观白名单参数，绝不带敏感键/业务键/未知键', () => {
    const qs = serializeProStyleUrlParams({
      layout: 'mix',
      theme: 'antd',
      dark: true,
      brandColor: '#1677FF',
      contentWidth: 'fixed',
      contentMaxWidth: 1280,
      showHeader: false,
      colorWeak: true,
      progressBar: true,
      locale: 'zh-CN',
      token: 'SECRET_TOKEN',
      password: 'SECRET_PWD',
      unknown: 'bad',
    })
    expect(qs).not.toContain('token')
    expect(qs).not.toContain('password')
    expect(qs).not.toContain('progressBar')
    expect(qs).not.toContain('locale')
    expect(qs).not.toContain('unknown')

    const back = parseProStyleUrlParams(qs)
    expect(back).toEqual({
      layout: 'mix',
      theme: 'antd',
      dark: true,
      brandColor: '#1677ff',
      contentWidth: 'fixed',
      contentMaxWidth: 1280,
      showHeader: false,
      colorWeak: true,
    })
  })

  it('解析对非法值容错忽略（不抛错），支持完整 URL 与无 # 的 6 位 hex', () => {
    expect(parseProStyleUrlParams('?theme=neon&dark=maybe&brandColor=zzzzzz&sidebarWidth=999&showHeader=false')).toEqual({
      showHeader: false,
    })
    expect(parseProStyleUrlParams('https://example.test/pro/demo?layout=top&brandColor=2468f2&contentMaxWidth=1400#hash')).toEqual({
      layout: 'top',
      brandColor: '#2468f2',
      contentMaxWidth: 1400,
    })
    expect(parseProStyleUrlParams('')).toEqual({})
    expect(PRO_STYLE_URL_PARAM_KEYS).not.toContain('token')
  })
})

describe('S4 页面外框 tabs / fixedHeader / footer 与卡片变体白名单', () => {
  const tabs = [
    { title: '概览', body: { type: 'tpl' as const, tpl: 'A' } },
    { title: '明细', body: { type: 'tpl' as const, tpl: 'B' } },
  ]

  it('layout=page 的 tabs 编译为原生 tabs 节点，与 body 互斥并拒绝非 page 布局与空 tabs', () => {
    const page = compilePageLayout({ title: '详情', layout: 'page', tabs })
    expect(page.type).toBe('page')
    expect(page.title).toBe('详情')
    expect(page.body).toEqual({ type: 'tabs', tabs })
    expect(page.className).toBe('vamis-pro-page')

    expect(() => compilePageLayout({ layout: 'page', tabs, body: 'x' as never })).toThrow(/tabs/)
    expect(() => compilePageLayout({ layout: 'page', tabs: [] })).toThrow(/tabs/)
    expect(() => compilePageLayout({ layout: 'list', tabs, body: { type: 'crud' } } as never)).toThrow(/UNSUPPORTED_PATTERN/)
    expect(() => compilePageLayout({ layout: 'page', tabs: [{ body: 'no-title' }] } as never)).not.toThrow()
  })

  it('fixedHeader 与 card* 修饰类确定性追加，不改业务 className、不改入参，默认配置零多余类', () => {
    const config = {
      layout: 'page' as const,
      title: '卡片页',
      body: { type: 'panel' as const, body: 'body' },
      fixedHeader: true,
      cardVariant: 'borderless' as const,
      cardGutter: 'xl' as const,
      cardHeaderBordered: true,
      cardHoverable: true,
      pageChrome: 'blocks' as const,
    }
    const snapshot = JSON.stringify(config)
    const page = compilePageLayout(config)
    expect(JSON.stringify(config)).toBe(snapshot)
    const cls = String(page.className).split(' ')
    for (const expected of [
      'vamis-pro-page', 'vamis-pro-page--fixed-header', 'vamis-pro-page--card-borderless',
      'vamis-pro-page--card-gutter-xl', 'vamis-pro-page--card-header-bordered', 'vamis-pro-page--card-hoverable',
    ]) {
      expect(cls).toContain(expected)
    }

    const gutterLg = compilePageLayout({ ...config, fixedHeader: false, cardVariant: 'outlined', cardGutter: 'lg', cardHeaderBordered: false, cardHoverable: false })
    expect(gutterLg.className).toBe('vamis-pro-page vamis-pro-page--card-gutter-lg')

    const untouched = compilePageLayout({ title: '旧页面', body: { type: 'tpl', tpl: 'x' } })
    expect(untouched.className).toBe('vamis-pro-page')
  })

  it('pageChrome:false 不注入任何 vamis-pro-page 外壳或修饰类；footer 编译为右排容器原语', () => {
    const page = compilePageLayout({
      layout: 'page', title: '纯原生', body: { type: 'tpl', tpl: 'b' }, pageChrome: false,
      fixedHeader: true, cardVariant: 'borderless', cardGutter: 'xl',
      footer: [{ type: 'button', label: '提交' }],
    } as PageLayoutConfig)
    expect(page.className).toBeUndefined()
    const body = page.body as Array<Record<string, unknown>>
    expect(Array.isArray(body)).toBe(true)
    const last = body[body.length - 1]!
    expect(last.type).toBe('container')
    expect(last.className).toBe('vamis-pro-page-footer')

    // 经 pro-page Schema 入口编译同样生效
    const viaProPage = compileProPageNode({ type: 'pro-page', layout: 'page', title: 'P', tabs, fixedHeader: true, footer: { type: 'button', label: '保存' }, cardGutter: 'lg' })
    expect(viaProPage.type).toBe('page')
    expect(String(viaProPage.className)).toContain('vamis-pro-page--fixed-header')
    expect(String(viaProPage.className)).toContain('vamis-pro-page--card-gutter-lg')
    expect(JSON.stringify(viaProPage.body)).toContain('vamis-pro-page-footer')
  })

  it('非法修饰值抛 ProCompileError 路径', () => {
    for (const bad of [
      { cardVariant: 'outline' },
      { cardGutter: 'xxl' },
      { fixedHeader: 'yes' },
      { cardHoverable: 1 },
      { cardHeaderBordered: 'true' },
    ]) {
      expect(() => compilePageLayout({ layout: 'page', body: 'x', ...bad } as never)).toThrow()
    }
  })
})
