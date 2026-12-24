import { computed, inject, provide, unref, type ComputedRef, type InjectionKey, type Ref } from 'vue'

export type ModalPortalTarget = string | HTMLElement
export type ModalPortalTargetSource =
  | Ref<ModalPortalTarget | null | undefined>
  | ComputedRef<ModalPortalTarget | null | undefined>

export const ModalPortalTargetKey: InjectionKey<ModalPortalTargetSource> =
  Symbol('vamis-modal-portal-target')

export function provideModalPortalTarget(target: ModalPortalTargetSource): void {
  provide(ModalPortalTargetKey, target)
}

export function useModalPortalTarget(): ComputedRef<ModalPortalTarget | undefined> {
  const raw = inject(ModalPortalTargetKey, undefined)
  return computed(() => unref(raw) ?? undefined)
}
