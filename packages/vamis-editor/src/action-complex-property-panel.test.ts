// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { parse as parseYamlText } from 'yaml'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { resolveEditorProperties } from './property-contract'
import type { EditorManager } from './manager'
import { cleanNodeSourceValue } from './node-source'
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
  for (let i = 0; i < 3; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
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

describe('P-ACT complex Action properties on real VamisEditor panel', () => {
  it('migrates confirmText to contract with template write, explicit empty string clear and exact undo/redo', async () => {
    const contractProp = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'confirmText')
    expect(contractProp).toMatchObject({ labelKey: 'Action.property.confirmText', valueType: 'string', edit: 'auto' })

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = mountEditor({ type: 'button', label: '删除' }, { vamisEnv })
    await flush()

    const m = manager()
    const input = fieldInput(el, 'confirmText')
    expect(fieldItems(el, 'confirmText')[0].textContent).toContain('确认提示文案')
    expect(input.value).toBe('')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'confirmText')).toBe(false)
    expect(m.canUndo).toBe(false)

    await setInputValue(input, '确认删除 ${name}？')
    expect(m.schema.confirmText).toBe('确认删除 ${name}？')

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'confirmText')).toBe(false)
    expect(fieldInput(el, 'confirmText').value).toBe('')

    m.redo()
    await flush()
    expect(m.schema.confirmText).toBe('确认删除 ${name}？')

    await setInputValue(fieldInput(el, 'confirmText'), '')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'confirmText')).toBe(true)
    expect(m.schema.confirmText).toBe('')

    m.undo()
    await flush()
    expect(m.schema.confirmText).toBe('确认删除 ${name}？')
    m.redo()
    await flush()
    expect(m.schema.confirmText).toBe('')
    expect(fieldInput(el, 'confirmText').value).toBe('')

    const beforeLocale = JSON.stringify(m.value)
    vamisEnv.locale = 'en-US'
    await flush()
    expect(JSON.stringify(m.value)).toBe(beforeLocale)
    expect(fieldItems(el, 'confirmText')[0].textContent).toContain('Confirm text')
    expect(fieldInput(el, 'confirmText').value).toBe('')
  })

  it('preserves explicit confirmText:false across open, locale switch and other edits and restores false on undo', async () => {
    const contractProp = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'confirmText')
    expect(contractProp?.accepts).toContain(false)

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor({ type: 'button', label: '提交', confirmText: false }, { vamisEnv, onChange })
    await flush()

    const m = manager()
    expect(m.schema.confirmText).toBe(false)
    expect(fieldInput(el, 'confirmText').value).toBe('')
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()

    vamisEnv.locale = 'en-US'
    await flush()
    expect(m.schema.confirmText).toBe(false)
    expect(fieldInput(el, 'confirmText').value).toBe('')

    await setInputValue(fieldInput(el, 'label'), '新提交文案')
    expect(m.schema.label).toBe('新提交文案')
    expect(m.schema.confirmText).toBe(false)
    expect(fieldInput(el, 'confirmText').value).toBe('')

    await setInputValue(fieldInput(el, 'confirmText'), '仍要提交？')
    expect(m.schema.confirmText).toBe('仍要提交？')
    m.undo()
    await flush()
    expect(m.schema.confirmText).toBe(false)
    expect(fieldInput(el, 'confirmText').value).toBe('')
    m.redo()
    await flush()
    expect(m.schema.confirmText).toBe('仍要提交？')
  })

  it('migrates confirmTitle to contract with template write, explicit empty string and undo/redo without writing default', async () => {
    const contractProp = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'confirmTitle')
    expect(contractProp).toMatchObject({ labelKey: 'Action.property.confirmTitle', valueType: 'string', edit: 'auto' })
    expect(contractProp?.defaultValue).toBeUndefined()

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = mountEditor({ type: 'button', confirmText: '确认？' }, { vamisEnv })
    await flush()

    const m = manager()
    expect(fieldInput(el, 'confirmTitle').value).toBe('')
    expect(fieldItems(el, 'confirmTitle')[0].textContent).toContain('确认标题')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'confirmTitle')).toBe(false)
    expect(m.canUndo).toBe(false)

    await setInputValue(fieldInput(el, 'confirmTitle'), '删除标题 ${id}')
    expect(m.schema.confirmTitle).toBe('删除标题 ${id}')
    await setInputValue(fieldInput(el, 'confirmTitle'), '')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'confirmTitle')).toBe(true)
    expect(m.schema.confirmTitle).toBe('')

    m.undo()
    await flush()
    expect(m.schema.confirmTitle).toBe('删除标题 ${id}')
    expect(fieldInput(el, 'confirmTitle').value).toBe('删除标题 ${id}')
    m.redo()
    await flush()
    expect(m.schema.confirmTitle).toBe('')

    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'confirmTitle')[0].textContent).toContain('Confirm title')
    expect(m.schema.confirmTitle).toBe('')
  })

  it('migrates string tooltip to a schema/custom contract field edited by real text input with undo/redo and locale switch', async () => {
    const contractProp = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'tooltip')
    expect(contractProp).toMatchObject({ labelKey: 'Action.property.tooltip', valueType: 'schema', edit: 'custom' })
    expect(contractProp?.defaultValue).toBeUndefined()

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor({ type: 'button', tooltip: '提示 ${user}' }, { vamisEnv, onChange })
    await flush()

    const m = manager()
    expect(fieldInput(el, 'tooltip').value).toBe('提示 ${user}')
    expect(fieldItems(el, 'tooltip')[0].textContent).toContain('悬浮提示')
    expect(m.schema.tooltip).toBe('提示 ${user}')
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()

    await setInputValue(fieldInput(el, 'tooltip'), '新提示 ${name}')
    expect(m.schema.tooltip).toBe('新提示 ${name}')
    await setInputValue(fieldInput(el, 'tooltip'), '')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'tooltip')).toBe(true)
    expect(m.schema.tooltip).toBe('')

    m.undo()
    await flush()
    expect(m.schema.tooltip).toBe('新提示 ${name}')
    m.redo()
    await flush()
    expect(m.schema.tooltip).toBe('')

    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'tooltip')[0].textContent).toContain('Tooltip')
    expect(fieldInput(el, 'tooltip').value).toBe('')
    expect(m.schema.tooltip).toBe('')
  })

  it('keeps object tooltip deeply intact on open, locale switch and label edit and opens it in real node source', async () => {
    const tooltipObject = {
      title: '提示标题',
      content: '对象提示内容',
      placement: 'left',
      tooltipTheme: 'dark',
      showArrow: false,
      offset: [4, 8],
    }
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor({ type: 'button', label: '对象按钮', tooltip: tooltipObject }, { vamisEnv, onChange })
    await flush()

    const m = manager()
    const readonlyItem = () => {
      const found = el.querySelectorAll<HTMLElement>('[data-contract-readonly][data-field-name="tooltip"]')
      expect(found).toHaveLength(1)
      return found[0]
    }
    expect(fieldItems(el, 'tooltip')).toHaveLength(0)
    expect(readonlyItem().textContent).toContain('悬浮提示')
    expect(readonlyItem().getAttribute('data-reason')).toBe('current-value')
    expect(readonlyItem().querySelector('input, textarea, select')).toBeNull()
    expect(readonlyItem().textContent).not.toContain('对象提示内容')
    expect(cleanNodeSourceValue(m.schema.tooltip)).toEqual(tooltipObject)
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()

    vamisEnv.locale = 'en-US'
    await flush()
    expect(readonlyItem().textContent).toContain('Tooltip')
    expect(cleanNodeSourceValue(m.schema.tooltip)).toEqual(tooltipObject)

    await setInputValue(fieldInput(el, 'label'), '改后的按钮')
    expect(m.schema.label).toBe('改后的按钮')
    expect(cleanNodeSourceValue(m.schema.tooltip)).toEqual(tooltipObject)

    editorHarness.mountedEditors.length = 0
    readonlyItem().querySelector<HTMLButtonElement>('button[data-open-node-source]')!.click()
    await flush()

    expect(el.querySelector('[data-left-panel="source"]')).toBeTruthy()
    expect(el.querySelector('[data-source-panel]')).toBeTruthy()
    const yamlSessions = editorHarness.mountedEditors.filter((entry) => entry.language === 'yaml')
    expect(yamlSessions.length).toBeGreaterThan(0)
    const sourceDoc = parseYamlText(yamlSessions[yamlSessions.length - 1].value) as SchemaObject
    expect(sourceDoc.label).toBe('改后的按钮')
    expect(sourceDoc.tooltip).toEqual(tooltipObject)
    expect(cleanNodeSourceValue(m.schema.tooltip)).toEqual(tooltipObject)
  })

  it('migrates string disabledTip to contract custom ref edited by real text input with undo/redo', async () => {
    const contractProp = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'disabledTip')
    expect(contractProp).toMatchObject({ labelKey: 'Action.property.disabledTip', valueType: 'schema', edit: 'custom' })

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = mountEditor({ type: 'button', disabled: true, tooltip: '正常提示' }, { vamisEnv })
    await flush()

    const m = manager()
    expect(fieldInput(el, 'disabledTip').value).toBe('')
    expect(fieldItems(el, 'disabledTip')[0].textContent).toContain('禁用提示')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'disabledTip')).toBe(false)
    expect(m.canUndo).toBe(false)

    await setInputValue(fieldInput(el, 'disabledTip'), '当前不可用：${reason}')
    expect(m.schema.disabledTip).toBe('当前不可用：${reason}')
    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'disabledTip')).toBe(false)
    expect(m.schema.tooltip).toBe('正常提示')
    m.redo()
    await flush()
    expect(m.schema.disabledTip).toBe('当前不可用：${reason}')

    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'disabledTip')[0].textContent).toContain('Disabled tooltip')
    expect(m.schema.disabledTip).toBe('当前不可用：${reason}')
  })

  it('keeps object disabledTip deeply intact without Manager diagnostics when opening, switching locale and editing other fields', async () => {
    const disabledTipObject = { content: '禁用原因详情', placement: 'bottom', trigger: 'click' }
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor(
      { type: 'button', label: '禁用对象', disabled: true, disabledTip: disabledTipObject },
      { vamisEnv, onChange },
    )
    await flush()

    const m = manager()
    const readonlyItems = el.querySelectorAll<HTMLElement>('[data-contract-readonly][data-field-name="disabledTip"]')
    expect(readonlyItems).toHaveLength(1)
    expect(readonlyItems[0].textContent).toContain('禁用提示')
    expect(fieldItems(el, 'disabledTip')).toHaveLength(0)
    expect(cleanNodeSourceValue(m.schema.disabledTip)).toEqual(disabledTipObject)
    expect(m.getPropertyContractDiagnostics().filter((d) => d.path.includes('disabledTip'))).toEqual([])
    expect(onChange).not.toHaveBeenCalled()

    vamisEnv.locale = 'en-US'
    await flush()
    expect(readonlyItems[0].textContent).toContain('Disabled tooltip')
    expect(cleanNodeSourceValue(m.schema.disabledTip)).toEqual(disabledTipObject)

    await setInputValue(fieldInput(el, 'label'), '禁用对象已改名')
    expect(cleanNodeSourceValue(m.schema.disabledTip)).toEqual(disabledTipObject)
    expect(m.getPropertyContractDiagnostics().filter((d) => d.path.includes('disabledTip'))).toEqual([])
  })

  it('exposes tooltipPlacement as a four-option contract enum that never writes top by default and edits via real select', async () => {
    const contractProp = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'tooltipPlacement')
    expect(contractProp).toMatchObject({ labelKey: 'Action.property.tooltipPlacement', valueType: 'string', edit: 'auto' })
    expect(contractProp?.defaultValue).toBeUndefined()
    expect(contractProp?.options?.map((o) => o.value)).toEqual(['top', 'right', 'bottom', 'left'])

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor({ type: 'button', tooltip: '悬停提示' }, { vamisEnv, onChange })
    await flush()

    const m = manager()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'tooltipPlacement')).toBe(false)
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
    const placementItems = () => {
      const found = fieldItems(el, 'tooltipPlacement')
      expect(found).toHaveLength(1)
      return found[0]
    }
    expect(placementItems().textContent).toContain('提示位置')

    const openOptions = async () => {
      placementItems().querySelector<HTMLElement>('.vamis-select__input')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true }),
      )
      await flush()
      return Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
    }
    const closeOptions = async () => {
      placementItems().querySelector<HTMLElement>('.vamis-select__input')!.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true }),
      )
      await flush()
    }

    const zhOptions = await openOptions()
    expect(zhOptions.map((node) => node.textContent?.trim())).toEqual(['上', '右', '下', '左'])
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'tooltipPlacement')).toBe(false)

    zhOptions.find((node) => node.textContent?.trim() === '右')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    )
    await flush()
    expect(m.schema.tooltipPlacement).toBe('right')

    const changesBeforeLocale = onChange.mock.calls.length
    vamisEnv.locale = 'en-US'
    await flush()
    expect(placementItems().textContent).toContain('Tooltip placement')
    expect(m.schema.tooltipPlacement).toBe('right')
    expect(onChange.mock.calls.length).toBe(changesBeforeLocale)
    const enOptions = await openOptions()
    expect(enOptions.map((node) => node.textContent?.trim())).toEqual(['Top', 'Right', 'Bottom', 'Left'])
    await closeOptions()

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'tooltipPlacement')).toBe(false)
    m.redo()
    await flush()
    expect(m.schema.tooltipPlacement).toBe('right')
  })

  it('auto-collects contract badge custom field as readonly without stringification and opens original object in source', async () => {
    const contractProp = resolveEditorProperties({ type: 'action' }).properties.find((p) => p.name === 'badge')
    expect(contractProp).toMatchObject({ labelKey: 'Action.property.badge', valueType: 'object', edit: 'custom' })
    expect(contractProp?.options).toBeUndefined()

    const badgeObject = { mode: 'text', text: 12, overflowCount: 99, level: 'danger' }
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor({ type: 'button', label: '带徽章', badge: badgeObject }, { vamisEnv, onChange })
    await flush()

    const m = manager()
    const readonlyItems = () => el.querySelectorAll<HTMLElement>('[data-contract-readonly][data-field-name="badge"]')
    expect(readonlyItems()).toHaveLength(1)
    expect(readonlyItems()[0].textContent).toContain('徽章')
    expect(readonlyItems()[0].textContent).not.toContain('overflowCount')
    expect(readonlyItems()[0].querySelector('input, textarea, select')).toBeNull()
    expect(fieldItems(el, 'badge')).toHaveLength(0)
    expect(cleanNodeSourceValue(m.schema.badge)).toEqual(badgeObject)
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()

    await setInputValue(fieldInput(el, 'label'), '徽章按钮新文案')
    expect(cleanNodeSourceValue(m.schema.badge)).toEqual(badgeObject)

    vamisEnv.locale = 'en-US'
    await flush()
    expect(readonlyItems()[0].textContent).toContain('Badge')
    expect(cleanNodeSourceValue(m.schema.badge)).toEqual(badgeObject)
    expect(onChange.mock.calls.length).toBe(1)

    editorHarness.mountedEditors.length = 0
    readonlyItems()[0].querySelector<HTMLButtonElement>('button[data-open-node-source]')!.click()
    await flush()
    expect(el.querySelector('[data-source-panel]')).toBeTruthy()
    const yamlSessions = editorHarness.mountedEditors.filter((entry) => entry.language === 'yaml')
    const sourceDoc = parseYamlText(yamlSessions[yamlSessions.length - 1].value) as SchemaObject
    expect(sourceDoc.badge).toEqual(badgeObject)
    expect(typeof sourceDoc.badge).toBe('object')
  })

  it('keeps numeric badge as a readonly number and exposes the raw number in opened node source', async () => {
    const { el, manager } = mountEditor({ type: 'button', label: '数字徽章', badge: 7 })
    await flush()

    const m = manager()
    const item = el.querySelector<HTMLElement>('[data-contract-readonly][data-field-name="badge"]')
    expect(item).toBeTruthy()
    expect(fieldItems(el, 'badge')).toHaveLength(0)
    expect(m.schema.badge).toBe(7)

    editorHarness.mountedEditors.length = 0
    item!.querySelector<HTMLButtonElement>('button[data-open-node-source]')!.click()
    await flush()
    const yamlSessions = editorHarness.mountedEditors.filter((entry) => entry.language === 'yaml')
    const sourceDoc = parseYamlText(yamlSessions[yamlSessions.length - 1].value) as SchemaObject
    expect(sourceDoc.badge).toBe(7)
    expect(typeof sourceDoc.badge).toBe('number')
  })

  it('drives a real tooltip opened on the editor canvas from panel tooltipPlacement without writing default top', async () => {
    const { el, manager } = mountEditor({ type: 'button', label: '画布提示按钮', tooltip: '画布提示内容' })
    await flush()

    const m = manager()
    const trigger = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-action]')!
    const openTip = async () => {
      trigger().dispatchEvent(new MouseEvent('mouseenter'))
      const start = Date.now()
      while (!document.body.querySelector('.vamis-tooltip') && Date.now() - start < 2000) {
        await new Promise((resolve) => setTimeout(resolve, 20))
        await nextTick()
      }
      expect(document.body.querySelector('.vamis-tooltip')).toBeTruthy()
    }
    const closeTip = async () => {
      trigger().dispatchEvent(new MouseEvent('mouseleave'))
      await new Promise((resolve) => setTimeout(resolve, 240))
      await flush()
    }

    await openTip()
    expect(document.body.querySelector('.vamis-tooltip')?.getAttribute('data-place')).toBe('top')
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'tooltipPlacement')).toBe(false)
    await closeTip()

    const placementItem = fieldItems(el, 'tooltipPlacement')[0]
    placementItem.querySelector<HTMLElement>('.vamis-select__input')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    )
    await flush()
    const rightOption = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).find(
      (node) => node.textContent?.trim() === '右',
    )!
    rightOption.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(m.schema.tooltipPlacement).toBe('right')

    await openTip()
    expect(document.body.querySelector('.vamis-tooltip')?.textContent).toContain('画布提示内容')
    expect(document.body.querySelector('.vamis-tooltip')?.getAttribute('data-place')).toBe('right')
  })
})
