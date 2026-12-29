import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const UNITS = [
  { type: 'calendar', prefix: 'Calendar', keys: 30, locales: 'CALENDAR_LOCALES' },
  { type: 'chart', prefix: 'Chart', keys: 63, locales: 'CHART_LOCALES' },
  { type: 'steps', prefix: 'Steps', keys: 31, locales: 'STEPS_LOCALES' },
  { type: 'property', prefix: 'Property', keys: 22, locales: 'PROPERTY_LOCALES' },
  { type: 'sparkline', prefix: 'Sparkline', keys: 18, locales: 'SPARKLINE_LOCALES' },
  { type: 'timeline', prefix: 'Timeline', keys: 33, locales: 'TIMELINE_LOCALES' },
  { type: 'shape', prefix: 'Shape', keys: 24, locales: 'SHAPE_LOCALES' },
  { type: 'slider', prefix: 'Slider', keys: 25, locales: 'SLIDER_LOCALES' },
] as const

const interpParams = (text: string) =>
  [...String(text).matchAll(/(?<!\\)\{\{([^{}]+?)\}\}/g)].map((match) => match[1].trim()).sort()

const bag = ns as unknown as Record<string, any>

describe('B-DispChart pure contracts entry and 8 locale packs', () => {
  it('does not register any contract or runtime locale when importing the pure contracts entry', () => {
    for (const unit of UNITS) {
      expect(makeTranslator('zh-CN')(`${unit.prefix}.property.value`), unit.type).toBe(
        `${unit.prefix}.property.value`,
      )
      expect(makeTranslator('en-US')(`${unit.prefix}.event.click`), unit.type).toBe(
        `${unit.prefix}.event.click`,
      )
    }
    for (const key of [
      'Chart.runtime.echartsMissing',
      'Chart.runtime.configMissing',
      'Chart.runtime.renderFailed',
      'Chart.runtime.apiFailed',
      'Chart.runtime.baiduMapFailed',
    ]) {
      expect(makeTranslator('zh-CN')(key)).toBe(key)
    }
    expect(makeTranslator('zh-CN')('Calendar.action.setValue')).toBe('Calendar.action.setValue')
    expect(makeTranslator('zh-CN')('FormItem.property.name')).toBe('FormItem.property.name')
  })

  it('keeps zh-CN / en-US keys, order, non-empty values, interpolation params and validator diagnostics aligned', () => {
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      expect(lookup.status, unit.type).toBe('found')
      if (lookup.status !== 'found') continue
      const localeLookup = ns.getComponentContractLocales(unit.type)
      expect(localeLookup.status, unit.type).toBe('found')
      if (localeLookup.status !== 'found') continue
      expect(localeLookup.locales, unit.type).toBe(bag[unit.locales])
      expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
      const zh = localeLookup.locales['zh-CN']
      const en = localeLookup.locales['en-US']
      expect(Object.keys(zh), unit.type).toEqual(Object.keys(en))
      expect(Object.keys(zh), `${unit.type} key count`).toHaveLength(unit.keys)
      for (const key of Object.keys(zh)) {
        expect(String(zh[key]).trim(), `${unit.type} zh ${key}`).not.toBe('')
        expect(String(en[key]).trim(), `${unit.type} en ${key}`).not.toBe('')
        expect(interpParams(zh[key]), `${unit.type} interpolation ${key}`).toEqual(interpParams(en[key]))
        expect(key.startsWith(`${unit.prefix}.`), `${unit.type} unexpected locale key ${key}`).toBe(true)
      }
      for (const prop of lookup.contract.properties || []) {
        expect(zh[prop.labelKey], `${unit.type} ${prop.labelKey}`).toBeTruthy()
        expect(en[prop.labelKey], `${unit.type} ${prop.labelKey}`).toBeTruthy()
        for (const option of prop.options || []) {
          expect(zh[option.labelKey], `${unit.type} ${option.labelKey}`).toBeTruthy()
          expect(en[option.labelKey], `${unit.type} ${option.labelKey}`).toBeTruthy()
        }
      }
      for (const event of lookup.contract.events || []) {
        expect(zh[event.eventLabel], `${unit.type} ${event.eventLabel}`).toBeTruthy()
        expect(en[event.eventLabel], `${unit.type} ${event.eventLabel}`).toBeTruthy()
        if (event.description) {
          expect(zh[event.description], `${unit.type} ${event.description}`).toBeTruthy()
          expect(en[event.description], `${unit.type} ${event.description}`).toBeTruthy()
        }
      }
      for (const action of lookup.contract.actions || []) {
        expect(zh[action.actionLabel], `${unit.type} ${action.actionLabel}`).toBeTruthy()
        expect(en[action.actionLabel], `${unit.type} ${action.actionLabel}`).toBeTruthy()
        if (action.description) {
          expect(zh[action.description], `${unit.type} ${action.description}`).toBeTruthy()
          expect(en[action.description], `${unit.type} ${action.description}`).toBeTruthy()
        }
      }
      for (const style of lookup.contract.styles || []) {
        expect(zh[style.labelKey], `${unit.type} ${style.labelKey}`).toBeTruthy()
        expect(en[style.labelKey], `${unit.type} ${style.labelKey}`).toBeTruthy()
        for (const selector of style.selectors || []) {
          expect(zh[selector.labelKey], `${unit.type} ${selector.labelKey}`).toBeTruthy()
          expect(en[selector.labelKey], `${unit.type} ${selector.labelKey}`).toBeTruthy()
        }
      }
    }
  })

  it('exposes distinct component prefixes and the chart runtime pack keys without sharing mutable arrays', () => {
    const seen = new Set<string>()
    for (const unit of UNITS) {
      const localeLookup = ns.getComponentContractLocales(unit.type)
      if (localeLookup.status !== 'found') continue
      for (const key of Object.keys(localeLookup.locales['zh-CN'])) {
        if (key.startsWith(`${unit.prefix}.`)) {
          expect(seen.has(key), `duplicate owned key ${key}`).toBe(false)
          seen.add(key)
        }
      }
    }
    expect(ns.CHART_RUNTIME_LOCALES['zh-CN']?.['Chart.runtime.echartsMissing']).toBe(
      '未安装 echarts，无法绘制图表。已保留 chart 类型占位。',
    )
    expect(ns.CHART_RUNTIME_LOCALES['en-US']?.['Chart.runtime.configMissing']).toBe(
      'Chart requires spec.config or an ECharts option returned by spec.api, but none is configured.',
    )
    expect(ns.CHART_RUNTIME_LOCALES['zh-CN']?.['Chart.runtime.apiFailed']).toBe('chart api 加载失败')
    expect(ns.CHART_LOCALES['zh-CN']?.['Chart.runtime.renderFailed']).toBe('chart 渲染失败')
    expect(ns.CHART_LOCALES['en-US']?.['Chart.runtime.renderFailed']).toBe('Chart rendering failed')
    const propertiesBefore = ns.getComponentContract('chart')
    const propertiesAfter = ns.getComponentContract('chart')
    if (propertiesBefore.status !== 'found' || propertiesAfter.status !== 'found') return
    expect(propertiesBefore.contract.properties).toEqual(propertiesAfter.contract.properties)
  })

  it('declares truthful chart styles, shapes and calendar/chart actions', () => {
    const chart = ns.getComponentContract('chart')
    if (chart.status === 'found') {
      expect(chart.contract.styles).toEqual([
        {
          className: 'baseControlClassName',
          labelKey: 'Chart.style.baseControlClassName',
          states: ['default', 'hover', 'active'],
          capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
          selectors: [
            { labelKey: 'Chart.style.selector.root', selector: 'root', isRoot: true },
            { labelKey: 'Chart.style.selector.child', selector: '.vamis-node' },
          ],
        },
      ])
      expect(chart.contract.actions?.map((action) => action.actionType)).toEqual(['reload', 'setValue'])
    }
    for (const type of ['calendar', 'steps', 'property', 'sparkline', 'timeline', 'shape', 'slider']) {
      const lookup = ns.getComponentContract(type)
      if (lookup.status === 'found') expect(lookup.contract.styles, type).toEqual([])
    }
    const calendar = ns.getComponentContract('calendar')
    if (calendar.status === 'found') {
      expect(calendar.contract.actions?.map((action) => action.actionType)).toEqual(['clear', 'reset', 'setValue'])
    }
    const shape = ns.getComponentContract('shape')
    if (shape.status === 'found') {
      expect(shape.contract.events?.map((event) => event.eventName)).toEqual(['click'])
    }
  })
})
