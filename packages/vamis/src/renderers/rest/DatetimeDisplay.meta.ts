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

export const DATETIME_DISPLAY_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type DatetimeDisplayEventName =
  (typeof DATETIME_DISPLAY_EVENT)[keyof typeof DATETIME_DISPLAY_EVENT]

export const DATETIME_DISPLAY_PROPERTIES: readonly ComponentPropertyContract[] = createDisplayProperties(
  'Datetime',
  DATE_DISPLAY_PROPERTY_SPECS,
)
export const DATETIME_DISPLAY_STYLES: readonly ComponentStyleContract[] = []
export const DATETIME_DISPLAY_EVENTS: readonly ComponentEventContract[] =
  createHostMouseEvents('Datetime')
export const DATETIME_DISPLAY_NON_PROPERTY_FIELDS: Record<string, DateDisplayNonPropertyFieldMeta> =
  createDateDisplayNonPropertyFields('datetime')
export const DATETIME_DISPLAY_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'datetime',
  properties: DATETIME_DISPLAY_PROPERTIES,
  styles: DATETIME_DISPLAY_STYLES,
  events: DATETIME_DISPLAY_EVENTS,
}
