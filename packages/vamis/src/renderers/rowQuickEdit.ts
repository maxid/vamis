import { inject, provide, type InjectionKey } from 'vue'
import type { PlainObject } from '@maxid-open/vamis-core'

/** 行内 QuickEditHost 确认后把多字段值交回所在行（Table / List / Cards 共用）。 */
export type RowQuickEditHandler = (
  values: PlainObject,
  saveImmediately?: boolean | { api?: unknown },
) => void

export const RowQuickEditKey: InjectionKey<RowQuickEditHandler> = Symbol('vamis-row-quick-edit')

export function provideRowQuickEdit(handler: RowQuickEditHandler) {
  provide(RowQuickEditKey, handler)
}

export function useRowQuickEdit(): RowQuickEditHandler | undefined {
  return inject(RowQuickEditKey, undefined)
}
