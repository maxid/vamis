import { describe, expect, it } from 'vitest'
import { appBreadcrumb, appNav, appRoutes } from '../../vamis-core/src/utils/app'
import {
  collectAdminPageUrls,
  mergeMixedAdminPages,
  projectAdminMenuTree,
  type AdminRoute,
} from '../src'
import { ProCompileError } from '../src'

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value as Record<string, unknown>)) {
      deepFreeze((value as Record<string, unknown>)[key])
    }
    Object.freeze(value)
  }
  return value
}

function collectRefs(root: unknown, into = new Set<object>()): Set<object> {
  if (!root || typeof root !== 'object') return into
  if (into.has(root)) return into
  into.add(root)
  if (Array.isArray(root)) {
    for (const item of root) collectRefs(item, into)
  } else {
    for (const val of Object.values(root as Record<string, unknown>)) collectRefs(val, into)
  }
  return into
}

const findNode = (items: Array<Record<string, unknown>>, label: string): Record<string, unknown> | undefined => {
  for (const item of items) {
    if (item.label === label) return item
    if (Array.isArray(item.children)) {
      const hit = findNode(item.children as Array<Record<string, unknown>>, label)
      if (hit) return hit
    }
  }
  return undefined
}

describe('菜单树纯函数投影 projectAdminMenuTree', () => {
  it('flatMenu 移除分组自身并将直接子级按序上提一级，孙级归属不变', () => {
    const pages = [
      { label: '总览', url: '/overview', schema: { type: 'page', body: 'o' } },
      {
        label: '扁平目录',
        flatMenu: true,
        children: [
          { label: '子一', url: '/child-a', schema: { type: 'page', body: 'a' } },
          {
            label: '子二',
            url: '/child-b',
            schema: { type: 'page', body: 'b' },
            // 菜单目录下再嵌套子级（投影保留子项自身子级）
            children: [{ label: '孙一', url: '/child-b/grand' }] as never,
          } as never,
        ],
      },
      { label: '尾部', url: '/tail', schema: { type: 'page', body: 't' } },
    ]
    deepFreeze(pages)
    const out = projectAdminMenuTree(pages as unknown as Array<Record<string, unknown>>)
    expect(out.map((item) => item.label)).toEqual(['总览', '子一', '子二', '尾部'])
    expect(out[2].url).toBe('/child-b')
    expect((out[2].children as Array<{ label: string; url: string }>)[0]).toMatchObject({ label: '孙一', url: '/child-b/grand' })
    expect(out.some((item) => item.label === '扁平目录')).toBe(false)

    const urls = collectAdminPageUrls(out)
    expect(urls).toEqual(expect.arrayContaining(['/overview', '/child-a', '/child-b', '/tail']))
  })

  it('hideChildrenInMenu 自身保留、菜单副本子项 visible:false，原 pages 不变且子 URL 仍可路由', () => {
    const pages: AdminRoute[] = [
      {
        label: '订单中心',
        hideChildrenInMenu: true,
        url: '/orders',
        schema: { type: 'page', body: '订单列表' },
        children: [
          { label: '全部订单', url: '/orders/all', schema: { type: 'page', body: 'all' } },
          { label: '待处理', url: '/orders/pending', schema: { type: 'page', body: 'pending' } },
        ],
      } as never,
    ]
    const before = JSON.stringify(pages)
    deepFreeze(pages)

    const out = projectAdminMenuTree(pages as unknown as Array<Record<string, unknown>>)
    const group = out[0]
    expect(group.label).toBe('订单中心')
    expect(group.visible).not.toBe(false)
    expect(group.url).toBe('/orders')
    const children = group.children as Array<Record<string, unknown>>
    expect(children.map((c) => c.visible)).toEqual([false, false])
    expect(children.map((c) => c.url)).toEqual(['/orders/all', '/orders/pending'])
    expect(JSON.stringify(pages)).toBe(before)

    // 底座 appNav 菜单不展示子项，但 appRoutes 完整路由树保留子 URL 可访问
    const nav = appNav({ pages: out }, {}) as Array<{ label: string; children: Array<{ label: string }> }>
    const navGroup = nav.find((n) => n.label === '订单中心')!
    expect(navGroup.children).toEqual([])
    const routes = appRoutes({ pages: out }, {})
    const routeUrls = routes.flatMap((r) => [r.path, ...r.children.map((c) => c.path)])
    expect(routeUrls).toEqual(expect.arrayContaining(['/orders', '/orders/all', '/orders/pending']))
  })

  it('hideInBreadcrumb 透传到底座 appRoutes/appBreadcrumb：面包屑跳过该项但保留父级标题', () => {
    const pages = [
      {
        label: '系统管理',
        url: '/settings',
        schema: { type: 'page', body: 's' },
        children: [
          {
            label: '隐藏中间层',
            url: '/settings/mid',
            hideInBreadcrumb: true,
            schema: { type: 'page', body: 'm' },
            children: [
              { label: '审计日志', url: '/settings/mid/audit', schema: { type: 'page', body: 'a' } },
            ],
          },
        ],
      },
    ]
    const projected = projectAdminMenuTree(pages)
    const routes = appRoutes({ pages: projected }, {})
    const trailBcn = appBreadcrumb(routes, '/settings/mid/audit', { showBreadcrumbHomePath: false })
    expect(trailBcn.map((b) => b.label)).toContain('系统管理')
    expect(trailBcn.map((b) => b.label)).toContain('审计日志')
    expect(trailBcn.map((b) => b.label)).not.toContain('隐藏中间层')

    // 未传 hideInBreadcrumb 的普通路由面包屑行为不变
    const defaultBcn = appBreadcrumb(routes, '/settings', { showBreadcrumbHomePath: false })
    expect(defaultBcn.map((b) => b.label)).toEqual(['系统管理'])
  })

  it('多层嵌套混合（flatMenu 嵌套 hideChildrenInMenu 嵌套普通/flatMenu）结构快照与输入零共享引用', () => {
    const pages = [
      {
        label: '一级目录A',
        flatMenu: true,
        children: [
          {
            label: '二级隐藏子级',
            hideChildrenInMenu: true,
            url: '/l2',
            children: [
              { label: '三级普通', url: '/l2/normal', schema: { type: 'tpl', tpl: 'n' } },
              {
                label: '三级扁平',
                flatMenu: true,
                children: [
                  { label: '四级提级', url: '/l4/promoted', schema: { type: 'tpl', tpl: 'p' } },
                ],
              },
            ],
          },
        ],
      },
    ]
    const snapshotBefore = JSON.stringify(pages)
    deepFreeze(pages)

    const out = projectAdminMenuTree(pages as unknown as Array<Record<string, unknown>>)
    expect(out).toEqual([
      {
        label: '二级隐藏子级',
        hideChildrenInMenu: true,
        url: '/l2',
        children: [
          {
            label: '三级普通',
            url: '/l2/normal',
            schema: { type: 'tpl', tpl: 'n' },
            visible: false,
          },
          {
            label: '四级提级',
            url: '/l4/promoted',
            schema: { type: 'tpl', tpl: 'p' },
            visible: false,
          },
        ],
      },
    ] as unknown as typeof out)

    const refsA = collectRefs(pages)
    const refsB = collectRefs(out)
    const shared = [...refsB].filter((r) => refsA.has(r))
    expect(shared).toEqual([])
    expect(JSON.stringify(pages)).toBe(snapshotBefore)

    // 输出内部修改不污染深冻结输入
    ;(out[0].children as Array<Record<string, unknown>>)[0].label = '改名'
    expect(findNode(pages as unknown as Array<Record<string, unknown>>, '改名')).toBeUndefined()
  })

  it('mergeMixedAdminPages 按 url 合并且冲突时抛 INVALID_ACCESS_RULE', () => {
    const local = [
      { label: '本地产能', url: '/local-only', access: { codes: ['local:view'] }, schema: { type: 'tpl', tpl: 'L' } },
      { label: '共同页', url: '/shared', access: { codes: ['shared:view'] }, onDeny: 'hide', schema: { type: 'tpl', tpl: 'L2' } },
    ]
    const backend = [
      { label: '后端页', url: '/backend-only', schema: { type: 'tpl', tpl: 'B' } },
      { label: '共同页', url: '/shared', schema: { type: 'tpl', tpl: 'B2' } },
    ]
    deepFreeze(local)
    deepFreeze(backend)
    const merged = mergeMixedAdminPages(local, backend)
    expect(merged.map((m) => m.url)).toEqual(['/backend-only', '/shared', '/local-only'])
    const shared = merged.find((m) => m.url === '/shared')!
    expect(shared.access).toEqual({ codes: ['shared:view'] })

    const backendWithAccess = [{ label: '共同页', url: '/shared', access: { codes: ['shared:view'] }, schema: { type: 'tpl', tpl: 'B2' } }]
    const conflict = [{ label: '共同页', url: '/shared', access: { codes: ['different'] }, schema: { type: 'tpl', tpl: 'X' } }]
    expect(() => mergeMixedAdminPages(conflict, backendWithAccess)).toThrow(ProCompileError)
    try {
      mergeMixedAdminPages(conflict, backendWithAccess)
    } catch (err) {
      expect((err as ProCompileError).code).toBe('INVALID_ACCESS_RULE')
      expect((err as ProCompileError).path).toContain('/shared')
    }
    const onDenyConflict = [{ label: '共同页', url: '/shared', onDeny: 'hide', schema: { type: 'tpl', tpl: 'X' } }]
    expect(() => mergeMixedAdminPages(onDenyConflict, [{ ...backend[1], onDeny: 'forbidden' }])).toThrow(ProCompileError)
  })
})
