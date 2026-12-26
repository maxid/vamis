// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { VamisRoot } from '@maxid-open/vamis'
import type { SchemaObject } from '@maxid-open/vamis-core'
import type { EditorManager } from './manager'
import VamisEditor from './VamisEditor.vue'

interface FakeSession {
  el: HTMLElement
  getValue(): string
  setValue(v: string): void
  emitChange(text: string): void
  emitBlur(): void
  dispose(): void
}

const editorHarness = vi.hoisted(() => ({
  sessions: [] as FakeSession[],
  record(session: FakeSession) {
    this.sessions.push(session)
  },
}))

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: vi.fn(() => 'vamis-vs'),
  editorChrome: () => ({}),
  editorHeight: () => '100%',
  normalizeEditorValue: (value: unknown) => String(value ?? ''),
  registerCustomLang: () => undefined,
  syncEditorPlaceholder: () => undefined,
  syncOverflowHostTheme: () => undefined,
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(async (el: HTMLElement, opts: { value?: string }) => {
    let value = String(opts?.value ?? '')
    let changeCb: (() => void) | null = null
    let blurCb: (() => void) | null = null
    const editor = {
      getValue: () => value,
      setValue: (next: string) => {
        value = next
      },
      getModel: () => null,
      layout() {},
      fit() {},
      focus() {},
      updateOptions() {},
      onDidLayoutChange: () => ({ dispose() {} }),
      onDidChangeModelContent: (cb: () => void) => {
        changeCb = cb
        return { dispose() {} }
      },
      onDidBlurEditorText: (cb: () => void) => {
        blurCb = cb
        return { dispose() {} }
      },
      getLayoutInfo: () => ({ contentLeft: 0, contentWidth: 200, verticalScrollbarWidth: 0 }),
      getTopForLineNumber: () => 0,
      getOption: () => 12,
      getDomNode: () => null,
    }
    editorHarness.record({
      el,
      getValue: () => value,
      setValue: (v: string) => {
        value = v
      },
      emitChange: (text: string) => {
        value = text
        changeCb?.()
      },
      emitBlur: () => {
        blurCb?.()
      },
      dispose: () => undefined,
    })
    return {
      editor,
      monaco: {
        editor: {
          defineTheme() {},
          setTheme() {},
          setModelLanguage() {},
          EditorOption: { fontFamily: 1, fontSize: 2, lineHeight: 3 },
        },
      },
      dispose() {},
    }
  }),
  mountDiffEditor: vi.fn(),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  editorHarness.sessions.length = 0
  document.head.querySelectorAll('style[data-vamis-custom-style], style[id*="amis-"]').forEach((s) => s.remove())
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 10; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 5; i += 1) await nextTick()
}

async function switchRightTab(el: HTMLElement, id: 'appearance') {
  const candidates = id === 'appearance' ? ['外观', 'Appearance'] : ['属性', 'Properties']
  const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && candidates.includes(b.textContent?.trim() || ''),
  )
  expect(btn).toBeTruthy()
  btn!.click()
  await flush()
}

describe('Action custom style hover/active weights and CSS editor real writeback', () => {
  it('emits hover/active selectors guarded by :not(:disabled):not(.is-disabled) and distinct default/hover/active rules', async () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const schema: SchemaObject = {
      type: 'button',
      id: 'guard-style-btn',
      label: '守卫按钮',
      icon: 'fa fa-check',
      themeCss: {
        className: {
          'font-size:default': '14px',
          'font-size:hover': '18px',
          'font-size:active': '22px',
        },
        iconClassName: {
          'font-size:default': '12px',
          'font-size:hover': '16px',
        },
      },
    }
    const app: App = createApp({
      render: () => h(VamisRoot, { schema }),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => app.unmount())
    await flush()
    for (let i = 0; i < 5; i += 1) await flush()

    const stylesText = Array.from(document.querySelectorAll('style')).map((s) => s.textContent || '').join('\n')
    expect(stylesText).toMatch(/\.className-guard-style-btn(?::not\(:disabled\):not\(\.is-disabled\))?:hover/)
    expect(stylesText).toContain('.className-guard-style-btn:not(:disabled):not(.is-disabled):hover')
    expect(stylesText).toContain('.className-guard-style-btn:not(:disabled):not(.is-disabled):hover:active')
    expect(stylesText).toContain('.iconClassName-guard-style-btn:not(:disabled):not(.is-disabled):hover')
    expect(stylesText).toMatch(/\.className-guard-style-btn[^{]*\{[^}]*font-size:\s*14px !important;/)
    expect(stylesText).toMatch(/\.className-guard-style-btn[^{]*:hover[^{]*\{[^}]*font-size:\s*18px !important;/)
    expect(stylesText).toMatch(/\.className-guard-style-btn[^{]*:active[^{]*\{[^}]*font-size:\s*22px !important;/)
  })

  it('rewrites wrapperCustomStyle root and icon i blocks through real CssCodeEditor Monaco sessions preserving other selectors with undo/redo', async () => {
    const initial: SchemaObject = {
      type: 'button',
      id: 'css-edit-btn',
      label: 'CSS按钮',
      icon: 'fa fa-check',
      wrapperCustomStyle: {
        span: { color: 'rgb(10, 20, 30)' },
        customKeep: { opacity: '0.5' },
      },
    }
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
        }),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => app.unmount())
    await flush()

    await switchRightTab(el, 'appearance')
    const m = exposed!.manager

    const rootWrap = el.querySelector<HTMLElement>('.vamis-css-code-field[data-name="wrapperCustomStyle[root]"]')
    const iconWrap = el.querySelector<HTMLElement>('.vamis-css-code-field[data-name="wrapperCustomStyle[i]"]')
    expect(rootWrap).toBeTruthy()
    expect(iconWrap).toBeTruthy()

    const findSession = (host: HTMLElement) => {
      const session = [...editorHarness.sessions].reverse().find((s) => host.contains(s.el) || s.el === host || host.querySelector('[data-field="css-monaco"]') === s.el)
      expect(session, `monaco session for ${host.getAttribute('data-name')}`).toBeTruthy()
      return session!
    }

    const rootSession = findSession(rootWrap!)
    rootSession.emitChange('letter-spacing: 4px;')
    rootSession.emitBlur()
    await flush()

    expect(m.schema.wrapperCustomStyle).toMatchObject({
      root: { 'letter-spacing': '4px' },
      span: { color: 'rgb(10, 20, 30)' },
      customKeep: { opacity: '0.5' },
    })
    expect(m.canUndo).toBe(true)
    const afterRoot = JSON.stringify(m.schema.wrapperCustomStyle)

    const iconSession = findSession(iconWrap!)
    iconSession.emitChange('letter-spacing: 2px;')
    iconSession.emitBlur()
    await flush()
    expect(m.schema.wrapperCustomStyle).toMatchObject({
      root: { 'letter-spacing': '4px' },
      i: { 'letter-spacing': '2px' },
      span: { color: 'rgb(10, 20, 30)' },
    })

    m.undo()
    await flush()
    expect(JSON.stringify(m.schema.wrapperCustomStyle)).toBe(afterRoot)
    m.redo()
    await flush()
    expect(m.schema.wrapperCustomStyle).toMatchObject({
      root: { 'letter-spacing': '4px' },
      i: { 'letter-spacing': '2px' },
      span: { color: 'rgb(10, 20, 30)' },
      customKeep: { opacity: '0.5' },
    })
  })
})
