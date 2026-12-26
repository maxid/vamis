import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('DropdownButton')

const LEVEL_TEXTS: Record<string, [string, string]> = {
  default: ['默认', 'Default'],
  link: ['链接', 'Link'],
  primary: ['主要', 'Primary'],
  light: ['浅色', 'Light'],
  dark: ['深色', 'Dark'],
  info: ['信息', 'Info'],
  success: ['成功', 'Success'],
  warning: ['警告', 'Warning'],
  danger: ['危险', 'Danger'],
  secondary: ['次要', 'Secondary'],
  enhance: ['增强', 'Enhance'],
}

const SIZE_TEXTS: Record<string, [string, string]> = {
  xs: ['超小', 'Extra small'],
  sm: ['小', 'Small'],
  md: ['中', 'Medium'],
  lg: ['大', 'Large'],
}

const MORE_LABELS: Record<string, [string, string]> = {
  hideCaret: ['隐藏下拉箭头', 'Hide caret'],
  trigger: ['菜单触发方式', 'Menu trigger'],
  'trigger.option.click': ['点击', 'Click'],
  'trigger.option.hover': ['悬浮', 'Hover'],
  align: ['菜单对齐方式', 'Menu align'],
  'align.option.left': ['左对齐', 'Align left'],
  'align.option.right': ['右对齐', 'Align right'],
  defaultIsOpened: ['默认展开菜单', 'Initially open'],
  closeOnClick: ['点击菜单项后关闭', 'Close on item click'],
  closeOnOutside: ['点击外部关闭', 'Close on outside click'],
  btnClassName: ['按钮类名', 'Button CSS class'],
  menuClassName: ['菜单类名', 'Menu CSS class'],
  tooltip: ['提示内容/配置（tooltip）', 'Tooltip content/config (tooltip)'],
  disabledTip: ['禁用提示（disabledTip）', 'Disabled tooltip (disabledTip)'],
  title: ['标题提示回退（title）', 'Title tooltip fallback (title)'],
  tooltipPlacement: ['提示浮层位置（tooltipPlacement）', 'Tooltip placement (tooltipPlacement)'],
  placement: ['提示位置别名（placement）', 'Tooltip placement alias (placement)'],
  tooltipTrigger: ['提示触发方式（tooltipTrigger）', 'Tooltip trigger (tooltipTrigger)'],
  tooltipRootClose: ['提示点击外部关闭', 'Tooltip close on outside'],
  popOverContainerSelector: ['浮层容器选择器', 'Tooltip/menu container selector'],
  vendor: ['图标库 vendor', 'Icon vendor'],
  mobileUI: ['移动端菜单样式', 'Mobile menu UI'],
}

const PLACE_TEXTS: Record<string, [string, string]> = {
  top: ['上方', 'Top'],
  bottom: ['下方', 'Bottom'],
  left: ['左侧', 'Left'],
  right: ['右侧', 'Right'],
}

function buildSide(index: 0 | 1): LocaleConfig {
  const labels: Record<string, string> = index === 0
    ? { buttons: '下拉按钮列表', body: '下拉按钮别名（body）', label: '按钮文案', level: '按钮样式', size: '按钮尺寸', icon: '左侧图标', rightIcon: '右侧图标', block: '块状占满宽度', iconOnly: '仅显示图标' }
    : { buttons: 'Dropdown buttons', body: 'Buttons alias (body)', label: 'Button label', level: 'Button level', size: 'Button size', icon: 'Left icon', rightIcon: 'Right icon', block: 'Block width', iconOnly: 'Icon only' }
  const out: LocaleConfig = { ...(index === 0 ? hostPair.zh : hostPair.en) }
  for (const [k, v] of Object.entries(labels)) out[`DropdownButton.property.${k}`] = v
  for (const [k, pair] of Object.entries(LEVEL_TEXTS)) out[`DropdownButton.property.level.option.${k}`] = pair[index]
  for (const [k, pair] of Object.entries(SIZE_TEXTS)) out[`DropdownButton.property.size.option.${k}`] = pair[index]
  for (const [k, pair] of Object.entries(MORE_LABELS)) out[`DropdownButton.property.${k}`] = pair[index]
  for (const [k, pair] of Object.entries(PLACE_TEXTS)) {
    out[`DropdownButton.property.tooltipPlacement.option.${k}`] = pair[index]
    out[`DropdownButton.property.placement.option.${k}`] = pair[index]
  }
  out['DropdownButton.group.look'] = index === 0 ? '按钮外观与文案' : 'Button look & label'
  out['DropdownButton.group.menu'] = index === 0 ? '菜单与交互' : 'Menu & interaction'
  out['DropdownButton.group.tip'] = index === 0 ? '提示' : 'Tooltip'
  out['DropdownButton.group.css'] = index === 0 ? '按钮与菜单类名' : 'Button & menu classes'
  return out
}

export const DROPDOWN_BUTTON_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': buildSide(0),
  'en-US': buildSide(1),
}
