// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import {
  TABS_CONTRACT,
  TABS_LOCALES,
  TABS_NON_PROPERTY_FIELDS,
  TABS_PROPERTIES,
  TABS_STYLES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import {
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  openReadonlySourceAndParseYaml,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 tabs label/tip/overflow/onSelect properties and runtime label i18n', () => {
  it('adds 5 runtime fields (23 total before name), switches default collapseLabel via env.translate(more) and core Tabs.close aria while keeping addBtnText default and business script untranslated', async () => {
    const five = ['addBtnText', 'collapseBtnLabel', 'showTip', 'showTipClassName', 'onSelect']
    expect(TABS_PROPERTIES).toHaveLength(24)
    expect(TABS_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(five))
    expect(TABS_PROPERTIES.find((p) => p.name === 'onSelect')).toMatchObject({ valueType: 'string', edit: 'readonly' })

    expect(validateComponentContractLocales(TABS_CONTRACT, TABS_LOCALES)).toEqual([])
    expect(Object.keys(TABS_LOCALES['zh-CN'])).toEqual(Object.keys(TABS_LOCALES['en-US']))
    expect('Tabs.close' in TABS_LOCALES['zh-CN']).toBe(false)
    expect('more' in TABS_LOCALES['zh-CN']).toBe(false)
    expect(makeTranslator('zh-CN')('more')).toBe('更多')
    expect(makeTranslator('en-US')('more')).toBe('More')
    for (const key of Object.keys(TABS_NON_PROPERTY_FIELDS)) expect(TABS_PROPERTIES.some((p) => p.name === key)).toBe(false)
    expect(TABS_STYLES.map((s) => s.labelKey)).toHaveLength(3)

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onSelectScript = 'console.log("biz-select", key)'
    const { el, manager } = await mountBl01Editor(
      {
        type: 'tabs',
        addable: true,
        closable: true,
        collapseOnExceed: 2,
        onSelect: onSelectScript,
        tabs: [
          { title: '甲标签', key: 't1', tip: '业务提示原文' },
          { title: '乙标签', key: 't2' },
          { title: '丙标签', key: 't3' },
          { title: '丁标签', key: 't4' },
        ],
      },
      { vamisEnv },
    )
    const m = manager()
    expect(m.canUndo).toBe(false)
    const moreLabel = () => el.querySelector('[data-editor-canvas] .vamis-tabs__more span')?.textContent?.trim()
    const addLabel = () => el.querySelector('[data-editor-canvas] .vamis-tabs__add span')?.textContent?.trim()
    const closeAria = () => el.querySelector('[data-editor-canvas] .vamis-tabs__close')?.getAttribute('aria-label')

    expect(moreLabel()).toBe('更多')
    expect(addLabel()).toBe('新增')
    expect(closeAria()).toBe('关闭')

    expect(fieldItems(el, 'collapseBtnLabel')).toHaveLength(1)
    expect(fieldItems(el, 'addBtnText')).toHaveLength(1)
    expect(fieldItems(el, 'showTip')).toHaveLength(1)
    expect(fieldItems(el, 'showTipClassName')).toHaveLength(1)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="onSelect"]')).toHaveLength(1)
    expect(fieldItems(el, 'onSelect')).toHaveLength(0)
    const doc = await openReadonlySourceAndParseYaml(el, 'onSelect')
    expect(doc.onSelect).toBe(onSelectScript)
    expect(m.canUndo).toBe(false)

    await setInputValue(fieldInput(el, 'collapseBtnLabel'), '展开更多自定义')
    expect(m.schema.collapseBtnLabel).toBe('展开更多自定义')
    expect(moreLabel()).toBe('展开更多自定义')
    await setInputValue(fieldInput(el, 'collapseBtnLabel'), '')
    expect(m.schema.collapseBtnLabel).toBe('')
    expect(moreLabel()).toBe('更多')
    m.undo()
    await flush()
    expect(m.schema.collapseBtnLabel).toBe('展开更多自定义')
    m.undo()
    await flush()
    expect('collapseBtnLabel' in m.schema).toBe(false)
    expect(moreLabel()).toBe('更多')

    await setInputValue(fieldInput(el, 'addBtnText'), '加一页')
    expect(m.schema.addBtnText).toBe('加一页')
    expect(addLabel()).toBe('加一页')
    m.undo()
    await flush()
    expect('addBtnText' in m.schema).toBe(false)
    expect(addLabel()).toBe('新增')

    await clickSwitch(el, 'showTip')
    expect(m.schema.showTip).toBe(true)
    await setInputValue(fieldInput(el, 'showTipClassName'), 'my-tip-cls')
    expect(m.schema.showTipClassName).toBe('my-tip-cls')
    expect(moreLabel()).toBe('更多')

    vamisEnv.locale = 'en-US'
    await flush()
    expect(moreLabel()).toBe('More')
    expect(closeAria()).toBe('Close')
    expect(addLabel()).toBe('新增')
    expect(fieldItems(el, 'collapseBtnLabel')[0].textContent).toContain('Overflow more label')
    expect(fieldItems(el, 'addBtnText')[0].textContent).toContain('Add button text')
    await switchRightTab(el, 'appearance')
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(3)
    expect(el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Title style')
    expect(el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Tab text custom CSS')
    await switchRightTab(el, 'properties')

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(moreLabel()).toBe('更多')
    expect(closeAria()).toBe('关闭')
    expect(m.schema.showTip).toBe(true)
    expect(m.schema.showTipClassName).toBe('my-tip-cls')
    expect(m.schema.onSelect).toBe(onSelectScript)
  }, 45000)
})
