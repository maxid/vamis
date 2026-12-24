import type { SchemaObject } from '@maxid-open/vamis-core'

export type PropControl = 'text' | 'textarea' | 'number' | 'boolean' | 'select'
export type EventActionType = 'toast' | 'ajax' | 'dialog' | 'drawer' | 'setValue' | 'reload'

export interface PropField {
  key: string
  label: string
  control: PropControl
  options?: { label: string; value: string }[]
}

const INPUT_TEXT_FIELDS: PropField[] = [
  { key: 'name', label: 'name', control: 'text' },
  { key: 'label', label: 'label', control: 'text' },
  { key: 'placeholder', label: 'placeholder', control: 'text' },
  { key: 'description', label: 'description', control: 'text' },
  { key: 'required', label: 'required', control: 'boolean' },
  { key: 'disabled', label: 'disabled', control: 'boolean' },
  { key: 'validations', label: 'validations', control: 'text' },
]

export const typeProps: Record<string, PropField[]> = {
  page: [
    { key: 'title', label: 'title', control: 'text' },
    { key: 'subTitle', label: 'subTitle', control: 'text' },
    { key: 'initApi', label: 'initApi', control: 'text' },
    { key: 'asideResizor', label: 'asideResizor', control: 'boolean' },
  ],
  form: [
    { key: 'title', label: 'title', control: 'text' },
    { key: 'name', label: 'name', control: 'text' },
    { key: 'api', label: 'api', control: 'text' },
    { key: 'initApi', label: 'initApi', control: 'text' },
    {
      key: 'mode',
      label: 'mode',
      control: 'select',
      options: [
        { label: 'normal', value: 'normal' },
        { label: 'horizontal', value: 'horizontal' },
        { label: 'inline', value: 'inline' },
      ],
    },
    { key: 'submitText', label: 'submitText', control: 'text' },
    { key: 'wrapWithPanel', label: 'wrapWithPanel', control: 'boolean' },
    { key: 'reset', label: 'reset', control: 'boolean' },
  ],
  'input-text': INPUT_TEXT_FIELDS,
  'input-email': INPUT_TEXT_FIELDS,
  'input-password': INPUT_TEXT_FIELDS,
  'input-url': INPUT_TEXT_FIELDS,
  textarea: INPUT_TEXT_FIELDS,
  select: [
    { key: 'name', label: 'name', control: 'text' },
    { key: 'label', label: 'label', control: 'text' },
    { key: 'placeholder', label: 'placeholder', control: 'text' },
    { key: 'source', label: 'source', control: 'text' },
    { key: 'multiple', label: 'multiple', control: 'boolean' },
    { key: 'searchable', label: 'searchable', control: 'boolean' },
    { key: 'clearable', label: 'clearable', control: 'boolean' },
    { key: 'joinValues', label: 'joinValues', control: 'boolean' },
  ],
  table: [
    { key: 'title', label: 'title', control: 'text' },
    { key: 'source', label: 'source', control: 'text' },
    { key: 'affixHeader', label: 'affixHeader', control: 'boolean' },
  ],
  crud: [
    { key: 'name', label: 'name', control: 'text' },
    { key: 'api', label: 'api', control: 'text' },
    { key: 'source', label: 'source', control: 'text' },
    { key: 'perPage', label: 'perPage', control: 'number' },
    { key: 'syncLocation', label: 'syncLocation', control: 'boolean' },
    { key: 'alwaysShowPagination', label: 'alwaysShowPagination', control: 'boolean' },
  ],
  wizard: [
    { key: 'name', label: 'name', control: 'text' },
    { key: 'api', label: 'api', control: 'text' },
    { key: 'mode', label: 'mode', control: 'select', options: [
      { label: 'horizontal', value: 'horizontal' },
      { label: 'vertical', value: 'vertical' },
    ] },
    { key: 'startStep', label: 'startStep', control: 'number' },
  ],
  image: [
    { key: 'src', label: 'src', control: 'text' },
    { key: 'title', label: 'title', control: 'text' },
    { key: 'caption', label: 'caption', control: 'text' },
    { key: 'name', label: 'name', control: 'text' },
  ],
  collapse: [
    { key: 'title', label: 'title / header', control: 'text' },
    { key: 'header', label: 'header', control: 'text' },
    { key: 'collapsed', label: 'collapsed', control: 'boolean' },
    { key: 'active', label: 'active', control: 'boolean' },
  ],
  'collapse-group': [
    { key: 'accordion', label: 'accordion', control: 'boolean' },
    { key: 'activeKey', label: 'activeKey', control: 'text' },
  ],
  nav: [
    { key: 'stacked', label: 'stacked', control: 'boolean' },
    {
      key: 'mode',
      label: 'mode',
      control: 'select',
      options: [
        { label: 'horizontal', value: 'horizontal' },
        { label: 'vertical', value: 'vertical' },
      ],
    },
  ],
  transfer: [
    { key: 'name', label: 'name', control: 'text' },
    { key: 'label', label: 'label', control: 'text' },
    { key: 'searchable', label: 'searchable', control: 'boolean' },
    { key: 'joinValues', label: 'joinValues', control: 'boolean' },
    { key: 'source', label: 'source', control: 'text' },
  ],
  'tree-select': [
    { key: 'name', label: 'name', control: 'text' },
    { key: 'label', label: 'label', control: 'text' },
    { key: 'multiple', label: 'multiple', control: 'boolean' },
    { key: 'searchable', label: 'searchable', control: 'boolean' },
    { key: 'joinValues', label: 'joinValues', control: 'boolean' },
    { key: 'placeholder', label: 'placeholder', control: 'text' },
  ],
  'nested-select': [
    { key: 'name', label: 'name', control: 'text' },
    { key: 'label', label: 'label', control: 'text' },
    { key: 'placeholder', label: 'placeholder', control: 'text' },
    { key: 'onlyLeaf', label: 'onlyLeaf', control: 'boolean' },
  ],
  chart: [
    { key: 'name', label: 'name', control: 'text' },
    { key: 'api', label: 'api', control: 'text' },
    { key: 'height', label: 'height', control: 'text' },
  ],
  progress: [
    { key: 'name', label: 'name', control: 'text' },
    { key: 'value', label: 'value', control: 'number' },
    { key: 'showLabel', label: 'showLabel', control: 'boolean' },
  ],
  mapping: [
    { key: 'name', label: 'name', control: 'text' },
    { key: 'value', label: 'value', control: 'text' },
  ],
  cards: [
    { key: 'source', label: 'source', control: 'text' },
    { key: 'title', label: 'title', control: 'text' },
  ],
  list: [
    { key: 'source', label: 'source', control: 'text' },
    { key: 'placeholder', label: 'placeholder', control: 'text' },
  ],
}

const COLUMN_FIELDS: PropField[] = [
  { key: 'name', label: 'column name', control: 'text' },
  { key: 'label', label: 'column label', control: 'text' },
  { key: 'type', label: 'column type', control: 'text' },
  { key: 'sortable', label: 'sortable', control: 'boolean' },
  { key: 'searchable', label: 'searchable', control: 'boolean' },
]

const ALIAS_PANEL: Record<string, string> = {
  'static-table': 'table',
  'multi-select': 'select',
}

function isColumnLike(type: string | undefined, schema?: Record<string, unknown> | null): boolean {
  if (!schema) return false
  if (type === 'operation') return true
  return !type && typeof schema.name === 'string' && (schema.label != null || schema.sortable != null)
}

export function fieldsForType(type?: string, schema?: Record<string, unknown> | null): PropField[] {
  if (type) {
    const mapped = ALIAS_PANEL[type] || type
    if (typeProps[mapped]) return typeProps[mapped]
  }
  if (isColumnLike(type, schema)) return COLUMN_FIELDS
  return []
}


/** 编辑器专用面板的 schema 构造器。字段名与 Amis Form / CRUD schema 保持一致。 */
function textField(name: string, label: string, placeholder?: string): SchemaObject {
  return { type: 'input-text', name, label, placeholder }
}

function textareaField(name: string, label: string, placeholder?: string): SchemaObject {
  return { type: 'textarea', name, label, placeholder }
}

function jsonField(name: string, label: string, placeholder?: string): SchemaObject {
  return { type: 'json', name, label, placeholder }
}

function numberField(name: string, label: string, extra: Partial<SchemaObject> = {}): SchemaObject {
  return { type: 'input-number', name, label, min: 0, ...extra }
}

function switchField(name: string, label: string, extra: Partial<SchemaObject> = {}): SchemaObject {
  return { type: 'switch', name, label, ...extra }
}

function selectField(
  name: string,
  label: string,
  options: Array<{ label: string; value: string }>,
  extra: Partial<SchemaObject> = {},
): SchemaObject {
  return { type: 'select', name, label, options, ...extra }
}

function group(title: string, body: SchemaObject[]): SchemaObject {
  return { type: 'collapse', title, body, collapsed: false }
}

function appearanceGroup(): SchemaObject[] {
  return [
    group('基本样式', [
      textField('className', 'CSS 类名'),
      textField('style.width', '宽度', 'auto / 100% / 320px'),
      textField('style.height', '高度', 'auto / 240px'),
      textField('style.background', '背景'),
      textField('style.color', '文字颜色'),
    ]),
    group('状态', [
      switchField('hidden', '隐藏'),
      switchField('disabled', '禁用'),
      textField('visibleOn', '显隐表达式'),
      textField('disabledOn', '禁用表达式'),
    ]),
  ]
}

function eventTab(): SchemaObject {
  return {
    title: '事件',
    body: [group('事件动作', [{ type: 'event-editor', name: 'onEvent', label: '事件配置' }])],
  }
}

/** Form 专用面板：按 Amis Form 属性 / 外观 / 事件分组，覆盖 Vamis 运行时已消费的字段。 */
export function formPanelBody(): SchemaObject[] {
  return [
    {
      type: 'tabs',
      tabsMode: 'line',
      tabs: [
        {
          title: '属性',
          body: [
            group('数据源', [
              textareaField('initApi', '初始化接口', 'http:// 或 API 配置'),
              textareaField('api', '保存接口', 'http:// 或 API 配置'),
              textareaField('initAsyncApi', '异步检测接口（初始化）', '初始化后轮询'),
              textareaField('asyncApi', '异步检测接口（提交）', '提交后轮询'),
            ]),
            group('基本', [
              textField('title', '标题'),
              textField('name', '表单名称'),
              switchField('autoFocus', '自动聚焦'),
              switchField('persistData', '本地缓存'),
              switchField('canAccessSuperData', '自动填充数据域同名变量', { value: true }),
            ]),
            group('提交设置', [
              textField('submitText', '提交按钮名称'),
              switchField('submitOnChange', '修改即提交'),
              switchField('resetAfterSubmit', '提交后重置表单'),
              switchField('preventEnterSubmit', '阻止回车提交'),
              switchField('closeDialogOnSubmit', '提交后关闭对话框'),
            ]),
            group('组合校验', [
              jsonField('rules', '校验规则', '[{"rule":"...","message":"..."}]'),
            ]),
            group('高级', [
              switchField('debug', '开启调试'),
            ]),
          ],
        },
        {
          title: '外观',
          body: [
            group('布局', [
              selectField('mode', '展示模式', [
                { label: 'normal', value: 'normal' },
                { label: 'horizontal', value: 'horizontal' },
                { label: 'inline', value: 'inline' },
              ]),
              selectField('labelAlign', '标签对齐', [
                { label: 'right', value: 'right' },
                { label: 'left', value: 'left' },
              ], { hiddenOn: "mode && mode !== 'horizontal'" }),
              numberField('labelWidth', '标签宽度', { hiddenOn: "mode && mode !== 'horizontal'" }),
              numberField('columnCount', '列数', { min: 0 }),
              switchField('wrapWithPanel', '使用 Panel 包裹', { value: true }),
              switchField('affixFooter', '固定底部'),
            ]),
            ...appearanceGroup(),
          ],
        },
        eventTab(),
      ],
    },
  ]
}

/** CRUD 专用面板：把 Amis 的常规 / 接口 / 外观 / 事件 / 其他收进编辑器固定的 属性 / 外观 / 事件 三页。 */
export function crudPanelBody(): SchemaObject[] {
  return [
    {
      type: 'tabs',
      tabsMode: 'line',
      tabs: [
        {
          title: '属性',
          body: [
            group('常规', [
              switchField('filter', '启用查询条件', {
                pipeIn: (value: unknown) => !!value,
                pipeOut: (value: unknown) =>
                  value
                    ? {
                        title: '查询条件',
                        body: [{ type: 'input-text', name: 'keywords', label: '关键字' }],
                      }
                    : undefined,
              }),
              switchField('selectable', '开启选择'),
              switchField('multiple', '开启多选', { value: true, hiddenOn: '!selectable' }),
              switchField('checkOnItemClick', '点击行勾选', { hiddenOn: '!selectable' }),
              switchField('syncLocation', '同步地址栏', { value: true }),
              textField('primaryField', '指定主键', 'id'),
              switchField('keepItemSelectionOnPageChange', '保留条目选择'),
              textField('labelTpl', '单条描述模板', '${id}'),
            ]),
            group('操作列', [
              jsonField('bulkActions', '批量操作', '按钮 schema 数组'),
              jsonField('itemActions', '单条操作', '按钮 schema 数组'),
            ]),
            group('接口', [
              textareaField('api', '数据拉取接口', 'http:// 或 API 配置'),
              textareaField('initApi', '初始化接口', 'http:// 或 API 配置'),
              switchField('loadDataOnce', '前端数据加载'),
              switchField('loadDataOnceFetchOnFilter', '前端过滤时重新拉取'),
              switchField('filterTogglable', '查询条件可收起'),
              switchField('filterDefaultVisible', '默认展示查询条件', { value: true }),
            ]),
            group('其他', [
              numberField('perPage', '每页条数', { value: 10 }),
              textField('pageField', '页码字段'),
              textField('perPageField', '每页条数字段'),
              textField('totalField', '总数字段'),
              textField('orderField', '排序字段'),
              textField('perPageAvailable', '可选每页条数', '10,20,50'),
              textField('itemCheckableOn', '可勾选表达式'),
              textField('source', '静态数据'),
              textField('valueField', '值字段'),
              textField('labelField', '标签字段'),
            ]),
          ],
        },
        {
          title: '外观',
          body: [
            group('列表', [
              selectField('mode', '展示模式', [
                { label: 'table', value: 'table' },
                { label: 'cards', value: 'cards' },
                { label: 'list', value: 'list' },
              ]),
              switchField('alwaysShowPagination', '总是展示分页'),
              switchField('hideQuickSaveBtn', '隐藏快速保存按钮'),
              switchField('columnsTogglable', '列显隐配置'),
            ]),
            group('工具栏', [
              jsonField('headerToolbar', '顶部工具栏', '按钮 schema 数组'),
              jsonField('footerToolbar', '底部工具栏', '按钮 schema 数组'),
              textField('headerToolbarClassName', '顶部工具栏类名'),
              textField('footerToolbarClassName', '底部工具栏类名'),
            ]),
            ...appearanceGroup(),
          ],
        },
        eventTab(),
      ],
    },
  ]
}

export function panelBodyForType(type?: string): SchemaObject[] | undefined {
  if (type === 'form') return formPanelBody()
  if (type === 'crud') return crudPanelBody()
  return undefined
}
