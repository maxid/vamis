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

export const INPUT_MONTH_RANGE_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export const INPUT_MONTH_RANGE_PROPERTIES: readonly ComponentPropertyContract[] =
  createDateRangeProperties('InputMonthRange')

export const INPUT_MONTH_RANGE_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_MONTH_RANGE_EVENTS: readonly ComponentEventContract[] = createDateRangeEvents('InputMonthRange')

export interface InputMonthRangeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_MONTH_RANGE_NON_PROPERTY_FIELDS: Record<string, InputMonthRangeNonPropertyFieldMeta> =
  createDateRangeNonPropertyFields('input-month-range')

export const INPUT_MONTH_RANGE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-month-range',
  properties: INPUT_MONTH_RANGE_PROPERTIES,
  styles: INPUT_MONTH_RANGE_STYLES,
  events: INPUT_MONTH_RANGE_EVENTS,
}
