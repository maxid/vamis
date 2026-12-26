// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { parse as parseYaml } from 'yaml'
import {
  TYPE_CATALOGS,
  createDefaultEnv,
  runAction,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import {
  ACTION_CONTRACT,
  ACTION_EVENT_LOCALES,
  ACTION_NON_PROPERTY_FIELDS,
  getComponentContract,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import { cleanNodeSourceValue } from './node-source'
import { panelBodyForType } from './panels'
import type { EditorManager } from './manager'
import VamisEditor from './VamisEditor.vue'

const editorHarness = vi.hoisted(() => ({
  mountedEditors: [] as Array<{ language: string; value: string }>,
}))

function createFakeEditorSession(initialValue: string) {
  let current = initialValue
  const disposable = { dispose() {} }
  return {
    editor: {
      getValue: () => current,
      setValue: (next: string) => {
        current = next
      },
      getModel: () => null,
      layout() {},
      fit() {},
      focus() {},
      updateOptions() {},
      onDidLayoutChange: () => disposable,
      onDidChangeModelContent: () => disposable,
      onDidFocusEditorWidget: () => disposable,
      onDidBlurEditorWidget: () => disposable,
      getLayoutInfo: () => ({ contentLeft: 0, contentWidth: 200, verticalScrollbarWidth: 0 }),
      getTopForLineNumber: () => 0,
      getOption: () => 12,
      getDomNode: () => null,
    },
    monaco: {
      editor: {
        defineTheme() {},
        setTheme() {},
        setModelLanguage() {},
        EditorOption: { fontFamily: 1, fontSize: 2, lineHeight: 3 },
      },
    },
    dispose() {},
  }
}

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: vi.fn(() => 'vamis-vs'),
  editorChrome: () => ({}),
  editorHeight: () => '100%',
  normalizeEditorValue: (value: unknown) => String(value ?? ''),
  registerCustomLang: () => undefined,
  syncEditorPlaceholder: () => undefined,
  syncOverflowHostTheme: () => undefined,
  mountCodeEditor: vi.fn(async (_el: HTMLElement, opts: { value?: string }) => createFakeEditorSession(String(opts?.value ?? ''))),
  mountFormEditor: vi.fn(async (_el: HTMLElement, opts: { value?: string; language?: string }) => {
    editorHarness.mountedEditors.push({ language: String(opts?.language || ''), value: String(opts?.value ?? '') })
    return createFakeEditorSession(String(opts?.value ?? ''))
  }),
  mountDiffEditor: vi.fn(async () => createFakeEditorSession('')),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  editorHarness.mountedEditors.length = 0
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 10; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 5; i += 1) await nextTick()
}

function mountEditor(value: SchemaObject, extraProps: Record<string, unknown> = {}) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  let exposed: { manager: EditorManager } | null = null
  const app: App = createApp({
    render: () =>
      h(VamisEditor, {
        ref: (instance: unknown) => {
          exposed = instance as { manager: EditorManager } | null
        },
        value,
        ...extraProps,
      }),
  })
  app.use(createPinia())
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return { el, manager: () => exposed!.manager }
}

async function setLabel(el: HTMLElement, text: string) {
  const items = el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item[data-name="label"]')
  expect(items).toHaveLength(1)
  const input = items[0].querySelector<HTMLInputElement>('input')!
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

function readonlyItems(el: HTMLElement, field: string): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(`[data-contract-readonly][data-field-name="${field}"]`))
}

const EXPECTED_COMPLEX = [
  { name: 'body', valueType: 'schema' },
  { name: 'feedback', valueType: 'schema' },
  { name: 'dialog', valueType: 'schema' },
  { name: 'drawer', valueType: 'schema' },
  { name: 'toast', valueType: 'object' },
  { name: 'required', valueType: 'array' },
  { name: 'nextCondition', valueType: 'schema' },
  { name: 'close', valueType: 'schema' },
  { name: 'tooltipTrigger', valueType: 'schema' },
  { name: 'reload', valueType: 'string' },
  { name: 'args', valueType: 'object' },
  { name: 'messages', valueType: 'object' },
  { name: 'onClick', valueType: 'schema' },
] as const

function allRawNodes(nodes: unknown): SchemaObject[] {
  if (!Array.isArray(nodes)) return []
  return (nodes as SchemaObject[]).flatMap((node) => [
    node,
    ...allRawNodes(node.body),
    ...((node.tabs as SchemaObject[]) || []).flatMap((tab) => allRawNodes(tab.body)),
  ])
}

describe('P-ACT remaining complex/union Action properties and explicit owner boundaries', () => {
  it('declares 13 custom fields without defaults with complete locales and readonly+source fallback without stringification', () => {
    expect(validateComponentContractLocales(ACTION_CONTRACT, ACTION_EVENT_LOCALES)).toEqual([])
    expect(getComponentContract('action').status).toBe('found')
    const byName = new Map((ACTION_CONTRACT.properties || []).map((p) => [p.name, p]))
    for (const item of EXPECTED_COMPLEX) {
      const prop = byName.get(item.name)
      expect(prop, item.name).toBeTruthy()
      expect(prop).toMatchObject({
        labelKey: `Action.property.${item.name}`,
        valueType: item.valueType,
        edit: 'custom',
      })
      expect(prop?.defaultValue).toBeUndefined()
      expect(ACTION_EVENT_LOCALES['zh-CN'][prop!.labelKey]).toBeTruthy()
      expect(ACTION_EVENT_LOCALES['en-US'][prop!.labelKey]).toBeTruthy()
    }

    for (const field of EXPECTED_COMPLEX.map((f) => f.name)) {
      const nodes = allRawNodes(panelBodyForType('button')!).filter((n) => n.fieldName === field || n.name === field)
      expect(nodes, `composed field ${field}`).toHaveLength(1)
      expect(nodes[0]).toMatchObject({
        type: 'contract-property-readonly',
        fieldName: field,
        reason: 'custom',
        __editorLabelKey: `Action.property.${field}`,
      })
      expect(nodes[0].name).toBeUndefined()
    }

    const contractNames = new Set((ACTION_CONTRACT.properties || []).map((p) => p.name))
    const nonContractNames = Object.keys(ACTION_NON_PROPERTY_FIELDS)
    for (const name of nonContractNames) {
      expect(contractNames.has(name), `overlap ${name}`).toBe(false)
      const entry = ACTION_NON_PROPERTY_FIELDS[name]
      expect(entry.owner.length).toBeGreaterThan(0)
      expect(entry.reason.length).toBeGreaterThan(0)
    }
    const seedKeys = Object.keys(TYPE_CATALOGS.action.properties || {})
    const missingSeed = seedKeys.filter((key) => !contractNames.has(key) && !nonContractNames.includes(key))
    expect(missingSeed).toEqual([])
    for (const runtimeField of ['target', 'copy', 'content', 'onEvent', 'componentId', 'componentName', 'link']) {
      expect(nonContractNames).toContain(runtimeField)
    }
  })

  it('keeps dialog/body complex values readonly across label edits, locale switch and opens current node source with exact values', async () => {
    const dialogObj = {
      title: '详情弹框',
      body: [{ type: 'tpl', tpl: 'DIALOG-RAW-${id}' }],
      actions: [{ type: 'button', label: '确定' }],
    }
    const bodyArr = [{ type: 'tpl', tpl: 'BODY-RAW' }, { type: 'icon', icon: 'fa fa-check' }]
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = mountEditor(
      { type: 'button', label: '容器/弹窗按钮', dialog: dialogObj, body: bodyArr },
      { vamisEnv },
    )
    await flush()
    const m = manager()
    expect(readonlyItems(el, 'dialog')).toHaveLength(1)
    expect(readonlyItems(el, 'body')).toHaveLength(1)
    expect(readonlyItems(el, 'dialog')[0].textContent).toContain('对话框配置')
    expect(readonlyItems(el, 'body')[0].textContent).toContain('按钮子内容')
    expect(readonlyItems(el, 'dialog')[0].querySelector('input, textarea')).toBeNull()
    expect(readonlyItems(el, 'dialog')[0].textContent).not.toContain('DIALOG-RAW')

    await setLabel(el, '只改外层标签')
    expect(m.schema.label).toBe('只改外层标签')
    expect(cleanNodeSourceValue(m.schema.dialog)).toEqual(dialogObj)
    expect(cleanNodeSourceValue(m.schema.body)).toEqual(bodyArr)
    expect(m.canUndo).toBe(true)
    m.undo()
    await flush()
    expect(m.schema.label).toBe('容器/弹窗按钮')
    expect(cleanNodeSourceValue(m.schema.dialog)).toEqual(dialogObj)

    const changesBeforeLocale = m.canUndo
    vamisEnv.locale = 'en-US'
    await flush()
    expect(readonlyItems(el, 'dialog')[0].textContent).toContain('Dialog config')
    expect(readonlyItems(el, 'body')[0].textContent).toContain('Button body')
    expect(readonlyItems(el, 'dialog')[0].querySelector<HTMLButtonElement>('button[data-open-node-source]')?.textContent?.trim()).toBe('Open source')
    expect(m.canUndo).toBe(changesBeforeLocale)
    expect(cleanNodeSourceValue(m.schema.dialog)).toEqual(dialogObj)
    expect(cleanNodeSourceValue(m.schema.body)).toEqual(bodyArr)

    const sourceBtn = readonlyItems(el, 'dialog')[0].querySelector<HTMLButtonElement>('button[data-open-node-source]')!
    editorHarness.mountedEditors.length = 0
    sourceBtn.click()
    await flush()
    const yamlSessions = editorHarness.mountedEditors.filter((item) => item.language === 'yaml')
    expect(yamlSessions.length).toBeGreaterThan(0)
    const doc = parseYaml(yamlSessions.at(-1)!.value) as SchemaObject
    expect(doc.dialog).toEqual(dialogObj)
    expect(doc.body).toEqual(bodyArr)
  })

  it('preserves required array without stringifying and blocks runAction when form.validate fails', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = mountEditor({ type: 'button', label: '提交校验', required: ['userName', 'phone'] }, { vamisEnv })
    await flush()
    const m = manager()
    expect(readonlyItems(el, 'required')).toHaveLength(1)
    expect(readonlyItems(el, 'required')[0].textContent).not.toContain('userName')

    await setLabel(el, '提交校验2')
    expect(cleanNodeSourceValue(m.schema.required)).toEqual(['userName', 'phone'])
    expect(typeof m.schema.required).not.toBe('string')
    m.undo()
    await flush()
    expect(m.schema.label).toBe('提交校验')

    const notify = vi.fn()
    const env = createDefaultEnv({ locale: 'zh-CN', parseLocation: false, notify })
    const validate = vi.fn(() => false)
    const submit = vi.fn(async () => true)
    const ran = await runAction(
      { ...m.schema, actionType: 'submit' },
      { env, data: {}, form: { validate, submit } } as unknown as Parameters<typeof runAction>[1],
    )
    expect(ran).toBe(false)
    expect(validate).toHaveBeenCalledWith(['userName', 'phone'])
    expect(submit).not.toHaveBeenCalled()
    expect(notify).toHaveBeenCalledWith('error', expect.any(String))

    vamisEnv.locale = 'en-US'
    await flush()
    expect(readonlyItems(el, 'required')[0].textContent).toContain('Required fields')
    expect(cleanNodeSourceValue(m.schema.required)).toEqual(['userName', 'phone'])
  })

  it('preserves close boolean and string union values in readonly boundary and closes current or named overlay at runtime', async () => {
    const boolEditor = mountEditor({ type: 'button', label: '关当前', actionType: 'toast', msg: 'hi', close: true })
    await flush()
    const bm = boolEditor.manager()
    expect(readonlyItems(boolEditor.el, 'close')).toHaveLength(1)
    await setLabel(boolEditor.el, '改标签')
    expect(bm.schema.close).toBe(true)

    const closeDialog = vi.fn()
    const closeDrawer = vi.fn()
    const closeById = vi.fn()
    const notify = vi.fn()
    const env = createDefaultEnv({ locale: 'zh-CN', parseLocation: false, notify })
    const overlay = { closeDialog, closeDrawer, closeById, state: { dialogs: [{ key: 1, schema: { name: 'curDlg' }, data: {} }], drawers: [] } }
    await runAction(
      { ...bm.schema, actionType: 'toast' },
      { env, data: {}, overlay } as unknown as Parameters<typeof runAction>[1],
    )
    expect(closeDialog).toHaveBeenCalledTimes(1)

    const strEditor = mountEditor({ type: 'button', label: '关指定', actionType: 'toast', msg: 'hi', close: 'ancestorDlg' })
    await flush()
    const sm = strEditor.manager()
    expect(readonlyItems(strEditor.el, 'close')).toHaveLength(1)
    await setLabel(strEditor.el, '再改标签')
    expect(sm.schema.close).toBe('ancestorDlg')

    const scopedClose = vi.fn(() => true)
    await runAction(
      { ...sm.schema, actionType: 'toast' },
      { env, data: {}, overlay: { ...overlay, state: { dialogs: [], drawers: [] } }, scoped: { close: scopedClose } } as unknown as Parameters<typeof runAction>[1],
    )
    expect(scopedClose).toHaveBeenCalledWith('ancestorDlg')
  })
})
