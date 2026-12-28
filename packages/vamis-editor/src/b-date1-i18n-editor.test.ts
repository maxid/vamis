// @vitest-environment happy-dom
import { reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { FORM_ITEM_LOCALES } from '../../vamis/src/renderers/FormItem.locale'
import { INPUT_DATE_LOCALES } from '../../vamis/src/renderers/form/InputDate.locale'
import { INPUT_MONTH_LOCALES } from '../../vamis/src/renderers/form/InputMonth.locale'
import { INPUT_QUARTER_LOCALES } from '../../vamis/src/renderers/form/InputQuarter.locale'
import { INPUT_YEAR_LOCALES } from '../../vamis/src/renderers/form/InputYear.locale'
import { registerComponentContractLocales } from './event-locale'
import { buildPanelBody } from './panel-metadata'
import {
  allPanelNodes,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const PACKS = [INPUT_DATE_LOCALES, INPUT_MONTH_LOCALES, INPUT_QUARTER_LOCALES, INPUT_YEAR_LOCALES]

const SAMPLES = [
  { type: 'input-date', name: 'd_date', pascal: 'InputDate', sampleField: 'format' },
  { type: 'input-datetime', name: 'd_datetime', pascal: 'InputDate', sampleField: 'timeFormat' },
  { type: 'input-time', name: 'd_time', pascal: 'InputDate', sampleField: 'displayFormat' },
  { type: 'input-month', name: 'd_month', pascal: 'InputMonth', sampleField: 'format' },
  { type: 'input-quarter', name: 'd_quarter', pascal: 'InputQuarter', sampleField: 'valueFormat' },
  { type: 'input-year', name: 'd_year', pascal: 'InputYear', sampleField: 'mobileCalendarMode' },
] as const

describe('B-Date1 editor i18n host priority and mounted locale switch', () => {
  afterEach(() => {
    extendLocale('zh-CN', { 'FormItem.property.name': FORM_ITEM_LOCALES['zh-CN']['FormItem.property.name'] })
    for (const pack of PACKS) {
      extendLocale('en-US', pack['en-US'])
      extendLocale('zh-CN', pack['zh-CN'])
    }
  })

  it('host preset and subsequent extendLocale overrides win over cover:false contract locale registration', () => {
    extendLocale('zh-CN', { 'FormItem.property.name': 'HOST_PRESET_DATE_NAME' })
    extendLocale('en-US', { 'InputDate.property.format': 'HOST_PRESET_DATE_FORMAT' })
    extendLocale('zh-CN', { 'InputMonth.property.format': 'HOST_PRESET_MONTH_FORMAT' })

    const findLabel = (body: SchemaObject[], fieldName: string) =>
      allPanelNodes(body).find((n) => n.__editorContractField === fieldName || (n.name === fieldName && n.type !== 'collapse'))?.label

    expect(findLabel(buildPanelBody('input-date', { translate: makeTranslator('zh-CN') })!, 'name')).toBe('HOST_PRESET_DATE_NAME')
    expect(findLabel(buildPanelBody('input-date', { translate: makeTranslator('en-US') })!, 'format')).toBe('HOST_PRESET_DATE_FORMAT')
    expect(findLabel(buildPanelBody('input-datetime', { translate: makeTranslator('en-US') })!, 'format')).toBe('HOST_PRESET_DATE_FORMAT')
    expect(findLabel(buildPanelBody('input-month', { translate: makeTranslator('zh-CN') })!, 'format')).toBe('HOST_PRESET_MONTH_FORMAT')

    extendLocale('en-US', { 'InputDate.property.format': 'LATE_COVER_DATE_FORMAT' })
    registerComponentContractLocales('input-date')
    expect(findLabel(buildPanelBody('input-date', { translate: makeTranslator('en-US') })!, 'format')).toBe('LATE_COVER_DATE_FORMAT')
  })

  it('switches one mounted VamisEditor zh->en->zh across all 6 date types without changing Schema or undo', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const body = SAMPLES.map((u, i) => ({
      type: u.type,
      name: `${u.name}_${i}`,
      label: `业务日期${i}`,
      format: 'YYYY-MM-DD',
      onEvent: {
        change: { actions: [{ actionType: 'toast', msg: `KEEP_DATE_EVT_${i}` }] },
      },
    }))
    const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body }, { vamisEnv })
    const m = manager()

    for (let i = 0; i < SAMPLES.length; i += 1) {
      const u = SAMPLES[i]
      m.setActiveId(String((m.schema.body as SchemaObject[])[i].$$id || ''))
      await flush(6)
      await switchRightTab(el, 'properties')

      const propLabelOf = (name: string) => {
        const candidates = el.querySelectorAll<HTMLElement>(
          '.vamis-editor-right-panel .vamis-form-item, .vamis-editor-right-panel [data-contract-readonly][data-field-name]',
        )
        const item = Array.from(candidates).find(
          (n) => n.getAttribute('data-name') === name || n.getAttribute('data-field-name') === name,
        )
        return (
          item?.querySelector('.vamis-form-item__label-text')?.textContent?.trim() ||
          item?.querySelector('.vamis-form-item__label')?.textContent?.trim() ||
          ''
        )
      }
      const groupTitle = (title: string) =>
        Array.from(el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-collapse__header, .vamis-editor-right-panel [class*="collapse"] [class*="title"]'))
          .map((n) => n.textContent?.trim() || '')
          .find((t) => t.includes(title)) || ''

      const zhNameLabel = propLabelOf('name')
      const zhSampleLabel = propLabelOf(u.sampleField)
      const zhLookup = ns.getComponentContractLocales(u.type)
      if (zhLookup.status !== 'found') throw new Error('missing zh locales')
      const zhLoc = zhLookup.locales['zh-CN']
      const zhProp = ns.getComponentContract(u.type)
      const samplePropZh = zhProp.status === 'found' ? zhProp.contract.properties?.find((p) => p.name === u.sampleField) : undefined
      expect(zhSampleLabel).toBe(zhLoc[samplePropZh!.labelKey])
      const zhGroup = groupTitle('格式与显示')
      expect(zhGroup).toContain(zhLoc[`${u.pascal}.group.format`])
      const schemaBefore = cleanNodeSourceValue(m.schema)
      const undoBefore = (m as unknown as { undoStack: SchemaObject[] }).undoStack.length
      const activeBefore = m.state.activeId

      vamisEnv.locale = 'en-US'
      await flush(14)
      await switchRightTab(el, 'properties')
      const locLookup = ns.getComponentContractLocales(u.type)
      expect(locLookup.status).toBe('found')
      if (locLookup.status !== 'found') continue
      const enLoc = locLookup.locales['en-US']
      expect(propLabelOf('name')).toBe(enLoc['FormItem.property.name'])
      expect(propLabelOf('name')).not.toBe(zhNameLabel)

      const lookup = ns.getComponentContract(u.type)
      const sampleProp = lookup.status === 'found' ? lookup.contract.properties?.find((p) => p.name === u.sampleField) : undefined
      expect(sampleProp).toBeTruthy()
      expect(propLabelOf(u.sampleField)).toBe(enLoc[sampleProp!.labelKey])
      expect(propLabelOf(u.sampleField)).not.toBe(zhSampleLabel)
      expect(groupTitle(enLoc['InputDate.group.format'] || enLoc['InputMonth.group.format'] || enLoc['InputQuarter.group.format'] || enLoc['InputYear.group.format'])).toContain(
        enLoc['InputDate.group.format'] || enLoc['InputMonth.group.format'] || enLoc['InputQuarter.group.format'] || enLoc['InputYear.group.format'],
      )

      await switchRightTab(el, 'events')
      const menu = await openEventMenuNamesAndLabels(el)
      const expectedEvents = lookup.status === 'found' ? lookup.contract.events!.map((e) => e.eventName) : []
      expect(menu.map((x) => x.name)).toEqual(expectedEvents)
      const changeEv = lookup.status === 'found' ? lookup.contract.events?.find((e) => e.eventName === 'change') : undefined
      expect(menu.find((x) => x.name === 'change')?.label).toBe(enLoc[changeEv!.eventLabel])

      vamisEnv.locale = 'zh-CN'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabelOf('name')).toBe(zhNameLabel)
      expect(propLabelOf(u.sampleField)).toBe(zhSampleLabel)
      expect(cleanNodeSourceValue(m.schema)).toEqual(schemaBefore)
      expect((m as unknown as { undoStack: SchemaObject[] }).undoStack.length).toBe(undoBefore)
      expect(m.state.activeId).toBe(activeBefore)
      expect(Object.keys(cleanNodeSourceValue(((m.schema.body as SchemaObject[])[i].onEvent as Record<string, unknown>) || {}) as Record<string, unknown>)).toEqual(['change'])
    }
  }, 180000)
})
