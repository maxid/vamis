// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import {
  PORTLET_CONTRACT,
  PORTLET_LOCALES,
  PORTLET_NON_PROPERTY_FIELDS,
  PORTLET_PROPERTIES,
  PORTLET_STYLES,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { buildPanelBody } from './panel-metadata'
import {
  allPanelNodes,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 portlet empty styles, style owner and metadata/runtime locale packs', () => {
  it('declares Portlet.defaultTabTitle runtime locale key in contract pack without replacing core keys, verifies styleToComponent inline style on root only and switches metadata labels zh->en->zh', async () => {
    const localeLookup = getComponentContractLocales('portlet')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(localeLookup.locales['zh-CN']['Portlet.defaultTabTitle']).toBe('Tab {{index}}')
    expect(localeLookup.locales['en-US']['Portlet.defaultTabTitle']).toBe('Tab {{index}}')
    expect(validateComponentContractLocales(PORTLET_CONTRACT, PORTLET_LOCALES)).toEqual([])
    expect(Object.keys(PORTLET_LOCALES['zh-CN'])).toEqual(Object.keys(PORTLET_LOCALES['en-US']))
    expect(PORTLET_STYLES).toEqual([])
    for (const key of Object.keys(PORTLET_NON_PROPERTY_FIELDS)) {
      expect(PORTLET_PROPERTIES.some((p) => p.name === key)).toBe(false)
    }
    expect(PORTLET_NON_PROPERTY_FIELDS.style.owner).toContain('styleToComponent')

    const built = buildPanelBody('portlet', { schema: { type: 'portlet' } })!
    expect(allPanelNodes(built).filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'portlet',
        style: { backgroundColor: 'rgb(10, 20, 30)' },
        tabs: [{ title: '业务栏目标题', body: [{ type: 'tpl', tpl: '业务栏目正文' }] }],
        onEvent: { change: { actions: [{ actionType: 'toast', msg: '业务切换原文' }] } },
      },
      { vamisEnv },
    )
    const m = manager()
    const rootBox = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-portlet]')!
    const outerNode = () => rootBox().closest<HTMLElement>('.vamis-node')!
    expect((rootBox().getAttribute('style') || '').toLowerCase()).toContain('background-color')
    expect((outerNode().getAttribute('style') || '').toLowerCase()).not.toContain('background-color')

    expect(fieldItems(el, 'tabsMode')[0].textContent).toContain('栏目样式')
    const schemaBefore = JSON.stringify(m.value)
    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'tabsMode')[0].textContent).toContain('Portlet tabs mode')
    expect(fieldItems(el, 'hideHeader')[0].textContent).toContain('Hide header')
    await switchRightTab(el, 'appearance')
    expect(el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('CSS classes')
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(0)
    expect(fieldItems(el, 'linksClassName')[0].textContent).toContain('Links bar class')
    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((i) => i.label)).toEqual(['Column change', 'Click', 'Mouse enter', 'Mouse leave'])
    await switchRightTab(el, 'properties')
    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(fieldItems(el, 'tabsMode')[0].textContent).toContain('栏目样式')
    expect(JSON.stringify(m.value)).toBe(schemaBefore)
  }, 30000)
})
