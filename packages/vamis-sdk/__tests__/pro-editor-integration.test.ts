// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue'
import { createPinia } from 'pinia'
import {
  SchemaRenderer,
  getRenderers,
  registerRenderer,
  resolveRenderer,
  unRegisterRenderer,
  unregisterComponentContract,
  useScoped,
  type ComponentContract,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { validateSchema } from '@maxid-open/vamis-core/schema-ops'
import '@maxid-open/vamis'
import {
  VamisEditor,
  RegisteredComponentsPlugin,
  changeActionType,
  type EditorActionOption,
  type EditorManager,
  type EditorNode,
  type PluginRegistration,
} from '@maxid-open/vamis-editor'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

import {
  TEMPLATE_MATERIAL_DEFINITIONS,
  instantiateTemplateDefinition,
} from '../../../playground/src/editor/templates/definitions'
import { TemplateMaterialPlugin } from '../../../playground/src/editor/templates/materials'
import {
  NON_PRO_SAMPLE_KEYS,
  createNonProSampleSchema,
} from '../../../playground/src/editor/samples'

interface MountedEditor {
  host: HTMLElement
  app: App
  getManager: () => EditorManager
  canvas: () => HTMLElement
}

const mounted: MountedEditor[] = []
const origFetch = globalThis.fetch
const HOST_TYPE = 'host-quality-gauge'

beforeEach(() => {
  const impl = (async () =>
    new Response(JSON.stringify({ status: 0, msg: '', data: { items: [], total: 0 } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch
  globalThis.fetch = impl
  window.fetch = impl
})

afterEach(async () => {
  while (mounted.length) {
    const item = mounted.pop()!
    item.app.unmount()
    item.host.remove()
  }
  unRegisterRenderer(HOST_TYPE)
  unregisterComponentContract(HOST_TYPE)
  await nextTick()
  document.body.innerHTML = ''
  globalThis.fetch = origFetch
  window.fetch = origFetch
  window.history.replaceState({}, '', '/')
  sessionStorage.clear()
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.classList.remove('dark')
  vi.restoreAllMocks()
})

async function flush(rounds = 12): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

async function mountEditor(schema: SchemaObject): Promise<MountedEditor> {
  const host = document.createElement('div')
  host.style.width = '1280px'
  document.body.appendChild(host)
  let editorVm: { manager: EditorManager } | null = null
  // 不传任何组件专用编辑器插件，也不传 :renderers：验证组件仅经 Vamis 标准注册机制注册即可被设计器识别
  const plugins: PluginRegistration[] = [TemplateMaterialPlugin]

  const app = createApp({
    render: () =>
      h(VamisEditor as never, {
        ref: (vm: unknown) => { editorVm = vm as { manager: EditorManager } | null },
        modelValue: schema,
        plugins,
      }),
  }).use(createPinia())

  app.mount(host)
  await flush(14)

  const entry: MountedEditor = {
    host,
    app,
    getManager: () => {
      if (!editorVm) throw new Error('editor not mounted')
      return editorVm.manager
    },
    canvas: () => {
      const el = host.querySelector<HTMLElement>('[data-editor-canvas]')
      if (!el) throw new Error('canvas not found')
      return el
    },
  }
  mounted.push(entry)
  return entry
}

function collectTypes(value: unknown, into: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) collectTypes(item, into)
    return into
  }
  if (!value || typeof value !== 'object') return into
  const obj = value as Record<string, unknown>
  if (typeof obj.type === 'string') into.push(obj.type)
  for (const child of Object.values(obj)) collectTypes(child, into)
  return into
}

function hasTypePrefix(schema: unknown, prefixes: string[]): boolean {
  return collectTypes(schema).some((t) => prefixes.some((p) => t.startsWith(p)))
}

function findNode(node: EditorNode | undefined, predicate: (n: EditorNode) => boolean): EditorNode | undefined {
  if (!node) return undefined
  if (predicate(node)) return node
  for (const child of node.children || []) {
    const hit = findNode(child, predicate)
    if (hit) return hit
  }
  return undefined
}

function collectPanelControls(value: unknown, into: Array<{ type?: string; name?: string }> = []) {
  if (Array.isArray(value)) {
    for (const item of value) collectPanelControls(item, into)
    return into
  }
  if (!value || typeof value !== 'object') return into
  const obj = value as Record<string, unknown>
  if (typeof obj.type === 'string' && (obj.name || obj.fieldName)) {
    into.push({ type: String(obj.type), name: String(obj.name || obj.fieldName) })
  }
  for (const child of Object.values(obj)) collectPanelControls(child, into)
  return into
}

function availableTypesAll() {
  return getRenderers().flatMap((r) => [r.type, ...(r.alias || [])])
}

describe('Vamis 标准注册机制扩充生产级组件 + 模板实例化设计', () => {
  it('全部模板实例化为 100% 普通 Schema（零 pro-* / demo-*）', () => {
    expect(TEMPLATE_MATERIAL_DEFINITIONS.length).toBeGreaterThanOrEqual(24)
    const groups = new Set(TEMPLATE_MATERIAL_DEFINITIONS.map((d) => d.group))
    expect(groups).toEqual(new Set(['空白模板', '页面模板', '业务模板', '应用壳模板']))
    for (const def of TEMPLATE_MATERIAL_DEFINITIONS) {
      const schema = instantiateTemplateDefinition(def)
      expect(schema && typeof schema.type === 'string', `${def.id} 缺 type`).toBe(true)
      expect(hasTypePrefix(schema, ['pro-', 'demo-']), `模板 ${def.id} 含特殊类型`).toBe(false)
    }
  })

  it('6 个示例 Schema 零 pro-* / demo-* 类型，且不传 contracts 直接通过 validateSchema（水印契约自动接管校验）', () => {
    for (const key of NON_PRO_SAMPLE_KEYS) {
      const schema = createNonProSampleSchema(key)
      expect(hasTypePrefix(schema, ['pro-', 'demo-']), `示例 ${key} 含 pro-* 或 demo-*`).toBe(false)
      const res = validateSchema(schema, { availableTypes: availableTypesAll() })
      const errors = res.diagnostics.filter((d) => d.severity === 'error')
      expect(errors, `示例 ${key} 校验错误: ${JSON.stringify(errors)}`).toEqual([])
      expect(res.valid).toBe(true)
    }
  })

  it('模板物料上架四组，插入的 Pro 模板子积木为普通原生节点可直接改属性并撤销', async () => {
    const editor = await mountEditor({ type: 'page', body: [] })
    const manager = editor.getManager()
    const materialGroups = new Set(manager.state.availableRenderers.flatMap((r) => (Array.isArray(r.tags) ? r.tags : [])))
    for (const g of ['空白模板', '页面模板', '业务模板', '应用壳模板']) expect(materialGroups.has(g)).toBe(true)

    const formTpl = manager.state.availableRenderers.find((r) => r.name === 'Pro 表单页（分组）')
    expect(formTpl).toBeTruthy()
    manager.setActiveId(String(manager.state.schema.$$id))
    const inserted = manager.addElem(formTpl!)
    await flush(8)
    expect(inserted).toBeTruthy()
    expect(hasTypePrefix(manager.value, ['pro-'])).toBe(false)

    const inputNode = findNode(manager.getNodeByPath(''), (n) => n.schema?.type === 'input-text' && n.path.includes('body.'))
    expect(inputNode).toBeTruthy()
    const oldLabel = String(inputNode!.schema.label)
    manager.updateField(inputNode!.id, 'label', '直接改模板里的字段标题')
    await flush(6)
    expect(editor.canvas().textContent).toContain('直接改模板里的字段标题')
    manager.undo()
    await flush(6)
    expect(JSON.stringify(manager.value)).toContain(oldLabel)
  })

  it('watermark 仅经 Vamis 标准注册机制登记，设计器无专用插件也自动上架物料、出契约面板与事件/动作', async () => {
    const editor = await mountEditor({ type: 'page', body: [] })
    const manager = editor.getManager()
    expect(manager.plugins.some((p) => p instanceof RegisteredComponentsPlugin)).toBe(true)

    const wmMaterial = manager.state.availableRenderers.find((r) => r.type === 'watermark')
    expect(wmMaterial, 'watermark 应自动上架物料').toBeTruthy()
    expect(wmMaterial!.name).toBe('水印')
    expect(manager.state.availableRenderers.some((r) => String(r.type).startsWith('demo-'))).toBe(false)

    manager.setActiveId(String(manager.state.schema.$$id))
    const inserted = manager.addElem(wmMaterial!)
    await flush(8)
    expect(inserted).toBeTruthy()
    expect(inserted!.info?.plugin).toBeInstanceOf(RegisteredComponentsPlugin)
    expect(inserted!.info?.regions?.map((r) => r.key)).toContain('body')
    expect(editor.canvas().querySelector('.vamis-watermark')).toBeTruthy()
    expect(editor.canvas().textContent).toContain('Vamis 内容区')

    manager.setActiveId(inserted!.id)
    await flush(4)
    const panels = manager.state.panels
    expect(panels).toHaveLength(1)
    const controls = collectPanelControls(panels[0].body)
    for (const field of ['content', 'rotate', 'opacity', 'fullPage']) {
      const found = controls.find((c) => c.name === field)
      expect(found, `面板应有 ${field} 控件: ${JSON.stringify(controls)}`).toBeTruthy()
      expect(found!.type).not.toContain('readonly')
    }
    expect(manager.getPluginEvents('watermark')?.map((e) => e.eventName)).toEqual(
      expect.arrayContaining(['click', 'mouseenter', 'mouseleave']),
    )
    expect(manager.getPluginActions('watermark')?.map((a) => a.actionType)).toEqual(
      expect.arrayContaining(['updateWatermark', 'refreshWatermark']),
    )
    // 契约专有动作在设计器事件弹窗默认带标准 componentId 目标字段，并按契约 fields 提供 args 参数表单
    const contractActions = manager.getComponentContractActions()
    const updateOpt = contractActions.find((a) => a.actionType === 'updateWatermark')!
    const refreshOpt = contractActions.find((a) => a.actionType === 'refreshWatermark')!
    expect(updateOpt).toBeTruthy()
    expect(refreshOpt).toBeTruthy()
    expect(updateOpt.fields?.map((f) => f.key)).toEqual(
      expect.arrayContaining(['componentId', 'args.content', 'args.opacity', 'args.rotate']),
    )
    expect(refreshOpt.fields?.map((f) => f.key)).toEqual(['componentId'])

    // 弹窗从其他动作切换到专有动作时保留已填写的 componentId（与内置 reload/setValue 同源）
    const dialogOpts: EditorActionOption[] = contractActions.map((a) => ({
      type: String(a.actionType),
      label: a.actionLabel || String(a.actionType),
      group: '组件',
      fields: a.fields || [],
    }))
    const switched = changeActionType({ actionType: 'reload', componentId: 'wmKeepId' }, 'updateWatermark', dialogOpts)
    expect(switched.componentId).toBe('wmKeepId')
    expect(switched.actionType).toBe('updateWatermark')

    manager.updateField(inserted!.id, 'content', '机密水印文本')
    await flush(6)
    expect(manager.getSchema(inserted!.id).content).toBe('机密水印文本')
    expect(JSON.stringify(manager.value)).not.toContain('$$id')
  })

  it('示例中 watermark 插槽（body）内的原生积木被索引与标注路径，可在画布改文案', async () => {
    const editor = await mountEditor(createNonProSampleSchema('security'))
    const manager = editor.getManager()
    const canvas = editor.canvas()
    expect(canvas.querySelector('.vamis-renderer-error')).toBeNull()
    expect(canvas.querySelector('.vamis-watermark')).toBeTruthy()

    const wmNode = findNode(manager.getNodeByPath(''), (n) => n.schema?.type === 'watermark')
    expect(wmNode).toBeTruthy()
    const innerBtn = findNode(
      wmNode,
      (n) => n.schema?.type === 'button' && n.schema.label === '坐席二水印',
    )
    expect(innerBtn, 'watermark 插槽树里的原生按钮应被通用索引收录').toBeTruthy()
    expect(innerBtn!.path).toContain('body.')
    expect(canvas.querySelector(`[data-editor-id="${innerBtn!.id}"]`)).toBeTruthy()

    manager.setActiveId(innerBtn!.id)
    await flush(6)
    expect(manager.state.activeId).toBe(innerBtn!.id)
    expect(manager.updateField(innerBtn!.id, 'label', '插槽内改过的按钮')).toBe(true)
    await flush(8)
    expect(canvas.textContent).toContain('插槽内改过的按钮')
  })

  it('宿主生产级组件仅调一次 registerRenderer（带 contract / bindPath / slots）即可被设计器识别并全链路可用', async () => {
    const GaugeComp = defineComponent({
      name: 'HostQualityGauge',
      props: { schema: { type: Object, required: true } },
      setup(props) {
        const scoped = useScoped()
        const calibrated = ref(false)
        const api = {
          get name() { return String((props.schema as SchemaObject).name || '') },
          doAction(action: Record<string, unknown>) {
            if (action?.actionType === 'calibrateMeter') calibrated.value = true
          },
        }
        scoped?.register(api as never)
        return () => {
          const s = props.schema as SchemaObject
          const bag = (s.props || {}) as Record<string, unknown>
          const toolbar = s.toolbar && typeof s.toolbar === 'object'
            ? h(SchemaRenderer as never, { schema: s.toolbar })
            : null
          const bodyItems = Array.isArray(s.body) ? s.body : s.body ? [s.body] : []
          return h('div', { class: 'host-gauge', 'data-threshold': String(bag.threshold ?? ''), 'data-calibrated': String(calibrated.value) }, [
            h('strong', String(s.label || '')),
            toolbar,
            ...bodyItems.map((item: unknown, i: number) => h(SchemaRenderer as never, { key: i, schema: item })),
          ])
        }
      },
    })

    const contract: ComponentContract = {
      protocol: 1,
      type: HOST_TYPE,
      labelKey: 'HG.name',
      category: 'Host Components',
      scaffold: {
        type: HOST_TYPE,
        name: 'gauge1',
        label: '良率仪',
        props: { threshold: 60 },
        body: [{ type: 'tpl', tpl: '参数袋组件内容' }],
      },
      properties: [
        { name: 'label', labelKey: 'HG.prop.label', valueType: 'string', edit: 'auto' },
        { name: 'threshold', bindPath: 'props.threshold', labelKey: 'HG.prop.threshold', valueType: 'number', edit: 'auto', editorPrecision: 0 },
      ],
      slots: [
        { key: 'toolbar', labelKey: 'HG.slot.toolbar', multiple: false },
        { key: 'body', labelKey: 'HG.slot.body', multiple: true },
      ],
      events: [{ eventName: 'metricExceeded', eventLabel: 'HG.event.exceeded' }],
      actions: [{ actionType: 'calibrateMeter', actionLabel: 'HG.action.calibrate' }],
    }
    registerRenderer({
      type: HOST_TYPE,
      component: GaugeComp,
      contract,
      contractLocales: {
        'zh-CN': { 'HG.name': '良率仪表', 'HG.prop.label': '仪表名称', 'HG.prop.threshold': '告警阈值', 'HG.slot.toolbar': '工具角标', 'HG.slot.body': '内容区', 'HG.event.exceeded': '超阈值', 'HG.action.calibrate': '校准仪表' },
        'en-US': { 'HG.name': 'Quality Gauge', 'HG.prop.label': 'Label', 'HG.prop.threshold': 'Threshold', 'HG.slot.toolbar': 'Toolbar', 'HG.slot.body': 'Body', 'HG.event.exceeded': 'Exceeded', 'HG.action.calibrate': 'Calibrate' },
      },
    })
    expect(resolveRenderer(HOST_TYPE)).toBeTruthy()

    const editor = await mountEditor({ type: 'page', body: [] })
    const manager = editor.getManager()
    const mat = manager.state.availableRenderers.find((r) => r.type === HOST_TYPE)
    expect(mat, '宿主组件仅靠 registerRenderer 应自动上架物料').toBeTruthy()
    expect(mat!.name).toBe('良率仪表')

    manager.setActiveId(String(manager.state.schema.$$id))
    const inserted = manager.addElem(mat!)
    await flush(10)
    expect(inserted).toBeTruthy()
    expect(editor.canvas().querySelector('.host-gauge')).toBeTruthy()

    // 1) 面板含 props.threshold 参数袋控件（input-number 非只读）且 props 内无 $$id
    manager.setActiveId(inserted!.id)
    await flush(4)
    const controls = collectPanelControls(manager.state.panels[0]?.body)
    const thresholdCtrl = controls.find((c) => c.name === 'props.threshold')
    expect(thresholdCtrl).toBeTruthy()
    expect(thresholdCtrl!.type).toBe('input-number')
    expect(manager.updateField(inserted!.id, 'props.threshold', 88)).toBe(true)
    await flush(8)
    expect((manager.getSchema(inserted!.id).props as Record<string, unknown>).threshold).toBe(88)
    expect(editor.canvas().querySelector('.host-gauge')?.getAttribute('data-threshold')).toBe('88')
    expect(JSON.stringify(manager.getSchema(inserted!.id).props)).not.toContain('$$id')

    // 2) multiple:false 插槽子树索引与非数组保护
    manager.addChild(inserted!.id, 'toolbar', { type: 'button', label: '角标按钮' })
    await flush(8)
    const gaugeNow = manager.getNodeById(inserted!.id)!
    const toolbarChild = findNode(gaugeNow, (n) => n.region === 'toolbar')
    expect(toolbarChild, '契约 slots 声明的 toolbar 子节点应进 manager.nodes').toBeTruthy()
    expect(toolbarChild!.path).toContain('.toolbar.0')
    expect(manager.del(toolbarChild!.id)).toBe(false)
    expect(Array.isArray(manager.getSchema(inserted!.id).toolbar)).toBe(false)
    expect(manager.replaceChild(toolbarChild!.id, { type: 'tpl', tpl: '角标文本替换' })).toBe(true)
    await flush(6)
    expect(manager.getSchema(inserted!.id).toolbar).toBeTruthy()
    expect(Array.isArray(manager.getSchema(inserted!.id).toolbar)).toBe(false)

    // 3) 事件、专有动作与 validateSchema 自动接管（不传 contracts）
    expect(manager.getPluginEvents(HOST_TYPE)?.map((e) => e.eventName)).toEqual(['metricExceeded'])
    expect(manager.getPluginActions(HOST_TYPE)?.map((a) => a.actionType)).toEqual(['calibrateMeter'])
    expect(manager.getPluginActions(HOST_TYPE)?.[0].actionLabel).toBe('校准仪表')

    const good = validateSchema(
      {
        type: 'page',
        body: [{
          type: HOST_TYPE,
          name: 'gauge1',
          props: { threshold: 70 },
          onEvent: { metricExceeded: { actions: [{ actionType: 'calibrateMeter', target: 'gauge1' }] } },
        }],
      },
      { availableTypes: availableTypesAll() },
    )
    expect(good.valid).toBe(true)

    const bad = validateSchema(
      {
        type: 'page',
        body: [{
          type: HOST_TYPE,
          onEvent: { unknownEv: { actions: [{ actionType: 'unknownAct' }] } },
        }],
      },
      { availableTypes: availableTypesAll() },
    )
    const codes = bad.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code)
    expect(codes).toContain('UNKNOWN_COMPONENT_EVENT')
    expect(codes).toContain('UNKNOWN_ACTION_TYPE')
  })
})
