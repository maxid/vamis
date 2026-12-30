// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import {
  getByPath,
  registerRenderer,
  setByPathCopy,
  useData,
  useValueHost,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import Collapse from '../../vamis/src/renderers/Collapse.vue'
import Switch from '../../vamis/src/renderers/form/Switch.vue'
import InputText from '../../vamis/src/renderers/form/InputText.vue'
import Textarea from '../../vamis/src/renderers/form/Textarea.vue'
import SchemaControls from './SchemaControls.vue'
import {
  buildPanelData,
  collectPanelFields,
  convertPanelWriteValue,
  normalizePanelNodes,
} from './panel-data'

registerRenderer({ type: 'collapse', name: 'Collapse', component: Collapse })
registerRenderer({ type: 'switch', name: 'Switch', isFormItem: true, component: Switch })
registerRenderer({ type: 'input-text', name: 'InputText', isFormItem: true, component: InputText })
registerRenderer({ type: 'textarea', name: 'Textarea', isFormItem: true, component: Textarea })

registerRenderer({
  type: 'event-editor',
  name: 'TestEventEditor',
  component: defineComponent({
    props: { schema: { type: Object, required: true } },
    setup(props) {
      const data = useData()
      const host = useValueHost()
      return () => {
        const name = String(props.schema.name || 'onEvent')
        const raw = getByPath(data.value, name)
        return h('div', { class: 'test-event-editor', 'data-value-type': typeof raw }, [
          h('span', { class: 'test-event-raw' }, JSON.stringify(raw ?? null)),
          h(
            'button',
            {
              type: 'button',
              class: 'test-event-write',
              onClick: () => host?.setValue(name, { click: { actions: [{ actionType: 'toast' }] } }),
            },
            'change',
          ),
        ])
      }
    },
  }),
})

interface Mounted {
  el: HTMLElement
  patches: Array<[string, unknown]>
  state: { nodes: SchemaObject[]; value: SchemaObject; readonly: boolean; identity?: string }
  setValue: (value: SchemaObject) => Promise<void>
  unmount: () => void
}

const cleanups: Array<() => void> = []

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
})

function applyPatch(schema: SchemaObject, field: string, value: unknown): SchemaObject {
  if (field.includes('.') || field.includes('[')) return setByPathCopy(schema, field, value) as SchemaObject
  const next = { ...schema }
  if (value === undefined) delete next[field]
  else next[field] = value
  return next
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function mountControls(initial: {
  nodes: SchemaObject[]
  value?: SchemaObject
  readonly?: boolean
  identity?: string
}): Mounted {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const patches: Array<[string, unknown]> = []
  const state = reactive({
    nodes: initial.nodes,
    value: initial.value ?? {},
    readonly: initial.readonly ?? false,
    identity: initial.identity,
  })
  const app: App = createApp({
    render() {
      return h(SchemaControls, {
        nodes: state.nodes,
        value: state.value,
        readonly: state.readonly,
        identity: state.identity,
        onPatch: (field: string, value: unknown) => {
          patches.push([field, value])
          state.value = applyPatch(state.value, field, value)
        },
      })
    },
  })
  app.mount(el)
  const cleanup = () => {
    app.unmount()
    el.remove()
  }
  cleanups.push(cleanup)
  return {
    el,
    patches,
    state,
    async setValue(value: SchemaObject) {
      state.value = value
      await flush()
    },
    unmount: cleanup,
  }
}

function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value)
}

async function typeText(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  setNativeValue(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

function fieldInput(root: HTMLElement, name: string, selector = 'input, textarea'): HTMLInputElement {
  const item = root.querySelector(`[data-name="${name}"]`)
  expect(item, `form item ${name}`).toBeTruthy()
  const input = item!.querySelector(selector)
  expect(input, `input for ${name}`).toBeTruthy()
  return input as HTMLInputElement
}

const group = (title: string, body: SchemaObject[]): SchemaObject => ({
  type: 'collapse',
  title,
  collapsed: false,
  expandIconPosition: 'right',
  body,
})

describe('SchemaControls pure helpers', () => {
  it('collects only real field names across nested containers without tab descriptors or event-editor', () => {
    const nodes: SchemaObject[] = [
      {
        type: 'tabs',
        tabs: [
          {
            title: '属性',
            name: 'tabDescriptorName',
            body: [
              group('基本', [
                { type: 'input-text', name: 'title' },
                {
                  type: 'group',
                  body: [
                    {
                      type: 'form',
                      body: [{ type: 'switch', name: 'enabled', value: true }],
                    },
                  ],
                },
                {
                  type: 'steps',
                  steps: [{ title: 'S1', body: [{ type: 'select', name: 'deepSelect' }] }],
                },
                { type: 'event-editor', name: 'onEvent' },
              ]),
            ],
          },
        ],
      },
    ]
    const fields = collectPanelFields(nodes)
    expect([...fields.keys()].sort()).toEqual(['deepSelect', 'enabled', 'title'].sort())
    expect(fields.has('tabDescriptorName')).toBe(false)
    expect(fields.has('onEvent')).toBe(false)
  })

  it('normalizes json to textarea, defaults mode horizontal and leaves input untouched', () => {
    const source: SchemaObject[] = [
      group('G', [{ type: 'json', name: 'rules' }, { type: 'event-editor', name: 'onEvent' }]),
    ]
    const snapshot = JSON.stringify(source)
    const normalized = normalizePanelNodes(source, true) as SchemaObject[]
    const inner = (normalized[0].body as SchemaObject[])[0]
    expect(inner.type).toBe('textarea')
    expect(inner.__editorJson).toBe(true)
    expect(inner.mode).toBe('horizontal')
    expect(inner.disabled).toBe(true)
    const eventNode = (normalized[0].body as SchemaObject[])[1]
    expect(eventNode.mode).toBeUndefined()
    expect(JSON.stringify(source)).toBe(snapshot)
  })

  it('keeps switch false and arrays/objects against node.value defaults in buildPanelData', () => {
    const fields = collectPanelFields([
      group('G', [
        { type: 'switch', name: 'flag', value: true },
        { type: 'select', name: 'tags', value: ['default'] },
        { type: 'json', name: 'rules' },
      ]),
    ])
    const value: SchemaObject = { flag: false, tags: ['a', 'b'], rules: { x: 1 } }
    const data = buildPanelData(fields, value)
    expect(data.flag).toBe(false)
    expect(data.tags).toEqual(['a', 'b'])
    expect(data.rules).toBe(JSON.stringify({ x: 1 }, null, 2))
    expect(value).toEqual({ flag: false, tags: ['a', 'b'], rules: { x: 1 } })
    expect(buildPanelData(fields, {}).flag).toBe(true)
  })

  it('converts writes for JSON, empty values and pipes with data argument', () => {
    const jsonNode = { type: 'json', name: 'rules', __editorJson: true }
    expect(convertPanelWriteValue(jsonNode, '{invalid')).toEqual({ ok: false })
    expect(convertPanelWriteValue(jsonNode, '  ')).toEqual({ ok: true, value: undefined })
    expect(convertPanelWriteValue(jsonNode, '{"a":1}')).toEqual({ ok: true, value: { a: 1 } })
    expect(convertPanelWriteValue(jsonNode, '[1,2]')).toEqual({ ok: true, value: [1, 2] })
    expect(convertPanelWriteValue(jsonNode, '42')).toEqual({ ok: true, value: 42 })
    expect(convertPanelWriteValue(jsonNode, 'true')).toEqual({ ok: true, value: true })
    expect(convertPanelWriteValue(jsonNode, '"str"')).toEqual({ ok: true, value: 'str' })

    const data: SchemaObject = { title: 'd' }
    const pipeOut = vi.fn((value: unknown, d?: SchemaObject) => `${String(value)}|${d?.title}`)
    expect(convertPanelWriteValue({ name: 'x', pipeOut }, '', data)).toEqual({ ok: true, value: '|d' })
    expect(pipeOut).toHaveBeenCalledWith('', data)
    expect(convertPanelWriteValue({ name: 'n', type: 'input-number' }, NaN)).toEqual({ ok: true, value: undefined })
    expect(convertPanelWriteValue({ name: 's', type: 'switch' }, false)).toEqual({ ok: true, value: false })
  })

  it('keeps empty string only for explicitly marked contract fields and runs pipeOut once before keeping', () => {
    const plain = convertPanelWriteValue({ type: 'input-text', name: 'title' }, '')
    expect(plain).toEqual({ ok: true, value: undefined })

    const pipeOut = vi.fn(() => '')
    const marked = convertPanelWriteValue(
      { type: 'input-text', name: 'label', __editorKeepEmptyString: true, pipeOut },
      '',
      { label: '旧值' },
    )
    expect(pipeOut).toHaveBeenCalledTimes(1)
    expect(marked).toEqual({ ok: true, value: '' })
  })
})

describe('SchemaControls mounted', () => {
  it('does not overwrite switch false with node default after write and keeps false unselected', async () => {
    const m = mountControls({
      nodes: [group('基本', [{ type: 'switch', name: 'canAccessSuperData', label: '自动填充', value: true }])],
      value: {},
    })
    await flush()
    const input = m.el.querySelector('.vamis-switch__input') as HTMLInputElement
    expect(input.checked).toBe(true)

    input.checked = false
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flush()

    expect(m.patches).toContainEqual(['canAccessSuperData', false])
    expect(m.state.value.canAccessSuperData).toBe(false)
    const after = m.el.querySelector('.vamis-switch__input') as HTMLInputElement
    expect(after.checked).toBe(false)

    await m.setValue({ canAccessSuperData: true })
    expect((m.el.querySelector('.vamis-switch__input') as HTMLInputElement).checked).toBe(true)
    await m.setValue({ canAccessSuperData: false })
    expect((m.el.querySelector('.vamis-switch__input') as HTMLInputElement).checked).toBe(false)
  })

  it('writes nested paths and cleans empty strings on nested style fields', async () => {
    const m = mountControls({
      nodes: [group('基本样式', [{ type: 'input-text', name: 'style.width', label: '宽度' }])],
      value: { style: { width: '120px' } },
    })
    await flush()
    const input = fieldInput(m.el, 'style.width')
    expect(input.value).toBe('120px')

    await typeText(input, '240px')
    expect(m.patches.at(-1)).toEqual(['style.width', '240px'])
    expect(getByPath(m.state.value, 'style.width')).toBe('240px')

    await typeText(input, '')
    expect(m.patches.at(-1)).toEqual(['style.width', undefined])
    expect(fieldInput(m.el, 'style.width').value).toBe('')
  })

  it('parses JSON writes, ignores invalid JSON and clears blank JSON with undefined', async () => {
    const m = mountControls({
      nodes: [group('组合校验', [{ type: 'json', name: 'rules', label: '校验规则' }])],
      value: { rules: [{ rule: 'required' }] },
    })
    await flush()
    const textarea = m.el.querySelector('.vamis-textarea-control__native') as HTMLTextAreaElement
    expect(textarea).toBeTruthy()
    expect(textarea.value).toBe(JSON.stringify([{ rule: 'required' }], null, 2))

    await typeText(textarea, '{bad')
    expect(m.patches).toEqual([])
    expect(m.state.value.rules).toEqual([{ rule: 'required' }])

    await typeText(textarea, '{"type":"string"}')
    expect(m.patches.at(-1)).toEqual(['rules', { type: 'string' }])

    await typeText(m.el.querySelector('.vamis-textarea-control__native') as HTMLTextAreaElement, '7')
    expect(m.patches.at(-1)).toEqual(['rules', 7])

    await typeText(m.el.querySelector('.vamis-textarea-control__native') as HTMLTextAreaElement, '   ')
    expect(m.patches.at(-1)).toEqual(['rules', undefined])
  })

  it('reflects external value updates (undo) and hiddenOn immediately without stale copies or placeholders', async () => {
    const m = mountControls({
      nodes: [
        group('基本', [
          { type: 'input-text', name: 'title', label: '标题' },
          { type: 'input-text', name: 'secret', label: '秘密', hiddenOn: 'flag' },
        ]),
      ],
      value: { title: '初稿', flag: true },
    })
    await flush()
    expect(fieldInput(m.el, 'title').value).toBe('初稿')
    expect(m.el.querySelector('[data-name="secret"]')).toBeNull()

    await m.setValue({ title: '撤销后', flag: false })
    expect(fieldInput(m.el, 'title').value).toBe('撤销后')
    expect(fieldInput(m.el, 'secret').value).toBe('')

    await m.setValue({ title: '重做后', flag: true })
    expect(fieldInput(m.el, 'title').value).toBe('重做后')
    expect(m.el.querySelector('[data-name="secret"]')).toBeNull()
  })

  it('runs pipeIn / pipeOut exactly once with data and leaves event-editor data alone', async () => {
    const pipeIn = vi.fn((value: unknown, data: SchemaObject) =>
      Array.isArray(value) ? value.join(',') : String(value ?? ''),
    )
    const pipeOut = vi.fn((value: unknown, data: SchemaObject) => ({
      text: String(value),
      sourceTitle: data.title,
    }))
    const m = mountControls({
      nodes: [
        group('G', [
          { type: 'input-text', name: 'items', label: '项', pipeIn, pipeOut },
          { type: 'event-editor', name: 'onEvent', label: '事件' },
        ]),
      ],
      value: { title: 'demo', items: ['a', 'b'], onEvent: { click: { actions: [] } } },
    })
    await flush()
    const input = fieldInput(m.el, 'items')
    expect(input.value).toBe('a,b')
    expect(pipeIn).toHaveBeenCalledTimes(1)
    expect(pipeIn.mock.calls[0]?.[1]).toMatchObject({ title: 'demo' })

    await typeText(input, 'x,y')
    expect(pipeOut).toHaveBeenCalledTimes(1)
    expect(m.patches.at(-1)).toEqual(['items', { text: 'x,y', sourceTitle: 'demo' }])

    const rawSpan = m.el.querySelector('.test-event-raw') as HTMLElement
    expect(JSON.parse(rawSpan.textContent || 'null')).toEqual(m.state.value.onEvent)

    const button = m.el.querySelector('.test-event-write') as HTMLButtonElement
    button.click()
    await flush()
    expect(m.patches.at(-1)).toEqual([
      'onEvent',
      { click: { actions: [{ actionType: 'toast' }] } },
    ])
  })

  it('does not emit patches when readonly', async () => {
    const m = mountControls({
      nodes: [
        group('G', [
          { type: 'input-text', name: 'title', label: '标题' },
          { type: 'switch', name: 'flag', label: '开关' },
          { type: 'event-editor', name: 'onEvent', label: '事件' },
        ]),
      ],
      value: { title: '只读', flag: false },
      readonly: true,
    })
    await flush()
    expect(fieldInput(m.el, 'title').disabled).toBe(true)
    expect(fieldInput(m.el, 'flag').disabled).toBe(true)

    await typeText(fieldInput(m.el, 'title'), '试图修改')
    ;(m.el.querySelector('.test-event-write') as HTMLButtonElement).click()
    await flush()
    expect(m.patches).toEqual([])
    expect(m.state.value.title).toBe('只读')
  })

  it('keeps keys stable across value changes while refreshing panel data', async () => {
    const m = mountControls({
      nodes: [group('G', [{ type: 'input-text', name: 'title' }])],
      value: { title: '一' },
      identity: 'node-1',
    })
    await flush()
    const nodeBefore = fieldInput(m.el, 'title')
    await m.setValue({ title: '二' })
    expect(fieldInput(m.el, 'title')).toBe(nodeBefore)
    expect(nodeBefore.value).toBe('二')
  })
})
