import type { ComponentContractDiagnostic } from '@maxid-open/vamis/contracts'

export interface ContractDriftInput {
  canonicals: Array<Record<string, any>>
}

export interface ContractDriftResult {
  errors: string[]
  pending: string[]
  stats: {
    canonicalCount: number
    panelTypeCount: number
    propertyCount: number
    styleCount: number
    eventCount: number
  }
}

export function evaluateContractDrift(input: ContractDriftInput): ContractDriftResult
export function collectAllPanelNodes(nodes: unknown, out?: Array<Record<string, unknown>>): Array<Record<string, unknown>>
export function collectPropertyFieldNames(nodes: unknown, out?: string[]): string[]

export function canonicalStyleScanFiles(canonicalType: string, registryFiles?: string[]): string[]
