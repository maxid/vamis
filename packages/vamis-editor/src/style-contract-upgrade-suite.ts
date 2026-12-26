import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import VamisEditor from './VamisEditor.vue'
import type { EditorManager } from './manager'
import {
  STYLE_UPGRADE_ID,
  STYLE_UPGRADE_REGION,
  STYLE_UPGRADE_TYPE,
  StyleUpgradeHostPlugin,
  type StyleUpgradeVariant,
} from './style-upgrade-fixtures'

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 3; i += 1) await nextTick()
  document.body.innerHTML = ''
  localStorage.removeItem('presetColors')
})

async function flush() {
  for (let i = 0; i < 6; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 3; i += 1) await nextTick()
}

function pressTab(el: Element | null | undefined) {
  expect(el).toBeTruthy()
  const target = el as HTMLElement
  target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
  target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }))
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}

function setNativeInput(el: Element | null | undefined, value: string) {
  expect(el).toBeTruthy()
  const input = el as HTMLInputElement
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

export function registerStyleContractUpgradeTests(variant: StyleUpgradeVariant) {
  describe(`generic style A/B contract upgrade (${variant})`, () => {
    it(variant === 'A'
      ? 'does not render the unreferenced style region or fabricate style schema in A'
      : 'auto-exposes B-only contract style region once, writes themeCss via real ThemeColorControl to useCustomStyle runtime with undo/redo and switches zh/en without touching business values', async () => {
      const vamisEnv = reactive({ locale: 'zh-CN' })
      const onChange = vi.fn()
      let exposed: { manager: EditorManager } | null = null
      const initial: SchemaObject = {
        type: STYLE_UPGRADE_TYPE,
        id: STYLE_UPGRADE_ID,
        label: '样式夹具',
        themeCss: { untouchedRegion: { 'color:default': '#112233' } },
      }
      const el = document.createElement('div')
      document.body.appendChild(el)
      const app: App = createApp({
        render: () =>
          h(VamisEditor, {
            ref: (instance: unknown) => {
              exposed = instance as { manager: EditorManager } | null
            },
            value: initial,
            autoFocus: true,
            plugins: [StyleUpgradeHostPlugin],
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

      const manager = exposed!.manager
      const appearanceBtn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
        (b) => b.classList.contains('border-b-2') && b.textContent?.trim() === '外观',
      )!
      appearanceBtn.click()
      await flush()

      const accentFieldGroups = () =>
        el.querySelectorAll<HTMLElement>(
          `.vamis-editor-right-panel [data-panel-control="theme-base-fields"][data-classname="${STYLE_UPGRADE_REGION}"]`,
        )
      const accentCollapse = () => accentFieldGroups()[0]?.closest<HTMLElement>('.vamis-collapse') || null
      const targetEl = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-style-upgrade-target]')!
      const injectedStyleTag = () => targetEl()?.ownerDocument.getElementById(`amis-${STYLE_UPGRADE_ID}`) || null
      const themeClassToken = `${STYLE_UPGRADE_REGION}-${STYLE_UPGRADE_ID}`

      expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-collapse__title').length).toBeGreaterThan(0)
      const fixedTitles = Array.from(el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-collapse__title'))
        .map((n) => n.textContent?.trim())
      expect(fixedTitles.filter((t) => t === '固定外观组')).toHaveLength(1)
      expect(manager.canUndo).toBe(false)
      expect(onChange).not.toHaveBeenCalled()

      if (variant === 'A') {
        expect(manager.getPluginStyles(STYLE_UPGRADE_TYPE)).toEqual([])
        expect(accentFieldGroups()).toHaveLength(0)
        expect(el.querySelector('.vamis-editor-right-panel')!.textContent).not.toContain('强调表面样式')
        expect(manager.value.themeCss).toEqual({ untouchedRegion: { 'color:default': '#112233' } })
        expect(targetEl().className).not.toContain(themeClassToken)
        manager.updateField(manager.activeId, 'label', 'A只改文案')
        await flush()
        expect(manager.schema.label).toBe('A只改文案')
        expect(manager.value.themeCss).toEqual({ untouchedRegion: { 'color:default': '#112233' } })
        expect(accentFieldGroups()).toHaveLength(0)
        manager.undo()
        await flush()
        expect(manager.schema.label).toBe('样式夹具')
        return
      }

      expect(manager.getPluginStyles(STYLE_UPGRADE_TYPE)?.map((s) => s.className)).toEqual([STYLE_UPGRADE_REGION])
      expect(accentFieldGroups()).toHaveLength(1)
      const zhGroup = accentCollapse()!
      expect(zhGroup).toBeTruthy()
      expect(zhGroup.querySelector('.vamis-collapse__title')?.textContent?.trim()).toBe('强调表面样式')
      expect(zhGroup.textContent).toContain('背景')

      const initialClean = JSON.parse(JSON.stringify(manager.value)) as SchemaObject
      expect(initialClean.themeCss).toEqual({ untouchedRegion: { 'color:default': '#112233' } })
      expect(targetEl().className).not.toContain(themeClassToken)

      const trigger = zhGroup.querySelector<HTMLElement>('[data-panel-control="theme-color-control"] .Theme-ColorPicker--input')!
      expect(trigger).toBeTruthy()
      trigger.click()
      await flush()
      const popover = document.body.querySelector<HTMLElement>('.vamis-theme-color-popover')!
      expect(popover).toBeTruthy()
      pressTab(popover.querySelector('[data-tab="custom"]'))
      await flush()
      setNativeInput(popover.querySelector('[data-field="hex"]'), '1A2B3C')
      await flush()
      trigger.click()
      await flush()

      expect(manager.schema.themeCss.accentSurfaceClassName).toEqual({ 'background:default': '#1a2b3c' })
      expect(manager.value.themeCss.untouchedRegion).toEqual({ 'color:default': '#112233' })
      expect(manager.canUndo).toBe(true)
      expect(targetEl().className.split(/\s+/)).toContain(themeClassToken)
      const styleTag = injectedStyleTag()
      expect(styleTag).toBeTruthy()
      expect(styleTag!.textContent).toContain(`.${themeClassToken}`)
      expect(styleTag!.textContent).toContain('background: #1a2b3c;')
      const computedBg = () => getComputedStyle(targetEl()).backgroundColor
      expect(['#1a2b3c', 'rgb(26, 43, 60)']).toContain(computedBg())

      manager.undo()
      await flush()
      expect(manager.value.themeCss).toEqual({ untouchedRegion: { 'color:default': '#112233' } })
      expect(targetEl().className.split(/\s+/)).not.toContain(themeClassToken)
      expect(injectedStyleTag()?.textContent || '').not.toContain(themeClassToken)
      expect(computedBg()).not.toBe('#1a2b3c')

      manager.redo()
      await flush()
      expect(manager.schema.themeCss.accentSurfaceClassName).toEqual({ 'background:default': '#1a2b3c' })
      expect(targetEl().className.split(/\s+/)).toContain(themeClassToken)
      expect(injectedStyleTag()!.textContent).toContain('background: #1a2b3c;')
      expect(['#1a2b3c', 'rgb(26, 43, 60)']).toContain(computedBg())

      const cleanAfterApply = JSON.parse(JSON.stringify(manager.value)) as SchemaObject
      const changesBeforeLocale = onChange.mock.calls.length
      const selectedBefore = manager.activeId

      vamisEnv.locale = 'en-US'
      await flush()
      expect(accentFieldGroups()).toHaveLength(1)
      const enGroup = accentCollapse()!
      expect(enGroup.querySelector('.vamis-collapse__title')?.textContent?.trim()).toBe('Accent surface styles')
      expect(enGroup.textContent).toContain('Background')
      const activeTabEn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button.border-b-2')).find(
        (b) => b.classList.contains('text-primary'),
      )
      expect(activeTabEn?.textContent?.trim()).toBe('Appearance')
      expect(manager.activeId).toBe(selectedBefore)
      expect(manager.value).toEqual(cleanAfterApply)
      expect(onChange.mock.calls.length).toBe(changesBeforeLocale)
      expect(targetEl().className.split(/\s+/)).toContain(themeClassToken)
      expect(injectedStyleTag()!.textContent).toContain('background: #1a2b3c;')

      vamisEnv.locale = 'zh-CN'
      await flush()
      expect(accentCollapse()?.querySelector('.vamis-collapse__title')?.textContent?.trim()).toBe('强调表面样式')
      expect(manager.value).toEqual(cleanAfterApply)
      expect(onChange.mock.calls.length).toBe(changesBeforeLocale)
    })
  })
}
