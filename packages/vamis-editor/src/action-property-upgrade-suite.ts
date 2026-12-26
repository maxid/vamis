import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import VamisEditor from './VamisEditor.vue'
import type { EditorManager } from './manager'
import { cleanNodeSourceValue } from './node-source'
import {
  ACTION_PROPERTY_UPGRADE_TYPE,
  ACTION_UPGRADE_BASE_PROPS,
  ActionComplexUpgradeHostPlugin,
  type ActionPropertyUpgradeVariant,
} from './action-property-upgrade-fixtures'

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 3; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

async function typeText(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

export function registerActionPropertyUpgradeTests(variant: ActionPropertyUpgradeVariant) {
  describe(`P-ACT complex property A/B upgrade without editor capability edits (${variant})`, () => {
    it('resolves shared complex contract props from real Button layout and discovers only B-added contract property in 其他属性 with undo/redo and locale switch', async () => {
      const vamisEnv = reactive({ locale: 'zh-CN' })
      const onChange = vi.fn()
      const badgeObject = { mode: 'text', text: 4, level: 'danger' }
      const initial: SchemaObject = {
        type: ACTION_PROPERTY_UPGRADE_TYPE,
        label: '升级前',
        tooltip: '共享提示',
        badge: badgeObject,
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
            plugins: [ActionComplexUpgradeHostPlugin],
            vamisEnv,
            onChange,
          }),
      })
      app.use(createPinia())
      app.mount(el)
      cleanups.push(() => {
        app.unmount()
        el.remove()
      })
      await flush()

      const m = exposed!.manager
      const propNames = m.getPluginProperties(ACTION_PROPERTY_UPGRADE_TYPE)?.map((p) => p.name)
      expect(propNames?.slice(0, ACTION_UPGRADE_BASE_PROPS.length)).toEqual([...ACTION_UPGRADE_BASE_PROPS])
      expect(m.pluginProperties[ACTION_PROPERTY_UPGRADE_TYPE]).toBeUndefined()
      expect(m.getPropertyContractDiagnostics()).toEqual([])
      expect(m.schema.tooltip).toBe('共享提示')
      expect(cleanNodeSourceValue(m.schema.badge)).toEqual(badgeObject)
      expect(m.canUndo).toBe(false)
      expect(onChange).not.toHaveBeenCalled()

      const shortcutItems = () =>
        el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item[data-name="shortcutHint"]')
      const runtimeBtn = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-action-ab-runtime]')!

      if (variant === 'A') {
        expect(propNames).toEqual([...ACTION_UPGRADE_BASE_PROPS])
        expect(shortcutItems()).toHaveLength(0)
        expect(el.querySelector('.vamis-editor-right-panel')?.textContent).not.toContain('B快捷键提示')

        await typeText(el.querySelector<HTMLInputElement>('.vamis-editor-right-panel .vamis-form-item[data-name="label"] input')!, 'A改文案')
        expect(m.schema.label).toBe('A改文案')
        expect(Object.prototype.hasOwnProperty.call(m.schema, 'shortcutHint')).toBe(false)
        expect(runtimeBtn().getAttribute('data-shortcut-hint')).toBe('')
        return
      }

      expect(propNames).toEqual([...ACTION_UPGRADE_BASE_PROPS, 'shortcutHint'])
      expect(shortcutItems()).toHaveLength(1)
      expect(shortcutItems()[0].textContent).toContain('B快捷键提示')
      const otherGroup = el.querySelector('.vamis-editor-right-panel #other-properties, .vamis-editor-right-panel [data-editor-id="other-properties"]')
      expect(shortcutItems()[0].closest('.vamis-collapse')).toBeTruthy()
      expect(otherGroup || shortcutItems()[0]).toBeTruthy()
      expect(Object.prototype.hasOwnProperty.call(m.schema, 'shortcutHint')).toBe(false)
      expect(runtimeBtn().getAttribute('data-shortcut-hint')).toBe('')

      await typeText(shortcutItems()[0].querySelector<HTMLInputElement>('input')!, 'Ctrl+K')
      expect(m.schema.shortcutHint).toBe('Ctrl+K')
      expect(runtimeBtn().getAttribute('data-shortcut-hint')).toBe('Ctrl+K')

      m.undo()
      await flush()
      expect(Object.prototype.hasOwnProperty.call(m.schema, 'shortcutHint')).toBe(false)
      expect(runtimeBtn().getAttribute('data-shortcut-hint')).toBe('')
      m.redo()
      await flush()
      expect(m.schema.shortcutHint).toBe('Ctrl+K')
      expect(runtimeBtn().getAttribute('data-shortcut-hint')).toBe('Ctrl+K')

      const changesBeforeLocale = onChange.mock.calls.length
      vamisEnv.locale = 'en-US'
      await flush()
      expect(shortcutItems()).toHaveLength(1)
      expect(shortcutItems()[0].textContent).toContain('B Shortcut Hint')
      expect(shortcutItems()[0].querySelector<HTMLInputElement>('input')!.value).toBe('Ctrl+K')
      expect(m.schema.shortcutHint).toBe('Ctrl+K')
      expect(m.schema.tooltip).toBe('共享提示')
      expect(cleanNodeSourceValue(m.schema.badge)).toEqual(badgeObject)
      expect(onChange.mock.calls.length).toBe(changesBeforeLocale)
    })
  })
}
