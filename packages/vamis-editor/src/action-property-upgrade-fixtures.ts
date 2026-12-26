import { defineComponent, h, type Component } from 'vue'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { panelFor } from './builtins'
import { BasePlugin, type BuildPanelEventContext, type PanelItem } from './plugin'
import { ACTION_PROPERTY_UPGRADE_TYPE } from './action-property-upgrade-contract-fixtures'

export * from './action-property-upgrade-contract-fixtures'

export function createActionPropertyUpgradeRuntimeComponent(): Component {
  return defineComponent({
    name: 'ActionPropertyUpgradeRuntimeFixture',
    props: { schema: { type: Object, required: true } },
    setup(props) {
      return () => {
        const schema = props.schema as SchemaObject
        return h(
          'button',
          {
            type: 'button',
            class: 'action-ab-runtime-btn',
            'data-action-ab-runtime': '',
            'data-shortcut-hint': String(schema.shortcutHint ?? ''),
          },
          String(schema.label || ''),
        )
      }
    },
  })
}

const SHARED_BUTTON_PANEL_LAYOUT = panelFor('button', {
  composeContractProperties: false,
  composeContractStyles: false,
})!

export class ActionComplexUpgradeHostPlugin extends BasePlugin {
  rendererName = ACTION_PROPERTY_UPGRADE_TYPE
  name = '按钮复杂属性升级共享宿主'
  contractPanelLayout = true
  panelBody: SchemaObject[] = SHARED_BUTTON_PANEL_LAYOUT

  buildEditorPanel(context: BuildPanelEventContext, panels: PanelItem[]) {
    if (context.schema.type !== this.rendererName) return
    panels.push({ key: 'config', title: '设置', body: this.panelBody })
  }
}
