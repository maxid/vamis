import { dirname, join, resolve } from 'node:path'
import { statSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { extendLocale, makeTranslator } from '@maxid-open/vamis-core'
import { getComponentContractLocales, validateComponentContractLocales, INPUT_TEXT_CONTRACT } from '@maxid-open/vamis/contracts'
import { translateComponentRuntime } from '../../vamis/src/component-runtime-locale'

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
        // next
      }
    }
  }
  return out
}

describe('P-IT InputText locale pack purity and host precedence', () => {
  it('keeps pure contracts entry free of runtime SFC/locale side effects and only registers InputText locales on explicit pack registration', async () => {
    expect(makeTranslator('zh-CN')('InputText.property.placeholder')).toBe('InputText.property.placeholder')
    expect(makeTranslator('en-US')('InputText.event.change')).toBe('InputText.event.change')
    expect(makeTranslator('zh-CN')('InputText.runtime.clear')).toBe('InputText.runtime.clear')

    const visited = new Set<string>()
    const queue = [resolve(vamisSrc, 'contracts.ts')]
    while (queue.length) {
      const file = queue.pop()!
      if (visited.has(file)) continue
      visited.add(file)
      queue.push(...localImports(file))
    }
    expect([...visited].some((f) => f.endsWith('.vue'))).toBe(false)
    expect([...visited].some((f) => f.endsWith('component-runtime-locale.ts'))).toBe(false)
    expect([...visited].some((f) => /register(?:-lazy)?\.ts$/.test(f))).toBe(false)

    const lookup = getComponentContractLocales('input-text')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(validateComponentContractLocales(INPUT_TEXT_CONTRACT, lookup.locales)).toEqual([])
    for (const key of ['InputText.runtime.removeChip', 'InputText.runtime.clear', 'InputText.runtime.showPassword', 'InputText.runtime.hidePassword', 'InputText.runtime.loading', 'InputText.runtime.createOption', 'InputText.runtime.sourceLoadFailed', 'InputText.runtime.autocompleteFailed']) {
      expect(lookup.locales['zh-CN'][key]).toBeTruthy()
      expect(lookup.locales['en-US'][key]).toBeTruthy()
    }

    const { registerComponentContractLocales } = await import('./event-locale')
    registerComponentContractLocales('input-text')
    expect(makeTranslator('zh-CN')('InputText.property.placeholder')).toBe('占位提示')
    expect(makeTranslator('zh-CN')('InputText.runtime.clear')).toBe('清除')
    expect(makeTranslator('en-US')('InputText.runtime.clear')).toBe('Clear')
  })

  it('gives host subsequent extendLocale and env.translate override priority without re-registration rollback and falls back on missing env key', async () => {
    const { registerComponentContractLocales } = await import('./event-locale')
    registerComponentContractLocales('input-text')

    extendLocale('en-US', {
      'InputText.runtime.clear': 'Host Clear Override',
      'InputText.property.placeholder': 'Host Placeholder Override',
    })
    registerComponentContractLocales('input-text')
    expect(makeTranslator('en-US')('InputText.runtime.clear')).toBe('Host Clear Override')
    expect(makeTranslator('en-US')('InputText.property.placeholder')).toBe('Host Placeholder Override')

    const hostTranslated = translateComponentRuntime(
      { locale: 'en-US', translate: (key) => (key === 'InputText.runtime.clear' ? 'ENV-TRANSLATE-CLEAR' : key) },
      'InputText.runtime.clear',
    )
    expect(hostTranslated).toBe('ENV-TRANSLATE-CLEAR')
    const fallbackOnMiss = translateComponentRuntime(
      { locale: 'en-US', translate: (key) => key },
      'InputText.runtime.removeChip',
    )
    expect(fallbackOnMiss).toBe('Remove')
  })
})
