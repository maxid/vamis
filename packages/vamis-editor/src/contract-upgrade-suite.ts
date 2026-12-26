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
import { eventsForType } from './event-actions'
import SchemaControls from './SchemaControls.vue'
import VamisEditor from './VamisEditor.vue'
import type { EditorProps } from './types'
import { EditorEventTranslateKey } from './event-locale'
import {
  SharedHostPlugin,
  UPGRADE_LAYOUT_COMPLEX_PROPERTY_NAMES,
  createUpgradeFixtureComponent,
  type UpgradeVariant,
} from './contract-upgrade-fixtures'

import './builtins'

registerRenderer({ type: 'input-text', isFormItem: true, component: InputText })
registerRenderer({ type: 'textarea', isFormItem: true, component: Textarea })
registerRenderer({ type: 'input-number', isFormItem: true, component: InputNumber })
registerRenderer({ type: 'switch', isFormItem: true, component: Switch })
registerRenderer({ type: 'button-group-select', isFormItem: true, component: ButtonGroupSelect })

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

    it('fixture runtime component consumes block layout only in variant B with real DOM class and marker', async () => {
      const Comp = createUpgradeFixtureComponent(variant)
      const schema = ref<SchemaObject>({ type: 'button', label: 'fixture', block: true })
      const el = document.createElement('div')
      document.body.appendChild(el)
      const app = createApp(
        defineComponent({
          setup() {
            provideEnv(createDefaultEnv({ parseLocation: false }))
            provideData(ref({}))
            return () => h(Comp, { schema: schema.value })
          },
        }),
      )
      app.use(createPinia())
      app.mount(el)
      cleanups.push(() => {
        app.unmount()
        el.remove()
      })
      await flush()

      const btn = el.querySelector<HTMLElement>('[data-fixture-btn]')!
      expect(btn).toBeTruthy()
      const expectOn = variant === 'B'
      expect(btn.getAttribute('data-block-full')).toBe(expectOn ? 'true' : 'false')
      expect(btn.classList.contains('w-full')).toBe(expectOn)

      schema.value = { type: 'button', label: 'fixture', block: false }
      await flush()
      expect(btn.getAttribute('data-block-full')).toBe('false')
      expect(btn.classList.contains('w-full')).toBe(false)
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

    it('auto-collects B block into 其他属性 once from contract without layout reference and writes real layout with undo/redo', async () => {
      const vamisEnv = reactive({ locale: 'zh-CN' })
      const onChange = vi.fn()
      let exposed: { manager: EditorManager } | null = null
      const el = document.createElement('div')
      document.body.appendChild(el)
      const app = createApp({
        render: () =>
          h(VamisEditor, {
            ref: (instance: unknown) => {
              exposed = instance as { manager: EditorManager } | null
            },
            value: { type: 'button', label: '夹具按钮', actionType: 'toast', msg: '保留提示' },
            plugins: [SharedHostPlugin],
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
      const blockItems = () =>
        el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item[data-name="block"]')
      const blockInput = () => blockItems()[0]?.querySelector<HTMLInputElement>('input.vamis-switch__input')
      const fixtureBtn = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-fixture-btn]')!

      if (variant === 'A') {
        expect(manager.getPluginProperties('button')?.map((item) => item.name)).toEqual([
          'label',
          'level',
          'size',
          ...UPGRADE_LAYOUT_COMPLEX_PROPERTY_NAMES,
        ])
        expect(blockItems()).toHaveLength(0)
        expect(Object.prototype.hasOwnProperty.call(manager.schema, 'block')).toBe(false)
        expect(manager.canUndo).toBe(false)
        expect(onChange).not.toHaveBeenCalled()
        expect(fixtureBtn().getAttribute('data-block-full')).toBe('false')

        manager.updateField(manager.activeId, 'label', 'A只改文案')
        await flush()
        expect(manager.schema.label).toBe('A只改文案')
        expect(Object.prototype.hasOwnProperty.call(manager.schema, 'block')).toBe(false)
        manager.undo()
        await flush()
        expect(manager.schema.label).toBe('夹具按钮')
        expect(Object.prototype.hasOwnProperty.call(manager.schema, 'block')).toBe(false)
        return
      }

      expect(manager.getPluginProperties('button')?.map((item) => item.name)).toEqual([
        'label',
        'level',
        'size',
        ...UPGRADE_LAYOUT_COMPLEX_PROPERTY_NAMES,
        'block',
      ])
      expect(blockItems()).toHaveLength(1)
      const initialClean = JSON.parse(JSON.stringify(manager.value)) as SchemaObject
      expect(Object.prototype.hasOwnProperty.call(manager.schema, 'block')).toBe(false)
      expect(manager.canUndo).toBe(false)
      expect(onChange).not.toHaveBeenCalled()
      expect(blockInput()!.checked).toBe(false)
      const labelBefore = blockItems()[0].querySelector('.vamis-form-item__label')?.textContent || blockItems()[0].textContent || ''
      expect(labelBefore.trim()).toContain('B整块显示')
      expect(labelBefore).not.toContain('UpgradeFixture.property.block')
      expect(fixtureBtn().getAttribute('data-block-full')).toBe('false')
      expect(fixtureBtn().classList.contains('w-full')).toBe(false)

      const collapseTitles = Array.from(el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-collapse'))
        .map((node) => node.querySelector('.vamis-collapse__title')?.textContent?.trim())
      expect(collapseTitles.filter((title) => title === '其他属性')).toHaveLength(1)

      const panelRoot = manager.state.panels.find((item) => item.key === 'config')!.body as SchemaObject[]
      const panelTabs = panelRoot[0].tabs as SchemaObject[]
      const propertiesTab = panelTabs.find((tab) => tab.__editorId === 'properties')!
      const appearanceTab = panelTabs.find((tab) => tab.__editorId === 'appearance')!
      const otherGroup = (propertiesTab.body as SchemaObject[]).find((group) => group.__editorId === 'other-properties')!
      expect((otherGroup.body as SchemaObject[]).map((node) => node.name)).toEqual(['block'])
      const countNamed = (nodes: unknown): number => {
        if (!Array.isArray(nodes)) return 0
        return nodes.reduce((sum, item) => {
          if (!item || typeof item !== 'object') return sum
          const node = item as SchemaObject
          return sum + (node.name === 'block' ? 1 : 0) + countNamed(node.body) + countNamed(node.tabs)
        }, 0)
      }
      expect(countNamed(panelRoot)).toBe(1)
      expect(countNamed(appearanceTab)).toBe(0)

      blockInput()!.click()
      await flush()
      expect(manager.value).toEqual({ ...initialClean, block: true })
      expect(blockInput()!.checked).toBe(true)
      expect(fixtureBtn().getAttribute('data-block-full')).toBe('true')
      expect(fixtureBtn().classList.contains('w-full')).toBe(true)

      manager.undo()
      await flush()
      expect(manager.value).toEqual(initialClean)
      expect(blockInput()!.checked).toBe(false)
      expect(fixtureBtn().getAttribute('data-block-full')).toBe('false')
      expect(fixtureBtn().classList.contains('w-full')).toBe(false)

      manager.redo()
      await flush()
      expect(manager.value).toEqual({ ...initialClean, block: true })
      expect(blockInput()!.checked).toBe(true)
      expect(fixtureBtn().getAttribute('data-block-full')).toBe('true')

      blockInput()!.click()
      await flush()
      expect(manager.value).toEqual({ ...initialClean, block: false })
      expect(fixtureBtn().getAttribute('data-block-full')).toBe('false')
      expect(fixtureBtn().classList.contains('w-full')).toBe(false)

      const changesBeforeLocale = onChange.mock.calls.length
      vamisEnv.locale = 'en-US'
      await flush()
      const labelEn = blockItems()[0].querySelector('.vamis-form-item__label')?.textContent || blockItems()[0].textContent || ''
      expect(labelEn.trim()).toContain('B Block Layout')
      expect(blockItems()).toHaveLength(1)
      expect(manager.value).toEqual({ ...initialClean, block: false })
      expect(onChange.mock.calls.length).toBe(changesBeforeLocale)
    })

    it('adds one enum value to existing level options only via B contract/locales with real fixture DOM and undo/redo', async () => {
      const vamisEnv = reactive({ locale: 'zh-CN' })
      const onChange = vi.fn()
      let exposed: { manager: EditorManager } | null = null
      const el = document.createElement('div')
      document.body.appendChild(el)
      const app = createApp({
        render: () =>
          h(VamisEditor, {
            ref: (instance: unknown) => {
              exposed = instance as { manager: EditorManager } | null
            },
            value: { type: 'button', label: '夹具按钮', actionType: 'toast', msg: '保留提示' },
            plugins: [SharedHostPlugin],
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

      const appearanceTab = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
        (btn) => btn.classList.contains('border-b-2') && btn.textContent?.trim() === '外观',
      )!
      expect(appearanceTab).toBeTruthy()
      appearanceTab.click()
      await flush()

      const manager = exposed!.manager
      const levelItems = () =>
        el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item[data-name="level"]')
      const levelSingle = () => levelItems()[0]?.querySelector('.vamis-select__single')?.textContent?.trim() || null
      const levelLabel = () =>
        levelItems()[0]?.querySelector('.vamis-form-item__label')?.textContent?.trim() || ''
      const fixtureBtn = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-fixture-btn]')!
      const openDropdown = async () => {
        levelItems()[0]!.querySelector<HTMLElement>('.vamis-select__input')!.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true }),
        )
        await flush()
        return Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
      }
      const closeDropdown = async () => {
        levelItems()[0]!.querySelector<HTMLElement>('.vamis-select__input')!.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true }),
        )
        await flush()
      }

      expect(levelItems()).toHaveLength(1)
      expect(levelLabel()).toContain('夹具样式')
      expect(levelLabel()).not.toContain('UpgradeFixture.property.level')
      const initialClean = JSON.parse(JSON.stringify(manager.value)) as SchemaObject
      expect(Object.prototype.hasOwnProperty.call(manager.schema, 'level')).toBe(false)
      expect(manager.canUndo).toBe(false)
      expect(onChange).not.toHaveBeenCalled()
      expect(fixtureBtn().getAttribute('data-fixture-level')).toBe('')

      const firstOptions = (await openDropdown()).map((node) => (node.textContent || '').trim())
      await closeDropdown()
      expect(document.body.querySelectorAll('[role="option"]')).toHaveLength(0)

      if (variant === 'A') {
        expect(firstOptions).toEqual(['默认', '主色'])
        expect(firstOptions).not.toContain('B危险选项')
        expect(fixtureBtn().classList.contains('fixture-level-danger')).toBe(false)

        await openDropdown()
        const basePrimary = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).find(
          (node) => (node.textContent || '').trim() === '主色',
        )!
        basePrimary.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
        await flush()
        expect(manager.value).toEqual({ ...initialClean, level: 'primary' })
        expect(fixtureBtn().getAttribute('data-fixture-level')).toBe('primary')
        expect(fixtureBtn().classList.contains('fixture-level-primary')).toBe(true)

        manager.undo()
        await flush()
        expect(manager.value).toEqual(initialClean)
        expect(fixtureBtn().getAttribute('data-fixture-level')).toBe('')
        return
      }

      expect(firstOptions).toEqual(['默认', '主色', 'B危险选项'])
      expect(firstOptions.filter((label) => label === 'B危险选项')).toHaveLength(1)
      expect(levelSingle()).toBeNull()

      await openDropdown()
      const dangerOption = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).find(
        (node) => (node.textContent || '').trim() === 'B危险选项',
      )!
      dangerOption.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      await flush()

      expect(manager.value).toEqual({ ...initialClean, level: 'danger' })
      expect(levelSingle()).toBe('B危险选项')
      expect(fixtureBtn().getAttribute('data-fixture-level')).toBe('danger')
      expect(fixtureBtn().classList.contains('fixture-level-danger')).toBe(true)

      manager.undo()
      await flush()
      expect(manager.value).toEqual(initialClean)
      expect(Object.prototype.hasOwnProperty.call(manager.schema, 'level')).toBe(false)
      expect(levelSingle()).toBeNull()
      expect(fixtureBtn().getAttribute('data-fixture-level')).toBe('')
      expect(fixtureBtn().classList.contains('fixture-level-danger')).toBe(false)

      manager.redo()
      await flush()
      expect(manager.value).toEqual({ ...initialClean, level: 'danger' })
      expect(fixtureBtn().getAttribute('data-fixture-level')).toBe('danger')
      expect(fixtureBtn().classList.contains('fixture-level-danger')).toBe(true)

      const changesBeforeLocale = onChange.mock.calls.length
      vamisEnv.locale = 'en-US'
      await flush()
      expect(levelLabel()).toContain('Fixture level')
      expect(levelSingle()).toBe('B Danger Choice')
      const enOptions = (await openDropdown()).map((node) => (node.textContent || '').trim())
      expect(enOptions).toEqual(['Default', 'Primary', 'B Danger Choice'])
      expect(enOptions.filter((label) => label === 'B Danger Choice')).toHaveLength(1)
      await closeDropdown()
      expect(manager.value).toEqual({ ...initialClean, level: 'danger' })
      expect(fixtureBtn().getAttribute('data-fixture-level')).toBe('danger')
      expect(onChange.mock.calls.length).toBe(changesBeforeLocale)
    })
  })
}
