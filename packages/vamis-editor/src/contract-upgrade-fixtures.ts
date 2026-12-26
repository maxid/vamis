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
  ComponentPropertyContract,
  createComponentContractQuery,
} from '@maxid-open/vamis/contracts'
import { BasePlugin } from './plugin'

export type UpgradeVariant = 'A' | 'B'

export interface UpgradeFixtureOptions {
  customProperty?: boolean
}

export const UPGRADE_CLICK_KEY = 'UpgradeFixture.event.click'
export const UPGRADE_MOUSEENTER_KEY = 'UpgradeFixture.event.mouseenter'
export const UPGRADE_BLOCK_KEY = 'UpgradeFixture.property.block'
export const UPGRADE_LABEL_KEY = 'UpgradeFixture.property.label'
export const UPGRADE_LEVEL_KEY = 'UpgradeFixture.property.level'
export const UPGRADE_SIZE_KEY = 'UpgradeFixture.property.size'
export const UPGRADE_CUSTOM_PROPERTY_KEY = 'UpgradeFixture.property.customLayoutSpec'
export const UPGRADE_PAYLOAD_MARKER = 'fixture-marker-7'
export const UPGRADE_LAYOUT_COMPLEX_PROPERTY_NAMES = [
  'tooltip',
  'disabledTip',
  'tooltipPlacement',
  'confirmText',
  'confirmTitle',
] as const

function layoutComplexProperties(): ComponentPropertyContract[] {
  return [
    {
      name: 'tooltip',
      labelKey: 'UpgradeFixture.property.tooltip',
      valueType: 'schema',
      edit: 'custom',
    },
    {
      name: 'disabledTip',
      labelKey: 'UpgradeFixture.property.disabledTip',
      valueType: 'schema',
      edit: 'custom',
    },
    {
      name: 'tooltipPlacement',
      labelKey: 'UpgradeFixture.property.tooltipPlacement',
      valueType: 'string',
      edit: 'auto',
      options: ['top', 'right', 'bottom', 'left'].map((value) => ({
        labelKey: `UpgradeFixture.property.tooltipPlacement.option.${value}`,
        value,
      })),
    },
    {
      name: 'confirmText',
      labelKey: 'UpgradeFixture.property.confirmText',
      valueType: 'string',
      accepts: [false],
      edit: 'auto',
    },
    {
      name: 'confirmTitle',
      labelKey: 'UpgradeFixture.property.confirmTitle',
      valueType: 'string',
      edit: 'auto',
    },
  ]
}

const complexPropertyLocales: Record<'zh-CN' | 'en-US', LocaleConfig> = {
  'zh-CN': {
    'UpgradeFixture.property.tooltip': '悬浮提示',
    'UpgradeFixture.property.disabledTip': '禁用提示',
    'UpgradeFixture.property.tooltipPlacement': '提示位置',
    'UpgradeFixture.property.tooltipPlacement.option.top': '上方',
    'UpgradeFixture.property.tooltipPlacement.option.right': '右侧',
    'UpgradeFixture.property.tooltipPlacement.option.bottom': '下方',
    'UpgradeFixture.property.tooltipPlacement.option.left': '左侧',
    'UpgradeFixture.property.confirmText': '确认提示文案',
    'UpgradeFixture.property.confirmTitle': '确认提示标题',
  },
  'en-US': {
    'UpgradeFixture.property.tooltip': 'Tooltip',
    'UpgradeFixture.property.disabledTip': 'Disabled tip',
    'UpgradeFixture.property.tooltipPlacement': 'Tooltip placement',
    'UpgradeFixture.property.tooltipPlacement.option.top': 'Top',
    'UpgradeFixture.property.tooltipPlacement.option.right': 'Right',
    'UpgradeFixture.property.tooltipPlacement.option.bottom': 'Bottom',
    'UpgradeFixture.property.tooltipPlacement.option.left': 'Left',
    'UpgradeFixture.property.confirmText': 'Confirm text',
    'UpgradeFixture.property.confirmTitle': 'Confirm title',
  },
}

export class SharedHostPlugin extends BasePlugin {
  rendererName = 'button'
  name = '共享宿主按钮'
}

export function createUpgradeFixtureParts(variant: UpgradeVariant, options: UpgradeFixtureOptions = {}): {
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
  const levelOptions = [
    { labelKey: 'UpgradeFixture.property.level.option.default', value: 'default' },
    { labelKey: 'UpgradeFixture.property.level.option.primary', value: 'primary' },
  ]
  const levelProperty = {
    name: 'level',
    labelKey: UPGRADE_LEVEL_KEY,
    valueType: 'string',
    edit: 'auto',
    options: levelOptions,
  } as const
  const sizeProperty = {
    name: 'size',
    labelKey: UPGRADE_SIZE_KEY,
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'UpgradeFixture.property.size.option.xs', value: 'xs' },
      { labelKey: 'UpgradeFixture.property.size.option.sm', value: 'sm' },
      { labelKey: 'UpgradeFixture.property.size.option.md', value: 'md' },
      { labelKey: 'UpgradeFixture.property.size.option.lg', value: 'lg' },
    ],
  } as const
  const labelLocales = {
    'zh-CN': {
      [UPGRADE_LABEL_KEY]: '按钮文案',
      [UPGRADE_LEVEL_KEY]: '夹具样式',
      'UpgradeFixture.property.level.option.default': '默认',
      'UpgradeFixture.property.level.option.primary': '主色',
      [UPGRADE_SIZE_KEY]: '夹具尺寸',
      'UpgradeFixture.property.size.option.xs': '极小',
      'UpgradeFixture.property.size.option.sm': '小',
      'UpgradeFixture.property.size.option.md': '中',
      'UpgradeFixture.property.size.option.lg': '大',
    },
    'en-US': {
      [UPGRADE_LABEL_KEY]: 'Button text',
      [UPGRADE_LEVEL_KEY]: 'Fixture level',
      'UpgradeFixture.property.level.option.default': 'Default',
      'UpgradeFixture.property.level.option.primary': 'Primary',
      [UPGRADE_SIZE_KEY]: 'Fixture size',
      'UpgradeFixture.property.size.option.xs': 'Extra small',
      'UpgradeFixture.property.size.option.sm': 'Small',
      'UpgradeFixture.property.size.option.md': 'Medium',
      'UpgradeFixture.property.size.option.lg': 'Large',
    },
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
      ...complexPropertyLocales['zh-CN'],
    },
    'en-US': {
      [UPGRADE_CLICK_KEY]: 'Click',
      [`${UPGRADE_CLICK_KEY}.description`]: 'Triggered on click',
      ...labelLocales['en-US'],
      ...complexPropertyLocales['en-US'],
    },
  }
  if (variant === 'A') {
    return {
      contract: {
        protocol: 1,
        type: 'action',
        properties: [labelProperty, levelProperty, sizeProperty, ...layoutComplexProperties()],
        events: [clickEvent],
      },
      locales: clickLocales,
    }
  }
  const withCustom = options.customProperty === true
  const customPropertyLocales: Record<'zh-CN' | 'en-US', LocaleConfig> = withCustom
    ? {
        'zh-CN': { [UPGRADE_CUSTOM_PROPERTY_KEY]: 'B专用布局参数' },
        'en-US': { [UPGRADE_CUSTOM_PROPERTY_KEY]: 'B Custom Layout Spec' },
      }
    : { 'zh-CN': {}, 'en-US': {} }
  return {
    contract: {
      protocol: 1,
      type: 'action',
      properties: [
        labelProperty,
        {
          ...levelProperty,
          options: [
            ...levelOptions,
            { labelKey: 'UpgradeFixture.property.level.option.danger', value: 'danger' },
          ],
        },
        sizeProperty,
        ...layoutComplexProperties(),
        {
          name: 'block',
          labelKey: UPGRADE_BLOCK_KEY,
          valueType: 'boolean',
          defaultValue: false,
          edit: 'auto',
        },
        ...(withCustom
          ? [{ name: 'customLayoutSpec', labelKey: UPGRADE_CUSTOM_PROPERTY_KEY, valueType: 'object' as const, edit: 'custom' as const }]
          : []),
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
        'UpgradeFixture.property.level.option.danger': 'B危险选项',
        ...customPropertyLocales['zh-CN'],
      },
      'en-US': {
        ...clickLocales['en-US'],
        [UPGRADE_MOUSEENTER_KEY]: 'B Mouse Enter',
        [`${UPGRADE_MOUSEENTER_KEY}.description`]: 'B triggered on mouse enter',
        [UPGRADE_BLOCK_KEY]: 'B Block Layout',
        'UpgradeFixture.property.level.option.danger': 'B Danger Choice',
        ...customPropertyLocales['en-US'],
      },
    },
  }
}

export function createUpgradeFixtureContracts(
  variant: UpgradeVariant,
  factory: typeof createComponentContractQuery,
  options: UpgradeFixtureOptions = {},
): Pick<ReturnType<typeof createComponentContractQuery>, 'getComponentContract' | 'getComponentContractLocales'> {
  const { contract, locales } = createUpgradeFixtureParts(variant, options)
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
        const level = typeof props.schema.level === 'string' ? props.schema.level : ''
        return h(
          'button',
          {
            type: 'button',
            class: ['fixture-runtime-btn', blockActive ? 'w-full' : undefined, level ? `fixture-level-${level}` : undefined],
            'data-fixture-btn': '',
            'data-block-full': blockActive ? 'true' : 'false',
            'data-fixture-level': level,
            ...listeners,
          },
          'fixture',
        )
      }
    },
  })
}
