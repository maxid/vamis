// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'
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
  mountFormEditor: vi.fn(async (_el: HTMLElement, opts: { value?: string }) => ({
    editor: { getValue: () => String(opts?.value ?? ''), setValue() {} },
    monaco: { editor: {} },
    dispose() {},
  })),
  mountDiffEditor: vi.fn(),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 10; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

async function mountEditor(value: SchemaObject) {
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
        vamisEnv: reactive({ locale: 'zh-CN' }),
      }),
  })
  app.use(createPinia())
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  await flush()
  return { el, manager: () => exposed!.manager }
}

function fieldItems(el: HTMLElement, name: string): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(`.vamis-editor-right-panel .vamis-form-item[data-name="${name}"]`))
}

function singleField(el: HTMLElement, name: string): HTMLElement {
  const items = fieldItems(el, name)
  expect(items, `right panel field ${name}`).toHaveLength(1)
  return items[0]
}

async function setInput(el: HTMLElement, name: string, value: string) {
  const input = singleField(el, name).querySelector<HTMLInputElement>('input')!
  expect(input, `input for ${name}`).toBeTruthy()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

function firstBodyChild(schema: SchemaObject): SchemaObject {
  const body = schema.body
  return (Array.isArray(body) ? body[0] : body) as SchemaObject
}

describe('G4 Control real VamisEditor panel writeback and body fidelity', () => {
  it('writes name/label/disabled via real controls to canvas with exact undo/redo, keeps name out of FormItem field registration, and preserves body object, body array and control alias shapes', async () => {
    const bodyNode: SchemaObject = { type: 'input-text', name: 'inner', label: '内层' }
    const initial: SchemaObject = {
      type: 'form',
      id: 'g4-form-1',
      data: { foo: 'bar', foo2: 'baz' },
      body: [
        {
          type: 'control',
          id: 'g4-ctrl-1',
          name: 'foo',
          label: '原包裹标签',
          description: '原描述',
          disabled: false,
          body: bodyNode,
        },
      ],
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial))
    const { el, manager } = await mountEditor(initial)
    const m = manager()
    const ctrlId = Object.keys((m as unknown as { state: { schema: SchemaObject } }).state.schema).length > 0
      ? ([...(m as unknown as { nodes: Map<string, { id: string; schema: SchemaObject }> }).nodes.values()].find((n) => n.schema?.type === 'control')?.id as string)
      : ''
    expect(ctrlId).toBeTruthy()
    m.setActiveId(ctrlId)
    await flush()

    expect(m.canUndo).toBe(false)
    expect(m.value).toEqual(initialSnapshot)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="body"]')).toHaveLength(1)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="control"]')).toHaveLength(1)
    expect(singleField(el, 'label').querySelector<HTMLInputElement>('input')!.value).toBe('原包裹标签')
    expect(singleField(el, 'name').querySelector<HTMLInputElement>('input')!.value).toBe('foo')

    const canvasOuterItem = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-form-item[data-vamis-node-id], [data-editor-canvas] .vamis-form-item')!
    const outerItems = () => Array.from(el.querySelectorAll<HTMLElement>('[data-editor-canvas] .vamis-form-item'))
    const controlItem = () => outerItems().find((n) => !n.getAttribute('data-name')) || outerItems()[0]
    const innerInput = () => el.querySelector<HTMLInputElement>('[data-editor-canvas] input[name="inner"], [data-editor-canvas] .vamis-text-control__native')!
    expect(canvasOuterItem()).toBeTruthy()
    expect(innerInput().value).toBe('bar')
    const getControlShell = () => (innerInput().closest('.vamis-form-item')?.parentElement?.closest('.vamis-form-item') || controlItem())
    const controlShell = getControlShell()
    expect(controlShell.querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('原包裹标签')
    expect(controlShell.getAttribute('data-name')).toBeNull()

    await setInput(el, 'label', '新包裹标签')
    expect(firstBodyChild(m.schema).label).toBe('新包裹标签')
    expect(getControlShell().querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('新包裹标签')
    m.undo()
    await flush()
    expect(firstBodyChild(m.schema).label).toBe('原包裹标签')
    m.redo()
    await flush()
    expect(firstBodyChild(m.schema).label).toBe('新包裹标签')

    await setInput(el, 'name', 'foo2')
    expect(firstBodyChild(m.schema).name).toBe('foo2')
    await flush()
    expect(innerInput().value).toBe('baz')
    const formData = m.value
    expect(firstBodyChild(formData).body).toEqual(bodyNode)
    expect(getControlShell().getAttribute('data-name')).toBeNull()
    m.undo()
    await flush()
    expect(firstBodyChild(m.schema).name).toBe('foo')
    expect(innerInput().value).toBe('bar')
    m.redo()
    await flush()
    expect(firstBodyChild(m.schema).name).toBe('foo2')
    expect(innerInput().value).toBe('baz')

    const disabledSwitch = singleField(el, 'disabled').querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(disabledSwitch.checked).toBe(false)
    disabledSwitch.click()
    await flush()
    expect(firstBodyChild(m.schema).disabled).toBe(true)
    expect(innerInput().disabled).toBe(true)
    m.undo()
    await flush()
    expect(firstBodyChild(m.schema).disabled).toBe(false)
    expect(innerInput().disabled).toBe(false)

    // body array and control alias variants stay structurally intact (never stringified).
    for (const variantBody of [
      [{ type: 'tpl', tpl: '第一项' }, { type: 'input-text', name: 'arrInner' }],
      undefined,
    ]) {
      const vSchema: SchemaObject = {
        type: 'form',
        body: [
          variantBody === undefined
            ? { type: 'control', id: 'g4-ctrl-v', label: '别名包裹', control: { type: 'tpl', tpl: '别名内容' } }
            : { type: 'control', id: 'g4-ctrl-v', label: '数组包裹', body: variantBody },
        ],
      }
      const snap = JSON.parse(JSON.stringify(vSchema))
      const v = await mountEditor(vSchema)
      const vm = v.manager()
      const vCtrlId = [...(vm as unknown as { nodes: Map<string, { id: string; schema: SchemaObject }> }).nodes.values()].find((n) => n.schema?.type === 'control')!.id
      vm.setActiveId(vCtrlId)
      await flush()
      await setInput(v.el, 'label', '已改包裹标题')
      expect(firstBodyChild(vm.value).label).toBe('已改包裹标题')
      expect(JSON.stringify(vm.value)).not.toContain('[object Object]')
      const restAfter: SchemaObject = { ...firstBodyChild(vm.value) }
      const restExpected: SchemaObject = { ...(snap.body as SchemaObject[])[0], label: '已改包裹标题' }
      expect(restAfter).toEqual(restExpected)
      vm.undo()
      await flush()
      expect(vm.value).toEqual(snap)
    }
  }, 60000)
})
