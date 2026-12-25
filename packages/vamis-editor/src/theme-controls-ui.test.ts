// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))
import '@maxid-open/vamis'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { formatStyle, type SchemaObject } from '@maxid-open/vamis-core'
import SchemaControls from './SchemaControls.vue'
import { EditorManager } from './manager'
import { isVisible } from '@maxid-open/vamis-core'
import { PagePlugin } from './builtins'
import { resolveRenderer } from '@maxid-open/vamis-core'
import {
  cssCodeField,
  themeBaseGroup,
  themeBorderField,
  themeColorField,
  themeFontField,
  themePaddingField,
  themeRadiusField,
  themeShadowField,
} from './theme-base-builder'

const cleanups: Array<() => void> = []

function flush(times = 4): Promise<void> {
  return (async () => {
    for (let i = 0; i < times; i += 1) {
      await nextTick()
      await new Promise((resolve) => setTimeout(resolve, 5))
    }
  })()
}

beforeEach(() => {
  localStorage.removeItem('presetColors')
})

afterEach(() => {
  while (cleanups.length) cleanups.pop()!()
  document.body.innerHTML = ''
  localStorage.removeItem('presetColors')
})

function mountPanel(initialSchema: SchemaObject, nodes: SchemaObject[]) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const manager = new EditorManager({ disableBultinPlugin: true, autoFocus: true }, initialSchema)
  const app: App = createApp(
    defineComponent({
      setup() {
        return () =>
          h(SchemaControls, {
            nodes,
            value: (() => {
              void manager.state.version
              return manager.activeNode?.schema || {}
            })(),
            onPatch: (field: string, value: unknown) => {
              manager.updateField(manager.activeId, field, value)
            },
          })
      },
    }),
  )
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return { el, manager, rootSchema: () => manager.getSchema(manager.activeId) }
}

function setInput(el: Element | null | undefined, value: string) {
  expect(el, `input for ${value}`).toBeTruthy()
  const input = el as HTMLInputElement
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set
  if (setter) setter.call(input, value)
  else input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function pressTab(el: Element | null | undefined) {
  expect(el).toBeTruthy()
  const target = el as HTMLElement
  target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
  target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }))
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}

async function chooseOption(trigger: Element, label: string) {
  const targetTrigger = (trigger.querySelector('.vamis-select__input') || trigger) as HTMLElement
  targetTrigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush(6)
  const options = [...document.body.querySelectorAll('[role="option"]')] as HTMLElement[]
  const target = options.find((opt) => opt.textContent?.trim() === label)
  expect(target, `select option ${label} from ${options.map((o) => o.textContent?.trim()).join(',')}`).toBeTruthy()
  target!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush(6)
}

describe('ThemeColorControl through SchemaControls + EditorManager', () => {
  it('renders DIV trigger with 0 inputs, writes var/hex/gradient/image, supports preset and true delete with undo', async () => {
    const initial: SchemaObject = {
      type: 'page',
      themeCss: {
        baseControlClassName: { 'color:default': '#123456' },
      },
    }
    const { el, manager, rootSchema } = mountPanel(initial, [
      themeColorField('themeCss.baseControlClassName.background:default', '背景'),
    ])
    await flush()

    const row = el.querySelector('[data-panel-control="theme-color-control"]') as HTMLElement
    const trigger = row.querySelector('.Theme-ColorPicker--input') as HTMLElement
    expect(trigger.tagName).toBe('DIV')
    expect(trigger.querySelectorAll('input')).toHaveLength(0)
    const swatch = trigger.querySelector('.Theme-ColorPicker-label') as HTMLElement
    expect(swatch).toBeTruthy()
    expect(trigger.querySelector('.Theme-ColorPicker-input')).toBeTruthy()

    trigger.click()
    await flush()
    const pop = document.body.querySelector('.vamis-theme-color-popover') as HTMLElement
    expect(pop).toBeTruthy()
    const tabs = [...pop.querySelectorAll('.vamis-theme-color-tab')].map((t) => t.textContent?.trim())
    expect(tabs).toEqual(['主题颜色', '自定义颜色', '渐变', '图片'])
    expect(pop.querySelector('.vamis-theme-color-tab.is-active')?.textContent?.trim()).toBe('主题颜色')
    const searchInputs = pop.querySelectorAll('[data-tab-panel="theme"] input[type="text"]')
    expect(searchInputs).toHaveLength(1)
    expect((searchInputs[0] as HTMLInputElement).placeholder).toBe('输入色值或名称搜索')
    expect(pop.querySelector('.vamis-theme-preset-empty')?.textContent).toBe('点击上方颜色添加')
    expect(pop.querySelector('.vamis-theme-preset-edit')).toBeNull()

    const brandGroup = pop.querySelector('[data-group="品牌色"]') as HTMLElement
    const firstBrand = brandGroup.querySelector('.ThemeColorList-content-label') as HTMLElement
    firstBrand.click()
    await flush()
    expect(rootSchema().themeCss.baseControlClassName['background:default']).toBe('var(--colors-brand-5)')
    expect(document.body.contains(pop)).toBe(true)
    expect(trigger.querySelector('.Theme-ColorPicker-input')?.textContent).toBe('常规-#2468f2')
    expect(trigger.querySelector('.Theme-ColorPicker-label')).toBeTruthy()
    expect(getComputedStyle(swatch).backgroundColor).not.toBe('rgb(204, 204, 204)')

    const beforeFilter = pop.querySelectorAll('[data-tab-panel="theme"] .ThemeColorList-content-label').length
    setInput(searchInputs[0], 'var(--colors-brand')
    await flush()
    const afterFilter = pop.querySelectorAll('[data-tab-panel="theme"] .ThemeColorList-content-label').length
    expect(afterFilter).toBeGreaterThan(0)
    expect(afterFilter).toBeLessThan(beforeFilter)
    setInput(searchInputs[0], 'zzzz-no-match-999')
    await flush()
    expect(pop.querySelectorAll('[data-tab-panel="theme"] .ThemeColorList-content-label')).toHaveLength(0)
    expect(pop.textContent).toContain('无匹配颜色')

    expect(pop.querySelectorAll('select')).toHaveLength(0)
    expect(pop.querySelector('[data-field="theme-color-search"]')?.getAttribute('data-slot')).toBe('input')
    expect(pop.querySelectorAll('button:not([data-slot="button"]):not([data-slot="tabs-trigger"])')).toHaveLength(0)
    expect(pop.querySelectorAll('input[type="color"]')).toHaveLength(0)

    // 自定义颜色页 hex 输入
    pressTab(pop.querySelector('[data-tab="custom"]'))
    await flush()
    expect(pop.querySelectorAll('input[type="range"]')).toHaveLength(2)
    expect(pop.querySelectorAll('[data-tab-panel="custom"] input:not([type="range"]):not([data-slot="input"])')).toHaveLength(0)
    setInput(pop.querySelector('[data-field="hex"]'), 'FF0000')
    await flush()
    expect(rootSchema().themeCss.baseControlClassName['background:default']).toBe('#ff0000')
    const presetJson = JSON.parse(localStorage.getItem('presetColors') || '{}')
    expect(presetJson.colors[0].color).toBe('#ff0000')
    expect(pop.querySelectorAll('.vamis-theme-preset-swatch').length).toBeGreaterThan(0)

    // 渐变页精确字符串
    pressTab(pop.querySelector('[data-tab="gradient"]'))
    await flush()
    setInput(pop.querySelector('[data-stop-index="0"]'), '#ffffff')
    setInput(pop.querySelector('[data-stop-index="1"]'), '#000000')
    setInput(pop.querySelector('[data-field="gradient-angle"]'), '90')
    await flush()
    expect(rootSchema().themeCss.baseControlClassName['background:default']).toBe(
      'linear-gradient(90deg,#ffffff 0%,#000000 100%)',
    )

    // 图片页 url 字符串且不进入常用颜色
    pressTab(pop.querySelector('[data-tab="image"]'))
    await flush()
    const colorsBeforeImg = JSON.parse(localStorage.getItem('presetColors')!).colors.length
    setInput(pop.querySelector('[data-field="image-url"]'), '/favicon.ico')
    await flush()
    const imgVal = rootSchema().themeCss.baseControlClassName['background:default'] as string
    expect(imgVal.startsWith('url(/favicon.ico)')).toBe(true)
    await chooseOption(pop.querySelector('[data-field="image-mode"]')!, '平铺')
    await flush()
    expect(rootSchema().themeCss.baseControlClassName['background:default']).toContain('auto repeat')
    expect(document.body.contains(pop)).toBe(true)
    expect(JSON.parse(localStorage.getItem('presetColors')!).colors).toHaveLength(colorsBeforeImg)

    // 清除叉真删键、保留其它键、可撤销重做
    const valueBeforeClear = rootSchema().themeCss.baseControlClassName['background:default']
    expect(valueBeforeClear).toBe('url(/favicon.ico) center center / auto repeat')
    ;(trigger.querySelector('.vamis-theme-color-clear') as HTMLElement).click()
    await flush()
    expect('background:default' in rootSchema().themeCss.baseControlClassName).toBe(false)
    expect(rootSchema().themeCss.baseControlClassName['color:default']).toBe('#123456')
    manager.undo()
    await flush()
    expect(rootSchema().themeCss.baseControlClassName['background:default']).toBe(valueBeforeClear)
    manager.redo()
    await flush()
    expect('background:default' in rootSchema().themeCss.baseControlClassName).toBe(false)
  })
})

describe('ThemeBoxModel / Shadow / Font controls true writeback', () => {
  it('writes exact formatStyle object keys via Amis-aligned box controls and preserves siblings on undo', async () => {
    const ctrl = 'themeCss.baseControlClassName'
    const { el, manager, rootSchema } = mountPanel({ type: 'page', themeCss: { baseControlClassName: { 'color:default': '#111' } } }, [
      themeBorderField(`${ctrl}.border`),
      themeRadiusField(`${ctrl}.radius`),
      themePaddingField(`${ctrl}.padding-and-margin`),
    ])
    await flush()

    const radiusRow = el.querySelector('.vamis-theme-box--radius') as HTMLElement
    await chooseOption(radiusRow.querySelector('[data-field="radius-all"]')!, '圆角2(4px)')
    expect(rootSchema().themeCss.baseControlClassName['radius:default']).toEqual({
      'top-left-border-radius': '4px',
      'top-right-border-radius': '4px',
      'bottom-right-border-radius': '4px',
      'bottom-left-border-radius': '4px',
    })
    ;(radiusRow.querySelector('[data-mode="custom"]') as HTMLElement).click()
    await flush()
    await chooseOption(radiusRow.querySelector('[data-field="top-left-border-radius"]')!, '圆角4(8px)')
    expect(rootSchema().themeCss.baseControlClassName['radius:default']['top-left-border-radius']).toBe('8px')
    expect(rootSchema().themeCss.baseControlClassName['radius:default']['top-right-border-radius']).toBe('4px')

    const borderRow = el.querySelector('.vamis-theme-box--border') as HTMLElement
    await chooseOption(borderRow.querySelector('[data-field="border-width"]')!, '中粗(2px)')
    await chooseOption(borderRow.querySelector('[data-field="border-style"]')!, '虚线')
    let border = rootSchema().themeCss.baseControlClassName['border:default']
    expect(border['top-border-width']).toBe('2px')
    expect(border['top-border-style']).toBe('dashed')
    expect('border' in border).toBe(false)
    ;(borderRow.querySelector('[data-side="top"]') as HTMLElement).click()
    await flush()
    await chooseOption(borderRow.querySelector('[data-field="border-style"]')!, '实线')
    border = rootSchema().themeCss.baseControlClassName['border:default']
    expect(border['top-border-style']).toBe('solid')
    expect(border['right-border-style']).toBe('dashed')
    expect(borderRow.querySelector('select')).toBeNull()

    const pmRow = el.querySelector('.vamis-theme-box--padding-and-margin') as HTMLElement
    await chooseOption(pmRow.querySelector('[data-pm-col="padding"]')!, '8px')
    expect(rootSchema().themeCss.baseControlClassName['padding-and-margin:default']).toEqual({
      paddingTop: '8px',
      paddingRight: '8px',
      paddingBottom: '8px',
      paddingLeft: '8px',
    })
    ;(pmRow.querySelector('[data-action="toggle-pm-custom"]') as HTMLElement).click()
    await flush()
    ;(pmRow.querySelector('[data-pm-pos="marginTop"]') as HTMLElement).click()
    await flush()
    const pop = document.body.querySelector('.vamis-theme-pm-popover') as HTMLElement
    expect(pop).toBeTruthy()
    await chooseOption(pop.querySelector('[data-field="pm-custom-select"]')!, '6px')
    await flush()
    const pm = rootSchema().themeCss.baseControlClassName['padding-and-margin:default']
    expect(pm.marginTop).toBe('6px')
    expect(pm.paddingTop).toBe('8px')
    expect('margin' in pm).toBe(false)
    manager.undo()
    await flush()
    const ctrlObj = rootSchema().themeCss.baseControlClassName
    expect(ctrlObj['padding-and-margin:default']).toBeDefined()
    expect(ctrlObj['radius:default']).toBeDefined()
    expect(ctrlObj['border:default']).toBeDefined()
    expect(ctrlObj['color:default']).toBe('#111')
  })

  it('shadow senior layers and font object compile, support state/layer values and clear independently', async () => {
    const ctrl = 'themeCss.bodyControlClassName'
    const { el, rootSchema } = mountPanel(
      {
        type: 'page',
        themeCss: {
          bodyControlClassName: {
            'background:default': '#fef3c7',
            'font:default': { color: '#1e3a8a' },
          },
        },
      },
      [themeShadowField(`${ctrl}.boxShadow`), themeFontField('文字', `${ctrl}.font`)],
    )
    await flush()

    const shadowRow = el.querySelector('[data-panel-control="theme-shadow-control"]') as HTMLElement
    expect(shadowRow.querySelector('.vamis-theme-shadow-custom')).toBeNull()
    ;(shadowRow.querySelector('[data-action="toggle-shadow-senior"]') as HTMLElement).click()
    await flush()
    expect(shadowRow.querySelector('.vamis-theme-shadow-custom')).toBeTruthy()
    expect(shadowRow.querySelectorAll('.vamis-shadow-layer-line')).toHaveLength(0)
    ;(shadowRow.querySelector('[data-action="toggle-shadow-plus"]') as HTMLElement).click()
    await flush()
    ;(shadowRow.querySelector('[data-action="add-outer-shadow"]') as HTMLElement).click()
    await flush()
    expect(shadowRow.querySelectorAll('.vamis-shadow-layer-line')).toHaveLength(1)
    setInput(shadowRow.querySelector('[data-field="shadow-x"]'), '0')
    setInput(shadowRow.querySelector('[data-field="shadow-y"]'), '8')
    setInput(shadowRow.querySelector('[data-field="shadow-blur"]'), '16')
    setInput(shadowRow.querySelector('[data-field="shadow-spread"]'), '0')
    await flush()
    expect(rootSchema().themeCss.bodyControlClassName['boxShadow:default']).toBe(
      '0px 8px 16px 0px rgba(0, 0, 0, 0.15)',
    )
    ;(shadowRow.querySelector('[data-action="toggle-shadow-plus"]') as HTMLElement).click()
    await flush()
    ;(shadowRow.querySelector('[data-action="add-inner-shadow"]') as HTMLElement).click()
    await flush()
    expect(rootSchema().themeCss.bodyControlClassName['boxShadow:default']).toContain(
      'inset 0px 8px 16px 0px rgba(0, 0, 0, 0.15)',
    )
    await chooseOption(shadowRow.querySelector('[data-field="shadow-preset"]')!, '无阴影')
    expect('boxShadow:default' in rootSchema().themeCss.bodyControlClassName).toBe(false)
    await chooseOption(shadowRow.querySelector('[data-field="shadow-preset"]')!, '阴影sm')
    expect(rootSchema().themeCss.bodyControlClassName['boxShadow:default']).toBe('0px 1px 2px 0px rgba(0, 0, 0, 0.05)')
    expect(rootSchema().themeCss.bodyControlClassName['background:default']).toBe('#fef3c7')

    const fontRow = el.querySelector('[data-panel-control="theme-font-control"]') as HTMLElement
    await chooseOption(fontRow.querySelector('[data-field="font-size"]')!, '20px')
    await chooseOption(fontRow.querySelector('[data-field="font-weight"]')!, '700')
    await chooseOption(fontRow.querySelector('[data-field="font-line-height"]')!, '1.5倍')
    await chooseOption(fontRow.querySelector('[data-field="font-family"]')!, 'Arial')
    let font = rootSchema().themeCss.bodyControlClassName['font:default']
    expect(font.fontSize).toBe('20px')
    expect(font.color).toBe('#1e3a8a')
    expect(font.fontWeight).toBe('700')
    expect(font.lineHeight).toBe('1.5')
    expect(font['font-family']).toBe('Arial')
    expect('margin' in font).toBe(false)

    ;(fontRow.querySelector('[data-action="toggle-font-senior"]') as HTMLElement).click()
    await flush()
    ;(fontRow.querySelector('[data-text-align="center"]') as HTMLElement).click()
    await flush()
    font = rootSchema().themeCss.bodyControlClassName['font:default']
    expect(font['text-align']).toBe('center')
    const css = formatStyle(
      { bodyControlClassName: { 'font:default': font } },
      [{ key: 'bodyControlClassName', weights: { default: { important: true } } }],
      's1',
    ).value
    expect(css).toContain('line-height: 1.5 !important;')
    expect(css).toContain('font-family: Arial !important;')
    expect(css).toContain('text-align: center !important;')
    ;(fontRow.querySelector('[data-text-align="center"]') as HTMLElement).click()
    await flush()
    expect('text-align' in rootSchema().themeCss.bodyControlClassName['font:default']).toBe(false)
  })
})

describe('Theme custom renderer registration metadata', () => {
  it('registers all theme/css custom renderers with wrap:false and schema metadata', () => {
    for (const type of [
      'theme-color-control',
      'theme-border-control',
      'theme-radius-control',
      'theme-padding-control',
      'theme-shadow-control',
      'theme-font-control',
      'theme-base-fields',
      'css-code-editor',
    ]) {
      const def = resolveRenderer(type)
      expect(def, type).toBeTruthy()
      expect(def?.wrap, type).toBe(false)
      expect(def?.schema?.category, type).toBe('编辑器主题外观')
      expect(def?.schema?.properties?.name, type).toBeTruthy()
    }
  })
})

describe('Page appearance groups via SchemaControls (regions visibility and state select)', () => {
  it('evaluates regions hiddenOn with isVisible and switches ThemeBaseFields state without __editorState', async () => {
    const managerProbe = new EditorManager({ disableBultinPlugin: true }, { type: 'page', body: [] })
    const pageGroups = (new PagePlugin(managerProbe).panelBody!.find((n: SchemaObject) => n.type === 'tabs') as SchemaObject)
    const tabs = pageGroups.tabs as SchemaObject[]
    const appearanceBody = tabs.find((t) => t.title === '外观')!.body as SchemaObject[]
    const asideGroup = appearanceBody.find((g) => g.title === '边栏样式')!
    expect(isVisible(asideGroup, { regions: ['body'] })).toBe(false)
    expect(isVisible(asideGroup, { regions: ['body', 'aside'] })).toBe(true)
    expect(isVisible(appearanceBody[0], { regions: ['body'] })).toBe(true)

    const baseFields = (appearanceBody[0].body as SchemaObject[])[0]
    const { el, rootSchema } = mountPanel({ type: 'page', title: 'T', regions: ['body'], body: [] }, [baseFields])
    await flush()

    const wrapper = el.querySelector('[data-panel-control="theme-base-fields"]') as HTMLElement
    const labels = [...wrapper.querySelectorAll('.vamis-form-item > .vamis-form-item__label')].map(
      (n) => n.textContent?.trim(),
    )
    expect(labels).toEqual(['状态', '边框', '圆角', '边距', '背景', '阴影'])
    expect(baseFields).toBeTruthy()
    expect(wrapper.querySelector('[data-name="themeCss.baseControlClassName.background:default"]')).toBeTruthy()

    const stateTrigger = wrapper.querySelector('[data-field="theme-state"]') as HTMLElement
    await chooseOption(stateTrigger, '悬浮')
    expect(wrapper.querySelector('[data-name="themeCss.baseControlClassName.background:hover"]')).toBeTruthy()
    expect(wrapper.querySelector('[data-name="themeCss.baseControlClassName.background:default"]')).toBeNull()
    expect(JSON.stringify(rootSchema())).not.toContain('__editorState')

    const hoverBg = wrapper.querySelector('[data-name="themeCss.baseControlClassName.background:hover"] .Theme-ColorPicker--input') as HTMLElement
    hoverBg.click()
    await flush()
    const pop = document.body.querySelector('.vamis-theme-color-popover') as HTMLElement
    ;(pop.querySelector('[data-group="品牌色"] .ThemeColorList-content-label') as HTMLElement).click()
    await flush()
    expect(rootSchema().themeCss.baseControlClassName['background:hover']).toBe('var(--colors-brand-5)')
    expect(rootSchema().themeCss.baseControlClassName['background:default']).toBeUndefined()
  })

  it('css field schema uses css-code-editor with standard CSS label (not JSON)', () => {
    const field = cssCodeField('css')
    expect(field.type).toBe('css-code-editor')
    expect(field.label).not.toContain('JSON')
    expect(themeBaseGroup({ title: '基本样式' }).type).toBe('collapse')
  })
})
