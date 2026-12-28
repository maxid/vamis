import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const UNITS = [
  { type: 'audio', prefix: 'Audio', keys: 18, runtime: 0, locales: 'AUDIO_LOCALES' },
  { type: 'tasks', prefix: 'Tasks', keys: 53, runtime: 18, locales: 'TASKS_LOCALES' },
  { type: 'web-component', prefix: 'WebComponent', keys: 17, runtime: 0, locales: 'WEB_COMPONENT_LOCALES' },
  { type: 'vamis', prefix: 'VamisEmbed', keys: 16, runtime: 0, locales: 'VAMIS_EMBED_LOCALES' },
] as const

const interpParams = (text: string) =>
  [...String(text).matchAll(/(?<!\\)\{\{([^{}]+?)\}\}/g)].map((match) => match[1].trim()).sort()

const bag = ns as unknown as Record<string, any>

describe('B-Feed2 pure contracts entry and 4 locale packs', () => {
  it('does not register any component locale when importing the pure contracts entry', () => {
    for (const unit of UNITS) {
      expect(makeTranslator('zh-CN')(`${unit.prefix}.property.src`), unit.type).toBe(
        `${unit.prefix}.property.src`,
      )
      expect(makeTranslator('zh-CN')(`${unit.prefix}.group.content`), unit.type).toBe(
        `${unit.prefix}.group.content`,
      )
      expect(makeTranslator('en-US')(`${unit.prefix}.event.click`), unit.type).toBe(
        `${unit.prefix}.event.click`,
      )
    }
    expect(makeTranslator('zh-CN')('Tasks.runtime.btnText')).toBe('Tasks.runtime.btnText')
    expect(makeTranslator('en-US')('Audio.property.autoPlay')).toBe('Audio.property.autoPlay')
    expect(makeTranslator('zh-CN')('Audio.property.src')).not.toBe('音频地址')
  })

  it('keeps zh-CN / en-US keys, order, non-empty values, interpolation params and validator diagnostics aligned', () => {
    let totalKeys = 0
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
      let runtimeKeys = 0
      for (const key of Object.keys(zh)) {
        expect(String(zh[key]).trim(), `${unit.type} zh ${key}`).not.toBe('')
        expect(String(en[key]).trim(), `${unit.type} en ${key}`).not.toBe('')
        expect(interpParams(zh[key]), `${unit.type} interpolation ${key}`).toEqual(interpParams(en[key]))
        expect(key.startsWith(`${unit.prefix}.`), `${unit.type} unexpected locale key ${key}`).toBe(true)
        if (key.includes('.runtime.')) runtimeKeys += 1
      }
      expect(runtimeKeys, `${unit.type} runtime keys`).toBe(unit.runtime)
      for (const prop of lookup.contract.properties || []) {
        expect(zh[prop.labelKey], `${unit.type} ${prop.labelKey}`).toBeTruthy()
        expect(en[prop.labelKey], `${unit.type} ${prop.labelKey}`).toBeTruthy()
      }
      for (const event of lookup.contract.events || []) {
        expect(zh[event.eventLabel], `${unit.type} ${event.eventLabel}`).toBeTruthy()
        expect(en[event.eventLabel], `${unit.type} ${event.eventLabel}`).toBeTruthy()
        if (event.description) {
          expect(zh[event.description], `${unit.type} ${event.description}`).toBeTruthy()
          expect(en[event.description], `${unit.type} ${event.description}`).toBeTruthy()
        }
      }
      totalKeys += Object.keys(zh).length
    }
    expect(totalKeys).toBe(104)
  })

  it('keeps the four locale packs isolated and shares the vamis pack with the amis alias', () => {
    const seen = new Set<string>()
    for (const unit of UNITS) {
      const lookup = ns.getComponentContractLocales(unit.type)
      if (lookup.status !== 'found') continue
      for (const key of Object.keys(lookup.locales['zh-CN'])) {
        expect(seen.has(key), `duplicate owned key ${key}`).toBe(false)
        seen.add(key)
      }
    }
    const alias = ns.getComponentContractLocales('amis')
    expect(alias.status).toBe('found')
    if (alias.status === 'found') {
      expect(alias.canonicalType).toBe('vamis')
      expect(alias.locales).toBe(ns.VAMIS_EMBED_LOCALES)
    }
    const tasksZh = ns.TASKS_LOCALES['zh-CN']
    const tasksEn = ns.TASKS_LOCALES['en-US']
    expect(tasksZh['Tasks.runtime.taskNameLabel']).toBe('任务名称')
    expect(tasksEn['Tasks.runtime.taskNameLabel']).toBe('Task name')
    expect(ns.TASKS_RUNTIME_LOCALES['zh-CN']['Tasks.runtime.submitFailed']).toBe('提交失败')
    expect(ns.TASKS_RUNTIME_LOCALES['en-US']['Tasks.runtime.submitFailed']).toBe('Submit failed')
  })
})
