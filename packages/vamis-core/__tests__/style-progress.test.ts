import { readFileSync, readdirSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// 样式进度守卫：文档站 banner / 侧栏来源、设计文档状态、验收清单计数与 README 分组表一致。
// 审计口径见 docs/superpowers/specs/2026-12-30-style-progress-audit.md。
const here = dirname(fileURLToPath(import.meta.url))
const repo = resolve(here, '../../..')
const styleRoot = resolve(repo, 'website/src/style')
const designRoot = resolve(repo, 'docs/design/style')

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name)
    if (entry.isDirectory()) walk(full, acc)
    else if (entry.name.endsWith('.md')) acc.push(full)
  }
  return acc.sort()
}

const styleFiles = walk(styleRoot).map((file) => ({
  file,
  rel: relative(styleRoot, file).split('\\').join('/'),
}))
const designRead = (rel: string) => readFileSync(resolve(designRoot, rel), 'utf8')

describe('style progress truthfulness', () => {
  it('matches every docs-site banner with its design doc status and checklist count', () => {
    expect(styleFiles).toHaveLength(63)
    const seen = new Map<string, { pct: number; status: string }>()
    for (const { file, rel } of styleFiles) {
      const md = readFileSync(file, 'utf8')
      const match = /::: (?:tip|info|warning|danger) 实现进度 (\d+)% · ([^\n]+)/.exec(md)
      expect(match, `${rel} banner`).not.toBeNull()
      const pct = Number(match![1])
      const status = match![2].trim()
      seen.set(rel, { pct, status })

      const design = designRead(rel)
      expect(design, `${rel} design status`).toContain(`状态：**${status} ${pct}%**`)
      const section = design.slice(design.indexOf('## 5. 验收清单'))
      const checklist = section.match(/- \[[ x]\]/g) ?? []
      const checked = checklist.filter((item) => item === '- [x]').length
      expect(checklist, `${rel} checklist length`).toHaveLength(7)
      expect(section, `${rel} checklist header`).toContain(`（文档核对：${checked} / 7）`)
      if (status === '已完成') expect(checked).toBe(7)
    }
    // 低分两页保留在 80 以下；其余 61 页已完成 90%
    expect(seen.get('index.md')).toEqual({ pct: 50, status: '进行中' })
    expect(seen.get('css-vars.md')).toEqual({ pct: 70, status: '进行中' })
    for (const [rel, value] of seen) {
      if (rel === 'index.md' || rel === 'css-vars.md') continue
      expect(value, rel).toEqual({ pct: 90, status: '已完成' })
    }
  })

  it('keeps the style-domain README summary table aligned with the page banners', () => {
    const readme = designRead('README.md')
    expect(readme).toContain('| 开始 | 4 | 快速开始、CSS 变量、响应式、状态 | 50 / 70 / 90 / 90 |')
    expect(readme).toContain('| Typography | 15 |')
    expect(readme).toContain('| Background | 1 | background-color | 90 |')
    expect(readme).toContain('| Border | 4 | radius、width、color、style | 90 |')
    expect(readme).not.toContain('颜色 55')
    expect(readme).not.toContain('| 55 |')
    // 清单表头与勾选数一致
    const section = readme.slice(readme.indexOf('## 5. 验收清单'))
    const checklist = section.match(/^- \[[ x]\]/gm) ?? []
    const checked = checklist.filter((item) => item === '- [x]').length
    expect(section).toContain(`（文档核对：${checked} / 12）`)
  })

  it('keeps the font-size design contract aligned with the runtime-token site table', () => {
    const design = designRead('typography/font-size.md')
    const site = readFileSync(resolve(styleRoot, 'typography/font-size.md'), 'utf8')
    for (const row of [
      '| `text-sm` | `font-size: 0.75rem; line-height: 1.25rem;` |',
      '| `text-base` | `font-size: 0.875rem; line-height: 1.5rem;` |',
      '| `text-md` | `font-size: 0.875rem; line-height: 1.75rem;` |',
      '| `text-lg` | `font-size: 1rem; line-height: 1.75rem;` |',
      '| `text-xl` | `font-size: 1.125rem; line-height: 2rem;` |',
    ]) {
      expect(site, `site ${row}`).toContain(row)
      expect(design, `design ${row}`).toContain(row.replace(/`/g, '`'))
    }
    expect(design).toContain('text-xs` / `text-sm` 都是 **12px**')
    expect(design).toContain('`text-base` / `text-md` 是 **14px**')
    expect(design).not.toContain('`text-md` = 18px')
  })
})
