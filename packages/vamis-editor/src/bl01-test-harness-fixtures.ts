import { afterEach } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { parse as parseYamlText } from 'yaml'
import type { EditorManager } from './manager'
import VamisEditor from './VamisEditor.vue'

import { bl01MountedEditors } from './bl01-code-highlight-fixtures'
export { bl01MountedEditors } from './bl01-code-highlight-fixtures'

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  bl01MountedEditors.length = 0
  await flush(3)
  document.body.innerHTML = ''
})

export async function flush(rounds = 2) {
  const count = Math.max(1, Math.min(rounds, 2))
  for (let i = 0; i < count; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 2; i += 1) await nextTick()
}

export async function mountBl01Editor(value: SchemaObject, extraProps: Record<string, unknown> = {}) {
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
  await flush()
  return { el, manager: () => exposed!.manager }
}

export function fieldItems(el: HTMLElement, name: string): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(`.vamis-editor-right-panel .vamis-form-item[data-name="${name}"]`))
}

export function singleFieldItem(el: HTMLElement, name: string): HTMLElement {
  const items = fieldItems(el, name)
  if (items.length !== 1) throw new Error(`Expected 1 field item for ${name}, got ${items.length}`)
  return items[0]
}

export function fieldInput(el: HTMLElement, name: string): HTMLInputElement {
  const item = singleFieldItem(el, name)
  const input = item.querySelector<HTMLInputElement>('input:not(.vamis-switch__input):not(.vamis-number__native)') || item.querySelector<HTMLInputElement>('input')
  if (!input) throw new Error(`No input for field ${name}`)
  return input
}

export function fieldNumberInput(el: HTMLElement, name: string): HTMLInputElement {
  const input = singleFieldItem(el, name).querySelector<HTMLInputElement>('input.vamis-number__native')
  if (!input) throw new Error(`No number input for field ${name}`)
  return input
}

export async function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

export async function setTextareaValue(textarea: HTMLTextAreaElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, value)
  textarea.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

export async function clickSwitch(el: HTMLElement, name: string) {
  const sw = singleFieldItem(el, name).querySelector<HTMLInputElement>('input.vamis-switch__input')
  if (!sw) throw new Error(`No switch input for ${name}`)
  sw.click()
  await flush()
}

export async function chooseSelectOption(el: HTMLElement, name: string, optionLabel: string) {
  const trigger = singleFieldItem(el, name).querySelector<HTMLElement>('.vamis-select__input')
  if (!trigger) throw new Error(`No select trigger for ${name}`)
  trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
  const options = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
  const target = options.find((o) => (o.textContent || '').trim() === optionLabel)
  if (!target) {
    throw new Error(`Option "${optionLabel}" not found among [${options.map((o) => o.textContent?.trim()).join(', ')}]`)
  }
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
}

export async function switchRightTab(
  el: HTMLElement,
  which: 'properties' | 'appearance' | 'events' | 'general' | 'api' | 'other',
) {
  const labels =
    which === 'properties'
      ? ['属性', 'Properties']
      : which === 'appearance'
        ? ['外观', 'Appearance']
        : which === 'events'
          ? ['事件', 'Events']
          : which === 'general'
            ? ['常规', 'General']
            : which === 'api'
              ? ['接口', 'API']
              : ['其他', 'Other']
  const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && labels.includes(b.textContent?.trim() || ''),
  )
  if (!btn) throw new Error(`Right tab button not found for ${which}`)
  btn.click()
  await flush()
}

export async function openEventMenuNamesAndLabels(el: HTMLElement) {
  if (el.querySelectorAll('.vamis-editor-right-panel [data-event-option]').length === 0) {
    const addBtns = el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel [data-add-event]')
    const addBtn = addBtns[addBtns.length - 1]
    if (!addBtn) throw new Error('No [data-add-event] button found')
    addBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
  }
  return Array.from(el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel [data-event-option]')).map((node) => ({
    name: node.getAttribute('data-event-option') || '',
    label: (node.textContent || '').trim(),
  }))
}

export function allPanelNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    allPanelNodes(item.body, out)
    if (Array.isArray(item.tabs)) {
      for (const tab of item.tabs as SchemaObject[]) allPanelNodes(tab?.body, out)
    }
  }
  return out
}

export function panelTabsOf(body: SchemaObject[]) {
  const root = body.find((n) => n.type === 'tabs' && Array.isArray(n.tabs))!
  return root.tabs as SchemaObject[]
}

export function findTabBody(body: SchemaObject[], id: string): SchemaObject[] {
  const tab = panelTabsOf(body).find((t) => (t.__editorId ? t.__editorId === id : t.title === id))
  return (tab?.body as SchemaObject[]) || []
}

export async function openReadonlySourceAndParseYaml(el: HTMLElement, fieldName: string): Promise<Record<string, unknown>> {
  const card = el.querySelector<HTMLElement>(`[data-contract-readonly][data-field-name="${fieldName}"]`)
  if (!card) throw new Error(`Readonly card not found for ${fieldName}`)
  const btn = card.querySelector<HTMLButtonElement>('button[data-open-node-source]')
  if (!btn) throw new Error(`Open source button not found for ${fieldName}`)
  btn.click()
  await flush()
  if (!el.querySelector('[data-source-panel]')) throw new Error('Source panel did not open')
  const yamlSessions = bl01MountedEditors.filter((s) => s.language === 'yaml')
  if (!yamlSessions.length) throw new Error('No YAML editor session captured')
  const last = yamlSessions[yamlSessions.length - 1]
  return parseYamlText(last.getValue()) as Record<string, unknown>
}
