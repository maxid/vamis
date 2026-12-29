import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { createPinia } from 'pinia'
import VamisRoot from '../../vamis-core/src/VamisRoot.vue'
import '@maxid-open/vamis'
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'

function mountRoot(initialSchema: Record<string, unknown>, env: Record<string, unknown> = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const schemaRef = ref<Record<string, unknown>>(initialSchema)
  const app = createApp(defineComponent({
    setup: () => () => h(VamisRoot, { schema: schemaRef.value, env: { parseLocation: false, ...env } }),
  }))
  app.use(createPinia())
  app.mount(host)
  return { host, app, schemaRef }
}

async function flush(times = 8, waitMs = 25) {
  for (let i = 0; i < times; i++) {
    await nextTick()
    await new Promise((r) => setTimeout(r, waitMs))
  }
}

describe('浮层层级、input-tree source 恢复与无 api 表单消息回归', () => {
  beforeEach(() => {
    registerProRenderers()
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('Select 打开后外层 .vamis-overlay 带 vamis-overlay--popover（不在 Modal 下掉到 dropdown 1000）', async () => {
    const { host, app } = mountRoot({
      type: 'page',
      body: [{ type: 'select', name: 'status', label: '状态', options: [{ label: '启用', value: 'enabled' }, { label: '停用', value: 'disabled' }] }],
    })
    await flush(4)
    const trigger = host.querySelector('.vamis-select__input') as HTMLElement
    trigger.click()
    await vi.waitFor(() => expect(document.querySelector('.vamis-select__popover')).toBeTruthy(), { timeout: 3000 })
    await flush(2)
    const outer = document.querySelector('.vamis-overlay.vamis-overlay--popover') || document.querySelector('.vamis-overlay')
    expect(outer).toBeTruthy()
    expect(outer!.classList.contains('vamis-overlay--popover')).toBe(true)
    expect(outer!.querySelector('.vamis-select__popover')).toBeTruthy()
    app.unmount()
    host.remove()
  })

  it('input-tree source 在 schema 引用重建后保持/恢复远程选项，且乱序旧响应不覆盖新数据', async () => {
    let call = 0
    const deferreds: Array<(v: unknown) => void> = []
    const fetcher = vi.fn(() => {
      const idx = call++
      return new Promise((resolve) => {
        deferreds[idx] = resolve
      })
    })
    const makePage = () => ({
      type: 'page',
      body: [{ type: 'input-tree', label: false, source: { url: '/api/tree-source' }, valueField: 'value', labelField: 'label' }],
    })
    const { app, schemaRef } = mountRoot(makePage(), { fetcher })
    await flush(4, 10)
    expect(fetcher).toHaveBeenCalledTimes(1)
    deferreds[0]!({ status: 0, msg: '', data: [{ label: '初始甲', value: 'a' }, { label: '初始乙', value: 'b' }] })
    await flush(6, 15)
    expect(document.body.textContent).toContain('初始甲')
    expect(document.querySelector('.vamis-tree__placeholder')).toBeNull()

    // 外层 schema 引用替换触发重拉：在请求未回前旧数据仍在（不清空为暂无数据）
    schemaRef.value = makePage()
    await flush(4, 10)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(document.querySelector('.vamis-tree__placeholder')).toBeNull()

    // 第三次更新触发最新 seq，第二次慢响应后到也不覆盖最新结果
    schemaRef.value = makePage()
    await flush(4, 10)
    expect(fetcher).toHaveBeenCalledTimes(3)
    deferreds[2]!({ status: 0, msg: '', data: [{ label: '最新丙', value: 'c' }] })
    await flush(6, 15)
    deferreds[1]!({ status: 0, msg: '', data: [{ label: '过期丁', value: 'd' }] })
    await flush(6, 15)
    expect(document.body.textContent).toContain('最新丙')
    expect(document.body.textContent).not.toContain('过期丁')

    app.unmount()
  })

  it('无 api 表单支持 messages.saveSuccess 自定义/空串静默且默认提示保持不变', async () => {
    const notify = vi.fn()
    const custom = mountRoot({
      type: 'form',
      wrapWithPanel: true,
      messages: { saveSuccess: '偏好已写入本地' },
      body: [{ type: 'input-text', name: 'a', label: 'A' }],
      actions: [{ type: 'submit', label: '保存' }],
    }, { notify })
    await flush(4)
    ;(custom.host.querySelector('button') as HTMLButtonElement).click()
    await flush(5)
    expect(notify.mock.calls.some((c) => c[0] === 'success' && String(c[1]).includes('偏好已写入本地'))).toBe(true)
    expect(notify.mock.calls.some((c) => String(c[1]).includes('未配置 api'))).toBe(false)
    custom.app.unmount()

    notify.mockClear()
    const silent = mountRoot({
      type: 'form',
      wrapWithPanel: true,
      messages: { saveSuccess: '' },
      body: [{ type: 'input-text', name: 'a', label: 'A' }],
      actions: [{ type: 'submit', label: '保存' }],
    }, { notify })
    await flush(4)
    ;(silent.host.querySelector('button') as HTMLButtonElement).click()
    await flush(5)
    expect(notify.mock.calls.filter((c) => c[0] === 'success')).toHaveLength(0)
    silent.app.unmount()

    notify.mockClear()
    const legacy = mountRoot({
      type: 'form',
      wrapWithPanel: true,
      body: [{ type: 'input-text', name: 'a', label: 'A' }],
      actions: [{ type: 'submit', label: '保存' }],
    }, { notify })
    await flush(4)
    ;(legacy.host.querySelector('button') as HTMLButtonElement).click()
    await flush(5)
    expect(notify.mock.calls.some((c) => c[0] === 'success' && String(c[1]).includes('已提交'))).toBe(true)
    legacy.app.unmount()
  })
})
