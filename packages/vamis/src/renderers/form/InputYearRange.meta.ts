import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import {
  createDateRangeEvents,
  createDateRangeNonPropertyFields,
  createDateRangeProperties,
} from './date-range-properties'

export const INPUT_YEAR_RANGE_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export const INPUT_YEAR_RANGE_PROPERTIES: readonly ComponentPropertyContract[] =
  createDateRangeProperties('InputYearRange')

export const INPUT_YEAR_RANGE_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_YEAR_RANGE_EVENTS: readonly ComponentEventContract[] = createDateRangeEvents('InputYearRange')

export interface InputYearRangeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_YEAR_RANGE_NON_PROPERTY_FIELDS: Record<string, InputYearRangeNonPropertyFieldMeta> =
  createDateRangeNonPropertyFields('input-year-range')

export const INPUT_YEAR_RANGE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-year-range',
  properties: INPUT_YEAR_RANGE_PROPERTIES,
  styles: INPUT_YEAR_RANGE_STYLES,
  events: INPUT_YEAR_RANGE_EVENTS,
}
