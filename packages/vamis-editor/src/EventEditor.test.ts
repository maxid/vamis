// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, ref, type App } from 'vue'
import EventEditor from './EventEditor.vue'
import { eventsForType } from './event-actions'

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  await flush()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 4; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function mount(initial: Record<string, any> = {}, componentType = 'button') {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const model = ref<Record<string, any>>(initial)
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

function findButton(root: ParentNode, text: string): HTMLButtonElement {
  const btn = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
    (item) => item.textContent?.trim() === text,
  )
  if (!btn) throw new Error(`Button not found: ${text}`)
  return btn
}

function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value)
}

async function typeInto(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  setNativeValue(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

async function selectValue(el: HTMLSelectElement, value: string) {
  el.value = value
  el.dispatchEvent(new Event('change', { bubbles: true }))
  await flush()
}

function dialogEl(): HTMLElement {
  const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]')
  if (!dialog) throw new Error('Dialog not found')
  return dialog
}

describe('EventEditor', () => {
  it('shows full-width add-event button and guidance hint initially without expanded forms', () => {
    const { el } = mount({}, 'button')
    const trigger = el.querySelector<HTMLButtonElement>('[data-add-event]')
    expect(trigger).toBeTruthy()
    expect(trigger!.textContent?.trim()).toBe('添加事件')
    expect(el.textContent).toContain('快去添加事件，让你的产品动起来吧')
    expect(el.querySelector('[data-event-menu]')).toBeNull()
    expect(el.querySelector('[data-action-row]')).toBeNull()
  })

  it('opens event dropdown on click, adds selected event via change, and closes menu', async () => {
    const { el, model, changes } = mount({}, 'button')
    const firstEvent = eventsForType('button')[0]
    ;(el.querySelector('[data-add-event]') as HTMLButtonElement).click()
    await flush()

    const menu = el.querySelector('[data-event-menu]')
    expect(menu).toBeTruthy()
    const option = menu!.querySelector<HTMLButtonElement>(`[data-event-option="${firstEvent.name}"]`)
    expect(option).toBeTruthy()
    expect(option!.textContent?.trim()).toBe(firstEvent.label)

    option!.click()
    await flush()

    expect(changes.length).toBe(1)
    expect(changes[0]).toEqual({ [firstEvent.name]: { actions: [] } })
    expect(model.value).toEqual({ [firstEvent.name]: { actions: [] } })
    expect(el.querySelector('[data-event-menu]')).toBeNull()
  })

  it('disables added events, edits actions via dialog, and supports copy/delete/cancel', async () => {
    const firstEvent = eventsForType('button')[0]
    const { el, model, changes } = mount({}, 'button')

    ;(el.querySelector('[data-add-event]') as HTMLButtonElement).click()
    await flush()
    ;(el.querySelector(`[data-event-option="${firstEvent.name}"]`) as HTMLButtonElement).click()
    await flush()

    ;(el.querySelector('[data-add-event]') as HTMLButtonElement).click()
    await flush()
    const addedOption = el.querySelector<HTMLButtonElement>(`[data-event-option="${firstEvent.name}"]`)
    expect(addedOption?.disabled).toBe(true)
    expect(el.querySelector('[data-event-menu]')).toBeTruthy()
    document.body.click()
    await flush()
    expect(el.querySelector('[data-event-menu]')).toBeNull()

    const eventSection = el.querySelector<HTMLElement>(`[data-event-name="${firstEvent.name}"]`)!
    expect(eventSection.querySelector('[data-add-action]')).toBeTruthy()

    findButton(eventSection, '添加动作').click()
    await flush()

    let dialog = dialogEl()
    expect(dialog.textContent).toContain('添加动作')
    const typeSelect = dialog.querySelector<HTMLSelectElement>('select[data-field="actionType"]')!
    expect(typeSelect).toBeTruthy()
    expect(typeSelect.value).toBe('toast')

    await selectValue(typeSelect, 'setValue')
    dialog = dialogEl()
    expect(dialog.querySelector('[data-action-field="componentId"]')).toBeTruthy()
    const targetInput = dialog.querySelector<HTMLInputElement>('[data-action-field="componentId"] input[data-field="componentId"]')!
    await typeInto(targetInput, 'my-target')
    const expressionInput = dialog.querySelector<HTMLInputElement>('input[data-field="expression"]')!
    await typeInto(expressionInput, '${status === 1}')

    findButton(dialog, '确定').click()
    await flush()

    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
    expect(model.value[firstEvent.name].actions.length).toBe(1)
    expect(model.value[firstEvent.name].actions[0]).toMatchObject({
      actionType: 'setValue',
      componentId: 'my-target',
      expression: '${status === 1}',
    })
    expect(eventSection.textContent).toContain('my-target')

    const row = eventSection.querySelector<HTMLElement>('[data-action-row]')!
    findButton(row, '编辑').click()
    await flush()

    dialog = dialogEl()
    expect(dialog.textContent).toContain('编辑动作')
    expect(dialog.querySelector<HTMLSelectElement>('select[data-field="actionType"]')!.value).toBe('setValue')
    const prefilled = dialog.querySelector<HTMLInputElement>('input[data-field="componentId"]')!
    expect(prefilled.value).toBe('my-target')

    await typeInto(prefilled, 'changed-but-cancelled')
    findButton(dialog, '取消').click()
    await flush()

    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
    expect(model.value[firstEvent.name].actions[0].componentId).toBe('my-target')
    expect(changes.length).toBe(2)

    findButton(eventSection.querySelector<HTMLElement>('[data-action-row]')!, '编辑').click()
    await flush()
    dialog = dialogEl()
    await typeInto(dialog.querySelector<HTMLInputElement>('input[data-field="componentId"]')!, 'updated-target')
    findButton(dialog, '确定').click()
    await flush()
    expect(model.value[firstEvent.name].actions.length).toBe(1)
    expect(model.value[firstEvent.name].actions[0].componentId).toBe('updated-target')

    findButton(eventSection.querySelector<HTMLElement>('[data-action-row]')!, '复制').click()
    await flush()
    expect(model.value[firstEvent.name].actions.length).toBe(2)
    expect(model.value[firstEvent.name].actions[1]).toEqual(model.value[firstEvent.name].actions[0])
    expect(model.value[firstEvent.name].actions[1]).not.toBe(model.value[firstEvent.name].actions[0])

    findButton(eventSection.querySelectorAll<HTMLElement>('[data-action-row]')[1], '删除').click()
    await flush()
    expect(model.value[firstEvent.name].actions.length).toBe(1)

    findButton(eventSection.querySelector<HTMLElement>('[data-action-row]')!, '删除').click()
    await flush()
    expect(model.value[firstEvent.name].actions.length).toBe(0)
  })
})
