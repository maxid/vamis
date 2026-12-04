/** Form `promptPageLeave`：是否脏、离开文案。对齐 Amis Form `blockRouting` / `store.modified`。 */

import type { PlainObject } from '../types'

function skipKey(key: string): boolean {
  return key.startsWith('__')
}

/** 公开数据域深比较。跳过 `__*`，避免数据链把脏检测打成恒真。 */
export function formValuesEqual(left: unknown, right: unknown): boolean {
  if (left === right) return true
  if (left == null || right == null) return left === right
  if (typeof left !== typeof right) return false
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false
    return left.every((item, index) => formValuesEqual(item, right[index]))
  }
  if (typeof left !== 'object' || typeof right !== 'object') return false
  const a = left as PlainObject
  const b = right as PlainObject
  const keys = new Set([...Object.keys(a), ...Object.keys(b)].filter((key) => !skipKey(key)))
  for (const key of keys) {
    if (!formValuesEqual(a[key], b[key])) return false
  }
  return true
}

/**
 * Amis `FormStore.modified`：有 `savedData` 就跟保存快照比，否则跟 pristine 比。
 * Vamis 表单原地改 `store.data`，必须 clone 快照后再深比较，不能用引用 `!==`。
 */
export function formIsModified(
  data: PlainObject,
  pristine: PlainObject,
  savedData?: PlainObject,
): boolean {
  if (savedData) return !formValuesEqual(savedData, data)
  return !formValuesEqual(pristine, data)
}

export const FORM_PROMPT_PAGE_LEAVE = 'Form.promptPageLeave'

export function formPromptPageLeaveMessage(
  schema: PlainObject,
  translate: (key: string) => string,
): string {
  const custom = schema.promptPageLeaveMessage
  if (typeof custom === 'string' && custom) return custom
  return translate(FORM_PROMPT_PAGE_LEAVE)
}
