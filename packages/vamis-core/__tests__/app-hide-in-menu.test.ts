import { describe, expect, it } from 'vitest'
import { appBreadcrumb, appMatchRoute, appNav, appRoutes } from '../src/utils/app'

describe('app 通用 hideInMenu 菜单投影（业务无关）', () => {
  const schema = {
    type: 'app',
    pages: [
      {
        label: '项目管理',
        url: '/iot/project',
        schema: { type: 'page', body: '项目列表' },
        children: [
          { label: '详情', url: '/iot/project/detail', visible: false, schema: { type: 'page', body: '详情' } },
          {
            label: '项目工作台容器',
            hideInMenu: true,
            children: [
              { label: '项目驾驶舱', url: '/iot/project/cockpit', schema: { type: 'page', body: '驾驶舱' } },
              { label: '设备管理', url: '/iot/project/device', schema: { type: 'page', body: '设备' } },
            ],
          },
        ],
      },
      { label: '系统管理', url: '/system', schema: { type: 'page', body: '系统' } },
    ],
  }

  it('未传 hideInMenu 时 appRoutes/appNav 结构与现有行为一致（不新增多余 key）', () => {
    const routes = appRoutes({ pages: [{ label: 'A', url: '/a', schema: { type: 'page' } }] })
    expect('hideInMenu' in routes[0]).toBe(false)
    expect('hideInMenu' in appNav({ pages: [{ label: 'A', url: '/a', schema: { type: 'page' } }] })[0]).toBe(false)
  })

  it('hideInMenu 节点自身不进 appNav，可见子项原位提升；visible:false 兄弟仍整棵隐藏', () => {
    const nav = appNav(schema)
    // 顶层仍是 项目管理、系统管理（hideInMenu 容器在第 2 层被提升）
    expect(nav.map((i) => i.label)).toEqual(['项目管理', '系统管理'])
    const pm = nav[0]
    // pm 的直接可见子项：hideInMenu 容器被提升为 项目驾驶舱、设备管理；visible:false 的「详情」不出现
    expect(pm.children.map((i) => i.label)).toEqual(['项目驾驶舱', '设备管理'])

    // hideInMenu 直接放顶层时，子项提升到顶层
    const topLift = appNav({
      pages: [
        { label: '外层目录', url: '/p', hideInMenu: true, children: [{ label: '子页', url: '/p/c', schema: { type: 'page' } }] },
        { label: '其他', url: '/o', schema: { type: 'page' } },
      ],
    })
    expect(topLift.map((i) => i.label)).toEqual(['子页', '其他'])
  })

  it('appRoutes 路由表保留完整层级与隐藏子路由；内置面包屑仍含父级层级', () => {
    const routes = appRoutes(schema)
    expect(appMatchRoute(routes, '/iot/project/device')?.route.label).toBe('设备管理')
    expect(appMatchRoute(routes, '/iot/project/detail')?.route.label).toBe('详情')

    // 无 url 的 hideInMenu 容器 path='' 被面包屑过滤，保留业务上级「项目管理」与当前页「设备管理」
    const bcn = appBreadcrumb(routes, '/iot/project/device', { showBreadcrumbHomePath: false })
    expect(bcn.map((b) => b.label)).toEqual(['项目管理', '设备管理'])
    expect(bcn[0].path).toBe('/iot/project')

    // hideInMenu 容器若带 url（path 非空）且未标 hideInBreadcrumb，则面包屑保留该层级
    const withUrlBcn = appBreadcrumb(
      appRoutes({
        pages: [
          {
            label: '项目',
            url: '/p',
            hideInMenu: true,
            children: [{ label: '子', url: '/p/c', schema: { type: 'page' } }],
          },
        ],
      }),
      '/p/c',
      { showBreadcrumbHomePath: false },
    )
    expect(withUrlBcn.map((b) => b.label)).toEqual(['项目', '子'])
  })
})
