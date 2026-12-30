// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import {
  blockContracts,
  getRenderers,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { validateSchema } from '@maxid-open/vamis-core/schema-ops'
import '@maxid-open/vamis'
import {
  VamisEditor,
  createBlockEditorPlugins,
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
import {
  demoBlockRenderers,
  demoBlockSources,
} from '../../../playground/src/examples/designer-blocks'

interface MountedEditor {
  host: HTMLElement
  app: App
  getManager: () => EditorManager
  emitted: () => SchemaObject[]
  canvas: () => HTMLElement
}

const mounted: MountedEditor[] = []
const SAMPLE_ROWS = [{ id: 1, engine: 'Trident', browser: 'Chrome', grade: 'A' }]
const origFetch = globalThis.fetch

beforeEach(() => {
  const impl = (async (input: RequestInfo | URL) => {
    const url = String(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
    if (url.includes('/api/mock2/sample')) {
      return new Response(JSON.stringify({ status: 0, msg: '', data: { items: SAMPLE_ROWS, total: 1, count: 1 } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response(JSON.stringify({ status: 0, msg: '', data: {} }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch
  globalThis.fetch = impl
  window.fetch = impl
})

afterEach(async () => {
  while (mounted.length) {
    const item = mounted.pop()!
    item.app.unmount()
    item.host.remove()
  }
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

  const emitted: SchemaObject[] = []
  let editorVm: { manager: EditorManager } | null = null
  const plugins: PluginRegistration[] = [
    TemplateMaterialPlugin,
    ...createBlockEditorPlugins(demoBlockSources, { defaultGroup: '自定义积木' }),
  ]

  const app = createApp({
    render: () =>
      h(VamisEditor as never, {
        ref: (vm: unknown) => { editorVm = vm as { manager: EditorManager } | null },
        modelValue: schema,
        plugins,
        renderers: demoBlockRenderers,
        'onUpdate:modelValue': (val: SchemaObject) => emitted.push(val),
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
    emitted: () => emitted,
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

function hasProType(schema: unknown): boolean {
  return collectTypes(schema).some((t) => t.startsWith('pro-'))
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

function blockContractsMap() {
  return blockContracts(...demoBlockSources.map((s) => s.contract))
}

describe('设计器结构零特殊：Pro 模板化、空白模板与 Block 积木组装', () => {
  it('全部模板经 vamis.template/v1 校验并实例化为 100% 普通 Schema（零 pro-* 类型）', () => {
    expect(TEMPLATE_MATERIAL_DEFINITIONS.length).toBeGreaterThanOrEqual(24)
    const groups = new Set(TEMPLATE_MATERIAL_DEFINITIONS.map((d) => d.group))
    expect(groups).toEqual(new Set(['空白模板', '页面模板', '业务模板', '应用壳模板']))

    for (const def of TEMPLATE_MATERIAL_DEFINITIONS) {
      const schema = instantiateTemplateDefinition(def)
      expect(schema && typeof schema.type === 'string', `${def.id} 缺 type`).toBe(true)
      expect(hasProType(schema), `模板 ${def.id} 含 pro-* 类型: ${collectTypes(schema).join(',')}`).toBe(false)
    }
  })

  it('所有非模板示例 Schema 零 pro-* 类型，且通过 validateSchema（含 Block propsSchema/slots 契约）静态校验', () => {
    for (const key of NON_PRO_SAMPLE_KEYS) {
      const schema = createNonProSampleSchema(key)
      expect(hasProType(schema), `示例 ${key} 含 pro-*`).toBe(false)
      const availableTypes = new Set<string>([
        ...getRenderers().flatMap((r) => [r.type, ...(r.alias || [])]),
        ...demoBlockSources.map((s) => s.contract.type),
      ])
      const res = validateSchema(schema, {
        availableTypes,
        contracts: blockContractsMap(),
        customActionTypes: [
          'addNode',
          'updateNode',
          'removeNode',
          'focusRegion',
          'clearRegion',
          'setColumns',
          'highlightChannel',
        ],
      })
      const errors = res.diagnostics.filter((d) => d.severity === 'error')
      expect(errors, `示例 ${key} 校验错误: ${JSON.stringify(errors)}`).toEqual([])
      expect(res.valid).toBe(true)
    }
  })

  it('模板物料上架四组，插入的 Pro 模板子积木为普通原生节点可直接改属性并撤销', async () => {
    const editor = await mountEditor({ type: 'page', body: [] })
    const manager = editor.getManager()
    const materialGroups = new Set(manager.state.availableRenderers.flatMap((r) => (Array.isArray(r.tags) ? r.tags : [])))
    expect(materialGroups.has('空白模板')).toBe(true)
    expect(materialGroups.has('页面模板')).toBe(true)
    expect(materialGroups.has('业务模板')).toBe(true)
    expect(materialGroups.has('应用壳模板')).toBe(true)

    const formTpl = manager.state.availableRenderers.find((r) => r.name === 'Pro 表单页（分组）')
    expect(formTpl).toBeTruthy()
    manager.setActiveId(String(manager.state.schema.$$id))
    const inserted = manager.addElem(formTpl!)
    await flush(8)
    expect(inserted).toBeTruthy()
    expect(hasProType(manager.value)).toBe(false)

    const inputNode = findNode(manager.getNodeByPath(''), (n) => n.schema?.type === 'input-text' && n.path.includes('body.'))
    expect(inputNode, '模板内表单项在 manager.nodes 中可被直接寻址').toBeTruthy()
    const oldLabel = String(inputNode!.schema.label)
    manager.updateField(inputNode!.id, 'label', '直接改模板里的字段标题')
    await flush(6)
    expect(editor.canvas().textContent).toContain('直接改模板里的字段标题')
    expect(JSON.stringify(manager.value)).toContain('直接改模板里的字段标题')
    manager.undo()
    await flush(6)
    expect(JSON.stringify(manager.value)).toContain(oldLabel)
  })

  it('非模板工作流示例：Schema 树即组件树，Block 面板改 props 实时上画布，整积木可 replace 置换并撤销', async () => {
    const schema = createNonProSampleSchema('workflow')
    const editor = await mountEditor(schema)
    const manager = editor.getManager()
    const canvas = editor.canvas()

    expect(canvas.querySelector('.vamis-renderer-error')).toBeNull()
    expect(canvas.textContent).toContain('设备接入审批流')
    expect(canvas.textContent).toContain('提交申请')

    // 画布上的原生按钮通过专有 actionType + target 调用 Block 内部动作
    const addBtn = Array.from(canvas.querySelectorAll('button')).find((b) => b.textContent?.trim() === '新增节点')
    expect(addBtn).toBeTruthy()
    addBtn!.click()
    await flush(8)
    expect(canvas.textContent).toContain('扩展审批节点')

    const blockNode = findNode(manager.getNodeByPath(''), (n) => n.schema?.type === 'demo-workflow-canvas')
    expect(blockNode).toBeTruthy()
    expect(blockNode!.info?.plugin.rendererName).toBe('demo-workflow-canvas')

    manager.setActiveId(blockNode!.id)
    await flush(4)
    expect(manager.state.panels).toHaveLength(1)
    const panelJson = JSON.stringify(manager.state.panels[0].body)
    expect(panelJson).toContain('"name":"props.title"')
    expect(panelJson).toContain('"name":"props.direction"')

    manager.updateField(blockNode!.id, 'props.title', '面板改写的流程名')
    await flush(8)
    expect(canvas.textContent).toContain('面板改写的流程名')
    expect(hasProType(manager.value)).toBe(false)

    manager.undo()
    await flush(8)
    expect(canvas.textContent).toContain('设备接入审批流')
    manager.redo()
    await flush(8)
    expect(canvas.textContent).toContain('面板改写的流程名')

    const nodeBtn = canvas.querySelector<HTMLElement>('[data-wf-node-index="1"]')
    expect(nodeBtn).toBeTruthy()
    nodeBtn!.click()
    await flush(6)

    const path = blockNode!.path
    expect(manager.replaceChild(blockNode!.id, { type: 'input-text', name: 'replacementField', label: '置换后的原生输入框' })).toBe(true)
    await flush(8)
    expect(canvas.textContent).toContain('置换后的原生输入框')
    expect(canvas.querySelector('.vamis-block-workflow-canvas')).toBeNull()
    expect(manager.getNodeByPath(path)?.schema.type).toBe('input-text')

    manager.undo()
    await flush(8)
    expect(canvas.querySelector('.vamis-block-workflow-canvas')).toBeTruthy()
  })

  it('Block 插槽内的原生积木（视频矩阵 overlay 插槽按钮）在索引与画布 DOM 中可点选并改文案', async () => {
    const schema = createNonProSampleSchema('security')
    const editor = await mountEditor(schema)
    const manager = editor.getManager()
    const canvas = editor.canvas()

    expect(canvas.querySelector('.vamis-block-video-wall')).toBeTruthy()
    const overlayNode = findNode(
      manager.getNodeByPath(''),
      (n) => n.region === 'overlay' && n.schema?.type === 'button' && n.schema.label === '矩阵操作',
    )
    expect(overlayNode, 'overlay 插槽内按钮被通用 extraChildCollections 索引').toBeTruthy()
    expect(overlayNode!.path).toContain('.overlay.')

    const domEl = canvas.querySelector(`[data-editor-id="${overlayNode!.id}"]`)
    expect(domEl).toBeTruthy()
    domEl!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush(6)
    expect(manager.state.activeId).toBe(overlayNode!.id)
    expect(overlayNode!.info?.rendererName).toBe('button')

    manager.updateField(overlayNode!.id, 'label', '插槽内改过的按钮')
    await flush(8)
    expect(canvas.textContent).toContain('插槽内改过的按钮')
    expect(JSON.stringify(manager.value)).not.toContain('$$id')
  })

  it('Block 插件的事件与动作进入编辑器事件解析与动作查询（EventEditorRenderer 同源）', async () => {
    const editor = await mountEditor({ type: 'page', body: [{ type: 'demo-workflow-canvas', props: {} }] })
    const manager = editor.getManager()
    expect(manager.getPluginEvents('demo-workflow-canvas')?.map((e) => e.eventName)).toEqual(
      expect.arrayContaining(['nodeSelected', 'structureChanged']),
    )
    expect(manager.getPluginActions('demo-workflow-canvas')?.map((a) => a.actionType)).toEqual(
      expect.arrayContaining(['addNode', 'updateNode']),
    )
  })
})
