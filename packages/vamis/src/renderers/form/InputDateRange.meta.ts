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

export const INPUT_DATE_RANGE_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export const INPUT_DATE_RANGE_PROPERTIES: readonly ComponentPropertyContract[] =
  createDateRangeProperties('InputDateRange')

export const INPUT_DATE_RANGE_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_DATE_RANGE_EVENTS: readonly ComponentEventContract[] = createDateRangeEvents('InputDateRange')

export interface InputDateRangeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_DATE_RANGE_NON_PROPERTY_FIELDS: Record<string, InputDateRangeNonPropertyFieldMeta> =
  createDateRangeNonPropertyFields('input-date-range', 'input-datetime-range')

export const INPUT_DATE_RANGE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-date-range',
  scenarioTypes: ['input-datetime-range'],
  properties: INPUT_DATE_RANGE_PROPERTIES,
  styles: INPUT_DATE_RANGE_STYLES,
  events: INPUT_DATE_RANGE_EVENTS,
}
