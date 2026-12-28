import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import {
  DATE_DISPLAY_PROPERTY_SPECS,
  createDisplayProperties,
} from '../text-display-properties'
import {
  createDateDisplayNonPropertyFields,
  type DateDisplayNonPropertyFieldMeta,
} from './date-display-properties'

export const MONTH_DISPLAY_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type MonthDisplayEventName = (typeof MONTH_DISPLAY_EVENT)[keyof typeof MONTH_DISPLAY_EVENT]

export const MONTH_DISPLAY_PROPERTIES: readonly ComponentPropertyContract[] = createDisplayProperties(
  'Month',
  DATE_DISPLAY_PROPERTY_SPECS,
)
export const MONTH_DISPLAY_STYLES: readonly ComponentStyleContract[] = []
export const MONTH_DISPLAY_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Month')
export const MONTH_DISPLAY_NON_PROPERTY_FIELDS: Record<string, DateDisplayNonPropertyFieldMeta> =
  createDateDisplayNonPropertyFields('month')
export const MONTH_DISPLAY_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'month',
  properties: MONTH_DISPLAY_PROPERTIES,
  styles: MONTH_DISPLAY_STYLES,
  events: MONTH_DISPLAY_EVENTS,
}
