import { inject, type InjectionKey } from 'vue'
import type { PlainObject } from '@maxid-open/vamis-core'

export type SearchQueryHandler = (extra: PlainObject) => Promise<void> | void

export const SearchQueryKey: InjectionKey<SearchQueryHandler> = Symbol('vamis-search-query-host')

export function useSearchQueryHost(): SearchQueryHandler | undefined {
  return inject(SearchQueryKey, undefined)
}
