// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import type { SchemaObject } from '@maxid-open/vamis-core'
import EditorSourcePanel from './EditorSourcePanel.vue'
import type { NodeSourceFormat } from './node-source'

const mocks = vi.hoisted(() => ({
  editors: [] as Array<{ props: Record<string, any>; change: (text: string) => void }>,
  mountCount: 0,
}))

vi.mock('@maxid-open/vamis-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@maxid-open/vamis-core')>()
  const { defineComponent, h } = await import('vue')
  return {
    ...actual,
    VamisRoot: defineComponent({
      setup(_props, { slots }) {
        return () => h('div', { class: 'mock-vamis-root' }, slots.default?.())
      },
    }),
  }
})

vi.mock('@maxid-open/vamis', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    Editor: defineComponent({
      name: 'MockVamisEditor',
      props: { schema: { type: Object, required: true }, disabled: Boolean },
      setup(props, { emit }) {
        mocks.mountCount += 1
        const entry = { props, change: (text: string) => emit('change', text) }
        mocks.editors.push(entry)
        return () =>
          h('div', {
            class: 'mock-editor',
            'data-language': props.schema.language,
            'data-value': props.schema.value,
          })
      },
    }),
  }
})

let app: App | null = null
let host: HTMLElement | null = null

beforeEach(() => {
  vi.useFakeTimers()
  mocks.editors.length = 0
  mocks.mountCount = 0
})

afterEach(() => {
  app?.unmount()
  app = null
  host?.remove()
  host = null
  vi.useRealTimers()
})

function mountPanel(initial?: SchemaObject) {
  const state = reactive({
    schema: initial || {
      type: 'button',
      label: '按钮甲',
      id: 'biz-1',
      $$id: 'internal-root',
      __editorPath: 'body.0',
    },
    identity: String((initial as SchemaObject)?.$$id || 'internal-root'),
    format: 'yaml' as NodeSourceFormat,
    patches: [] as Array<{ value: SchemaObject; identity: string }>,
    errors: [] as string[],
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  app = createApp({
    setup() {
      return () =>
        h(EditorSourcePanel, {
          schema: state.schema,
          identity: state.identity,
          format: state.format,
          'onUpdate:format': (format: NodeSourceFormat) => {
            state.format = format
          },
          onPatch: (value: SchemaObject, identity: string) => {
            state.patches.push({ value, identity })
          },
          onError: (message: string) => {
            state.errors.push(message)
          },
        })
    },
  })
  app.mount(host)
  return state
}

function activeEditorEl(): HTMLElement {
  return document.querySelector('.mock-editor') as HTMLElement
}

function activeMockInstance() {
  return mocks.editors.at(-1)!
}

async function clickTab(format: NodeSourceFormat) {
  const tab = document.querySelector(`[data-source-tab="${format}"]`) as HTMLElement
  tab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
  await nextTick()
  await nextTick()
}

describe('EditorSourcePanel YAML/JSON dual-tab local node editor', () => {
  it('defaults to YAML, uses yaml/json Monaco languages and syncs valid edits both ways', async () => {
    const state = mountPanel()
    await nextTick()
    expect(document.querySelector('[data-source-tab="yaml"]')?.getAttribute('data-state')).toBe('active')
    expect(activeEditorEl().getAttribute('data-language')).toBe('yaml')
    expect(activeEditorEl().getAttribute('data-value')).toContain('label: 按钮甲')
    expect(activeEditorEl().getAttribute('data-value')).not.toContain('$$id')
    expect(activeEditorEl().getAttribute('data-value')).not.toContain('__editor')

    const mountsBeforeTyping = mocks.mountCount
    activeMockInstance().change('type: button\nlabel: YAML实时改\n')
    expect(mocks.mountCount).toBe(mountsBeforeTyping)
    vi.advanceTimersByTime(320)
    await nextTick()
    expect(mocks.mountCount).toBe(mountsBeforeTyping)
    expect(state.patches).toHaveLength(1)
    expect(state.patches[0].value.label).toBe('YAML实时改')
    expect(state.patches[0].value.$$id).toBe('internal-root')
    expect(state.schema.label).toBe('按钮甲')

    const undoBeforeTab = state.patches.length
    await clickTab('json')
    expect(document.querySelector('[data-source-tab="json"]')?.getAttribute('data-state')).toBe('active')
    expect(activeEditorEl().getAttribute('data-language')).toBe('json')
    expect(JSON.parse(activeEditorEl().getAttribute('data-value')!).label).toBe('YAML实时改')
    expect(state.patches).toHaveLength(undoBeforeTab)

    activeMockInstance().change('{"type":"button","label":"JSON同步回YAML","$$id":"spoof"}')
    vi.advanceTimersByTime(320)
    await nextTick()
    expect(state.patches).toHaveLength(2)
    expect(activeEditorEl().getAttribute('data-value')).not.toContain('spoof')
    await clickTab('yaml')
    expect(activeEditorEl().getAttribute('data-language')).toBe('yaml')
    expect(activeEditorEl().getAttribute('data-value')).toContain('label: JSON同步回YAML')
    expect(activeEditorEl().getAttribute('data-value')).not.toContain('$$')
  })

  it('keeps last valid value on invalid YAML and syncs both formats on external undo or selection change', async () => {
    const state = mountPanel()
    await nextTick()
    activeMockInstance().change('type: [unclosed\n')
    vi.advanceTimersByTime(320)
    await nextTick()
    expect(state.patches).toHaveLength(0)
    expect(state.errors.at(-1)).toContain('YAML 解析失败')

    await clickTab('json')
    expect(JSON.parse(activeEditorEl().getAttribute('data-value')!).label).toBe('按钮甲')
    expect(state.patches).toHaveLength(0)

    state.schema = { type: 'button', label: '撤销后的值', $$id: 'internal-root', __editorPath: 'body.0' }
    await nextTick()
    expect(state.errors.at(-1)).toBe('')
    expect(JSON.parse(activeEditorEl().getAttribute('data-value')!).label).toBe('撤销后的值')
    await clickTab('yaml')
    expect(activeEditorEl().getAttribute('data-value')).toContain('label: 撤销后的值')
    expect(activeEditorEl().getAttribute('data-value')).not.toContain('__editor')

    state.schema = { type: 'button', label: '第二个节点', $$id: 'internal-2' }
    state.identity = 'internal-2'
    await nextTick()
    expect(activeEditorEl().getAttribute('data-value')).toContain('label: 第二个节点')
  })
})
