// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { registerLocalePack, type PlainObject, type SchemaObject } from '@maxid-open/vamis-core'
import { createEnvelopeRegistry, type EnvelopeCodec } from '@maxid-open/vamis-core/envelope'
import '@maxid-open/vamis'
import {
  VamisNodeInspector,
  getNodeAtTargetPath,
  parseTargetPath,
  replaceNodeFieldAtPath,
  type NodeInspectorPatch,
  type ProjectedApplyPayload,
} from './inspector'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: vi.fn(() => 'vamis-vs'),
  editorChrome: () => ({}),
  editorHeight: () => '100%',
  normalizeEditorValue: (value: unknown) => String(value ?? ''),
  registerCustomLang: () => undefined,
  syncEditorPlaceholder: () => undefined,
  syncOverflowHostTheme: () => undefined,
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 6; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 15))
  for (let i = 0; i < 3; i += 1) await nextTick()
}

function mountComp(comp: unknown, propsFactory: () => Record<string, unknown>) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const app: App = createApp({
    render: () => h(comp as never, propsFactory() as never),
  })
  app.use(createPinia())
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return el
}

async function setNativeInput(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  input.dispatchEvent(new Event('blur'))
  await flush()
}

function fieldInput(root: ParentNode, name: string): HTMLInputElement {
  const item = root.querySelector(`.vamis-form-item[data-name="${name}"]`)
  expect(item, `form item ${name}`).toBeTruthy()
  const input = item!.querySelector<HTMLInputElement>('input')
  expect(input, `input inside ${name}`).toBeTruthy()
  return input!
}

registerLocalePack({
  'zh-CN': {
    'DemoCard.prop.title': '卡片标题',
    'DemoCard.prop.max': '最大条数',
    'DemoCard.prop.enabled': '启用开关',
  },
})

describe('[vamis-extension] M6 第 1 档 VamisNodeInspector 与 project/lossless/projected 编辑', () => {
  it('纯路径工具：JSON Pointer 与点路径解析、~0/~1 反转义、防原型污染、字段删除补丁', () => {
    expect(parseTargetPath('/body/0')).toEqual(['body', '0'])
    expect(parseTargetPath('body.0')).toEqual(['body', '0'])
    expect(parseTargetPath('')).toEqual([])
    expect(parseTargetPath('/a~1b/0')).toEqual(['a/b', '0'])
    expect(parseTargetPath('/__proto__/x')).toBeNull()
    expect(parseTargetPath('/bad~2')).toBeNull()

    const doc: SchemaObject = { type: 'page', body: [{ type: 'button', label: 'A', id: 'b1' }] }
    expect(getNodeAtTargetPath(doc, '/body/0')?.id).toBe('b1')
    expect(getNodeAtTargetPath(doc, '/body/99')).toBeUndefined()
    const replaced = replaceNodeFieldAtPath(doc, '/body/0', 'label', undefined)
    expect(replaced).not.toBeNull()
    expect((replaced!.schema.body as SchemaObject[])[0]).not.toHaveProperty('label')
    expect(replaced!.operations).toEqual([{ op: 'remove', path: '/body/0/label' }])
    expect(doc.body && (doc.body as SchemaObject[])[0].label).toBe('A')
    expect(replaceNodeFieldAtPath(doc, '/missing/0', 'label', 'x')).toBeNull()
  })

  it('内置 button 节点 JSON Pointer 编辑：复用契约面板、回写完整根文档并发出 patch/change/update:modelValue、无三栏画布外壳', async () => {
    const initial: SchemaObject = {
      type: 'page',
      title: '根标题',
      body: [{ type: 'button', label: '原按钮' }, { type: 'tpl', tpl: '其它节点' }],
    }
    const frozenCopy = structuredClone(initial)
    const state = reactive({ doc: initial })
    const patches: NodeInspectorPatch[] = []
    const changes: SchemaObject[] = []
    const el = mountComp(VamisNodeInspector, () => ({
      modelValue: state.doc,
      'onUpdate:modelValue': (v: SchemaObject | string) => {
        state.doc = v as SchemaObject
      },
      targetPath: '/body/0',
      onPatch: (d: NodeInspectorPatch) => patches.push(d),
      onChange: (s: SchemaObject) => changes.push(s),
    }))
    await flush()

    expect(el.querySelector('.vamis-editor-shell')).toBeNull()
    expect(el.querySelector('[data-editor-canvas]')).toBeNull()
    const input = fieldInput(el, 'label')
    expect(input.value).toBe('原按钮')
    expect(input.value).not.toContain('DemoCard')

    await setNativeInput(input, '新按钮文案')
    expect(state.doc.body).toHaveLength(2)
    expect((state.doc.body as SchemaObject[])[0].label).toBe('新按钮文案')
    expect((state.doc.body as SchemaObject[])[1].tpl).toBe('其它节点')
    expect(state.doc.title).toBe('根标题')
    expect(input).toBeTruthy()
    expect(patches.length).toBeGreaterThan(0)
    expect(changes.length).toBeGreaterThan(0)
    expect(patches.at(-1)?.field).toBe('label')
    expect(patches.at(-1)?.value).toBe('新按钮文案')
    expect(patches.at(-1)?.operations.some((op) => op.path.includes('/body/0/label'))).toBe(true)
    expect(changes.at(-1)).toEqual(state.doc)
    // 原 props 首次输入未被原地修改
    expect((frozenCopy.body as SchemaObject[])[0].label).toBe('原按钮')
  })

  it('点路径 body.0 定位与 readonly 模式拦截回写', async () => {
    const doc = { type: 'page', body: [{ type: 'button', label: '点路径按钮' }] }
    const el1 = mountComp(VamisNodeInspector, () => ({ schema: doc, targetPath: 'body.0' }))
    await flush()
    expect(fieldInput(el1, 'label').value).toBe('点路径按钮')

    const patches: unknown[] = []
    const el2 = mountComp(VamisNodeInspector, () => ({
      schema: structuredClone(doc),
      targetPath: 'body.0',
      readonly: true,
      onPatch: (d: unknown) => patches.push(d),
      onChange: (d: unknown) => patches.push(d),
    }))
    await flush()
    await setNativeInput(fieldInput(el2, 'label'), '只读不该生效')
    expect(patches).toEqual([])
  })

  it('自定义 Block properties 契约自动成组与本地化词包 label 渲染', async () => {
    const el = mountComp(VamisNodeInspector, () => ({
      schema: { type: 'demo-card', title: '初始卡片', max: 5, enabled: false },
      properties: [
        { name: 'title', labelKey: 'DemoCard.prop.title', valueType: 'string', edit: 'auto' },
        { name: 'max', labelKey: 'DemoCard.prop.max', valueType: 'number', edit: 'auto', editorPrecision: 0 },
        { name: 'enabled', labelKey: 'DemoCard.prop.enabled', valueType: 'boolean', edit: 'auto' },
      ],
    }))
    await flush()
    expect(el.textContent).toContain('卡片标题')
    expect(el.textContent).toContain('最大条数')
    const titleInput = fieldInput(el, 'title')
    expect(titleInput.value).toBe('初始卡片')
  })

  it('lossless 自定义信封：Inspector 子节点修改写回完整信封对象，外围 meta/extra 原样保留，change 发画布根 Schema', async () => {
    const reg = createEnvelopeRegistry({ includeBuiltins: false })
    const codec: EnvelopeCodec<Record<string, unknown>> = {
      id: 'acme.inspector-screen',
      match: { apiVersion: 'acme.ir/v1', kind: 'Screen' },
      roundTrip: 'lossless',
      schemaPointer: '/payload/view',
      toSchema: (env) => structuredClone(((env as Record<string, unknown>).payload as { view: SchemaObject }).view),
    }
    reg.register(codec)
    const env = {
      apiVersion: 'acme.ir/v1',
      kind: 'Screen',
      meta: { owner: 'ops', version: 3 },
      payload: { view: { type: 'page', title: '信封页', body: [{ type: 'button', label: '信封原按钮' }] } },
      extra: { keep: [1, 2] },
    }
    const state = reactive({ model: structuredClone(env) as PlainObject })
    const changes: SchemaObject[] = []
    const el = mountComp(VamisNodeInspector, () => ({
      modelValue: state.model,
      'onUpdate:modelValue': (v: SchemaObject | string) => {
        state.model = v as PlainObject
      },
      envelopeRegistry: reg,
      targetPath: '/body/0',
      onChange: (s: SchemaObject) => changes.push(s),
    }))
    await flush()
    expect(fieldInput(el, 'label').value).toBe('信封原按钮')
    await setNativeInput(fieldInput(el, 'label'), '信封新按钮')

    const out = state.model as unknown as typeof env
    expect(out.meta).toEqual({ owner: 'ops', version: 3 })
    expect(out.extra).toEqual({ keep: [1, 2] })
    expect(out.payload.view.body[0].label).toBe('信封新按钮')
    expect(changes.at(-1)?.type).toBe('page')
    expect((changes.at(-1)?.body as SchemaObject[])[0].label).toBe('信封新按钮')
  })

  it('projected 模式：editableBindings 白名单直改 + mapPatch 无法映射项先展示/可导出/可放弃，确认才写回信封', async () => {
    const codec: EnvelopeCodec<Record<string, unknown>> = {
      id: 'acme.projected-inspector',
      match: { apiVersion: 'acme.ir/v1', kind: 'Projection' },
      roundTrip: 'projected',
      toSchema: (env) => {
        const ir = (env as Record<string, unknown>).ir as { meta: { title: string }; view: { subTitle: string } }
        return { type: 'page', title: ir.meta.title, subTitle: ir.view.subTitle }
      },
      mapPatch: (ops) => {
        const mapped = []
        const unsupported: string[] = []
        for (const op of ops) {
          if (op.path === '/title') mapped.push({ ...op, path: `/ir/meta${op.path}` })
          else unsupported.push(op.path)
        }
        return { ops: mapped, unsupported }
      },
      editableBindings: [
        { pointer: '/settings/density', field: { type: 'string', title: '密度', enum: ['comfortable', 'compact'] } },
        { pointer: '/settings/pageSize', field: { type: 'integer', title: '页大小', minimum: 1, maximum: 100 } },
      ],
    }
    const reg = createEnvelopeRegistry({ includeBuiltins: false })
    reg.register(codec)
    const initialEnv = {
      apiVersion: 'acme.ir/v1',
      kind: 'Projection',
      ir: { meta: { title: '投影子标题' }, view: { subTitle: '副标题原文' } },
      settings: { density: 'compact', pageSize: 20 },
      sourceRaw: { immutable: 1 },
    }
    const state = reactive({ model: structuredClone(initialEnv) as PlainObject })
    const projectedApplies: ProjectedApplyPayload[] = []
    const el = mountComp(VamisNodeInspector, () => ({
      modelValue: state.model,
      'onUpdate:modelValue': (v: SchemaObject | string) => {
        state.model = v as PlainObject
      },
      envelopeRegistry: reg,
      onProjectedApply: (p: ProjectedApplyPayload) => projectedApplies.push(p),
    }))
    await flush()

    expect(el.querySelector('[data-projected-panel]')).toBeTruthy()
    expect(fieldInput(el, 'title').value).toBe('投影子标题')
    expect(el.querySelector('[data-projected-bindings]')).toBeTruthy()

    // 1. mapPatch 不支持的字段：先展示 unsupported，原信封不变；导出提案；放弃清空
    await setNativeInput(fieldInput(el, 'subTitle'), '尝试改副标题')
    expect((state.model as unknown as typeof initialEnv).ir.view.subTitle).toBe('副标题原文')
    const unsupportedEls = Array.from(el.querySelectorAll('[data-unsupported-path]'))
    expect(unsupportedEls.map((n) => n.textContent)).toContain('/subTitle')

    ;(el.querySelector('[data-projected-export]') as HTMLButtonElement).click()
    await flush()
    const proposal = el.querySelector<HTMLTextAreaElement>('[data-projected-proposal]')
    expect(proposal?.value).toContain('/subTitle')

    ;(el.querySelector('[data-projected-cancel]') as HTMLButtonElement).click()
    await flush()
    expect(el.querySelectorAll('[data-unsupported-path]')).toHaveLength(0)
    expect((state.model as unknown as typeof initialEnv).ir.view.subTitle).toBe('副标题原文')

    // 2. mapPatch 支持映射的字段：确认后只改映射目标，外围 sourceRaw 不动
    await setNativeInput(fieldInput(el, 'title'), '投影子标题改')
    expect(el.querySelectorAll('[data-unsupported-path]')).toHaveLength(0)
    ;(el.querySelector('[data-projected-confirm-apply]') as HTMLButtonElement).click()
    await flush()
    expect((state.model as unknown as typeof initialEnv).ir.meta.title).toBe('投影子标题改')
    expect((state.model as unknown as typeof initialEnv).sourceRaw).toEqual({ immutable: 1 })
    expect(projectedApplies.at(-1)?.unsupported).toEqual([])

    // 3. editableBindings 直改白名单字段
    const pageSizeInput = el.querySelector<HTMLInputElement>('[data-projected-bindings] input')
    expect(pageSizeInput).toBeTruthy()
    const inputs = el.querySelectorAll<HTMLInputElement>('[data-projected-bindings] input')
    const targetInput = inputs.length > 1 ? inputs[1] : pageSizeInput!
    await setNativeInput(targetInput, '33')
    const bindingApplyBtn = el.querySelector<HTMLButtonElement>('[data-projected-bindings-apply]')!
    bindingApplyBtn.click()
    await flush()
    expect(Number((state.model as unknown as typeof initialEnv).settings.pageSize)).toBe(33)
    expect((state.model as unknown as typeof initialEnv).ir.meta.title).toBe('投影子标题改')
  })

  it('公共文案走统一翻译通道（vamisEnv.translate 覆盖）且 targetPath 不存在时给空态不报错', async () => {
    const el = mountComp(VamisNodeInspector, () => ({
      schema: { type: 'page', title: 'x' },
      targetPath: '/body/99',
      vamisEnv: {
        translate: (key: string) => `CUSTOM(${key})`,
      },
    }))
    await flush()
    const empty = el.querySelector('[data-inspector-empty]')
    expect(empty).toBeTruthy()
    expect(empty!.textContent).toContain('CUSTOM(')
  })
})

describe('[vamis-extension] VamisNodeInspector propsNamespace（Block schema.props 参数微调）', () => {
  it('propsNamespace="props" 时面板读取与回写 schema.props 子对象，operations 指向嵌套 JSON Pointer 且不污染顶层', async () => {
    registerLocalePack({
      'zh-CN': { 'DemoProps.title': '区块标题', 'DemoProps.maxRows': '最大行数' },
    })
    const doc: SchemaObject = {
      type: 'page',
      body: [{ type: 'demo-block', props: { title: '原参数标题', maxRows: 3 } }],
    }
    const state = reactive({ doc: structuredClone(doc) })
    const patches: NodeInspectorPatch[] = []
    const el = mountComp(VamisNodeInspector, () => ({
      modelValue: state.doc,
      'onUpdate:modelValue': (v: SchemaObject | string) => {
        state.doc = v as SchemaObject
      },
      targetPath: '/body/0',
      propsNamespace: 'props',
      properties: [
        { name: 'title', labelKey: 'DemoProps.title', valueType: 'string', edit: 'auto' },
        { name: 'maxRows', labelKey: 'DemoProps.maxRows', valueType: 'number', edit: 'auto', editorPrecision: 0 },
      ],
      onPatch: (d: NodeInspectorPatch) => patches.push(d),
    }))
    await flush()

    const input = fieldInput(el, 'title')
    expect(input.value).toBe('原参数标题')
    await setNativeInput(input, '微调后的参数标题')

    const node = (state.doc.body as SchemaObject[])[0]
    expect((node.props as PlainObject).title).toBe('微调后的参数标题')
    expect((node.props as PlainObject).maxRows).toBe(3)
    expect(node.title).toBeUndefined()
    expect(patches.at(-1)?.operations[0]?.path).toBe('/body/0/props/title')
  })
})
