import { readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import {
  ACTION_CONTRACT,
  ACTION_EVENT_LOCALES,
  getComponentContract,
  getComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import { RENDERER_DEFS } from '../../vamis/src/renderer-defs'

const here = dirname(fileURLToPath(import.meta.url))
const vamisSrc = resolve(here, '../../vamis/src')

function localImports(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  const out: string[] = []
  for (const match of text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    const spec = match[1]
    if (!spec.startsWith('.')) continue
    const base = resolve(dirname(file), spec)
    for (const candidate of [base, `${base}.ts`, `${base}.vue`, join(base, 'index.ts')]) {
      try {
        if (statSync(candidate).isFile()) {
          out.push(candidate)
          break
        }
      } catch {
        // try next candidate extension
      }
    }
  }
  return out
}

describe('contracts pure entry and contract hygiene', () => {
  it('does not register locales on import and only pulls pure data/type modules', () => {
    expect(makeTranslator('zh-CN')('Action.event.click')).toBe('Action.event.click')
    expect(makeTranslator('en-US')('Action.event.click')).toBe('Action.event.click')

    const seen = new Set<string>()
    const queue = [resolve(vamisSrc, 'contracts.ts')]
    const visitedFiles: string[] = []
    while (queue.length) {
      const file = queue.pop()!
      if (seen.has(file)) continue
      seen.add(file)
      visitedFiles.push(file)
      for (const next of localImports(file)) queue.push(next)
    }
    expect(visitedFiles.some((file) => file.endsWith('.vue'))).toBe(false)
    expect(visitedFiles.some((file) => /register(?:-lazy)?\.ts$/.test(file))).toBe(false)
    expect(visitedFiles.some((file) => file.includes('vamis-editor'))).toBe(false)

    const sourceText = readFileSync(resolve(vamisSrc, 'contracts.ts'), 'utf8')
    expect(sourceText).not.toContain('registerLocale(')
    expect(sourceText).not.toContain('extendLocale(')
    expect(sourceText).not.toContain('component-runtime-locale')
    expect(visitedFiles.some((file) => file.endsWith('component-runtime-locale.ts'))).toBe(false)
    expect(makeTranslator('en-US')('Action.runtime.failed')).toBe('Action.runtime.failed')
  })

  it('keeps the generic runtime locale helper free of SFC, register.ts, contracts and editor imports', () => {
    const helperFile = resolve(vamisSrc, 'component-runtime-locale.ts')
    const helperSource = readFileSync(helperFile, 'utf8')
    expect(helperSource).not.toMatch(/from\s+['"][^'"]*vamis-editor/)
    expect(helperSource).not.toMatch(/from\s+['"][^'"]*\.vue['"]/)
    expect(helperSource).not.toMatch(/from\s+['"][^'"]*register(?:-lazy)?\.ts?['"]/)
    expect(helperSource).not.toMatch(/from\s+['"][^'"]*contracts['"]/)

    const visited = new Set<string>()
    const queue = [helperFile]
    while (queue.length) {
      const file = queue.pop()!
      if (visited.has(file)) continue
      visited.add(file)
      queue.push(...localImports(file))
    }
    expect([...visited].every((file) => !file.endsWith('.vue') && !file.includes('vamis-editor') && !/register(?:-lazy)?\.ts$/.test(file))).toBe(true)
  })

  it('indexes canonical contracts and RENDERER_DEFS aliases with unique events and complete zh-CN/en-US keys', () => {
    expect(RENDERER_DEFS.some((def) => def.type === ACTION_CONTRACT.type)).toBe(true)
    const actionDef = RENDERER_DEFS.find((def) => def.type === 'action')!
    for (const alias of actionDef.alias as string[]) {
      const lookup = getComponentContract(alias)
      expect(lookup.status).toBe('found')
      if (lookup.status === 'found') {
        expect(lookup.canonicalType).toBe('action')
        expect(lookup.requestedType).toBe(alias)
      }
    }

    const events = ACTION_CONTRACT.events || []
    expect(new Set(events.map((item) => item.eventName)).size).toBe(events.length)
    for (const event of events) expect(event.eventName).not.toHaveLength(0)

    const locales = getComponentContractLocales('action')
    expect(locales.status).toBe('found')
    if (locales.status !== 'found') return
    const zh = locales.locales['zh-CN']
    const en = locales.locales['en-US']
    expect(Object.keys(zh)).toEqual(Object.keys(en))
    for (const event of events) {
      expect(zh[event.eventLabel]?.trim()).toBeTruthy()
      expect(en[event.eventLabel]?.trim()).toBeTruthy()
      if (event.description) {
        expect(zh[event.description]?.trim()).toBeTruthy()
        expect(en[event.description]?.trim()).toBeTruthy()
      }
    }
    const properties = ACTION_CONTRACT.properties || []
    expect(properties.map((item) => item.name)).toContain('block')
    expect(new Set(properties.map((item) => item.name)).size).toBe(properties.length)
    for (const prop of properties) {
      expect(prop.name).not.toBe(prop.labelKey)
      expect(zh[prop.labelKey]?.trim()).toBeTruthy()
      expect(en[prop.labelKey]?.trim()).toBeTruthy()
    }
    expect(Object.keys(ACTION_EVENT_LOCALES['zh-CN'])).toEqual(Object.keys(ACTION_EVENT_LOCALES['en-US']))
  })
})
