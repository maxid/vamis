// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { parse as parseYamlText } from 'yaml'
import '@maxid-open/vamis'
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
    monaco: { editor: { defineTheme() {}, setTheme() {}, setModelLanguage() {} } },
    dispose() {},
  }
}

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: vi.fn(() => 'vamis-vs'),
  editorChrome: () => ({}),
  editorHeight: () => '100%',
  normalizeEditorValue: (value: unknown) => (value == null ? '' : String(value)),
  registerCustomLang: () => undefined,
  syncEditorPlaceholder: () => undefined,
  syncOverflowHostTheme: () => undefined,
  mountCodeEditor: vi.fn(async (_el: HTMLElement, opts: { value?: string }) => createFakeEditorSession(String(opts?.value ?? ''))),
  mountFormEditor: vi.fn(async (_el: HTMLElement, opts: { value?: string }) => {
    editorHarness.mountedEditors.push({ language: 'yaml', value: String(opts?.value ?? '') })
    return createFakeEditorSession(String(opts?.value ?? ''))
  }),
  mountDiffEditor: vi.fn(async (_el: HTMLElement, opts: { value?: string }) => createFakeEditorSession(String(opts?.value ?? ''))),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  editorHarness.mountedEditors.length = 0
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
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
        value: JSON.parse(JSON.stringify(value)),
        autoFocus: true,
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
  const input = items[0].querySelector<HTMLInputElement>('input:not(.vamis-number__native)') || items[0].querySelector<HTMLInputElement>('input')
  expect(input, `input ${name}`).toBeTruthy()
  return input!
}

async function setText(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

async function chooseSelect(el: HTMLElement, name: string, optionLabel: string) {
  const items = fieldItems(el, name)
  expect(items, `select item ${name}`).toHaveLength(1)
  const trigger = items[0].querySelector<HTMLElement>('.vamis-select__input')
  expect(trigger, `select trigger ${name}`).toBeTruthy()
  trigger!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
  const options = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
  const target = options.find((o) => (o.textContent || '').trim() === optionLabel)
  expect(target, `option ${optionLabel} in [${options.map((o) => o.textContent?.trim()).join(',')}]`).toBeTruthy()
  target!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
}

async function switchRightTab(el: HTMLElement, which: 'properties' | 'appearance' | 'events') {
  const labels = which === 'properties' ? ['属性', 'Properties'] : which === 'appearance' ? ['外观', 'Appearance'] : ['事件', 'Events']
  const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && labels.includes(b.textContent?.trim() || ''),
  )
  expect(btn, `tab ${which}`).toBeTruthy()
  btn!.click()
  await flush()
}

function canvasDivider(el: HTMLElement): HTMLElement {
  const node = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-divider]')
  expect(node, 'canvas Divider.vue root').toBeTruthy()
  return node!
}

describe('P-DIV real VamisEditor + Divider.vue property and locale contract', () => {
  it('edits lineStyle/direction/titlePosition via real selects without prewriting defaults, updates canvas DOM, honors hiddenOn and exact undo/redo', async () => {
    const initial: SchemaObject = { type: 'divider', title: '章节' }
    const { el, manager } = mountEditor(initial)
    await flush()
    const m = manager()
    expect(JSON.stringify(m.value)).toBe(JSON.stringify(initial))
    expect(m.canUndo).toBe(false)
    expect(canvasDivider(el).getAttribute('data-line')).toBe('solid')
    expect(canvasDivider(el).getAttribute('data-dir')).toBe('horizontal')
    expect(canvasDivider(el).querySelector('[data-vamis-divider-text]')?.textContent).toBe('章节')
    expect(fieldItems(el, 'titlePosition')).toHaveLength(1)

    await chooseSelect(el, 'lineStyle', '虚线')
    expect(m.schema.lineStyle).toBe('dashed')
    expect(canvasDivider(el).getAttribute('data-line')).toBe('dashed')

    await chooseSelect(el, 'titlePosition', '居左')
    expect(m.schema.titlePosition).toBe('left')
    expect(canvasDivider(el).getAttribute('data-title')).toBe('left')

    await chooseSelect(el, 'direction', '垂直')
    expect(m.schema.direction).toBe('vertical')
    expect(canvasDivider(el).getAttribute('data-dir')).toBe('vertical')
    expect(canvasDivider(el).querySelector('[data-vamis-divider-text]')).toBeNull()
    await flush()
    expect(fieldItems(el, 'titlePosition')).toHaveLength(0)

    m.undo()
    await flush()
    expect('direction' in m.schema).toBe(false)
    expect(canvasDivider(el).getAttribute('data-dir')).toBe('horizontal')
    expect(canvasDivider(el).querySelector('[data-vamis-divider-text]')?.textContent).toBe('章节')
    expect(fieldItems(el, 'titlePosition')).toHaveLength(1)

    m.undo()
    m.undo()
    await flush()
    expect('titlePosition' in m.schema).toBe(false)
    expect('lineStyle' in m.schema).toBe(false)
    expect(canvasDivider(el).getAttribute('data-line')).toBe('solid')
    expect('titlePosition' in m.schema).toBe(false)
    expect(canvasDivider(el).getAttribute('data-title')).toBe('center')

    m.redo()
    m.redo()
    await flush()
    expect(m.schema.lineStyle).toBe('dashed')
    expect(m.schema.titlePosition).toBe('left')
  })

  it('edits color (solid and gradient), rotate number and auto-collected titleClassName with real inline style/class and undo/redo', async () => {
    const { el, manager } = mountEditor({ type: 'divider', title: '颜色标题' })
    await flush()
    const m = manager()
    expect(fieldItems(el, 'rotate')).toHaveLength(1)
    expect(fieldItems(el, 'titleClassName')).toHaveLength(1)

    await switchRightTab(el, 'appearance')
    await setText(fieldInput(el, 'color'), '#ff3366')
    expect(m.schema.color).toBe('#ff3366')
    expect(canvasDivider(el).style.borderColor.toLowerCase()).toMatch(/#ff3366|rgb\(255,\s*51,\s*102\)/)

    await setText(fieldInput(el, 'color'), 'linear-gradient(90deg, #ff0000, #0000ff)')
    expect(canvasDivider(el).style.borderImage).toContain('linear-gradient(90deg, #ff0000, #0000ff) 10')
    const afterGradient = JSON.stringify(m.value)

    m.undo()
    await flush()
    expect(m.schema.color).toBe('#ff3366')
    expect(canvasDivider(el).style.borderImage).not.toContain('linear-gradient')
    m.redo()
    await flush()
    expect(JSON.stringify(m.value)).toBe(afterGradient)

    await switchRightTab(el, 'properties')
    const rotateInput = fieldItems(el, 'rotate')[0].querySelector<HTMLInputElement>('input.vamis-number__native')!
    await setText(rotateInput, '15')
    expect(m.schema.rotate).toBe(15)
    expect(canvasDivider(el).style.transform).toContain('rotate(15deg)')

    await setText(fieldInput(el, 'titleClassName'), 'biz-title-cls')
    expect(m.schema.titleClassName).toBe('biz-title-cls')
    expect(canvasDivider(el).querySelector('[data-vamis-divider-text]')?.classList.contains('biz-title-cls')).toBe(true)

    m.undo()
    await flush()
    expect('titleClassName' in m.schema).toBe(false)
    expect(canvasDivider(el).querySelector('[data-vamis-divider-text]')?.classList.contains('biz-title-cls')).toBe(false)
    m.undo()
    await flush()
    expect('rotate' in m.schema).toBe(false)
    expect(canvasDivider(el).style.transform).not.toContain('rotate(15deg)')
    m.redo()
    m.redo()
    await flush()
    expect(m.schema.rotate).toBe(15)
    expect(m.schema.titleClassName).toBe('biz-title-cls')
  })

  it('edits string/template and numeric titles via customField input and renders object SchemaNode title with readonly YAML source entry', async () => {
    const tplEditor = mountEditor({
      type: 'page',
      data: { count: 3 },
      body: [{ type: 'divider', title: '第 ${count} 节' }],
    })
    await flush()
    const mTpl = tplEditor.manager()
    const childId = String((mTpl.schema.body as SchemaObject[])[0].$$id || '')
    expect(childId).toBeTruthy()
    mTpl.setActiveId(childId)
    await flush()
    const tplSpan = () => tplEditor.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-divider-text]')
    expect(tplSpan()?.textContent).toBe('第 3 节')

    await setText(fieldInput(tplEditor.el, 'title'), '新标题 ${count}')
    expect((mTpl.schema.body as SchemaObject[])[0].title).toBe('新标题 ${count}')
    expect(tplSpan()?.textContent).toBe('新标题 3')
    mTpl.undo()
    await flush()
    expect((mTpl.schema.body as SchemaObject[])[0].title).toBe('第 ${count} 节')
    expect(tplSpan()?.textContent).toBe('第 3 节')
    mTpl.redo()
    await flush()
    expect((mTpl.schema.body as SchemaObject[])[0].title).toBe('新标题 ${count}')

    const numEditor = mountEditor({ type: 'divider', title: 2026 as unknown as SchemaObject['title'] })
    await flush()
    const mNum = numEditor.manager()
    const numTitleInput = fieldInput(numEditor.el, 'title')
    expect(numTitleInput.value).toBe('2026')
    await setText(numTitleInput, '2027')
    expect(mNum.schema.title).toBe(2027)
    expect(typeof mNum.schema.title).toBe('number')
    expect(canvasDivider(numEditor.el).querySelector('[data-vamis-divider-text]')?.textContent).toBe('2027')
    mNum.undo()
    await flush()
    expect(mNum.schema.title).toBe(2026)

    const objTitle = { type: 'tpl', tpl: '对象<b>标题</b>' }
    const objEditor = mountEditor({ type: 'divider', title: objTitle })
    await flush()
    const mObj = objEditor.manager()
    expect(objEditor.el.querySelectorAll('[data-contract-readonly][data-field-name="title"]')).toHaveLength(1)
    expect(fieldItems(objEditor.el, 'title')).toHaveLength(0)
    const span = objEditor.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-divider-text]')!
    expect(span.innerHTML).toContain('<b>标题</b>')

    await setText(fieldInput(objEditor.el, 'titleClassName'), 'obj-title-cls')
    expect(cleanNodeSourceValue(mObj.schema.title)).toEqual(objTitle)
    mObj.undo()
    await flush()
    expect(cleanNodeSourceValue(mObj.schema.title)).toEqual(objTitle)

    editorHarness.mountedEditors.length = 0
    objEditor.el.querySelector<HTMLButtonElement>('[data-contract-readonly][data-field-name="title"] button[data-open-node-source]')!.click()
    await flush()
    expect(objEditor.el.querySelector('[data-source-panel]')).toBeTruthy()
    const yamlSessions = editorHarness.mountedEditors.filter((e) => e.language === 'yaml')
    const sourceDoc = parseYamlText(yamlSessions.at(-1)!.value) as SchemaObject
    expect(sourceDoc.title).toEqual(objTitle)
    expect(typeof sourceDoc.title).toBe('object')
  })

  it('switches property/option/event/style labels between zh-CN and en-US on one mounted editor without touching business schema or event keys, honoring host translate override', async () => {
    const initial: SchemaObject = {
      type: 'divider',
      title: '业务标题',
      color: '#123456',
      lineStyle: 'dashed',
      onEvent: { click: { actions: [{ actionType: 'toast', msg: '业务点击' }] } },
    }
    const vamisEnv = reactive({
      locale: 'zh-CN',
      translate: (key: string) => (key === 'Divider.property.color' ? '宿主颜色标签' : makeTranslator(vamisEnv.locale)(key)),
    })
    const { el, manager } = mountEditor(initial, { vamisEnv })
    await flush()
    const m = manager()
    const beforeSchema = JSON.stringify(m.value)

    expect(fieldInput(el, 'title').closest('.vamis-form-item')?.textContent).toContain('标题')
    await switchRightTab(el, 'appearance')
    expect(el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('标题两侧线条')
    expect(el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('标题文字')
    expect(fieldItems(el, 'color')[0].textContent).toContain('宿主颜色标签')
    await switchRightTab(el, 'events')
    const zhMenu = await openEventMenuNamesAndLabels(el)
    expect(zhMenu.map((i) => i.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(zhMenu.map((i) => i.label)).toEqual(['点击', '鼠标移入', '鼠标移出'])
    await switchRightTab(el, 'properties')

    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldInput(el, 'title').closest('.vamis-form-item')?.textContent).toContain('Title')
    expect(fieldItems(el, 'lineStyle')[0].textContent).toContain('Line style')
    expect(fieldItems(el, 'lineStyle')[0].textContent).toContain('Dashed')
    await switchRightTab(el, 'appearance')
    const appearanceText = el.querySelector('.vamis-editor-right-panel')!.textContent!
    expect(appearanceText).toContain('Title side lines')
    expect(appearanceText).toContain('Title text')
    expect(fieldItems(el, 'color')[0].textContent).toContain('宿主颜色标签')
    await switchRightTab(el, 'events')
    const enMenu = await openEventMenuNamesAndLabels(el)
    expect(enMenu.map((i) => i.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(enMenu.map((i) => i.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])
    await switchRightTab(el, 'properties')

    expect(JSON.stringify(m.value)).toBe(beforeSchema)
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(initial.onEvent)
    expect(m.canUndo).toBe(false)
    expect(canvasDivider(el).textContent).toContain('业务标题')
  }, 30000)
})

async function openEventMenuNamesAndLabels(el: HTMLElement) {
  if (el.querySelectorAll('[data-event-option]').length === 0) {
    const addBtn = Array.from(el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel [data-add-event]')).at(-1)!
    addBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
  }
  return Array.from(el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel [data-event-option]')).map((node) => ({
    name: node.getAttribute('data-event-option') || '',
    label: (node.textContent || '').trim(),
  }))
}
