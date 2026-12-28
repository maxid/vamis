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
  initial: SchemaObject
}

const SAMPLES: readonly Sample[] = [
  {
    type: 'iframe',
    canonical: 'iframe',
    pascal: 'Iframe',
    sampleField: 'allow',
    groupKey: 'Iframe.group.embed',
    sampleEvent: 'click',
    events: HOST,
    initial: { type: 'iframe', src: '/embed', allow: 'camera' },
  },
  {
    type: 'image',
    canonical: 'image',
    pascal: 'Image',
    sampleField: 'thumbMode',
    groupKey: 'Image.group.display',
    sampleEvent: 'click',
    events: HOST,
    initial: { type: 'image', src: '/a.png', thumbMode: 'cover' },
  },
  {
    type: 'images',
    canonical: 'images',
    pascal: 'Images',
    sampleField: 'displayMode',
    groupKey: 'Images.group.display',
    sampleEvent: 'mouseenter',
    events: HOST,
    initial: { type: 'images', options: ['/a.png'], displayMode: 'thumb' },
  },
  {
    type: 'log',
    canonical: 'log',
    pascal: 'Log',
    sampleField: 'autoScroll',
    groupKey: 'Log.group.display',
    sampleEvent: 'click',
    events: HOST,
    initial: { type: 'log', source: 'static line', autoScroll: true },
  },
  {
    type: 'office-viewer',
    canonical: 'office-viewer',
    pascal: 'OfficeViewer',
    sampleField: 'name',
    groupKey: 'OfficeViewer.group.basic',
    sampleEvent: 'mouseenter',
    events: HOST,
    initial: { type: 'office-viewer', src: '/a.docx', name: 'docName' },
  },
  {
    type: 'pdf-viewer',
    canonical: 'pdf-viewer',
    pascal: 'PdfViewer',
    sampleField: 'name',
    groupKey: 'PdfViewer.group.basic',
    sampleEvent: 'click',
    events: HOST,
    initial: { type: 'pdf-viewer', src: '/a.pdf', name: 'pdfName' },
  },
  {
    type: 'video',
    canonical: 'video',
    pascal: 'Video',
    sampleField: 'autoPlay',
    groupKey: 'Video.group.playback',
    sampleEvent: 'play',
    events: ['play', 'pause', 'ended', ...HOST],
    initial: { type: 'video', src: '/v.mp4', autoPlay: true },
  },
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

describe('B-DispMedia editor i18n host priority and same-instance locale switch', () => {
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
    const options = (type: string, locale: 'zh-CN' | 'en-US', name: string) => {
      const nodes = allPanelNodes(buildPanelBody(type, { translate: makeTranslator(locale) })!)
      return nodes.find((node) => node.__editorContractField === name)?.options?.map((option: any) => option.label)
    }
    expect(options('image', 'zh-CN', 'thumbMode')).toEqual(['完整显示', '铺满裁剪', '撑满宽度', '撑满高度', '高度拉伸'])
    expect(options('image', 'en-US', 'thumbMode')).toEqual(['Contain', 'Cover', 'Fill width', 'Fill height', 'Stretch height'])
    expect(options('image', 'zh-CN', 'imageMode')).toEqual(['缩略图', '原图'])
    expect(options('images', 'en-US', 'displayMode')).toEqual(['Thumbnails', 'Full carousel'])
    expect(options('images', 'zh-CN', 'fullThumbMode')).toEqual(['铺满裁剪', '完整显示'])
    expect(options('images', 'en-US', 'hoverMode')).toEqual([
      'Hover slide', 'Pull top', 'Scale center', 'Scale top',
      'Text style 1', 'Text style 2', 'Text style 3', 'Text style 4', 'Text style 5', 'Text style 6', 'Text style 7',
    ])
    expect(options('iframe', 'zh-CN', 'referrerpolicy')?.[0]).toBe('不发送 Referer')
    expect(options('iframe', 'en-US', 'referrerpolicy')?.[7]).toBe('Full URL')
    expect(options('log', 'zh-CN', 'credentials')).toEqual(['包含凭据', '省略凭据', '仅同源'])
    expect(options('video', 'zh-CN', 'videoType')).toEqual(['FLV 直播流', 'HLS 直播流'])
    expect(options('video', 'en-US', 'aspectRatio')).toEqual(['Auto', '4:3', '16:9'])
  })

  it('switches one mounted VamisEditor zh->en->zh across all 7 canonicals without changing Schema or undo', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const body = SAMPLES.map((sample, index) => ({
      ...JSON.parse(JSON.stringify(sample.initial)),
      name: sample.initial.name ?? `dispmedia_${index}`,
      onEvent: {
        [sample.sampleEvent]: { actions: [{ actionType: 'toast', msg: `KEEP_MEDIA_${index}` }] },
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
