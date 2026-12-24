import type { SchemaObject } from '@maxid-open/vamis-core'

export interface EditorEventOption {
  name: string
  label: string
  description?: string
  types?: string[]
}

export type EditorActionControl = 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'json'

export interface EditorActionField {
  key: string
  label: string
  control: EditorActionControl
  options?: { label: string; value: string }[]
  placeholder?: string
  defaultValue?: unknown
}

export interface EditorActionOption {
  type: string
  label: string
  description?: string
  fields: EditorActionField[]
}

const COMMON_EVENTS: EditorEventOption[] = [
  { name: 'click', label: '点击', description: '点击组件时触发' },
  { name: 'change', label: '值变化', description: '表单值发生变化时触发' },
  { name: 'focus', label: '聚焦', description: '组件获得焦点时触发' },
  { name: 'blur', label: '失焦', description: '组件失去焦点时触发' },
  { name: 'mouseenter', label: '鼠标移入', description: '鼠标移入组件时触发' },
  { name: 'mouseleave', label: '鼠标移出', description: '鼠标移出组件时触发' },
  { name: 'enter', label: '回车', description: '输入框按下回车时触发' },
]

const TYPE_EVENTS: Record<string, EditorEventOption[]> = {
  form: [
    { name: 'submit', label: '提交', description: '提交表单时触发', types: ['form'] },
    { name: 'submitSucc', label: '提交成功', description: '保存接口成功后触发', types: ['form'] },
    { name: 'submitFail', label: '提交失败', description: '保存接口失败后触发', types: ['form'] },
    { name: 'inited', label: '初始化完成', description: '表单初始化数据完成后触发', types: ['form'] },
    { name: 'initApiFinished', label: '初始化接口完成', description: 'initApi 完成后触发', types: ['form'] },
    { name: 'asyncApiFinished', label: '异步检测完成', description: 'asyncApi 返回 finished 后触发', types: ['form'] },
  ],
  crud: [
    { name: 'itemClick', label: '行点击', description: '点击表格行时触发', types: ['crud'] },
    { name: 'rowClick', label: '行点击（rowClick）', description: '点击表格行时触发', types: ['crud'] },
    { name: 'rowDbClick', label: '行双击', description: '双击表格行时触发', types: ['crud'] },
    { name: 'columnToggled', label: '列显隐变化', description: '列显隐配置变化时触发', types: ['crud'] },
    { name: 'quickSaveSucc', label: '快速保存成功', description: '批量快速保存成功后触发', types: ['crud'] },
    { name: 'quickSaveFail', label: '快速保存失败', description: '批量快速保存失败后触发', types: ['crud'] },
    { name: 'quickSaveItemSucc', label: '行快速保存成功', description: '单行快速保存成功后触发', types: ['crud'] },
    { name: 'quickSaveItemFail', label: '行快速保存失败', description: '单行快速保存失败后触发', types: ['crud'] },
  ],
}

const SIZE_OPTIONS = [
  { label: 'xs', value: 'xs' },
  { label: 'sm', value: 'sm' },
  { label: 'md', value: 'md' },
  { label: 'lg', value: 'lg' },
  { label: 'xl', value: 'xl' },
]

export const ACTION_OPTIONS: EditorActionOption[] = [
  {
    type: 'toast',
    label: '轻提示',
    description: '显示一条全局轻提示',
    fields: [
      { key: 'msg', label: '提示文案', control: 'textarea', defaultValue: '操作成功' },
      {
        key: 'level',
        label: '提示级别',
        control: 'select',
        options: [
          { label: 'info', value: 'info' },
          { label: 'success', value: 'success' },
          { label: 'warning', value: 'warning' },
          { label: 'error', value: 'error' },
        ],
        defaultValue: 'info',
      },
    ],
  },
  {
    type: 'ajax',
    label: '发送请求',
    description: '发送一次 API 请求并写回响应数据',
    fields: [
      { key: 'api', label: '接口地址', control: 'text', placeholder: '/api/mock2/form/saveForm' },
      { key: 'data', label: '请求数据', control: 'json', placeholder: '{"key":"value"}' },
      { key: 'messages.success', label: '成功提示', control: 'text' },
      { key: 'messages.failed', label: '失败提示', control: 'text' },
      { key: 'options.silent', label: '静默请求', control: 'boolean' },
    ],
  },
  {
    type: 'dialog',
    label: '打开对话框',
    description: '打开一个对话框并渲染 dialog Schema',
    fields: [
      { key: 'dialog.title', label: '标题', control: 'text', defaultValue: '对话框' },
      { key: 'dialog.body', label: '内容 Schema', control: 'json', defaultValue: { type: 'tpl', tpl: '内容' } },
      { key: 'dialog.size', label: '尺寸', control: 'select', options: SIZE_OPTIONS, defaultValue: 'md' },
      { key: 'waitForAction', label: '等待确认', control: 'boolean' },
    ],
  },
  {
    type: 'drawer',
    label: '打开抽屉',
    description: '打开一个抽屉并渲染 drawer Schema',
    fields: [
      { key: 'drawer.title', label: '标题', control: 'text', defaultValue: '抽屉' },
      { key: 'drawer.body', label: '内容 Schema', control: 'json', defaultValue: { type: 'tpl', tpl: '内容' } },
      { key: 'drawer.size', label: '尺寸', control: 'select', options: SIZE_OPTIONS, defaultValue: 'md' },
      { key: 'waitForAction', label: '等待确认', control: 'boolean' },
    ],
  },
  {
    type: 'setValue',
    label: '设置值',
    description: '给当前数据域或指定组件写值',
    fields: [
      { key: 'value', label: '值', control: 'json', defaultValue: {} },
      { key: 'componentId', label: '目标组件', control: 'text', placeholder: '组件 id' },
    ],
  },
  {
    type: 'reload',
    label: '刷新组件',
    description: '重新加载指定组件的数据',
    fields: [
      { key: 'componentId', label: '目标组件', control: 'text', placeholder: '组件 id' },
      { key: 'data', label: '刷新数据', control: 'json' },
    ],
  },
  {
    type: 'copy',
    label: '复制内容',
    description: '复制模板结果到剪贴板',
    fields: [
      { key: 'copy', label: '复制模板', control: 'textarea', defaultValue: '${id}' },
      { key: 'componentId', label: '目标组件', control: 'text', placeholder: '组件 id' },
    ],
  },
  {
    type: 'url',
    label: '跳转链接',
    description: '打开目标地址',
    fields: [
      { key: 'url', label: '地址', control: 'text', placeholder: 'https://example.com' },
      { key: 'blank', label: '新窗口打开', control: 'boolean' },
    ],
  },
  {
    type: 'link',
    label: '页面跳转',
    description: '单页内跳转目标地址',
    fields: [
      { key: 'link', label: '地址', control: 'text', placeholder: 'https://example.com' },
      { key: 'blank', label: '新窗口打开', control: 'boolean' },
    ],
  },
  {
    type: 'confirmDialog',
    label: '确认弹窗',
    description: '弹出确认框，取消时中断后续动作',
    fields: [
      { key: 'msg', label: '确认文案', control: 'textarea', defaultValue: '确认执行该操作？' },
      { key: 'title', label: '标题', control: 'text' },
    ],
  },
  {
    type: 'submit',
    label: '提交表单',
    description: '提交当前表单或指定表单',
    fields: [{ key: 'componentId', label: '目标表单', control: 'text', placeholder: '表单 id' }],
  },
  {
    type: 'reset',
    label: '重置表单',
    description: '重置当前表单或指定表单',
    fields: [{ key: 'componentId', label: '目标表单', control: 'text', placeholder: '表单 id' }],
  },
  {
    type: 'closeDialog',
    label: '关闭对话框',
    description: '关闭当前或指定对话框',
    fields: [{ key: 'componentId', label: '目标对话框', control: 'text', placeholder: '对话框 id' }],
  },
  {
    type: 'closeDrawer',
    label: '关闭抽屉',
    description: '关闭当前或指定抽屉',
    fields: [{ key: 'componentId', label: '目标抽屉', control: 'text', placeholder: '抽屉 id' }],
  },
  { type: 'close', label: '关闭当前弹层', description: '关闭当前对话框或抽屉', fields: [] },
  {
    type: 'broadcast',
    label: '广播事件',
    description: '通过 env.bus 广播自定义事件',
    fields: [
      { key: 'eventName', label: '事件名', control: 'text', placeholder: 'refresh' },
      { key: 'data', label: '广播数据', control: 'json' },
    ],
  },
  {
    type: 'custom',
    label: '自定义脚本',
    description: '仅在 env.trusted 开启时执行',
    fields: [
      { key: 'args.script', label: '脚本内容', control: 'textarea', placeholder: 'return event' },
    ],
  },
]

const ACTION_MAP = new Map(ACTION_OPTIONS.map((item) => [item.type, item]))
const EVENT_MAP = new Map(COMMON_EVENTS.map((item) => [item.name, item]))

export function eventsForType(type?: string): EditorEventOption[] {
  const result = [...COMMON_EVENTS]
  const seen = new Set(result.map((item) => item.name))
  const extra = (type && TYPE_EVENTS[type]) || []
  for (const item of extra) {
    if (seen.has(item.name)) continue
    seen.add(item.name)
    result.push(item)
  }
  return result
}

export function eventOptionFor(name: string, type?: string): EditorEventOption {
  const found = eventsForType(type).find((item) => item.name === name)
  return found || { name, label: name }
}

export function actionOptionFor(type: string): EditorActionOption | undefined {
  return ACTION_MAP.get(type)
}

export function actionLabel(type: string): string {
  return ACTION_MAP.get(type)?.label || type || '动作'
}

function readPath(target: Record<string, any>, path: string): unknown {
  const parts = path.split('.')
  let cursor: any = target
  for (const part of parts) {
    if (cursor == null || typeof cursor !== 'object') return undefined
    cursor = cursor[part]
  }
  return cursor
}

function writePath(target: Record<string, any>, path: string, value: unknown): void {
  const parts = path.split('.')
  let cursor: Record<string, any> = target
  for (let index = 0; index < parts.length - 1; index += 1) {
    const part = parts[index]
    if (!cursor[part] || typeof cursor[part] !== 'object' || Array.isArray(cursor[part])) {
      if (value === undefined) return
      cursor[part] = {}
    }
    cursor = cursor[part]
  }
  const last = parts[parts.length - 1]
  if (value === undefined) delete cursor[last]
  else cursor[last] = value
  // 清理空的分组对象，避免切换字段后留下 {}。
  for (let index = parts.length - 2; index >= 0; index -= 1) {
    const parentParts = parts.slice(0, index + 1)
    const parent = readPath(target, parentParts.join('.')) as Record<string, unknown> | undefined
    if (!parent || typeof parent !== 'object' || Array.isArray(parent) || Object.keys(parent).length > 0) break
    const grandPath = parentParts.slice(0, -1).join('.')
    if (!grandPath) delete target[parentParts[0]]
    else writePath(target, grandPath + '.' + parentParts[parentParts.length - 1], undefined)
  }
}

export function getActionValue(action: Record<string, any>, key: string): unknown {
  return readPath(action, key)
}

export function setActionValue(action: SchemaObject, key: string, value: unknown): SchemaObject {
  const next = JSON.parse(JSON.stringify(action)) as Record<string, any>
  writePath(next, key, value)
  return next
}

export function createAction(type: string): SchemaObject {
  const option = ACTION_MAP.get(type)
  const action: SchemaObject = { actionType: type }
  if (!option) return action
  for (const field of option.fields) {
    if (field.defaultValue !== undefined) {
      writePath(action, field.key, JSON.parse(JSON.stringify(field.defaultValue)))
    }
  }
  return action
}

const COMMON_ACTION_KEYS = ['expression', 'confirmText', 'ignoreError', 'outputVar']

export function changeActionType(action: SchemaObject, type: string): SchemaObject {
  const next = createAction(type)
  for (const key of COMMON_ACTION_KEYS) {
    if (action[key] !== undefined) next[key] = JSON.parse(JSON.stringify(action[key]))
  }
  if (action.componentId !== undefined && (next.actionType === 'reload' || next.actionType === 'setValue' || next.actionType === 'copy')) {
    next.componentId = action.componentId
  }
  return next
}

export function cloneOnEvent(value: Record<string, any> | undefined): Record<string, any> {
  return value ? (JSON.parse(JSON.stringify(value)) as Record<string, any>) : {}
}
