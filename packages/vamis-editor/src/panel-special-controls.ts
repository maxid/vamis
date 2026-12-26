import { extendLocale, registerRenderer, type RendererConfig, type SchemaObject } from '@maxid-open/vamis-core'
import KvDataEditor from './KvDataEditor.vue'
import ContractReadonlyPropertyControl from './ContractReadonlyPropertyControl.vue'
import {
  CONTRACT_PROPERTY_READONLY_TYPE,
  EDITOR_CONTRACT_READONLY_HINT_KEY,
  EDITOR_CONTRACT_READONLY_OPEN_SOURCE_KEY,
} from './contract-readonly'
import ApiConfigControl from './ApiConfigControl.vue'
import RemarkSwitchControl from './RemarkSwitchControl.vue'
import ThemeColorControl from './ThemeColorControl.vue'
import ThemeBoxModelControl from './ThemeBoxModelControl.vue'
import ThemeShadowControl from './ThemeShadowControl.vue'
import ThemeFontControl from './ThemeFontControl.vue'
import ThemeBaseFields from './ThemeBaseFields.vue'
import CssCodeEditor from './CssCodeEditor.vue'
import ScaffoldFetchColumns from './ScaffoldFetchColumns.vue'
import './theme-builder.css'

let registered = false

export function kvDataField(name = 'data', label = '组件静态数据'): SchemaObject {
  return {
    type: 'kv-data-editor',
    name,
    label,
    panelCustomControl: true,
  }
}

export function apiConfigField(
  name: string,
  label: string,
  extra?: Record<string, unknown>,
): SchemaObject {
  return {
    type: 'api-config-control',
    name,
    label,
    panelCustomControl: true,
    placeholder: 'http://',
    ...extra,
  }
}

export function remarkField(
  name: 'remark' | 'labelRemark' | string,
  label: string,
  extra?: Record<string, unknown>,
): SchemaObject {
  return {
    type: 'remark-switch-control',
    name,
    label,
    panelCustomControl: true,
    ...extra,
  }
}

export function registerPanelSpecialControls(): void {
  if (registered) return
  extendLocale(
    'zh-CN',
    {
      [EDITOR_CONTRACT_READONLY_HINT_KEY]: '暂不支持可视化编辑',
      [EDITOR_CONTRACT_READONLY_OPEN_SOURCE_KEY]: '打开源码',
    },
    false,
  )
  extendLocale(
    'en-US',
    {
      [EDITOR_CONTRACT_READONLY_HINT_KEY]: 'Visual editing is not supported for this field yet',
      [EDITOR_CONTRACT_READONLY_OPEN_SOURCE_KEY]: 'Open source',
    },
    false,
  )
  registerRenderer({
    type: CONTRACT_PROPERTY_READONLY_TYPE,
    name: '契约只读属性提示',
    component: ContractReadonlyPropertyControl,
    wrap: false,
  })
  registerRenderer({
    type: 'kv-data-editor',
    name: '组件静态数据键值对编辑器',
    component: KvDataEditor,
  })
  registerRenderer({
    type: 'api-config-control',
    name: '接口配置',
    component: ApiConfigControl,
  })
  registerRenderer({
    type: 'remark-switch-control',
    name: '提示开关配置',
    component: RemarkSwitchControl,
  })
  const themeMeta = (
    description: string,
    properties: NonNullable<RendererConfig['schema']>['properties'] = {},
  ): Pick<RendererConfig, 'description' | 'schema'> => ({
    description,
    schema: {
      category: '编辑器主题外观',
      properties: {
        name: { title: '字段名', description: 'themeCss 状态字段路径（如 themeCss.baseControlClassName.background:default）' },
        label: { title: '标签', description: '属性面板行标签' },
        ...properties,
      },
    },
  })
  registerRenderer({
    type: 'theme-color-control',
    name: '主题颜色选择器',
    component: ThemeColorControl,
    wrap: false,
    ...themeMeta('四页签主题/自定义/渐变/背景图颜色选择器，写入 themeCss 或 style 颜色字段'),
  })
  registerRenderer({
    type: 'theme-border-control',
    name: '主题边框编辑器',
    component: ThemeBoxModelControl,
    wrap: false,
    ...themeMeta('四向边框宽度/线型/颜色编辑器，写 top/right/bottom/left-border-* 键'),
  })
  registerRenderer({
    type: 'theme-radius-control',
    name: '主题圆角编辑器',
    component: ThemeBoxModelControl,
    wrap: false,
    ...themeMeta('统一/四角圆角编辑器，写四个 top-left-border-radius 等角键'),
  })
  registerRenderer({
    type: 'theme-padding-control',
    name: '主题边距编辑器',
    component: ThemeBoxModelControl,
    wrap: false,
    ...themeMeta('内外边距与四向边距编辑器，写 marginTop/paddingTop 等方向键'),
  })
  registerRenderer({
    type: 'theme-shadow-control',
    name: '主题阴影编辑器',
    component: ThemeShadowControl,
    wrap: false,
    ...themeMeta('预设与多层盒阴影编辑器，写 CSS box-shadow 字符串'),
  })
  registerRenderer({
    type: 'theme-font-control',
    name: '主题字体编辑器',
    component: ThemeFontControl,
    wrap: false,
    ...themeMeta('字号/字重/行高/字色编辑器，写 fontSize/fontWeight/lineHeight/color 对象'),
  })
  registerRenderer({
    type: 'theme-base-fields',
    name: '区域基础外观控件组',
    component: ThemeBaseFields,
    wrap: false,
    ...themeMeta('按状态切换并组合边框/圆角/边距/背景/阴影/字体的主题字段组', {
      fieldConfigs: '主题字段配置列表',
      stateOptions: '可切换的 themeCss 状态选项',
    }),
  })
  registerRenderer({
    type: 'scaffold-fetch-columns',
    name: '接口自动生成列按钮',
    component: ScaffoldFetchColumns,
  })
  registerRenderer({
    type: 'css-code-editor',
    name: '自定义 CSS 代码编辑器',
    component: CssCodeEditor,
    wrap: false,
    ...themeMeta('Monaco CSS 编辑器（带回退 Textarea 与防抖写回），写 css 或 wrapperCustomStyle', {
      valueMode: 'string 写 css，wrapperCustomStyle 写嵌套选择器对象',
      selector: 'wrapperCustomStyle 模式下的选择器',
    }),
  })
  registered = true
}

registerPanelSpecialControls()
