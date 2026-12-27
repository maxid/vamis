// @vitest-environment happy-dom
import { reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { FORM_ITEM_LOCALES } from '../../vamis/src/renderers/FormItem.locale'
import { SELECT_LOCALES } from '../../vamis/src/renderers/form/Select.locale'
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

const SAMPLES: Array<{ type: string; sampleField: string }> = [
  { type: 'select', sampleField: 'selectMode' },
  { type: 'checkboxes', sampleField: 'optionType' },
  { type: 'radios', sampleField: 'optionType' },
  { type: 'button-group-select', sampleField: 'btnLevel' },
  { type: 'list-select', sampleField: 'itemSchema' },
  { type: 'chart-radios', sampleField: 'chartValueField' },
  { type: 'input-tag', sampleField: 'enableBatchAdd' },
  { type: 'matrix-checkboxes', sampleField: 'singleSelectMode' },
]

describe('B-Opt1 editor i18n host priority and reactive instance locale switch', () => {
  afterEach(() => {
    extendLocale('zh-CN', { 'FormItem.property.name': FORM_ITEM_LOCALES['zh-CN']['FormItem.property.name'] })
    extendLocale('en-US', SELECT_LOCALES['en-US'])
    extendLocale('zh-CN', SELECT_LOCALES['zh-CN'])
  })

  it('host preset and subsequent extendLocale overrides win over cover:false contract locale registration', () => {
    extendLocale('zh-CN', { 'FormItem.property.name': 'HOST_PRESET_FIELD_NAME' })
    extendLocale('en-US', { 'Select.property.selectMode': 'HOST_PRESET_SELECT_MODE' })

    const findLabel = (body: SchemaObject[], fieldName: string) =>
      allPanelNodes(body).find((n) => n.__editorContractField === fieldName || n.name === fieldName && n.type !== 'collapse')?.label

    const bEn = buildPanelBody('select', { translate: makeTranslator('en-US') })!
    const bZh = buildPanelBody('select', { translate: makeTranslator('zh-CN') })!
    expect(findLabel(bZh, 'name')).toBe('HOST_PRESET_FIELD_NAME')
    expect(findLabel(bEn, 'selectMode')).toBe('HOST_PRESET_SELECT_MODE')

    extendLocale('en-US', { 'Select.property.selectMode': 'LATE_COVER_SELECT_MODE' })
    registerComponentContractLocales('select')
    const bLate = buildPanelBody('select', { translate: makeTranslator('en-US') })!
    expect(findLabel(bLate, 'selectMode')).toBe('LATE_COVER_SELECT_MODE')
  })

  it('switches one mounted VamisEditor zh->en->zh across all 8 selected nodes without changing Schema/eventName/undo/selection', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const body = SAMPLES.map((u, i) => ({
      type: u.type,
      name: `f_${i}_${u.type.replace(/-/g, '_')}`,
      label: `业务标签${i}`,
      options: [{ label: '甲', value: 'a' }, { label: '乙', value: 'b' }],
      rows: [{ label: '行1' }],
      columns: [{ label: '列1' }],
      onEvent: {
        change: { actions: [{ actionType: 'toast', msg: `KEEP_EVT_${i}` }] },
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
      const nameZhFromPack = ns.getComponentContractLocales(u.type)
      expect(nameZhFromPack.status).toBe('found')
      if (nameZhFromPack.status !== 'found') continue
      const enLoc = nameZhFromPack.locales['en-US']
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
      expect(menu.find((x) => x.name === 'change')?.label).not.toBe('值变化')

      if (u.type === 'radios') {
        await switchRightTab(el, 'appearance')
        expect(el.querySelector('.vamis-editor-right-panel')?.textContent).toContain('Unselected item box style')
        expect(el.querySelector('.vamis-editor-right-panel')?.textContent).toContain('Radio group root')
      }

      vamisEnv.locale = 'zh-CN'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabelOf('name')).toBe(zhNameLabel)
      expect(propLabelOf(u.sampleField)).toBe(sampleZhLabel)
      expect(cleanNodeSourceValue(m.schema)).toEqual(schemaBefore)
      expect((m as unknown as { undoStack: SchemaObject[] }).undoStack.length).toBe(undoBefore)
      expect(m.state.activeId).toBe(activeBefore)
      expect(Object.keys(cleanNodeSourceValue(((m.schema.body as SchemaObject[])[i].onEvent as Record<string, unknown>) || {}) as Record<string, unknown>)).toEqual(['change'])
    }
  }, 120000)
})
