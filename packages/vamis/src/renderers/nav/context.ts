import { inject, provide, type ComputedRef, type InjectionKey } from 'vue'
import type { NavLink, ResolvedIcon, SchemaObject } from '@maxid-open/vamis-core'

export type NavMode = 'inline' | 'float' | 'panel' | 'horizontal'

/** Nav 树内共享状态：根节点持有数据/事件/浮层，递归的 NavItem 只读与回调。 */
export interface NavContext {
  stacked: ComputedRef<boolean>
  collapsed: ComputedRef<boolean>
  mode: ComputedRef<NavMode>
  indentSize: ComputedRef<number>
  arrowAfter: ComputedRef<boolean>
  expandIconSchema: ComputedRef<SchemaObject | null>
  expandIcon: ComputedRef<ResolvedIcon | null>
  expandIconRaw: ComputedRef<string>
  itemBadge: ComputedRef<SchemaObject | null>
  itemActions: ComputedRef<SchemaObject[]>
  draggable: ComputedRef<boolean>
  popupClassName: ComputedRef<string>
  isOpen(link: NavLink): boolean
  isDeferPending(link: NavLink): boolean
  isLinkLoading(link: NavLink): boolean
  isOverflowExpanded(parentId: string): boolean
  onItemClick(link: NavLink, event: MouseEvent | KeyboardEvent): Promise<boolean>
  onPanelItemClick(link: NavLink, event: MouseEvent | KeyboardEvent): Promise<boolean>
  onExpandOverflow(parent: NavLink, child: NavLink, event: MouseEvent): Promise<void>
  linkIcon(link: NavLink): ResolvedIcon | null
  linkData(link: NavLink): Record<string, unknown>
  popupOpen(id: string): boolean
  openPopup(id: string, chain: string[]): void
  closePopup(id: string): void
  scheduleClosePopup(id: string, chain: string[]): void
  closeAllPopups(): void
  onDragStart(link: NavLink, event: DragEvent, rowEl: HTMLElement | null): void
  onDragEnd(event: DragEvent): void
  dragLinkId(): string
}

export const NAV_CONTEXT: InjectionKey<NavContext> = Symbol('vamis-nav-context')

export function provideNavContext(ctx: NavContext): void {
  provide(NAV_CONTEXT, ctx)
}

export function useNavContext(): NavContext {
  const ctx = inject(NAV_CONTEXT, null)
  if (!ctx) throw new Error('Nav context missing')
  return ctx
}
