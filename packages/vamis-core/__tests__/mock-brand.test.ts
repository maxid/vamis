import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { TYPE_CATALOGS } from '../src/schema-type-catalogs'
import { SCHEMA_TYPE_DOCS } from '../src/schema-type-docs'

// Mock 响应与 schema 围栏用 Vamis 品牌。口径见 .cursor/rules/site.mdc。
const here = dirname(fileURLToPath(import.meta.url))
const mockDir = resolve(here, '../../../playground/src/mock')
const proServerDir = resolve(here, '../../../playground/src/pro/server')
const playgroundDir = resolve(here, '../../../playground/src')
const formulaSrcDir = resolve(here, '../../vamis-formula/src')
const websiteDir = resolve(here, '../../../website/src')

const ALLOW = [
  /\/api\/amis-mock/,
  /internal-amis-res\.cdn\.bcebos\.com/,
  /suda\.cdn\.bcebos\.com\/(?:images\/)?amis\//,
  /aisuda-public-images\.bj\.bcebos\.com\/amis\//,
]

const SCHEMA_ALLOW = [
  ...ALLOW,
  /"type"\s*:\s*"amis"|type:\s*amis/,
  /"amis:init"/,
]

function mockFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...mockFiles(full))
    else if (/\.(ts|js|mjs)$/.test(name)) out.push(full)
  }
  return out
}

function markdownFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...markdownFiles(full))
    else if (name.endsWith('.md')) out.push(full)
  }
  return out
}

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full))
    else if (/\.(ts|js|mjs|vue|ya?ml|json|md)$/.test(name)) out.push(full)
  }
  return out
}

function schemaFenceLines(src: string): Array<{ line: number; value: string }> {
  const out: Array<{ line: number; value: string }> = []
  let fence = ''
  src.split(/\r?\n/).forEach((value, index) => {
    if (!fence && /^```(schema(?::.*)?|ya?ml|json)\s*$/.test(value)) {
      fence = value
      return
    }
    if (fence && /^```\s*$/.test(value)) {
      fence = ''
      return
    }
    if (fence) out.push({ line: index + 1, value })
  })
  return out
}

function sourceLines(src: string): Array<{ line: number; value: string }> {
  return src.split(/\r?\n/).map((value, index) => ({ line: index + 1, value }))
}

function nonSchemaMarkdownLines(src: string): Array<{ line: number; value: string }> {
  const out: Array<{ line: number; value: string }> = []
  let fence = ''
  src.split(/\r?\n/).forEach((value, index) => {
    if (!fence && /^```(schema(?::.*)?|ya?ml|json)\s*$/.test(value)) {
      fence = value
      return
    }
    if (fence && /^```\s*$/.test(value)) {
      fence = ''
      return
    }
    if (!fence) out.push({ line: index + 1, value })
  })
  return out
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

function quotedStrings(src: string): string[] {
  const out: string[] = []
  for (const match of stripComments(src).matchAll(/(['"`])(?:\\.|(?!\1)[\s\S])*\1/g)) {
    out.push(match[0].slice(1, -1))
  }
  return out
}

function isAllowed(value: string): boolean {
  return ALLOW.some(pattern => pattern.test(value))
}

function schemaBrandValue(value: string): string {
  let next = value
  for (const pattern of SCHEMA_ALLOW) next = next.replace(pattern, '')
  return next
}

const USER_BRAND = /(?<![A-Za-z])(?:amis|fex|aisuda)(?![A-Za-z])/i

const PLAYGROUND_ALLOW = [
  ...SCHEMA_ALLOW,
  /'amis'|"amis"/g,
]

function playgroundBrandValue(value: string): string {
  let next = value
  for (const pattern of PLAYGROUND_ALLOW) next = next.replace(pattern, '')
  return next
}

const DOC_PROSE_ALLOW = [
  ...SCHEMA_ALLOW,
  /amis\.embed/g,
  /amisRequire/g,
  /amis-formula/g,
  /amis-editor-core/g,
  /amis-core\/LazyComponent/g,
  /`amis`|`"amis"`/g,
  /amis:[a-z]+/gi,
]

function docProseBrandValue(value: string): string {
  let next = value
  for (const pattern of DOC_PROSE_ALLOW) next = next.replace(pattern, '')
  return next
}

describe('mock API brand', () => {
  it('payload strings do not keep Amis product copy', () => {
    const hits: string[] = []
    for (const file of [...mockFiles(mockDir), ...mockFiles(proServerDir)]) {
      const rel = relative(resolve(here, '../../..'), file).split('\\').join('/')
      for (const value of quotedStrings(readFileSync(file, 'utf8'))) {
        if (isAllowed(value)) continue
        if (/(?<![a-z])(?:amis|fex|aisuda)(?![a-z])/i.test(value)) {
          hits.push(`${rel}: ${value}`)
        }
      }
    }
    expect(hits).toEqual([])
  })

  it('schema fences do not keep Amis product copy', () => {
    const hits: string[] = []
    for (const file of markdownFiles(websiteDir)) {
      const rel = relative(websiteDir, file).split('\\').join('/')
      for (const entry of schemaFenceLines(readFileSync(file, 'utf8'))) {
        if (/(?<![a-z])(?:amis|fex|aisuda)(?![a-z])/i.test(schemaBrandValue(entry.value))) {
          hits.push(`${rel}:${entry.line}: ${entry.value.trim()}`)
        }
      }
    }
    expect(hits).toEqual([])
  })

  it('playground examples, catalog and search do not keep Amis product copy', () => {
    const hits: string[] = []
    const roots = [
      join(playgroundDir, 'catalog'),
      join(playgroundDir, 'examples'),
      join(playgroundDir, 'search'),
    ]
    for (const root of roots) {
      for (const file of sourceFiles(root)) {
        const rel = relative(playgroundDir, file).split('\\').join('/')
        for (const entry of sourceLines(readFileSync(file, 'utf8'))) {
          if (USER_BRAND.test(playgroundBrandValue(entry.value))) {
            hits.push(`${rel}:${entry.line}: ${entry.value.trim()}`)
          }
        }
      }
    }
    expect(hits).toEqual([])
  })

  it('formula docs use Vamis examples instead of Amis product data', () => {
    const hits: string[] = []
    for (const name of ['doc.md', 'doc.ts']) {
      const file = join(formulaSrcDir, name)
      for (const entry of sourceLines(readFileSync(file, 'utf8'))) {
        if (USER_BRAND.test(entry.value)) hits.push(`${name}:${entry.line}: ${entry.value.trim()}`)
      }
    }
    expect(hits).toEqual([])
  })

  it('website prose does not use lowercase amis as Vamis product copy', () => {
    const hits: string[] = []
    const lowercaseAmis = /(?<![A-Za-z])amis(?![A-Za-z])/
    for (const file of markdownFiles(websiteDir)) {
      const rel = relative(websiteDir, file).split('\\').join('/')
      for (const entry of nonSchemaMarkdownLines(readFileSync(file, 'utf8'))) {
        const value = docProseBrandValue(entry.value)
        if (lowercaseAmis.test(value) || /(?<![A-Za-z])(?:fex|aisuda)(?![A-Za-z])/i.test(value)) {
          hits.push(`${rel}:${entry.line}: ${entry.value.trim()}`)
        }
      }
    }
    expect(hits).toEqual([])
  })

  it('schema type docs use a product-neutral embed label', () => {
    expect(SCHEMA_TYPE_DOCS.vamis.title).not.toMatch(USER_BRAND)
    expect(TYPE_CATALOGS.vamis.properties?.name.category).not.toMatch(USER_BRAND)
  })

  it('host API globals and debug switches are Vamis-branded', () => {
    const hits: string[] = []
    const disallowed = /(?<![A-Za-z])(?:enableAMISDebug|AMIS_DEBUG|window\.amis\b|globalThis\.amis\b|amisDebug=1|__AMIS_)/
    for (const root of [playgroundDir, resolve(here, '../../vamis-core/src'), resolve(here, '../../vamis-sdk/src')]) {
      for (const file of sourceFiles(root)) {
        readFileSync(file, 'utf8').split(/\r?\n/).forEach((value, index) => {
          if (disallowed.test(value)) {
            hits.push(`${relative(resolve(here, '../../..'), file)}:${index + 1}: ${value.trim()}`)
          }
        })
      }
    }
    expect(hits).toEqual([])
  })

  it('keeps the Amis sample base rows and IDs', () => {
    const seed = JSON.parse(
      readFileSync(join(mockDir, 'sample-seed.json'), 'utf8'),
    ) as {
      source: string
      rows: Array<Record<string, unknown>>
    }
    expect(seed.source).toContain('sample.db.js')
    expect(seed.rows).toHaveLength(57)
    expect(seed.rows[49]).toMatchObject({
      engine: 'Misc',
      grade: 'C',
      browser: 'NetFront 3.1',
    })
    expect(seed.rows[52]).toMatchObject({
      engine: 'Misc',
      grade: 'X',
      browser: 'Links',
    })
  })

  it('builds 1710 sample rows with the Amis IDs 50 / 53', async () => {
    const { createSampleRows } = await import('../../../playground/src/mock/sample')
    const rows = createSampleRows()
    expect(rows).toHaveLength(1710)
    expect(rows[49]).toMatchObject({
      id: 50,
      engine: 'Misc',
      grade: 'C',
      browser: 'NetFront 3.1',
    })
    expect(rows[52]).toMatchObject({
      id: 53,
      engine: 'Misc',
      grade: 'X',
      browser: 'Links',
    })
  })
})
