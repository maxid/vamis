import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
import { assertSafeData, clonePlainData, isPlainRecord } from '../resource/overrides'

export interface ProStatFilterCardItem {
  label: string
  value?: string | number
  /** 动态数值表达式（如 `${pendingCount}`）；与 value 二选一，value 优先。 */
  valueExpr?: string
  filterField: string
  filterValue: unknown
  icon?: string
  theme?: string
}

export interface ProCompileStatFilterCardsOptions {
  cards?: readonly ProStatFilterCardItem[]
  /** cards 的别名（同时给时 cards 优先）。 */
  items?: readonly ProStatFilterCardItem[]
  /** 目标 CRUD 的 name。 */
  target?: string
  /** target 的别名（同时给时 target 优先）。 */
  targetName?: string
}

/**
 * 指标筛选卡预置：输出原生 `grid` + `card` Schema。
 * 每张卡 `itemAction` 为 `{ actionType: 'reload', target, data: { [filterField]: filterValue } }`：
 * 点击后目标 CRUD 将 data 合并进 `store.query`、页码归 1 并恰好重拉一次列表。
 */
export function compileProStatFilterCards(options: ProCompileStatFilterCardsOptions): SchemaObject {
  if (!isPlainRecord(options)) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'statCards')
  const list = options.cards ?? options.items
  if (!Array.isArray(list) || list.length === 0) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'cards')
  const target = options.target ?? options.targetName
  if (typeof target !== 'string' || !target.trim()) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'target')

  const md = Math.max(1, Math.floor(12 / Math.min(list.length, 4)))
  const columns: SchemaObject[] = list.map((raw, index) => {
    const path = `cards[${index}]`
    if (!isPlainRecord(raw)) throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
    if (typeof raw.label !== 'string' || !raw.label.trim()) throw new ProCompileError('INVALID_RESOURCE_SPEC', `${path}.label`)
    if (typeof raw.filterField !== 'string' || !raw.filterField.trim() || /\s/.test(raw.filterField)) {
      throw new ProCompileError('INVALID_RESOURCE_SPEC', `${path}.filterField`)
    }
    const value = raw.value !== undefined ? raw.value : raw.valueExpr
    if (value === undefined || !(typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)))) {
      throw new ProCompileError('INVALID_RESOURCE_SPEC', `${path}.value`)
    }
    assertSafeData(raw.filterValue, `${path}.filterValue`, 'INVALID_RESOURCE_SPEC')
    if (raw.icon !== undefined && typeof raw.icon !== 'string') throw new ProCompileError('INVALID_RESOURCE_SPEC', `${path}.icon`)
    if (raw.theme !== undefined && typeof raw.theme !== 'string') throw new ProCompileError('INVALID_RESOURCE_SPEC', `${path}.theme`)

    const card: SchemaObject = {
      type: 'card',
      title: raw.label,
      body: value,
      itemAction: {
        actionType: 'reload',
        target: target.trim(),
        data: { [raw.filterField]: clonePlainData(raw.filterValue) },
      },
    }
    if (raw.icon !== undefined) card.icon = raw.icon
    if (raw.theme !== undefined) card.theme = raw.theme
    return { md, xs: 12, body: card }
  })

  return { type: 'grid', columns }
}
