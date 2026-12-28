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

export const DATE_DISPLAY_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type DateDisplayEventName = (typeof DATE_DISPLAY_EVENT)[keyof typeof DATE_DISPLAY_EVENT]

export const DATE_DISPLAY_PROPERTIES: readonly ComponentPropertyContract[] = createDisplayProperties(
  'Date',
  DATE_DISPLAY_PROPERTY_SPECS,
)
export const DATE_DISPLAY_STYLES: readonly ComponentStyleContract[] = []
export const DATE_DISPLAY_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Date')
export const DATE_DISPLAY_NON_PROPERTY_FIELDS: Record<string, DateDisplayNonPropertyFieldMeta> =
  createDateDisplayNonPropertyFields('date')
export const DATE_DISPLAY_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'date',
  properties: DATE_DISPLAY_PROPERTIES,
  styles: DATE_DISPLAY_STYLES,
  events: DATE_DISPLAY_EVENTS,
}
