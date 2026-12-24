import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { cardsItemClassName, cardsMasonryClassName } from '../src/utils/card'
const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(resolve(here, rel), 'utf8')
describe('cards', () => {
  it('exposes select actions and doc table', () => {
    // 皮肤在 @maxid-open/vamis-ui 的 styles.css，渲染器不带 <style>
    const vue = read('../../vamis/src/renderers/Cards.vue') + read('../../vamis-ui/src/styles.css')
    for (const t of [
      "type === 'selectAll'",
      "type === 'clearAll'",
      "type === 'select'",
      "type === 'initDrag'",
      "type === 'setValue'",
      'index?: unknown',
      '修改了内容',
      'selectedItems',
      'showFooterCheckAll',
      'vamis-cards-actions',
      'headerToolbar',
      'Grid-col--xs12',
      'Grid-col--sm6',
      'vamis-cards--masonry',
      'quickEditSubmit',
      'submitQuickEdit',
      'unModifiedItems',
      "runOnEvent(props.schema, 'selectedChange'",
      "runOnEvent(props.schema, 'rowClick'",
      'RowValueHost',
      'setByPathCopy',
      'onRowChange',
      'is-unsaved',
      '--cards-unsaved-heading-bg',
      '--cards-toolbar-margin-x',
      "padding-block: var(--gap-xs);",
    ])
      expect(vue).toContain(t)
    const card = read('../../vamis/src/renderers/Card.vue') + read('../../vamis-ui/src/styles.css')
    expect(card).toContain('--card-checked-fieldLabel')
    expect(card).toContain('is-modified')
    // 拖拽手柄是 @maxid-open/vamis-ui 登记的 drag-bar（Amis 原件是 stroke），渲染器不写 <svg>
    expect(card).toContain('<VamisIcon name="drag-bar"')
    expect(read('../../vamis-ui/src/ui/vamis-icons.ts')).toContain('translate(5 1)')
    const theme = read('../../vamis-ui/src/styles.css')
    expect(theme).toContain('--card-modified-bg: var(--colors-neutral-fill-8)')
    expect(theme).toContain('--cards-unsaved-heading-bg: var(--table-modified-bg)')
    expect(theme).toContain('--card-checked-bg: var(--colors-neutral-fill-11)')
    expect(theme).toContain('.vamis-node:has(> .vamis-form-item--normal)')
    expect(theme).toContain('.vamis-node.m-b > .vamis-form-item')
    const doc = read('../../../website/src/components/cards.md')
    for (const h of [
      '## 基本用法',
      '## 当 cards 在 crud 中且配置了批量操作按钮时可点选',
      '## 自定义栅格',
      '## 快速编辑与提交',
      '## 瀑布流布局',
      '## 属性表',
      '## 事件表',
      '## 动作表',
      '### select',
      '### initDrag & cancelDrag',
      '### setValue',
      '### selectedChange',
      '更新version=4',
      'h-stretch',
    ])
      expect(doc).toContain(h)
  })

  it('computes Cards itemClassName like Amis itemFinalClassName', () => {
    expect(cardsItemClassName({ type: 'cards' })).toBe(
      'Grid-col--xs12 Grid-col--sm6 Grid-col--md4 Grid-col--lg3',
    )
    expect(cardsItemClassName({ type: 'cards', itemClassName: 'Grid-col--xs6 Grid-col--sm4' })).toBe(
      'Grid-col--xs6 Grid-col--sm4',
    )
    expect(cardsItemClassName({ type: 'cards', itemClassName: '' })).toBe('')
    expect(cardsItemClassName({ type: 'cards', itemClassName: { 'Grid-col--xs6': 'this.ok' } })).toBe('')
    expect(cardsItemClassName({ type: 'cards', columnsCount: 3 })).toBe('Grid-col--sm4')
    expect(cardsItemClassName({ type: 'cards', columnsCount: 5, itemClassName: 'Grid-col--xs6' })).toBe(
      'Grid-col--sm2',
    )
    expect(
      cardsItemClassName({ type: 'cards', masonryLayout: true, columnsCount: 3, itemClassName: 'Grid-col--xs6' }),
    ).toBe('Grid-col--xs4 Grid-col--sm4 Grid-col--md4 Grid-col--lg4')
    expect(
      cardsItemClassName({
        type: 'cards',
        masonryLayout: true,
        itemClassName: 'Grid-col--xs6 Grid-col--sm4 Grid-col--md3',
      }),
    ).toBe('Grid-col--xs6 Grid-col--sm4 Grid-col--md3')
  })

  it('maps masonry grid-column classes onto Vamis masonry column classes', () => {
    expect(cardsMasonryClassName('Grid-col--xs6 Grid-col--sm4 Grid-col--md3')).toBe(
      'vamis-cards--masonry-xs6 vamis-cards--masonry-sm4 vamis-cards--masonry-md3',
    )
    expect(cardsMasonryClassName('Grid-col--xs12 my-card')).toBe('vamis-cards--masonry-xs12 my-card')
    expect(cardsMasonryClassName('')).toBe('')
  })
})
