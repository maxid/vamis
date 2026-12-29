export interface ProBindingDiagnostic {
  path: string
  type: string
  level: 'error' | 'warning'
  message: string
}

export interface ProValidateBindingsOptions {
  /** 宿主业务自定义组件 type（如 defineVamisBlock 的 type）。 */
  customTypes?: string[]
  /** 额外补充的内置/扩展 type 白名单（与内置集合合并，不覆盖）。 */
  knownTypes?: readonly string[]
}

/** 来自 packages/vamis/src/register.ts 与 extras/*.ts 的已注册 type 及 alias（纯数据常量）。 */
const VAMIS_REGISTERED_TYPES: readonly string[] = [
  'action', 'alert', 'amis', 'anchor-nav', 'app', 'audio', 'avatar', 'barcode', 'bat-editor', 'breadcrumb', 'button',
  'button-group', 'button-group-select', 'button-toolbar', 'c-editor', 'calendar', 'card', 'card-item-field', 'card2',
  'cards', 'carousel', 'cascader-select', 'cell', 'cell-field', 'chained-select', 'chart', 'chart-radios', 'checkbox',
  'checkboxes', 'code', 'coffeescript-editor', 'collapse', 'collapse-group', 'color', 'column-toggler', 'columns-toggler',
  'combo', 'condition-builder', 'container', 'control', 'cpp-editor', 'crud', 'crud2', 'csharp-editor', 'css-editor',
  'custom', 'date', 'date-range', 'datetime', 'dialog', 'diff-editor', 'divider', 'dockerfile-editor', 'drawer',
  'dropdown-button', 'each', 'editor', 'field', 'fieldSet', 'fieldset', 'flex', 'flex-item', 'form', 'formula', 'fsharp-editor',
  'go-editor', 'grid', 'grid-2d', 'grid-nav', 'group', 'handlebars-editor', 'hbox', 'hidden', 'html', 'html-editor', 'icon',
  'icon-picker', 'icon-select', 'iframe', 'image', 'images', 'ini-editor', 'input-array', 'input-city', 'input-color',
  'input-date', 'input-date-range', 'input-datetime', 'input-datetime-range', 'input-email', 'input-excel', 'input-file',
  'input-formula', 'input-group', 'input-image', 'input-kv', 'input-kvs', 'input-month', 'input-month-range', 'input-number',
  'input-password', 'input-quarter', 'input-quarter-range', 'input-range', 'input-rating', 'input-repeat', 'input-rich-text',
  'input-signature', 'input-sub-form', 'input-table', 'input-tag', 'input-text', 'input-time', 'input-time-range', 'input-tree',
  'input-url', 'input-verification-code', 'input-year', 'input-year-range', 'java-editor', 'javascript-editor', 'js-editor',
  'json', 'json-editor', 'json-schema', 'json-schema-editor', 'less-editor', 'link', 'list', 'list-item', 'list-item-field',
  'list-select', 'location-picker', 'log', 'lua-editor', 'map', 'mapping', 'markdown', 'markdown-editor', 'matrix-checkboxes',
  'month', 'msdax-editor', 'multi-select', 'multiline-text', 'native-date', 'native-number', 'native-time', 'nav', 'navigation',
  'nested-select', 'number', 'objective-c-editor', 'office-viewer', 'operation', 'page', 'pager', 'pagination',
  'pagination-wrapper', 'panel', 'password', 'pdf-viewer', 'php-editor', 'picker', 'plain', 'plaintext-editor', 'portlet',
  'postiats-editor', 'powershell-editor', 'progress', 'property', 'pug-editor', 'python-editor', 'qr-code', 'qrcode',
  'r-editor', 'radio', 'radios', 'razor-editor', 'remark', 'reset', 'ruby-editor', 'sb-editor', 'scss-editor', 'search-box',
  'select', 'service', 'shape', 'shell-editor', 'slider', 'slider-verify', 'sol-editor', 'sparkline', 'spinner', 'sql-editor',
  'static', 'static-image', 'static-json', 'static-table', 'static-tpl', 'status', 'steps', 'submit', 'swift-editor', 'switch',
  'switch-container', 'table', 'table-cell', 'table-view', 'table2', 'tabs', 'tabs-transfer', 'tabs-transfer-picker', 'tag',
  'tags', 'tasks', 'text', 'textarea', 'time', 'timeline', 'tooltip', 'tooltip-wrapper', 'tpl', 'transfer', 'transfer-picker',
  'tree-select', 'ts-editor', 'typescript-editor', 'users-select', 'uuid', 'vamis', 'vb-editor', 'vbox', 'video',
  'web-component', 'wizard', 'words', 'wrapper', 'xml-editor', 'yaml-editor',
]

const PRO_BUILTIN_TYPES = new Set([...VAMIS_REGISTERED_TYPES, 'pro-admin', 'pro-login', 'pro-page', 'pro-resource'])

/** 只在这些子 Schema 容器键上继续深入，跳过 props/data/map/config/api/headers/options/onEvent 等业务字典。 */
const CHILD_SCHEMA_KEYS = new Set([
  'body', 'columns', 'items', 'children', 'actions', 'buttons', 'headerToolbar', 'footerToolbar', 'toolbar',
  'bulkActions', 'tabs', 'controls', 'filter', 'dialog', 'drawer', 'form', 'card', 'quickEdit', 'fallback',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/**
 * 静态预检 Schema 中所有组件 `type` 是否已在内置注册集合或宿主声明集合内。
 * 未知 type 返回 level: 'error' 诊断（精确到 `$.body[0]` 这类节点路径）；非对象/空输入安全返回 []。
 */
export function validateProBindings(
  schema: unknown,
  options: ProValidateBindingsOptions = {},
): ProBindingDiagnostic[] {
  const out: ProBindingDiagnostic[] = []
  if (!isRecord(schema) && !Array.isArray(schema)) return out

  const known = new Set(PRO_BUILTIN_TYPES)
  for (const key of ['knownTypes', 'customTypes'] as const) {
    const list = options?.[key]
    if (Array.isArray(list)) {
      for (const item of list) if (typeof item === 'string') known.add(item)
    }
  }

  const stack = new WeakSet<object>()

  const visitNode = (node: Record<string, unknown>, path: string): void => {
    if (stack.has(node)) return
    stack.add(node)
    const type = node.type
    if (typeof type === 'string' && !known.has(type)) {
      out.push({ path, type, level: 'error', message: `Unknown component type "${type}"` })
    }
    for (const key of Object.keys(node)) {
      if (CHILD_SCHEMA_KEYS.has(key)) {
        const child = node[key]
        if (Array.isArray(child)) {
          for (let i = 0; i < child.length; i++) {
            const item = child[i]
            if (isRecord(item)) visitNode(item, `${path}.${key}[${i}]`)
          }
        } else if (isRecord(child)) {
          visitNode(child, `${path}.${key}`)
        }
      } else if ((key === 'content' || key === 'title') && isRecord(node[key]) && typeof (node[key] as Record<string, unknown>).type === 'string') {
        visitNode(node[key] as Record<string, unknown>, `${path}.${key}`)
      }
    }
    stack.delete(node)
  }

  if (Array.isArray(schema)) {
    for (let i = 0; i < schema.length; i++) {
      if (isRecord(schema[i])) visitNode(schema[i], `$[${i}]`)
    }
  } else {
    visitNode(schema, '$')
  }
  return out
}
