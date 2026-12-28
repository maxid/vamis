import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

describe('B-Upload contract and locale pure entry', () => {
  it('keeps contract import side-effect free and exposes raw bilingual packs for all three canonicals', () => {
    for (const type of ['input-file', 'input-image', 'input-excel'] as const) {
      const lookup = ns.getComponentContract(type)
      expect(lookup.status, type).toBe('found')
      if (lookup.status !== 'found') continue
      const localeLookup = ns.getComponentContractLocales(type)
      expect(localeLookup.status, type).toBe('found')
      if (localeLookup.status !== 'found') continue
      expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales), type).toEqual([])
      const zh = localeLookup.locales['zh-CN']
      const en = localeLookup.locales['en-US']
      expect(Object.keys(zh), type).toEqual(Object.keys(en))
      const sampleKeys = [
        `${type === 'input-file' ? 'InputFile' : type === 'input-image' ? 'InputImage' : 'InputExcel'}.property.value`,
        lookup.contract.events![0].eventLabel,
        lookup.contract.events![0].description!,
        lookup.contract.actions![0].actionLabel,
        lookup.contract.actions![0].description!,
      ]
      if (type === 'input-excel') sampleKeys.push('InputExcel.runtime.placeholder')
      else {
        sampleKeys.push(`${type === 'input-file' ? 'InputFile' : 'InputImage'}.runtime.upload`)
        sampleKeys.push('Upload.runtime.uploadFailed')
        sampleKeys.push('Upload.runtime.invalidSizeMessage')
      }
      for (const key of sampleKeys) {
        // 纯入口未注册任何词包：未调用编辑器 resolver 前翻译器对契约键返回裸 key。
        expect(makeTranslator('zh-CN')(key), key).toBe(key)
        expect(makeTranslator('en-US')(key), key).toBe(key)
        expect(zh[key], `${type}:${key}`).toBeTruthy()
        expect(en[key], `${type}:${key}`).toBeTruthy()
      }
    }
    expect(ns.INPUT_FILE_LOCALES['zh-CN']['InputFile.property.btnLabel']).toBe('上传按钮文案')
    expect(ns.INPUT_FILE_LOCALES['en-US']['InputFile.property.btnLabel']).toBe('Upload button text')
    expect(ns.INPUT_IMAGE_LOCALES['zh-CN']['InputImage.property.crop']).toBe('裁剪配置')
    expect(ns.INPUT_IMAGE_LOCALES['en-US']['InputImage.property.crop']).toBe('Crop configuration')
    expect(ns.INPUT_EXCEL_LOCALES['zh-CN']['InputExcel.property.parseMode.option.array']).toBe('二维数组')
    expect(ns.INPUT_EXCEL_LOCALES['en-US']['InputExcel.property.parseMode.option.array']).toBe('2D array')
    expect(ns.INPUT_EXCEL_LOCALES['zh-CN']['InputExcel.runtime.placeholder']).toBe('拖拽 Excel 到这，或点击上传')
    expect(ns.INPUT_EXCEL_LOCALES['en-US']['InputExcel.runtime.placeholder']).toBeTruthy()
    expect(ns.INPUT_FILE_LOCALES['zh-CN']['Upload.runtime.invalidSizeMessage']).toBe('文件大小不超过 {{maxSize}}')
    expect(ns.INPUT_IMAGE_LOCALES['en-US']['Upload.runtime.invalidTypeMessage']).toContain('{{accept}}')

    for (const [key, meta] of Object.entries(ns.INPUT_FILE_NON_PROPERTY_FIELDS)) {
      expect(meta.owner, key).toBeTruthy()
      expect(meta.reason, key).toBeTruthy()
    }
    expect(ns.INPUT_FILE_NON_PROPERTY_FIELDS.onEvent.owner).toContain('INPUT_FILE_EVENTS')
    expect(ns.INPUT_IMAGE_NON_PROPERTY_FIELDS.onEvent.owner).toContain('INPUT_IMAGE_EVENTS')
    expect(ns.INPUT_EXCEL_NON_PROPERTY_FIELDS.onEvent.owner).toContain('INPUT_EXCEL_EVENTS')
    expect(Object.keys(ns.INPUT_FILE_NON_PROPERTY_FIELDS).some((key) => key === 'btnLabel')).toBe(false)
    expect(Object.keys(ns.INPUT_IMAGE_NON_PROPERTY_FIELDS).some((key) => key === 'crop')).toBe(false)
    expect(Object.keys(ns.INPUT_EXCEL_NON_PROPERTY_FIELDS).some((key) => key === 'parseMode')).toBe(false)
  })
})
