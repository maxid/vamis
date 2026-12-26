import type { LocaleConfig } from '@maxid-open/vamis-core'
import type {
  ComponentContract,
  ComponentPropertyContract,
  createComponentContractQuery,
} from '@maxid-open/vamis/contracts'
import { ACTION_CONTRACT } from '../../vamis/src/renderers/Action.meta'
import { ACTION_EVENT_LOCALES } from '../../vamis/src/renderers/Action.locale'

export type ActionPropertyUpgradeVariant = 'A' | 'B'

export const ACTION_PROPERTY_UPGRADE_TYPE = 'action-complex-upgrade'
export const ACTION_UPGRADE_SHORTCUT_KEY = 'ActionUpgrade.property.shortcutHint'
export const ACTION_UPGRADE_BASE_PROPS = [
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
  'primary',
  'active',
  'activeClassName',
  'countDown',
  'countDownTpl',
  'hotKey',
  'loading',
  'loadingOn',
  'redirect',
  'downloadFileName',
  'fileName',
  'blank',
  'copyFormat',
  'title',
  'iconOnly',
  'tooltipRootClose',
  'vendor',
  'popOverContainerSelector',
  'body',
  'feedback',
  'dialog',
  'drawer',
  'toast',
  'required',
  'nextCondition',
  'close',
  'tooltipTrigger',
  'reload',
  'args',
  'messages',
  'onClick',
] as const

export const shortcutHintProperty: ComponentPropertyContract = {
  name: 'shortcutHint',
  labelKey: ACTION_UPGRADE_SHORTCUT_KEY,
  valueType: 'string',
  edit: 'auto',
}

export function createActionPropertyUpgradeParts(variant: ActionPropertyUpgradeVariant): {
  contract: ComponentContract
  locales: Record<string, LocaleConfig>
} {
  const extraProperties: ComponentPropertyContract[] = variant === 'B' ? [shortcutHintProperty] : []
  return {
    contract: {
      protocol: 1,
      type: ACTION_PROPERTY_UPGRADE_TYPE,
      properties: [...(ACTION_CONTRACT.properties || []), ...extraProperties],
      styles: ACTION_CONTRACT.styles,
      events: ACTION_CONTRACT.events,
    },
    locales: {
      'zh-CN': {
        ...ACTION_EVENT_LOCALES['zh-CN'],
        ...(variant === 'B' ? { [ACTION_UPGRADE_SHORTCUT_KEY]: 'B快捷键提示' } : {}),
      },
      'en-US': {
        ...ACTION_EVENT_LOCALES['en-US'],
        ...(variant === 'B' ? { [ACTION_UPGRADE_SHORTCUT_KEY]: 'B Shortcut Hint' } : {}),
      },
    },
  }
}

export function createActionPropertyUpgradeContracts(
  variant: ActionPropertyUpgradeVariant,
  factory: typeof createComponentContractQuery,
) {
  const { contract, locales } = createActionPropertyUpgradeParts(variant)
  const query = factory([{ contract, locales }])
  return {
    getComponentContract: query.getComponentContract,
    getComponentContractLocales: query.getComponentContractLocales,
  }
}
