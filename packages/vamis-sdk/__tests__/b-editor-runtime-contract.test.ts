// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'
import { bEditorFakeSessions } from '../../vamis-editor/src/b-editor-code-highlight-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () =>
  (await import('../../vamis-editor/src/b-editor-code-highlight-fixtures')).bEditorCodeHighlightMock(),
)

const richMock = vi.hoisted(() => ({
  fail: false,
  calls: [] as any[],
  handles: [] as any[],
}))

vi.mock('../../vamis/src/renderers/form/rich-text-editor', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    createRichTextEditor: vi.fn(async (opts: any) => {
      if (richMock.fail) throw new Error('editor load failed')
      richMock.calls.push(opts)
      const handle = {
        value: opts.value,
        destroyed: false,
        setContent(value: string) {
          this.value = value
        },
        destroy() {
          this.destroyed = true
        },
        emitChange(value: string) {
          this.value = value
          opts.onChange(value)
        },
        emitFocus() {
          opts.onFocus?.()
        },
        emitBlur() {
          opts.onBlur?.()
        },
      }
      richMock.handles.push(handle)
      return handle
    }),
  }
})

interface Captured {
  tag: string
  type: string
  data: Record<string, any>
  nativeType?: string
}

const captured: Captured[] = []

registerAction('bEditorCapture', (action, ctx) => {
  const event = ctx.event
  const data = { ...((event?.data || {}) as Record<string, any>) }
  const nativeEvent = (event?.context as { nativeEvent?: { type?: string } } | undefined)?.nativeEvent
  captured.push({
    tag: String(action.tag || ''),
    type: String(event?.type || ''),
    data,
    ...(nativeEvent?.type ? { nativeType: String(nativeEvent.type) } : {}),
  })
})

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

afterEach(async () => {
  captured.length = 0
  richMock.fail = false
  richMock.calls.length = 0
  richMock.handles.length = 0
  bEditorFakeSessions.form.length = 0
  bEditorFakeSessions.diff.length = 0
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

async function waitFor(check: () => boolean, timeout = 5000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
  }
  throw new Error('waitFor timeout')
}

function mount(schema: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema as never)
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function hostEvents(tag: string) {
  return captured.filter((row) => row.tag === tag)
}

function dispatchMouse(node: Element | null | undefined, type: 'click' | 'mouseenter' | 'mouseleave') {
  if (!node) throw new Error(`event target missing: ${type}`)
  node.dispatchEvent(new MouseEvent(type, { bubbles: type === 'click', cancelable: true }))
}

describe('B-Editor runtime contract (events, payload and rich-text boundary)', () => {
  it('editor dispatches change/focus/blur and host mouse events once with contract payload', async () => {
    const { host, scoped } = mount({
      type: 'form',
      id: 'editor-rt-form',
      actions: [],
      data: { code: 'const a = 1' },
      body: [
        {
          type: 'editor',
          id: 'editor-rt',
          name: 'code',
          label: 'Code',
          value: 'const a = 1',
          onEvent: {
            change: { actions: [{ actionType: 'bEditorCapture', tag: 'change' }] },
            focus: { actions: [{ actionType: 'bEditorCapture', tag: 'focus' }] },
            blur: { actions: [{ actionType: 'bEditorCapture', tag: 'blur' }] },
            click: { actions: [{ actionType: 'bEditorCapture', tag: 'click' }] },
            mouseenter: { actions: [{ actionType: 'bEditorCapture', tag: 'mouseenter' }] },
            mouseleave: { actions: [{ actionType: 'bEditorCapture', tag: 'mouseleave' }] },
          },
        },
      ],
    })
    await flush()
    const session = bEditorFakeSessions.form.at(-1)!
    expect(session).toBeTruthy()

    session.type!('const b = 2')
    await waitFor(() => hostEvents('change').length === 1)
    await flush(3)
    const change = hostEvents('change')
    expect(change).toHaveLength(1)
    expect(change[0].type).toBe('change')
    expect(change[0].data.value).toBe('const b = 2')
    expect(change[0].data.code).toBe('const b = 2')
    expect(change[0].nativeType).toBeUndefined()
    const formData = (
      scoped.getComponentByName('editor-rt-form') as { getData?: () => Record<string, unknown> } | undefined
    )?.getData?.()
    expect(formData?.code).toBe('const a = 1')
    await waitFor(
      () =>
        (scoped.getComponentByName('editor-rt-form') as { getData?: () => Record<string, unknown> } | undefined)
          ?.getData?.().code === 'const b = 2',
    )

    session.focus!()
    await waitFor(() => hostEvents('focus').length === 1)
    await flush(2)
    expect(hostEvents('focus')).toHaveLength(1)
    expect(hostEvents('focus')[0].type).toBe('focus')
    expect(hostEvents('focus')[0].data.value).toBe('const b = 2')
    expect(hostEvents('focus')[0].data.code).toBe('const b = 2')
    expect(hostEvents('focus')[0].nativeType).toBeUndefined()

    session.blur!()
    await waitFor(() => hostEvents('blur').length === 1)
    await flush(2)
    expect(hostEvents('blur')).toHaveLength(1)
    expect(hostEvents('blur')[0].type).toBe('blur')
    expect(hostEvents('blur')[0].data.value).toBe('const b = 2')
    expect(hostEvents('blur')[0].data.code).toBe('const b = 2')

    const node = host.querySelector('.vamis-monaco')?.closest('.vamis-node')
    dispatchMouse(node, 'mouseenter')
    dispatchMouse(node, 'click')
    dispatchMouse(node, 'mouseleave')
    await waitFor(
      () => hostEvents('mouseenter').length === 1 && hostEvents('click').length === 1 && hostEvents('mouseleave').length === 1,
    )
    await flush(2)
    expect(hostEvents('mouseenter')).toHaveLength(1)
    expect(hostEvents('mouseenter')[0].nativeType).toBe('mouseenter')
    expect(hostEvents('click')).toHaveLength(1)
    expect(hostEvents('click')[0].nativeType).toBe('click')
    expect(hostEvents('mouseleave')).toHaveLength(1)
    expect(hostEvents('mouseleave')[0].nativeType).toBe('mouseleave')
  })

  it('diff-editor dispatches change/focus/blur and host mouse once, ignoring original-side edits', async () => {
    const { host, scoped } = mount({
      type: 'form',
      id: 'diff-rt-form',
      actions: [],
      data: { diff: 'hello' },
      body: [
        {
          type: 'diff-editor',
          id: 'diff-rt',
          name: 'diff',
          label: 'Diff',
          diffValue: 'original',
          value: 'hello',
          onEvent: {
            change: { actions: [{ actionType: 'bEditorCapture', tag: 'change' }] },
            focus: { actions: [{ actionType: 'bEditorCapture', tag: 'focus' }] },
            blur: { actions: [{ actionType: 'bEditorCapture', tag: 'blur' }] },
            click: { actions: [{ actionType: 'bEditorCapture', tag: 'click' }] },
            mouseenter: { actions: [{ actionType: 'bEditorCapture', tag: 'mouseenter' }] },
            mouseleave: { actions: [{ actionType: 'bEditorCapture', tag: 'mouseleave' }] },
          },
        },
      ],
    })
    await flush()
    const session = bEditorFakeSessions.diff.at(-1)!
    expect(session).toBeTruthy()

    session.type!('modified')
    await waitFor(() => hostEvents('change').length === 1)
    await flush(2)
    expect(hostEvents('change')).toHaveLength(1)
    expect(hostEvents('change')[0].type).toBe('change')
    expect(hostEvents('change')[0].data.value).toBe('modified')
    expect(hostEvents('change')[0].data.diff).toBe('modified')
    expect(hostEvents('change')[0].nativeType).toBeUndefined()
    const formData = (
      scoped.getComponentByName('diff-rt-form') as { getData?: () => Record<string, unknown> } | undefined
    )?.getData?.()
    expect(formData?.diff).toBe('hello')
    await waitFor(
      () =>
        (scoped.getComponentByName('diff-rt-form') as { getData?: () => Record<string, unknown> } | undefined)
          ?.getData?.().diff === 'modified',
    )

    session.typeOriginal!('left edit')
    await flush(4)
    expect(hostEvents('change')).toHaveLength(1)

    session.focus!()
    await waitFor(() => hostEvents('focus').length === 1)
    session.blur!()
    await waitFor(() => hostEvents('blur').length === 1)
    await flush(2)
    expect(hostEvents('focus')[0].data.value).toBe('modified')
    expect(hostEvents('focus')[0].data.diff).toBe('modified')
    expect(hostEvents('blur')[0].data.value).toBe('modified')
    expect(hostEvents('blur')[0].data.diff).toBe('modified')

    const node = host.querySelector('.vamis-monaco')?.closest('.vamis-node')
    dispatchMouse(node, 'mouseenter')
    dispatchMouse(node, 'click')
    dispatchMouse(node, 'mouseleave')
    await waitFor(
      () => hostEvents('mouseenter').length === 1 && hostEvents('click').length === 1 && hostEvents('mouseleave').length === 1,
    )
    expect(hostEvents('click')[0].nativeType).toBe('click')
  })

  it('input-rich-text renders real editor host, dispatches change with value payload and host mouse events once', async () => {
    const { host, scoped } = mount({
      type: 'form',
      id: 'rich-rt-form',
      actions: [],
      data: { rich: '<p>old</p>' },
      body: [
        {
          type: 'input-rich-text',
          id: 'rich-rt',
          name: 'rich',
          label: 'Rich',
          placeholder: '输入 HTML',
          value: '<p>old</p>',
          onEvent: {
            change: { actions: [{ actionType: 'bEditorCapture', tag: 'change' }] },
            focus: { actions: [{ actionType: 'bEditorCapture', tag: 'focus' }] },
            blur: { actions: [{ actionType: 'bEditorCapture', tag: 'blur' }] },
            click: { actions: [{ actionType: 'bEditorCapture', tag: 'click' }] },
            mouseenter: { actions: [{ actionType: 'bEditorCapture', tag: 'mouseenter' }] },
            mouseleave: { actions: [{ actionType: 'bEditorCapture', tag: 'mouseleave' }] },
          },
        },
      ],
    })
    await waitFor(() => richMock.handles.length === 1)
    expect(richMock.calls[0].vendor).toBe('tinymce')
    expect(richMock.calls[0].placeholder).toBe('输入 HTML')
    expect(richMock.calls[0].value).toBe('<p>old</p>')
    expect(host.querySelector('.vamis-rich-text-control .vamis-rich-text')).toBeTruthy()
    expect(host.querySelector('.vamis-rich-text__loading')).toBeNull()
    expect(host.textContent).toContain('Rich')

    richMock.handles[0].emitFocus()
    await flush(3)
    expect(host.querySelector('.vamis-rich-text-control')?.classList.contains('is-focused')).toBe(true)
    richMock.handles[0].emitBlur()
    await flush(3)
    expect(host.querySelector('.vamis-rich-text-control')?.classList.contains('is-focused')).toBe(false)
    expect(hostEvents('focus')).toHaveLength(0)
    expect(hostEvents('blur')).toHaveLength(0)

    richMock.handles[0].emitChange('<p>new</p>')
    await waitFor(
      () =>
        (scoped.getComponentByName('rich-rt-form') as { getData?: () => Record<string, unknown> } | undefined)
          ?.getData?.().rich === '<p>new</p>',
    )
    expect(hostEvents('change')).toHaveLength(1)
    expect(hostEvents('change')[0].data.value).toBe('<p>new</p>')
    expect(hostEvents('change')[0].data.rich).toBe('<p>new</p>')
    expect(hostEvents('change')[0].nativeType).toBeUndefined()

    const node = host.querySelector('.vamis-rich-text-control')?.closest('.vamis-node')
    dispatchMouse(node, 'mouseenter')
    dispatchMouse(node, 'click')
    dispatchMouse(node, 'mouseleave')
    await waitFor(
      () => hostEvents('mouseenter').length === 1 && hostEvents('click').length === 1 && hostEvents('mouseleave').length === 1,
    )
    expect(hostEvents('mouseenter')[0].nativeType).toBe('mouseenter')
    expect(hostEvents('click')[0].nativeType).toBe('click')
    expect(hostEvents('mouseleave')[0].nativeType).toBe('mouseleave')
    expect(hostEvents('click')).toHaveLength(1)
  })
})
