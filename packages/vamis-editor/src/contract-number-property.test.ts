// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import type { ComponentPropertyContract } from '@maxid-open/vamis/contracts'
import Collapse from '../../vamis/src/renderers/Collapse.vue'
import InputNumber from '../../vamis/src/renderers/form/InputNumber.vue'
import SchemaControls from './SchemaControls.vue'
import { composePropertyContractPanel, propertyControlForContract } from './property-contract'
import { BasePlugin } from './plugin'
import type { EditorManager } from './manager'
import VamisEditor from './VamisEditor.vue'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

const NUMBER_PROBE_TYPE = 'number-contract-probe'

registerRenderer({ type: 'collapse', name: 'Collapse', component: Collapse })
registerRenderer({ type: 'input-number', name: 'InputNumber', isFormItem: true, component: InputNumber })
registerRenderer({
  type: NUMBER_PROBE_TYPE,
  name: 'NumberContractProbe',
  component: defineComponent({
    props: { schema: { type: Object, required: true } },
    setup(props) {
      return () => h('div', { class: 'number-probe-canvas', 'data-amount': String(props.schema.amount ?? '') })
    },
  }),
})

const translate = (key: string) => `译:${key}`

function numProp(overrides: Partial<ComponentPropertyContract> = {}): ComponentPropertyContract {
  return { name: 'amount', labelKey: 'Fixture.amount', valueType: 'number', edit: 'auto', ...overrides }
}

describe('G1 number property auto adapter', () => {
  it('maps top-level number auto to input-number with clear-on-empty and defaultValue hint and respects current value gates', () => {
    const plain = propertyControlForContract(numProp(), translate)!
    expect(plain).toBeTruthy()
    expect(plain).toMatchObject({
      type: 'input-number',
      name: 'amount',
      label: '译:Fixture.amount',
      clearValueOnEmpty: true,
      __editorLabelKey: 'Fixture.amount',
      __editorContractField: 'amount',
    })
    expect(plain.value).toBeUndefined()
    expect(plain.__editorKeepEmptyString).toBeUndefined()

    expect(propertyControlForContract(numProp({ defaultValue: 0 }), translate)!.value).toBe(0)
    expect(propertyControlForContract(numProp({ defaultValue: -2.5 }), translate)!.value).toBe(-2.5)

    for (const value of [undefined, 0, -7, 3.25]) {
      expect(propertyControlForContract(numProp(), translate, value)).not.toBeNull()
    }
    expect(propertyControlForContract(numProp({ name: 'style.amount' }), translate, 1)).toBeNull()
    expect(propertyControlForContract(numProp({ edit: 'custom' }), translate, 1)).toBeNull()

    const layout: SchemaObject[] = [
      { type: 'tabs', tabs: [{ __editorId: 'properties', title: '属性', body: [] }] },
    ]
    const composed = composePropertyContractPanel(layout, [numProp()], {
      type: 'number-probe',
      schema: { type: 'number-probe', amount: -1.5 },
      translate,
    })
    const fields: SchemaObject[] = []
    const walk = (nodes: unknown) => {
      if (!Array.isArray(nodes)) return
      for (const node of nodes as SchemaObject[]) {
        fields.push(node)
        walk(node.body)
        if (Array.isArray(node.tabs)) for (const tab of node.tabs as SchemaObject[]) walk(tab.body)
      }
    }
    walk(composed.body)
    const amountNodes = fields.filter((n) => n.name === 'amount' || n.fieldName === 'amount')
    expect(amountNodes).toHaveLength(1)
    expect(amountNodes[0]).toMatchObject({ type: 'input-number', name: 'amount', __editorContractAuto: true })
  })

  it('routes NaN/Infinity/string/boolean current numbers and object/array/schema auto mistakes to readonly without stringifying', () => {
    const layout: SchemaObject[] = [
      { type: 'tabs', tabs: [{ __editorId: 'properties', title: '属性', body: [] }] },
    ]
    const props: ComponentPropertyContract[] = [
      numProp({ name: 'nanNum' }),
      numProp({ name: 'infNum' }),
      numProp({ name: 'strNum' }),
      numProp({ name: 'boolNum' }),
      numProp({ name: 'nullNum' }),
      { name: 'objAuto', labelKey: 'Fixture.obj', valueType: 'object', edit: 'auto' },
      { name: 'arrAuto', labelKey: 'Fixture.arr', valueType: 'array', edit: 'auto' },
      { name: 'schemaAuto', labelKey: 'Fixture.schema', valueType: 'schema', edit: 'auto' },
    ]
    const schema: SchemaObject = {
      type: 'number-probe',
      nanNum: Number.NaN,
      infNum: Number.POSITIVE_INFINITY,
      strNum: '12',
      boolNum: false,
      nullNum: null,
      objAuto: { secret: 'DO-NOT-STRINGIFY-NA' },
      arrAuto: [1, 2],
      schemaAuto: { type: 'button', label: 'inner' },
    }
    const composed = composePropertyContractPanel(layout, props, { type: 'number-probe', schema, translate })
    expect(composed.diagnostics).toEqual([])
    const tab = (composed.body[0].tabs as SchemaObject[])[0]
    const group = (tab.body as SchemaObject[]).find((node) => node.__editorId === 'other-properties')!
    const body = group.body as SchemaObject[]
    expect(body).toHaveLength(props.length)
    for (const node of body) {
      expect(node.type).toBe('contract-property-readonly')
      expect(node.panelCustomControl).toBe(true)
      expect('name' in node).toBe(false)
      expect(typeof node.fieldName).toBe('string')
    }
    expect(JSON.stringify(group)).not.toContain('DO-NOT-STRINGIFY-NA')
    expect(typeof schema.objAuto).toBe('object')
    expect(Number.isNaN(schema.nanNum)).toBe(true)
  })
})

const domCleanups: Array<() => void> = []
afterEach(async () => {
  while (domCleanups.length) domCleanups.pop()?.()
  for (let i = 0; i < 3; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flushDom() {
  for (let i = 0; i < 6; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 3; i += 1) await nextTick()
}

function applyNumberPatch(schema: SchemaObject, field: string, value: unknown): SchemaObject {
  const next = { ...schema }
  if (value === undefined) delete next[field]
  else next[field] = value
  return next
}

async function typeNativeInput(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flushDom()
}

describe('G1 number auto control in real SchemaControls DOM', () => {
  it('shows defaultValue only as an unwritten hint, writes 0/negative/decimal, clears to undefined and shows readonly for bad current value', async () => {
    const props: ComponentPropertyContract[] = [
      numProp({ name: 'amount', defaultValue: 5 }),
      numProp({ name: 'plainNum' }),
      numProp({ name: 'badText' }),
    ]
    const layout: SchemaObject[] = [
      { type: 'tabs', tabs: [{ __editorId: 'properties', title: '属性', body: [] }] },
    ]
    const initial: SchemaObject = { type: 'number-probe', badText: 'not-a-number' }
    const composed = composePropertyContractPanel(layout, props, { type: 'number-probe', schema: initial, translate })
    const tab = (composed.body[0].tabs as SchemaObject[])[0]
    const group = (tab.body as SchemaObject[]).find((node) => node.__editorId === 'other-properties')!

    const state = reactive({ value: initial })
    const patches: Array<[string, unknown]> = []
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp({
      render: () =>
        h(SchemaControls, {
          nodes: [group],
          value: state.value,
          onPatch: (name: string, value: unknown) => {
            patches.push([name, value])
            state.value = applyNumberPatch(state.value, name, value)
          },
        }),
    })
    app.use(createPinia())
    app.mount(el)
    domCleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flushDom()

    const amountFormItem = el.querySelector('.vamis-form-item[data-name="amount"]')!
    expect(amountFormItem).toBeTruthy()
    const amountInput = amountFormItem.querySelector<HTMLInputElement>('input.vamis-number__native')!
    expect(amountInput).toBeTruthy()
    expect(Number(amountInput.value)).toBe(5)
    expect('amount' in state.value).toBe(false)
    expect(patches).toEqual([])

    expect(el.querySelector('[data-contract-readonly][data-field-name="badText"]')).toBeTruthy()
    expect(el.querySelector('.vamis-form-item[data-name="badText"]')).toBeNull()

    await typeNativeInput(amountInput, '0')
    expect(state.value.amount).toBe(0)
    expect('amount' in state.value).toBe(true)
    expect(patches.at(-1)).toEqual(['amount', 0])

    await typeNativeInput(amountInput, '-12')
    expect(state.value.amount).toBe(-12)
    expect(patches.at(-1)).toEqual(['amount', -12])

    await typeNativeInput(amountInput, '1.25')
    expect(state.value.amount).toBe(1.25)
    expect(patches.at(-1)).toEqual(['amount', 1.25])

    await typeNativeInput(amountInput, '')
    expect('amount' in state.value).toBe(false)
    expect(patches.at(-1)).toEqual(['amount', undefined])
  })

  it('writes/clears number values through VamisEditor input-number DOM with exact undo/redo and no defaultValue writes', async () => {
    class HostNumberFixturePlugin extends BasePlugin {
      rendererName = NUMBER_PROBE_TYPE
      name = '数字契约宿主夹具'
      contractPanelLayout = true
      properties: readonly ComponentPropertyContract[] = [
        numProp({ name: 'amount', defaultValue: 5 }),
        numProp({ name: 'zeroInit', defaultValue: 9 }),
        numProp({ name: 'badNum' }),
      ]
      panelBody: SchemaObject[] = [
        { type: 'tabs', tabs: [{ __editorId: 'properties', title: '属性', body: [] }] },
      ]
    }

    const onChange = vi.fn()
    const initial: SchemaObject = { type: NUMBER_PROBE_TYPE, zeroInit: 0, badNum: 'legacy-text' }
    const initialSnapshot = JSON.stringify(initial)
    const el = document.createElement('div')
    document.body.appendChild(el)
    let exposed: { manager: EditorManager } | null = null
    const app: App = createApp({
      render: () =>
        h(VamisEditor, {
          ref: (instance: unknown) => {
            exposed = instance as { manager: EditorManager } | null
          },
          value: initial,
          autoFocus: true,
          plugins: [HostNumberFixturePlugin],
          onChange,
        }),
    })
    app.use(createPinia())
    app.mount(el)
    domCleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flushDom()

    const m = exposed!.manager
    expect(m.activeNode?.type).toBe(NUMBER_PROBE_TYPE)
    expect('amount' in m.schema).toBe(false)
    expect(m.schema.zeroInit).toBe(0)
    expect(m.schema.badNum).toBe('legacy-text')
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
    expect(JSON.stringify(initial)).toBe(initialSnapshot)

    const rightPanel = el.querySelector<HTMLElement>('.vamis-editor-right-panel')!
    const numberInput = (name: string) => {
      const item = rightPanel.querySelector<HTMLElement>(`.vamis-form-item[data-name="${name}"]`)
      expect(item, `right panel form item ${name}`).toBeTruthy()
      return item!.querySelector<HTMLInputElement>('input.vamis-number__native')!
    }
    expect(Number(numberInput('amount').value)).toBe(5)
    expect(Number(numberInput('zeroInit').value)).toBe(0)
    expect(rightPanel.querySelector('[data-contract-readonly][data-field-name="badNum"]')).toBeTruthy()
    expect(rightPanel.querySelector('.vamis-form-item[data-name="badNum"]')).toBeNull()

    const amountInput = numberInput('amount')
    await typeNativeInput(amountInput, '0')
    expect(m.schema.amount).toBe(0)
    await typeNativeInput(amountInput, '-3')
    expect(m.schema.amount).toBe(-3)
    await typeNativeInput(amountInput, '4.125')
    expect(m.schema.amount).toBe(4.125)
    await typeNativeInput(amountInput, '')
    expect('amount' in m.schema).toBe(false)
    expect(m.schema.zeroInit).toBe(0)
    expect(m.schema.badNum).toBe('legacy-text')

    m.undo()
    await flushDom()
    expect(m.schema.amount).toBe(4.125)
    expect(Number(numberInput('amount').value)).toBe(4.125)
    m.undo()
    await flushDom()
    expect(m.schema.amount).toBe(-3)
    m.undo()
    await flushDom()
    expect(m.schema.amount).toBe(0)
    m.undo()
    await flushDom()
    expect('amount' in m.schema).toBe(false)
    expect(m.canUndo).toBe(false)

    m.redo()
    await flushDom()
    expect(m.schema.amount).toBe(0)
    m.redo()
    await flushDom()
    expect(m.schema.amount).toBe(-3)
    m.redo()
    await flushDom()
    expect(m.schema.amount).toBe(4.125)
    m.redo()
    await flushDom()
    expect('amount' in m.schema).toBe(false)
    expect(m.schema.zeroInit).toBe(0)
  })
})
