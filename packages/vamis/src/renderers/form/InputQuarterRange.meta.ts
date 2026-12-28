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

export const INPUT_QUARTER_RANGE_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export const INPUT_QUARTER_RANGE_PROPERTIES: readonly ComponentPropertyContract[] =
  createDateRangeProperties('InputQuarterRange')

export const INPUT_QUARTER_RANGE_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_QUARTER_RANGE_EVENTS: readonly ComponentEventContract[] = createDateRangeEvents('InputQuarterRange')

export interface InputQuarterRangeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_QUARTER_RANGE_NON_PROPERTY_FIELDS: Record<string, InputQuarterRangeNonPropertyFieldMeta> =
  createDateRangeNonPropertyFields('input-quarter-range')

export const INPUT_QUARTER_RANGE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-quarter-range',
  properties: INPUT_QUARTER_RANGE_PROPERTIES,
  styles: INPUT_QUARTER_RANGE_STYLES,
  events: INPUT_QUARTER_RANGE_EVENTS,
}
