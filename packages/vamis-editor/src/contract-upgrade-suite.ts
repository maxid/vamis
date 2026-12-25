import { afterEach, describe, expect, it, vi } from 'vitest'
import { computed, createApp, defineComponent, h, nextTick, reactive, ref, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import {
  SchemaRenderer,
  createDefaultEnv,
  makeTranslator,
  provideData,
  provideEnv,
  setByPathCopy,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import InputText from '../../vamis/src/renderers/form/InputText.vue'
import Textarea from '../../vamis/src/renderers/form/Textarea.vue'
import InputNumber from '../../vamis/src/renderers/form/InputNumber.vue'
import Switch from '../../vamis/src/renderers/form/Switch.vue'
import ButtonGroupSelect from '../../vamis/src/renderers/form/ButtonGroupSelect.vue'
import { registerRenderer } from '@maxid-open/vamis-core'
import { EditorManager, EditorManagerKey } from './manager'
import { BasePlugin } from './plugin'
import { eventsForType } from './event-actions'
import SchemaControls from './SchemaControls.vue'
import { EditorEventTranslateKey } from './event-locale'
import type { UpgradeVariant } from './contract-upgrade-fixtures'

import './builtins'

registerRenderer({ type: 'input-text', isFormItem: true, component: InputText })
registerRenderer({ type: 'textarea', isFormItem: true, component: Textarea })
registerRenderer({ type: 'input-number', isFormItem: true, component: InputNumber })
registerRenderer({ type: 'switch', isFormItem: true, component: Switch })
registerRenderer({ type: 'button-group-select', isFormItem: true, component: ButtonGroupSelect })

// A 与 B 完全相同的宿主插件配置：不声明 events，也不把 B 的事件清单塞进宿主插件。
class SharedHostPlugin extends BasePlugin {
  rendererName = 'button'
  name = '共享宿主按钮'
}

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

function makeManager() {
  return new EditorManager(
    { autoFocus: true, plugins: [SharedHostPlugin] },
    { type: 'button', label: '按钮' },
  )
}

function mountEventPanel(manager: EditorManager | undefined, locale: string, initial: SchemaObject) {
  const model = reactive<SchemaObject>(JSON.parse(JSON.stringify(initial)))
  const el = document.createElement('div')
  document.body.appendChild(el)
  const app = createApp(
    defineComponent({
      setup() {
        provideEnv(createDefaultEnv({ locale, parseLocation: false }))
        return () =>
          h(SchemaControls, {
            nodes: [{ type: 'event-editor', name: 'onEvent' }],
            value: model,
            onPatch: (name: string, next: unknown) => {
              Object.assign(model, setByPathCopy({}, name, next))
              if (next === undefined) delete model[name]
            },
          })
      },
    }),
  )
  app.use(createPinia())
  app.provide(EditorEventTranslateKey, computed(() => makeTranslator(locale)))
  if (manager) app.provide(EditorManagerKey, manager)
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return { el, model }
}

async function readMenuOptions(el: HTMLElement): Promise<{ names: string[]; texts: string[] }> {
  if (!el.querySelector('[data-event-menu]')) {
    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
  }
  const items = Array.from(el.querySelectorAll<HTMLElement>('[data-event-option]'))
  return {
    names: items.map((item) => item.getAttribute('data-event-option') || ''),
    texts: items.map((item) => item.querySelector('.vamis-event-menu-link')?.textContent?.trim() || ''),
  }
}

export function registerContractUpgradeTests(variant: UpgradeVariant) {
  describe(`contract A/B upgrade experiment (${variant})`, () => {
    it('exposes expected events once in Manager and no-Manager menus with matching zh-CN/en-US labels', async () => {
      const manager = makeManager()
      const zhPanel = mountEventPanel(manager, 'zh-CN', { type: 'button', label: '按钮' })
      const enPanel = mountEventPanel(manager, 'en-US', { type: 'button', label: '按钮' })
      const noManagerZh = mountEventPanel(undefined, 'zh-CN', { type: 'button', label: '按钮' })
      const noManagerEn = mountEventPanel(undefined, 'en-US', { type: 'button', label: '按钮' })
      await flush()

      const zhMenu = await readMenuOptions(zhPanel.el)
      const enMenu = await readMenuOptions(enPanel.el)
      const noManagerZhMenu = await readMenuOptions(noManagerZh.el)
      const noManagerEnMenu = await readMenuOptions(noManagerEn.el)

      if (variant === 'A') {
        expect(zhMenu.names).toEqual(['click'])
        expect(enMenu.names).toEqual(['click'])
        expect(noManagerZhMenu.names).toEqual(['click'])
        expect(noManagerEnMenu.names).toEqual(['click'])
        expect(zhMenu.names).not.toContain('mouseenter')
        expect(noManagerZhMenu.names).not.toContain('mouseenter')
      } else {
        expect(zhMenu.names).toEqual(['click', 'mouseenter'])
        expect(zhMenu.names.filter((name) => name === 'mouseenter')).toHaveLength(1)
        expect(zhMenu.texts).toEqual(['点击', 'B悬停进入'])

        expect(enMenu.names).toEqual(['click', 'mouseenter'])
        expect(enMenu.names.filter((name) => name === 'mouseenter')).toHaveLength(1)
        expect(enMenu.texts).toEqual(['Click', 'B Mouse Enter'])

        expect(noManagerZhMenu.names).toEqual(['click', 'mouseenter'])
        expect(noManagerZhMenu.names.filter((name) => name === 'mouseenter')).toHaveLength(1)
        expect(noManagerZhMenu.texts).toEqual(['点击', 'B悬停进入'])

        expect(noManagerEnMenu.names).toEqual(['click', 'mouseenter'])
        expect(noManagerEnMenu.names.filter((name) => name === 'mouseenter')).toHaveLength(1)
        expect(noManagerEnMenu.texts).toEqual(['Click', 'B Mouse Enter'])

        expect(eventsForType('button').map((item) => item.name)).toEqual(['click', 'mouseenter'])
      }
    })

    if (variant === 'B') {
      it('binds a toast action from the B mouseenter menu and fires it exactly once at runtime with matching payload', async () => {
        const manager = makeManager()
        const { el, model } = mountEventPanel(manager, 'zh-CN', { type: 'button', label: '按钮' })
        await flush()

        el.querySelector<HTMLElement>('[data-add-event]')!.click()
        await flush()
        el.querySelector<HTMLElement>('[data-event-option="mouseenter"]')!.click()
        await flush()

        const mouseenterCard = el.querySelector<HTMLElement>('[data-event-name="mouseenter"]')!
        expect(mouseenterCard.querySelector('.vamis-event-item-title')?.textContent?.trim()).toBe('B悬停进入')
        mouseenterCard.querySelector<HTMLElement>('[data-event-add-action]')!.click()
        await flush()

        const dialog = document.body.querySelector<HTMLElement>('[data-event-action-dialog]')!
        expect(dialog).toBeTruthy()
        dialog.querySelector<HTMLElement>('[data-action-type-option="toast"]')!.click()
        await flush()

        const msgArea = Array.from(dialog.querySelectorAll<HTMLTextAreaElement>('textarea')).find(
          (node) => node.value === '操作成功',
        )
        expect(msgArea).toBeTruthy()
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
        setter.call(msgArea, 'fired:${event.context.nativeEvent.type}:${marker}')
        msgArea!.dispatchEvent(new Event('input', { bubbles: true }))
        await flush()

        dialog.querySelector<HTMLButtonElement>('[data-dialog-confirm]')!.click()
        await flush()

        const onEvent = JSON.parse(JSON.stringify(model.onEvent || {})) as Record<string, any>
        expect(Object.keys(onEvent)).toContain('mouseenter')
        expect(onEvent.mouseenter.actions[0]).toMatchObject({
          actionType: 'toast',
          msg: 'fired:${event.context.nativeEvent.type}:${marker}',
        })

        const notify = vi.fn()
        const canvasEl = document.createElement('div')
        document.body.appendChild(canvasEl)
        const canvasSchema = ref<SchemaObject>({
          type: 'button',
          label: '按钮',
          onEvent: JSON.parse(JSON.stringify(onEvent)),
        })
        const canvasApp = createApp({
          setup() {
            provideEnv(createDefaultEnv({ locale: 'zh-CN', parseLocation: false, notify }))
            provideData(canvasSchema)
            return () => h(SchemaRenderer, { schema: canvasSchema.value })
          },
        })
        canvasApp.use(createPinia())
        canvasApp.mount(canvasEl)
        cleanups.push(() => {
          canvasApp.unmount()
          canvasEl.remove()
        })
        await flush()

        const trigger = canvasEl.querySelector<HTMLElement>('[data-fixture-btn]')!
        expect(trigger).toBeTruthy()
        trigger.dispatchEvent(new MouseEvent('mouseenter'))

        const start = Date.now()
        while (notify.mock.calls.length === 0 && Date.now() - start < 2000) {
          await new Promise((resolve) => setTimeout(resolve, 10))
          await nextTick()
        }
        expect(notify).toHaveBeenCalledTimes(1)
        expect(notify.mock.calls[0]?.[1]).toBe('fired:mouseenter:fixture-marker-7')
      })
    }
  })
}
