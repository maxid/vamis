import { describe, expect, it } from 'vitest'
import {
  applyMenuTransitionToPages,
  buildMenuTransitionAsideHeader,
  compileBusinessMenuTree,
  extractMenuArrayFromData,
  matchMenuRoutePattern,
  normalizeProMenuTransition,
  normalizeProMenuSource,
  resolveMenuTransition,
} from '../src/transition/menu-transition'
import { ProCompileError } from '../src/error'

function sampleXdmpLikeTree() {
  return [
    { label: '控制台', extend: { type: '1', routePath: '/dashboard', visibleFlag: true, icon: 'fa fa-home' } },
    {
      title: '项目管理',
      extend: { type: '1', routePath: '/iot/project', visibleFlag: true },
      children: [
        { title: '项目创建', extend: { type: '2', routePath: '', visibleFlag: true } },
        { key: 'ROLE_PROJECT_DETAIL', title: '项目详情', extend: { type: '1', routePath: '/iot/project/detail', visibleFlag: false } },
        {
          title: '项目管理',
          extend: { type: '3', routePath: '/iot/project', visibleFlag: false },
          children: [
            { title: '项目驾驶舱', extend: { type: '1', routePath: '/iot/project/cockpit', visibleFlag: true } },
            { key: 'ROLE_DEVICE', title: '设备管理', extend: { type: '1', routePath: '/iot/project/device', visibleFlag: true } },
            { title: '告警管理', extend: { type: '1', routePath: '/iot/project/alert', visibleFlag: true } },
          ],
        },
      ],
    },
    { title: '系统配置', extend: { type: '1', routePath: '/settings', visibleFlag: true } },
  ]
}

describe('Pro 菜单转场纯函数（extend.type 业务条件驱动，零业务硬编码进 vamis）', () => {
  it('normalizeProMenuTransition 默认与校验：默认根返回、默认 extend.type 条件，非法 backMode 抛 INVALID_SHELL_CONFIG', () => {
    expect(normalizeProMenuTransition(false)).toBeNull()
    expect(normalizeProMenuTransition(undefined)).toBeNull()
    const def = normalizeProMenuTransition(true)!
    expect(def.backMode).toBe('root')
    expect(def.condition).toBe('extend.type == "3"')
    expect(def.backLabel).toBe('Pro.transition.backToParent')
    expect(def.showBreadcrumbHome).toBe(false)
    expect(() => normalizeProMenuTransition({ backMode: 'up' as never })).toThrow(ProCompileError)
  })

  it('compileBusinessMenuTree 默认按 extend.type 过滤按钮、识别转场容器，生成 schemaApi 且不向 app.pages 泄漏 extend', () => {
    const t = normalizeProMenuTransition({
      pageSchemaApi: { method: 'get', url: '/api/schema/page?code=${code}' },
    })
    const m = normalizeProMenuSource({ format: 'tree' }, true)
    const { pages, index } = compileBusinessMenuTree(sampleXdmpLikeTree(), { transition: t, menu: m })

    // 顶层：控制台、项目管理(1110)、系统配置 —— 按钮「项目创建」不进 pages
    expect(pages.map((p) => p.label)).toEqual(['控制台', '项目管理', '系统配置'])
    const pm = pages[1] as Record<string, any>
    // 子级只有「项目详情」(visible:false) 和转场容器；按钮被剔除
    expect(pm.children.map((c: Record<string, any>) => c.label)).toEqual(['项目详情', '项目管理'])
    expect(pm.children[0].visible).toBe(false)
    expect('extend' in pm).toBe(false)
    expect('schema' in pm).toBe(false)
    expect(pm.children[0].schemaApi).toEqual({ method: 'get', url: '/api/schema/page?code=ROLE_PROJECT_DETAIL' })

    const sceneContainer = pm.children[1] as Record<string, any>
    expect('url' in sceneContainer).toBe(false)
    expect('schemaApi' in sceneContainer).toBe(false)
    expect(sceneContainer.children.map((c: Record<string, any>) => c.label)).toEqual(['项目驾驶舱', '设备管理', '告警管理'])
    // 子页 url 用后端全路径 routePath，避免相对段拼错父路径
    expect(sceneContainer.children[1].url).toBe('/iot/project/device')
    expect(sceneContainer.children[1].schemaApi.url).toBe('/api/schema/page?code=ROLE_DEVICE')
    expect(Object.keys(index.entries)).toHaveLength(8) // 9 节点减 1 按钮 = 8
  })

  it('菜单图标：iconMap 把业务枚举 key 映射为类名或图片 URL，未命中透传类名/URL/内联 SVG，空串映射隐藏图标', () => {
    const tree = [
      { title: '项目', extend: { type: '1', routePath: '/p', icon: 'icon-project' } },
      { title: '设备', extend: { type: '1', routePath: '/d', icon: 'icon-device' } },
      { title: '无图标', extend: { type: '1', routePath: '/n', icon: 'icon-hide' } },
      { title: '直传类名', extend: { type: '1', routePath: '/c', icon: 'fa fa-cog' } },
      { title: '直传URL', extend: { type: '1', routePath: '/u', icon: 'https://cdn.example.com/i/a.svg' } },
      { title: '直传SVG', extend: { type: '1', routePath: '/s', icon: '<svg viewBox="0 0 1 1"></svg>' } },
    ]
    const t = normalizeProMenuTransition(true)
    const m = normalizeProMenuSource({
      format: 'tree',
      iconMap: { 'icon-project': 'fa fa-layer-group', 'icon-device': '/icons/device.png', 'icon-hide': '' },
    }, true)
    const { pages, index } = compileBusinessMenuTree(tree, { transition: t, menu: m })
    expect(pages.map((p) => (p as Record<string, unknown>).icon)).toEqual([
      'fa fa-layer-group',
      '/icons/device.png',
      undefined,
      'fa fa-cog',
      'https://cdn.example.com/i/a.svg',
      '<svg viewBox="0 0 1 1"></svg>',
    ])
    expect(Object.values(index.entries).map((e) => e.icon)).toEqual([
      'fa fa-layer-group',
      '/icons/device.png',
      undefined,
      'fa fa-cog',
      'https://cdn.example.com/i/a.svg',
      '<svg viewBox="0 0 1 1"></svg>',
    ])

    const pagesFmt = normalizeProMenuSource({ format: 'pages', iconMap: { 'icon-hide': '' } }, false)
    const compiledPages = compileBusinessMenuTree([{ label: 'P', url: '/p', icon: 'icon-hide' }], { menu: pagesFmt }).pages
    expect('icon' in (compiledPages[0] as Record<string, unknown>)).toBe(false)

    const dotField = compileBusinessMenuTree(
      [{ title: '自定义字段', extend: { type: '1', routePath: '/x', iconGlyph: 'glyph-a' } }],
      { menu: normalizeProMenuSource({ format: 'tree', iconField: 'extend.iconGlyph', iconMap: { 'glyph-a': 'fa fa-star' } }, true) },
    ).pages[0] as Record<string, unknown>
    expect(dotField.icon).toBe('fa fa-star')

    expect(() => normalizeProMenuSource({ iconMap: 'bad' as never }, false)).toThrow(ProCompileError)
    expect(() => normalizeProMenuTransition({ iconMap: { a: 1 } as never })).toThrow(ProCompileError)
  })

  it('自定义 condition 公式（经注入求值器）与模板渲染生效；titleExpr 支持 query.projectName', () => {
    const tree = [
      {
        name: '空间A',
        kind: 'workspace',
        route: '/space/a',
        items: [{ name: '页面1', kind: 'page', route: '/space/a/p1' }],
      },
    ]
    const t = normalizeProMenuTransition({
      condition: 'kind == "workspace"',
      buttonCondition: 'kind == "button"',
      metaField: '',
      childrenField: 'items',
      urlField: 'route',
      labelField: 'name',
      titleExpr: '${query.spaceName}',
    })!
    const { pages, index } = compileBusinessMenuTree(
      tree,
      { transition: t, menu: normalizeProMenuSource({ format: 'tree', metaField: '', childrenField: 'items', urlField: 'route', labelField: 'name' }, true) },
      {
        evaluateExpression: (expr, ctx) => {
          if (expr === 'kind == "workspace"') return ctx.kind === 'workspace'
          if (expr === 'kind == "button"') return ctx.kind === 'button'
          return false
        },
        renderTemplate: (tpl, ctx) => tpl.replace('${query.spaceName}', String((ctx.query as Record<string, unknown>)?.spaceName || '')),
      },
    )
    expect(pages[0].children).toHaveLength(1)
    const st = resolveMenuTransition(index, '/space/a/p1', { spaceName: '星海项目' }, {}, t, {
      renderTemplate: (tpl, ctx) => tpl.replace('${query.spaceName}', String((ctx.query as Record<string, unknown>)?.spaceName || '')),
    }, '/dashboard')
    expect(st.active).toBe(true)
    expect(st.sceneTitle).toBe('星海项目')
  })

  it('resolveMenuTransition：进入场景子路径激活场景栈与面包屑锚点；访问父页 /iot/project 回主菜单；参数隐藏子路由仍属场景', () => {
    const t = normalizeProMenuTransition({ titleExpr: '${query.projectName}' })!
    const { index } = compileBusinessMenuTree(sampleXdmpLikeTree(), {
      transition: t,
      menu: normalizeProMenuSource({ format: 'tree' }, true),
    })

    const inDevice = resolveMenuTransition(index, '/iot/project/device', { projectName: '默认项目' }, {}, t, {}, '/dashboard')
    expect(inDevice.active).toBe(true)
    expect(inDevice.sceneTitle).toBe('默认项目')
    expect(inDevice.backPath).toBe('/iot/project')
    const sceneKey = inDevice.sceneKey!
    expect(index.entries[sceneKey].isTransition).toBe(true)
    expect(inDevice.breadcrumbAnchorKey).toBeTruthy()
    expect(index.entries[inDevice.breadcrumbAnchorKey!].label).toBe('项目管理')

    const atRootList = resolveMenuTransition(index, '/iot/project', {}, {}, t, {}, '/dashboard')
    expect(atRootList.active).toBe(false)

    const atDetail = resolveMenuTransition(index, '/iot/project/detail', {}, {}, t, {}, '/dashboard')
    expect(atDetail.active).toBe(false) // detail 挂在 1110 下而非 1120 场景下

    const atDashboard = resolveMenuTransition(index, '/dashboard', {}, {}, t, {}, '/dashboard')
    expect(atDashboard.active).toBe(false)
  })

  it('applyMenuTransitionToPages + buildMenuTransitionAsideHeader：场景态只露出场景子菜单、其余保路由隐藏，返回按钮指向 backPath', () => {
    const t = normalizeProMenuTransition({ titleExpr: '${query.projectName}' })!
    const { pages, index } = compileBusinessMenuTree(sampleXdmpLikeTree(), {
      transition: t,
      menu: normalizeProMenuSource({ format: 'tree' }, true),
    })

    const mainState = resolveMenuTransition(index, '/iot/project', {}, {}, t)
    const mainProjected = applyMenuTransitionToPages(pages, index, mainState)
    const mainPm = mainProjected[1] as Record<string, any>
    // 主菜单态：转场容器不可见但子路由 children 仍在 pages 中（appRoutes 可保留）
    expect(mainPm.children[1].visible).toBe(false)
    expect(mainPm.children[1].children.length).toBe(3)
    expect(mainProjected[0].visible).toBeUndefined()
    expect(JSON.stringify(mainProjected)).not.toContain('hideInMenu')

    const sceneState = resolveMenuTransition(index, '/iot/project/device', { projectName: '默认项目' }, {}, t)
    const sceneProjected = applyMenuTransitionToPages(pages, index, sceneState)
    // 顶层只有祖先「项目管理」为 hideInMenu（自身提升子项），其余「控制台」「系统配置」visible:false
    expect(sceneProjected.map((p) => ({ label: p.label, visible: p.visible, hideInMenu: p.hideInMenu }))).toEqual([
      { label: '控制台', visible: false, hideInMenu: undefined },
      { label: '项目管理', visible: undefined, hideInMenu: true },
      { label: '系统配置', visible: false, hideInMenu: undefined },
    ])
    const pm = sceneProjected[1] as Record<string, any>
    // pm 的子项：项目详情 visible:false，转场容器 hideInMenu 且自身可见 → 提升场景三子项
    const sceneContainer = pm.children[1] as Record<string, any>
    expect(sceneContainer.hideInMenu).toBe(true)
    expect(sceneContainer.hideInBreadcrumb).toBe(true)
    expect(pm.hideInBreadcrumb).toBeUndefined()
    expect(pm.children[0].visible).toBe(false)
    expect(sceneContainer.children[1].hideInBreadcrumb).toBeUndefined()

    const aside = buildMenuTransitionAsideHeader(sceneState, t, 'fa fa-tree') as Array<Record<string, any>>
    expect(aside).toHaveLength(1)
    const btn = aside[0].body[0]
    expect(btn.actionType).toBe('link')
    expect(btn.url).toBe('/iot/project')
    expect(btn.label).toBe('Pro.transition.backToParent')
    expect(aside[0].body[1].body[1].tpl).toBe('默认项目')
  })

  it('matchMenuRoutePattern 与 extractMenuArrayFromData 边界', () => {
    expect(matchMenuRoutePattern('/iot/project/device/:id', '/iot/project/device/42')).toEqual({ id: '42' })
    expect(matchMenuRoutePattern('/iot/project/device/:id', '/iot/project/device')).toBeNull()
    expect(extractMenuArrayFromData([1, 2])).toEqual([1, 2])
    expect(extractMenuArrayFromData({ data: [3] })).toEqual([3])
    expect(extractMenuArrayFromData({ rows: [1] }, 'rows')).toEqual([1])
    expect(extractMenuArrayFromData({ rows: [1] }, 'missing')).toBeNull()
    expect(extractMenuArrayFromData({ result: { list: [9] } }, 'result.list')).toEqual([9])
  })
})
