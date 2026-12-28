// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { resetToasts, type SchemaObject } from '@maxid-open/vamis-core'
import { createEnvelopeRegistry, type EnvelopeCodec } from '@maxid-open/vamis-core/envelope'
import type { EditorManager } from './manager'
import VamisEditor from './VamisEditor.vue'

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
  resetToasts()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 10; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 5; i += 1) await nextTick()
}

const screenCodec: EnvelopeCodec<Record<string, unknown>> = {
  id: 'acme.screen-editor',
  match: { apiVersion: 'acme.ir/v1', kind: 'Screen' },
  roundTrip: 'lossless',
  schemaPointer: '/payload/view',
  toSchema: (env) => structuredClone(((env as Record<string, unknown>).payload as { view: SchemaObject }).view),
}

const projectedCodec: EnvelopeCodec<Record<string, unknown>> = {
  id: 'acme.projected-editor',
  match: { apiVersion: 'acme.ir/v1', kind: 'Projection' },
  roundTrip: 'projected',
  toSchema: (env) => structuredClone(((env as Record<string, unknown>).projection as { ui: SchemaObject }).ui),
  mapPatch: () => ({ ops: [] }),
}

function makeRegistry() {
  const reg = createEnvelopeRegistry({ includeBuiltins: false })
  reg.register(screenCodec)
  reg.register(projectedCodec)
  return reg
}

function mountEditor(initialModel: unknown, extraProps: Record<string, unknown> = {}) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  let exposed: { manager: EditorManager } | null = null
  const model = reactive<{ value: unknown }>({ value: initialModel })
  const changeEvents: SchemaObject[] = []
  const app: App = createApp({
    render: () =>
      h(VamisEditor, {
        ref: (instance: unknown) => {
          exposed = instance as { manager: EditorManager } | null
        },
        modelValue: model.value as SchemaObject,
        'onUpdate:modelValue': (next: unknown) => {
          model.value = next
        },
        onChange: (value: SchemaObject) => {
          changeEvents.push(value)
        },
        ...extraProps,
      }),
  })
  app.use(createPinia())
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return { el, model, changeEvents, manager: () => exposed!.manager }
}

describe('[vamis-extension] VamisEditor 可选 envelopeRegistry 接入（M7）', () => {
  it('lossless 自定义信封（字符串 v-model）：画布编辑子树后输出完整信封且保留 meta/acl/未知键', async () => {
    const inputEnv = {
      apiVersion: 'acme.ir/v1',
      kind: 'Screen',
      meta: { id: 'screen-01', labels: { app: 'ops' } },
      acl: ['role.editor'],
      payload: { view: { type: 'page', title: '原页面标题', body: [{ type: 'tpl', tpl: '内容 ${x}' }] }, pageConfig: { layout: 'wide' } },
      unknownField: { keep: [1, 2, 3] },
    }
    const inputText = JSON.stringify(inputEnv)
    const { manager, model } = mountEditor(inputText, { envelopeRegistry: makeRegistry() })
    await flush()

    const m = manager()
    expect((m.schema as SchemaObject).title).toBe('原页面标题')
    const rootId = m.getNodeByPath('')!.id
    expect(m.updateField(rootId, 'title', '画布新标题')).toBe(true)
    await flush()

    expect(typeof model.value).toBe('string')
    const out = JSON.parse(String(model.value))
    expect(out).toEqual({
      ...inputEnv,
      payload: { ...inputEnv.payload, view: { ...inputEnv.payload.view, title: '画布新标题' } },
    })
    expect((m.schema as SchemaObject).title).toBe('画布新标题')
  })

  it('lossless 自定义信封（对象 modelValue）：update:modelValue 回写完整信封对象而非裸子树', async () => {
    const inputEnv = {
      apiVersion: 'acme.ir/v1',
      kind: 'Screen',
      meta: { id: 'obj-01' },
      payload: { view: { type: 'page', title: '对象输入', body: [] } },
    }
    const { manager, model } = mountEditor(structuredClone(inputEnv), { envelopeRegistry: makeRegistry() })
    await flush()
    const m = manager()
    const rootId = m.getNodeByPath('')!.id
    m.updateField(rootId, 'title', '对象回写后')
    await flush()

    expect(model.value).toEqual({
      ...inputEnv,
      payload: { view: { type: 'page', title: '对象回写后', body: [] } },
    })
  })

  it('内置 vamis.ui-page 经 envelopeRegistry 命中非根节点 schemaPointer=/spec，字符串往返保留自定义 metadata 与扩展键', async () => {
    const reg = createEnvelopeRegistry()
    const irDoc = {
      apiVersion: 'lcdp.ir/v1',
      kind: 'UiPage',
      metadata: { name: 'custom-ir', labels: { custom: 'yes' }, extraMeta: 'preserved' },
      spec: { type: 'page', title: 'IR 标题', body: [] },
      customExt: { flag: 1 },
    }
    const text = JSON.stringify(irDoc)
    const { manager, model } = mountEditor(text, { envelopeRegistry: reg })
    await flush()
    const m = manager()
    const rootId = m.getNodeByPath('')!.id
    m.updateField(rootId, 'title', 'IR 改后')
    await flush()
    expect(JSON.parse(String(model.value))).toEqual({
      ...irDoc,
      spec: { type: 'page', title: 'IR 改后', body: [] },
    })
  })

  it('projected codec 在编辑器画布预览但 serialize 绝不调 fromSchema 覆盖原信封', async () => {
    const fromSpy = vi.fn(() => ({ overwritten: true }))
    const reg = createEnvelopeRegistry({ includeBuiltins: false })
    reg.register({ ...projectedCodec, fromSchema: fromSpy as never })
    const input = {
      apiVersion: 'acme.ir/v1',
      kind: 'Projection',
      projection: { ui: { type: 'page', title: '投影子树', body: [] } },
      rawSource: { keep: 'original' },
    }
    const { manager, model, changeEvents } = mountEditor(JSON.stringify(input), { envelopeRegistry: reg })
    await flush()
    const m = manager()
    expect((m.schema as SchemaObject).title).toBe('投影子树')
    const rootId = m.getNodeByPath('')!.id
    m.updateField(rootId, 'title', '画布尝试改')
    await flush()

    expect(fromSpy).not.toHaveBeenCalled()
    expect(JSON.parse(String(model.value))).toEqual(input)
    expect(changeEvents.at(-1)?.title).toBe('画布尝试改')
  })

  it('单独传 envelopeCodec prop（不传 envelopeRegistry）也按该 codec 解析与写回信封', async () => {
    const input = {
      apiVersion: 'acme.ir/v1',
      kind: 'Screen',
      meta: { id: 'single-codec' },
      payload: { view: { type: 'page', title: '单codec输入', body: [] } },
    }
    const { manager, model } = mountEditor(structuredClone(input), { envelopeCodec: screenCodec })
    await flush()
    const m = manager()
    expect((m.schema as SchemaObject).title).toBe('单codec输入')
    const rootId = m.getNodeByPath('')!.id
    m.updateField(rootId, 'title', '单codec改后')
    await flush()
    expect(model.value).toEqual({ ...input, payload: { view: { type: 'page', title: '单codec改后', body: [] } } })
  })

  it('默认不传 envelopeRegistry 时行为与现状一致，且传了 envelopeRegistry 时 vamis.native 普通 Schema 走原生路径', async () => {
    const plain = { type: 'page', title: '原生普通页', body: [] }
    const a = mountEditor(structuredClone(plain))
    await flush()
    const rootA = a.manager().getNodeByPath('')!.id
    a.manager().updateField(rootA, 'title', '无注册表改')
    await flush()
    expect(a.model.value).toEqual({ type: 'page', title: '无注册表改', body: [] })

    const b = mountEditor(structuredClone(plain), { envelopeRegistry: createEnvelopeRegistry() })
    await flush()
    const rootB = b.manager().getNodeByPath('')!.id
    b.manager().updateField(rootB, 'title', '有注册表原生路径')
    await flush()
    expect(b.model.value).toEqual({ type: 'page', title: '有注册表原生路径', body: [] })
  })
})
