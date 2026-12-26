// @vitest-environment happy-dom
import { createApp, h, reactive } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { describe, expect, it, vi } from 'vitest'
import {
  COLLAPSE_GROUP_CONTRACT,
  COLLAPSE_GROUP_LOCALES,
  COLLAPSE_GROUP_NON_PROPERTY_FIELDS,
  COLLAPSE_GROUP_PROPERTIES,
  COLLAPSE_GROUP_STYLES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { VamisRoot } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  openReadonlySourceAndParseYaml,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 collapse-group properties writeback, complex activeKey/accordions and i18n', () => {
  it('adds enableFieldSetStyle with non-polluting true hint, edits activeKey scalar/readonly array and accordions alias on real canvas, verifies prevented group change keeps updated activeKeys and switches metadata labels', async () => {
    expect(COLLAPSE_GROUP_PROPERTIES).toHaveLength(7)
    expect(COLLAPSE_GROUP_PROPERTIES.map((p) => p.name)).toContain('enableFieldSetStyle')
    expect(COLLAPSE_GROUP_PROPERTIES.find((p) => p.name === 'enableFieldSetStyle')).toMatchObject({ valueType: 'boolean', edit: 'auto', defaultValue: true })
    expect(COLLAPSE_GROUP_STYLES).toEqual([])
    expect(COLLAPSE_GROUP_CONTRACT.styles).toEqual([])
    const byName = new Map(COLLAPSE_GROUP_PROPERTIES.map((p) => [p.name, p]))
    for (const k of Object.keys(COLLAPSE_GROUP_NON_PROPERTY_FIELDS)) expect(byName.has(k)).toBe(false)
    expect(validateComponentContractLocales(COLLAPSE_GROUP_CONTRACT, COLLAPSE_GROUP_LOCALES)).toEqual([])

    const arrGroup = await mountBl01Editor({
      type: 'collapse-group',
      activeKey: ['a', 'b'],
      body: [
        { type: 'collapse', key: 'a', title: '子甲', body: [{ type: 'tpl', tpl: 'A内容' }] },
        { type: 'collapse', key: 'b', title: '子乙', body: [{ type: 'tpl', tpl: 'B内容' }] },
      ],
    })
    expect(fieldItems(arrGroup.el, 'activeKey')).toHaveLength(0)
    expect(arrGroup.el.querySelectorAll('[data-contract-readonly][data-field-name="activeKey"]')).toHaveLength(1)
    const doc = await openReadonlySourceAndParseYaml(arrGroup.el, 'activeKey')
    expect(doc.activeKey).toEqual(['a', 'b'])
    expect(Array.isArray(doc.activeKey)).toBe(true)
    expect(arrGroup.manager().canUndo).toBe(false)

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'collapse-group',
        activeKey: '1',
        accordion: false,
        body: [
          { type: 'collapse', title: '默认键零', body: [{ type: 'tpl', tpl: '零正文' }] },
          { type: 'collapse', title: '默认键一', body: [{ type: 'tpl', tpl: '一正文' }] },
        ],
      },
      { vamisEnv },
    )
    const m = manager()
    expect(fieldItems(el, 'activeKey')).toHaveLength(1)
    const headers = () => Array.from(el.querySelectorAll<HTMLElement>('[data-editor-canvas] .vamis-collapse-group .vamis-collapse__header'))
    expect(headers()[0].getAttribute('aria-expanded')).toBe('false')
    expect(headers()[1].getAttribute('aria-expanded')).toBe('true')

    await setInputValue(fieldInput(el, 'activeKey'), '0')
    expect(m.schema.activeKey).toBe(0)
    expect(typeof m.schema.activeKey).toBe('number')
    await flush(4)
    expect(headers()[0].getAttribute('aria-expanded')).toBe('true')
    expect(headers()[1].getAttribute('aria-expanded')).toBe('false')
    m.undo()
    await flush()
    expect(m.schema.activeKey).toBe('1')

    await clickSwitch(el, 'accordion')
    expect(m.schema.accordion).toBe(true)
    headers()[0].click()
    await flush(8)
    const expandedStates = headers().map((h) => h.getAttribute('aria-expanded'))
    expect(expandedStates).toEqual(['true', 'false'])

    m.setActiveId(String(m.schema.$$id))
    await flush()
    await chooseSelectOption(el, 'expandIconPosition', '右侧')
    expect(m.schema.expandIconPosition).toBe('right')
    expect(el.querySelector('[data-editor-canvas] .vamis-collapse-group')!.classList.contains('icon-position-right')).toBe(true)
    expect(headers()[0].classList.contains('is-icon-right')).toBe(true)

    expect(fieldItems(el, 'enableFieldSetStyle')).toHaveLength(1)
    const fsSw = fieldItems(el, 'enableFieldSetStyle')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(fsSw.checked).toBe(true)
    expect('enableFieldSetStyle' in m.schema).toBe(false)
    await clickSwitch(el, 'enableFieldSetStyle')
    expect(m.schema.enableFieldSetStyle).toBe(false)
    m.undo()
    await flush()
    expect('enableFieldSetStyle' in m.schema).toBe(false)

    const beforeLang = JSON.stringify(m.value)
    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'accordion')[0].textContent).toContain('Accordion mode')
    expect(fieldItems(el, 'enableFieldSetStyle')[0].textContent).toContain('FieldSet style')
    const rightText = el.querySelector('.vamis-editor-right-panel')!.textContent!
    expect(rightText).toContain('Fold options')
    expect(rightText).toContain('Group items')
    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((i) => [i.name, i.label])).toEqual([
      ['change', 'Group active state changed'],
      ['click', 'Click'],
      ['mouseenter', 'Mouse enter'],
      ['mouseleave', 'Mouse leave'],
    ])
    await switchRightTab(el, 'properties')
    await switchRightTab(el, 'appearance')
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(0)
    await switchRightTab(el, 'properties')
    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(fieldItems(el, 'accordion')[0].textContent).toContain('手风琴模式')
    expect(JSON.stringify(m.value)).toBe(beforeLang)

    const accordionsData = [{ title: '别名子项标题', body: '别名子项正文' }]
    const aliasGroup = await mountBl01Editor({ type: 'collapse-group', accordions: accordionsData })
    expect(fieldItems(aliasGroup.el, 'accordions')).toHaveLength(0)
    const aliasDoc = await openReadonlySourceAndParseYaml(aliasGroup.el, 'accordions')
    expect(aliasDoc.accordions).toEqual(accordionsData)
    expect('body' in aliasGroup.manager().schema).toBe(false)

    const rtHost = document.createElement('div')
    document.body.appendChild(rtHost)
    const rtApp = createApp({ render: () => h(VamisRoot as never, { schema: { type: 'collapse-group', accordions: accordionsData }, locale: 'zh-CN' }) })
    rtApp.use(createPinia())
    rtApp.mount(rtHost)
    await flush()
    expect(rtHost.querySelector('.vamis-collapse__title')?.textContent?.trim()).toBe('别名子项标题')
    rtApp.unmount()
    rtHost.remove()

    const preventedGroup = await mountBl01Editor({
      type: 'collapse-group',
      activeKey: ['a'],
      body: [
        { type: 'collapse', key: 'a', title: '阻A', body: 'a' },
        { type: 'collapse', key: 'b', title: '阻B', body: 'b' },
      ],
      onEvent: { change: { actions: [{ actionType: 'preventDefault' }] } },
    })
    const ph = preventedGroup.el.querySelectorAll<HTMLElement>('[data-editor-canvas] .vamis-collapse-group .vamis-collapse__header')
    ph[1].click()
    await flush(8)
    expect(ph[1].getAttribute('aria-expanded')).toBe('true')
  }, 45000)
})
