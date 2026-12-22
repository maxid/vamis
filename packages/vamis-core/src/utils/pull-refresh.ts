/**
 * 移动端下拉刷新。对齐 Amis 6.13.0 `amis-ui/src/components/PullRefresh.tsx` 与
 * `amis/src/renderers/Page.tsx` 的 `pullRefresh` 配置 / 手势 / 文案链路。
 */

import type { PlainObject } from '../types'

export const PULL_REFRESH_PULL_DISTANCE = 28
export const PULL_REFRESH_MIN_DISTANCE = 10

export type PullRefreshStatus = 'normal' | 'pulling' | 'loosing' | 'loading' | 'success'
export type PullRefreshTouchDirection = '' | 'vertical' | 'horizontal'
export type PullRefreshTextKey =
  | 'normalText'
  | 'pullingText'
  | 'loosingText'
  | 'loadingText'
  | 'successText'
  | 'completedText'
export type PullRefreshContentText = Partial<Record<PullRefreshTextKey, string>>
export type PullRefreshTexts = Record<PullRefreshTextKey, string>

const TEXT_FALLBACKS: Record<PullRefreshTextKey, string> = {
  normalText: 'pullRefresh.normalText',
  pullingText: 'pullRefresh.pullingText',
  loosingText: 'pullRefresh.loosingText',
  loadingText: 'pullRefresh.loadingText',
  successText: 'pullRefresh.successText',
  completedText: 'pullRefresh.completedText',
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

/**
 * Page `defaultProps.pullRefresh = { disabled: true }`；schema 显式写 `pullRefresh`
 * 时原样展开（非对象 truthy 按空配置，对齐 JSX 的 `{...pullRefresh}`）。
 */
export function resolvePullRefreshConfig(raw: unknown): PlainObject {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as PlainObject
  if (raw) return {}
  return { disabled: true }
}

/** 仅移动端 + `pullRefresh` truthy 且 `!disabled` 时包一层 PullRefresh。 */
export function pullRefreshEnabled(raw: unknown, mobileUI = false): boolean {
  if (!mobileUI || !raw) return false
  return !resolvePullRefreshConfig(raw).disabled
}

/** Amis `ease`：基准 28px，超过后两段衰减并取整。 */
export function pullRefreshEase(distance: number): number {
  const pullDistance = PULL_REFRESH_PULL_DISTANCE

  if (distance > pullDistance) {
    if (distance < pullDistance * 2) {
      distance = pullDistance + (distance - pullDistance) / 2
    } else {
      distance = pullDistance * 1.5 + (distance - pullDistance * 2) / 4
    }
  }

  return Math.round(distance)
}

/** Amis `setStatus`：loading 优先，其次按 28px 阈值分 pulling / loosing。 */
export function pullRefreshStatus(distance: number, loading = false): Exclude<PullRefreshStatus, 'success'> {
  if (loading) return 'loading'
  if (distance === 0) return 'normal'
  if (Math.abs(distance) < PULL_REFRESH_PULL_DISTANCE) return 'pulling'
  return 'loosing'
}

/** Amis `use-touch` 的 `getDirection`：首次超过 10px 后锁定横向 / 纵向。 */
export function pullRefreshTouchDirection(
  offsetX: number,
  offsetY: number,
): PullRefreshTouchDirection {
  if (offsetX > offsetY && offsetX > PULL_REFRESH_MIN_DISTANCE) return 'horizontal'
  if (offsetY > offsetX && offsetY > PULL_REFRESH_MIN_DISTANCE) return 'vertical'
  return ''
}

/** 文案只读 `contentText.*`，顶层 normalText / pullingText 等与 Amis 6.13.0 一样被忽略。 */
export function pullRefreshTexts(
  contentText: unknown,
  translate: (key: string) => string,
): PullRefreshTexts {
  const override = asRecord(contentText)
  const out = {} as PullRefreshTexts
  for (const key of Object.keys(TEXT_FALLBACKS) as PullRefreshTextKey[]) {
    const value = override[key]
    out[key] = value == null ? translate(TEXT_FALLBACKS[key]) : String(value)
  }
  return out
}

/** `getStatusText`：props.loading → completed → status 对应文案。 */
export function pullRefreshDisplayText(options: {
  status: PullRefreshStatus | string
  loading?: boolean
  completed?: boolean
  texts: PullRefreshTexts
}): string {
  if (options.loading) return options.texts.loadingText
  if (options.completed) return options.texts.completedText
  const key = `${options.status}Text` as PullRefreshTextKey
  return options.texts[key] ?? ''
}
