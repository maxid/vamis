import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

describe('B-Editor contracts and locale pure entry', () => {
  it('exposes raw bilingual packs without registering them on import', () => {
    for (const [type, prefix, sampleKeys] of [
      [
        'editor',
        'Editor',
        [
          'Editor.property.language',
          'Editor.event.change',
          'Editor.event.data.value',
          'Editor.runtime.fullscreen',
          'Editor.group.content',
        ],
      ],
      [
        'diff-editor',
        'DiffEditor',
        [
          'DiffEditor.property.diffValue',
          'DiffEditor.event.change',
          'DiffEditor.event.data.value',
          'DiffEditor.group.content',
        ],
      ],
      [
        'input-rich-text',
        'InputRichText',
        [
          'InputRichText.property.value',
          'InputRichText.property.vendor',
          'InputRichText.event.change',
          'InputRichText.event.click',
          'InputRichText.runtime.loadFailed',
          'InputRichText.runtime.uploadFailed',
          'InputRichText.group.content',
        ],
      ],
    ] as const) {
      const lookup = ns.getComponentContract(type)
      expect(lookup.status, type).toBe('found')
      if (lookup.status !== 'found') continue
      const localeLookup = ns.getComponentContractLocales(type)
      expect(localeLookup.status, type).toBe('found')
      if (localeLookup.status !== 'found') continue
      expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales), type).toEqual([])
      const zh = Object.keys(localeLookup.locales['zh-CN'])
      const en = Object.keys(localeLookup.locales['en-US'])
      expect(zh, type).toEqual(en)
      for (const key of sampleKeys) {
        expect(zh, `${type}.${key}`).toContain(key)
        expect(makeTranslator('zh-CN')(key), `${type}.${key}`).toBe(key)
        expect(makeTranslator('en-US')(key), `${type}.${key}`).toBe(key)
      }
      expect(zh.some((key) => key.startsWith(`${prefix}.property.`))).toBe(true)
      expect(zh.some((key) => key.startsWith(`${prefix}.event.`))).toBe(true)
    }

    expect(ns.EDITOR_RUNTIME_LOCALES['zh-CN']['Editor.runtime.exitFullscreen']).toBe('退出全屏')
    expect(ns.EDITOR_RUNTIME_LOCALES['en-US']['Editor.runtime.exitFullscreen']).toBe('Exit fullscreen')
    expect(ns.INPUT_RICH_TEXT_RUNTIME_LOCALES['zh-CN']['InputRichText.runtime.loadFailed']).toBe('富文本编辑器加载失败')
    expect(ns.INPUT_RICH_TEXT_RUNTIME_LOCALES['en-US']['InputRichText.runtime.uploadFailed']).toBe('Upload failed')

    expect(ns.EDITOR_NON_PROPERTY_FIELDS.onEvent.owner).toContain('EDITOR_EVENTS')
    expect(ns.DIFF_EDITOR_NON_PROPERTY_FIELDS.editorDidMount.reason).toContain('schema')
    expect(ns.INPUT_RICH_TEXT_NON_PROPERTY_FIELDS.saveAsUbb.owner).toContain('未消费')
    expect(Object.keys(ns.INPUT_RICH_TEXT_NON_PROPERTY_FIELDS)).not.toContain('value')
  })
})
