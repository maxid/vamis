import { defineComponent, h, type Component } from 'vue'
import { useCustomStyle, type LocaleConfig, type SchemaObject } from '@maxid-open/vamis-core'
import type { ComponentContract, createComponentContractQuery, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import { BasePlugin, type BuildPanelEventContext, type PanelItem } from './plugin'

export type StyleUpgradeVariant = 'A' | 'B'

export const STYLE_UPGRADE_TYPE = 'style-upgrade-card'
export const STYLE_UPGRADE_REGION = 'accentSurfaceClassName'
export const STYLE_UPGRADE_ID = 'style-ab-fixture'
export const STYLE_UPGRADE_LABEL_KEY = 'StyleUpgrade.style.accentSurfaceClassName'

export const accentStyleRegion: ComponentStyleContract = {
  className: STYLE_UPGRADE_REGION,
  labelKey: STYLE_UPGRADE_LABEL_KEY,
  states: ['default'],
  capabilities: ['background', 'font'],
}

export function createStyleUpgradeContractParts(variant: StyleUpgradeVariant): {
  contract: ComponentContract
  locales: Record<string, LocaleConfig>
} {
  return {
    contract: {
      protocol: 1,
      type: STYLE_UPGRADE_TYPE,
      properties: [],
      styles: variant === 'B' ? [accentStyleRegion] : [],
    },
    locales: variant === 'B'
      ? {
          'zh-CN': { [STYLE_UPGRADE_LABEL_KEY]: '强调表面样式' },
          'en-US': { [STYLE_UPGRADE_LABEL_KEY]: 'Accent surface styles' },
        }
      : { 'zh-CN': {}, 'en-US': {} },
  }
}

export function createStyleUpgradeContracts(
  variant: StyleUpgradeVariant,
  factory: typeof createComponentContractQuery,
) {
  const { contract, locales } = createStyleUpgradeContractParts(variant)
  const query = factory([{ contract, locales }])
  return {
    getComponentContract: query.getComponentContract,
    getComponentContractLocales: query.getComponentContractLocales,
  }
}

export function createStyleUpgradeRuntimeComponent(): Component {
  return defineComponent({
    name: 'StyleUpgradeRuntimeFixture',
    props: { schema: { type: Object, required: true } },
    setup(props) {
      const { themeClass } = useCustomStyle(() => props.schema as SchemaObject, {
        classNames: [{ key: STYLE_UPGRADE_REGION }],
      })
      return () =>
        h(
          'div',
          {
            class: ['style-upgrade-target', themeClass(STYLE_UPGRADE_REGION)],
            'data-style-upgrade-target': '',
          },
          String((props.schema as SchemaObject).label || 'style fixture'),
        )
    },
  })
}

const SHARED_FIXTURE_PANEL_BODY: SchemaObject[] = [
  {
    type: 'tabs',
    tabs: [
      {
        __editorId: 'properties',
        title: '属性',
        body: [{ type: 'input-text', name: 'label', label: '文案' }],
      },
      {
        __editorId: 'appearance',
        title: '外观',
        body: [
          {
            type: 'collapse',
            __editorId: 'style-upgrade-fixed',
            title: '固定外观组',
            body: [{ type: 'input-text', name: 'style.outline', label: '描边' }],
          },
        ],
      },
    ],
  },
]

export class StyleUpgradeHostPlugin extends BasePlugin {
  rendererName = STYLE_UPGRADE_TYPE
  name = '样式升级宿主夹具'
  contractPanelLayout = true
  panelBody: SchemaObject[] = SHARED_FIXTURE_PANEL_BODY

  buildEditorPanel(context: BuildPanelEventContext, panels: PanelItem[]) {
    if (context.schema.type !== this.rendererName) return
    panels.push({ key: 'config', title: '设置', body: this.panelBody })
  }
}
