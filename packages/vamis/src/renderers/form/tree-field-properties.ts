import type { ComponentPropertyContract } from '../../component-contract'
import { cloneSharedProperties } from '../FormItem.meta'

interface TreeOwnSpec {
  name: string
  valueType: ComponentPropertyContract['valueType']
  edit: 'auto' | 'custom'
  labelZh: string
  labelEn: string
  defaultValue?: boolean
  precision?: number
  descKey?: string
  descZh?: string
  descEn?: string
}

const TREE_OWN_SPECS: readonly TreeOwnSpec[] = [
  { name: "onlyLeaf", valueType: 'boolean', edit: 'auto', labelZh: "仅叶子节点可选", labelEn: "Only leaf nodes selectable" },
  { name: "onlyChildren", valueType: 'boolean', edit: 'auto', labelZh: "仅子节点进入值", labelEn: "Only child nodes in value" },
  { name: "withChildren", valueType: 'boolean', edit: 'auto', labelZh: "选中包含子节点", labelEn: "Include children when selected" },
  { name: "cascade", valueType: 'boolean', edit: 'auto', labelZh: "父子级联模式", labelEn: "Cascade mode", descKey: "TreeFieldOwn.cascade", descZh: "级联勾选子父节点", descEn: "Cascade checking between parent and child nodes" },
  { name: "autoCheckChildren", valueType: 'boolean', edit: 'auto', labelZh: "自动勾选子节点", labelEn: "Auto check children", defaultValue: true },
  { name: "autoCancelParent", valueType: 'boolean', edit: 'auto', labelZh: "自动取消父节点", labelEn: "Auto cancel parent" },
  { name: "enableNodePath", valueType: 'boolean', edit: 'auto', labelZh: "启用节点路径值", labelEn: "Enable node path value", descKey: "TreeFieldOwn.enableNodePath", descZh: "开启后值/回显按父链路径处理", descEn: "Serialize and restore values along ancestor paths" },
  { name: "pathSeparator", valueType: 'string', edit: 'auto', labelZh: "节点路径分隔符", labelEn: "Node path separator" },
  { name: "hideNodePathLabel", valueType: 'boolean', edit: 'auto', labelZh: "隐藏路径标签", labelEn: "Hide node path label" },
  { name: "minLength", valueType: 'number', edit: 'auto', labelZh: "最少可选数量", labelEn: "Minimum selected count", precision: 1 },
  { name: "maxLength", valueType: 'number', edit: 'auto', labelZh: "最多可选数量", labelEn: "Maximum selected count", precision: 1 },
  { name: "showRadio", valueType: 'boolean', edit: 'auto', labelZh: "显示单选圆圈", labelEn: "Show radio indicator" },
  { name: "showIcon", valueType: 'boolean', edit: 'auto', labelZh: "显示节点图标", labelEn: "Show node icon", defaultValue: true },
  { name: "showOutline", valueType: 'boolean', edit: 'auto', labelZh: "显示树连接线", labelEn: "Show tree outline" },
  { name: "hideRoot", valueType: 'boolean', edit: 'auto', labelZh: "隐藏虚拟根节点", labelEn: "Hide virtual root node", defaultValue: true },
  { name: "rootLabel", valueType: 'string', edit: 'auto', labelZh: "根节点文案", labelEn: "Root node label" },
  { name: "rootValue", valueType: 'string', edit: 'custom', labelZh: "根节点值", labelEn: "Root node value" },
  { name: "initFetch", valueType: 'boolean', edit: 'auto', labelZh: "初始自动拉取", labelEn: "Fetch options on init" },
  { name: "initFetchOn", valueType: 'string', edit: 'auto', labelZh: "初始拉取条件表达式", labelEn: "Init fetch condition" },
  { name: "deferApi", valueType: 'object', edit: 'custom', labelZh: "懒加载接口", labelEn: "Lazy load (defer) API" },
  { name: "deferField", valueType: 'string', edit: 'auto', labelZh: "懒加载标记字段", labelEn: "Defer flag field" },
  { name: "searchConfig", valueType: 'object', edit: 'custom', labelZh: "搜索配置（占位/吸顶/即时）", labelEn: "Search config (placeholder/sticky/immediate)" },
  { name: "editable", valueType: 'boolean', edit: 'auto', labelZh: "允许编辑节点", labelEn: "Allow editing nodes" },
  { name: "removable", valueType: 'boolean', edit: 'auto', labelZh: "允许删除节点", labelEn: "Allow removing nodes" },
  { name: "rootCreatable", valueType: 'boolean', edit: 'auto', labelZh: "允许新增一级节点", labelEn: "Allow creating root nodes", defaultValue: true },
  { name: "createTip", valueType: 'string', edit: 'auto', labelZh: "新增子节点提示", labelEn: "Add child tip" },
  { name: "editTip", valueType: 'string', edit: 'auto', labelZh: "编辑节点提示", labelEn: "Edit node tip" },
  { name: "removeTip", valueType: 'string', edit: 'auto', labelZh: "删除节点提示", labelEn: "Remove node tip" },
  { name: "rootCreateTip", valueType: 'string', edit: 'auto', labelZh: "新增一级节点提示", labelEn: "Add root node tip" },
  { name: "deleteConfirmText", valueType: 'string', edit: 'auto', labelZh: "删除确认文案", labelEn: "Delete confirm text", descKey: "TreeFieldOwn.deleteConfirmText", descZh: "支持 false 或空串跳过确认框（字符串 false 不会转为布尔）", descEn: "Set to false or empty string to skip confirm; non-empty text is filtered with row data" },
  { name: "addApi", valueType: 'object', edit: 'custom', labelZh: "新增节点接口", labelEn: "Add node API" },
  { name: "editApi", valueType: 'object', edit: 'custom', labelZh: "编辑节点接口", labelEn: "Edit node API" },
  { name: "deleteApi", valueType: 'object', edit: 'custom', labelZh: "删除节点接口", labelEn: "Delete node API" },
  { name: "addControls", valueType: 'array', edit: 'custom', labelZh: "新增表单项 Schema", labelEn: "Add form controls schema" },
  { name: "editControls", valueType: 'array', edit: 'custom', labelZh: "编辑表单项 Schema", labelEn: "Edit form controls schema" },
  { name: "addDialog", valueType: 'object', edit: 'custom', labelZh: "新增弹窗配置", labelEn: "Add dialog config" },
  { name: "editDialog", valueType: 'object', edit: 'custom', labelZh: "编辑弹窗配置", labelEn: "Edit dialog config" },
  { name: "editInitApi", valueType: 'object', edit: 'custom', labelZh: "编辑弹窗初始接口", labelEn: "Edit dialog init API" },
  { name: "optionLabel", valueType: 'string', edit: 'auto', labelZh: "选项类型名称（新增/编辑标题用）", labelEn: "Option kind label (used in dialog titles)" },
  { name: "createBtnLabel", valueType: 'string', edit: 'auto', labelZh: "新增入口文案", labelEn: "Create entry label" },
  { name: "unfoldedLevel", valueType: 'number', edit: 'auto', labelZh: "默认展开层级", labelEn: "Default unfolded level", precision: 1 },
  { name: "initiallyOpen", valueType: 'boolean', edit: 'auto', labelZh: "默认展开节点", labelEn: "Initially expand nodes", defaultValue: true },
  { name: "loadingConfig", valueType: 'object', edit: 'custom', labelZh: "加载状态配置", labelEn: "Loading config" },
  { name: "itemActions", valueType: 'array', edit: 'custom', labelZh: "节点自定义操作按钮", labelEn: "Custom item action buttons" },
  { name: "menuTpl", valueType: 'schema', edit: 'custom', labelZh: "节点菜单模板", labelEn: "Node menu template" },
  { name: "iconField", valueType: 'string', edit: 'auto', labelZh: "节点图标字段", labelEn: "Node icon field" },
  { name: "enableDefaultIcon", valueType: 'boolean', edit: 'auto', labelZh: "启用默认节点图标", labelEn: "Enable default node icon" },
  { name: "nodeBehavior", valueType: 'array', edit: 'custom', labelZh: "节点交互行为配置", labelEn: "Node behavior list" },
  { name: "virtualThreshold", valueType: 'number', edit: 'auto', labelZh: "虚拟列表阈值（默认 100）", labelEn: "Virtual list threshold (default 100)" },
]

/** 纯工厂：生成指定 Pascal 前缀的树共有自有属性（labelKey 前缀与组件词包一致）。 */
export function createTreeFieldOwnProperties(prefix: string, options: { exclude?: readonly string[]; extras?: readonly ComponentPropertyContract[] } = {}): ComponentPropertyContract[] {
  const base = cloneSharedProperties(
    TREE_OWN_SPECS.map((spec) => {
      const prop: ComponentPropertyContract = {
        name: spec.name,
        labelKey: `${prefix}.property.${spec.name}`,
        valueType: spec.valueType,
        edit: spec.edit,
      }
      if (spec.defaultValue !== undefined) prop.defaultValue = spec.defaultValue
      if (spec.precision !== undefined) prop.editorPrecision = spec.precision
      if (spec.descKey) prop.descriptionKey = `${prefix}.property.${spec.name}.description`
      return prop
    }),
    options.exclude,
  )
  return [...base, ...(options.extras || []).map((p) => ({ ...p }))]
}

export function createTreeFieldOwnLocaleEntries(prefix: string): { zh: Record<string, string>; en: Record<string, string> } {
  const zh: Record<string, string> = {}
  const en: Record<string, string> = {}
  for (const spec of TREE_OWN_SPECS) {
    zh[`${prefix}.property.${spec.name}`] = spec.labelZh
    en[`${prefix}.property.${spec.name}`] = spec.labelEn
    if (spec.descKey) {
      zh[`${prefix}.property.${spec.name}.description`] = spec.descZh || spec.labelZh
      en[`${prefix}.property.${spec.name}.description`] = spec.descEn || spec.labelEn
    }
  }
  return { zh, en }
}

export const TREE_FIELD_RUNTIME_LOCALES = {
  'zh-CN': {
    'TreeField.runtime.rootLabel': '顶级',
    'TreeField.runtime.searchPlaceholder': '请输入',
    'TreeField.runtime.createTip': '添加子节点',
    'TreeField.runtime.editTip': '编辑该节点',
    'TreeField.runtime.removeTip': '移除该节点',
    'TreeField.runtime.rootCreateTip': '添加一级节点',
  },
  'en-US': {
    'TreeField.runtime.rootLabel': 'Root',
    'TreeField.runtime.searchPlaceholder': 'Search',
    'TreeField.runtime.createTip': 'Add child node',
    'TreeField.runtime.editTip': 'Edit node',
    'TreeField.runtime.removeTip': 'Remove node',
    'TreeField.runtime.rootCreateTip': 'Add root node',
  },
}
