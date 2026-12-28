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

export const INPUT_TIME_RANGE_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export const INPUT_TIME_RANGE_PROPERTIES: readonly ComponentPropertyContract[] =
  createDateRangeProperties('InputTimeRange')

export const INPUT_TIME_RANGE_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_TIME_RANGE_EVENTS: readonly ComponentEventContract[] = createDateRangeEvents('InputTimeRange')

export interface InputTimeRangeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_TIME_RANGE_NON_PROPERTY_FIELDS: Record<string, InputTimeRangeNonPropertyFieldMeta> =
  createDateRangeNonPropertyFields('input-time-range')

export const INPUT_TIME_RANGE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-time-range',
  properties: INPUT_TIME_RANGE_PROPERTIES,
  styles: INPUT_TIME_RANGE_STYLES,
  events: INPUT_TIME_RANGE_EVENTS,
}
