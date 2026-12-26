// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { PORTLET_PROPERTIES } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import {
  chooseSelectOption,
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

describe('B-L02 portlet real editor property writeback and complex slot fidelity', () => {
  it('adds activeKey and 3 region class fields, writes tabsMode/description/hideHeader/activeKey and classes with undo/redo while keeping tabs/toolbar arrays non-stringified', async () => {
    const four = ['activeKey', 'tabsClassName', 'linksClassName', 'contentClassName']
    expect(PORTLET_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(four))
    expect(PORTLET_PROPERTIES).toHaveLength(12)
    const byName = new Map(PORTLET_PROPERTIES.map((p) => [p.name, p]))
    expect(byName.get('activeKey')).toMatchObject({ valueType: 'string', edit: 'custom' })
    for (const k of ['tabsClassName', 'linksClassName', 'contentClassName']) expect(byName.get(k)).toMatchObject({ valueType: 'string', edit: 'auto' })

    const tabs = [
      { title: '栏目一', hash: 'sec-a', body: [{ type: 'tpl', tpl: '正文甲内容' }], toolbar: [{ label: '子栏按钮A' }] },
      { title: '栏目二', key: 'sec-b', body: [{ type: 'tpl', tpl: '正文乙内容' }] },
    ]
    const toolbar = [{ label: '全局按钮', level: 'primary' }]
    const { el, manager } = await mountBl01Editor({
      type: 'portlet',
      tabsMode: 'line',
      description: '初始说明',
      tabs,
      toolbar,
      hideHeader: false,
    })
    const m = manager()
    expect(m.canUndo).toBe(false)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="tabs"]')).toHaveLength(1)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="toolbar"]')).toHaveLength(1)
    expect(fieldItems(el, 'tabs')).toHaveLength(0)
    expect((await openReadonlySourceAndParseYaml(el, 'tabs')).tabs).toEqual(tabs)
    expect((await openReadonlySourceAndParseYaml(el, 'toolbar')).toolbar).toEqual(toolbar)
    expect(m.canUndo).toBe(false)

    const box = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-portlet]')!
    const tabsRoot = () => box().querySelector<HTMLElement>('.vamis-tabs')!
    expect(box().getAttribute('data-mode')).toBe('line')
    expect(box().querySelector('[data-vamis-portlet-desc]')?.textContent?.trim()).toBe('初始说明')

    await setInputValue(fieldInput(el, 'description'), '说明 ${bizTag} 模板')
    expect(m.schema.description).toBe('说明 ${bizTag} 模板')
    expect(box().querySelector('[data-vamis-portlet-desc]')?.textContent || '').not.toContain('${bizTag}')
    m.undo()
    await flush()
    expect(m.schema.description).toBe('初始说明')

    await chooseSelectOption(el, 'tabsMode', '卡片标签')
    expect(m.schema.tabsMode).toBe('card')
    expect(box().getAttribute('data-mode')).toBe('card')
    expect(tabsRoot().classList.contains('vamis-tabs--card')).toBe(true)
    m.undo()
    await flush()
    expect(m.schema.tabsMode).toBe('line')

    await clickSwitch(el, 'hideHeader')
    expect(m.schema.hideHeader).toBe(true)
    expect(box().getAttribute('data-header')).toBe('hidden')
    expect(box().querySelector('.vamis-tabs__nav')).toBeNull()
    m.undo()
    await flush()
    expect(m.schema.hideHeader).toBe(false)
    expect(box().querySelector('.vamis-tabs__nav')).toBeTruthy()

    const links = () => Array.from(box().querySelectorAll<HTMLElement>('.vamis-tabs__link'))
    expect(links()).toHaveLength(2)
    expect(links()[0].classList.contains('is-active')).toBe(true)
    await setInputValue(fieldInput(el, 'activeKey'), 'sec-b')
    expect(m.schema.activeKey).toBe('sec-b')
    expect(links()[1].classList.contains('is-active')).toBe(true)
    expect(box().querySelector('.vamis-tabs__pane.is-active')?.textContent).toContain('正文乙内容')

    await setInputValue(fieldInput(el, 'activeKey'), '0')
    expect(m.schema.activeKey).toBe(0)
    expect(typeof m.schema.activeKey).toBe('number')
    expect(links()[0].classList.contains('is-active')).toBe(true)
    m.undo()
    await flush()
    expect(m.schema.activeKey).toBe('sec-b')

    await switchRightTab(el, 'appearance')
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(0)
    await setInputValue(fieldInput(el, 'tabsClassName'), 'my-portlet-tabs')
    await setInputValue(fieldInput(el, 'linksClassName'), 'my-portlet-links')
    await setInputValue(fieldInput(el, 'contentClassName'), 'my-portlet-content')
    expect(tabsRoot().classList.contains('my-portlet-tabs')).toBe(true)
    expect(box().querySelector('.vamis-tabs__links')!.classList.contains('my-portlet-links')).toBe(true)
    expect(box().querySelector('.vamis-tabs__content')!.classList.contains('my-portlet-content')).toBe(true)
    m.undo()
    await flush()
    expect('contentClassName' in m.schema).toBe(false)
    expect(m.schema.tabsClassName).toBe('my-portlet-tabs')
  }, 45000)
})
