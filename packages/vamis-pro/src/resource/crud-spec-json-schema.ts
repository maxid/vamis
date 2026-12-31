import { PRO_FORM_FIELD_TYPES } from './field-types'

type JsonObj = Record<string, unknown>

const str = (minLength = 1): JsonObj => ({ type: 'string', minLength })
const bool: JsonObj = { type: 'boolean' }

const apiProps: JsonObj = {
  url: { type: 'string', minLength: 1 },
  operation: { type: 'string', minLength: 1 },
  method: { type: 'string', enum: ['get', 'post', 'put', 'patch', 'delete'] },
  data: { type: 'object' },
  query: { type: 'object' },
  headers: { type: 'object' },
  dataType: { type: 'string', enum: ['json', 'form', 'form-data'] },
  cache: { type: 'number', minimum: 0 },
}

const apiEndpointAlternatives: JsonObj[] = [
  { required: ['url'], not: { required: ['operation'] } },
  { required: ['operation'], not: { required: ['url'] } },
]

const apiObjectBranch: JsonObj = {
  type: 'object',
  properties: { ...apiProps, api: { type: 'object' } },
  additionalProperties: true,
  anyOf: [
    ...apiEndpointAlternatives,
    { required: ['api'] },
  ],
}

const apiBindingSchema: JsonObj = {
  oneOf: [
    { type: 'string', minLength: 1 },
    apiObjectBranch,
  ],
}

const dictOptionSchema: JsonObj = {
  type: 'object',
  required: ['label', 'value'],
  properties: {
    label: { type: 'string' },
    value: { anyOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }] },
  },
  additionalProperties: true,
}

const dictSpecSchema: JsonObj = {
  type: 'object',
  additionalProperties: false,
  properties: {
    options: { type: 'array', items: dictOptionSchema },
    source: apiBindingSchema,
    api: apiBindingSchema,
    labelField: str(),
    valueField: str(),
    cacheKey: str(),
  },
  anyOf: [
    { required: ['options'], not: { anyOf: [{ required: ['source'] }, { required: ['api'] }] } },
    { anyOf: [{ required: ['source'] }, { required: ['api'] }] },
  ],
}

const accessRuleSchema: JsonObj = {
  oneOf: [
    { type: 'string', minLength: 1 },
    {
      type: 'object',
      additionalProperties: false,
      properties: {
        codes: { type: 'array', items: { type: 'string', pattern: '^[A-Za-z0-9_.:-]+$' } },
        roles: { type: 'array', items: { type: 'string', pattern: '^[A-Za-z0-9_.:-]+$' } },
        mode: { type: 'string', enum: ['all', 'any'] },
      },
    },
  ],
}

const detailConfigSchema: JsonObj = {
  type: 'object',
  additionalProperties: false,
  properties: {
    enabled: bool,
    label: str(),
    presentation: { $ref: '#/$defs/presentation' },
  },
}

const fieldSchema: JsonObj = {
  type: 'object',
  additionalProperties: false,
  required: ['name'],
  properties: {
    name: str(),
    label: { type: 'string' },
    type: { type: 'string', enum: [...PRO_FORM_FIELD_TYPES] },
    options: { type: 'array', items: dictOptionSchema },
    dict: { anyOf: [{ type: 'string', minLength: 1 }, { $ref: '#/$defs/dictSpec' }] },
    filterable: bool,
    sensitive: bool,
    required: bool,
    validations: { type: 'object' },
    validationErrors: { type: 'object', additionalProperties: { type: 'string' } },
    requiredOn: { type: 'string' },
    disabledOn: { type: 'string' },
    visibleOn: { type: 'string' },
    hiddenOn: { type: 'string' },
    static: bool,
    placeholder: { type: 'string' },
    editable: bool,
    formProps: { type: 'object' },
    columnProps: { type: 'object' },
    display: {
      type: 'object',
      additionalProperties: false,
      properties: {
        list: { type: 'object' },
        detail: { type: 'object' },
      },
    },
    views: {
      type: 'array',
      items: { type: 'string', enum: ['list', 'search', 'create', 'edit', 'detail'] },
    },
    colSpan: { type: 'integer', minimum: 1 },
    access: accessRuleSchema,
    accessOnDeny: { type: 'string', enum: ['hide', 'disable'] },
  },
}

const actionBindingSchema: JsonObj = {
  type: 'object',
  properties: {
    ...apiProps,
    api: { type: 'object' },
    enabled: bool,
    presentation: { $ref: '#/$defs/presentation' },
    label: str(),
    confirmText: str(),
    confirmTitle: str(),
    afterSuccess: { type: 'string', enum: ['back', 'detail', 'stay'] },
    afterSuccessUrl: { type: 'string' },
    versionField: str(),
    dataFields: { type: 'array', items: str() },
    access: accessRuleSchema,
    accessOnDeny: { type: 'string', enum: ['hide', 'disable'] },
    visibleOn: { type: 'string' },
    disabledOn: { type: 'string' },
  },
  additionalProperties: false,
  anyOf: [
    ...apiEndpointAlternatives,
    { required: ['api'] },
    { required: ['enabled'], properties: { enabled: { enum: [false] } } },
  ],
}

const detailActionBindingSchema: JsonObj = {
  type: 'object',
  properties: {
    ...apiProps,
    api: { type: 'object' },
    enabled: bool,
    label: str(),
    presentation: { $ref: '#/$defs/presentation' },
  },
  additionalProperties: false,
}

const actionsSchema: JsonObj = {
  type: 'object',
  additionalProperties: false,
  required: ['list'],
  properties: {
    list: apiBindingSchema,
    read: detailActionBindingSchema,
    detail: {
      anyOf: [{ type: 'boolean' }, detailActionBindingSchema],
    },
    create: actionBindingSchema,
    update: actionBindingSchema,
    remove: actionBindingSchema,
    batchRemove: actionBindingSchema,
    bulkRemove: actionBindingSchema,
    batchUpdate: actionBindingSchema,
    extra: {
      type: 'array',
      items: {
        type: 'object',
        required: ['type'],
        properties: { type: str() },
        additionalProperties: true,
      },
    },
  },
}

/**
 * `ProCrudSpec` 的 JSON Schema（Draft 2020-12，纯 JSON 常量，无函数/undefined）。
 * 可直接交给 Ajv 等校验器，或作为 AI Structured Output / function calling 的 schema 输入。
 * 注意：
 * - 本 Schema 的 `fields[].type` 枚举为内置 `PRO_FORM_FIELD_TYPES`；宿主扩展自定义表单 Block 时，
 *   请改用 `validateProCrudSpec(spec, { customFieldTypes })` 或在消费侧放宽该 `enum`。
 * - 本 Schema 用 `additionalProperties: false` 硬拒绝未知字段；`validateProCrudSpec` 对未知字段默认给 `warning` 不阻断，
 *   需要与 JSON Schema 严格度一致时由调用方将 `warning` 一并视为门禁未通过。
 */
export const PRO_CRUD_SPEC_JSON_SCHEMA: JsonObj = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'ProCrudSpec',
  type: 'object',
  additionalProperties: false,
  required: ['resource', 'fields', 'actions'],
  properties: {
    resource: str(),
    name: str(),
    label: { type: 'string' },
    primaryField: str(),
    versionField: str(),
    concurrency: {
      type: 'object',
      additionalProperties: false,
      properties: { versionField: str() },
    },
    presentation: { $ref: '#/$defs/presentation' },
    pageChrome: { enum: ['blocks', 'flat', false] },
    detail: {
      anyOf: [{ type: 'boolean' }, { $ref: '#/$defs/detailConfig' }],
    },
    columnsTogglable: bool,
    filterTogglable: bool,
    filterDefaultVisible: bool,
    syncLocation: bool,
    toolbar: { $ref: '#/$defs/toolbar' },
    headerToolbar: { $ref: '#/$defs/toolbar' },
    dicts: {
      type: 'object',
      additionalProperties: { $ref: '#/$defs/dictSpec' },
    },
    fields: {
      type: 'array',
      items: { $ref: '#/$defs/field' },
    },
    actions: { $ref: '#/$defs/actions' },
    search: {
      type: 'object',
      additionalProperties: false,
      properties: { togglable: bool, defaultVisible: bool },
    },
    view: {
      type: 'object',
      additionalProperties: false,
      properties: {
        mode: { type: 'string', enum: ['table', 'list', 'cards'] },
        syncLocation: bool,
        pageSize: { type: 'integer', minimum: 1 },
      },
    },
    refresh: {
      type: 'object',
      additionalProperties: false,
      required: ['mode'],
      properties: {
        mode: { type: 'string', enum: ['manual', 'interval', 'event'] },
        intervalMs: { type: 'number' },
        silent: bool,
        stopWhenModalOpen: bool,
      },
    },
    persistColumnsKey: str(),
    unsavedGuard: bool,
  },
  $defs: {
    presentation: { type: 'string', enum: ['dialog', 'drawer'] },
    detailConfig: detailConfigSchema,
    dictSpec: dictSpecSchema,
    field: fieldSchema,
    actions: actionsSchema,
    toolbar: {
      type: 'array',
      items: { anyOf: [str(), { type: 'object' }] },
    },
  },
}
