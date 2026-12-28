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
  { type: 'calendar', canonical: 'calendar', pascal: 'Calendar', sampleField: 'format', groupKey: 'Calendar.group.basic', sampleEvent: 'change', events: ['change', 'click', 'mouseenter', 'mouseleave'] },
  { type: 'chart', canonical: 'chart', pascal: 'Chart', sampleField: 'width', groupKey: 'Chart.group.display', sampleEvent: 'init', events: ['init', 'click', 'mouseover', 'legendselectchanged', 'finished'] },
  { type: 'steps', canonical: 'steps', pascal: 'Steps', sampleField: 'mode', groupKey: 'Steps.group.display', sampleEvent: 'mouseenter', events: HOST },
  { type: 'property', canonical: 'property', pascal: 'Property', sampleField: 'title', groupKey: 'Property.group.basic', sampleEvent: 'click', events: HOST },
  { type: 'sparkline', canonical: 'sparkline', pascal: 'Sparkline', sampleField: 'width', groupKey: 'Sparkline.group.display', sampleEvent: 'mouseenter', events: HOST },
  { type: 'timeline', canonical: 'timeline', pascal: 'Timeline', sampleField: 'direction', groupKey: 'Timeline.group.basic', sampleEvent: 'click', events: HOST },
  { type: 'shape', canonical: 'shape', pascal: 'Shape', sampleField: 'shapeType', groupKey: 'Shape.group.basic', sampleEvent: 'click', events: ['click'] },
  { type: 'slider', canonical: 'slider', pascal: 'Slider', sampleField: 'bodyWidth', groupKey: 'Slider.group.basic', sampleEvent: 'leftShow', events: ['leftShow', 'leftHide', 'rightShow', 'rightHide', ...HOST] },
]

afterEach(() => {
  for (const sample of SAMPLES) {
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

describe('B-DispChart editor i18n host priority and same-instance locale switch', () => {
  it('host preset and subsequent extendLocale overrides win over cover:false contract registration', () => {
    for (const sample of SAMPLES) {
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
    const zh = allPanelNodes(buildPanelBody('steps', { translate: makeTranslator('zh-CN') })!)
    const en = allPanelNodes(buildPanelBody('steps', { translate: makeTranslator('en-US') })!)
    const options = (nodes: SchemaObject[], name: string) =>
      nodes.find((node) => node.__editorContractField === name)?.options?.map((option: any) => option.label)
    expect(options(zh, 'mode')).toEqual(['水平', '垂直', '简洁'])
    expect(options(en, 'mode')).toEqual(['Horizontal', 'Vertical', 'Simple'])
    const timelineZh = allPanelNodes(buildPanelBody('timeline', { translate: makeTranslator('zh-CN') })!)
    const timelineEn = allPanelNodes(buildPanelBody('timeline', { translate: makeTranslator('en-US') })!)
    expect(options(timelineZh, 'direction')).toEqual(['垂直', '水平'])
    expect(options(timelineEn, 'direction')).toEqual(['Vertical', 'Horizontal'])
    expect(options(timelineZh, 'mode')).toEqual(['左侧', '右侧', '交错', '上方', '下方'])
    expect(options(timelineEn, 'mode')).toEqual(['Left', 'Right', 'Alternate', 'Top', 'Bottom'])
    const shapeZh = allPanelNodes(buildPanelBody('shape', { translate: makeTranslator('zh-CN') })!)
    const shapeEn = allPanelNodes(buildPanelBody('shape', { translate: makeTranslator('en-US') })!)
    expect(options(shapeZh, 'strokeType')).toEqual(['实线', '虚线', '点线'])
    expect(options(shapeEn, 'strokeType')).toEqual(['Line', 'Dash', 'Dot'])
  })

  it('switches one mounted VamisEditor zh->en->zh across all 8 canonicals without changing Schema or undo', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const body = SAMPLES.map((sample, index) => ({
      type: sample.type,
      name: `chart_${index}`,
      ...(sample.type === 'calendar'
        ? { value: '2026-12-28' }
        : sample.type === 'chart'
          ? { config: { series: [] } }
          : sample.type === 'steps'
            ? { steps: [{ title: 'A' }] }
            : sample.type === 'property'
              ? { title: '属性', items: [] }
              : sample.type === 'sparkline'
                ? { value: [1, 2] }
                : sample.type === 'timeline'
                  ? { items: [] }
                  : sample.type === 'shape'
                    ? { shapeType: 'square' }
                    : { body: [] }),
      onEvent: {
        [sample.sampleEvent]: { actions: [{ actionType: 'toast', msg: `KEEP_CHART_${index}` }] },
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
