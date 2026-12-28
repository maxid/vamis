// @vitest-environment happy-dom
import { reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { registerComponentContractLocales } from './event-locale'
import { buildPanelBody } from './panel-metadata'
import { eventsForType } from './event-actions'
import {
  allPanelNodes,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const HOST = ['click', 'mouseenter', 'mouseleave']

interface Sample {
  type: string
  canonical: string
  pascal: string
  sampleField: string
  groupKey: string
  sampleEvent: string
  events: readonly string[]
}

const SAMPLES: readonly Sample[] = [
  { type: 'color', canonical: 'color', pascal: 'Color', sampleField: 'showValue', groupKey: 'Color.group.basic', sampleEvent: 'click', events: HOST },
  { type: 'number', canonical: 'number', pascal: 'Number', sampleField: 'precision', groupKey: 'Number.group.basic', sampleEvent: 'click', events: HOST },
  { type: 'icon', canonical: 'icon', pascal: 'Icon', sampleField: 'icon', groupKey: 'Icon.group.content', sampleEvent: 'click', events: HOST },
  { type: 'progress', canonical: 'progress', pascal: 'Progress', sampleField: 'mode', groupKey: 'Progress.group.basic', sampleEvent: 'click', events: HOST },
  { type: 'qrcode', canonical: 'qrcode', pascal: 'QRCode', sampleField: 'level', groupKey: 'QRCode.group.render', sampleEvent: 'click', events: HOST },
  { type: 'qr-code', canonical: 'qrcode', pascal: 'QRCode', sampleField: 'name', groupKey: 'QRCode.group.content', sampleEvent: 'click', events: HOST },
  { type: 'barcode', canonical: 'barcode', pascal: 'BarCode', sampleField: 'name', groupKey: 'BarCode.group.content', sampleEvent: 'click', events: HOST },
  { type: 'status', canonical: 'status', pascal: 'Status', sampleField: 'value', groupKey: 'Status.group.basic', sampleEvent: 'click', events: HOST },
  { type: 'tag', canonical: 'tag', pascal: 'Tag', sampleField: 'label', groupKey: 'Tag.group.content', sampleEvent: 'mouseenter', events: ['click', 'mouseenter', 'mouseleave', 'close'] },
]

const CANONICAL_SAMPLES = SAMPLES.filter((sample) => sample.type !== 'qr-code')

afterEach(() => {
  for (const sample of CANONICAL_SAMPLES) {
    const lookup = ns.getComponentContractLocales(sample.type)
    if (lookup.status !== 'found') continue
    extendLocale('zh-CN', lookup.locales['zh-CN'])
    extendLocale('en-US', lookup.locales['en-US'])
  }
})

const findLabel = (body: SchemaObject[], fieldName: string) =>
  allPanelNodes(body).find(
    (node) =>
      node.__editorContractField === fieldName ||
      (node.name === fieldName && node.type !== 'collapse'),
  )?.label

describe('B-DispBadge editor i18n host priority and same-instance locale switch', () => {
  it('host preset and subsequent extendLocale overrides win over cover:false contract registration', () => {
    for (const sample of CANONICAL_SAMPLES) {
      const lookup = ns.getComponentContract(sample.canonical)
      if (lookup.status !== 'found') throw new Error(`missing ${sample.type}`)
      const prop = lookup.contract.properties!.find((item) => item.name === sample.sampleField)!
      const event = lookup.contract.events!.find((item) => item.eventName === sample.sampleEvent)!
      const zhKey = prop.labelKey
      const eventKey = event.eventLabel
      extendLocale('zh-CN', { [zhKey]: `HOST_PRESET_${sample.pascal}`, [eventKey]: `HOST_EVENT_${sample.pascal}` })
      expect(findLabel(buildPanelBody(sample.type, { translate: makeTranslator('zh-CN') })!, sample.sampleField)).toBe(
        `HOST_PRESET_${sample.pascal}`,
      )
      expect(
        eventsForType(sample.type, makeTranslator('zh-CN')).find((item) => item.name === sample.sampleEvent)?.label,
      ).toBe(`HOST_EVENT_${sample.pascal}`)
      extendLocale('zh-CN', { [zhKey]: `LATE_HOST_${sample.pascal}`, [eventKey]: `LATE_EVENT_${sample.pascal}` })
      registerComponentContractLocales(sample.type)
      expect(findLabel(buildPanelBody(sample.type, { translate: makeTranslator('zh-CN') })!, sample.sampleField)).toBe(
        `LATE_HOST_${sample.pascal}`,
      )
      expect(
        eventsForType(sample.type, makeTranslator('zh-CN')).find((item) => item.name === sample.sampleEvent)?.label,
      ).toBe(`LATE_EVENT_${sample.pascal}`)
    }
  })

  it('translates option labels through the same translator for enum fields', () => {
    const zh = allPanelNodes(buildPanelBody('tag', { translate: makeTranslator('zh-CN') })!)
    const en = allPanelNodes(buildPanelBody('tag', { translate: makeTranslator('en-US') })!)
    const options = (nodes: SchemaObject[]) =>
      nodes.find((node) => node.__editorContractField === 'displayMode')?.options?.map((option: any) => option.label)
    expect(options(zh)).toEqual(['面性', '线性', '状态'])
    expect(options(en)).toEqual(['Normal', 'Rounded', 'Status'])
    const qrZh = allPanelNodes(buildPanelBody('qrcode', { translate: makeTranslator('zh-CN') })!)
    const qrEn = allPanelNodes(buildPanelBody('qrcode', { translate: makeTranslator('en-US') })!)
    const qrOptions = (nodes: SchemaObject[]) =>
      nodes.find((node) => node.__editorContractField === 'level')?.options?.map((option: any) => option.label)
    expect(qrOptions(qrZh)).toEqual(['低 (L)', '中 (M)', '较高 (Q)', '高 (H)'])
    expect(qrOptions(qrEn)).toEqual(['Low (L)', 'Medium (M)', 'Quartile (Q)', 'High (H)'])
  })

  it('switches one mounted VamisEditor zh->en->zh across all 8 canonicals + qr-code alias without changing Schema or undo', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const body = SAMPLES.map((sample, index) => ({
      type: sample.type,
      name: `badge_${index}`,
      ...(sample.type === 'color'
        ? { value: '#ff0000' }
        : sample.type === 'number'
          ? { value: 12.5, precision: 1 }
          : sample.type === 'icon'
            ? { icon: 'plus' }
            : sample.type === 'progress'
              ? { value: 50 }
              : sample.type === 'qrcode' || sample.type === 'qr-code'
                ? { value: 'hello' }
                : sample.type === 'barcode'
                  ? { value: '12345' }
                  : sample.type === 'status'
                    ? { value: 'success' }
                    : { label: '标签' }),
      onEvent: {
        [sample.sampleEvent]: { actions: [{ actionType: 'toast', msg: `KEEP_BADGE_${index}` }] },
      },
    }))
    const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body }, { vamisEnv })
    const m = manager()

    for (let i = 0; i < SAMPLES.length; i += 1) {
      const sample = SAMPLES[i]
      m.setActiveId(String((m.schema.body as SchemaObject[])[i].$$id || ''))
      await flush(6)
      await switchRightTab(el, 'properties')

      const propLabelOf = (name: string) => {
        const candidates = el.querySelectorAll<HTMLElement>(
          '.vamis-editor-right-panel .vamis-form-item, .vamis-editor-right-panel [data-contract-readonly][data-field-name]',
        )
        const item = Array.from(candidates).find(
          (node) => node.getAttribute('data-name') === name || node.getAttribute('data-field-name') === name,
        )
        return (
          item?.querySelector('.vamis-form-item__label-text')?.textContent?.trim() ||
          item?.querySelector('.vamis-form-item__label')?.textContent?.trim() ||
          ''
        )
      }
      const groupTitle = (title: string) =>
        Array.from(
          el.querySelectorAll<HTMLElement>(
            '.vamis-editor-right-panel .vamis-collapse__header, .vamis-editor-right-panel [class*="collapse"] [class*="title"]',
          ),
        )
          .map((node) => node.textContent?.trim() || '')
          .find((text) => text.includes(title)) || ''

      const localeOf = (locale: 'zh-CN' | 'en-US') => {
        const loc = ns.getComponentContractLocales(sample.type)
        if (loc.status !== 'found') throw new Error(`missing locales ${sample.type}`)
        return loc.locales[locale]
      }
      const lookup = ns.getComponentContract(sample.type)
      if (lookup.status !== 'found') throw new Error(`missing contract ${sample.type}`)
      const sampleProp = lookup.contract.properties!.find((prop) => prop.name === sample.sampleField)!
      const sampleEvent = lookup.contract.events!.find((event) => event.eventName === sample.sampleEvent)!
      const zhLoc = localeOf('zh-CN')
      const enLoc = localeOf('en-US')

      const zhLabel = propLabelOf(sample.sampleField)
      expect(zhLabel, `${sample.type} zh field label`).toBe(zhLoc[sampleProp.labelKey])
      expect(groupTitle(zhLoc[sample.groupKey]), `${sample.type} zh group`).toContain(zhLoc[sample.groupKey])
      const schemaBefore = cleanNodeSourceValue(m.schema)
      const undoBefore = (m as unknown as { undoStack: SchemaObject[] }).undoStack.length
      const activeBefore = m.state.activeId

      vamisEnv.locale = 'en-US'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabelOf(sample.sampleField), `${sample.type} en field label`).toBe(enLoc[sampleProp.labelKey])
      expect(propLabelOf(sample.sampleField)).not.toBe(zhLabel)
      expect(groupTitle(enLoc[sample.groupKey]), `${sample.type} en group`).toContain(enLoc[sample.groupKey])

      await switchRightTab(el, 'events')
      const menu = await openEventMenuNamesAndLabels(el)
      expect(menu.map((item) => item.name), `${sample.type} en event names`).toEqual([...sample.events])
      expect(menu.find((item) => item.name === sample.sampleEvent)?.label).toBe(enLoc[sampleEvent.eventLabel])

      vamisEnv.locale = 'zh-CN'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabelOf(sample.sampleField)).toBe(zhLabel)
      expect(cleanNodeSourceValue(m.schema)).toEqual(schemaBefore)
      expect((m as unknown as { undoStack: SchemaObject[] }).undoStack.length).toBe(undoBefore)
      expect(m.state.activeId).toBe(activeBefore)
      expect(
        Object.keys(
          (((m.schema.body as SchemaObject[])[i].onEvent as Record<string, unknown>) || {}),
        ).filter((key) => !key.startsWith('$$')),
      ).toEqual([sample.sampleEvent])
    }
  }, 300000)
})
