import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { VamisRoot, type PlainObject, type RendererEnv, type SchemaObject } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'
import { embed, type VamisScoped } from '../src/embed'

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
})

async function settle() {
  for (let i = 0; i < 6; i += 1) await nextTick()
  await new Promise((r) => setTimeout(r, 30))
  await nextTick()
}

function makeFormSchema(source: unknown): SchemaObject {
  return {
    type: 'form',
    body: [
      { type: 'select', name: 'sel', label: '选择', source },
      { type: 'tree-select', name: 'tsel', label: '树选', source },
      { type: 'cascader-select', name: 'cs', label: '级联', source },
      { type: 'picker', name: 'pk', label: '挑选', source },
    ],
  }
}

describe('[vamis-extension] M3.1 选项组件 source 经 requestApi 统一收口', () => {
  it('Select / TreeSelect / cascader-select / Picker 的 source:{operation} 经 handler 取数且零 HTTP fetcher 调用', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { items: [] } }))
    const opHandler = vi.fn(async () => ({
      status: 0,
      data: { items: [{ label: '选项甲', value: 'a' }, { label: '选项乙', value: 'b' }] },
    }))
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app: App = createApp({
      render: () =>
        h(VamisRoot, {
          schema: makeFormSchema({ operation: 'demo.m3.options' }),
          env: {
            fetcher: fetcher as RendererEnv['fetcher'],
            operations: { 'demo.m3.options': opHandler },
            notify: vi.fn(),
          },
        }),
    })
    app.use(createPinia())
    app.mount(host)
    cleanups.push(() => {
      app.unmount()
      host.remove()
    })
    await settle()

    expect(opHandler.mock.calls.length).toBeGreaterThanOrEqual(4)
    expect(fetcher).not.toHaveBeenCalled()

    // 打开 select 下拉验证远程选项真实渲染
    const selectInput = host.querySelector<HTMLElement>('.vamis-form-item[data-name="sel"] .vamis-select__input')
    expect(selectInput).toBeTruthy()
    selectInput!.click()
    await settle()
    const labels = Array.from(document.querySelectorAll('.vamis-select__item-label')).map((n) => (n.textContent || '').trim())
    expect(labels).toContain('选项甲')
  })

  it('vamis.embed 入口下未注册 operation 的 source 拒绝请求且零网络回落、不发 fetcher', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { items: [{ label: '不应出现', value: 'x' }] } }))
    const notify = vi.fn()
    const sdkHost = document.createElement('div')
    document.body.appendChild(sdkHost)
    const scoped: VamisScoped = embed(
      sdkHost,
      makeFormSchema({ operation: 'demo.m3.missing' }),
      {},
      { fetcher: fetcher as RendererEnv['fetcher'], operations: {}, notify } as never,
    )
    cleanups.push(() => scoped.unmount())
    await settle()
    await settle()

    expect(fetcher).not.toHaveBeenCalled()
    expect(sdkHost.textContent).not.toContain('不应出现')
    expect(notify.mock.calls.some((args) => args[0] === 'error' && String(args[1]).includes('Unregistered SDK operation'))).toBe(true)
  })

  it('HTTP url source 返回裸 items 数组信封时经 normalizePayload 后选项组件正常解析', async () => {
    const fetcher = vi.fn(async (api: { url?: string }) => {
      if (String(api?.url).startsWith('/api/m3-url-options')) {
        return { items: [{ label: 'HTTP选项', value: 'http1' }], count: 1 }
      }
      return { status: 0, data: {} }
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app: App = createApp({
      render: () =>
        h(VamisRoot, {
          schema: { type: 'select', name: 'urlSel', label: 'URL选择', source: { url: '/api/m3-url-options' } } as SchemaObject,
          env: { fetcher: fetcher as RendererEnv['fetcher'], notify: vi.fn() } as Partial<RendererEnv>,
          data: {} as PlainObject,
        }),
    })
    app.use(createPinia())
    app.mount(host)
    cleanups.push(() => {
      app.unmount()
      host.remove()
    })
    await settle()

    expect(fetcher).toHaveBeenCalledTimes(1)
    const selectInput = host.querySelector<HTMLElement>('.vamis-select__input')
    expect(selectInput).toBeTruthy()
    selectInput!.click()
    await settle()
    const labels = Array.from(document.querySelectorAll('.vamis-select__item-label')).map((n) => (n.textContent || '').trim())
    expect(labels).toContain('HTTP选项')
  })
})
