// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { resetToasts, useToastState, type SchemaObject } from '@maxid-open/vamis-core'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => {
  const normalizeEditorValue = (value: unknown) => (typeof value === 'string' ? value : String(value ?? ''))
  return {
    mountCodeEditor: vi.fn(),
    mountDiffEditor: vi.fn(),
    editorHeight: () => '220px',
    normalizeEditorValue,
    syncEditorPlaceholder: vi.fn(),
    syncOverflowHostTheme: vi.fn(),
    applyEditorTheme: vi.fn(),
    mountFormEditor: vi.fn(async (el: HTMLElement, opts: { value?: string }) => {
      const textarea = document.createElement('textarea')
      textarea.setAttribute('data-fake-source-editor', '')
      textarea.value = normalizeEditorValue(opts?.value)
      el.appendChild(textarea)
      const listeners = new Set<() => void>()
      textarea.addEventListener('input', () => {
        for (const fn of [...listeners]) fn()
      })
      return {
        monaco: { editor: { setModelLanguage() {} } },
        editor: {
          getValue: () => textarea.value,
          setValue: (next: string) => {
            textarea.value = next
          },
          getModel: () => ({ getValue: () => textarea.value }),
          updateOptions() {},
          layout() {},
          onDidLayoutChange: () => ({ dispose() {} }),
          onDidChangeModelContent: (fn: () => void) => {
            listeners.add(fn)
            return { dispose: () => listeners.delete(fn) }
          },
          onDidFocusEditorWidget: () => ({ dispose() {} }),
          onDidBlurEditorWidget: () => ({ dispose() {} }),
        },
        dispose() {
          textarea.remove()
        },
      }
    }),
  }
})

import VamisEditor from './VamisEditor.vue'
import type { EditorManager } from './manager'
import type { EditorProps } from './types'

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  resetToasts()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 3; i += 1) await nextTick()
}

function rightTabs(el: HTMLElement): HTMLButtonElement[] {
  return Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel > div.grid button.border-b-2'))
}

function labelText(el: HTMLElement, name: string): string {
  const item = Array.from(el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item[data-name]'))
    .find((node) => node.getAttribute('data-name') === name)
  expect(item, `panel field data-name=${name}`).toBeTruthy()
  return (item!.querySelector('.vamis-form-item__label')?.textContent || '').trim()
}

function groupByTitle(el: HTMLElement, title: string): HTMLElement | undefined {
  return Array.from(el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-collapse'))
    .find((g) => g.querySelector('.vamis-collapse__title')?.textContent?.trim() === title)
}

describe('VamisEditor same-instance zh→en→zh runtime Action fallback i18n', () => {
  it('updates panel field/option/event/style labels and newly triggered runtime fallback toasts while preserving schema, undo, selection, rightTab and uncommitted input', async () => {
    const schema: SchemaObject = {
      type: 'button',
      label: '编辑器按钮',
      icon: '',
      level: 'primary',
      size: 'sm',
      block: false,
      onClick: "throw 'editor-non-error-raw'",
      onEvent: {
        click: { actions: [{ actionType: 'toast', msg: 'configured-click-toast' }] },
      },
    }
    const vamisEnv = reactive({ locale: 'zh-CN', trusted: true })
    const onChange = vi.fn()
    let exposed: { manager: EditorManager } | null = null
    const el = document.createElement('div')
    document.body.appendChild(el)
    resetToasts()

    const app: App = createApp({
      render: () =>
        h(VamisEditor, {
          ref: (instance: unknown) => { exposed = instance as { manager: EditorManager } | null },
          value: schema,
          vamisEnv,
          onChange,
        } as Partial<EditorProps> & Record<string, unknown>),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush()

    const manager = exposed!.manager
    const clickCanvasButton = async () => {
      const btn = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-action] button')
      expect(btn, 'canvas real Action button').toBeTruthy()
      btn!.click()
      await flush()
    }

    expect(rightTabs(el).map((b) => b.textContent?.trim())).toEqual(['属性', '外观', '事件'])
    expect(labelText(el, 'label')).toBe('按钮文案')
    expect(labelText(el, 'block')).toBe('块状显示')

    rightTabs(el)[1].click()
    await flush()
    expect(groupByTitle(el, '基本样式')).toBeTruthy()
    expect(el.querySelector('.vamis-editor-right-panel')?.textContent).toContain('按钮基本样式')
    expect(el.querySelector('.vamis-editor-right-panel')?.textContent).toContain('小')

    rightTabs(el)[2].click()
    await flush()
    expect(el.querySelector('.vamis-event-item-title')?.textContent?.trim()).toBe('点击')

    await clickCanvasButton()
    expect(useToastState().items[useToastState().items.length - 1]?.body).toBe('操作失败')
    const firstToastBody = useToastState().items[useToastState().items.length - 1]?.body

    // 打开左栏源码面板，写入一段语法不完整、300ms 防抖后也无法提交进 Schema 的真实草稿。
    el.querySelector<HTMLButtonElement>('[data-rail-key="source"]')!.click()
    await flush()
    const draftTextarea = el.querySelector<HTMLTextAreaElement>('textarea[data-fake-source-editor]')
    expect(draftTextarea, 'source editor textarea mounted').toBeTruthy()
    draftTextarea!.value = 'label: "未提交草稿-ABC\n'
    draftTextarea!.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()

    const activeIdBefore = manager.activeId
    const publicSchemaBefore = JSON.stringify(manager.value)
    const canUndoBefore = manager.canUndo
    const changesBefore = onChange.mock.calls.length

    // 第一次 zh → en：事件页 rightTab 保持，事件标签与新触发通知变英文，未提交源码草稿不变。
    vamisEnv.locale = 'en-US'
    await flush()
    await new Promise((resolve) => setTimeout(resolve, 350))
    await flush()

    expect(rightTabs(el)[2].className).toContain('border-primary')
    expect(el.querySelector('.vamis-event-item-title')?.textContent?.trim()).toBe('Click')
    expect(draftTextarea!.value).toBe('label: "未提交草稿-ABC\n')

    rightTabs(el)[0].click()
    await flush()
    expect(labelText(el, 'label')).toBe('Button text')
    expect(labelText(el, 'block')).toBe('Block')

    rightTabs(el)[1].click()
    await flush()
    expect(groupByTitle(el, 'Basic styles')).toBeTruthy()
    expect(el.querySelector('.vamis-editor-right-panel')?.textContent).toContain('Button base styles')
    expect(el.querySelector('.vamis-editor-right-panel')?.textContent).toContain('Small')

    // rightTab 停在 appearance（非默认页），en → zh 后再回 properties/事件核对并验证通知。
    vamisEnv.locale = 'zh-CN'
    await flush()

    expect(rightTabs(el)[1].className).toContain('border-primary')
    expect(groupByTitle(el, '基本样式')).toBeTruthy()
    expect(el.querySelector('.vamis-editor-right-panel')?.textContent).toContain('按钮基本样式')
    expect(draftTextarea!.value).toBe('label: "未提交草稿-ABC\n')
    expect(manager.activeId).toBe(activeIdBefore)
    expect(JSON.stringify(manager.value)).toBe(publicSchemaBefore)
    expect(manager.canUndo).toBe(canUndoBefore)
    expect(onChange.mock.calls.length).toBe(changesBefore)

    await clickCanvasButton()
    expect(useToastState().items[useToastState().items.length - 1]?.body).toBe('操作失败')
    // 历史通知不回写：切回英文只验证之后新触发的通知。
    vamisEnv.locale = 'en-US'
    await flush()
    expect(rightTabs(el)[1].className).toContain('border-primary')
    expect(groupByTitle(el, 'Basic styles')).toBeTruthy()
    await clickCanvasButton()
    expect(useToastState().items[useToastState().items.length - 1]?.body).toBe('Operation failed')
    expect(useToastState().items[useToastState().items.length - 2]?.body).toBe('操作失败')
    expect(draftTextarea!.value).toBe('label: "未提交草稿-ABC\n')
    expect(manager.activeId).toBe(activeIdBefore)
    expect(JSON.stringify(manager.value)).toBe(publicSchemaBefore)
    expect(manager.canUndo).toBe(canUndoBefore)
    expect(onChange.mock.calls.length).toBe(changesBefore)
  })
})
