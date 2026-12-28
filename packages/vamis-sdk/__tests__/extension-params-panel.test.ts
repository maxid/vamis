import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import type { PlainObject, SchemaObject } from '@maxid-open/vamis-core'
import { instantiateSchemaTemplate, computeSchemaHash, type UiTemplate } from '@maxid-open/vamis-core/template'
import { TemplateParamsPanel, type TemplateParamsApplyPayload } from '@maxid-open/vamis/template-panel'
import '@maxid-open/vamis'

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
})

async function settle() {
  for (let i = 0; i < 4; i += 1) await nextTick()
  await new Promise((r) => setTimeout(r, 20))
  await nextTick()
}

function makeParamsTemplate(): UiTemplate {
  return {
    apiVersion: 'vamis.template/v1',
    kind: 'UiTemplate',
    metadata: { name: 'm6-param-panel-demo', version: '1.0.0' },
    spec: {
      params: {
        type: 'object',
        required: ['title'],
        properties: {
          title: { type: 'string', title: '页面标题', minLength: 1, default: '默认标题' },
          btnLabel: { type: 'string', title: '按钮文案', default: '执行' },
          max: { type: 'integer', title: '最大条数', minimum: 1, maximum: 50, default: 10 },
          mode: { type: 'string', title: '模式', enum: ['compact', 'normal'], default: 'compact' },
        },
      },
      bindings: [
        { from: 'title', to: '/title', transform: 'literal' },
        { from: 'btnLabel', to: '/body/1/label', transform: 'literal' },
      ],
      schema: {
        type: 'page',
        title: '骨架默认',
        body: [
          { type: 'tpl', tpl: '模式：{{ $param.mode }}', className: 'm6-mode-tpl' },
          { type: 'button', label: '执行' },
        ],
      },
    },
  }
}

function mountPanel(propsFactory: () => Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app: App = createApp({
    render: () => h(TemplateParamsPanel as never, propsFactory() as never),
  })
  app.use(createPinia())
  app.mount(host)
  let alive = true
  const unmount = () => {
    if (!alive) return
    alive = false
    app.unmount()
    host.remove()
  }
  cleanups.push(unmount)
  return { host, unmount }
}

async function typeInput(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}

describe('[vamis-extension] M6 第 0 档模板参数面板（零 vamis-editor 依赖）', () => {
  it('参数表单真渲染、草稿实时预览与确认 apply 分离、事件载荷含 hash/sourceMap 且不加载编辑器外壳', async () => {
    const tpl = makeParamsTemplate()
    const state = reactive({ params: undefined as PlainObject | undefined })
    const applies: TemplateParamsApplyPayload[] = []
    const { host } = mountPanel(() => ({
      template: tpl,
      modelValue: state.params,
      'onUpdate:modelValue': (v: PlainObject) => {
        state.params = v
      },
      onApply: (p: TemplateParamsApplyPayload) => {
        applies.push(p)
      },
    }))
    await settle()

    expect(host.querySelector('[data-template-panel]')).toBeTruthy()
    expect(host.querySelector('.vamis-editor-shell')).toBeNull()
    const titleInput = host.querySelector<HTMLInputElement>('input[name="title"]')
    expect(titleInput).toBeTruthy()
    expect(titleInput!.value).toBe('默认标题')
    expect(host.querySelector('[data-template-panel-preview]')?.textContent).toContain('默认标题')

    await typeInput(titleInput!, '巡检模板页')
    expect(state.params?.title).toBe('巡检模板页')
    expect(host.querySelector('[data-template-panel-preview]')?.textContent).toContain('巡检模板页')
    expect(applies).toHaveLength(0)

    ;(host.querySelector('[data-template-panel-apply]') as HTMLButtonElement).click()
    await settle()
    expect(applies).toHaveLength(1)
    expect(applies[0].schema.title).toBe('巡检模板页')
    expect(applies[0].hash).toBe(computeSchemaHash(applies[0].schema))
    expect(applies[0].baseSchemaHash).toBe(applies[0].hash)
    expect(applies[0].forceReset).toBe(false)
    expect(applies[0].params.title).toBe('巡检模板页')
    expect(applies[0].sourceMap['/title']).toBe('/title')
  })

  it('必填参数清空触发参数校验失败：拦截 apply、展示错误并发出 TEMPLATE_PARAMS_INVALID 诊断', async () => {
    const tpl = makeParamsTemplate()
    const applies: TemplateParamsApplyPayload[] = []
    const diagnostics: Array<Array<{ code: string; jsonPointer: string }>> = []
    const { host } = mountPanel(() => ({
      template: tpl,
      onApply: (p: TemplateParamsApplyPayload) => applies.push(p),
      onDiagnostics: (d: Array<{ code: string; jsonPointer: string }>) => diagnostics.push(d),
    }))
    await settle()

    const titleInput = host.querySelector<HTMLInputElement>('input[name="title"]')!
    await typeInput(titleInput, '')
    ;(host.querySelector('[data-template-panel-apply]') as HTMLButtonElement).click()
    await settle()

    expect(applies).toHaveLength(0)
    expect(host.querySelector('[data-template-panel-error]')).toBeTruthy()
    expect(diagnostics.length).toBeGreaterThan(0)
    expect(diagnostics.at(-1)?.[0]?.code).toBe('TEMPLATE_PARAMS_INVALID')
    expect(diagnostics.at(-1)?.[0]?.jsonPointer).toBe('/params/title')
  })

  it('手改防覆盖：默认保留人工 Schema 并显示提示、普通应用被拦下，点「从模板重置」才 forceReset 应用', async () => {
    const tpl = makeParamsTemplate()
    const baseInst = instantiateSchemaTemplate(tpl, {})
    expect(baseInst.ok).toBe(true)
    if (!baseInst.ok) return
    const storedSchema = JSON.parse(JSON.stringify(baseInst.schema)) as SchemaObject
    const baseHash = computeSchemaHash(storedSchema)
    const humanCurrent: SchemaObject = { ...structuredClone(storedSchema), title: '人工改过的页面标题' }

    const applies: TemplateParamsApplyPayload[] = []
    const { host } = mountPanel(() => ({
      template: tpl,
      currentSchema: humanCurrent,
      baseSchema: storedSchema,
      baseSchemaHash: baseHash,
      onApply: (p: TemplateParamsApplyPayload) => applies.push(p),
    }))
    await settle()

    expect(host.querySelector('[data-template-panel-modified]')).toBeTruthy()
    expect(host.querySelector('[data-template-panel-preview]')?.textContent).toContain('人工改过的页面标题')
    expect(host.querySelector('[data-template-panel-preview]')?.textContent).not.toContain('默认标题')

    const titleInput = host.querySelector<HTMLInputElement>('input[name="title"]')!
    await typeInput(titleInput, '新参数标题')
    ;(host.querySelector('[data-template-panel-apply]') as HTMLButtonElement).click()
    await settle()
    expect(applies).toHaveLength(0)
    expect(host.querySelector('[data-template-panel-preview]')?.textContent).toContain('人工改过的页面标题')

    const resetBtn = host.querySelector<HTMLButtonElement>('[data-template-panel-reset]')
    expect(resetBtn).toBeTruthy()
    resetBtn!.click()
    await settle()
    expect(applies).toHaveLength(1)
    expect(applies[0].forceReset).toBe(true)
    expect(applies[0].schema.title).toBe('新参数标题')
    expect(host.querySelector('[data-template-panel-preview]')?.textContent).toContain('新参数标题')
  })

  it('同页两个面板实例参数与预览互不串扰，卸载后 documentElement 主题属性不残留', async () => {
    const beforeTheme = document.documentElement.getAttribute('data-theme')
    const beforeAccent = document.documentElement.getAttribute('data-accent')
    const tpl = makeParamsTemplate()
    const { host: h1, unmount: unmount1 } = mountPanel(() => ({ template: tpl }))
    const { host: h2 } = mountPanel(() => ({ template: tpl }))
    await settle()
    await typeInput(h1.querySelector<HTMLInputElement>('input[name="title"]')!, '面板A专属')
    expect(h1.textContent).toContain('面板A专属')
    expect(h2.textContent).not.toContain('面板A专属')
    expect(h2.querySelector<HTMLInputElement>('input[name="title"]')?.value).toBe('默认标题')

    unmount1()
    expect(document.documentElement.getAttribute('data-theme')).toBe(beforeTheme)
    expect(document.documentElement.getAttribute('data-accent')).toBe(beforeAccent)
    expect(h2.querySelector('input[name="title"]')).toBeTruthy()
  })
})
