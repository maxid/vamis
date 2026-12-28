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

export const TIME_DISPLAY_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type TimeDisplayEventName = (typeof TIME_DISPLAY_EVENT)[keyof typeof TIME_DISPLAY_EVENT]

export const TIME_DISPLAY_PROPERTIES: readonly ComponentPropertyContract[] = createDisplayProperties(
  'Time',
  DATE_DISPLAY_PROPERTY_SPECS,
)
export const TIME_DISPLAY_STYLES: readonly ComponentStyleContract[] = []
export const TIME_DISPLAY_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Time')
export const TIME_DISPLAY_NON_PROPERTY_FIELDS: Record<string, DateDisplayNonPropertyFieldMeta> =
  createDateDisplayNonPropertyFields('time')
export const TIME_DISPLAY_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'time',
  properties: TIME_DISPLAY_PROPERTIES,
  styles: TIME_DISPLAY_STYLES,
  events: TIME_DISPLAY_EVENTS,
}
