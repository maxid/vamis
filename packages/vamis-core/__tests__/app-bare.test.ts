import { describe, expect, it } from 'vitest'
import { appMatchRoute, appNav, appRoutes } from '../src/utils/app'

describe('appRoutes pages[].bare 映射（默认 false 不附加多余键）', () => {
  it('bare:true 附加 bare:true，未声明或 false 不写入 bare 键保持原结构不变', () => {
    const routes = appRoutes({
      pages: [
        { label: '普通页', url: '/home', schema: { type: 'page', body: 'H' } },
        { label: '显式 false', url: '/explicit-false', bare: false, schema: { type: 'page', body: 'F' } },
        { label: '无壳页', url: '/login', bare: true, visible: false, schema: { type: 'page', body: 'L' } },
      ],
    })
    expect('bare' in routes[0]).toBe(false)
    expect('bare' in routes[1]).toBe(false)
    expect(routes[2].bare).toBe(true)
    expect(routes[2].path).toBe('/login')
    expect(routes[2].visible).toBe(false)

    const m = appMatchRoute(routes, '/login')
    expect(m?.route.bare).toBe(true)
    expect(appMatchRoute(routes, '/home')?.route.bare).toBeUndefined()
  })

  it('嵌套分组下的 bare 子页同样保留标记，导航展平不影响匹配', () => {
    const routes = appRoutes({
      pages: [
        {
          label: '分组',
          children: [
            { label: '隐藏回调', url: 'callback/:ticket', bare: true, schema: { type: 'page', body: 'CB' } },
          ],
        },
      ],
    })
    const child = routes[0].children[0]
    expect(child.path).toBe('/callback/:ticket')
    expect(child.bare).toBe(true)
    expect(appMatchRoute(routes, '/callback/abc')?.route.bare).toBe(true)
    // visible 默认 true 时出现在 appNav 中，bare 本身不隐式改 visible
    const nav = appNav({ pages: [{ label: '无壳可见', url: '/bare-vis', bare: true, schema: { type: 'page' } }] })
    expect(nav).toHaveLength(1)
    expect(nav[0].bare).toBe(true)
  })
})
