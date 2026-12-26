import type { ComponentContract, createComponentContractQuery } from '@maxid-open/vamis/contracts'

type ContractsModule = typeof import('@maxid-open/vamis/contracts')

export interface Bl01VariantFilter {
  excludeProps?: readonly string[]
  excludeStyles?: readonly string[]
  excludeSelectors?: Record<string, readonly string[]>
  excludeEvents?: readonly string[]
  excludeOptionValues?: Record<string, readonly (string | number | boolean | null)[]>
}

export function filterBl01Contract(contract: ComponentContract, filter: Bl01VariantFilter): ComponentContract {
  const excludeProps = new Set(filter.excludeProps || [])
  const excludeStyles = new Set(filter.excludeStyles || [])
  const excludeEvents = new Set(filter.excludeEvents || [])
  return {
    ...contract,
    properties: (contract.properties || [])
      .filter((p) => !excludeProps.has(p.name))
      .map((p) => {
        const copy = { ...p }
        if (p.accepts) copy.accepts = [...p.accepts]
        if (p.options) {
          const excludedVals = filter.excludeOptionValues?.[p.name]
          copy.options = p.options
            .filter((o) => !(excludedVals && excludedVals.includes(o.value)))
            .map((o) => ({ ...o }))
        }
        return copy
      }),
    styles: (contract.styles || [])
      .filter((s) => !excludeStyles.has(s.className))
      .map((s) => {
        const copy = { ...s }
        if (s.states) copy.states = [...s.states]
        if (s.capabilities) copy.capabilities = [...s.capabilities]
        if (s.selectors) {
          const excludedSels = filter.excludeSelectors?.[s.className] || []
          copy.selectors = s.selectors.filter((sel) => !excludedSels.includes(sel.selector)).map((sel) => ({ ...sel }))
        }
        return copy
      }),
    events: (contract.events || []).filter((e) => !excludeEvents.has(e.eventName)).map((e) => ({ ...e })),
  }
}

export function buildBl01ContractMock(
  actual: ContractsModule,
  canonical: string,
  variant: 'A' | 'B',
  filter: Bl01VariantFilter,
): Pick<ContractsModule, 'getComponentContract' | 'getComponentContractLocales'> {
  const found = actual.getComponentContract(canonical)
  if (found.status !== 'found') throw new Error(`Roundtrip base contract "${canonical}" not found`)
  const localeLookup = actual.getComponentContractLocales(canonical)
  const locales = localeLookup.status === 'found' ? localeLookup.locales : {}
  const contract = variant === 'B' ? found.contract : filterBl01Contract(found.contract, filter)
  const query: ReturnType<typeof createComponentContractQuery> = actual.createComponentContractQuery([{ contract, locales }])
  return {
    getComponentContract: query.getComponentContract,
    getComponentContractLocales: query.getComponentContractLocales,
  }
}
