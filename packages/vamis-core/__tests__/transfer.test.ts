import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { catalogFor } from '../src/schema-type-catalog'
const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(resolve(here, rel), 'utf8')
describe('transfer', () => {
  it('supports search/titles and doc chapters', () => {
    const vue = read('../../vamis/src/renderers/form/Transfer.vue')
    for (const t of ['searchable', 'searchPlaceholder', 'leftTitle', 'rightTitle', 'leftShown', 'loadSource', 'remoteOptions', 'mode', 'treeDepth', 'treeRows', 'toggleTree']) expect(vue).toContain(t)
    const doc = read('../../../website/src/components/form/transfer.md')
    for (const h of [
      '## 基本用法',
      '## 展示模式',
      '### 分组',
      '### 表格模式',
      '### 树形模式',
      '### 级联选择',
      '### 关联选择模式',
      '### 延时加载',
      '### 支持搜索',
      '### 结果面板跟随模式',
      '### 自定义选项展示',
      '## 远程选项',
      '## 属性表',
      '## 和 Amis 文档的差异',
    ]) expect(doc).toContain(h)
    const blocks = [...doc.matchAll(/```(?:schema|yaml|json)[^\n]*\n([\s\S]*?)```/g)]
    expect(blocks.length).toBeGreaterThan(0)
    const paginationSelectors: unknown[] = []
    const visit = (node: unknown) => {
      if (!node || typeof node !== 'object') return
      if (Array.isArray(node)) {
        for (const item of node) visit(item)
        return
      }
      const record = node as Record<string, unknown>
      for (const [key, value] of Object.entries(record)) {
        if (key === 'popOverContainerSelector') paginationSelectors.push(value)
        visit(value)
      }
    }
    for (const [, body] of blocks) {
      visit(parse(body))
    }
    expect(paginationSelectors.length).toBeGreaterThan(0)
    expect(paginationSelectors).not.toContain('.cxd-Panel--form')
    for (const selector of paginationSelectors) {
      expect(String(selector)).not.toContain('cxd-')
      expect(selector).toBe('[data-vamis-panel]')
    }
  })

  it('exposes the Amis Transfer schema fields in editor completions', () => {
    const properties = catalogFor('transfer').properties
    for (const field of [
      'showArrow',
      'sortable',
      'selectMode',
      'resultListModeFollowSelect',
      'leftOptions',
      'leftMode',
      'rightMode',
      'searchResultMode',
      'columns',
      'searchResultColumns',
      'searchable',
      'resultSearchable',
      'searchApi',
      'selectTitle',
      'resultTitle',
      'menuTpl',
      'valueTpl',
      'searchPlaceholder',
      'resultSearchPlaceholder',
      'statistics',
      'itemHeight',
      'virtualThreshold',
      'showInvalidMatch',
      'onlyChildren',
      'initiallyOpen',
      'autoCheckChildren',
      'pagination',
    ]) {
      expect(properties, field).toHaveProperty(field)
    }
  })

  it('uses the Amis stacked mobile pane and underline-search layout', () => {
    const css = read('../../vamis-ui/src/styles.css')
    const marker = '/* Transfer mobile: Amis stacked panes and underline search */'
    expect(css).toContain(marker)
    const mobile = css.slice(css.indexOf(marker))
    expect(mobile).toContain('.vamis-transfer {')
    expect(mobile).toContain('min-height: 0')
    expect(mobile).toContain('gap: 0')
    expect(mobile).toContain('.vamis-transfer__select,')
    expect(mobile).toContain('.vamis-transfer__result {')
    expect(mobile).toContain('border-bottom: 1px solid var(--border)')
    expect(mobile).toContain('border-radius: 0')
    expect(mobile).toContain('.vamis-transfer__result .vamis-transfer__search-wrap {')
    expect(mobile).toContain('margin-top: 6px')
    expect(mobile).toContain('margin-bottom: 6px')
    expect(mobile).toContain('.vamis-transfer__result .vamis-transfer__list {')
    expect(mobile).toContain('padding-top: 0')
    expect(mobile).toContain('padding-bottom: 0')
  })
})
