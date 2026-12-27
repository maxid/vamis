// @vitest-environment happy-dom
import { reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { FORM_ITEM_LOCALES } from '../../vamis/src/renderers/FormItem.locale'
import { PICKER_LOCALES } from '../../vamis/src/renderers/form/Picker.locale'
import { INPUT_CITY_LOCALES } from '../../vamis/src/renderers/form/InputCity.locale'
import { INPUT_TREE_LOCALES } from '../../vamis/src/renderers/form/InputTree.locale'
import { TREE_SELECT_LOCALES } from '../../vamis/src/renderers/form/TreeSelect.locale'
import { NESTED_SELECT_LOCALES } from '../../vamis/src/renderers/form/NestedSelect.locale'
import { CHAINED_SELECT_LOCALES } from '../../vamis/src/renderers/form/ChainedSelect.locale'
import { LOCATION_PICKER_LOCALES } from '../../vamis/src/renderers/form/LocationPicker.locale'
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

const PACKS = [PICKER_LOCALES, INPUT_CITY_LOCALES, INPUT_TREE_LOCALES, TREE_SELECT_LOCALES, NESTED_SELECT_LOCALES, CHAINED_SELECT_LOCALES, LOCATION_PICKER_LOCALES]

const SAMPLES = [
  { type: 'picker', sampleField: 'modalTitle' },
  { type: 'input-city', sampleField: 'allowCity' },
  { type: 'input-tree', sampleField: 'enableNodePath' },
  { type: 'tree-select', sampleField: 'maxTagCount' },
  { type: 'nested-select', sampleField: 'checkAllLabel' },
  { type: 'chained-select', sampleField: 'searchPlaceholder' },
  { type: 'location-picker', sampleField: 'getLocationPlaceholder' },
]

describe('B-Opt2 editor i18n host priority and reactive instance locale switch', () => {
  afterEach(() => {
    extendLocale('zh-CN', { 'FormItem.property.name': FORM_ITEM_LOCALES['zh-CN']['FormItem.property.name'] })
    for (const pack of PACKS) {
      extendLocale('en-US', pack['en-US'])
      extendLocale('zh-CN', pack['zh-CN'])
    }
  })

  it('host preset and subsequent extendLocale overrides win over cover:false contract locale registration', () => {
    extendLocale('zh-CN', { 'FormItem.property.name': 'HOST_PRESET_OPT2_NAME' })
    extendLocale('en-US', { 'Picker.property.modalTitle': 'HOST_PRESET_PICKER_MODAL_TITLE' })

    const findLabel = (body: SchemaObject[], fieldName: string) =>
      allPanelNodes(body).find((n) => n.__editorContractField === fieldName || (n.name === fieldName && n.type !== 'collapse'))?.label

    const bZh = buildPanelBody('picker', { translate: makeTranslator('zh-CN') })!
    expect(findLabel(bZh, 'name')).toBe('HOST_PRESET_OPT2_NAME')
    expect(findLabel(buildPanelBody('picker', { translate: makeTranslator('en-US') })!, 'modalTitle')).toBe('HOST_PRESET_PICKER_MODAL_TITLE')

    extendLocale('en-US', { 'Picker.property.modalTitle': 'LATE_COVER_OPT2_MODAL' })
    registerComponentContractLocales('picker')
    expect(findLabel(buildPanelBody('picker', { translate: makeTranslator('en-US') })!, 'modalTitle')).toBe('LATE_COVER_OPT2_MODAL')
  })

  it('switches one mounted VamisEditor zh->en->zh across all 7 selected nodes without mutating Schema/events/undo', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const body = SAMPLES.map((u, i) => ({
      type: u.type,
      name: `f_opt2_${i}`,
      label: `业务标签${i}`,
      options: [{ label: '甲', value: 'a' }, { label: '乙', value: 'b' }],
      onEvent: {
        change: { actions: [{ actionType: 'toast', msg: `KEEP_OPT2_EVT_${i}` }] },
      },
    }))
    const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body }, { vamisEnv })
    const m = manager()

    for (let i = 0; i < SAMPLES.length; i++) {
      const u = SAMPLES[i]
      m.setActiveId(String((m.schema.body as SchemaObject[])[i].$$id || ''))
      await flush(6)
      await switchRightTab(el, 'properties')

      const propLabelOf = (name: string) => {
        const candidates = el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item, .vamis-editor-right-panel [data-contract-readonly][data-field-name]')
        const item = Array.from(candidates).find(
          (n) => n.getAttribute('data-name') === name || n.getAttribute('data-field-name') === name,
        )
        return item?.querySelector('.vamis-form-item__label-text')?.textContent?.trim() || item?.querySelector('.vamis-form-item__label')?.textContent?.trim() || ''
      }
      const zhNameLabel = propLabelOf('name')
      const sampleZhLabel = propLabelOf(u.sampleField)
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
      const zhLoc = locLookup.locales['zh-CN']
      expect(propLabelOf('name')).toBe(enLoc['FormItem.property.name'])
      expect(propLabelOf('name')).not.toBe(zhNameLabel)

      const lookup = ns.getComponentContract(u.type)
      const sampleProp = lookup.status === 'found' ? lookup.contract.properties?.find((p) => p.name === u.sampleField) : undefined
      expect(sampleProp).toBeTruthy()
      expect(propLabelOf(u.sampleField)).toBe(enLoc[sampleProp!.labelKey])
      expect(propLabelOf(u.sampleField)).not.toBe(sampleZhLabel)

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
      expect(propLabelOf(u.sampleField)).toBe(sampleZhLabel)
      expect(zhLoc['FormItem.property.name']).toBeTruthy()
      expect(cleanNodeSourceValue(m.schema)).toEqual(schemaBefore)
      expect((m as unknown as { undoStack: SchemaObject[] }).undoStack.length).toBe(undoBefore)
      expect(m.state.activeId).toBe(activeBefore)
      expect(Object.keys(cleanNodeSourceValue(((m.schema.body as SchemaObject[])[i].onEvent as Record<string, unknown>) || {}) as Record<string, unknown>)).toEqual(['change'])
    }
  }, 120000)
})
