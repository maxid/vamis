// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { ComponentPropertyContract } from '@maxid-open/vamis/contracts'
import type { SchemaObject } from '@maxid-open/vamis-core'
import SchemaControls from './SchemaControls.vue'
import { composePropertyContractPanel } from './property-contract'
import { EditorOpenNodeSourceKey } from './contract-readonly'

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 3; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 5; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function composeOtherBody(schema: SchemaObject, properties: ComponentPropertyContract[], labelPrefix: string) {
  const layout: SchemaObject[] = [
    {
      type: 'tabs',
      tabs: [
        {
          __editorId: 'properties',
          title: '属性',
          body: [{ type: 'collapse', __editorId: 'basic', title: '基本', body: [] }],
        },
      ],
    },
  ]
  const composed = composePropertyContractPanel(layout, properties, {
    type: String(schema.type),
    schema,
    translate: (key) => `${labelPrefix}:${key}`,
  })
  const tab = (composed.body[0].tabs as SchemaObject[])[0]
  const group = (tab.body as SchemaObject[]).find((item) => item.__editorId === 'other-properties')!
  return group.body as SchemaObject[]
}

function mountControls(
  nodes: SchemaObject[],
  model: SchemaObject,
  onPatch = vi.fn(),
  provideExtra?: (app: App) => void,
) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const app: App = createApp(
    defineComponent({
      setup() {
        return () =>
          h(SchemaControls, {
            nodes,
            value: model,
            onPatch: (name: string, value: unknown) => {
              onPatch(name, value)
            },
          })
      },
    }),
  )
  provideExtra?.(app)
  app.use(createPinia())
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return { el, app, onPatch }
}

describe('contract readonly property control in SchemaControls', () => {
  it('shows field label and readonly hint without writable name control or value stringification, and clearly disables source entry without callback', async () => {
    const model = reactive<SchemaObject>({
      type: 'button',
      label: '原标签',
      customBox: { nested: { secret: 'DO-NOT-STRINGIFY-9' }, list: [1, 2, 3] },
      autoObj: { shape: 'box' },
    })
    const snapshot = JSON.parse(JSON.stringify(model))
    const properties: ComponentPropertyContract[] = [
      { name: 'customBox', labelKey: 'Fixture.customBox', valueType: 'object', edit: 'custom' },
      { name: 'autoObj', labelKey: 'Fixture.autoObj', valueType: 'object', edit: 'auto' },
    ]
    const nodes = composeOtherBody(model, properties, '译')
    const { el, onPatch } = mountControls(nodes, model)
    await flush()

    expect(el.querySelectorAll('[data-contract-readonly]')).toHaveLength(2)
    expect(el.querySelector('[data-contract-readonly][data-field-name="customBox"]')).toBeTruthy()
    expect(el.querySelector('[data-contract-readonly][data-field-name="autoObj"]')).toBeTruthy()
    expect(el.textContent).toContain('译:Fixture.customBox')
    expect(el.textContent).toContain('译:Fixture.autoObj')
    expect(el.textContent).not.toContain('Fixture.customBox\n')
    const hintMatches = (el.textContent || '').match(/暂不支持可视化编辑/g) || []
    expect(hintMatches).toHaveLength(2)

    expect(el.querySelector('.vamis-form-item[data-name="customBox"]')).toBeNull()
    expect(el.querySelector('.vamis-form-item[data-name="autoObj"]')).toBeNull()
    for (const item of Array.from(el.querySelectorAll('[data-contract-readonly]'))) {
      expect(item.querySelector('input, textarea, select, [role="switch"]')).toBeNull()
      const sourceBtn = item.querySelector<HTMLButtonElement>('button[data-open-node-source]')
      expect(sourceBtn).toBeTruthy()
      expect(sourceBtn!.disabled).toBe(true)
      expect(sourceBtn!.getAttribute('data-source-entry')).toBe('unavailable')
      expect(sourceBtn!.textContent?.trim()).toBe('打开源码')
    }

    expect(model).toEqual(snapshot)
    expect(typeof model.customBox).toBe('object')
    expect(JSON.stringify(model)).not.toContain('object Object')
    expect(onPatch).not.toHaveBeenCalled()
  })

  it('enables source entry when EditorOpenNodeSourceKey is provided and calls it once on real click without patching schema', async () => {
    const model = reactive<SchemaObject>({
      type: 'button',
      customBox: { nested: { secret: 'STILL-OBJECT-31' } },
    })
    const snapshot = JSON.parse(JSON.stringify(model))
    const nodes = composeOtherBody(
      model,
      [{ name: 'customBox', labelKey: 'Fixture.customBox', valueType: 'object', edit: 'custom' }],
      '译',
    )
    const openSource = vi.fn()
    const { el, onPatch } = mountControls(nodes, model, vi.fn(), (app) => {
      app.provide(EditorOpenNodeSourceKey, openSource)
    })
    await flush()

    const item = el.querySelector<HTMLElement>('[data-contract-readonly][data-field-name="customBox"]')!
    const sourceBtn = item.querySelector<HTMLButtonElement>('button[data-open-node-source]')!
    expect(sourceBtn.disabled).toBe(false)
    expect(sourceBtn.getAttribute('data-source-entry')).toBe('available')

    sourceBtn.click()
    await flush()

    expect(openSource).toHaveBeenCalledTimes(1)
    expect(openSource).toHaveBeenCalledWith(undefined)
    expect(model).toEqual(snapshot)
    expect(typeof model.customBox).toBe('object')
    expect(onPatch).not.toHaveBeenCalled()
  })
})
