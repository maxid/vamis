// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { computed, createApp, defineComponent, h, nextTick, reactive, shallowReactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import {
  EnvKey,
  createDefaultEnv,
  makeTranslator,
  provideData,
  provideValueHost,
  registerRenderer,
  type RendererEnv,
  type SchemaObject,
  type TranslateFn,
} from '@maxid-open/vamis-core'
import Select from '../../vamis/src/renderers/form/Select.vue'
import Page from '../../vamis/src/renderers/Page.vue'
import Pagination from '../../vamis/src/renderers/Pagination.vue'
import Action from '../../vamis/src/renderers/Action.vue'
import EditorFrame from './EditorFrame.vue'
import MobileDeviceToolbarControl from './MobileDeviceToolbarControl.vue'
import ScaffoldFetchColumns from './ScaffoldFetchColumns.vue'
import MiniEditor from './MiniEditor.vue'
import VamisEditor from './VamisEditor.vue'
import ThemeColorControl from './ThemeColorControl.vue'
import ThemeBoxModelControl from './ThemeBoxModelControl.vue'
import ThemeShadowControl from './ThemeShadowControl.vue'
import ThemeFontControl from './ThemeFontControl.vue'
import ThemeBaseFields from './ThemeBaseFields.vue'
import CssCodeEditor from './CssCodeEditor.vue'
import ApiConfigControl from './ApiConfigControl.vue'
import RemarkSwitchControl from './RemarkSwitchControl.vue'
import KvDataEditor from './KvDataEditor.vue'
import ListItemsEditor from './ListItemsEditor.vue'
import {
  localizeRemarkPlacements,
  localizeRemarkTriggerOptions,
  remarkControlLabel,
  remarkTriggerLabel,
} from './remark-control'
import {
  API_DIALOG_TABS,
  buildApiErrorKeys,
  buildConfirmedApi,
  createApiDialogDraft,
  dataTypeDescription,
  localizeApiDialogTabs,
  parseJsonObjectText,
} from './api-config'
import './panel-special-controls'
import { themeBaseFieldConfigs } from './theme-base-builder'
import { SHADOW_PRESETS, localizeShadowPresets } from './theme-shadow'

const editorMockState = { failMonaco: false }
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
      if (editorMockState.failMonaco) throw new Error('monaco unavailable')
      const textarea = document.createElement('textarea')
      textarea.setAttribute('data-fake-source-editor', '')
      textarea.value = normalizeEditorValue(opts?.value)
      el.appendChild(textarea)
      return {
        monaco: { editor: { setModelLanguage() {} } },
        editor: {
          getValue: () => textarea.value,
          setValue: (next: string) => { textarea.value = next },
          getModel: () => ({ getValue: () => textarea.value }),
          updateOptions() {},
          layout() {},
          onDidLayoutChange: () => ({ dispose() {} }),
          onDidChangeModelContent: () => ({ dispose() {} }),
          onDidFocusEditorWidget: () => ({ dispose() {} }),
          onDidBlurEditorWidget: () => ({ dispose() {} }),
        },
        dispose() { textarea.remove() },
      }
    }),
  }
})

import { EDITOR_LOCALES, EditorTranslateKey, registerEditorLocales } from './editor-i18n'
import {
  THEME_COLOR_GROUPS,
  localizeThemeColorGroups,
  themeColorTriggerLabel,
} from './theme-color-tokens'
import { localizeImageModeOptions, localizeImagePositionOptions } from './theme-color'
import {
  localizeBorderStyleOptions,
  localizeBorderWidthOptions,
  localizeRadiusOptions,
} from './theme-box-model'
import {
  localizeThemeDefaultLabel,
  localizeThemeSizeOptions,
} from './theme-base-builder'

registerEditorLocales()
registerRenderer({ type: 'select', isFormItem: true, component: Select })
registerRenderer({ type: 'page', component: Page, scope: 'self' })
registerRenderer({ type: 'pagination', component: Pagination })
registerRenderer({ type: 'action', alias: ['button'], component: Action })

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
  localStorage.removeItem('presetColors')
})

async function flush(rounds = 6): Promise<void> {
  for (let i = 0; i < rounds; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 3; i += 1) await nextTick()
}

  function mountPanelControl(component: unknown, options: {
    schema: SchemaObject
    initialData?: SchemaObject
    locale?: string
    hostTranslate?: (key: string, params: Record<string, unknown> | undefined, base: TranslateFn) => string
  }) {
    const envState = reactive({ locale: options.locale ?? 'zh-CN' })
    const data = reactive<SchemaObject>({ ...(options.initialData || {}) })
    const writes: Array<[string, unknown]> = []
    const baseTranslate = computed<TranslateFn>(() => {
      const base = makeTranslator(envState.locale)
      if (options.hostTranslate) return (key, params) => options.hostTranslate!(key, params, base)
      return base
    })
    const env = shallowReactive(createDefaultEnv({ locale: envState.locale, parseLocation: false })) as RendererEnv
    env.translate = (key, params) => baseTranslate.value(key, params)
    const root = defineComponent({
      setup() {
        provideData(computed(() => data))
        provideValueHost({
          setValue(name: string, value: unknown) {
            writes.push([name, value])
            if (value === undefined) delete data[name]
            else data[name] = value
          },
        })
        return () => h(component as never, { schema: options.schema })
      },
    })
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp(root)
    app.use(createPinia())
    app.provide(EnvKey, env)
    app.provide(EditorTranslateKey, baseTranslate)
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    return {
      el,
      data,
      writes,
      envState,
      setLocale(locale: string) {
        envState.locale = locale
        env.locale = locale
      },
    }
  }


describe('G3D-b remainder public controls i18n', () => {
  it('ThemeColor pure display copies translate group/token/options/trigger labels while keeping CSS token values and raw constants intact', () => {
    const en = makeTranslator('en-US')
    const zh = makeTranslator('zh-CN')
    const beforeRaw = JSON.stringify(THEME_COLOR_GROUPS)

    const enGroups = localizeThemeColorGroups(THEME_COLOR_GROUPS, en)
    expect(enGroups.map((g) => g.label)).not.toEqual(THEME_COLOR_GROUPS.map((g) => g.label))
    expect(enGroups.find((g) => g.value === 'brand')?.label).toBe('Brand')
    expect(enGroups.every((g) => !/[\u4e00-\u9fff]/.test(g.label))).toBe(true)
    expect(enGroups.every((g) => g.tokens.every((tk) => !/[\u4e00-\u9fff]/.test(tk.label)))).toBe(true)
    for (let i = 0; i < enGroups.length; i += 1) {
      expect(enGroups[i].value).toBe(THEME_COLOR_GROUPS[i].value)
      expect(enGroups[i].tokens.map((t) => t.value)).toEqual(THEME_COLOR_GROUPS[i].tokens.map((t) => t.value))
      expect(enGroups[i].tokens.map((t) => t.realValue)).toEqual(THEME_COLOR_GROUPS[i].tokens.map((t) => t.realValue))
    }
    expect(localizeThemeColorGroups(THEME_COLOR_GROUPS, zh).map((g) => g.label)).toEqual(
      THEME_COLOR_GROUPS.map((g) => g.label),
    )

    expect(themeColorTriggerLabel('var(--colors-brand-5)', '请选择颜色', en)).toBe('Default-#2468f2')
    expect(themeColorTriggerLabel('transparent', '请选择颜色', en)).toBe('Transparent')
    expect(themeColorTriggerLabel('var(--custom-color)', '请选择颜色', en)).toBe('Inherit default-var(--custom-color)')
    expect(themeColorTriggerLabel('', 'Color placeholder', en)).toBe('Color placeholder')
    expect(themeColorTriggerLabel('var(--colors-brand-5)', '请选择颜色', zh)).toBe('常规-#2468f2')

    const modeEn = localizeImageModeOptions(en)
    const posEn = localizeImagePositionOptions(en)
    expect(modeEn.map((o) => o.value)).toEqual(['100% 100% no-repeat', 'cover no-repeat', 'auto no-repeat', 'auto repeat'])
    expect(modeEn[0].label).toBe('Stretch to fill')
    expect(posEn[0]).toEqual({ label: 'Center', value: 'center center' })
    expect(posEn[1]).toEqual({ label: 'Top left', value: 'left top' })
    expect(JSON.stringify(THEME_COLOR_GROUPS)).toBe(beforeRaw)
  })

  function pressTab(el: Element | null) {
    const target = el as HTMLElement
    target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
    target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }))
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  }

  it('ThemeColorControl open popover switches tabs/search/groups/gradient/image/preset chrome live without writing schema or translating business label', async () => {
    localStorage.removeItem('presetColors')
    const schema: SchemaObject = {
      type: 'theme-color-control',
      name: 'bg',
      label: '品牌主色',
    }
    const mounted = mountPanelControl(ThemeColorControl, { schema, initialData: {} })
    await flush()

    expect(mounted.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('品牌主色')
    const trigger = mounted.el.querySelector<HTMLElement>('.vamis-theme-color-trigger')!
    expect(trigger.querySelector('.vamis-theme-color-label')?.textContent).toBe('请选择颜色')
    trigger.click()
    await flush()

    const pop = () => document.body.querySelector<HTMLElement>('.vamis-theme-color-popover')!
    expect(pop()).toBeTruthy()
    expect(pop().getAttribute('aria-label')).toBe('颜色选择')
    expect(Array.from(pop().querySelectorAll('.vamis-theme-color-tab')).map((t) => t.textContent?.trim())).toEqual([
      '主题颜色', '自定义颜色', '渐变', '图片',
    ])
    expect(pop().querySelector<HTMLInputElement>('[data-field="theme-color-search"]')?.placeholder).toBe('输入色值或名称搜索')

    mounted.setLocale('en-US')
    await flush()

    expect(document.body.querySelector('.vamis-theme-color-popover')).toBe(pop())
    expect(pop().getAttribute('aria-label')).toBe('Color picker')
    expect(mounted.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('品牌主色')
    expect(mounted.el.querySelector('.vamis-theme-color-label')?.textContent).toBe('Select color')
    expect(Array.from(pop().querySelectorAll('.vamis-theme-color-tab')).map((t) => t.textContent?.trim())).toEqual([
      'Theme Color', 'Custom', 'Gradient', 'Image',
    ])
    const search = pop().querySelector<HTMLInputElement>('[data-field="theme-color-search"]')!
    expect(search.placeholder).toBe('Search by color value or name')
    expect(search.getAttribute('aria-label')).toBe('Search theme colors')
    expect(Array.from(pop().querySelectorAll('.vamis-theme-color-group-title')).every((n) => !/[\u4e00-\u9fff]/.test(n.textContent || ''))).toBe(true)
    expect(pop().querySelector('.vamis-theme-preset-header span')?.textContent).toBe('Preset colors')
    expect(pop().querySelector('.vamis-theme-preset-empty')?.textContent).toBe('Click a color above to add')
    expect(mounted.writes).toHaveLength(0)

    pressTab(pop().querySelector('[data-tab="gradient"]'))
    await flush()
    expect(pop().querySelector('.vamis-gradient-angle-row span')?.textContent).toBe('Angle')
    expect(pop().querySelector('[data-action="add-gradient-stop"]')?.textContent?.trim()).toBe('+ Add stop')
    expect(pop().querySelector<HTMLElement>('[data-field="gradient-angle"]')?.getAttribute('aria-label')).toBe('Gradient angle')

    pressTab(pop().querySelector('[data-tab="image"]'))
    await flush()
    expect(Array.from(pop().querySelectorAll('.vamis-image-label > span:first-child')).map((n) => n.textContent)).toEqual([
      'Image URL', 'Fill mode', 'Position',
    ])
    expect(pop().querySelector<HTMLInputElement>('[data-field="image-url"]')?.placeholder).toBe('Enter image URL')

    mounted.setLocale('zh-CN')
    await flush()
    expect(Array.from(pop().querySelectorAll('.vamis-image-label > span:first-child')).map((n) => n.textContent)).toEqual([
      '图片地址', '填充模式', '位置',
    ])
    expect(mounted.writes).toHaveLength(0)

    pressTab(pop().querySelector('[data-tab="theme"]'))
    await flush()
    pop().querySelector<HTMLElement>('[data-color="var(--colors-error-5)"]')!.click()
    await flush()
    expect(mounted.writes).toEqual([['bg', 'var(--colors-error-5)']])
    expect(mounted.data.bg).toBe('var(--colors-error-5)')
  })

  it('theme box/size/default-label pure display copies and centralized Editor packs keep values and preserve extendLocale semantics', () => {
    const en = makeTranslator('en-US')
    const zh = makeTranslator('zh-CN')
    expect(localizeBorderStyleOptions(en).map((o) => o.label)).toEqual(['Solid', 'Dashed', 'Dotted', 'None'])
    expect(localizeBorderStyleOptions(en).map((o) => o.value)).toEqual(['solid', 'dashed', 'dotted', 'none'])
    expect(localizeBorderStyleOptions(zh).map((o) => o.label)).toEqual(['实线', '虚线', '点线', '无'])
    expect(localizeBorderWidthOptions(en).map((o) => o.label)).toEqual(['None (0px)', 'Regular (1px)', 'Medium (2px)', 'Thick (4px)'])
    expect(localizeBorderWidthOptions(en).map((o) => o.value)).toEqual(['0px', '1px', '2px', '4px'])
    expect(localizeRadiusOptions(en).map((o) => o.value)).toEqual(['0px', '2px', '4px', '6px', '8px', '10px', '50%'])
    expect(localizeRadiusOptions(en)[0].label).toBe('None (0px)')
    expect(localizeRadiusOptions(en)[1].label).toBe('Radius 1 (2px)')

    const sizesEn = localizeThemeSizeOptions(en)
    expect(sizesEn.map((o) => o.value)).toEqual([
      '0rem', 'auto', '0.125rem', '0.25rem', '0.375rem', '0.5rem', '0.625rem', '0.75rem', '0.875rem', '1rem',
      '1px', '2px', '4px', '6px', '8px', '12px', '16px', '20px', '24px',
    ])
    expect(sizesEn[0].label).toBe('None (0rem)')
    expect(sizesEn[1].label).toBe('auto')
    expect(sizesEn[4].label).toBe('Small (0.375rem)')

    expect(localizeThemeDefaultLabel('背景', en)).toBe('Background')
    expect(localizeThemeDefaultLabel('边距', en)).toBe('Spacing')
    expect(localizeThemeDefaultLabel('自定义样式', en)).toBe('Custom CSS')
    expect(localizeThemeDefaultLabel('品牌自定义标签', en)).toBe('品牌自定义标签')

    // styleContract 与 contract-readonly 的 Editor.* 键集中进 EDITOR_LOCALES，经 registerLocalePack 注册
    expect(EDITOR_LOCALES['zh-CN']['Editor.styleContract.customCss']).toBe('自定义样式')
    expect(EDITOR_LOCALES['zh-CN']['Editor.contractProperty.readonlyHint']).toBe('暂不支持可视化编辑')
    expect(makeTranslator('en-US')('Editor.styleContract.cap.background')).toBe('Background')
  })
})

describe('G3D-b remainder ThemeBoxModel i18n', () => {
  it('ThemeBoxModelControl border and custom spacing popover switch chrome live in place without writes', async () => {
    const border = mountPanelControl(ThemeBoxModelControl, {
      schema: { type: 'theme-border-control', name: 'borderCss', boxKind: 'border', label: '自定义边框' },
      initialData: {},
    })
    await flush()

    expect(border.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('自定义边框')
    expect(border.el.querySelector('.vamis-border-map')?.getAttribute('aria-label')).toBe('边框方向')
    expect(border.el.querySelector('[data-side="top"]')?.getAttribute('title')).toBe('上边框')
    expect(border.el.querySelector('[data-field="border-width"] .vamis-select__placeholder')?.textContent?.trim()).toBe('边框粗细')
    expect(border.el.querySelector('[data-field="border-style"] .vamis-select__placeholder')?.textContent?.trim()).toBe('边框样式')

    border.setLocale('en-US')
    await flush()
    expect(border.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('自定义边框')
    expect(border.el.querySelector('.vamis-border-map')?.getAttribute('aria-label')).toBe('Border sides')
    expect(border.el.querySelector('[data-side="top"]')?.getAttribute('title')).toBe('Top border')
    expect(border.el.querySelector('[data-side="all"]')?.getAttribute('aria-label')).toBe('All borders')
    expect(border.el.querySelector('[data-field="border-width"] .vamis-select__placeholder')?.textContent?.trim()).toBe('Border width')
    expect(border.el.querySelector('[data-field="border-style"] .vamis-select__placeholder')?.textContent?.trim()).toBe('Border style')
    expect(border.writes).toHaveLength(0)

    const pm = mountPanelControl(ThemeBoxModelControl, {
      schema: { type: 'theme-padding-control', name: 'pmCss', boxKind: 'padding-and-margin' },
      initialData: { pmCss: { marginTop: '4px' } },
    })
    await flush()
    const marginTopBtn = () => pm.el.querySelector<HTMLElement>('[data-pm-pos="marginTop"]')!
    expect(pm.el.querySelector('.vamis-theme-pm-diagram-tag--outer')?.textContent).toBe('外边距')
    expect(marginTopBtn().getAttribute('aria-label')).toBe('上外边距')

    marginTopBtn().click()
    await flush()
    const pop = () => document.body.querySelector<HTMLElement>('.vamis-theme-pm-popover')!
    expect(pop()).toBeTruthy()
    expect(pop().getAttribute('aria-label')).toBe('边距方向设置')

    pm.setLocale('en-US')
    await flush()
    expect(document.body.querySelector('.vamis-theme-pm-popover')).toBe(pop())
    expect(pop().getAttribute('aria-label')).toBe('Spacing side settings')
    expect(pm.el.querySelector('.vamis-theme-pm-diagram-tag--outer')?.textContent).toBe('Margin')
    expect(pm.el.querySelector('.vamis-theme-pm-diagram-tag--inner')?.textContent).toBe('Padding')
    expect(marginTopBtn().getAttribute('aria-label')).toBe('Top margin')
    expect(pm.el.querySelector('[data-mode="custom"]')?.getAttribute('aria-label')).toBe('Custom spacing')
    expect(pm.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('Spacing')
    expect(pm.writes).toHaveLength(0)
  })
})

describe('G3D-b remainder ThemeShadow i18n', () => {
  it('ThemeShadowControl open senior panel/plus menu/preview switch live without resetting open state or writing schema', async () => {
    const en = makeTranslator('en-US')
    expect(localizeShadowPresets(en).map((p) => p.label)).toEqual([
      'No shadow', 'Light shadow', 'Medium shadow', 'Strong shadow', 'Custom',
    ])
    expect(localizeShadowPresets(en).map((p) => p.value)).toEqual(SHADOW_PRESETS.map((p) => p.value))

    const mounted = mountPanelControl(ThemeShadowControl, {
      schema: { type: 'theme-shadow-control', name: 'shadowCss', label: '阴影' },
      initialData: {},
    })
    await flush()

    expect(mounted.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('阴影')
    expect(mounted.el.querySelector('[data-field="shadow-preset"] .vamis-select__placeholder')?.textContent?.trim()).toBe('无阴影')
    mounted.el.querySelector<HTMLElement>('[data-action="toggle-shadow-senior"]')!.click()
    await flush()
    expect(mounted.el.querySelector('.vamis-shadow-custom-title')?.textContent).toBe('阴影层')

    mounted.el.querySelector<HTMLElement>('[data-action="toggle-shadow-plus"]')!.click()
    await flush()
    expect(mounted.el.querySelector('.vamis-shadow-plus-menu')).toBeTruthy()
    mounted.el.querySelector<HTMLElement>('[data-action="add-outer-shadow"]')!.click()
    await flush()
    expect(mounted.writes).toHaveLength(1)
    const shadowCssWritten = mounted.writes[0][1]
    mounted.el.querySelector<HTMLElement>('[data-action="toggle-shadow-plus"]')!.click()
    await flush()
    expect(mounted.el.querySelector('.vamis-shadow-plus-menu')).toBeTruthy()

    mounted.setLocale('en-US')
    await flush()

    expect(mounted.el.querySelector('.vamis-theme-shadow-custom')).toBeTruthy()
    expect(mounted.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('Shadow')
    expect(mounted.el.querySelector('[data-action="toggle-shadow-senior"]')?.getAttribute('title')).toBe('Advanced settings')
    expect(mounted.el.querySelector('[data-action="toggle-shadow-open"]')?.getAttribute('aria-label')).toBe('Expand or collapse shadow')
    expect(mounted.el.querySelector('[data-field="shadow-preset"] .vamis-select__placeholder')?.textContent?.trim()).toBe('Custom')
    expect(mounted.el.querySelector('.vamis-shadow-custom-title')?.textContent).toBe('Shadow layers')
    expect(mounted.el.querySelector('[data-action="toggle-shadow-plus"]')?.getAttribute('aria-label')).toBe('Add shadow layer')
    expect(mounted.el.querySelector('[data-action="toggle-shadow-plus"]')?.getAttribute('title')).toBe('Add shadow')
    expect(Array.from(mounted.el.querySelectorAll('[role="menuitem"]')).map((n) => n.textContent?.trim())).toEqual([
      'Outer shadow', 'Inner shadow',
    ])
    expect(Array.from(mounted.el.querySelectorAll('.vamis-shadow-item-label')).map((n) => n.textContent)).toEqual([
      'Outer shadow', 'X', 'Y', 'Blur', 'Spread',
    ])
    expect(mounted.el.querySelector('[data-field="shadow-x"]')?.getAttribute('aria-label')).toBe('Shadow X')
    expect(mounted.el.querySelector('[data-field="shadow-blur"]')?.getAttribute('aria-label')).toBe('Shadow blur')
    expect(mounted.el.querySelector('[data-field="shadow-spread"]')?.getAttribute('aria-label')).toBe('Shadow spread')
    expect(mounted.el.querySelector('[data-action="remove-shadow-layer"]')?.getAttribute('aria-label')).toBe('Remove shadow layer 1')
    expect(mounted.el.querySelector('[data-action="remove-shadow-layer"]')?.getAttribute('title')).toBe('Keep at least one layer')
    expect(mounted.writes).toHaveLength(1)

    mounted.el.querySelector<HTMLElement>('[data-field="shadow-preview"]')!.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await flush()
    const preview = document.body.querySelector<HTMLElement>('.vamis-theme-shadow-preview-pop')!
    expect(preview.querySelector('.vamis-theme-shadow-preview-pop-title')?.textContent).toBe('Shadow preview')
    expect(preview.querySelector('.vamis-theme-shadow-preview-pop-value')?.textContent).toBe(shadowCssWritten)

    mounted.setLocale('zh-CN')
    await flush()
    expect(mounted.el.querySelector('.vamis-shadow-custom-title')?.textContent).toBe('阴影层')
    expect(mounted.el.querySelector('[data-action="add-outer-shadow"]')?.textContent?.trim()).toBe('外阴影')
    expect(mounted.writes).toHaveLength(1)

    mounted.el.querySelector<HTMLElement>('[data-action="add-inner-shadow"]')!.click()
    await flush()
    expect(mounted.writes).toHaveLength(2)
    expect(String(mounted.writes[1][1])).toContain('inset ')
    expect(mounted.writes[1][1]).not.toMatch(/[\u4e00-\u9fff]/)
  })
})

describe('G3D-b remainder ThemeFont i18n', () => {
  it('ThemeFontControl placeholders/line-height display/font labels update on locale switch while stored CSS keys stay unchanged', async () => {
    const mounted = mountPanelControl(ThemeFontControl, {
      schema: { type: 'theme-font-control', name: 'fontCss' },
      initialData: { fontCss: { lineHeight: '1.5' } },
    })
    await flush()

    expect(mounted.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('文字')
    expect(Array.from(mounted.el.querySelectorAll('.vamis-font-col-label')).map((n) => n.textContent)).toEqual([
      '字重', '行高', '字体',
    ])
    expect(mounted.el.querySelector('[data-field="font-line-height"]')?.textContent).toContain('1.5倍')
    expect(mounted.el.querySelector('[data-field="font-size"] .vamis-select__placeholder')?.textContent?.trim()).toBe('字体大小')

    mounted.el.querySelector<HTMLElement>('[data-action="toggle-font-senior"]')!.click()
    await flush()
    expect(mounted.el.querySelector('[data-font-toggle="italic"]')?.getAttribute('aria-label')).toBe('斜体')
    expect(mounted.el.querySelector('[data-text-align="left"]')?.getAttribute('aria-label')).toBe('对齐 left')

    mounted.setLocale('en-US')
    await flush()

    expect(mounted.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('Font')
    expect(mounted.el.querySelector('[data-action="toggle-font-senior"]')?.getAttribute('aria-label')).toBe('Advanced settings')
    expect(mounted.el.querySelector('[data-action="toggle-font-open"]')?.getAttribute('aria-label')).toBe('Expand or collapse text style')
    expect(Array.from(mounted.el.querySelectorAll('.vamis-font-col-label')).map((n) => n.textContent)).toEqual([
      'Weight', 'Line height', 'Font',
    ])
    expect(mounted.el.querySelector('[data-field="font-line-height"]')?.textContent).toContain('1.5x')
    expect(mounted.el.querySelector('[data-field="font-line-height"]')?.textContent).not.toContain('倍')
    expect(mounted.el.querySelector('[data-field="font-size"] .vamis-select__placeholder')?.textContent?.trim()).toBe('Font size')
    expect(mounted.el.querySelector('[data-field="font-weight"] .vamis-select__placeholder')?.textContent?.trim()).toBe('Font weight')
    expect(mounted.el.querySelector('[data-field="font-family"] .vamis-select__placeholder')?.textContent?.trim()).toBe('Font')
    expect(mounted.el.querySelector('[data-font-toggle="italic"]')?.getAttribute('aria-label')).toBe('Italic')
    expect(mounted.el.querySelector('[data-font-toggle="underline"]')?.getAttribute('title')).toBe('Underline')
    expect(mounted.el.querySelector('[data-font-toggle="line-through"]')?.getAttribute('aria-label')).toBe('Strikethrough')
    expect(mounted.el.querySelector('[data-text-align="left"]')?.getAttribute('aria-label')).toBe('Align left')
    expect(mounted.el.querySelector('[data-vertical-align="top"]')?.getAttribute('aria-label')).toBe('Vertical align top')
    expect(mounted.writes).toHaveLength(0)

    mounted.el.querySelector<HTMLElement>('[data-font-toggle="italic"]')!.click()
    await flush()
    expect(mounted.writes).toHaveLength(1)
    expect(mounted.writes[0]).toEqual(['fontCss', { lineHeight: '1.5', 'font-style': 'italic' }])
  })
})

describe('G3D-b remainder ThemeBaseFields i18n', () => {
  it('ThemeBaseFields translates default state/field labels while preserving custom state label, active state and CSS field names', async () => {
    const mounted = mountPanelControl(ThemeBaseFields, {
      schema: {
        type: 'theme-base-fields',
        classname: 'baseControlClassName',
        needState: true,
        stateOptions: [
          { label: '常规', value: 'default' },
          { label: '自定义态', value: 'hover' },
        ],
        fieldConfigs: [
          ...themeBaseFieldConfigs({ classname: 'baseControlClassName' }).slice(0, 2),
          {
            kind: 'font',
            label: '品牌字体',
            prop: 'font',
            baseName: 'themeCss.baseControlClassName.font',
            name: 'themeCss.baseControlClassName.font:default',
          },
        ],
      },
      initialData: {},
    })
    await flush()

    expect(mounted.el.querySelector('.vamis-theme-state-field .vamis-form-item__label-inner')?.textContent).toBe('状态')
    const stateTrigger = () => mounted.el.querySelector<HTMLElement>('[data-field="theme-state"] .vamis-select__input')!
    expect(mounted.el.querySelector('[data-field="theme-state"]')?.textContent).toContain('常规')

    stateTrigger().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    const hoverOpt = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).find(
      (n) => n.textContent?.trim() === '自定义态',
    )
    expect(hoverOpt).toBeTruthy()
    hoverOpt!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(mounted.el.querySelector('[data-field="theme-state"]')?.textContent).toContain('自定义态')
    expect(mounted.el.querySelector('[data-name="themeCss.baseControlClassName.border:hover"]')).toBeTruthy()

    mounted.setLocale('en-US')
    await flush()

    expect(mounted.el.querySelector('.vamis-theme-state-field .vamis-form-item__label-inner')?.textContent).toBe('State')
    expect(mounted.el.querySelector('[data-field="theme-state"]')?.textContent).toContain('自定义态')
    expect(mounted.el.querySelector('[data-name="themeCss.baseControlClassName.border:hover"]')).toBeTruthy()
    expect(mounted.el.querySelector('[data-name="themeCss.baseControlClassName.border:hover"] .vamis-form-item__label-inner')?.textContent).toBe('Border')
    expect(mounted.el.querySelector('[data-name="themeCss.baseControlClassName.radius:hover"] .vamis-form-item__label-inner')?.textContent).toBe('Radius')
    expect(mounted.el.querySelector('[data-name="themeCss.baseControlClassName.font:hover"] .vamis-form-item__label-inner')?.textContent).toBe('品牌字体')

    stateTrigger().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    const optionTexts = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).map((n) => n.textContent?.trim())
    expect(optionTexts).toEqual(['Default', '自定义态'])
    expect(mounted.writes).toHaveLength(0)
  })
})

describe('G3D-b remainder CssCodeEditor i18n', () => {
  it('CssCodeEditor selector label/placeholders/default label switch while selectors and business labels stay unchanged', async () => {
    const wrapper = mountPanelControl(CssCodeEditor, {
      schema: { type: 'css-code-editor', name: 'wrapperCustomStyle', valueMode: 'wrapperCustomStyle', selector: 'span' },
      initialData: {},
    })
    const custom = mountPanelControl(CssCodeEditor, {
      schema: { type: 'css-code-editor', name: 'css', valueMode: 'string', label: '按钮 CSS', selector: '.btn' },
      initialData: {},
    })
    await flush()

    expect(wrapper.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('自定义样式')
    expect(wrapper.el.querySelector('.vamis-css-selector-bar > span')?.textContent).toBe('选择器')
    expect(wrapper.el.querySelector<HTMLInputElement>('[data-field="css-selector"]')?.placeholder).toBe('root 或子选择器，如 span')
    expect(custom.el.querySelector<HTMLInputElement>('[data-field="css-selector"]')?.placeholder).toBe('如 .vamis-page__title（可留空写完整规则）')

    wrapper.setLocale('en-US')
    custom.setLocale('en-US')
    await flush()

    expect(wrapper.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('Custom CSS')
    expect(wrapper.el.querySelector('.vamis-css-selector-bar > span')?.textContent).toBe('Selector')
    expect(wrapper.el.querySelector<HTMLInputElement>('[data-field="css-selector"]')?.placeholder).toBe('root or child selector, e.g. span')
    expect(wrapper.el.querySelector<HTMLInputElement>('[data-field="css-selector"]')?.value).toBe('span')
    expect(custom.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('按钮 CSS')
    expect(custom.el.querySelector<HTMLInputElement>('[data-field="css-selector"]')?.placeholder).toBe('e.g. .vamis-page__title (leave empty for full CSS rule)')
    expect(wrapper.writes).toHaveLength(0)
    expect(custom.writes).toHaveLength(0)
  })
})

describe('G3D-b remainder api-config pure i18n', () => {
  it('api-config pure helpers accept translator for tabs/descriptions/errors while preserving method/dataType/url/user message values', () => {
    const en = makeTranslator('en-US')
    const zh = makeTranslator('zh-CN')
    expect(localizeApiDialogTabs(en).map((t) => t.label)).toEqual(['Interface Settings', 'HTTP Settings', 'Messages'])
    expect(localizeApiDialogTabs(en).map((t) => t.value)).toEqual(['interface', 'http', 'messages'])
    expect(localizeApiDialogTabs(zh).map((t) => t.label)).toEqual(['接口设置', 'HTTP配置', '提示信息'])
    expect(API_DIALOG_TABS.map((t) => t.label)).toEqual(['接口设置', 'HTTP配置', '提示信息'])

    expect(dataTypeDescription('form', en)).toBe('Request body format is application/x-www-form-urlencoded; form-data is used automatically when files are present.')
    expect(dataTypeDescription('')).toBe('发送体格式为：，当发送内容中存在文件时会自动使用 form-data 格式。')

    expect(parseJsonObjectText('{bad', en)).toEqual({ ok: false, error: 'Invalid JSON format' })
    expect(parseJsonObjectText('[1]', en)).toEqual({ ok: false, error: 'Invalid JSON format (must be an object)' })
    expect(parseJsonObjectText('{bad')).toEqual({ ok: false, error: 'JSON 格式错误' })

    const draft = createApiDialogDraft({ method: 'POST', url: '/api/items', dataType: 'form-data', messages: { success: '保存好了' } })
    draft.url = '   '
    draft.cacheEnabled = true
    draft.cacheMs = -1
    draft.headers.enabled = true
    draft.headers.mode = 'json'
    draft.headers.jsonText = '{oops'
    const keys = buildApiErrorKeys(draft)
    expect(keys).toEqual({
      url: 'Editor.api.urlRequired',
      cache: 'Editor.api.cacheInvalid',
      headers: 'Editor.api.jsonInvalid',
    })
    const badEn = buildConfirmedApi({ url: '/old' }, draft, en)
    expect(badEn.ok).toBe(false)
    if (!badEn.ok) {
      expect(badEn.errors).toEqual({
        url: 'API URL is required',
        cache: 'Cache TTL must be a non-negative number (in ms)',
        headers: 'Invalid JSON format',
      })
    }
    const badDefault = buildConfirmedApi({ url: '/old' }, draft)
    expect(badDefault.ok === false && badDefault.errors.url).toBe('接口地址不能为空（必填）')

    draft.url = '/api/items'
    draft.cacheMs = 0
    draft.headers.jsonText = '{"X-A":"1"}'
    const goodEn = buildConfirmedApi({ url: '/old', custom: '保留' }, draft, en)
    expect(goodEn.ok).toBe(true)
    if (goodEn.ok) {
      expect(goodEn.value).toMatchObject({
        url: '/api/items',
        method: 'post',
        dataType: 'form-data',
        cache: 0,
        headers: { 'X-A': '1' },
        custom: '保留',
        messages: { success: '保存好了' },
      })
    }
  })
})

describe('G3D-b remainder ApiConfig DOM i18n', () => {
  function setInputValue(el: Element | null, value: string) {
    const input = el as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    if (setter) setter.call(input, value)
    else input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }

  function switchToDialogTab(dialog: HTMLElement, label: string) {
    const tab = Array.from(dialog.querySelectorAll<HTMLElement>('[role="tab"]')).find(
      (el) => el.textContent?.trim() === label,
    )
    if (!tab) throw new Error(`Tab not found: ${label}`)
    tab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
  }

  it('ApiConfigControl open dialog, validation errors, KV/adaptor/help/messages switch live without losing drafts or translating user values', async () => {
    const mounted = mountPanelControl(ApiConfigControl, {
      schema: { type: 'api-config-control', name: 'api', label: '初始化接口' },
      initialData: {
        api: { url: '/api/list', method: 'get', messages: { success: '用户自定义成功提示' } },
      },
    })
    await flush()

    expect(mounted.el.querySelector('.vamis-editor-api-url')?.getAttribute('aria-label')).toBe('接口地址输入')
    mounted.el.querySelector<HTMLElement>('button[aria-label="配置接口"]')!.click()
    await flush()

    const dialog = () => document.body.querySelector<HTMLElement>('.vamis-editor-api-dialog')!
    expect(dialog()).toBeTruthy()
    expect(dialog().querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('高级设置')
    expect(Array.from(dialog().querySelectorAll('[role="tab"]')).map((t) => t.textContent?.trim())).toEqual([
      '接口设置', 'HTTP配置', '提示信息',
    ])
    expect(mounted.el.querySelector('.vamis-form-item__label')?.textContent).toBe('初始化接口')

    const urlInput = () => dialog().querySelector<HTMLInputElement>('[data-tab-panel="interface"] input[data-field="url"]')!
    setInputValue(urlInput(), '')
    await flush()
    dialog().querySelector<HTMLButtonElement>('button[data-action="confirm"]')!.click()
    await flush()
    expect(dialog().querySelector('[data-error-for="url"]')?.textContent).toBe('接口地址不能为空（必填）')
    expect(mounted.writes).toHaveLength(0)

    mounted.setLocale('en-US')
    await flush()
    expect(dialog()).toBeTruthy()
    expect(dialog().querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('Advanced settings')
    expect(dialog().textContent).toContain('Configure API request parameters, HTTP mapping, adaptors and messages')
    expect(Array.from(dialog().querySelectorAll('[role="tab"]')).map((t) => t.textContent?.trim())).toEqual([
      'Interface Settings', 'HTTP Settings', 'Messages',
    ])
    expect(dialog().querySelector('[data-error-for="url"]')?.textContent).toBe('API URL is required')
    expect(dialog().querySelector('input[aria-label="接口地址"], input[aria-label="API URL"]')).toBe(urlInput())
    expect(urlInput().value).toBe('')
    expect(dialog().querySelector('[data-description-for="dataType"]')?.textContent).toContain('Request body format is')
    expect(mounted.writes).toHaveLength(0)

    setInputValue(urlInput(), '/api/save')
    await flush()
    dialog().querySelector<HTMLElement>('[data-field="method"][data-value="post"]')!.click()
    dialog().querySelector<HTMLElement>('[data-field="dataType"][data-value="form-data"]')!.click()
    await flush()

    switchToDialogTab(dialog(), 'HTTP Settings')
    await flush()
    const httpPanel = dialog().querySelector<HTMLElement>('[data-tab-panel="http"]')!
    expect(httpPanel.querySelector('[data-field-group="headers"] .vamis-api-field__label span')?.textContent).toBe('Headers')
    httpPanel.querySelector<HTMLElement>('input[aria-label="Headers"]')!.click()
    await flush()
    const headerRows = httpPanel.querySelectorAll('.vamis-api-kv__row')
    const firstKeyInput = headerRows[0].querySelector<HTMLInputElement>('input[data-field="key"]')!
    setInputValue(firstKeyInput, 'X-Token')
    setInputValue(headerRows[0].querySelector<HTMLInputElement>('input[data-field="value"]'), 'abc')
    await flush()
    httpPanel.querySelector<HTMLElement>('input[aria-label="Request adaptor"]')!.click()
    await flush()

    const modeBtnBefore = httpPanel.querySelector('[data-mode-toggle="headers"]')?.textContent?.trim()
    expect(modeBtnBefore).toBe('JSON edit')
    expect(httpPanel.querySelector('[data-add-kv="headers"]')?.textContent?.trim()).toBe('Add')
    expect(httpPanel.querySelector('[data-trusted-tip="requestAdaptor"]')?.textContent).toContain('env.trusted === true')
    expect(httpPanel.querySelector('[data-field-group="requestAdaptor"] .vamis-api-help')?.textContent).toContain('Parameters: api, context. You must return the modified api object.')
    expect(httpPanel.querySelector('textarea[data-field="requestAdaptor"]')?.getAttribute('aria-label')).toBe('Request adaptor code')
    expect((httpPanel.querySelector('input[data-field="key"]') as HTMLInputElement).value).toBe('X-Token')
    expect(mounted.writes).toHaveLength(0)

    switchToDialogTab(dialog(), 'Messages')
    await flush()
    const successInput = dialog().querySelector<HTMLInputElement>('[data-field="messages.success"]')!
    expect(dialog().querySelector('.vamis-api-messages__title')?.textContent).toBe('Default messages')
    expect(dialog().querySelector('[data-api-field="messages.success"] .vamis-api-field__label')?.textContent).toBe('Request succeeded')
    expect(successInput.value).toBe('用户自定义成功提示')
    expect(dialog().querySelector('button[data-action="cancel"]')?.textContent?.trim()).toBe('Cancel')
    expect(dialog().querySelector('button[data-action="confirm"]')?.textContent?.trim()).toBe('Confirm')

    mounted.setLocale('zh-CN')
    await flush()
    expect(dialog().querySelector('.vamis-api-messages__title')?.textContent).toBe('默认提示文案')
    expect(successInput.value).toBe('用户自定义成功提示')
    switchToDialogTab(dialog(), '接口设置')
    await flush()
    expect(dialog().querySelector('[data-description-for="dataType"]')?.textContent).toBe('发送体格式为：multipart/form-data，当发送内容中存在文件时会自动使用 form-data 格式。')
    expect(dialog().querySelector('button[data-action="confirm"]')?.textContent?.trim()).toBe('确认')
    dialog().querySelector<HTMLButtonElement>('button[data-action="confirm"]')!.click()
    await flush()

    expect(document.body.querySelector('.vamis-editor-api-dialog')).toBeNull()
    expect(mounted.writes).toHaveLength(1)
    expect(mounted.writes[0][0]).toBe('api')
    const saved = mounted.writes[0][1] as Record<string, any>
    expect(saved.url).toBe('/api/save')
    expect(saved.method).toBe('post')
    expect(saved.dataType).toBe('form-data')
    expect(saved.headers).toEqual({ 'X-Token': 'abc' })
    expect(saved.messages.success).toBe('用户自定义成功提示')
  })
})

describe('G3D-b remainder remark pure i18n', () => {
  it('remark pure label/option helpers translate display labels and preserve placement/trigger values and custom labels', () => {
    const en = makeTranslator('en-US')
    expect(localizeRemarkPlacements(en)).toEqual([
      { label: 'Top', value: 'top' },
      { label: 'Bottom', value: 'bottom' },
      { label: 'Left', value: 'left' },
      { label: 'Right', value: 'right' },
    ])
    expect(localizeRemarkTriggerOptions(en)).toEqual([
      { label: 'Hover', value: 'hover' },
      { label: 'Click', value: 'click' },
    ])
    expect(remarkTriggerLabel('hover', en)).toBe('Hover')
    expect(remarkTriggerLabel('click', en)).toBe('Click')
    expect(remarkTriggerLabel('custom-evt', en)).toBe('custom-evt')
    expect(remarkControlLabel({ name: 'labelRemark' }, undefined, en)).toBe('Title tip')
    expect(remarkControlLabel({ name: 'remark' }, undefined, en)).toBe('Control tip')
    expect(remarkControlLabel({ name: 'remark', label: '标题提示' }, undefined, en)).toBe('Title tip')
    expect(remarkControlLabel({ name: 'remark', label: '我的专属提示' }, undefined, en)).toBe('我的专属提示')
    expect(remarkControlLabel({ name: 'remark' }, undefined)).toBe('控件提示')
    expect(remarkTriggerLabel('hover')).toBe('鼠标悬停')
  })
})

describe('G3D-b remainder RemarkSwitch DOM i18n', () => {
  function setNativeText(el: Element | null, value: string) {
    const field = el as HTMLInputElement | HTMLTextAreaElement
    const proto = field.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(field, value)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  }

  it('RemarkSwitchControl open settings dialog, trigger dropdown and user drafts switch live and confirm writes unchanged user content', async () => {
    const mounted = mountPanelControl(RemarkSwitchControl, {
      schema: { type: 'remark-switch-control', name: 'remark' },
      initialData: { remark: { title: '业务提示标题', content: '用户内容', trigger: ['hover'] } },
    })
    await flush()

    expect(mounted.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('控件提示')
    const editBtn = mounted.el.querySelector<HTMLElement>('[data-action="edit-remark"]')!
    expect(editBtn.getAttribute('data-tooltip')).toBe('编辑详情')
    expect(editBtn.querySelector('.vamis-remark-setting-label')?.textContent).toBe('设置')
    editBtn.click()
    await flush()

    const dialog = () => document.body.querySelector<HTMLElement>('[data-panel-dialog="remark-switch"]')!
    expect(dialog()).toBeTruthy()
    expect(dialog().querySelector('.vamis-remark-dialog__title')?.textContent).toBe('控件提示')
    const labelTexts = () => Array.from(dialog().querySelectorAll('.vamis-remark-dialog__label')).map((n) => n.textContent)
    expect(labelTexts()).toEqual(['提示标题', '内容', '弹出位置', '图标', 'CSS 类名', '触发方式'])
    expect(Array.from(dialog().querySelectorAll('.vamis-remark-placement-btn')).map((b) => b.textContent?.trim())).toEqual([
      '上', '下', '左', '右',
    ])

    const contentArea = dialog().querySelector<HTMLTextAreaElement>('[data-field="content"]')!
    setNativeText(contentArea, '未提交内容草稿')
    await flush()
    dialog().querySelector<HTMLElement>('[data-action="toggle-trigger"]')!.click()
    await flush()
    dialog().querySelector<HTMLElement>('[data-option-value="click"]')!.click()
    await flush()
    expect(dialog().querySelector('[data-field-row="rootClose"]')).toBeTruthy()
    expect(Array.from(dialog().querySelectorAll('.vamis-remark-trigger-tag')).map((n) => n.textContent)).toEqual([
      '鼠标悬停', '点击',
    ])

    mounted.setLocale('en-US')
    await flush()

    expect(document.body.querySelector('[data-panel-dialog="remark-switch"]')).toBe(dialog())
    expect(dialog().querySelector('.vamis-remark-dialog__title')?.textContent).toBe('Control tip')
    expect(labelTexts()).toEqual(['Tip title', 'Content', 'Placement', 'Icon', 'CSS class name', 'Trigger', 'Close on outside click'])
    expect(dialog().querySelector('[data-field="title"]')?.getAttribute('aria-label')).toBe('Tip title')
    expect(dialog().querySelector<HTMLInputElement>('[data-field="title"]')?.placeholder).toBe('Enter tip title')
    expect(dialog().querySelector<HTMLTextAreaElement>('[data-field="content"]')?.getAttribute('aria-label')).toBe('Content')
    expect(Array.from(dialog().querySelectorAll('.vamis-remark-placement-btn')).map((b) => b.textContent?.trim())).toEqual([
      'Top', 'Bottom', 'Left', 'Right',
    ])
    expect(dialog().querySelector<HTMLInputElement>('[data-field="icon"]')?.placeholder).toBe('Click to select icon')
    expect(dialog().querySelector('[data-action="clear-icon"]')?.getAttribute('aria-label')).toBe('Clear icon')
    expect(dialog().querySelector('[data-field="placement"]')?.getAttribute('aria-label')).toBe('Placement')
    expect(dialog().querySelector('[data-field="trigger"]')?.getAttribute('aria-label')).toBe('Trigger')
    expect(dialog().querySelector('.vamis-remark-trigger-options')?.getAttribute('aria-label')).toBe('Trigger options')
    expect(Array.from(dialog().querySelectorAll('.vamis-remark-trigger-tag')).map((n) => n.textContent)).toEqual([
      'Hover', 'Click',
    ])
    expect(dialog().textContent).toContain('Close on outside click')
    expect(Array.from(dialog().querySelectorAll('button[data-action]')).map((b) => b.textContent?.trim()).filter((t) => t === 'Cancel' || t === 'Confirm')).toEqual(['Cancel', 'Confirm'])
    expect((dialog().querySelector('[data-field="content"]') as HTMLTextAreaElement).value).toBe('未提交内容草稿')
    expect((dialog().querySelector('[data-field="title"]') as HTMLInputElement).value).toBe('业务提示标题')
    expect(mounted.writes).toHaveLength(0)

    mounted.setLocale('zh-CN')
    await flush()
    expect(labelTexts()).toEqual(['提示标题', '内容', '弹出位置', '图标', 'CSS 类名', '触发方式', '点击空白关闭'])
    dialog().querySelector<HTMLButtonElement>('button[data-action="confirm"]')!.click()
    await flush()

    expect(document.body.querySelector('[data-panel-dialog="remark-switch"]')).toBeNull()
    expect(mounted.writes).toHaveLength(1)
    expect(mounted.writes[0][0]).toBe('remark')
    expect(mounted.writes[0][1]).toMatchObject({
      title: '业务提示标题',
      content: '未提交内容草稿',
      placement: 'top',
      trigger: ['hover', 'click'],
      icon: 'fa fa-question-circle',
      className: 'Remark--warning',
    })

    const customLabel = mountPanelControl(RemarkSwitchControl, {
      schema: { type: 'remark-switch-control', name: 'labelRemark', label: '我的专属提示' },
      initialData: { labelRemark: true },
    })
    await flush()
    customLabel.setLocale('en-US')
    await flush()
    expect(customLabel.el.querySelector('.vamis-form-item__label-inner')?.textContent).toBe('我的专属提示')
  })
})

describe('G3D-b remainder KvData i18n', () => {
  it('KvDataEditor default header/empty/key-value/add chrome translates while user keys and custom label stay intact', async () => {
    const mounted = mountPanelControl(KvDataEditor, {
      schema: { type: 'kv-data-editor', name: 'data' },
      initialData: {},
    })
    await flush()
    expect(mounted.el.querySelector('.vamis-editor-kv-header')?.textContent).toBe('组件静态数据')
    expect(mounted.el.querySelector('.vamis-editor-kv-empty')?.textContent).toBe('<空>')
    expect(mounted.el.querySelector('.vamis-editor-kv-add')?.textContent?.trim()).toBe('+ 新增')

    mounted.setLocale('en-US')
    await flush()
    expect(mounted.el.querySelector('.vamis-editor-kv-header')?.textContent).toBe('Static data')
    expect(mounted.el.querySelector('.vamis-editor-kv-empty')?.textContent).toBe('<Empty>')
    const addBtn = mounted.el.querySelector<HTMLButtonElement>('.vamis-editor-kv-add')!
    expect(addBtn.textContent?.trim()).toBe('+ Add')
    expect(addBtn.getAttribute('aria-label')).toBe('Add key-value pair')
    expect(mounted.writes).toHaveLength(0)

    addBtn.click()
    await flush()
    const keyInput = mounted.el.querySelector<HTMLInputElement>('[data-field="key"]')!
    const valueInput = mounted.el.querySelector<HTMLInputElement>('[data-field="value"]')!
    expect(keyInput.placeholder).toBe('Key')
    expect(valueInput.placeholder).toBe('Value')
    expect(keyInput.getAttribute('aria-label')).toBe('Key 1')
    expect(valueInput.getAttribute('aria-label')).toBe('Value 1')
    expect(mounted.el.querySelector('.vamis-editor-kv-remove')?.getAttribute('aria-label')).toBe('Delete key-value pair')
    expect(mounted.el.querySelector('.vamis-editor-kv-remove')?.getAttribute('title')).toBe('Delete')

    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(keyInput, 'myKey')
    keyInput.dispatchEvent(new Event('input', { bubbles: true }))
    setter.call(valueInput, 'myVal')
    valueInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()

    mounted.setLocale('zh-CN')
    await flush()
    expect(keyInput.value).toBe('myKey')
    expect(valueInput.value).toBe('myVal')
    expect(keyInput.placeholder).toBe('键')
    expect(valueInput.placeholder).toBe('值')
    expect(keyInput.getAttribute('aria-label')).toBe('键 1')
    expect(valueInput.getAttribute('aria-label')).toBe('值 1')
    expect(mounted.el.querySelector('.vamis-editor-kv-add')?.textContent?.trim()).toBe('+ 新增')
    expect((mounted.data.data as Record<string, unknown>).myKey).toBe('myVal')

    const custom = mountPanelControl(KvDataEditor, {
      schema: { type: 'kv-data-editor', name: 'data', label: '静态参数' },
      initialData: {},
    })
    await flush()
    custom.setLocale('en-US')
    await flush()
    expect(custom.el.querySelector('.vamis-editor-kv-header')?.textContent).toBe('静态参数')
  })
})

describe('G3D-b remainder ListItems i18n', () => {
  it('ListItemsEditor default chrome translates while field labels, custom add/empty texts and option values stay unchanged', async () => {
    const mounted = mountPanelControl(ListItemsEditor, {
      schema: {
        type: 'list-items-editor',
        name: 'options',
        layout: 'table',
        fields: [
          { key: 'label', label: '业务列名' },
          { key: 'value', label: '业务值列' },
        ],
      },
      initialData: {},
    })
    await flush()

    const headerCells = () => Array.from(mounted.el.querySelectorAll('[data-list-header] .vamis-list-items-editor__header-cell')).map((n) => n.textContent)
    expect(headerCells()).toEqual(['业务列名', '业务值列', '操作'])
    expect(mounted.el.querySelector('.vamis-list-items-editor__empty')?.textContent).toBe('暂无项目')
    expect(mounted.el.querySelector('[data-action="add"]')?.textContent?.trim()).toBe('+ 新增')

    mounted.el.querySelector<HTMLElement>('[data-action="add"]')!.click()
    await flush()
    expect(mounted.writes).toHaveLength(1)
    const writesBeforeLocale = mounted.writes.length

    mounted.setLocale('en-US')
    await flush()
    expect(headerCells()).toEqual(['业务列名', '业务值列', 'Actions'])
    expect(mounted.el.querySelector('[data-action="move-up"]')?.getAttribute('title')).toBe('Move up')
    expect(mounted.el.querySelector('[data-action="move-up"]')?.getAttribute('aria-label')).toBe('Move up')
    expect(mounted.el.querySelector('[data-action="move-down"]')?.getAttribute('title')).toBe('Move down')
    const delBtn = mounted.el.querySelector<HTMLElement>('.vamis-list-items-editor__actions [data-action="remove"]')!
    expect(delBtn.textContent?.trim()).toBe('Delete')
    expect(delBtn.getAttribute('aria-label')).toBe('Delete')
    expect(delBtn.getAttribute('title')).toBe('Delete')
    expect(mounted.el.querySelector('[data-action="add"]')?.textContent?.trim()).toBe('+ Add')
    expect(mounted.writes).toHaveLength(writesBeforeLocale)

    const custom = mountPanelControl(ListItemsEditor, {
      schema: {
        type: 'list-items-editor',
        name: 'rows',
        rowActions: 'add-remove',
        addText: '添加业务项',
        emptyText: '自定义空态',
        fields: [{ key: 'label', label: '名称' }],
      },
      initialData: { rows: [{ label: 'a' }] },
    })
    await flush()
    custom.setLocale('en-US')
    await flush()
    expect(custom.el.querySelector('.vamis-list-items-editor__empty')).toBeNull()
    expect(custom.el.querySelector('[data-action="add"]')?.textContent?.trim()).toBe('+ 添加业务项')
    expect(custom.el.querySelector('[data-action="insert-after"]')?.getAttribute('aria-label')).toBe('Add row')
    expect(custom.el.querySelector('[data-action="insert-after"]')?.getAttribute('title')).toBe('Add')
    const minusBtn = custom.el.querySelectorAll('[data-action="remove"]')[0]!
    expect(minusBtn.getAttribute('aria-label')).toBe('Remove row')
    expect(minusBtn.getAttribute('title')).toBe('Delete')
    expect(minusBtn.textContent?.trim()).toBe('-')

    const removeOnly = mountPanelControl(ListItemsEditor, {
      schema: {
        type: 'list-items-editor',
        name: 'rows',
        rowActions: 'remove',
        emptyText: '自定义空态',
        fields: [{ key: 'label', label: '名称' }],
      },
      initialData: {},
    })
    await flush()
    removeOnly.setLocale('en-US')
    await flush()
    expect(removeOnly.el.querySelector('.vamis-list-items-editor__empty')?.textContent).toBe('自定义空态')
  })
})

describe('G3D-b remainder EditorFrame env forwarding', () => {
  function prevLabel(doc: Document): string | undefined {
    return doc.querySelector('[data-pager="prev"] span')?.textContent?.trim()
  }

  it('EditorFrame inner createApp VamisRoot receives explicit reactive locale/translate while locale schema overrides and replaceText keep semantics', async () => {
    const env1 = reactive<{ locale: string; translate?: TranslateFn; replaceText: Record<string, string> }>({
      locale: 'zh-CN',
      replaceText: { 替换源: '替换后' },
    })
    const env2 = reactive({ locale: 'en-US' })
    const schema: SchemaObject = {
      type: 'page',
      title: '业务页面标题',
      body: [
        { type: 'pagination', mode: 'simple', buttonType: 'text', total: 50, perPage: 10 },
        {
          type: 'action',
          label: '业务按钮标题',
          'en-US': { label: 'LocaleOverride EN Button' },
        },
        { type: 'action', label: '替换源按钮' },
      ],
    }
    const root = defineComponent({
      setup() {
        return () =>
          h('div', [
            h(EditorFrame, { class: 'frame-a', schema, env: env1 }),
            h(EditorFrame, { class: 'frame-b', schema, env: env2 }),
          ])
      },
    })
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp(root)
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush(12)

    const docA = () => el.querySelector<HTMLIFrameElement>('iframe.frame-a')!.contentDocument!
    const docB = () => el.querySelector<HTMLIFrameElement>('iframe.frame-b')!.contentDocument!

    expect(prevLabel(docA())).toBe('上一页')
    expect(prevLabel(docB())).toBe('Previous page')
    expect(docA().body.textContent).toContain('业务按钮标题')
    expect(docA().body.textContent).toContain('替换后按钮')
    expect(docB().body.textContent).toContain('LocaleOverride EN Button')
    expect(docB().body.textContent).toContain('替换源按钮')

    env1.locale = 'en-US'
    await flush(12)
    expect(prevLabel(docA())).toBe('Previous page')
    expect(docA().body.textContent).toContain('LocaleOverride EN Button')
    expect(docA().body.textContent).toContain('替换后按钮')
    expect(prevLabel(docB())).toBe('Previous page')

    const baseEn = makeTranslator('en-US')
    env1.translate = (key, params) => (key === 'Pagination.prev' ? 'Host Prev Label' : baseEn(key, params))
    await flush(12)
    expect(prevLabel(docA())).toBe('Host Prev Label')
    expect(prevLabel(docB())).toBe('Previous page')
  })
})

describe('G3D-b remainder MiniEditor and canvas previewEnv i18n', () => {
  it('MiniEditor standalone entry forwards locale and host translate to canvas runtime built-ins without translating business labels or firing change', async () => {
    const vamisEnv = reactive<{ locale: string; translate?: TranslateFn }>({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const schema: SchemaObject = {
      type: 'page',
      title: '业务页面标题',
      body: [
        { type: 'pagination', mode: 'simple', buttonType: 'text', total: 50 },
        { type: 'action', label: '业务按钮' },
      ],
    }
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp({
      render: () => h(MiniEditor, { value: schema, vamisEnv, onChange }),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush(12)

    const prevSpan = () => el.querySelector('[data-editor-canvas] [data-pager="prev"] span')
    expect(prevSpan()?.textContent?.trim()).toBe('上一页')
    expect(el.querySelector('[data-editor-canvas]')?.textContent).toContain('业务按钮')
    const beforeModel = JSON.stringify(schema)

    vamisEnv.locale = 'en-US'
    await flush(12)
    expect(prevSpan()?.textContent?.trim()).toBe('Previous page')
    expect(el.querySelector('[data-editor-canvas]')?.textContent).toContain('业务按钮')
    expect(onChange).not.toHaveBeenCalled()
    expect(JSON.stringify(schema)).toBe(beforeModel)

    const baseEn = makeTranslator('en-US')
    vamisEnv.translate = (key, params) => (key === 'Pagination.prev' ? 'Host Mini Prev' : baseEn(key, params))
    await flush(12)
    expect(prevSpan()?.textContent?.trim()).toBe('Host Mini Prev')
    expect(prevSpan()?.getAttribute('aria-label')).toBe('Host Mini Prev')
  })

  it('VamisEditor desktop canvas and mobile EditorFrame receive explicit previewEnv locale/translate and host overrides', async () => {
    const vamisEnv = reactive<{ locale: string; translate?: TranslateFn }>({ locale: 'zh-CN' })
    const schema: SchemaObject = {
      type: 'page',
      body: [{ type: 'pagination', mode: 'simple', buttonType: 'text', total: 50 }],
    }
    const el = document.createElement('div')
    document.body.appendChild(el)
    const mobileRef = { value: true }
    const app: App = createApp({
      render: () => h(VamisEditor, { value: schema, vamisEnv, isMobile: mobileRef.value }),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush(12)

    const iframePrev = () =>
      el.querySelector<HTMLIFrameElement>('.vamis-editor-frame')?.contentDocument?.querySelector('[data-pager="prev"] span')?.textContent?.trim()
    expect(iframePrev()).toBe('上一页')

    vamisEnv.locale = 'en-US'
    await flush(12)
    expect(iframePrev()).toBe('Previous page')

    const baseEn = makeTranslator('en-US')
    vamisEnv.translate = (key, params) => (key === 'Pagination.prev' ? 'Host Iframe Prev' : baseEn(key, params))
    await flush(12)
    expect(iframePrev()).toBe('Host Iframe Prev')
  })
})

describe('G3D-b remainder canvas chrome control i18n', () => {
  it('EditorFrame iframe title follows reactive env.locale without touching inner schema', async () => {
    const env = reactive({ locale: 'zh-CN' })
    const schema: SchemaObject = { type: 'page', body: [] }
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp({ render: () => h(EditorFrame, { schema, env }) })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush(8)
    const iframe = () => el.querySelector('iframe')!
    expect(iframe().getAttribute('title')).toBe('移动预览（iframe 隔离）')
    env.locale = 'en-US'
    await flush(8)
    expect(iframe().getAttribute('title')).toBe('Mobile preview (isolated iframe)')
  })

  it('MobileDeviceToolbarControl chrome labels translate while device preset values and custom dimensions stay unchanged', async () => {
    const mounted = mountPanelControl(MobileDeviceToolbarControl, {
      schema: { type: 'mobile-device-control', name: 'deviceCtl' },
      initialData: { device: 'custom', width: 390, height: 844, scale: 90 },
    })
    await flush()
    expect(mounted.el.querySelector('.vamis-editor-mobile-dev-label')?.textContent).toBe('尺寸:')
    expect(mounted.el.querySelector('[data-mobile-device-select]')?.getAttribute('aria-label')).toBe('预览机型')
    expect(mounted.el.querySelector('[data-mobile-custom-width]')?.getAttribute('aria-label')).toBe('自定义宽度')
    expect(mounted.el.querySelector('[data-mobile-custom-height]')?.getAttribute('aria-label')).toBe('自定义高度')
    expect(mounted.el.querySelector('[data-mobile-scale-select]')?.getAttribute('aria-label')).toBe('预览缩放比例')
    expect(mounted.el.querySelector('[data-mobile-auto-scale]')?.textContent?.trim()).toBe('自适应')
    expect(mounted.el.querySelector('[data-mobile-rotate]')?.getAttribute('aria-label')).toBe('横竖屏切换')

    mounted.setLocale('en-US')
    await flush()
    expect(mounted.el.querySelector('.vamis-editor-mobile-dev-label')?.textContent).toBe('Size:')
    expect(mounted.el.querySelector('[data-mobile-device-select]')?.getAttribute('aria-label')).toBe('Preview device')
    expect(mounted.el.querySelector('[data-mobile-custom-width]')?.getAttribute('aria-label')).toBe('Custom width')
    expect(mounted.el.querySelector('[data-mobile-custom-height]')?.getAttribute('aria-label')).toBe('Custom height')
    expect(mounted.el.querySelector('[data-mobile-scale-select]')?.getAttribute('aria-label')).toBe('Preview scale')
    expect(mounted.el.querySelector('[data-mobile-auto-scale]')?.textContent?.trim()).toBe('Auto fit')
    expect(mounted.el.querySelector('[data-mobile-rotate]')?.getAttribute('aria-label')).toBe('Rotate device')
    expect((mounted.el.querySelector('[data-mobile-custom-width] input') as HTMLInputElement | null)?.value || (mounted.el.querySelector('[data-mobile-custom-width]') as HTMLInputElement).value).toBe('390')
    expect(mounted.writes).toHaveLength(0)

    mounted.el.querySelector<HTMLElement>('[data-mobile-auto-scale]')!.click()
    await flush()
    expect(mounted.writes).toEqual([['action', 'auto']])
  })
})

describe('G3D-b remainder ScaffoldFetchColumns i18n', () => {
  it('ScaffoldFetchColumns button label and missing-api status error translate in place without losing state', async () => {
    const mounted = mountPanelControl(ScaffoldFetchColumns, {
      schema: { type: 'scaffold-fetch-columns', name: 'fetchCols' },
      initialData: { api: '' },
    })
    await flush()
    const btn = () => mounted.el.querySelector<HTMLButtonElement>('[data-action="fetch-scaffold-columns"]')!
    expect(btn().textContent?.trim()).toBe('格式校验并自动生成列配置')

    btn().click()
    await flush()
    expect(mounted.el.querySelector('[data-scaffold-fetch-status]')?.textContent).toContain('请先填写接口地址')

    mounted.setLocale('en-US')
    await flush()
    expect(btn().textContent?.trim()).toBe('Validate and auto-generate columns')
    expect(mounted.el.querySelector('[data-scaffold-fetch-status]')?.textContent).toContain('Please enter the API URL first')
    expect(mounted.writes).toHaveLength(0)
  })
})

describe('G3D-b remainder multi-instance Theme/API/remark isolation', () => {
  it('side-by-side ThemeColor popovers and API/remark dialogs in different locales keep simultaneous open state and host translate overrides isolated', async () => {
    const themeA = mountPanelControl(ThemeColorControl, {
      schema: { type: 'theme-color-control', name: 'colorA' },
      initialData: {},
      locale: 'zh-CN',
    })
    const themeB = mountPanelControl(ThemeColorControl, {
      schema: { type: 'theme-color-control', name: 'colorB' },
      initialData: {},
      locale: 'en-US',
      hostTranslate: (key, _params, base) =>
        key === 'Editor.themeColor.presetTitle' ? 'Host Presets Only B' : base(key, _params),
    })
    const apiA = mountPanelControl(ApiConfigControl, {
      schema: { type: 'api-config-control', name: 'apiA' },
      initialData: { apiA: { url: '/a' } },
      locale: 'en-US',
    })
    const remarkB = mountPanelControl(RemarkSwitchControl, {
      schema: { type: 'remark-switch-control', name: 'remarkB' },
      initialData: { remarkB: true },
      locale: 'zh-CN',
    })
    await flush()

    themeA.el.querySelector<HTMLElement>('.vamis-theme-color-trigger')!.click()
    await flush(8)
    const popA = document.body.querySelector<HTMLElement>('.vamis-theme-color-popover')!
    themeB.el.querySelector<HTMLElement>('.vamis-theme-color-trigger')!.click()
    apiA.el.querySelector<HTMLElement>('button[aria-label="API settings"]')!.click()
    remarkB.el.querySelector<HTMLElement>('[data-action="edit-remark"]')!.click()
    await flush(10)

    expect(document.body.querySelectorAll('.vamis-theme-color-popover')).toHaveLength(2)
    const popB = Array.from(document.body.querySelectorAll<HTMLElement>('.vamis-theme-color-popover')).find((p) => p !== popA)!
    expect(popA.querySelector('.vamis-theme-color-tab')?.textContent?.trim()).toBe('主题颜色')
    expect(popB.querySelector('.vamis-theme-color-tab')?.textContent?.trim()).toBe('Theme Color')
    expect(popB.querySelector('.vamis-theme-preset-header span')?.textContent).toBe('Host Presets Only B')

    const apiDialog = document.body.querySelector<HTMLElement>('.vamis-editor-api-dialog')!
    const remarkDialog = document.body.querySelector<HTMLElement>('[data-panel-dialog="remark-switch"]')!
    expect(apiDialog.querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('Advanced settings')
    expect(remarkDialog.querySelector('.vamis-remark-dialog__title')?.textContent).toBe('控件提示')

    themeA.setLocale('en-US')
    remarkB.setLocale('en-US')
    await flush(10)
    expect(popA.querySelector('.vamis-theme-color-tab')?.textContent?.trim()).toBe('Theme Color')
    expect(popB.querySelector('.vamis-theme-preset-header span')?.textContent).toBe('Host Presets Only B')
    expect(popB.querySelector('.vamis-theme-color-tab')?.textContent?.trim()).toBe('Theme Color')
    expect(remarkDialog.querySelector('.vamis-remark-dialog__title')?.textContent).toBe('Control tip')
    expect(apiDialog.querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('Advanced settings')

    apiA.setLocale('zh-CN')
    themeB.setLocale('zh-CN')
    await flush(10)
    expect(apiDialog.querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('高级设置')
    expect(popA.querySelector('.vamis-theme-color-tab')?.textContent?.trim()).toBe('Theme Color')
    expect(popB.querySelector('.vamis-theme-color-tab')?.textContent?.trim()).toBe('主题颜色')
    // host override of B still wins over default zh '常用颜色'
    expect(popB.querySelector('.vamis-theme-preset-header span')?.textContent).toBe('Host Presets Only B')
    expect(remarkDialog.querySelector('.vamis-remark-dialog__title')?.textContent).toBe('Control tip')

    expect(themeA.writes).toHaveLength(0)
    expect(themeB.writes).toHaveLength(0)
    expect(apiA.writes).toHaveLength(0)
    expect(remarkB.writes).toHaveLength(0)
  })
})
