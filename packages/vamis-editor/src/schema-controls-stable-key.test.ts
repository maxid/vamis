// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, ref, type App } from 'vue'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import Collapse from '../../vamis/src/renderers/Collapse.vue'
import InputText from '../../vamis/src/renderers/form/InputText.vue'
import Switch from '../../vamis/src/renderers/form/Switch.vue'
import SchemaControls from './SchemaControls.vue'

registerRenderer({ type: 'collapse', name: 'Collapse', component: Collapse })
registerRenderer({ type: 'input-text', name: 'InputText', isFormItem: true, component: InputText })
registerRenderer({ type: 'switch', name: 'Switch', isFormItem: true, component: Switch })

const mounted: Array<{ app: App; el: HTMLElement }> = []

afterEach(async () => {
  while (mounted.length) {
    const item = mounted.pop()!
    item.app.unmount()
    item.el.remove()
  }
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function headerByTitle(root: HTMLElement, title: string): HTMLButtonElement {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('.vamis-collapse__header'))
  const found = buttons.find((btn) => btn.querySelector('.vamis-collapse__title')?.textContent?.trim() === title)
  expect(found, `collapse header ${title}`).toBeTruthy()
  return found!
}

describe('SchemaControls stable group render keys', () => {
  it('keeps collapse expansion state across reordered same-ID English title copies and legacy fallback nodes', async () => {
    const groupA: SchemaObject = {
      type: 'collapse',
      __editorId: 'basic',
      title: '基本',
      collapsed: false,
      body: [{ type: 'input-text', name: 'label', label: '标题' }],
    }
    const groupB: SchemaObject = {
      type: 'collapse',
      __editorId: 'state',
      title: '状态',
      collapsed: false,
      body: [{ type: 'switch', name: 'visible', label: '显示' }],
    }

    const nodesRef = ref<SchemaObject[]>([groupA, groupB])
    const model = ref<SchemaObject>({ label: '初始', visible: true })
    const patches: Array<[string, unknown]> = []

    const el = document.createElement('div')
    document.body.appendChild(el)
    const app = createApp({
      render: () =>
        h(SchemaControls, {
          identity: 'panel-basic',
          nodes: nodesRef.value,
          value: model.value,
          onPatch: (field: string, value: unknown) => {
            patches.push([field, value])
          },
        }),
    })
    app.mount(el)
    mounted.push({ app, el })
    await flush()

    expect(headerByTitle(el, '基本').getAttribute('aria-expanded')).toBe('true')
    expect(headerByTitle(el, '状态').getAttribute('aria-expanded')).toBe('true')

    headerByTitle(el, '基本').click()
    await flush()
    expect(headerByTitle(el, '基本').getAttribute('aria-expanded')).toBe('false')
    expect(headerByTitle(el, '状态').getAttribute('aria-expanded')).toBe('true')

    nodesRef.value = [
      { ...groupB, title: 'State-EN', body: (groupB.body as SchemaObject[]).map((field) => ({ ...field })) },
      { ...groupA, title: 'Basic-EN', body: (groupA.body as SchemaObject[]).map((field) => ({ ...field })) },
    ]
    await flush()

    expect(headerByTitle(el, 'Basic-EN').getAttribute('aria-expanded')).toBe('false')
    expect(headerByTitle(el, 'State-EN').getAttribute('aria-expanded')).toBe('true')

    const input = el.querySelector<HTMLInputElement>('.vamis-input__input, input[type="text"]')!
    expect(input).toBeTruthy()
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(input, '新标题')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()

    expect(patches).toEqual([['label', '新标题']])
    expect(JSON.stringify(model.value)).not.toContain('__editorId')

    const legacyNodes = ref<SchemaObject[]>([
      { type: 'collapse', title: '旧无ID组', collapsed: false, body: [{ type: 'input-text', name: 'title' }] },
    ])
    const legacyEl = document.createElement('div')
    document.body.appendChild(legacyEl)
    const legacyApp = createApp({
      render: () => h(SchemaControls, { nodes: legacyNodes.value, value: {} }),
    })
    legacyApp.mount(legacyEl)
    mounted.push({ app: legacyApp, el: legacyEl })
    await flush()
    const legacyHeader = headerByTitle(legacyEl, '旧无ID组')
    expect(legacyHeader.getAttribute('aria-expanded')).toBe('true')
    legacyHeader.click()
    await flush()
    expect(headerByTitle(legacyEl, '旧无ID组').getAttribute('aria-expanded')).toBe('false')
  })
})
