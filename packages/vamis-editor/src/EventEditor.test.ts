// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue'
import {
  SchemaRenderer,
  createDefaultEnv,
  getByPath,
  provideData,
  provideEnv,
  provideValueHost,
  registerRenderer,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import InputText from '../../vamis/src/renderers/form/InputText.vue'
import Textarea from '../../vamis/src/renderers/form/Textarea.vue'
import InputNumber from '../../vamis/src/renderers/form/InputNumber.vue'
import Switch from '../../vamis/src/renderers/form/Switch.vue'
import Select from '../../vamis/src/renderers/form/Select.vue'
import ButtonGroupSelect from '../../vamis/src/renderers/form/ButtonGroupSelect.vue'
import EventEditor from './EventEditor.vue'
import EventEditorRenderer from './EventEditorRenderer.vue'

registerRenderer({ type: 'input-text', isFormItem: true, component: InputText })
registerRenderer({ type: 'textarea', isFormItem: true, component: Textarea })
registerRenderer({ type: 'input-number', isFormItem: true, component: InputNumber })
registerRenderer({ type: 'switch', isFormItem: true, component: Switch })
registerRenderer({ type: 'select', isFormItem: true, component: Select })
registerRenderer({ type: 'button-group-select', isFormItem: true, component: ButtonGroupSelect })
registerRenderer({
  type: 'remark',
  component: defineComponent({
    props: { schema: { type: Object, required: true } },
    setup(props) {
      return () => h('div', { class: 'stub-remark' }, String((props.schema as SchemaObject).content || ''))
    },
  }),
})
registerRenderer({ type: 'event-editor', component: EventEditorRenderer })

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  await flush()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 5; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function mount(initial?: Record<string, any>, componentType = 'button') {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const model = ref<Record<string, any> | undefined>(initial ? JSON.parse(JSON.stringify(initial)) : undefined)
  const changes: Array<Record<string, any>> = []
  const app: App = createApp({
    render() {
      return h(EventEditor, {
        value: model.value,
        componentType,
        onChange: (next: Record<string, any>) => {
          changes.push(next)
          model.value = next
        },
      })
    },
  })
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return { el, model, changes }
}

function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value)
}

async function typeInto(el: HTMLInputElement | HTMLTextAreaElement | null, value: string) {
  if (!el) throw new Error('input target missing')
  setNativeValue(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
  await flush()
}

function fieldInput(scope: ParentNode, fieldName: string): HTMLInputElement {
  return scope.querySelector<HTMLInputElement>(`.vamis-form-item[data-name="${fieldName}"] input`)!
}

function fieldTextarea(scope: ParentNode, fieldName: string): HTMLTextAreaElement {
  return scope.querySelector<HTMLTextAreaElement>(`.vamis-form-item[data-name="${fieldName}"] textarea`)!
}

function clickFieldSwitch(scope: ParentNode, fieldName: string) {
  const input = scope.querySelector<HTMLInputElement>(`.vamis-form-item[data-name="${fieldName}"] input.vamis-switch__input`)
  if (!input) throw new Error(`switch not found: ${fieldName}`)
  input.click()
}

function dialogEl(selector = '[role="dialog"]'): HTMLElement {
  const dialogs = Array.from(document.body.querySelectorAll<HTMLElement>(selector)).filter((item) => item.getBoundingClientRect().width >= 0)
  const dialog = dialogs[dialogs.length - 1]
  if (!dialog) throw new Error(`Dialog not found: ${selector}`)
  return dialog
}

describe('EventEditor Amis-aligned event designer', () => {
  it('renders Amis full-width add button and cloud empty illustration without wrapper card or raw inputs', () => {
    const { el } = mount(undefined, 'input-text')
    const trigger = el.querySelector<HTMLButtonElement>('[data-add-event]')!
    expect(trigger).toBeTruthy()
    expect(trigger.textContent?.trim()).toBe('添加事件')
    expect(trigger.textContent).not.toContain('▾')
    expect(el.querySelector('.vamis-collapse')).toBeNull()
    expect(el.querySelectorAll('input, select, textarea')).toHaveLength(0)
    const hint = el.querySelector<HTMLElement>('[data-event-empty-hint]')!
    expect(hint.textContent?.trim()).toBe('快去添加事件，让你的产品动起来吧')
  })

  it('shows local defaultShow click header for button until user removes it, and toggles collapse', async () => {
    const { el, changes } = mount(undefined, 'button')
    expect(changes).toHaveLength(0)
    const section = el.querySelector<HTMLElement>('[data-event-item][data-event-name="click"]')!
    expect(section).toBeTruthy()
    expect(section.textContent).toContain('点击')
    expect(section.querySelector('[data-action-row]')).toBeNull()
    expect(el.querySelector('[data-event-empty-hint]')).toBeNull()

    const toggle = section.querySelector<HTMLElement>('[data-event-toggle]')!
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    toggle.click()
    await flush()
    expect(section.querySelector('[data-event-toggle]')!.getAttribute('aria-expanded')).toBe('false')
    toggle.click()
    await flush()

    section.querySelector<HTMLElement>('[data-event-delete]')!.click()
    await flush()
    expect(changes[0]).toEqual({})
    expect(el.querySelector('[data-event-item]')).toBeNull()
    expect(el.querySelector('[data-event-empty-hint]')).toBeTruthy()
  })

  it('opens dropdown, disables already-added items with Amis tooltip, and never selects disabled items', async () => {
    const { el, model, changes } = mount({}, 'button')
    ;(el.querySelector('[data-add-event]') as HTMLButtonElement).click()
    await flush()
    const options = el.querySelectorAll('[data-event-option]')
    expect(options).toHaveLength(3)
    ;(el.querySelector('[data-event-option="click"]') as HTMLElement).click()
    await flush()
    expect(changes[0]).toEqual({ click: { actions: [] } })
    expect(el.querySelector('[data-event-menu]')).toBeNull()

    ;(el.querySelector('[data-add-event]') as HTMLButtonElement).click()
    await flush()
    const added = el.querySelector<HTMLElement>('[data-event-option="click"]')!
    expect(added.classList.contains('is-disabled')).toBe(true)
    expect(added.getAttribute('aria-disabled')).toBe('true')
    expect(added.getAttribute('title')).toBe('您已添加该事件')
    added.click()
    await flush()
    expect(changes).toHaveLength(1)
    expect(model.value).toEqual({ click: { actions: [] } })

    document.body.click()
    await flush()
    expect(el.querySelector('[data-event-menu]')).toBeNull()
  })

  it('opens left-tree action dialog, validates empty selection, edits params/expression/confirmText, cancel/confirm/edit/copy/reorder/delete', async () => {
    const { el, model } = mount({}, 'button')
    ;(el.querySelector('[data-add-event]') as HTMLButtonElement).click()
    await flush()
    ;(el.querySelector('[data-event-option="click"]') as HTMLElement).click()
    await flush()

    const section = el.querySelector<HTMLElement>('[data-event-name="click"]')!
    expect(section.querySelector('[data-action-row]')).toBeNull()
    expect(section.querySelectorAll('.vamis-action-tool')).toHaveLength(0)

    section.querySelector<HTMLElement>('[data-event-add-action]')!.click()
    await flush()

    let dialog = dialogEl()
    expect(dialog.textContent).toContain('动作配置')
    expect(dialog.textContent).toContain('执行动作')
    expect(dialog.querySelectorAll('.cxd-Tabs-link, .vamis-tabs')).toHaveLength(0)
    expect(dialog.querySelector('[data-action-empty-placeholder]')?.textContent).toContain('请选择执行动作')
    expect(dialog.querySelector('[data-dialog-confirm]')?.textContent?.trim()).toBe('确认')
    expect(dialog.querySelector('[data-dialog-cancel]')?.textContent?.trim()).toBe('取消')

    ;(dialog.querySelector('[data-dialog-confirm]') as HTMLButtonElement).click()
    await flush()
    expect(dialog.querySelector('[data-action-submit-error]')?.textContent).toContain('请选择执行动作')

    dialog.querySelector<HTMLElement>('[data-action-type-option="setValue"]')!.click()
    await flush()
    expect(dialog.querySelector('[data-action-type-option="setValue"]')!.classList.contains('is-checked')).toBe(true)
    expect(dialog.textContent).toContain('动作说明')
    expect(dialog.textContent).toContain('动作描述')
    expect(dialog.textContent).toContain('基础设置')
    expect(dialog.textContent).toContain('高级设置')
    expect(dialog.querySelector('[data-name="ignoreError"]')).toBeTruthy()
    expect(dialog.querySelector('[data-name="stopPropagation"]')).toBeTruthy()

    await typeInto(fieldInput(dialog, 'componentId'), 'my-target')
    await typeInto(fieldInput(dialog, 'expression'), '${status === 1}')
    await typeInto(fieldInput(dialog, 'confirmText'), '继续？')

    ;(dialog.querySelector('[data-dialog-cancel]') as HTMLButtonElement).click()
    await flush()
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
    expect(model.value!.click.actions).toEqual([])

    section.querySelector<HTMLElement>('[data-event-add-action]')!.click()
    await flush()
    dialog = dialogEl()
    dialog.querySelector<HTMLElement>('[data-action-type-option="setValue"]')!.click()
    await flush()
    await typeInto(fieldInput(dialog, 'componentId'), 'my-target')
    await typeInto(fieldInput(dialog, 'expression'), '${status === 1}')
    await typeInto(fieldInput(dialog, 'confirmText'), '继续？')
    ;(dialog.querySelector('[data-dialog-confirm]') as HTMLButtonElement).click()
    await flush()

    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
    expect(model.value!.click.actions).toHaveLength(1)
    expect(model.value!.click.actions[0]).toMatchObject({
      actionType: 'setValue',
      componentId: 'my-target',
      expression: '${status === 1}',
      confirmText: '继续？',
    })
    expect(section.querySelector('[data-action-label]')?.textContent).toBe('变量赋值')
    expect(section.querySelector('[data-action-summary]')?.textContent).toContain('my-target')

    section.querySelector<HTMLElement>('[data-action-edit]')!.click()
    await flush()
    dialog = dialogEl()
    expect(fieldInput(dialog, 'componentId').value).toBe('my-target')
    dialog.querySelector<HTMLElement>('[data-action-type-option="toast"]')!.click()
    await flush()
    expect(dialog.querySelector('[data-name="msg"] textarea')).toBeTruthy()
    expect(dialog.querySelector('[data-name="componentId"]')).toBeNull()
    expect(fieldInput(dialog, 'expression').value).toBe('${status === 1}')
    await typeInto(fieldTextarea(dialog, 'msg'), '保存好了')
    ;(dialog.querySelector('[data-dialog-confirm]') as HTMLButtonElement).click()
    await flush()
    expect(model.value!.click.actions[0]).toMatchObject({ actionType: 'toast', msg: '保存好了', level: 'info' })
    expect(model.value!.click.actions[0].componentId).toBeUndefined()

    section.querySelector<HTMLElement>('[data-action-copy]')!.click()
    await flush()
    expect(model.value!.click.actions).toHaveLength(2)
    expect(model.value!.click.actions[1]).toEqual(model.value!.click.actions[0])
    expect(model.value!.click.actions[1]).not.toBe(model.value!.click.actions[0])

    const secondEdit = section.querySelectorAll<HTMLElement>('[data-action-row]')[1].querySelector<HTMLElement>('[data-action-edit]')!
    secondEdit.click()
    await flush()
    dialog = dialogEl()
    await typeInto(fieldTextarea(dialog, 'msg'), '第二条')
    ;(dialog.querySelector('[data-dialog-confirm]') as HTMLButtonElement).click()
    await flush()
    expect(model.value!.click.actions.map((item: SchemaObject) => item.msg)).toEqual(['保存好了', '第二条'])

    const rows = section.querySelectorAll<HTMLElement>('[data-action-row]')
    rows[0].dispatchEvent(new Event('dragstart', { bubbles: true }))
    rows[1].dispatchEvent(new Event('drop', { bubbles: true }))
    await flush()
    expect(model.value!.click.actions.map((item: SchemaObject) => item.msg)).toEqual(['第二条', '保存好了'])

    section.querySelector<HTMLElement>('[data-action-delete]')!.click()
    await flush()
    expect(model.value!.click.actions).toHaveLength(1)
    expect(model.value!.click.actions[0].msg).toBe('保存好了')
    section.querySelector<HTMLElement>('[data-action-delete]')!.click()
    await flush()
    expect(model.value!.click.actions).toEqual([])
  })

  it('opens Amis event setting dialog for debounce/track with validation and clean removal', async () => {
    const { el, model } = mount(
      { click: { actions: [{ actionType: 'toast', msg: 'hi' }] } },
      'button',
    )
    const section = el.querySelector<HTMLElement>('[data-event-name="click"]')!
    section.querySelector<HTMLElement>('[data-event-settings]')!.click()
    await flush()

    let dialog = dialogEl()
    expect(dialog.textContent).toContain('点击-事件配置')
    expect(dialog.querySelectorAll('input[type="text"], select')).toHaveLength(0)
    expect(dialog.querySelector('[data-name="debounce.wait"]')).toBeNull()
    expect(dialog.querySelector('[data-name="track.id"]')).toBeNull()

    clickFieldSwitch(dialog, 'debounce.open')
    await flush()
    dialog = dialogEl()
    expect(dialog.querySelector('[data-name="debounce.wait"]')).toBeTruthy()

    clickFieldSwitch(dialog, 'track.open')
    await flush()
    dialog = dialogEl()
    await typeInto(fieldInput(dialog, 'debounce.wait'), '250')
    ;(dialog.querySelector('[data-event-setting-confirm]') as HTMLButtonElement).click()
    await flush()
    dialog = dialogEl()
    expect(dialog.querySelector('[data-event-setting-error]')?.textContent).toContain('track-id')

    await typeInto(fieldInput(dialog, 'track.id'), 'evt_btn_click')
    await typeInto(fieldInput(dialog, 'track.name'), '按钮点击')
    ;(dialog.querySelector('[data-event-setting-confirm]') as HTMLButtonElement).click()
    await flush()

    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
    expect(model.value!.click).toMatchObject({
      actions: [{ actionType: 'toast', msg: 'hi' }],
      debounce: { wait: 250 },
      track: { id: 'evt_btn_click', name: '按钮点击' },
    })

    section.querySelector<HTMLElement>('[data-event-settings]')!.click()
    await flush()
    dialog = dialogEl()
    expect(fieldInput(dialog, 'debounce.wait').value).toBe('250ms')
    clickFieldSwitch(dialog, 'debounce.open')
    await flush()
    dialog = dialogEl()
    ;(dialog.querySelector('[data-event-setting-confirm]') as HTMLButtonElement).click()
    await flush()

    expect(model.value!.click.debounce).toBeUndefined()
    expect(model.value!.click.track).toEqual({ id: 'evt_btn_click', name: '按钮点击' })
    expect(model.value!.click.actions).toEqual([{ actionType: 'toast', msg: 'hi' }])
  })

  it('reads onEvent through ValueHost without rendering $$id as an event and writes clean onEvent schema', async () => {
    const data = ref<Record<string, any>>({
      type: 'button',
      label: 'B',
      onEvent: {
        $$id: 'u:bad',
        click: { $$id: 'u:bad2', actions: [{ actionType: 'toast', msg: 'x' }] },
      },
    })
    const writes: Array<{ name: string; value: unknown }> = []
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app = createApp(
      defineComponent({
        setup() {
          provideEnv(createDefaultEnv({ parseLocation: false }))
          provideData(data)
          provideValueHost({
            setValue(name, value) {
              writes.push({ name, value: JSON.parse(JSON.stringify(value)) })
              data.value = { ...data.value, [name]: value }
            },
          })
          return () => h(SchemaRenderer, { schema: { type: 'event-editor', name: 'onEvent' } })
        },
      }),
    )
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush()

    const items = el.querySelectorAll('[data-event-item]')
    expect(items).toHaveLength(1)
    expect(el.querySelector('[data-event-name="$$id"]')).toBeNull()
    expect(el.textContent).toContain('点击')

    ;(el.querySelector('[data-event-delete]') as HTMLElement).click()
    await flush()
    expect(writes).toEqual([{ name: 'onEvent', value: {} }])
    const raw = getByPath(data.value, 'onEvent') as Record<string, unknown>
    expect(raw.$$id).toBeUndefined()
  })
})

describe('EventEditor onEvent with EditorManager undo/redo', () => {
  it('writes clean onEvent via updateField and restores it on undo/redo', async () => {
    const { EditorManager } = await import('./manager')
    const manager = new EditorManager(
      { disableBultinPlugin: true, autoFocus: false },
      { type: 'button', label: 'B' } as SchemaObject,
    )
    const node = manager.getNodeByPath('')!
    const nextOnEvent = { click: { actions: [{ actionType: 'toast', msg: 'hello' }], debounce: { wait: 120 } } }
    manager.updateField(node.id, 'onEvent', nextOnEvent)
    expect(manager.value.onEvent).toEqual(nextOnEvent)

    manager.undo()
    expect(manager.value.onEvent).toBeUndefined()
    manager.redo()
    expect(manager.value.onEvent).toEqual(nextOnEvent)
    expect(JSON.stringify(manager.value.onEvent)).not.toContain('$$id')
  })
})

describe('EventEditor common action tags', () => {
  it('hides common actions initially and shows persisted tags after confirming an action', async () => {
    localStorage.removeItem('common-use-actions')
    try {
      const { el } = mount({}, 'button')
      ;(el.querySelector('[data-add-event]') as HTMLButtonElement).click()
      await flush()
      ;(el.querySelector('[data-event-option="click"]') as HTMLElement).click()
      await flush()
      const section = el.querySelector<HTMLElement>('[data-event-name="click"]')!

      section.querySelector<HTMLElement>('[data-event-add-action]')!.click()
      await flush()
      let dialog = dialogEl()
      expect(dialog.querySelector('[data-common-actions]')).toBeNull()
      dialog.querySelector<HTMLElement>('[data-action-type-option="toast"]')!.click()
      await flush()
      ;(dialog.querySelector('[data-dialog-confirm]') as HTMLButtonElement).click()
      await flush()

      section.querySelector<HTMLElement>('[data-event-add-action]')!.click()
      await flush()
      dialog = dialogEl()
      const tag = dialog.querySelector<HTMLElement>('[data-common-action-tag="toast"]')!
      expect(tag.textContent?.trim()).toBe('消息提醒')
      tag.click()
      await flush()
      dialog = dialogEl()
      expect(fieldTextarea(dialog, 'msg')).toBeTruthy()
      ;(dialog.querySelector('[data-dialog-cancel]') as HTMLButtonElement).click()
      await flush()
    } finally {
      localStorage.removeItem('common-use-actions')
    }
  })
})
