import { registerLocalePack, type LocaleConfig } from '@maxid-open/vamis-core'

/** BlockContract 设计器通用桥（block-plugin.ts）专用词包：经统一 registerLocalePack 注册。 */
export const BLOCK_EDITOR_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Editor.block.defaultGroup': '自定义积木',
    'Editor.block.params': '参数',
    'Editor.block.noProps': '该积木暂无可配置参数',
    'Editor.block.slotsHint': '插槽子积木可在画布或大纲中点选、拖入与替换',
    'Editor.block.slotPlaceholder': '拖入积木',
    'Editor.block.slotDropTo': '拖入积木到「{{label}}」',
    'Editor.block.styleGroup': '样式与布局',
    'Editor.block.className': 'CSS 类名',
    'Editor.block.cssVars': 'CSS 变量（cssVars JSON）',
    'Editor.block.width': '宽度',
    'Editor.block.height': '高度',
    'Editor.block.eventsGroup': '事件与动作',
    'Editor.block.eventConfig': '事件配置',
  },
  'en-US': {
    'Editor.block.defaultGroup': 'Custom blocks',
    'Editor.block.params': 'Parameters',
    'Editor.block.noProps': 'No configurable props for this block',
    'Editor.block.slotsHint': 'Slot children can be selected, dragged, and replaced on canvas or in the outline',
    'Editor.block.slotPlaceholder': 'Drop a block',
    'Editor.block.slotDropTo': 'Drop a block into {{label}}',
    'Editor.block.styleGroup': 'Style & Layout',
    'Editor.block.className': 'CSS class',
    'Editor.block.cssVars': 'CSS variables (cssVars JSON)',
    'Editor.block.width': 'Width',
    'Editor.block.height': 'Height',
    'Editor.block.eventsGroup': 'Events & Actions',
    'Editor.block.eventConfig': 'Event handlers',
  },
}

export function registerBlockEditorLocales(): void {
  registerLocalePack(BLOCK_EDITOR_LOCALES)
}
