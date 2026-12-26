import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<{ app: ReturnType<typeof embed>; host: HTMLElement }> = []
const origHref = window.location.href

afterEach(() => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.app.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  window.history.replaceState({}, '', origHref.split('#')[0])
  vi.restoreAllMocks()
})

function mount(schema: unknown, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = embed(host, schema, undefined, { notify: () => {}, ...(env || {}) })
  mounts.push({ app, host })
  return { host, scoped: app }
}

function setHash(hash: string) {
  window.history.replaceState({}, '', `${window.location.pathname}${window.location.search}${hash}`)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

function pushHash(hash: string) {
  const url = new URL(window.location.href)
  window.history.pushState({}, '', `${url.pathname}${url.search}${hash}`)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

async function typeInput(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
}

const navButtons = (host: ParentNode) => [...host.querySelectorAll<HTMLElement>('.vamis-app__nav')]

const basePages = () => [
  { label: '首页', url: '/home', schema: { type: 'page', body: '首页正文内容' } },
  { label: '详情', url: '/detail', schema: { type: 'page', body: '详情正文内容' } },
]

describe('通用 App pages[].bare 无壳路由（设计 §11 补充定稿）', () => {
  it('初始命中 bare:true 路由时只渲染该页 Schema，不渲染侧栏/顶栏/面包屑/页脚壳，App 仍持有 hash 与 query/params', async () => {
    window.history.replaceState({}, '', '/index.html#/login?from=portal')
    const { host } = mount({
      type: 'app',
      brandName: '企业后台',
      header: [{ type: 'tpl', tpl: '顶部自定义槽' }],
      footer: [{ type: 'tpl', tpl: '底部自定义槽' }],
      asideBefore: [{ type: 'tpl', tpl: '侧栏自定义槽' }],
      pages: [
        ...basePages(),
        {
          label: '无壳页',
          url: '/login',
          bare: true,
          visible: false,
          schema: { type: 'page', body: { type: 'tpl', tpl: '无壳内容-from:${query.from}' } },
        },
        {
          label: '参数无壳',
          url: '/callback/:ticket',
          bare: true,
          visible: false,
          schema: { type: 'page', body: { type: 'tpl', tpl: '回调票据:${params.ticket}' } },
        },
      ],
    })
    await vi.waitFor(() => expect(host.textContent).toContain('无壳内容-from:portal'))

    const root = host.querySelector('[data-vamis-app]')!
    expect(root).toBeTruthy()
    expect(host.querySelector('.vamis-app__nav')).toBeNull()
    expect(host.querySelector('.vamis-app__brand')).toBeNull()
    expect(host.querySelector('.vamis-app__breadcrumb')).toBeNull()
    expect(host.querySelector('.vamis-app__main')).toBeNull()
    expect(host.textContent).not.toContain('顶部自定义槽')
    expect(host.textContent).not.toContain('底部自定义槽')
    expect(host.textContent).not.toContain('侧栏自定义槽')
    expect(host.textContent).not.toContain('首页正文内容')
    expect(window.location.hash).toBe('#/login?from=portal')

    // 参数化 bare 路由同样无壳并拿到 params
    setHash('#/callback/tk_888')
    await vi.waitFor(() => expect(host.textContent).toContain('回调票据:tk_888'))
    expect(host.querySelector('.vamis-app__nav')).toBeNull()
    expect(host.querySelector('.vamis-app__breadcrumb')).toBeNull()
  })

  it('默认（省略 bare）与显式 bare:false 的 DOM 完全一致且保持完整壳', async () => {
    window.history.replaceState({}, '', '/index.html#/home')
    const s1 = {
      type: 'app',
      brandName: '标准壳',
      footer: [{ type: 'tpl', tpl: '标准页脚' }],
      pages: basePages(),
    }
    const s2 = {
      ...s1,
      pages: basePages().map((p) => ({ ...p, bare: false })),
    }
    const a = mount(s1)
    const b = mount(s2)
    await vi.waitFor(() => expect(a.host.textContent).toContain('首页正文内容'))
    await vi.waitFor(() => expect(b.host.textContent).toContain('首页正文内容'))

    expect(a.host.querySelector('.vamis-app__nav')).toBeTruthy()
    expect(a.host.querySelector('.vamis-app__brand')?.textContent).toBe('标准壳')
    expect(a.host.querySelector('.vamis-app__breadcrumb')).toBeTruthy()
    expect(a.host.querySelector('.vamis-app__main')).toBeTruthy()
    expect(a.host.textContent).toContain('标准页脚')
    expect(a.host.innerHTML).toBe(b.host.innerHTML)
  })

  it('在普通壳路由与 bare 路由间双向切换：壳随命中页正确出现/消失，hash 由 App 更新', async () => {
    window.history.replaceState({}, '', '/index.html#/home')
    const { host } = mount({
      type: 'app',
      brandName: '壳品牌',
      pages: [
        ...basePages(),
        { label: '无壳页', url: '/login', bare: true, schema: { type: 'page', body: 'BARE_BODY' } },
      ],
    })
    await vi.waitFor(() => expect(host.textContent).toContain('首页正文内容'))
    expect(host.querySelector('.vamis-app__nav')).toBeTruthy()

    // 点击菜单进入 bare 页（走 App setRouteHash 与位置提交）
    const target = navButtons(host).find((b) => b.textContent?.trim() === '无壳页')!
    expect(target).toBeTruthy()
    target.click()
    await vi.waitFor(() => expect(host.textContent).toContain('BARE_BODY'))
    expect(host.textContent).not.toContain('首页正文内容')
    expect(host.querySelector('.vamis-app__nav')).toBeNull()
    expect(host.querySelector('.vamis-app__brand')).toBeNull()
    expect(window.location.hash).toBe('#/login')

    // 再从 bare 页经 hash 导航回普通壳页
    setHash('#/detail')
    await vi.waitFor(() => expect(host.textContent).toContain('详情正文内容'))
    expect(host.textContent).not.toContain('BARE_BODY')
    expect(host.querySelector('.vamis-app__nav')).toBeTruthy()
    expect(host.querySelector('.vamis-app__brand')?.textContent).toBe('壳品牌')
    expect(host.querySelector('.vamis-app__breadcrumb')?.textContent).toContain('详情')
  })

  it('bare 页内的脏表单离开保护守卫仍由 App 执行：取消离开留在 bare 页，确认后放行', async () => {
    window.history.replaceState({}, '', '/index.html#/bare-guard')
    const confirmMock = vi.fn(async () => false)
    const { host } = mount(
      {
        type: 'app',
        brandName: '守卫壳',
        pages: [
          { label: '普通页', url: '/plain-target', schema: { type: 'page', body: 'PLAIN_TARGET' } },
          {
            label: '无壳表单',
            url: '/bare-guard',
            bare: true,
            schema: {
              type: 'page',
              body: [
                {
                  type: 'form',
                  promptPageLeave: true,
                  actions: [{ type: 'submit', label: '保存' }],
                  body: [{ type: 'input-text', name: 'draft', label: '草稿' }],
                },
              ],
            },
          },
        ],
      },
      { confirm: confirmMock },
    )
    await vi.waitFor(() => expect(host.querySelector('input.vamis-text-control__native, .vamis-form input')).toBeTruthy())
    expect(host.querySelector('.vamis-app__nav')).toBeNull()

    const input = host.querySelector<HTMLInputElement>('input.vamis-text-control__native, .vamis-form input')!
    await typeInput(input, '未保存草稿内容')

    // 外部 hash 变化离开 bare 页：守卫弹确认，取消则回退到 bare 页 hash 且页面不丢
    pushHash('#/plain-target')
    await vi.waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(window.location.hash).toBe('#/bare-guard'), { timeout: 2000 })
    await new Promise((r) => setTimeout(r, 80))
    expect(window.location.hash).toBe('#/bare-guard')
    expect(input.isConnected || host.textContent).toBeTruthy()
    expect(host.querySelector('.vamis-app__nav')).toBeNull()
    expect(host.textContent).not.toContain('PLAIN_TARGET')

    // 确认后允许离开并进入普通壳页
    confirmMock.mockResolvedValueOnce(true)
    pushHash('#/plain-target')
    await vi.waitFor(() => expect(host.textContent).toContain('PLAIN_TARGET'), { timeout: 2000 })
    expect(host.querySelector('.vamis-app__nav')).toBeTruthy()
  })
})
