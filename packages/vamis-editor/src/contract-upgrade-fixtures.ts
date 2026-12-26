import { defineComponent, h } from 'vue'
import {
  createVamisEvent,
  eventEvalData,
  runOnEvent,
  useData,
  useEnv,
  type LocaleConfig,
} from '@maxid-open/vamis-core'
import type {
  ComponentContract,
  createComponentContractQuery,
} from '@maxid-open/vamis/contracts'

export type UpgradeVariant = 'A' | 'B'

export const UPGRADE_CLICK_KEY = 'UpgradeFixture.event.click'
export const UPGRADE_MOUSEENTER_KEY = 'UpgradeFixture.event.mouseenter'
export const UPGRADE_BLOCK_KEY = 'UpgradeFixture.property.block'
export const UPGRADE_LABEL_KEY = 'UpgradeFixture.property.label'
export const UPGRADE_PAYLOAD_MARKER = 'fixture-marker-7'

export function createUpgradeFixtureParts(variant: UpgradeVariant): {
  contract: ComponentContract
  locales: Record<string, LocaleConfig>
} {
  const labelProperty = {
    name: 'label',
    labelKey: UPGRADE_LABEL_KEY,
    valueType: 'string',
    accepts: [false],
    edit: 'auto',
  } as const
  const labelLocales = {
    'zh-CN': { [UPGRADE_LABEL_KEY]: '按钮文案' },
    'en-US': { [UPGRADE_LABEL_KEY]: 'Button text' },
  }
  const clickEvent = {
    eventName: 'click',
    eventLabel: UPGRADE_CLICK_KEY,
    description: `${UPGRADE_CLICK_KEY}.description`,
    defaultShow: true,
  }
  const clickLocales = {
    'zh-CN': {
      [UPGRADE_CLICK_KEY]: '点击',
      [`${UPGRADE_CLICK_KEY}.description`]: '点击时触发',
      ...labelLocales['zh-CN'],
    },
    'en-US': {
      [UPGRADE_CLICK_KEY]: 'Click',
      [`${UPGRADE_CLICK_KEY}.description`]: 'Triggered on click',
      ...labelLocales['en-US'],
    },
  }
  if (variant === 'A') {
    return {
      contract: { protocol: 1, type: 'action', properties: [labelProperty], events: [clickEvent] },
      locales: clickLocales,
    }
  }
  return {
    contract: {
      protocol: 1,
      type: 'action',
      properties: [
        labelProperty,
        {
          name: 'block',
          labelKey: UPGRADE_BLOCK_KEY,
          valueType: 'boolean',
          defaultValue: false,
          edit: 'auto',
        },
      ],
      events: [
        clickEvent,
        {
          eventName: 'mouseenter',
          eventLabel: UPGRADE_MOUSEENTER_KEY,
          description: `${UPGRADE_MOUSEENTER_KEY}.description`,
        },
      ],
    },
    locales: {
      'zh-CN': {
        ...clickLocales['zh-CN'],
        [UPGRADE_MOUSEENTER_KEY]: 'B悬停进入',
        [`${UPGRADE_MOUSEENTER_KEY}.description`]: 'B鼠标移入时触发',
        [UPGRADE_BLOCK_KEY]: 'B整块显示',
      },
      'en-US': {
        ...clickLocales['en-US'],
        [UPGRADE_MOUSEENTER_KEY]: 'B Mouse Enter',
        [`${UPGRADE_MOUSEENTER_KEY}.description`]: 'B triggered on mouse enter',
        [UPGRADE_BLOCK_KEY]: 'B Block Layout',
      },
    },
  }
}

export function createUpgradeFixtureContracts(
  variant: UpgradeVariant,
  factory: typeof createComponentContractQuery,
): Pick<ReturnType<typeof createComponentContractQuery>, 'getComponentContract' | 'getComponentContractLocales'> {
  const { contract, locales } = createUpgradeFixtureParts(variant)
  const query = factory([{ contract, locales }])
  return {
    getComponentContract: query.getComponentContract,
    getComponentContractLocales: query.getComponentContractLocales,
  }
}

export function createUpgradeFixtureComponent(variant: UpgradeVariant) {
  const emitted = variant === 'A' ? new Set(['click']) : new Set(['click', 'mouseenter'])
  return defineComponent({
    name: `UpgradeFixtureAction${variant}`,
    props: {
      schema: { type: Object, required: true },
    },
    setup(props) {
      const env = useEnv()
      const data = useData()

      async function dispatch(name: string, native: Event) {
        const event = createVamisEvent(name, { marker: UPGRADE_PAYLOAD_MARKER }, native)
        const ctx = {
          env,
          data: eventEvalData(data.value || {}, event),
          event,
        } as Parameters<typeof runOnEvent>[2]
        await runOnEvent(props.schema, name, ctx)
      }

      return () => {
        const listeners: Record<string, (event: Event) => void> = {}
        if (emitted.has('click')) listeners.onClick = (event) => void dispatch('click', event)
        if (emitted.has('mouseenter')) listeners.onMouseenter = (event) => void dispatch('mouseenter', event)
        const blockActive = variant === 'B' && props.schema.block === true
        return h(
          'button',
          {
            type: 'button',
            class: ['fixture-runtime-btn', blockActive ? 'w-full' : undefined],
            'data-fixture-btn': '',
            'data-block-full': blockActive ? 'true' : 'false',
            ...listeners,
          },
          'fixture',
        )
      }
    },
  })
}
