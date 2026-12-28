import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App, type Component } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, requestApi, type PlainObject, type RendererEnv, type SchemaObject } from '@maxid-open/vamis-core'
import {
  computeSchemaHash,
  createTemplateDraft,
  evaluateTemplateUpdate,
  instantiateSchemaTemplate,
  validateTemplate,
} from '@maxid-open/vamis-core/template'
import { validateSchema } from '@maxid-open/vamis-core/schema-ops'
import { TemplateParamsPanel, type TemplateParamsApplyPayload } from '@maxid-open/vamis/template-panel'
import { VamisNodeInspector } from '@maxid-open/vamis-editor/inspector'
import { VamisLazyEditor } from '@maxid-open/vamis-editor/lazy'
import '@maxid-open/vamis'
import { embed } from '@maxid-open/vamis-sdk'
import HostShell from '../src/HostShell.vue'
import { greenhouseBlockRenderers } from '../src/blocks'
import {
  createGhHostEnv,
  createGhMockTransport,
  type GhPageEnvelope,
  createGreenhouseEnvelopeRegistry,
  createGreenhouseValidationContext,
  greenhouseMonitorTemplate,
  sourceAiHighCodeSchema,
} from '../src/index'


const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
})

async function settle(ms = 35) {
  for (let i = 0; i < 6; i += 1) await nextTick()
  await new Promise((r) => setTimeout(r, ms))
  for (let i = 0; i < 3; i += 1) await nextTick()
}

function mountWithPinia(comp: unknown, propsFactory: () => Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app: App = createApp({
    render: () => h(comp as Component, propsFactory() as never),
  })
  app.use(createPinia())
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

function typeInput(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

function makeGreenhouseRuntime() {
  const { transport, calls } = createGhMockTransport({})
  const actionReceipts: Array<{ zoneCode?: unknown; preset?: unknown }> = []
  const zoneOp = vi.fn(async () => ({
    status: 0,
    data: { items: [{ code: 'GH-A01', name: '一号育苗棚' }, { code: 'GH-A02', name: '二号育苗棚' }], count: 2 },
  }))
  const env = createGhHostEnv({
    transport,
    operations: { 'gh.zones.list': zoneOp },
    actionHandlers: {
      ghBlockReceipt: async (input) => {
        actionReceipts.push({ zoneCode: input.zoneCode, preset: input.preset })
        return { ok: true }
      },
    },
  })
  return { env, transport, calls, actionReceipts, zoneOp }
}

describe('[consumer-sandbox] A/B/C 承载、信封个性化与模板三档工具端到端闭环', () => {
  it('A 类：高码 Schema 门禁 → createTemplateDraft 提取草稿 → 低码第 0 档 TemplateParamsPanel 填参 → 实例化过校验并双入口一致运行', async () => {
    const vctx = createGreenhouseValidationContext()
    expect(validateSchema(sourceAiHighCodeSchema, vctx).valid).toBe(true)

    const draft = createTemplateDraft(sourceAiHighCodeSchema, {
      name: 'gh-ai-fan-crud',
      selections: [
        { path: '/title', name: 'title', title: '页面标题' },
        { path: '/body/0/columns', name: 'columns', title: '展示列' },
      ],
    })
    expect(draft.ok).toBe(true)
    if (!draft.ok) return
    expect(validateTemplate(draft.template).valid).toBe(true)
    const draftDefault = instantiateSchemaTemplate(draft.template, {})
    expect(draftDefault.ok).toBe(true)
    if (draftDefault.ok) expect(draftDefault.schema).toEqual(sourceAiHighCodeSchema)

    // 低码第 0 档参数面板：填写必填 listOperation 并确认 apply
    const applies: TemplateParamsApplyPayload[] = []
    const panelHost = mountWithPinia(TemplateParamsPanel, () => ({
      template: greenhouseMonitorTemplate,
      showPreview: false,
      onApply: (p: TemplateParamsApplyPayload) => applies.push(p),
    }))
    await settle()
    expect(panelHost.querySelector('.vamis-editor-shell')).toBeNull()
    typeInput(panelHost.querySelector<HTMLInputElement>('input[name="listOperation"]')!, 'gh.zones.list')
    await settle()
    ;(panelHost.querySelector('[data-template-panel-apply]') as HTMLButtonElement).click()
    await settle()
    expect(applies).toHaveLength(1)
    const productSchema = applies[0].schema
    expect(validateSchema(productSchema, vctx).valid).toBe(true)

    // 双入口（Vue VamisRoot 与 JS vamis.embed）运行同一份实例化普通 Schema
    const r1 = makeGreenhouseRuntime()
    const vueHost = document.createElement('div')
    document.body.appendChild(vueHost)
    const app1 = createApp({
      render: () =>
        h(VamisRoot as Component, {
          schema: productSchema,
          data: { zone: 'A' },
          renderers: greenhouseBlockRenderers,
          env: r1.env,
        }),
    })
    app1.use(createPinia())
    app1.mount(vueHost)
    cleanups.push(() => {
      app1.unmount()
      vueHost.remove()
    })

    const r2 = makeGreenhouseRuntime()
    const sdkHost = document.createElement('div')
    document.body.appendChild(sdkHost)
    const scoped = embed(
      sdkHost,
      productSchema,
      { data: { zone: 'A' }, renderers: greenhouseBlockRenderers } as never,
      r2.env as never,
    )
    cleanups.push(() => scoped.unmount())
    await settle(60)

    for (const hEl of [vueHost, sdkHost]) {
      expect(hEl.textContent).toContain('一号育苗棚')
      expect(hEl.querySelector('[data-gh-matrix-title]')?.textContent).toBe('环境阈值矩阵')
      expect(hEl.querySelector('[data-gh-matrix-zone]')?.textContent).toContain('分区：A')
      expect(hEl.querySelectorAll('[data-gh-matrix-row]')).toHaveLength(3)
      ;(hEl.querySelector('[data-gh-matrix-apply]') as HTMLButtonElement).click()
    }
    await settle()
    expect(r1.actionReceipts).toEqual([{ zoneCode: 'A', preset: 'standard' }])
    expect(r2.actionReceipts).toEqual([{ zoneCode: 'A', preset: 'standard' }])
    expect(r1.zoneOp.mock.calls.length).toBeGreaterThanOrEqual(1)
  })

  it('B 类 Block：schema.props 契约与 requiredEnvCapabilities 静态门禁拦截非法配置', () => {
    const vctx = createGreenhouseValidationContext()
    const badSchema: SchemaObject = {
      type: 'gh-env-matrix',
      props: { zoneCode: 'A', maxRows: 'not-a-number' },
    }
    const r1 = validateSchema(badSchema, vctx)
    expect(r1.valid).toBe(false)
    expect(r1.diagnostics.some((d) => d.code === 'BLOCK_PROPS_INVALID')).toBe(true)

    const r2 = validateSchema(
      { type: 'gh-env-matrix', props: { zoneCode: 'A', maxRows: 3 } },
      { ...vctx, availableEnvCapabilities: [] },
    )
    expect(r2.valid).toBe(false)
    expect(r2.diagnostics.some((d) => d.code === 'ENV_CAPABILITY_MISSING')).toBe(true)
  })

  it('自定义产品信封 lossless 读取 → Inspector 局部微调保留外围写回 → 模板改参防覆盖识别手改', async () => {
    const inst = instantiateSchemaTemplate(greenhouseMonitorTemplate, {
      listOperation: 'gh.zones.list',
      columns: [{ name: 'code', label: '分区编码' }],
      title: '模板初始标题',
    })
    expect(inst.ok).toBe(true)
    if (!inst.ok) return
    const baseHash = computeSchemaHash(inst.schema)

    const pageEnvelope: GhPageEnvelope = {
      apiVersion: 'gh.page/v1',
      kind: 'GreenhousePage',
      meta: { id: 'gh-page-001', tenant: 't-demo', labels: { scene: 'seedling' } },
      document: { root: structuredClone(inst.schema), schemaVersion: 2 },
      acl: ['role.operator'],
      customExt: { keepMe: { mode: 'custom' } },
    }
    const registry = createGreenhouseEnvelopeRegistry()
    expect(registry.resolve(pageEnvelope)?.id).toBe('greenhouse.page')
    expect(registry.resolveToSchema(pageEnvelope)).toEqual(inst.schema)

    const state = reactive({ model: structuredClone(pageEnvelope) as unknown as SchemaObject })
    const inspectorHost = mountWithPinia(VamisNodeInspector, () => ({
      modelValue: state.model,
      'onUpdate:modelValue': (v: SchemaObject | string) => {
        state.model = v as SchemaObject
      },
      envelopeRegistry: registry,
      targetPath: '',
    }))
    await settle()
    const titleItem = inspectorHost.querySelector('.vamis-form-item[data-name="title"] input') as HTMLInputElement
    expect(titleItem).toBeTruthy()
    expect(titleItem.value).toBe('模板初始标题')

    typeInput(titleItem, 'Inspector人工微调后的标题')
    await settle()

    const savedEnvelope = state.model as unknown as GhPageEnvelope
    expect(savedEnvelope.meta).toEqual(pageEnvelope.meta)
    expect(savedEnvelope.acl).toEqual(['role.operator'])
    expect(savedEnvelope.customExt).toEqual({ keepMe: { mode: 'custom' } })
    expect(savedEnvelope.document.root.title).toBe('Inspector人工微调后的标题')

    const nextInst = instantiateSchemaTemplate(greenhouseMonitorTemplate, {
      listOperation: 'gh.zones.list',
      columns: [{ name: 'code', label: '分区编码' }],
      title: '模板换参后的新标题',
    })
    expect(nextInst.ok).toBe(true)
    if (!nextInst.ok) return
    const check = evaluateTemplateUpdate(savedEnvelope.document.root, baseHash, nextInst.schema)
    expect(check.modifiedByHuman).toBe(true)
    expect(check.canApply).toBe(false)
    expect(check.changedPaths).toContain('/title')
    expect(evaluateTemplateUpdate(savedEnvelope.document.root, baseHash, nextInst.schema, { forceReset: true }).canApply).toBe(true)
  })

  it('自定义 projected 信封在 Inspector 中走 mapPatch 差异/候选提案/确认与 editableBindings 参数直改', async () => {
    const registry = createGreenhouseEnvelopeRegistry()
    const wallEnv = {
      apiVersion: 'gh.wall/v1',
      kind: 'WallProjection',
      wall: { title: '总控大屏', subtitle: '副标题原文', pollIntervalSec: 30 },
      modelSource: { draft: 9 },
    }
    const state = reactive({ model: structuredClone(wallEnv) as unknown as SchemaObject })
    const host = mountWithPinia(VamisNodeInspector, () => ({
      modelValue: state.model,
      'onUpdate:modelValue': (v: SchemaObject | string) => {
        state.model = v as SchemaObject
      },
      envelopeRegistry: registry,
    }))
    await settle()
    expect(host.querySelector('[data-projected-panel]')).toBeTruthy()

    const subInput = host.querySelector('.vamis-form-item[data-name="subTitle"] input') as HTMLInputElement
    typeInput(subInput, '想改副标题')
    await settle()
    expect((state.model as unknown as typeof wallEnv).wall.subtitle).toBe('副标题原文')
    const unsupportedTexts = Array.from(host.querySelectorAll('[data-unsupported-path]')).map((n) => n.textContent)
    expect(unsupportedTexts).toContain('/subTitle')

    ;(host.querySelector('[data-projected-export]') as HTMLButtonElement).click()
    await settle()
    expect(host.querySelector<HTMLTextAreaElement>('[data-projected-proposal]')?.value).toContain('/subTitle')

    ;(host.querySelector('[data-projected-confirm-apply]') as HTMLButtonElement).click()
    await settle()
    // 部分映射只应用支持项，unmapped 的副标题未被有损覆盖
    expect((state.model as unknown as typeof wallEnv).wall.title).toBe('总控大屏')
    expect((state.model as unknown as typeof wallEnv).wall.subtitle).toBe('副标题原文')
    expect((state.model as unknown as typeof wallEnv).modelSource).toEqual({ draft: 9 })

    const bindingsInput = host.querySelector('[data-projected-bindings] input') as HTMLInputElement
    expect(bindingsInput).toBeTruthy()
    typeInput(bindingsInput, '45')
    await settle()
    ;(host.querySelector('[data-projected-bindings-apply]') as HTMLButtonElement).click()
    await settle()
    expect(Number((state.model as unknown as typeof wallEnv).wall.pollIntervalSec)).toBe(45)
  })

  it('C 类宿主外壳承载：保留宿主导航/顶栏/原生 Vue 页，Vamis 只渲染页面内容并响应宿主注入数据与权限', async () => {
    const r1 = makeGreenhouseRuntime()
    const host = mountWithPinia(HostShell, () => ({
      env: r1.env,
      pageSchema: {
        type: 'page',
        title: 'C 类内嵌监测页',
        body: [{ type: 'tpl', tpl: '当前区域 ${zone}' }],
      },
      renderers: greenhouseBlockRenderers,
    }))
    await settle()

    expect(host.querySelector('[data-gh-shell-header]')).toBeTruthy()
    expect(host.querySelector('[data-gh-shell-nav]')).toBeTruthy()
    expect(host.textContent).toContain('当前区域 A')
    expect(host.querySelector('.gh-perm-edit-btn')).toBeTruthy()
    expect(host.querySelector('.gh-perm-admin-btn')).toBeNull()

    ;(host.querySelector('[data-gh-nav-assets]') as HTMLButtonElement).click()
    await settle()
    expect(host.querySelector('[data-gh-native-view]')).toBeTruthy()
    expect(host.querySelector('[data-gh-shell-main] .vamis-root')).toBeNull()

    ;(host.querySelector('[data-gh-nav-monitor]') as HTMLButtonElement).click()
    await settle()
    expect(host.textContent).toContain('当前区域 A')
  })

  it('第 2 档 VamisLazyEditor 懒加载完整编辑器处理 lossless 自定义信封字符串 v-model；宿主精确缓存失效联动', async () => {
    const registry = createGreenhouseEnvelopeRegistry()
    const inputEnv: GhPageEnvelope = {
      apiVersion: 'gh.page/v1',
      kind: 'GreenhousePage',
      meta: { id: 'lazy-page', tenant: 't-lazy' },
      document: { root: { type: 'page', title: '懒加载原题', body: [] }, schemaVersion: 1 },
      acl: ['role.admin'],
    }
    const state = reactive({ text: JSON.stringify(inputEnv) })
    let lazyInst: unknown = null
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp({
      render: () =>
        h(VamisLazyEditor, {
          ref: (i: unknown) => {
            lazyInst = i
          },
          modelValue: state.text,
          envelopeRegistry: registry,
          'onUpdate:modelValue': (v: SchemaObject | string) => {
            state.text = String(v)
          },
        }),
    })
    app.use(createPinia())
    app.mount(host)
    cleanups.push(() => {
      app.unmount()
      host.remove()
    })
    expect(host.querySelector('[data-vamis-lazy-editor-loading]')).toBeTruthy()
    await vi.waitFor(() => expect(host.querySelector('.vamis-editor-shell')).toBeTruthy(), { timeout: 20000, interval: 50 })
    await settle()

    const manager = (lazyInst as { manager?: { getNodeByPath(p: string): { id: string } | undefined; updateField(id: string, f: string, v: unknown): boolean } | null }).manager
    expect(manager).toBeTruthy()
    const rootId = manager!.getNodeByPath('')!.id
    manager!.updateField(rootId, 'title', '懒加载编辑器改后')
    await settle()

    const parsed = JSON.parse(state.text) as GhPageEnvelope
    expect(parsed.meta).toEqual({ id: 'lazy-page', tenant: 't-lazy' })
    expect(parsed.acl).toEqual(['role.admin'])
    expect(parsed.document.root.title).toBe('懒加载编辑器改后')

    // M3 精确缓存失效联动（消费方后端信封经 fetcher 出口归一后按前缀失效）
    const { transport } = createGhMockTransport(
      { '/api/gh/zones': { code: '0', result: [{ id: 1 }] }, '/api/gh/config': { code: '0', result: { keep: true } } },
    )
    const env = createGhHostEnv({ transport })
    const rA1 = await requestApi({ url: '/api/gh/zones', cache: 60_000 }, { env, data: {} })
    expect(rA1.ok).toBe(true)
    await requestApi({ url: '/api/gh/config', cache: 60_000 }, { env, data: {} })
    expect(env.invalidateApiCache?.({ urlPrefix: '/api/gh/zones' })).toBe(1)
    await requestApi({ url: '/api/gh/config', cache: 60_000 }, { env, data: {} })
  })
  it('B 类 Block schema.props 参数局部微调：Inspector propsNamespace 直接改写 props 内字段且符合 Block propsSchema', async () => {
    const { env } = makeGreenhouseRuntime()
    const inst = instantiateSchemaTemplate(greenhouseMonitorTemplate, {
      listOperation: 'gh.zones.list',
      columns: [{ name: 'code', label: '分区编码' }],
    })
    expect(inst.ok).toBe(true)
    if (!inst.ok) return
    const initialDoc = inst.schema
    const state = reactive({ doc: structuredClone(initialDoc) })
    const host = mountWithPinia(VamisNodeInspector, () => ({
      modelValue: state.doc,
      'onUpdate:modelValue': (v: SchemaObject | string) => {
        state.doc = v as SchemaObject
      },
      targetPath: '/body/1',
      propsNamespace: 'props',
      properties: [
        { name: 'title', labelKey: 'TemplatePanel.title', valueType: 'string', edit: 'auto' },
        { name: 'maxRows', labelKey: 'TemplatePanel.apply', valueType: 'number', edit: 'auto', editorPrecision: 0 },
      ],
    }))
    await settle()
    const titleInput = host.querySelector('.vamis-form-item[data-name="title"] input') as HTMLInputElement
    expect(titleInput).toBeTruthy()
    expect(titleInput.value).toBe('环境阈值矩阵')
    typeInput(titleInput, '人工微调后的矩阵标题')
    await settle()

    const editedNode = (state.doc.body as SchemaObject[])[1]
    expect((editedNode.props as PlainObject).title).toBe('人工微调后的矩阵标题')
    expect((editedNode.props as PlainObject).maxRows).toBe(3)
    expect(validateSchema(state.doc, createGreenhouseValidationContext()).valid).toBe(true)

    // 宿主预览随即更新
    const previewHost = mountWithPinia(VamisRoot, () => ({
      schema: state.doc,
      data: { zone: 'A' },
      env,
      renderers: greenhouseBlockRenderers,
    }))
    await settle(60)
    expect(previewHost.querySelector('[data-gh-matrix-title]')?.textContent).toBe('人工微调后的矩阵标题')
  })
})
