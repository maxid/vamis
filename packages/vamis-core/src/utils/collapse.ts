/** Collapse / collapse-group 展开态。对齐 Amis `activeKey` + accordion。 */

import { evalExpression } from '../formula'

export function normalizeActiveKeys(activeKey: unknown, accordion = false): string[] {
  const list = Array.isArray(activeKey) ? activeKey : activeKey == null || activeKey === false ? [] : [activeKey]
  const keys = list.filter((item) => item != null && item !== '').map((item) => String(item))
  if (accordion) return keys.slice(0, 1)
  return keys
}

export function collapseItemKey(item: unknown, index: number): string {
  if (item && typeof item === 'object' && 'key' in item) {
    const key = (item as { key?: unknown }).key
    if (key != null && key !== '') return String(key)
  }
  return String(index)
}

export function standaloneCollapsed(schema: unknown): boolean {
  if (!schema || typeof schema !== 'object') return true
  const rec = schema as { collapsed?: unknown; active?: unknown }
  if (rec.collapsed === false || rec.active === true) return false
  return true
}

export function toggleCollapse(
  activeKeys: string[],
  key: string,
  accordion: boolean,
): { activeKeys: string[]; collapsed: boolean } {
  const id = String(key)
  const open = activeKeys.includes(id)
  if (open) {
    const next = accordion ? [] : activeKeys.filter((item) => item !== id)
    return { activeKeys: next, collapsed: true }
  }
  const next = accordion ? [id] : [...activeKeys, id]
  return { activeKeys: next, collapsed: false }
}

/**
 * 对齐 Amis `Collapse.tsx` → amis-ui `Collapse` 的 Transition：
 * `mountOnEnter` 首次展开才挂载；`unmountOnExit` 折叠后销毁；`leaving` 让退场动画期间仍保留内容。
 */
export function collapseBodyMounted(
  open: boolean,
  mountOnEnter: boolean,
  unmountOnExit: boolean,
  hasOpened: boolean,
  leaving = false,
): boolean {
  if (open || leaving) return true
  if (unmountOnExit) return false
  return !mountOnEnter || hasOpened
}

/**
 * Amis `enableFieldSetStyle`：`false` 关闭；字符串走表达式（如 `${enableFieldSetStyle}`）；
 * 缺省 / `true` 开启。是否真的套 FieldSet 皮肤还取决于 DOM 是否在 `.Form` 内。
 */
export function collapseFieldSetEnabled(
  raw: unknown,
  data: Record<string, unknown> = {},
): boolean {
  if (raw === false || raw === 0) return false
  if (typeof raw === 'string' && raw) return Boolean(evalExpression(raw, data))
  return true
}
