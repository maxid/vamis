import { describe, expect, it } from 'vitest'
import { normalizeCodeLanguage, resolveMonacoLanguageId } from '../src/utils/code-language'

describe('normalizeCodeLanguage / resolveMonacoLanguageId', () => {
  it('常见 Markdown 围栏简写与扩展名归一为 Monaco 语言 ID', () => {
    for (const raw of ['ts', 'TS', 'tsx', '.ts', 'typescript']) expect(normalizeCodeLanguage(raw)).toBe('typescript')
    for (const raw of ['js', 'jsx', 'mjs', '.js', 'javascript']) expect(normalizeCodeLanguage(raw)).toBe('javascript')
    for (const raw of ['bash', 'sh', 'zsh', 'shell', '.sh']) expect(normalizeCodeLanguage(raw)).toBe('shell')
    expect(normalizeCodeLanguage('py')).toBe('python')
    expect(normalizeCodeLanguage('yml')).toBe('yaml')
    expect(normalizeCodeLanguage('md')).toBe('markdown')
    expect(normalizeCodeLanguage('vue')).toBe('html')
    expect(normalizeCodeLanguage('sql')).toBe('sql')
    expect(normalizeCodeLanguage('json')).toBe('json')
    expect(normalizeCodeLanguage('')).toBe('plaintext')
    expect(normalizeCodeLanguage(undefined)).toBe('plaintext')
  })

  it('resolveMonacoLanguageId 结合注册表按 ID / alias / extension 匹配，并尊重 customLang ID', () => {
    const fakeMonaco = {
      languages: {
        getLanguages: () => [
          { id: 'shell', aliases: ['Shell', 'sh'], extensions: ['.sh', '.bash'] },
          { id: 'typescript', aliases: ['TypeScript', 'ts'], extensions: ['.ts'] },
          { id: 'my-dsl', aliases: ['MyDSL', 'dsl'], extensions: ['.mydsl'] },
        ],
      },
    }
    expect(resolveMonacoLanguageId(fakeMonaco, 'my-dsl')).toBe('my-dsl')
    expect(resolveMonacoLanguageId(fakeMonaco, 'dsl')).toBe('my-dsl')
    expect(resolveMonacoLanguageId(fakeMonaco, 'mydsl')).toBe('my-dsl')
    expect(resolveMonacoLanguageId(fakeMonaco, '.bash')).toBe('shell')
    expect(resolveMonacoLanguageId(fakeMonaco, 'unknown-lang')).toBe('unknown-lang')
    expect(resolveMonacoLanguageId({ languages: { getLanguages: () => [] } }, 'ts')).toBe('typescript')
  })
})
