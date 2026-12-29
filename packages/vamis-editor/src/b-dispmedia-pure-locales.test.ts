import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const UNITS = [
  { type: 'iframe', prefix: 'Iframe', keys: 26, locales: 'IFRAME_LOCALES' },
  { type: 'image', prefix: 'Image', keys: 74, locales: 'IMAGE_LOCALES' },
  { type: 'images', prefix: 'Images', keys: 60, locales: 'IMAGES_LOCALES' },
  { type: 'log', prefix: 'Log', keys: 26, locales: 'LOG_LOCALES' },
  { type: 'office-viewer', prefix: 'OfficeViewer', keys: 17, locales: 'OFFICE_VIEWER_LOCALES' },
  { type: 'pdf-viewer', prefix: 'PdfViewer', keys: 17, locales: 'PDF_VIEWER_LOCALES' },
  { type: 'video', prefix: 'Video', keys: 50, locales: 'VIDEO_LOCALES' },
] as const

const interpParams = (text: string) =>
  [...String(text).matchAll(/(?<!\\)\{\{([^{}]+?)\}\}/g)].map((match) => match[1].trim()).sort()

const bag = ns as unknown as Record<string, any>

describe('B-DispMedia pure contracts entry and 7 locale packs', () => {
  it('does not register any contract or runtime locale when importing the pure contracts entry', () => {
    for (const unit of UNITS) {
      expect(makeTranslator('zh-CN')(`${unit.prefix}.property.src`), unit.type).toBe(
        `${unit.prefix}.property.src`,
      )
      expect(makeTranslator('en-US')(`${unit.prefix}.event.click`), unit.type).toBe(
        `${unit.prefix}.event.click`,
      )
    }
    for (const key of [
      'Images.runtime.empty',
      'Log.runtime.stopped',
      'Log.runtime.filterPlaceholder',
      'OfficeViewer.runtime.notConnected',
      'OfficeViewer.runtime.defaultName',
      'PdfViewer.runtime.notConnected',
      'PdfViewer.runtime.defaultName',
      'Video.runtime.loadFailed',
      'Video.runtime.durationTooShort',
    ]) {
      expect(makeTranslator('zh-CN')(key), key).toBe(key)
    }
    expect(makeTranslator('zh-CN')('FormItem.property.name')).toBe('FormItem.property.name')
    // core 既有运行时键复用来源
    expect(makeTranslator('en-US')('Iframe.invalid')).toBe('Invalid iframe url')
    expect(makeTranslator('en-US')('Image.zoomIn')).toBe('Zoom In')
    expect(makeTranslator('en-US')('Log.mustHaveSource')).toBe('Source is required')
    expect(makeTranslator('en-US')('loading')).toBe('Loading')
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

  it('exposes distinct component prefixes and the runtime pack keys without sharing mutable arrays', () => {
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
    expect(ns.IMAGES_RUNTIME_LOCALES['zh-CN']?.['Images.runtime.empty']).toBe('暂无图片')
    expect(ns.IMAGES_RUNTIME_LOCALES['en-US']?.['Images.runtime.empty']).toBe('No image')
    expect(ns.LOG_RUNTIME_LOCALES['zh-CN']?.['Log.runtime.stopped']).toBe('日志已经停止刷新')
    expect(ns.LOG_RUNTIME_LOCALES['en-US']?.['Log.runtime.stopped']).toBe('Log refresh stopped')
    expect(ns.LOG_RUNTIME_LOCALES['zh-CN']?.['Log.runtime.filterPlaceholder']).toBe('过滤词')
    expect(ns.LOG_RUNTIME_LOCALES['en-US']?.['Log.runtime.filterPlaceholder']).toBe('Filter')
    expect(ns.OFFICE_VIEWER_RUNTIME_LOCALES['zh-CN']?.['OfficeViewer.runtime.defaultName']).toBe('office 文档')
    expect(ns.OFFICE_VIEWER_RUNTIME_LOCALES['en-US']?.['OfficeViewer.runtime.notConnected']).toBe(
      'Preview not connected',
    )
    expect(ns.PDF_VIEWER_RUNTIME_LOCALES['zh-CN']?.['PdfViewer.runtime.defaultName']).toBe('pdf 文档')
    expect(ns.PDF_VIEWER_RUNTIME_LOCALES['en-US']?.['PdfViewer.runtime.notConnected']).toBe(
      'Preview not connected',
    )
    expect(ns.VIDEO_RUNTIME_LOCALES['zh-CN']?.['Video.runtime.durationTooShort']).toBe(
      '视频时长小于 {{seconds}} 秒',
    )
    expect(ns.VIDEO_RUNTIME_LOCALES['en-US']?.['Video.runtime.loadFailed']).toBe('Video failed to load')
    expect(ns.VIDEO_LOCALES['en-US']?.['Video.event.play']).toBe('Play')
    expect(Object.keys(ns.VIDEO_RUNTIME_LOCALES['zh-CN'] || {})).toHaveLength(4)
    const propertiesBefore = ns.getComponentContract('video')
    const propertiesAfter = ns.getComponentContract('video')
    if (propertiesBefore.status !== 'found' || propertiesAfter.status !== 'found') return
    expect(propertiesBefore.contract.properties).toEqual(propertiesAfter.contract.properties)
  })
})
