/**
 * D8 可视化调试状态（仅开发开关开启时启用）。
 *
 * 与 Amis `amis-core/src/utils/debug.tsx` 对齐的是产品能力，不是内部状态模型：
 * - 运行日志：收集 `reportDiagnostic` 与动作日志，最多 200 条；
 * - 数据链检查器：每个 `SchemaRenderer` 注册一个可点击节点与自己的数据层级链；
 * - 全局单面板：整个 document 只挂一个面板，多根 VamisRoot 共享；
 * - 日志进入状态前就脱敏，面板只渲染脱敏副本；未开启时 VamisRoot / SchemaRenderer 不注册节点、
 *   不写 `data-debug-id`、不挂面板。
 */
import { computed, reactive } from 'vue'
import type { PlainObject } from './types'
import { sanitizeDebugText, sanitizeDebugValue } from './debug-sanitize'

export type DebugLogCategory = 'api' | 'action' | 'expression' | 'renderer' | 'event' | 'debug' | 'error'
export type DebugLogLevel = 'debug' | 'warn' | 'error'

export interface DebugLogEntry {
  id: number
  category: DebugLogCategory
  level: DebugLogLevel
  message: string
  data?: unknown
}

/** 数据链的一层（组件自身 overlay / 子域、父级子域、根域……）。 */
export interface DebugDataLevel {
  data: PlainObject
}

export interface DebugNodeSource {
  getName: () => string
  getDataChain: () => DebugDataLevel[]
  getPath?: () => string | undefined
}

export interface DebugState {
  active: boolean
  tab: 'log' | 'inspect'
  position: 'left' | 'right'
  expanded: boolean
  inspectMode: boolean
  hoverId: string
  activeId: string
  width: number | null
  logs: DebugLogEntry[]
  /** 节点注册 / 注销 / 名称变化版本，面板用它让 inspected 信息重新计算。 */
  nodeVersion: number
  nextLogId: number
}

export const debugState = reactive<DebugState>({
  active: false,
  tab: 'log',
  position: 'right',
  expanded: false,
  inspectMode: false,
  hoverId: '',
  activeId: '',
  width: null,
  logs: [],
  nodeVersion: 0,
  nextLogId: 0,
})

export const MAX_DEBUG_LOGS = 200

const debugNodes = new Map<string, DebugNodeSource>()
let debugNodeSeq = 0

export const debugDisabled = computed(() => false)
export const emptyDebugChain = computed<DebugDataLevel[]>(() => [])

export function createDebugNodeId(): string {
  debugNodeSeq += 1
  return `vamis-debug-node-${debugNodeSeq}`
}

export function registerDebugNode(id: string, source: DebugNodeSource): void {
  debugNodes.set(id, source)
  debugState.nodeVersion += 1
}

export function unregisterDebugNode(id: string): void {
  if (!debugNodes.delete(id)) return
  debugState.nodeVersion += 1
  if (debugState.activeId === id) debugState.activeId = ''
  if (debugState.hoverId === id) debugState.hoverId = ''
}

export function getDebugNode(id: string): DebugNodeSource | undefined {
  return id ? debugNodes.get(id) : undefined
}

/** 写入一条已脱敏的调试运行日志；未挂面板时静默丢弃。 */
export function pushDebugLog(
  category: DebugLogCategory,
  message: string,
  data?: unknown,
): void {
  if (!debugState.active) return
  const entry: DebugLogEntry = {
    id: (debugState.nextLogId += 1),
    category,
    level: category === 'error' ? 'error' : 'debug',
    message: sanitizeDebugText(message),
  }
  if (data !== undefined) entry.data = sanitizeDebugValue(data)
  debugState.logs.push(entry)
  const overflow = debugState.logs.length - MAX_DEBUG_LOGS
  if (overflow > 0) debugState.logs.splice(0, overflow)
}

export function clearDebugLogs(): void {
  debugState.logs.splice(0)
}

/**
 * 清空一次调试会话的瞬态（日志 / 选中 / 面板位置 / 注册节点）。
 * `preserveNodes` 供运行中后开开关时保留已挂载节点的注册；关闭会话仍清空节点表。
 */
export function resetDebugState(preserveNodes = false): void {
  debugState.tab = 'log'
  debugState.position = 'right'
  debugState.expanded = false
  debugState.inspectMode = false
  debugState.hoverId = ''
  debugState.activeId = ''
  debugState.width = null
  debugState.logs.splice(0)
  debugState.nextLogId = 0
  if (!preserveNodes) debugNodes.clear()
  debugState.nodeVersion += 1
}
