import type { LocaleConfig } from '@maxid-open/vamis-core'
import type {
  ComponentContract,
  createComponentContractQuery,
} from '@maxid-open/vamis/contracts'
import { ACTION_CONTRACT, ACTION_EVENTS, ACTION_PROPERTIES, ACTION_STYLES } from '../../vamis/src/renderers/Action.meta'
import { ACTION_EVENT_LOCALES } from '../../vamis/src/renderers/Action.locale'

export type FullActionRoundtripVariant = 'A' | 'B'

export const FULL_ROUNDTRIP_A_NAMES = [
  'block',
  'label',
  'level',
  'size',
  'confirmText',
  'confirmTitle',
  'tooltip',
  'disabledTip',
  'tooltipPlacement',
  'badge',
  'icon',
  'rightIcon',
  'actionType',
  'msg',
  'url',
  'api',
  'activeLevel',
] as const

export const FULL_ROUNDTRIP_BETA_KEY = 'ActionUpgrade.betaHint'

export function createFullActionRoundtripParts(variant: FullActionRoundtripVariant): {
  contract: ComponentContract
  locales: Record<string, LocaleConfig>
} {
  const isB = variant === 'B'
  const properties = isB
    ? [
        ...ACTION_PROPERTIES,
        { name: 'betaActionHint', labelKey: FULL_ROUNDTRIP_BETA_KEY, valueType: 'string' as const, edit: 'auto' as const },
      ]
    : ACTION_PROPERTIES.filter((p) => (FULL_ROUNDTRIP_A_NAMES as readonly string[]).includes(p.name))

  return {
    contract: {
      protocol: 1,
      type: 'action',
      properties,
      styles: isB ? ACTION_STYLES : ACTION_STYLES.filter((s) => s.className === 'className'),
      events: ACTION_EVENTS,
    },
    locales: {
      'zh-CN': {
        ...ACTION_EVENT_LOCALES['zh-CN'],
        ...(isB ? { [FULL_ROUNDTRIP_BETA_KEY]: 'B扩展提示字段' } : {}),
      },
      'en-US': {
        ...ACTION_EVENT_LOCALES['en-US'],
        ...(isB ? { [FULL_ROUNDTRIP_BETA_KEY]: 'B Beta Hint' } : {}),
      },
    },
  }
}

export function createFullActionRoundtripContracts(
  variant: FullActionRoundtripVariant,
  factory: typeof createComponentContractQuery,
) {
  const { contract, locales } = createFullActionRoundtripParts(variant)
  const query = factory([{ contract, locales }])
  return {
    getComponentContract: query.getComponentContract,
    getComponentContractLocales: query.getComponentContractLocales,
  }
}
