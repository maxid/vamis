// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import {
  PAGINATION_CONTRACT,
  PAGINATION_LOCALES,
  PAGINATION_NON_PROPERTY_FIELDS,
  PAGINATION_PROPERTIES,
  PAGINATION_STYLES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { buildPanelBody } from './panel-metadata'
import {
  allPanelNodes,
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  fieldItems,
  fieldNumberInput,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 pagination remaining runtime fields, empty styles and i18n', () => {
  it('adds mobileUI/maxButtons/ellipsisPageGap/name/popOverContainerSelector, switches core Pagination aria/totalText and metadata labels without duplicating core locale keys', async () => {
    const expectedExtra = ['mobileUI', 'maxButtons', 'ellipsisPageGap', 'name', 'popOverContainerSelector']
    expect(PAGINATION_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(expectedExtra))
    const byName = new Map(PAGINATION_PROPERTIES.map((p) => [p.name, p]))
    expect(byName.get('mobileUI')).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(byName.get('mobileUI')?.defaultValue).toBeUndefined()
    expect(byName.get('maxButtons')).toMatchObject({ valueType: 'number', edit: 'auto' })
    expect(byName.get('maxButtons')?.defaultValue).toBeUndefined()
    expect(byName.get('ellipsisPageGap')).toMatchObject({ valueType: 'number', edit: 'auto' })
    expect(byName.get('name')).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(byName.get('popOverContainerSelector')).toMatchObject({ valueType: 'string', edit: 'auto' })

    expect(PAGINATION_STYLES).toEqual([])
    expect(validateComponentContractLocales(PAGINATION_CONTRACT, PAGINATION_LOCALES)).toEqual([])
    expect(Object.keys(PAGINATION_LOCALES['zh-CN'])).toEqual(Object.keys(PAGINATION_LOCALES['en-US']))
    for (const key of Object.keys(PAGINATION_NON_PROPERTY_FIELDS)) expect(byName.has(key)).toBe(false)
    for (const coreKey of ['Pagination.prev', 'Pagination.next', 'Pagination.goto', 'Pagination.go', 'Pagination.totalCount', 'Pagination.totalPage', 'Pagination.select']) {
      expect(coreKey in PAGINATION_LOCALES['zh-CN']).toBe(false)
      expect(makeTranslator('zh-CN')(coreKey)).not.toBe(coreKey)
      expect(makeTranslator('en-US')(coreKey)).not.toBe(coreKey)
    }

    const built = buildPanelBody('pagination', { schema: { type: 'pagination' } })!
    expect(allPanelNodes(built).filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'pagination',
        total: 100,
        perPage: 10,
        layout: ['total', 'pager'],
        mode: 'normal',
        mobileUI: false,
        bodyClassName: 'biz-pg-cls',
        onEvent: { change: { actions: [{ actionType: 'toast', msg: '业务分页文案' }] } },
      },
      { vamisEnv },
    )
    const m = manager()
    const box = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-pagination]')!
    const prevAria = () => box().querySelector('li[data-pager="prev"] span[aria-label]')?.getAttribute('aria-label')
    const nextAria = () => box().querySelector('li[data-pager="next"] span[aria-label]')?.getAttribute('aria-label')
    expect(prevAria()).toBe('上一页')
    expect(nextAria()).toBe('下一页')
    expect(box().querySelector('[data-pagination="total"]')?.textContent?.trim()).toBe('共 100 条')

    expect(byName.get('mobileUI')).toBeTruthy()
    expect(fieldItems(el, 'mobileUI')).toHaveLength(1)
    expect(fieldItems(el, 'maxButtons')).toHaveLength(1)
    expect(fieldItems(el, 'ellipsisPageGap')).toHaveLength(1)
    expect(fieldItems(el, 'name')).toHaveLength(1)
    expect(fieldItems(el, 'popOverContainerSelector')).toHaveLength(1)

    await setInputValue(fieldNumberInput(el, 'maxButtons'), '7')
    expect(m.schema.maxButtons).toBe(7)
    await setInputValue(fieldNumberInput(el, 'ellipsisPageGap'), '3')
    expect(m.schema.ellipsisPageGap).toBe(3)
    m.undo()
    await flush()
    expect(m.schema.ellipsisPageGap).toBeUndefined()
    m.redo()
    await flush()
    expect(m.schema.ellipsisPageGap).toBe(3)

    await setInputValue(fieldInput(el, 'name'), 'pageNum')
    expect(m.schema.name).toBe('pageNum')
    m.undo()
    await flush()
    expect('name' in m.schema).toBe(false)
    await setInputValue(fieldInput(el, 'popOverContainerSelector'), '.biz-pop-container')
    expect(m.schema.popOverContainerSelector).toBe('.biz-pop-container')

    await clickSwitch(el, 'mobileUI')
    expect(m.schema.mobileUI).toBe(true)
    expect(box().getAttribute('data-mobile')).toBe('true')
    expect(box().querySelector('[data-pagination="simple-input"]')).toBeTruthy()
    m.undo()
    await flush()
    expect(m.schema.mobileUI).toBe(false)

    const jsonBeforeSwitch = JSON.stringify(m.value)
    vamisEnv.locale = 'en-US'
    await flush()
    expect(prevAria()).toBe('Previous page')
    expect(nextAria()).toBe('Next page')
    expect(box().querySelector('[data-pagination="total"]')?.textContent?.trim()).toBe('total 100 items')
    expect(fieldItems(el, 'perPage')[0].textContent).toContain('Items per page')
    expect(fieldItems(el, 'maxButtons')[0].textContent).toContain('Max page buttons')
    expect(fieldItems(el, 'ellipsisPageGap')[0].textContent).toContain('Ellipsis page gap')
    expect(fieldItems(el, 'mobileUI')[0].textContent).toContain('Mobile UI')
    expect(el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Widget toggles')

    await switchRightTab(el, 'events')
    const menuEn = await openEventMenuNamesAndLabels(el)
    expect(menuEn.map((i) => i.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(menuEn.map((i) => i.label)).toEqual(['Page change', 'Click', 'Mouse enter', 'Mouse leave'])
    await switchRightTab(el, 'properties')

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(prevAria()).toBe('上一页')
    expect(nextAria()).toBe('下一页')
    expect(fieldItems(el, 'perPage')[0].textContent).toContain('每页条数')
    expect(JSON.stringify(m.value)).toBe(jsonBeforeSwitch)

    const hostOverride = await mountBl01Editor(
      { type: 'pagination', total: 50 },
      {
        vamisEnv: {
          locale: 'zh-CN',
          translate: (k: string, d?: Record<string, unknown>) =>
            k === 'Pagination.property.maxButtons' ? '宿主最大页码标签' : makeTranslator('zh-CN')(k, d),
        },
      },
    )
    expect(fieldItems(hostOverride.el, 'maxButtons')[0].textContent).toContain('宿主最大页码标签')
  }, 45000)
})
