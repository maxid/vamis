// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, type App } from 'vue'
import { createPinia } from 'pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'
import { compileProNode, validateProCrudSpec } from '@maxid-open/vamis-pro'
import { parseSchemaText, stringifyYaml } from '@maxid-open/vamis-core/authoring'

registerProRenderers()

interface Mounted {
  host: HTMLElement
  app: App
}

const mountedList: Mounted[] = []

afterEach(() => {
  while (mountedList.length) {
    const m = mountedList.pop()!
    m.app.unmount()
    m.host.remove()
  }
  document.body.innerHTML = ''
  window.history.replaceState({}, '', '/index.html')
  vi.restoreAllMocks()
})

function mountSchema(schema: SchemaObject): Mounted {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const env = {
    fetcher: async () => ({
      status: 0,
      msg: '',
      data: {
        items: [{ id: 1, code: 'A-001', name: '一号资产', status: 'on' }],
        total: 1,
      },
    }),
    notify: () => undefined,
    locale: 'zh-CN',
    parseLocation: false,
  }
  const app = createApp(defineComponent({
    setup() {
      return () => h(VamisRoot, { schema, env: env as never })
    },
  }))
  app.use(createPinia())
  app.mount(host)
  const entry = { host, app }
  mountedList.push(entry)
  return entry
}

function domSignature(host: HTMLElement) {
  const ths = Array.from(host.querySelectorAll('th')).map((el) => (el.textContent || '').trim())
  const inputs = Array.from(host.querySelectorAll('input, select, textarea')).map((el) => ({
    tag: el.tagName.toLowerCase(),
    type: el.getAttribute('type') || '',
    name: el.getAttribute('name') || '',
  }))
  const buttons = Array.from(host.querySelectorAll('button')).map((el) => (el.textContent || '').trim()).filter(Boolean)
  const rows = Array.from(host.querySelectorAll('tbody tr')).map((el) => (el.textContent || '').trim())
  const labels = Array.from(host.querySelectorAll('label')).map((el) => (el.textContent || '').trim()).filter(Boolean)
  return { ths, inputs, buttons, rows, labels }
}

async function waitUntil(check: () => boolean): Promise<void> {
  await vi.waitFor(() => {
    if (!check()) throw new Error('condition not met yet')
  }, { timeout: 5000, interval: 40 })
}

describe('CodeGen 防漂移：Node 预展开普通 Schema 与运行时 pro-* 渲染 DOM 一致', () => {
  it('pro-resource（含 crudSpec + 字段 + 弹层配置）经纯函数/YAML 预展开后与运行时渲染 DOM 结构一致', async () => {
    const proNode: SchemaObject = {
      type: 'pro-resource',
      title: '资产管理',
      crudSpec: {
        resource: 'asset',
        presentation: 'dialog',
        detail: { enabled: true, presentation: 'drawer' },
        fields: [
          { name: 'code', label: '编码', type: 'input-text', filterable: true, required: true },
          { name: 'name', label: '名称', type: 'input-text', filterable: true },
          {
            name: 'status',
            label: '状态',
            type: 'select',
            options: [{ label: '启用', value: 'on' }, { label: '停用', value: 'off' }],
          },
        ],
        actions: {
          list: '/api/assets',
          create: { url: '/api/assets', method: 'post', presentation: 'dialog' },
          update: { url: '/api/assets/${id}', method: 'put' },
          remove: { url: '/api/assets/${id}', method: 'delete' },
        },
      },
    }
    expect(validateProCrudSpec(proNode.crudSpec)).toEqual([])

    // 模拟宿主 CodeGen/Eject 轨道：纯函数展开 → 序列化为 YAML → 再解析（模拟 src/schema/*.yaml 落盘）
    const expanded = compileProNode(proNode)
    const expandedFromYaml = parseSchemaText(stringifyYaml(expanded)) as SchemaObject
    expect(expandedFromYaml).toEqual(expanded)
    expect(expandedFromYaml.type).toBe('crud')

    const a = mountSchema(proNode)
    const b = mountSchema(expandedFromYaml)

    await waitUntil(() =>
      a.host.querySelectorAll('tbody tr').length >= 1 &&
      b.host.querySelectorAll('tbody tr').length >= 1 &&
      (a.host.textContent || '').includes('A-001') &&
      (b.host.textContent || '').includes('A-001'),
    )
    // 再让两个实例把异步筛选/工具栏补齐到同一稳定帧
    await new Promise((r) => setTimeout(r, 150))

    const sa = domSignature(a.host)
    const sb = domSignature(b.host)
    expect(sa.ths.length).toBeGreaterThan(0)
    expect(sa.inputs.length).toBeGreaterThan(0)
    expect(sa.rows.join(' ')).toContain('A-001')
    expect(sb).toEqual(sa)
  })

  it('pro-page（layout: form + fields 自动接线）经预展开后与运行时渲染 DOM 一致', async () => {
    const proNode: SchemaObject = {
      type: 'pro-page',
      layout: 'form',
      title: '资产档案表单',
      fields: [
        { name: 'code', label: '资产编码', type: 'input-text', required: true },
        { name: 'count', label: '数量', type: 'input-number' },
        { name: 'enabled', label: '启用', type: 'switch' },
      ],
    }
    const expanded = compileProNode(proNode)
    expect(expanded.type).not.toBe('pro-page')

    const a = mountSchema(proNode)
    const b = mountSchema(expanded)

    await waitUntil(() => a.host.querySelectorAll('input').length >= 2 && b.host.querySelectorAll('input').length >= 2)
    await new Promise((r) => setTimeout(r, 80))

    const sa = domSignature(a.host)
    const sb = domSignature(b.host)
    expect(sa.inputs.length).toBeGreaterThanOrEqual(2)
    expect(sa.labels.join(' ')).toContain('资产编码')
    expect(sb).toEqual(sa)
  })

  it('pro-login（mode: password）经预展开后与运行时渲染输入框结构一致', async () => {
    window.history.replaceState({}, '', '/login')
    const proNode: SchemaObject = {
      type: 'pro-login',
      mode: 'password',
      api: '/api/auth/login',
      title: '账号登录',
    }
    const expanded = compileProNode(proNode)
    const a = mountSchema(proNode)
    const b = mountSchema(expanded)

    await waitUntil(() => a.host.querySelectorAll('input').length >= 2 && b.host.querySelectorAll('input').length >= 2)
    const sa = domSignature(a.host)
    const sb = domSignature(b.host)
    expect(sa.inputs.length).toBeGreaterThanOrEqual(2)
    expect(sb.inputs).toEqual(sa.inputs)
  })
})
