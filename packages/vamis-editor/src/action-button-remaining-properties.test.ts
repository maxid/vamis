// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { actionJumpUrl, createDefaultEnv, resetToasts, runAction, useToastState, type SchemaObject } from '@maxid-open/vamis-core'
import { ACTION_CONTRACT } from '@maxid-open/vamis/contracts'
import { cleanNodeSourceValue } from './node-source'
import { panelBodyForType } from './panels'
import { resolveEditorProperties } from './property-contract'
import type { EditorManager } from './manager'
import VamisEditor from './VamisEditor.vue'

const editorHarness = vi.hoisted(() => ({
  mountedEditors: [] as Array<{ language: string; value: string }>,
}))

function createFakeEditorSession(initialValue: string) {
  let current = initialValue
  const disposable = { dispose() {} }
  const editor = {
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
  }
  return {
    editor,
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
  editorChrome: (opts: { lineNumbers: string; folding: boolean }) => ({
    lineNumbers: opts.lineNumbers,
    folding: opts.folding,
    foldingStrategy: 'auto',
    showFoldingControls: opts.folding ? 'mouseover' : 'never',
    glyphMargin: false,
    lineDecorationsWidth: opts.folding ? 12 : 0,
    lineNumbersMinChars: opts.lineNumbers === 'off' ? 0 : 3,
  }),
  editorHeight: () => '100%',
  normalizeEditorValue: (value: unknown) => (value == null ? '' : String(value)),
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
  resetToasts()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 10; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 5; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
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

function fieldItems(el: HTMLElement, name: string): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(`.vamis-editor-right-panel .vamis-form-item[data-name="${name}"]`))
}

function fieldInput(el: HTMLElement, name: string): HTMLInputElement {
  const items = fieldItems(el, name)
  expect(items, `form item ${name}`).toHaveLength(1)
  const input = items[0].querySelector<HTMLInputElement>('input')
  expect(input).toBeTruthy()
  return input!
}

async function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

async function switchRightTab(el: HTMLElement, id: 'properties' | 'appearance') {
  const candidates = id === 'properties' ? ['属性', 'Properties'] : ['外观', 'Appearance']
  const tabButton = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (btn) => btn.classList.contains('border-b-2') && candidates.includes(btn.textContent?.trim() || ''),
  )
  expect(tabButton).toBeTruthy()
  tabButton!.click()
  await flush()
}

function canvasButton(el: HTMLElement): HTMLElement {
  const button = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-action] button[data-slot="button"]')
  expect(button).toBeTruthy()
  return button!
}

async function openFieldOptions(el: HTMLElement, name: string): Promise<HTMLElement[]> {
  const item = fieldItems(el, name)
  expect(item).toHaveLength(1)
  const trigger = item[0].querySelector<HTMLElement>('.vamis-select__input')
  expect(trigger).toBeTruthy()
  trigger!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
  return Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
}

async function chooseFieldOption(el: HTMLElement, name: string, label: string) {
  const options = await openFieldOptions(el, name)
  const target = options.find((node) => (node.textContent || '').trim() === label)
  expect(target, `option ${label} among ${options.map((o) => o.textContent?.trim()).join('|')}`).toBeTruthy()
  target!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
}

function allRawNodes(nodes: unknown): SchemaObject[] {
  if (!Array.isArray(nodes)) return []
  return (nodes as SchemaObject[]).flatMap((node) => [
    node,
    ...allRawNodes(node.body),
    ...((node.tabs as SchemaObject[]) || []).flatMap((tab) => allRawNodes(tab.body)),
  ])
}

describe('P-ACT remaining handwritten Button fields contract migration', () => {
  it('migrates icon to string auto contract ref with raw template write, canvas class change, empty undo/redo and zh/en labels', async () => {
    const prop = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'icon')
    expect(prop).toMatchObject({ labelKey: 'Action.property.icon', valueType: 'string', edit: 'auto' })

    const raw = panelBodyForType('button', { composeContractProperties: false, composeContractStyles: false })!
    const rawIconNodes = allRawNodes(raw).filter((n) => n.name === 'icon')
    expect(rawIconNodes).toHaveLength(1)
    expect(rawIconNodes[0]).toMatchObject({ type: 'contract-property', name: 'icon' })

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = mountEditor({ type: 'button', label: '图标按钮' }, { vamisEnv })
    await flush()
    const m = manager()

    const item = () => fieldItems(el, 'icon')[0]
    expect(item().querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('左侧图标')
    expect(fieldInput(el, 'icon').placeholder).toBe('如 fa-check')
    expect(fieldInput(el, 'icon').value).toBe('')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'icon')).toBe(false)
    expect(m.canUndo).toBe(false)

    await setInputValue(fieldInput(el, 'icon'), 'fa fa-check')
    expect(m.schema.icon).toBe('fa fa-check')
    const iconEl = () => canvasButton(el).querySelector('i')
    expect(iconEl()?.className).toContain('fa-check')

    await setInputValue(fieldInput(el, 'icon'), '${iconName}')
    expect(m.schema.icon).toBe('${iconName}')
    await setInputValue(fieldInput(el, 'icon'), 'fa fa-user')
    expect(m.schema.icon).toBe('fa fa-user')
    expect(iconEl()?.className).toContain('fa-user')

    m.undo()
    await flush()
    expect(m.schema.icon).toBe('${iconName}')
    m.redo()
    await flush()
    expect(m.schema.icon).toBe('fa fa-user')
    expect(iconEl()?.className).toContain('fa-user')

    await setInputValue(fieldInput(el, 'icon'), '')
    expect(m.schema.icon).toBe('')
    expect(canvasButton(el).querySelector('i')).toBeNull()
    m.undo()
    await flush()
    expect(m.schema.icon).toBe('fa fa-user')
    expect(iconEl()?.className).toContain('fa-user')
    m.redo()
    await flush()
    expect(m.schema.icon).toBe('')

    const schemaBeforeLocale = JSON.stringify(m.value)
    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'icon')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('Left icon')
    expect(fieldInput(el, 'icon').value).toBe('')
    expect(JSON.stringify(m.value)).toBe(schemaBeforeLocale)
  })

  it('migrates rightIcon to string auto contract ref at its original slot with URL img canvas change, undo/redo and zh/en labels', async () => {
    const prop = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'rightIcon')
    expect(prop).toMatchObject({ labelKey: 'Action.property.rightIcon', valueType: 'string', edit: 'auto' })

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = mountEditor({ type: 'button', label: '右图标', icon: 'fa fa-check' }, { vamisEnv })
    await flush()
    const m = manager()

    const item = () => fieldItems(el, 'rightIcon')[0]
    expect(item().querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('右侧图标')
    expect(fieldInput(el, 'rightIcon').value).toBe('')
    expect(fieldInput(el, 'rightIcon').placeholder).toBe('')
    expect(m.canUndo).toBe(false)

    const composedBasic = (panelBodyForType('button')!.find((n) => n.type === 'tabs')!.tabs as SchemaObject[])
      .find((t) => t.__editorId === 'properties')!.body as SchemaObject[]
    const basicBody = (composedBasic.find((g) => g.__editorId === 'basic')!.body) as SchemaObject[]
    expect(basicBody.slice(0, 8).map((n) => n.name)).toEqual([
      'label',
      'icon',
      'rightIcon',
      'tooltip',
      'disabledTip',
      'tooltipPlacement',
      'confirmText',
      'confirmTitle',
    ])

    await setInputValue(fieldInput(el, 'rightIcon'), 'https://cdn.example.test/arrow.png')
    expect(m.schema.rightIcon).toBe('https://cdn.example.test/arrow.png')
    const rightImg = () => canvasButton(el).querySelector<HTMLImageElement>('img')
    expect(rightImg()?.getAttribute('src')).toBe('https://cdn.example.test/arrow.png')
    expect(canvasButton(el).querySelectorAll('i')).toHaveLength(1)

    await setInputValue(fieldInput(el, 'rightIcon'), '')
    expect(m.schema.rightIcon).toBe('')
    expect(canvasButton(el).querySelector('img')).toBeNull()
    m.undo()
    await flush()
    expect(m.schema.rightIcon).toBe('https://cdn.example.test/arrow.png')
    expect(rightImg()?.getAttribute('src')).toBe('https://cdn.example.test/arrow.png')
    m.redo()
    await flush()
    expect(m.schema.rightIcon).toBe('')

    vamisEnv.locale = 'en-US'
    await flush()
    expect(item().querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('Right icon')
    expect(m.schema.rightIcon).toBe('')
  })

  it('migrates actionType to the exact 10-option contract select with placeholder, writeback, undo/redo, en labels and unknown value fidelity', async () => {
    const values = ['ajax', 'toast', 'dialog', 'drawer', 'setValue', 'reload', 'url', 'link', 'submit', 'reset']
    const prop = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'actionType')
    expect(prop).toMatchObject({ labelKey: 'Action.property.actionType', valueType: 'string', edit: 'auto' })
    expect(prop?.options?.map((o) => o.value)).toEqual(values)

    const raw = panelBodyForType('button', { composeContractProperties: false, composeContractStyles: false })!
    const rawActionTypes = allRawNodes(raw).filter((n) => n.name === 'actionType')
    expect(rawActionTypes).toHaveLength(1)
    expect(rawActionTypes[0]).toMatchObject({ type: 'contract-property', name: 'actionType' })

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor({ type: 'button', label: '动作' }, { vamisEnv, onChange })
    await flush()
    const m = manager()

    expect(fieldItems(el, 'actionType')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('动作类型')
    expect(m.schema.actionType).toBeUndefined()
    expect(m.canUndo).toBe(false)
    expect(el.querySelector('.vamis-editor-right-panel')?.textContent).toContain('选择动作类型')

    const options = await openFieldOptions(el, 'actionType')
    expect(options.map((o) => (o.textContent || '').trim())).toEqual([
      '接口请求',
      '提示消息',
      '对话框',
      '抽屉',
      '设置值',
      '重新加载',
      '链接跳转',
      '内部链接',
      '提交表单',
      '重置表单',
    ])
    options.find((o) => (o.textContent || '').trim() === '提示消息')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(m.schema.actionType).toBe('toast')

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'actionType')).toBe(false)
    m.redo()
    await flush()
    expect(m.schema.actionType).toBe('toast')

    const schemaBefore = JSON.stringify(m.value)
    const changesBefore = onChange.mock.calls.length
    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'actionType')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('Action type')
    expect(fieldItems(el, 'actionType')[0].querySelector('.vamis-select__single')?.textContent?.trim()).toBe('Toast message')
    expect(JSON.stringify(m.value)).toBe(schemaBefore)
    expect(onChange.mock.calls.length).toBe(changesBefore)

    const unknown = mountEditor({ type: 'button', label: '未知', actionType: 'download' }, { vamisEnv })
    await flush()
    const um = unknown.manager()
    expect(um.schema.actionType).toBe('download')
    expect(fieldItems(unknown.el, 'actionType')[0].querySelector('.vamis-select__single')?.textContent?.trim()).toContain('download')
    expect(um.canUndo).toBe(false)
    await setInputValue(fieldInput(unknown.el, 'label'), '改名')
    expect(um.schema.actionType).toBe('download')
    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(um.schema.actionType).toBe('download')
  })

  it('migrates msg to string auto ref preserving exact toast hiddenOn, raw template, real canvas toast click, undo/redo and en label', async () => {
    const prop = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'msg')
    expect(prop).toMatchObject({ labelKey: 'Action.property.msg', valueType: 'string', edit: 'auto' })

    const composed = panelBodyForType('button')!
    const msgNodes = allRawNodes(composed).filter((n) => n.name === 'msg')
    expect(msgNodes).toHaveLength(1)
    expect(msgNodes[0]).toMatchObject({
      type: 'input-text',
      name: 'msg',
      __editorContractField: 'msg',
      hiddenOn: "actionType && actionType !== 'toast'",
    })

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = mountEditor({ type: 'button', label: '提示按钮', actionType: 'toast' }, { vamisEnv })
    await flush()
    const m = manager()

    expect(fieldItems(el, 'msg')).toHaveLength(1)
    expect(fieldItems(el, 'msg')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('提示文案')
    expect(m.schema.msg).toBeUndefined()

    await setInputValue(fieldInput(el, 'msg'), '你好 ${name}')
    expect(m.schema.msg).toBe('你好 ${name}')
    await setInputValue(fieldInput(el, 'msg'), '操作已完成')
    expect(m.schema.msg).toBe('操作已完成')

    m.undo()
    await flush()
    expect(m.schema.msg).toBe('你好 ${name}')
    m.redo()
    await flush()
    expect(m.schema.msg).toBe('操作已完成')

    await chooseFieldOption(el, 'actionType', '对话框')
    expect(m.schema.actionType).toBe('dialog')
    expect(fieldItems(el, 'msg')).toHaveLength(0)
    await chooseFieldOption(el, 'actionType', '提示消息')
    expect(m.schema.actionType).toBe('toast')
    expect(fieldItems(el, 'msg')).toHaveLength(1)
    expect(fieldInput(el, 'msg').value).toBe('操作已完成')

    canvasButton(el).click()
    await flush()
    expect(useToastState().items.at(-1)?.body).toBe('操作已完成')

    const beforeLocale = JSON.stringify(m.value)
    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'msg')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('Toast message')
    expect(JSON.stringify(m.value)).toBe(beforeLocale)
  })

  it('migrates url to string auto ref keeping exact url/link hiddenOn, template writeback, undo/redo, link jump consumption and en label', async () => {
    const prop = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'url')
    expect(prop).toMatchObject({ labelKey: 'Action.property.url', valueType: 'string', edit: 'auto' })

    const composed = panelBodyForType('button')!
    const urlNodes = allRawNodes(composed).filter((n) => n.name === 'url')
    expect(urlNodes).toHaveLength(1)
    expect(urlNodes[0]).toMatchObject({
      type: 'input-text',
      name: 'url',
      __editorContractField: 'url',
      hiddenOn: "actionType !== 'url' && actionType !== 'link'",
    })
    expect(allRawNodes(composed).some((n) => n.name === 'link')).toBe(false)

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = mountEditor({ type: 'button', label: '跳转', actionType: 'url' }, { vamisEnv })
    await flush()
    const m = manager()

    expect(fieldItems(el, 'url')).toHaveLength(1)
    expect(fieldItems(el, 'url')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('跳转地址')

    await setInputValue(fieldInput(el, 'url'), 'https://example.com/detail/${id}')
    expect(m.schema.url).toBe('https://example.com/detail/${id}')
    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'url')).toBe(false)
    m.redo()
    await flush()
    expect(m.schema.url).toBe('https://example.com/detail/${id}')

    await chooseFieldOption(el, 'actionType', '内部链接')
    expect(m.schema.actionType).toBe('link')
    expect(fieldItems(el, 'url')).toHaveLength(1)
    expect(fieldItems(el, 'link')).toHaveLength(0)
    expect(actionJumpUrl(m.schema, { id: 42 })).toContain('https://example.com/detail/42')

    const jumpTo = vi.fn()
    const env = { ...createDefaultEnv({ parseLocation: false }), jumpTo }
    await runAction(
      { type: 'action', actionType: 'link', url: m.schema.url },
      { env, data: { id: 42 }, scoped: undefined } as unknown as Parameters<typeof runAction>[1],
    )
    expect(jumpTo).toHaveBeenCalledTimes(1)
    expect(String(jumpTo.mock.calls[0][0])).toContain('https://example.com/detail/42')

    await chooseFieldOption(el, 'actionType', '接口请求')
    expect(m.schema.actionType).toBe('ajax')
    expect(fieldItems(el, 'url')).toHaveLength(0)

    await chooseFieldOption(el, 'actionType', '链接跳转')
    expect(fieldItems(el, 'url')).toHaveLength(1)
    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'url')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('Jump URL')
    expect(m.schema.url).toBe('https://example.com/detail/${id}')

    const noType = mountEditor({ type: 'button', label: '无类型' }, { vamisEnv })
    await flush()
    expect(fieldItems(noType.el, 'url')).toHaveLength(0)
  })

  it('migrates api string editing via schema/custom ref preserving ajax hiddenOn, template text, undo/redo and en label', async () => {
    const prop = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'api')
    expect(prop).toMatchObject({ labelKey: 'Action.property.api', valueType: 'schema', edit: 'custom' })

    const composed = panelBodyForType('button', { schema: { type: 'button', actionType: 'ajax' } })!
    const apiNodes = allRawNodes(composed).filter((n) => n.name === 'api')
    expect(apiNodes).toHaveLength(1)
    expect(apiNodes[0]).toMatchObject({
      type: 'input-text',
      name: 'api',
      label: '请求接口',
      __editorLabelKey: 'Action.property.api',
      __editorContractField: 'api',
      hiddenOn: "actionType && actionType !== 'ajax'",
    })

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = mountEditor({ type: 'button', label: '请求', actionType: 'ajax' }, { vamisEnv })
    await flush()
    const m = manager()

    expect(fieldItems(el, 'api')).toHaveLength(1)
    expect(fieldItems(el, 'api')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('请求接口')
    expect(fieldInput(el, 'api').value).toBe('')

    await setInputValue(fieldInput(el, 'api'), '/api/items?from=${from}')
    expect(m.schema.api).toBe('/api/items?from=${from}')
    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'api')).toBe(false)
    m.redo()
    await flush()
    expect(m.schema.api).toBe('/api/items?from=${from}')

    await chooseFieldOption(el, 'actionType', '提示消息')
    expect(m.schema.actionType).toBe('toast')
    expect(fieldItems(el, 'api')).toHaveLength(0)
    await chooseFieldOption(el, 'actionType', '接口请求')
    expect(fieldItems(el, 'api')).toHaveLength(1)
    expect(fieldInput(el, 'api').value).toBe('/api/items?from=${from}')

    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'api')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('Request API')
    expect(m.schema.api).toBe('/api/items?from=${from}')
  })

  it('keeps object api on custom ref in readonly boundary without stringification across label edit and locale switch', async () => {
    const apiObject = {
      url: '/api/items',
      method: 'post',
      data: { token: 'KEEP-API-OBJECT-RAW', flags: [1, 2] },
    }
    const composedObject = panelBodyForType('button', {
      schema: { type: 'button', actionType: 'ajax', api: apiObject },
    })!
    const readonlyNode = allRawNodes(composedObject).find((n) => n.fieldName === 'api')
    expect(readonlyNode).toMatchObject({
      type: 'contract-property-readonly',
      fieldName: 'api',
      reason: 'current-value',
      __editorLabelKey: 'Action.property.api',
    })
    expect(readonlyNode?.name).toBeUndefined()

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor(
      { type: 'button', label: '对象接口', actionType: 'ajax', api: apiObject },
      { vamisEnv, onChange },
    )
    await flush()
    const m = manager()

    const readonlyItem = () => {
      const found = el.querySelectorAll<HTMLElement>('[data-contract-readonly][data-field-name="api"]')
      expect(found).toHaveLength(1)
      return found[0]
    }
    expect(fieldItems(el, 'api')).toHaveLength(0)
    expect(readonlyItem().textContent).toContain('请求接口')
    expect(readonlyItem().getAttribute('data-reason')).toBe('current-value')
    expect(readonlyItem().querySelector('input, textarea, select')).toBeNull()
    expect(readonlyItem().textContent).not.toContain('KEEP-API-OBJECT-RAW')
    expect(cleanNodeSourceValue(m.schema.api)).toEqual(apiObject)
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()

    await setInputValue(fieldInput(el, 'label'), '改后标签')
    expect(cleanNodeSourceValue(m.schema.api)).toEqual(apiObject)
    m.undo()
    await flush()
    expect(m.schema.label).toBe('对象接口')
    expect(cleanNodeSourceValue(m.schema.api)).toEqual(apiObject)

    vamisEnv.locale = 'en-US'
    await flush()
    expect(readonlyItem().textContent).toContain('Request API')
    expect(cleanNodeSourceValue(m.schema.api)).toEqual(apiObject)
    expect(m.canUndo).toBe(false)
  })

  it('migrates activeLevel sharing level options definition without default, visibleOn active and overriding level variant with undo/redo', async () => {
    const rawProps = ACTION_CONTRACT.properties || []
    const levelContract = rawProps.find((p) => p.name === 'level')!
    const activeContract = rawProps.find((p) => p.name === 'activeLevel')
    expect(activeContract).toBeTruthy()
    expect(activeContract!.options).toBe(levelContract.options)
    expect(activeContract).toMatchObject({
      labelKey: 'Action.property.activeLevel',
      valueType: 'string',
      edit: 'auto',
    })
    expect(activeContract!.defaultValue).toBeUndefined()

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const inactive = mountEditor({ type: 'button', label: '未激活', level: 'primary' }, { vamisEnv })
    await flush()
    await switchRightTab(inactive.el, 'appearance')
    expect(fieldItems(inactive.el, 'activeLevel')).toHaveLength(0)
    expect(inactive.manager().schema.activeLevel).toBeUndefined()
    expect(inactive.manager().canUndo).toBe(false)

    const { el, manager } = mountEditor(
      { type: 'button', label: '高亮按钮', level: 'primary', active: true },
      { vamisEnv },
    )
    await flush()
    await switchRightTab(el, 'appearance')
    const m = manager()

    expect(fieldItems(el, 'activeLevel')).toHaveLength(1)
    expect(fieldItems(el, 'activeLevel')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('高亮样式')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'activeLevel')).toBe(false)
    expect(m.canUndo).toBe(false)
    expect(canvasButton(el).getAttribute('data-variant')).toBe('default')

    const options = await openFieldOptions(el, 'activeLevel')
    expect(options.map((o) => (o.textContent || '').trim())).toEqual([
      '默认',
      '链接',
      '主色',
      '淡色',
      '深色',
      '提示',
      '成功',
      '警告',
      '严重',
      '次要',
      '加强',
    ])
    options.find((o) => (o.textContent || '').trim() === '严重')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(m.schema.activeLevel).toBe('danger')
    expect(canvasButton(el).getAttribute('data-variant')).toBe('destructive')

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'activeLevel')).toBe(false)
    expect(canvasButton(el).getAttribute('data-variant')).toBe('default')
    m.redo()
    await flush()
    expect(m.schema.activeLevel).toBe('danger')
    expect(canvasButton(el).getAttribute('data-variant')).toBe('destructive')

    const beforeLocale = JSON.stringify(m.value)
    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'activeLevel')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('Active style')
    expect(fieldItems(el, 'activeLevel')[0].querySelector('.vamis-select__single')?.textContent?.trim()).toBe('Danger')
    expect(JSON.stringify(m.value)).toBe(beforeLocale)
    expect(canvasButton(el).getAttribute('data-variant')).toBe('destructive')
  })

  it('edits iconSize extra on iconClassName group via real select, writes themeCss once, undoes/redoes and localizes label/placeholder/options', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = mountEditor(
      { type: 'button', label: '图标样式按钮', icon: 'fa fa-check' },
      { vamisEnv },
    )
    await flush()
    await switchRightTab(el, 'appearance')
    const m = manager()

    const sizeItem = () => {
      const found = Array.from(el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item'))
        .filter((item) => (item.getAttribute('data-name') || '').startsWith('themeCss.iconClassName.iconSize'))
      expect(found).toHaveLength(1)
      return found[0]
    }
    expect(sizeItem().querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('图标尺寸')
    expect(sizeItem().textContent).toContain('图标尺寸')
    expect(m.schema.themeCss?.iconClassName?.iconSize).toBeUndefined()
    expect(m.canUndo).toBe(false)

    const trigger = sizeItem().querySelector<HTMLElement>('.vamis-select__input')!
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    const options = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
    const optionLabels = options.map((o) => (o.textContent || '').trim())
    expect(optionLabels).toContain('无(0rem)')
    expect(optionLabels).toContain('正常(0.5rem)')
    options.find((o) => (o.textContent || '').trim() === '大(0.75rem)')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()

    expect(JSON.stringify(m.schema.themeCss)).toContain('0.75rem')
    const afterPick = JSON.stringify(m.schema.themeCss)
    expect(m.canUndo).toBe(true)

    m.undo()
    await flush()
    expect(JSON.stringify(m.schema.themeCss || {})).not.toContain('0.75rem')
    m.redo()
    await flush()
    expect(JSON.stringify(m.schema.themeCss)).toBe(afterPick)

    const schemaBeforeLocale = JSON.stringify(m.value)
    vamisEnv.locale = 'en-US'
    await flush()
    expect(sizeItem().querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('Icon size')
    expect(sizeItem().querySelector('.vamis-select__single')?.textContent?.trim()).toContain('Large (0.75rem)')
    expect(JSON.stringify(m.value)).toBe(schemaBeforeLocale)
  })
})
