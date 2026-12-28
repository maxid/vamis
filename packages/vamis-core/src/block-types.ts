import type { PlainObject, SchemaObject } from './types'
import { dataMapping } from './utils/data-mapping'

export interface BlockSlotContract {
  label?: string
  description?: string
  acceptTypes?: string[]
  multiple?: boolean
  minItems?: number
  maxItems?: number
}

export interface BlockEventContract {
  label?: string
  description?: string
  dataSchema?: Record<string, unknown>
}

export interface BlockActionContract {
  label?: string
  description?: string
  argsSchema?: Record<string, unknown>
}

/** 自定义业务区块（Block）纯数据契约：propsSchema 描述 schema.props，供校验/面板/AI 三处同源消费。 */
export interface BlockContract {
  protocol: 1
  type: string
  name: string
  description?: string
  formItem?: boolean
  propsSchema: Record<string, unknown>
  slots?: Record<string, BlockSlotContract>
  events?: Record<string, BlockEventContract>
  actions?: Record<string, BlockActionContract>
  requiredEnvCapabilities?: string[]
}

function isPlainRecord(value: unknown): value is PlainObject {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/**
 * 解析 Block 的 schema.props：
 * - 仅取 `schema.props`（普通对象），用数据域求值其中的 `${...}` / `$name` 模板，保留值类型；
 * - `convertKeyToPath` 传 false，避免 `'a.b'` 这种业务 key 被转成嵌套路径；
 * - 剔除解析结果为 `undefined` 的顶层键；深拷贝不共享可变引用。
 */
export function resolveBlockProps(schema: SchemaObject, data: PlainObject = {}): PlainObject {
  const raw = isPlainRecord(schema?.props) ? schema.props : undefined
  if (!raw) return {}
  const mapped = dataMapping(raw, data, false) as PlainObject
  if (!isPlainRecord(mapped)) return {}
  const out: PlainObject = {}
  for (const key of Object.keys(mapped)) {
    if (mapped[key] !== undefined) out[key] = mapped[key]
  }
  return out
}

/** 便捷把多个 BlockContract（或 BlockDefinition.contract）汇总成 validateSchema 可用的 contracts 映射。 */
export function blockContracts(
  ...items: Array<BlockContract | { contract: BlockContract }>
): Record<string, BlockContract> {
  const out: Record<string, BlockContract> = {}
  for (const item of items) {
    const contract = 'contract' in item && item.contract ? item.contract : (item as BlockContract)
    if (contract && typeof contract.type === 'string' && contract.type) out[contract.type] = contract
  }
  return out
}
