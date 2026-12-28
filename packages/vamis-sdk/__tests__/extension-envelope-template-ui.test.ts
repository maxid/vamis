import { createApp, defineComponent, h, nextTick, type App, type Component } from 'vue'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { VamisRoot, parseSchemaText, type PlainObject, type SchemaObject } from '@maxid-open/vamis-core'
import { createEnvelopeRegistry, applyEnvelopeCodecPatch, provideEnvelopeRegistry, useEnvelopeRegistry, type EnvelopeRegistry } from '@maxid-open/vamis-core/envelope'
import { instantiateSchemaTemplate, paramsToFormSchema, type UiTemplate } from '@maxid-open/vamis-core/template'
import { validateSchema } from '@maxid-open/vamis-core/schema-ops'
import '@maxid-open/vamis'
import { embed, type VamisScoped } from '../src/embed'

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

function makeInteractiveTemplate(): UiTemplate {
  return {
    apiVersion: 'vamis.template/v1',
    kind: 'UiTemplate',
    metadata: { name: 'demo-filter-panel', version: '1.0.0', title: '筛选面板模板' },
    spec: {
      params: {
        type: 'object',
        required: ['title'],
        properties: {
          title: { type: 'string', title: '面板标题', default: '默认面板' },
          placeholder: { type: 'string', title: '输入提示', default: '请输入关键字' },
          density: { type: 'string', title: '密度', enum: ['comfortable', 'compact'], default: 'compact' },
          enabled: { type: 'boolean', title: '启用', default: true },
          maxCount: { type: 'integer', title: '上限', minimum: 1, maximum: 50, default: 10 },
        },
      },
      bindings: [
        { from: 'title', to: '/title', transform: 'literal' },
        { from: 'placeholder', to: '/body/0/body/0/placeholder', transform: 'literal' },
      ],
      slots: [
        {
          name: 'extraFields',
          path: '/body/0/body',
          mode: 'appendItems',
          acceptTypes: ['input-text', 'select'],
          maxItems: 4,
        },
      ],
      schema: {
        type: 'page',
        title: '占位标题',
        body: [
          {
            type: 'form',
            name: 'demoForm',
            body: [
              {
                type: 'input-text',
                name: 'keyword',
                label: '关键字',
                placeholder: '默认提示',
              },
            ],
          },
          {
            type: 'button',
            label: '执行动作',
            className: 'demo-run-btn',
            onEvent: {
              click: {
                actions: [{ actionType: 'demoTrack', args: { from: 'template' } }],
              },
            },
          },
          {
            type: 'tpl',
            tpl: '运行时计数：${count}',
            className: 'demo-count-tpl',
          },
        ],
      },
      requirements: { renderers: ['page', 'form', 'input-text', 'button', 'tpl'] },
    },
  }
}

function mountRoot(schema: SchemaObject, data: PlainObject = {}, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app: App = createApp({
    render: () => h(VamisRoot as Component, { schema, data, env }),
  })
  app.use(createPinia())
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

describe('[vamis-extension] E3 模板与信封产物双入口运行时验收', () => {
  it('provideEnvelopeRegistry / useEnvelopeRegistry 在 Vue 组件树内正确注入实例级注册表', async () => {
    const reg = createEnvelopeRegistry()
    let received: EnvelopeRegistry | undefined
    const Child = defineComponent({
      setup() {
        received = useEnvelopeRegistry()
        return () => h('span')
      },
    })
    const Host = defineComponent({
      setup() {
        provideEnvelopeRegistry(reg)
        return () => h(Child)
      },
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(Host)
    app.mount(host)
    cleanups.push(() => {
      app.unmount()
      host.remove()
    })
    expect(received).toBe(reg)
  })

  it('实例化产物脱离模板工具即可被 VamisRoot 与 vamis.embed 一致渲染、渲染槽位与事件动作一致', async () => {
    const tpl = makeInteractiveTemplate()
    const res = instantiateSchemaTemplate(tpl, { title: '设备筛选' }, {
      slotValues: { extraFields: [{ type: 'input-text', name: 'region', label: '区域', placeholder: '选择区域' }] },
    })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(validateSchema(res.schema, { availableTypes: ['page', 'form', 'input-text', 'button', 'tpl'], customActionTypes: ['demoTrack'] }).valid).toBe(true)

    const calls: string[] = []
    const env = {
      actionHandlers: {
        demoTrack: async (input: Record<string, unknown>) => {
          calls.push(`track:${String(input?.from ?? '')}`)
          return { ok: true }
        },
      },
    }

    const vueHost = mountRoot(res.schema, { count: 42 }, env)
    const sdkHost = document.createElement('div')
    document.body.appendChild(sdkHost)
    const scoped: VamisScoped = embed(sdkHost, res.schema, { data: { count: 42 } }, env)
    cleanups.push(() => scoped.unmount())
    await settle()

    expect(vueHost.textContent).toContain('设备筛选')
    expect(vueHost.querySelector('.demo-count-tpl')?.textContent).toBe('运行时计数：42')
    expect(sdkHost.querySelector('.demo-count-tpl')?.textContent).toBe('运行时计数：42')
    expect(vueHost.querySelector('input[name="keyword"]')?.getAttribute('placeholder')).toBe('请输入关键字')
    expect(sdkHost.querySelector('input[name="keyword"]')?.getAttribute('placeholder')).toBe('请输入关键字')
    expect(vueHost.querySelector('input[name="region"]')).toBeTruthy()
    expect(sdkHost.querySelector('input[name="region"]')).toBeTruthy()

    ;(vueHost.querySelector('.demo-run-btn button') as HTMLButtonElement).click()
    ;(sdkHost.querySelector('.demo-run-btn button') as HTMLButtonElement).click()
    await settle()
    expect(calls).toEqual(['track:template', 'track:template'])
    expect(vueHost.textContent).not.toContain('UiTemplate')
  })

  it('自定义产品信封与内置 UiPage 经 registry.resolveToSchema 投影后双入口一致渲染', async () => {
    const reg = createEnvelopeRegistry()
    const customCodec: Parameters<typeof reg.register>[0] = {
      id: 'demo.screen-envelope',
      match: { apiVersion: 'demo.ir/v1', kind: 'Screen' },
      roundTrip: 'lossless',
      schemaPointer: '/pageModel/tree',
      toSchema: (env) => structuredClone(((env as Record<string, unknown>).pageModel as { tree: SchemaObject }).tree),
    }
    reg.register(customCodec)

    const customEnvelope = {
      apiVersion: 'demo.ir/v1',
      kind: 'Screen',
      meta: { owner: 'ops-team' },
      pageModel: { tree: { type: 'page', title: '协议A页面', body: [{ type: 'tpl', tpl: '来自协议A：${msg}', className: 'proto-a-tpl' }] } },
    }
    const uiPageYaml = [
      'apiVersion: lcdp.ir/v1',
      'kind: UiPage',
      'metadata:',
      '  name: demo-page',
      'spec:',
      '  type: page',
      '  title: 通用IR页',
      '  body:',
      '    - type: tpl',
      '      tpl: 来自UiPage',
      '      className: ui-page-tpl',
    ].join('\n')

    const s1 = reg.resolveToSchema(customEnvelope)
    const s2 = reg.resolveToSchema(parseSchemaText(uiPageYaml))
    const h1 = mountRoot(s1, { msg: 'ok' })
    const sdkHost = document.createElement('div')
    document.body.appendChild(sdkHost)
    const scoped = embed(sdkHost, s2)
    cleanups.push(() => scoped.unmount())
    await settle()

    expect(h1.textContent).toContain('协议A页面')
    expect(h1.querySelector('.proto-a-tpl')?.textContent).toBe('来自协议A：ok')
    expect(sdkHost.querySelector('.ui-page-tpl')?.textContent).toBe('来自UiPage')

    // 运行时入口本身只接普通 Schema：把信封误传给运行时不会被当组件树正常渲染，验证宿主侧必须先 resolveToSchema
    const projectedEnv = {
      apiVersion: 'demo.ir/v1',
      kind: 'ScreenProjection',
      view: { type: 'page', title: '投影预览页', body: [{ type: 'tpl', tpl: '原始预览' }] },
      rawModel: { secret: 'do-not-overwrite' },
    }
    const projCodec: Parameters<typeof reg.register>[0] = {
      id: 'demo.projection',
      match: { apiVersion: 'demo.ir/v1', kind: 'ScreenProjection' },
      roundTrip: 'projected',
      toSchema: (env) => structuredClone(((env as typeof projectedEnv).view)),
      mapPatch: (ops) => ({
        ops: ops.filter((o) => o.path === '/title').map((o) => ({ ...o, path: `/view${o.path}` })),
        unsupported: ops.filter((o) => o.path !== '/title').map((o) => o.path),
      }),
    }
    reg.register(projCodec)
    const patched = applyEnvelopeCodecPatch(projCodec, [
      { op: 'replace', path: '/title', value: '映射后标题' },
      { op: 'add', path: '/footer', value: '无法映射页脚' },
    ], projectedEnv)
    expect(patched.ok).toBe(true)
    expect(patched.unsupported).toEqual(['/footer'])
    expect((patched.envelope as typeof projectedEnv).rawModel).toEqual({ secret: 'do-not-overwrite' })
    const projHost = mountRoot(reg.resolveToSchema(patched.envelope))
    expect(projHost.textContent).toContain('映射后标题')
  })

  it('paramsToFormSchema 第 0 档参数面板真渲染：用户改输入、表单提交载荷直接驱动模板实例化', async () => {
    const tpl = makeInteractiveTemplate()
    const formSchema = paramsToFormSchema(tpl.spec.params, { showSubmit: true, submitLabel: '应用参数' }) as SchemaObject & { api?: unknown }
    formSchema.api = { url: '/mock/capture-params', method: 'post' }

    let captured: Record<string, unknown> | null = null
    const env = {
      fetcher: async (api: { url?: string }, data?: Record<string, unknown>) => {
        if (String(api?.url).includes('/mock/capture-params')) {
          captured = JSON.parse(JSON.stringify(data || {})) as Record<string, unknown>
          return { status: 0, msg: '', data: {} }
        }
        return { status: 0, msg: '', data: {} }
      },
    }
    const sdkHost = document.createElement('div')
    document.body.appendChild(sdkHost)
    const scoped = embed(sdkHost, formSchema, {}, env)
    cleanups.push(() => scoped.unmount())
    await settle()

    const titleInput = sdkHost.querySelector<HTMLInputElement>('input[name="title"]')
    expect(titleInput).toBeTruthy()
    expect(titleInput!.value).toBe('默认面板')
    expect(sdkHost.querySelector('[data-name="density"]')).toBeTruthy()
    expect(sdkHost.querySelector('[data-name="enabled"] input.vamis-switch__input, [data-name="enabled"] [role="switch"]')).toBeTruthy()
    expect(sdkHost.querySelector('[data-name="maxCount"] input')).toBeTruthy()

    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(titleInput!, '运维巡检面板')
    titleInput!.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()

    const submitBtn = Array.from(sdkHost.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes('应用参数'))
      || sdkHost.querySelector<HTMLButtonElement>('button[type="submit"]')
    expect(submitBtn).toBeTruthy()
    submitBtn!.click()
    await settle()

    expect(captured).not.toBeNull()
    const submitted = captured as unknown as Record<string, unknown>
    expect(submitted.title).toBe('运维巡检面板')
    const inst = instantiateSchemaTemplate(tpl, submitted)
    expect(inst.ok).toBe(true)
    if (inst.ok) {
      const outHost = mountRoot(inst.schema)
      await settle()
      expect(outHost.textContent).toContain('运维巡检面板')
      expect(outHost.querySelector('input[name="keyword"]')?.getAttribute('placeholder')).toBe('请输入关键字')
    }
  })
})
