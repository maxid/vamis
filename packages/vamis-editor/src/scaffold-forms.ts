import { cloneSchema, type SchemaObject } from '@maxid-open/vamis-core'
import { apiConfigField } from './panel-special-controls'
import { listItemsField, registerListItemsControl } from './list-items-control'
import type { ScaffoldForm } from './plugin'

export const FORM_SCENE_OPTIONS = [
  { label: '新增', value: 'add' },
  { label: '编辑', value: 'edit' },
  { label: '查看', value: 'view' },
  { label: 'API接口', value: 'api' },
]

export const FORM_DS_OPTIONS = [
  { label: 'API接口', value: 'api' },
  { label: '静态数据', value: 'static' },
]

export const FORM_FIELD_TYPE_OPTIONS = [
  { label: '文本框', value: 'input-text' },
  { label: '数字框', value: 'input-number' },
  { label: '下拉框', value: 'select' },
  { label: '日期', value: 'input-date' },
  { label: '多行文本框', value: 'textarea' },
  { label: '开关', value: 'switch' },
]

export const FORM_OPERATOR_OPTIONS = [
  { label: '重置', value: 'reset' },
  { label: '提交', value: 'submit' },
  { label: '取消', value: 'cancel' },
]

export const COLUMN_TYPE_OPTIONS = [
  { label: '纯文本', value: 'text' },
  { label: '模板', value: 'tpl' },
  { label: '图片', value: 'image' },
  { label: '日期', value: 'date' },
  { label: '进度', value: 'progress' },
  { label: '状态', value: 'status' },
  { label: '映射', value: 'mapping' },
]

export const CRUD_FEATURE_OPTIONS = [
  { label: '新增', value: 'create' },
  { label: '查询', value: 'filter' },
  { label: '批量删除', value: 'bulkDelete' },
  { label: '批量修改', value: 'bulkUpdate' },
  { label: '操作栏-编辑', value: 'update' },
  { label: '操作栏-查看详情', value: 'view' },
  { label: '操作栏-删除', value: 'delete' },
]

const ALL_CRUD_FEATURE_VALUES = CRUD_FEATURE_OPTIONS.map((item) => item.value)

export const CRUD2_TOOLBAR_OPTIONS = [
  { label: '新增', value: 'create' },
  { label: '批量删除', value: 'bulkDelete' },
  { label: '刷新', value: 'reload' },
]

export const CRUD2_FILTER_OPTIONS = [
  { label: '启用条件查询', value: 'filter' },
]

export const CRUD2_OPERATOR_OPTIONS = [
  { label: '编辑', value: 'update' },
  { label: '查看', value: 'view' },
  { label: '删除', value: 'delete' },
]

const FORM_DRAFT_KEYS = new Set([
  'scenePreset',
  'dsTypeDraft',
  'operatorsDraft',
  'feat',
  'dsType',
])

const CRUD_DRAFT_KEYS = new Set([
  'crudFeaturesDraft',
  '__features',
  'filterEnabledList',
  '__filterColumnCount',
  'feat',
  'dsType',
  'dsTypeDraft',
])

const CRUD2_DRAFT_KEYS = new Set([
  'dsTypeDraft',
  'toolbarDraft',
  'filtersDraft',
  'operatorsDraft',
  'feat',
  'dsType',
])

function cleanBase(values: Record<string, unknown>, draftKeys: Set<string>): SchemaObject {
  const next: SchemaObject = {}
  for (const [key, value] of Object.entries(values)) {
    if (draftKeys.has(key) || key === '__step' || key.startsWith('__')) continue
    if (value !== undefined) next[key] = cloneSchema(value)
  }
  return next
}

function cleanItem(item: SchemaObject): SchemaObject {
  const next: SchemaObject = {}
  for (const [key, value] of Object.entries(item)) {
    if (key === '__step' || key.startsWith('__')) continue
    if (value !== undefined) next[key] = cloneSchema(value)
  }
  return next
}

function nonEmptyText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function apiUrlOf(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const url = (value as Record<string, unknown>).url
    return url == null ? '' : String(url).trim()
  }
  return ''
}

function isNonEmptyApi(value: unknown): boolean {
  return apiUrlOf(value).length > 0
}

function normalizeFormBody(raw: unknown): SchemaObject[] {
  if (!Array.isArray(raw)) return []
  const list: SchemaObject[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue
    const item = cleanItem(entry as SchemaObject)
    item.name = nonEmptyText(item.name) || 'field'
    if (item.label == null || item.label === '') item.label = String(item.name)
    if (typeof item.type !== 'string' || !item.type) item.type = 'input-text'
    if (item.type === 'select' && !Array.isArray(item.options)) item.options = []
    list.push(item)
  }
  return list
}

function formActionButtons(operators: string[], submitLabel = '提交'): SchemaObject[] {
  const selected = new Set(operators)
  const buttons: SchemaObject[] = []
  if (selected.has('submit')) {
    buttons.push({ type: 'button', label: submitLabel || '提交', actionType: 'submit', level: 'primary' })
  }
  if (selected.has('reset')) {
    buttons.push({ type: 'button', label: '重置', actionType: 'reset' })
  }
  if (selected.has('cancel')) {
    buttons.push({ type: 'button', label: '取消', actionType: 'cancel' })
  }
  return buttons
}

function inferFormOperators(schema: SchemaObject): string[] {
  if (Array.isArray(schema.actions) && schema.actions.length) {
    const found: string[] = []
    for (const action of schema.actions as SchemaObject[]) {
      const type = String(action?.actionType || (action?.type === 'submit' ? 'submit' : action?.type === 'reset' ? 'reset' : ''))
      if (['submit', 'reset', 'cancel'].includes(type) && !found.includes(type)) found.push(type)
    }
    if (found.length) return found
  }
  return schema.reset === true ? ['submit', 'reset'] : ['submit']
}

function buildFormScaffold(): ScaffoldForm {
  registerListItemsControl()
  return {
    title: '表单创建向导',
    canRebuild: true,
    canSkip: false,
    modalWidth: 700,
    scaffoldKind: 'form',
    body: [
      {
        type: 'radios',
        name: 'scenePreset',
        label: '使用场景',
        value: 'add',
        options: FORM_SCENE_OPTIONS.map((item) => ({ ...item })),
      },
      {
        type: 'radios',
        name: 'dsTypeDraft',
        label: '数据来源',
        value: 'api',
        options: FORM_DS_OPTIONS.map((item) => ({ ...item })),
      },
      apiConfigField('api', '接口', {
        placeholder: 'http://',
        hiddenOn: "dsTypeDraft === 'static'",
      }),
      listItemsField('body', '字段', {
        layout: 'table',
        showHeader: true,
        horizontalLabel: true,
        rowActions: 'add-remove',
        addText: '添加字段',
        addPrefix: '',
        itemDefaults: { type: 'input-text', name: '', label: '' },
        fields: [
          { key: 'name', label: '字段名称', placeholder: '字段名称' },
          { key: 'label', label: '字段标题', placeholder: '字段标题' },
          {
            key: 'type',
            label: '字段类型',
            type: 'select',
            defaultValue: 'input-text',
            options: FORM_FIELD_TYPE_OPTIONS.map((item) => ({ ...item })),
          },
        ],
      }),
      {
        type: 'checkboxes',
        name: 'operatorsDraft',
        label: '操作',
        joinValues: false,
        extractValue: true,
        options: FORM_OPERATOR_OPTIONS.map((item) => ({ ...item })),
      },
    ],
    pipeIn: (schema) => {
      const base = cleanBase(cloneSchema(schema), FORM_DRAFT_KEYS)
      return {
        ...base,
        scenePreset: 'add',
        dsTypeDraft: 'api',
        api: schema.api !== undefined ? cloneSchema(schema.api) : undefined,
        body: Array.isArray(schema.body) ? cloneSchema(schema.body) : [],
        operatorsDraft: inferFormOperators(schema),
      }
    },
    pipeOut: (values) => {
      const next = cleanBase(values, FORM_DRAFT_KEYS)
      next.type = 'form'
      next.body = normalizeFormBody(values.body)

      const dsType = values.dsTypeDraft
      if (dsType === 'static') {
        delete next.api
      } else if (isNonEmptyApi(values.api)) {
        next.api = cloneSchema(values.api)
      } else {
        delete next.api
      }

      const submitLabel =
        typeof values.submitText === 'string' && values.submitText ? values.submitText : '提交'
      if (Array.isArray(values.operatorsDraft)) {
        next.actions = formActionButtons(
          values.operatorsDraft.map((item) => String(item)),
          submitLabel,
        )
        if (!next.actions.length) {
          next.submitText = ''
        } else if (next.submitText === '') {
          delete next.submitText
        }
      } else if (!Array.isArray(values.actions) || !values.actions.length) {
        next.actions = formActionButtons(['submit'], submitLabel)
      } else {
        next.actions = cloneSchema(values.actions)
      }
      return next
    },
  }
}

function normalizeTableColumns(raw: unknown): SchemaObject[] {
  if (!Array.isArray(raw)) return []
  const columns: SchemaObject[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue
    if ((entry as SchemaObject).type === 'operation') continue
    const col = cleanItem(entry as SchemaObject)
    delete col.title
    col.label = nonEmptyText(col.label) || nonEmptyText(entry.title) || nonEmptyText(col.name) || '列'
    col.name = nonEmptyText(col.name) || 'col'
    col.type = nonEmptyText(col.type) || 'text'
    if (col.type === 'tpl' && !nonEmptyText(col.tpl)) col.tpl = '${' + col.name + '}'
    if (col.type === 'image' && !nonEmptyText(col.src)) col.src = '${' + col.name + '}'
    columns.push(col)
  }
  return columns
}

function inputFieldsFromColumns(columns: SchemaObject[]): SchemaObject[] {
  const seen = new Set<string>()
  const fields: SchemaObject[] = []
  for (const col of columns) {
    if (col.type === 'operation') continue
    const name = nonEmptyText(col.name)
    if (!name || seen.has(name)) continue
    seen.add(name)
    fields.push({
      type: 'input-text',
      name,
      label: nonEmptyText(col.label) || name,
    })
  }
  return fields
}

function operationColumn(
  labels: { edit?: boolean; view?: boolean; del?: boolean },
  apiUrl: string,
  dataColumns: SchemaObject[],
  crud2Style = false,
): SchemaObject | null {
  const buttons: SchemaObject[] = []
  if (labels.edit) {
    buttons.push({
      type: 'button',
      label: '编辑',
      size: 'sm',
      actionType: 'dialog',
      dialog: {
        title: '编辑',
        body: {
          type: 'form',
          ...(apiUrl ? { api: apiUrl } : {}),
          body: inputFieldsFromColumns(dataColumns),
        },
      },
    })
  }
  if (labels.view) {
    buttons.push({
      type: 'button',
      label: '查看',
      size: 'sm',
      actionType: 'dialog',
      dialog: {
        title: '查看详情',
        body: {
          type: 'form',
          disabled: true,
          body: inputFieldsFromColumns(dataColumns),
        },
      },
    })
  }
  if (labels.del) {
    buttons.push({
      type: 'button',
      label: '删除',
      size: 'sm',
      actionType: 'ajax',
      confirmText: '确认删除该条记录？',
      api: apiUrl || '/api/mock/crud/delete',
    })
  }
  if (!buttons.length) return null
  return {
    type: 'operation',
    ...(crud2Style ? { title: '操作' } : {}),
    label: '操作',
    buttons,
  }
}

function inferCrudFeatures(schema: SchemaObject): string[] {
  const hasConfiguredFeature =
    schema.filter != null ||
    Array.isArray(schema.bulkActions) ||
    Array.isArray(schema.headerToolbar) ||
    (Array.isArray(schema.columns) &&
      schema.columns.some((col) => col && col.type === 'operation'))
  if (!hasConfiguredFeature) return [...ALL_CRUD_FEATURE_VALUES]

  const features: string[] = []
  const toolbarLabels = new Set<string>()
  if (Array.isArray(schema.headerToolbar)) {
    for (const item of schema.headerToolbar) {
      if (item && typeof item === 'object' && item.label) toolbarLabels.add(String(item.label))
      else if (typeof item === 'string') toolbarLabels.add(item)
    }
  }
  if (toolbarLabels.has('新增')) features.push('create')
  if (schema.filter != null) features.push('filter')
  const bulkLabels = new Set<string>()
  if (Array.isArray(schema.bulkActions)) {
    for (const item of schema.bulkActions) {
      if (item && typeof item === 'object' && item.label) bulkLabels.add(String(item.label))
    }
  }
  if (bulkLabels.has('批量删除')) features.push('bulkDelete')
  if (bulkLabels.has('批量修改')) features.push('bulkUpdate')
  const opCol = Array.isArray(schema.columns)
    ? (schema.columns as SchemaObject[]).find((col) => col?.type === 'operation')
    : undefined
  const opButtons = opCol && Array.isArray(opCol.buttons) ? opCol.buttons : []
  const opLabels = new Set(
    opButtons
      .filter((btn): btn is SchemaObject => !!btn && typeof btn === 'object')
      .map((btn) => String(btn.label || '')),
  )
  if (opLabels.has('编辑')) features.push('update')
  if (opLabels.has('查看') || opLabels.has('查看详情')) features.push('view')
  if (opLabels.has('删除')) features.push('delete')
  return ALL_CRUD_FEATURE_VALUES.filter((value) => features.includes(value))
}

function crudFeaturesFromValues(values: Record<string, unknown>): Set<string> {
  if (!Array.isArray(values.crudFeaturesDraft)) {
    return new Set(ALL_CRUD_FEATURE_VALUES)
  }
  return new Set(values.crudFeaturesDraft.map(String))
}

function buildCrudScaffold(): ScaffoldForm {
  registerListItemsControl()
  return {
    title: '增删改查快速开始-CRUD',
    canRebuild: true,
    canSkip: false,
    modalWidth: 800,
    scaffoldKind: 'crud',
    body: [
      apiConfigField('api', '接口地址', { placeholder: 'http://' }),
      {
        type: 'scaffold-fetch-columns',
        label: false,
        panelCustomControl: true,
        apiField: 'api',
        targetField: 'columns',
      },
      {
        type: 'checkboxes',
        name: 'crudFeaturesDraft',
        label: '启用功能',
        joinValues: false,
        extractValue: true,
        options: CRUD_FEATURE_OPTIONS.map((item) => ({ ...item })),
      },
      listItemsField('columns', false, {
        layout: 'table',
        showHeader: true,
        rowActions: 'add-remove',
        addText: '新增',
        addPrefix: '+ ',
        addButtonPrimary: true,
        itemDefaults: { label: '', name: '', type: 'text' },
        fields: [
          { key: 'label', label: '标题', placeholder: '标题' },
          { key: 'name', label: '绑定字段名', placeholder: '绑定字段名' },
          {
            key: 'type',
            label: '类型',
            type: 'select',
            defaultValue: 'text',
            options: COLUMN_TYPE_OPTIONS.map((item) => ({ ...item })),
          },
        ],
      }),
    ],
    pipeIn: (schema) => {
      const base = cleanBase(cloneSchema(schema), CRUD_DRAFT_KEYS)
      const dataColumns = Array.isArray(schema.columns)
        ? (schema.columns as SchemaObject[]).filter((col) => col && col.type !== 'operation')
        : []
      return {
        ...base,
        api: schema.api !== undefined ? cloneSchema(schema.api) : undefined,
        columns: dataColumns.map((col) => ({
          ...cloneSchema(col),
          label: col.label ?? col.title ?? col.name ?? '',
          name: col.name ?? '',
          type: col.type || 'text',
        })),
        crudFeaturesDraft: inferCrudFeatures(schema),
      }
    },
    pipeOut: (values) => {
      const next = cleanBase(values, CRUD_DRAFT_KEYS)
      next.type = 'crud'
      const features = crudFeaturesFromValues(values)
      const dataColumns = normalizeTableColumns(values.columns)
      const apiUrl = apiUrlOf(values.api)
      const opCol = operationColumn(
        {
          edit: features.has('update'),
          view: features.has('view'),
          del: features.has('delete'),
        },
        apiUrl,
        dataColumns,
      )
      next.columns = opCol ? [...dataColumns, opCol] : dataColumns

      if (features.has('filter')) {
        next.filter =
          values.filter && typeof values.filter === 'object' && !Array.isArray(values.filter)
            ? cloneSchema(values.filter)
            : { type: 'form', body: inputFieldsFromColumns(dataColumns) }
      } else {
        delete next.filter
      }

      const bulkActions: SchemaObject[] = []
      if (features.has('bulkDelete')) {
        bulkActions.push({
          type: 'button',
          label: '批量删除',
          actionType: 'ajax',
          confirmText: '确认删除选中项？',
          api: apiUrl || '/api/mock/crud/bulk-delete',
        })
      }
      if (features.has('bulkUpdate')) {
        bulkActions.push({
          type: 'button',
          label: '批量修改',
          actionType: 'dialog',
          dialog: {
            title: '批量修改',
            body: {
              type: 'form',
              ...(apiUrl ? { api: apiUrl } : {}),
              body: inputFieldsFromColumns(dataColumns),
            },
          },
        })
      }
      next.bulkActions = bulkActions
      if (bulkActions.length) next.selectable = true
      else if (next.selectable) delete next.selectable

      const headerToolbar: Array<string | SchemaObject> = []
      if (bulkActions.length) headerToolbar.push('bulkActions')
      if (features.has('create')) {
        headerToolbar.push({
          type: 'button',
          label: '新增',
          level: 'primary',
          actionType: 'dialog',
          dialog: {
            title: '新增',
            body: {
              type: 'form',
              ...(apiUrl ? { api: apiUrl } : {}),
              body: inputFieldsFromColumns(dataColumns),
            },
          },
        })
      }
      next.headerToolbar = headerToolbar

      if (isNonEmptyApi(values.api)) next.api = cloneSchema(values.api)
      else delete next.api
      return next
    },
  }
}

function buildTableScaffold(): ScaffoldForm {
  registerListItemsControl()
  return {
    title: '快速构建表格',
    canRebuild: true,
    canSkip: false,
    modalWidth: 800,
    scaffoldKind: 'table',
    body: [
      listItemsField('columns', false, {
        layout: 'inline',
        showHeader: false,
        rowActions: 'remove',
        addText: '新增一列',
        addPrefix: '',
        itemDefaults: { label: '', name: '', type: 'text' },
        fields: [
          { key: 'label', label: '标题', placeholder: '标题' },
          { key: 'name', label: '绑定字段名', placeholder: '绑定字段名' },
          {
            key: 'type',
            label: '类型',
            type: 'select',
            defaultValue: 'text',
            options: COLUMN_TYPE_OPTIONS.map((item) => ({ ...item })),
          },
        ],
      }),
    ],
    pipeIn: (schema) => {
      const base = cleanBase(cloneSchema(schema), CRUD_DRAFT_KEYS)
      return {
        ...base,
        columns: Array.isArray(schema.columns)
          ? (schema.columns as SchemaObject[]).map((col) => ({
              ...cloneSchema(col),
              label: col.label ?? col.title ?? col.name ?? '',
              name: col.name ?? '',
              type: col.type || 'text',
            }))
          : [],
      }
    },
    pipeOut: (values) => {
      const next = cleanBase(values, CRUD_DRAFT_KEYS)
      next.type = 'table'
      next.columns = normalizeTableColumns(values.columns)
      return next
    },
  }
}

function buildInputTableScaffold(): ScaffoldForm {
  registerListItemsControl()
  return {
    title: '快速构建「表格编辑框」',
    canRebuild: true,
    canSkip: true,
    body: [
      { type: 'input-text', name: 'title', label: '标题' },
      { type: 'input-text', name: 'api', label: '数据接口' },
      { type: 'input-number', name: 'perPage', label: '每页条数', value: 10, min: 1 },
      listItemsField('columns', '表格列', {
        addText: '添加列',
        showMove: true,
        itemDefaults: { type: 'input-text', name: 'col', label: '新列' },
        fields: [
          { key: 'label', label: '列名' },
          { key: 'name', label: '字段' },
        ],
      }),
    ],
    pipeIn: (schema) => ({
      ...cloneSchema(schema),
      columns: Array.isArray(schema.columns) ? cloneSchema(schema.columns) : [],
    }),
    pipeOut: (values) => {
      const next = cleanBase(values, CRUD_DRAFT_KEYS)
      next.type = 'input-table'
      next.columns = (Array.isArray(values.columns) ? values.columns : [])
        .filter((item): item is SchemaObject => !!item && typeof item === 'object' && !Array.isArray(item))
        .map((entry) => {
          const item = cloneSchema(entry)
          if (typeof item.name !== 'string' || !item.name.trim()) item.name = 'col'
          if (item.label == null || item.label === '') item.label = String(item.name)
          if (typeof item.type !== 'string' || !item.type) item.type = 'input-text'
          return item
        })
      if (!next.api) delete next.api
      return next
    },
  }
}

function crud2FieldTypeToColumnType(type: unknown): string {
  const value = nonEmptyText(type)
  if (!value || value === 'input-text') return 'text'
  if (COLUMN_TYPE_OPTIONS.some((opt) => opt.value === value)) return value
  return 'text'
}

function buildCrud2Scaffold(): ScaffoldForm {
  registerListItemsControl()
  return {
    title: '表格2.0创建向导',
    stepsBody: true,
    canSkip: true,
    canRebuild: true,
    modalWidth: 800,
    scaffoldKind: 'crud2',
    body: [],
    steps: [
      {
        title: '数据配置',
        body: [
          {
            type: 'radios',
            name: 'dsTypeDraft',
            label: '数据来源',
            value: 'api',
            options: FORM_DS_OPTIONS.map((item) => ({ ...item })),
          },
          apiConfigField('api', '接口', {
            placeholder: 'http://',
            hiddenOn: "dsTypeDraft === 'static'",
          }),
          listItemsField('columns', '字段', {
            layout: 'table',
            showHeader: true,
            horizontalLabel: true,
            rowActions: 'add-remove',
            addText: '添加字段',
            addPrefix: '+ ',
            itemDefaults: { type: 'input-text', name: '', label: '' },
            fields: [
              { key: 'name', label: '字段名称', placeholder: '字段名称' },
              { key: 'label', label: '标题', placeholder: '标题', ariaLabel: '字段标题' },
              {
                key: 'type',
                label: '输入类型',
                type: 'select',
                defaultValue: 'input-text',
                options: FORM_FIELD_TYPE_OPTIONS.map((item) => ({ ...item })),
              },
            ],
          }),
          {
            type: 'scaffold-fetch-columns',
            label: false,
            panelCustomControl: true,
            linkMode: true,
            buttonLabel: '基于接口自动生成字段',
            apiField: 'api',
            targetField: 'columns',
          },
          {
            type: 'input-text',
            name: 'primaryField',
            label: '主键',
            value: 'id',
            placeholder: 'id',
            isRequired: true,
          },
        ],
      },
      {
        title: '功能配置',
        body: [
          {
            type: 'checkboxes',
            name: 'toolbarDraft',
            label: '工具栏',
            joinValues: false,
            extractValue: true,
            options: CRUD2_TOOLBAR_OPTIONS.map((item) => ({ ...item })),
          },
          {
            type: 'checkboxes',
            name: 'filtersDraft',
            label: '条件查询',
            joinValues: false,
            extractValue: true,
            options: CRUD2_FILTER_OPTIONS.map((item) => ({ ...item })),
          },
          {
            type: 'checkboxes',
            name: 'operatorsDraft',
            label: '数据操作',
            joinValues: false,
            extractValue: true,
            options: CRUD2_OPERATOR_OPTIONS.map((item) => ({ ...item })),
          },
        ],
      },
    ],
    pipeIn: (schema) => {
      const base = cleanBase(cloneSchema(schema), CRUD2_DRAFT_KEYS)
      const dataColumns = Array.isArray(schema.columns)
        ? (schema.columns as SchemaObject[]).filter((col) => col && col.type !== 'operation')
        : []
      return {
        ...base,
        dsTypeDraft: 'api',
        api: schema.api !== undefined ? cloneSchema(schema.api) : undefined,
        columns: dataColumns.map((col) => ({
          ...cloneSchema(col),
          name: col.name ?? '',
          label: col.label ?? col.title ?? col.name ?? '',
          type: col.type && col.type !== 'text' ? col.type : 'input-text',
        })),
        primaryField: typeof schema.primaryField === 'string' && schema.primaryField ? schema.primaryField : 'id',
        toolbarDraft: ['create'],
        filtersDraft: ['filter'],
        operatorsDraft: ['update', 'view', 'delete'],
      }
    },
    pipeOut: (values) => {
      const next = cleanBase(values, CRUD2_DRAFT_KEYS)
      next.type = 'crud2'
      const toolbarSet = new Set(
        Array.isArray(values.toolbarDraft) ? values.toolbarDraft.map(String) : ['create'],
      )
      const filterSet = new Set(
        Array.isArray(values.filtersDraft) ? values.filtersDraft.map(String) : ['filter'],
      )
      const opSet = new Set(
        Array.isArray(values.operatorsDraft)
          ? values.operatorsDraft.map(String)
          : ['update', 'view', 'delete'],
      )

      const columns: SchemaObject[] = []
      if (Array.isArray(values.columns)) {
        for (const entry of values.columns) {
          if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue
          const row = entry as SchemaObject
          const name = nonEmptyText(row.name) || 'col'
          const type = crud2FieldTypeToColumnType(row.type)
          const col: SchemaObject = {
            name,
            title: nonEmptyText(row.label) || name,
            label: nonEmptyText(row.label) || name,
            type,
          }
          if (type === 'tpl') col.tpl = '${' + name + '}'
          if (type === 'image') col.src = '${' + name + '}'
          columns.push(col)
        }
      }
      const apiUrl = values.dsTypeDraft === 'static' ? '' : apiUrlOf(values.api)
      const opCol = operationColumn(
        {
          edit: opSet.has('update'),
          view: opSet.has('view'),
          del: opSet.has('delete'),
        },
        apiUrl,
        columns,
        true,
      )
      if (opCol) columns.push(opCol)
      next.columns = columns

      const primaryField = nonEmptyText(values.primaryField) || 'id'
      next.primaryField = primaryField

      if (values.dsTypeDraft === 'static') delete next.api
      else if (isNonEmptyApi(values.api)) next.api = cloneSchema(values.api)
      else delete next.api

      const headerToolbar: Array<string | SchemaObject> = []
      if (toolbarSet.has('create')) {
        headerToolbar.push({
          type: 'button',
          label: '新增',
          level: 'primary',
          actionType: 'dialog',
          dialog: {
            title: '新增',
            body: {
              type: 'form',
              ...(apiUrl ? { api: apiUrl } : {}),
              body: inputFieldsFromColumns(columns),
            },
          },
        })
      }
      if (toolbarSet.has('bulkDelete')) {
        next.bulkActions = [
          {
            type: 'button',
            label: '批量删除',
            actionType: 'ajax',
            confirmText: '确认删除选中项？',
            api: apiUrl || '/api/mock/crud2/bulk-delete',
          },
        ]
        headerToolbar.push('bulkActions')
      } else {
        next.bulkActions = []
      }
      if (toolbarSet.has('reload')) headerToolbar.push('reload')
      next.headerToolbar = headerToolbar

      if (filterSet.has('filter')) {
        next.filter =
          values.filter && typeof values.filter === 'object' && !Array.isArray(values.filter)
            ? cloneSchema(values.filter)
            : { type: 'form', body: inputFieldsFromColumns(columns) }
      } else {
        delete next.filter
      }
      return next
    },
  }
}

export function scaffoldFormForType(type: string): ScaffoldForm | undefined {
  if (type === 'form') return buildFormScaffold()
  if (type === 'crud') return buildCrudScaffold()
  if (type === 'crud2') return buildCrud2Scaffold()
  if (type === 'table') return buildTableScaffold()
  if (type === 'input-table') return buildInputTableScaffold()
  return undefined
}
