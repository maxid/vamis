import { makeTranslator, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { tableColumnsEditorFields } from '@maxid-open/vamis/contracts'
import { listItemsField, registerListItemsControl } from './list-items-control'
import { apiConfigField, remarkField } from './panel-special-controls'
import type { PropField } from './panels'
import { panelGroupEditorId } from './panel-ids'
import {
  CONTRACT_PROPERTY_REF_TYPE,
  composePropertyContractPanel,
  localizePropertyContractPanel,
  resolveEditorProperties,
  sentinelPipeIn,
  sentinelPipeOut,
} from './property-contract'
import {
  CONTRACT_STYLE_REF_TYPE,
  composeStyleContractPanel,
  resolveEditorStyles,
} from './style-contract'
import {
  THEME_SIZE_OPTIONS,
  themeSizeOptionContracts,
  appearanceGroup,
  cssCodeField,
  customCssGroup,
  singleCssGroup,
  themeBaseFieldsSchema,
  themeBaseGroup,
  themeColorField,
  themeFontField,
  themePaddingField,
} from './theme-base-builder'

registerListItemsControl()

type Option = { label: string; value: string }

function text(name: string, label: string, extra: Partial<SchemaObject> = {}): SchemaObject {
  return { type: 'input-text', name, label, clearValueOnEmpty: true, ...extra }
}

function area(name: string, label: string, extra: Partial<SchemaObject> = {}): SchemaObject {
  return { type: 'textarea', name, label, clearValueOnEmpty: true, ...extra }
}

function num(name: string, label: string, extra: Partial<SchemaObject> = {}): SchemaObject {
  return { type: 'input-number', name, label, clearValueOnEmpty: true, ...extra }
}

function sw(name: string, label: string, extra: Partial<SchemaObject> = {}): SchemaObject {
  return { type: 'switch', name, label, ...extra }
}

/** 默认开启的布尔项：undefined 显示为 true，显式 false 必须保持 false，不能被默认值覆盖。 */
const notFalsePipeIn = (value: unknown) => value !== false

function swDefaultOn(name: string, label: string, extra: Partial<SchemaObject> = {}): SchemaObject {
  return sw(name, label, { pipeIn: notFalsePipeIn, ...extra })
}

function sel(
  name: string,
  label: string,
  options: Option[],
  extra: Partial<SchemaObject> = {},
): SchemaObject {
  return { type: 'select', name, label, options, clearable: false, ...extra }
}

function json(name: string, label: string, placeholder?: string, extra: Partial<SchemaObject> = {}): SchemaObject {
  return { type: 'json', name, label, placeholder, ...extra }
}

export function group(title: string, body: SchemaObject[], id?: string): SchemaObject {
  return {
    type: 'collapse',
    __editorId: panelGroupEditorId(title, id),
    title,
    body,
    collapsed: false,
    expandIconPosition: 'right',
  }
}

const ALIGN_OPTIONS: Option[] = [
  { label: '水平居左', value: 'left' },
  { label: '水平居右', value: 'right' },
]

const BORDER_OPTIONS: Option[] = [
  { label: '完整边框', value: 'full' },
  { label: '半边框', value: 'half' },
  { label: '无边框', value: 'none' },
]

const LEVEL_OPTIONS: Option[] = [
  { label: '默认', value: 'default' },
  { label: '主要', value: 'primary' },
  { label: '次要', value: 'secondary' },
  { label: '信息', value: 'info' },
  { label: '成功', value: 'success' },
  { label: '警告', value: 'warning' },
  { label: '危险', value: 'danger' },
]


/** 通用 FormItem「基本」分组：name / label / placeholder / description，按控件能力裁剪。 */
function formItemGroup(options: {
  placeholder?: string | false
  labelLabel?: string
  nameLabel?: string
  extra?: SchemaObject[]
  tail?: SchemaObject[]
} = {}): SchemaObject {
  const body: SchemaObject[] = [
    text('name', options.nameLabel || '字段名'),
    text('label', options.labelLabel || '标题'),
  ]
  if (typeof options.placeholder === 'string') {
    body.push(text('placeholder', '占位提示', { placeholder: options.placeholder }))
  }
  body.push(text('description', '描述说明'))
  if (options.extra) body.push(...options.extra)
  if (options.tail) body.push(...options.tail)
  return group('基本', body)
}

function formItemAppearance(): SchemaObject[] {
  return [
    group('基本样式', [
      text('className', 'CSS 类名'),
      text('style.width', '宽度', { placeholder: 'auto / 100% / 320px' }),
      text('style.height', '高度', { placeholder: 'auto / 240px' }),
      themeColorField('style.background', '背景'),
      themeColorField('style.color', '文字颜色'),
    ]),
  ]
}

function sentinelContractPropRef(name: string, extra: Partial<SchemaObject> = {}): SchemaObject {
  return contractPropRef(name, {
    pipeIn: sentinelPipeIn,
    pipeOut: sentinelPipeOut,
    customField: {
      type: 'input-text',
      pipeIn: sentinelPipeIn,
      pipeOut: sentinelPipeOut,
      __editorKeepEmptyString: true,
    },
    ...extra,
  })
}

function contractPropRef(name: string, extra: Partial<SchemaObject> = {}): SchemaObject {
  return { type: CONTRACT_PROPERTY_REF_TYPE, name, ...extra }
}

function inputTextAppearance(): SchemaObject[] {
  return [
    appearanceGroup('表单项', [
      themeBaseFieldsSchema({
        needState: false,
        fieldOrder: [],
        extra: [
          { type: 'switch', name: '__themeLabelHide', label: '隐藏标题', mode: 'horizontal' },
        ],
      }),
      contractPropRef('size', { clearable: true, placeholderKey: 'FormItem.property.size.placeholder' }),
      contractPropRef('mode'),
      contractPropRef('inline'),
      contractPropRef('horizontal'),
      contractPropRef('inputClassName'),
    ], { __editorTitleKey: 'FormItem.group.shell' }),
    appearanceGroup('标题样式', [
      contractPropRef('labelAlign', { placeholderKey: 'FormItem.property.labelAlign.placeholder' }),
      contractPropRef('labelWidth', { customField: { type: 'input-text' }, placeholder: '120px' }),
      contractPropRef('labelOverflow'),
      contractPropRef('labelClassName'),
    ], { visibleOn: 'this.label !== false', __editorTitleKey: 'FormItem.group.labelStyle' }),
    appearanceGroup('描述样式', [
      themeFontField('文字', 'themeCss.descriptionClassName.font:default'),
      sel('themeCss.descriptionClassName.margin-top:default', '上间距', THEME_SIZE_OPTIONS, { placeholder: '上间距' }),
      contractPropRef('descriptionClassName'),
    ], { visibleOn: 'this.description', __editorTitleKey: 'FormItem.group.descriptionStyle' }),
    { type: CONTRACT_STYLE_REF_TYPE, className: 'inputControlClassName' },
  ]
}

const FORM_ITEM_PANEL_TYPES = new Set([
  'input-text',
  'input-email',
  'input-password',
  'input-url',
  'textarea',
  'input-number',
  'select',
  'checkbox',
  'switch',
  'input-date',
  'input-date-range',
  'combo',
  'input-table',
  'transfer',
  'tree-select',
  'nested-select',
  'input-tree',
  'input-file',
  'input-image',
  'input-rating',
  'button-group-select',
  'input-city',
  'list-select',
])

const DISABLED_PANEL_TYPES = new Set([
  ...FORM_ITEM_PANEL_TYPES,
  'form',
  'button',
  'action',
  'dropdown-button',
  'collapse',
  'search-box',
  'fieldset',
])

const STATE_FIELD_NAMES = new Set(['visible', 'visibleOn', 'disabled'])
const visiblePipeIn = (value: unknown) => value !== false
const visiblePipeOut = (value: unknown) => (value ? undefined : false)

function stateGroup(type: string): SchemaObject {
  const body: SchemaObject[] = [
    sw('visible', '可见', {
      pipeIn: visiblePipeIn,
      pipeOut: visiblePipeOut,
    }),
    text('visibleOn', '条件', { placeholder: '表达式为真时显示' }),
  ]
  if (DISABLED_PANEL_TYPES.has(type)) body.push(sw('disabled', '禁用'))
  return group('状态', body)
}

export function commonStateGroup(type: string): SchemaObject {
  return stateGroup(type)
}

export function withCommonPropertyGroups(type: string, body: SchemaObject[]): SchemaObject[] {
  if (type === 'crud') return body
  return body.map((root) => {
    if (root.type !== 'tabs' || !Array.isArray(root.tabs)) return root
    return {
      ...root,
      tabs: (root.tabs as SchemaObject[]).map((tab) => {
        const isProperties = tab.__editorId
          ? tab.__editorId === 'properties'
          : tab.title === '属性'
        if (!isProperties || !Array.isArray(tab.body)) return tab
        const propBody = tab.body as SchemaObject[]
        if (propBody.some((node) => node?.__editorContractGroup === true)) {
          const seenIds = new Set<string>()
          const deduped = propBody.filter((node) => {
            const id = typeof node.__editorId === 'string' ? node.__editorId : ''
            if (!id) return true
            if (seenIds.has(id)) return false
            seenIds.add(id)
            return true
          })
          return { ...tab, body: deduped }
        }
        const namesToMove = new Set<string>(STATE_FIELD_NAMES)
        let requiredField: SchemaObject | undefined
        if (FORM_ITEM_PANEL_TYPES.has(type)) {
          namesToMove.add('required')
          requiredField = propBody
            .flatMap((node) => (Array.isArray(node.body) ? (node.body as SchemaObject[]) : [node]))
            .find((node) => node?.name === 'required')
        }
        const nextBody = propBody
          .filter((node) => {
            const id = typeof node.__editorId === 'string' ? node.__editorId : ''
            if (id === 'state' || id === 'validation') return false
            if (!id && (node.title === '状态' || node.title === '校验')) return false
            return true
          })
          .map((node) =>
            Array.isArray(node.body)
              ? { ...node, body: (node.body as SchemaObject[]).filter((field) => !namesToMove.has(String(field?.name || ''))) }
              : node,
          )
          .filter((node) => !Array.isArray(node.body) || (node.body as SchemaObject[]).length > 0)
        if (FORM_ITEM_PANEL_TYPES.has(type)) {
          const basicGroup = nextBody.find(
            (node) => (node.__editorId ? node.__editorId === 'basic' : node.title === '基本') && Array.isArray(node.body),
          )
          if (basicGroup) {
            const basicBody = (basicGroup.body as SchemaObject[]).filter(
              (field) => field?.name !== 'labelRemark' && field?.name !== 'remark',
            )
            const anchorIndex = basicBody.findIndex((field) =>
              field?.name === 'placeholder' || field?.name === 'description',
            )
            const hints = [
              remarkField('labelRemark', '标题提示'),
              remarkField('remark', '控件提示'),
            ]
            basicGroup.body = anchorIndex >= 0
              ? [...basicBody.slice(0, anchorIndex), ...hints, ...basicBody.slice(anchorIndex)]
              : [...basicBody, ...hints]
          }
        }
        nextBody.push(stateGroup(type))
        if (FORM_ITEM_PANEL_TYPES.has(type)) {
          const validationFields: SchemaObject[] = []
          if (type !== 'switch') validationFields.push(requiredField || sw('required', '必填'))
          validationFields.push(
            text('validateApi', '接口校验', { placeholder: 'http:// 或 API 配置' }),
            sw('validateOnChange', '值变化时校验'),
          )
          nextBody.push(group('校验', validationFields))
        }
        return { ...tab, body: nextBody }
      }),
    }
  })
}

function optionsListField(): SchemaObject {
  return listItemsField('options', '选项', {
    addText: '添加选项',
    itemDefaults: { label: '选项', value: '1' },
    fields: [
      { key: 'label', label: '标签' },
      { key: 'value', label: '值' },
    ],
  })
}

function columnsListField(forInputTable = false, prefix?: string): SchemaObject {
  return listItemsField('columns', '列配置', {
    addText: '添加列',
    itemDefaults: forInputTable
      ? { type: 'input-text', name: 'field', label: '列名' }
      : { name: 'field', label: '列名' },
    fields: prefix
      ? tableColumnsEditorFields(prefix)
      : [
          { key: 'label', label: '列名' },
          { key: 'name', label: '字段' },
        ],
    showMove: true,
  })
}

function tableColumnsField(prefix: string): SchemaObject {
  return {
    ...columnsListField(false, prefix),
    __editorLabelKey: `${prefix}.property.columns`,
  }
}

function buttonsListField(): SchemaObject {
  return listItemsField('buttons', '按钮列表', {
    addText: '添加按钮',
    itemDefaults: { type: 'button', label: '按钮' },
    fields: [{ key: 'label', label: '按钮文案' }],
  })
}

function appearanceBody(extraGroups: SchemaObject[] = []): SchemaObject[] {
  return [...formItemAppearance(), ...extraGroups]
}

function eventTab(): SchemaObject {
  return {
    __editorId: 'events',
    title: '事件',
    body: [group('事件动作', [{ type: 'event-editor', name: 'onEvent', label: '事件配置' }])],
  }
}

function panelBody(properties: SchemaObject[], appearance?: SchemaObject[]): SchemaObject[] {
  return [
    {
      type: 'tabs',
      tabsMode: 'line',
      tabs: [
        { __editorId: 'properties', title: '属性', body: properties },
        { __editorId: 'appearance', title: '外观', body: appearance || appearanceBody() },
        eventTab(),
      ],
    },
  ]
}

const numericStringOut = (value: unknown) =>
  value === '' || value == null || (typeof value === 'number' && !Number.isFinite(value)) || Number.isNaN(Number(value))
    ? value
    : Number(value)

const numericOrFalseOut = (value: unknown) => (value === 'false' ? false : numericStringOut(value))

const persistDataPipeIn = (value: unknown) => !!value
const persistDataPipeOut = (value: unknown, oldValue: unknown, data?: SchemaObject) => {
  if (!value) return undefined
  const model = data && typeof data === 'object'
    ? data
    : oldValue && typeof oldValue === 'object'
      ? (oldValue as SchemaObject)
      : {}
  const previous = typeof oldValue === 'string' ? oldValue : model.persistData
  return typeof previous === 'string' && previous
    ? previous
    : `vamis-editor-form-${String(model.name || 'default')}`
}

/** Form 专用面板：按 Amis Form 属性 / 外观 / 事件分组，覆盖 Vamis 运行时已消费的字段。 */
function labelOverflowPipeIn(value: unknown): unknown {
  return value === undefined || value === null || value === '' ? 'default' : value
}

function formPanelBodyBase(): SchemaObject[] {
  const apiRef = (name: string) =>
    contractPropRef(name, { customField: { type: 'api-config-control', panelCustomControl: true, placeholder: 'http://' } })
  const panelVisibleOn = 'this.wrapWithPanel !== false'
  return panelBody(
    [
      {
        ...group('数据源', [
          apiRef('initApi'),
          apiRef('api'),
          apiRef('initAsyncApi'),
          apiRef('asyncApi'),
        ], 'data-source'),
        __editorTitleKey: 'Form.group.dataSource',
      },
      {
        ...group('基本', [
          contractPropRef('title'),
          contractPropRef('name'),
          contractPropRef('body'),
          contractPropRef('actions'),
          contractPropRef('data'),
          contractPropRef('inheritData'),
          contractPropRef('canAccessSuperData'),
          contractPropRef('autoFocus'),
          contractPropRef('static'),
          contractPropRef('staticOn'),
          contractPropRef('lazyLoad'),
          contractPropRef('persistData', { pipeIn: persistDataPipeIn, pipeOut: persistDataPipeOut }),
          contractPropRef('persistDataKeys', {
            customField: { type: 'json', placeholder: '["field1","field2"]' },
            hiddenOn: '!persistData',
          }),
          contractPropRef('clearPersistDataAfterSubmit'),
        ], 'form-basic'),
        __editorTitleKey: 'Form.group.basic',
      },
      {
        ...group('提交设置', [
          contractPropRef('submitText', { placeholder: '提交' }),
          contractPropRef('submitOnChange'),
          contractPropRef('submitOnInit'),
          contractPropRef('reset'),
          contractPropRef('resetAfterSubmit'),
          contractPropRef('preventEnterSubmit'),
          contractPropRef('closeDialogOnSubmit'),
          contractPropRef('trimValues'),
          contractPropRef('redirect'),
          contractPropRef('reload'),
          contractPropRef('target'),
          contractPropRef('promptPageLeave'),
          contractPropRef('promptPageLeaveMessage'),
          contractPropRef('messages'),
        ], 'form-submit'),
        __editorTitleKey: 'Form.group.submit',
      },
      {
        ...group('组合校验', [
          contractPropRef('rules', {
            customField: { type: 'json', placeholder: '[{"rule":"valids.required","message":"..."}]' },
          }),
          contractPropRef('onValidate'),
          contractPropRef('validateOnChange'),
        ], 'form-rules'),
        __editorTitleKey: 'Form.group.validation',
      },
      {
        ...group('高级', [
          contractPropRef('debug'),
          contractPropRef('debugConfig'),
          contractPropRef('initFetch'),
          contractPropRef('initFetchOn'),
          contractPropRef('interval'),
          contractPropRef('silentPolling'),
          contractPropRef('stopAutoRefreshWhen'),
          contractPropRef('checkInterval'),
          contractPropRef('initCheckInterval'),
          contractPropRef('finishedField'),
          contractPropRef('initFinishedField'),
        ], 'form-advanced'),
        __editorTitleKey: 'Form.group.advanced',
      },
    ],
    [
      {
        ...appearanceGroup('布局', [
          contractPropRef('mode', { clearable: true }),
          contractPropRef('columnCount'),
          contractPropRef('wrapWithPanel'),
          contractPropRef('affixFooter', { visibleOn: panelVisibleOn }),
          contractPropRef('labelAlign'),
          contractPropRef('labelWidth', {
            customField: { type: 'input-text' },
            hiddenOn: 'this.mode === "normal" || this.labelAlign === "top"',
          }),
          contractPropRef('labelOverflow', {
            pipeIn: labelOverflowPipeIn,
            control: 'button-group-select',
            size: 'xs',
          }),
          contractPropRef('horizontal'),
          contractPropRef('wrapperComponent'),
        ]),
        __editorTitleKey: 'Form.group.layout',
      },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'panelClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'formControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'headerControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'headerTitleControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'bodyControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'actionsControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'itemClassName' },
      {
        ...group('CSS 类名', [
          text('className', '外层 CSS 类名'),
          contractPropRef('panelClassName', { visibleOn: panelVisibleOn }),
          contractPropRef('headerClassName', { visibleOn: panelVisibleOn }),
          contractPropRef('titleClassName'),
          contractPropRef('bodyClassName', { visibleOn: panelVisibleOn }),
          contractPropRef('footerWrapClassName'),
          contractPropRef('actionsClassName', { visibleOn: panelVisibleOn }),
        ], 'form-css-classes'),
        __editorTitleKey: 'Form.group.cssClasses',
        collapsed: true,
      },
    ],
  )
}

const perPageAvailableIn = (value: unknown) => (Array.isArray(value) ? value.join(',') : value ?? '')

function perPageAvailableOut(value: unknown): unknown {
  if (Array.isArray(value)) return value
  if (typeof value !== 'string' || !value.trim()) return undefined
  const list = value
    .split(/[,，\s]+/)
    .map((item) => Number(item))
    .filter((item) => Number.isFinite(item) && item > 0)
  return list.length ? list : undefined
}

export function formPanelBody(): SchemaObject[] {
  return buildPanelBody('form')!
}

/** CRUD 专用面板：对齐 Amis 顶层 常规 / 接口 / 外观 / 事件 / 其他 五个页签。 */
function crudPanelBodyBase(): SchemaObject[] {
  const jsonRef = (name: string) => contractPropRef(name, { customField: { type: 'json' } })
  const apiRef = (name: string, placeholder = 'http://') =>
    contractPropRef(name, {
      customField: { type: 'api-config-control', panelCustomControl: true, placeholder },
    })
  const crudGroup = (
    title: string,
    id: string,
    titleKey: string,
    body: SchemaObject[],
  ): SchemaObject => ({
    ...group(title, body, id),
    __editorTitleKey: titleKey,
  })
  return [
    {
      type: 'tabs',
      tabsMode: 'line',
      tabs: [
        {
          __editorId: 'general',
          title: '常规',
          body: [
            crudGroup('Common settings', 'crud-general-basic', 'CRUD.group.basic', [
              contractPropRef('title'),
              columnsListField(false, 'CRUD'),
              jsonRef('filter'),
              sentinelContractPropRef('filterTogglable'),
              contractPropRef('filterDefaultVisible'),
              contractPropRef('selectable'),
              contractPropRef('multiple', { hiddenOn: '!selectable' }),
              contractPropRef('checkOnItemClick'),
              contractPropRef('checkAll'),
              contractPropRef('hideCheckToggler'),
              contractPropRef('itemClassName'),
              contractPropRef('syncLocation'),
              contractPropRef('primaryField'),
              contractPropRef('keepItemSelectionOnPageChange'),
              contractPropRef('strictMode'),
              contractPropRef('maxTagCount'),
              jsonRef('overflowTagPopover'),
              contractPropRef('popOverContainerSelector'),
              contractPropRef('childrenColumnName'),
              jsonRef('expandConfig'),
              contractPropRef('name'),
            ]),
            crudGroup('Batch actions', 'crud-general-batch', 'CRUD.group.batch', [
              jsonRef('bulkActions'),
              jsonRef('itemAction'),
            ]),
          ],
        },
        {
          __editorId: 'api',
          title: '接口',
          body: [
            crudGroup('API configuration', 'crud-api-config', 'CRUD.group.api.config', [
              apiRef('api', '数据拉取接口'),
              contractPropRef('source', { placeholder: '${items} 或变量名' }),
              apiRef('quickSaveApi'),
              apiRef('quickSaveItemApi'),
              contractPropRef('saveImmediately'),
              contractPropRef('hideQuickSaveBtn'),
              contractPropRef('reload'),
              jsonRef('messages'),
              jsonRef('loadingConfig'),
            ]),
            crudGroup('Fetch & pagination', 'crud-api-fetch', 'CRUD.group.api.fetch', [
              contractPropRef('loadDataOnce'),
              contractPropRef('loadDataOnceFetchOnFilter'),
              contractPropRef('matchFunc'),
              contractPropRef('perPage'),
              contractPropRef('perPageAvailable', {
                placeholder: '10,20,50',
                pipeIn: perPageAvailableIn,
                pipeOut: perPageAvailableOut,
                customField: { type: 'input-text', __editorKeepEmptyString: true },
              }),
              jsonRef('loadMoreProps'),
              contractPropRef('dataAppendTo'),
            ]),
          ],
        },
        {
          __editorId: 'appearance',
          title: '外观',
          body: [
            crudGroup('List', 'crud-appearance-list', 'CRUD.group.list', [
              contractPropRef('mode'),
              jsonRef('card'),
              jsonRef('listItem'),
              contractPropRef('alwaysShowPagination'),
              sentinelContractPropRef('columnsTogglable'),
            ]),
            crudGroup('Toolbar', 'crud-appearance-toolbar', 'CRUD.group.toolbar', [
              jsonRef('headerToolbar'),
              jsonRef('footerToolbar'),
              contractPropRef('headerToolbarClassName'),
              contractPropRef('footerToolbarClassName'),
            ]),
            crudGroup('Region styles', 'crud-appearance-classes', 'CRUD.group.classes', [
              contractPropRef('headingClassName'),
              contractPropRef('tableClassName'),
              contractPropRef('headerClassName'),
              contractPropRef('footerClassName'),
              contractPropRef('toolbarClassName'),
            ]),
            ...appearanceBody(),
          ],
        },
        eventTab(),
        {
          __editorId: 'other',
          title: '其他',
          body: [
            stateGroup('crud'),
            crudGroup('Data mapping', 'crud-other-data', 'CRUD.group.data', [
              contractPropRef('labelField'),
              contractPropRef('valueField'),
            ]),
          ],
        },
      ],
    },
  ]
}

const GROUP_TITLE_BASIC = '基本'
const GROUP_TITLE_STATE = '状态'
const GROUP_TITLE_VALIDATION = '校验'

function managedContractGroup(title: string, body: SchemaObject[], id: string, titleKey?: string): SchemaObject {
  return { ...group(title, body, id), __editorContractGroup: true, ...(titleKey ? { __editorTitleKey: titleKey } : {}) }
}

function contractTitleGroup(title: string, body: SchemaObject[], id: string, titleKey: string): SchemaObject {
  return { ...group(title, body, id), __editorTitleKey: titleKey }
}

function formItemValidationContractRefs(): SchemaObject[] {
  return [
    contractPropRef('required'),
    contractPropRef('requiredOn'),
    contractPropRef('validateApi', { customField: { type: 'api-config-control', panelCustomControl: true } }),
    contractPropRef('validateOnChange'),
    contractPropRef('validations'),
    contractPropRef('validationErrors'),
    contractPropRef('autoFill'),
    contractPropRef('submitOnChange'),
    contractPropRef('clearValueOnHidden'),
  ]
}

function formItemStateContractRefs(): SchemaObject[] {
  return [
    contractPropRef('visible'),
    contractPropRef('visibleOn', { placeholderKey: 'FormItem.property.visibleOn.placeholder' }),
    contractPropRef('disabled'),
    contractPropRef('disabledOn'),
    contractPropRef('static'),
    contractPropRef('staticOn'),
  ]
}

function formItemBasicContractRefs(placeholder: SchemaObject | null): SchemaObject[] {
  return [
    contractPropRef('name'),
    contractPropRef('label'),
    contractPropRef('labelRemark', { customField: { type: 'remark-switch-control', panelCustomControl: true } }),
    contractPropRef('remark', { customField: { type: 'remark-switch-control', panelCustomControl: true } }),
    ...(placeholder ? [placeholder] : []),
    contractPropRef('description'),
  ]
}

function inputTextPanel(extraInputFields: SchemaObject[] = []): SchemaObject[] {
  return panelBody(
    [
      group(GROUP_TITLE_BASIC, [
        ...formItemBasicContractRefs(
          contractPropRef('placeholder', { placeholderKey: 'InputText.property.placeholder.hint' }),
        ),
        contractPropRef('readOnly'),
      ], 'basic'),
      group('输入设置', [
        contractPropRef('value'),
        contractPropRef('prefix'),
        contractPropRef('suffix'),
        contractPropRef('clearable'),
        contractPropRef('trimContents'),
        contractPropRef('clearValueOnEmpty'),
        contractPropRef('resetValue'),
        ...extraInputFields,
        contractPropRef('addOn', {
          customField: { type: 'input-text', __editorKeepEmptyString: true },
        }),
        contractPropRef('options'),
        contractPropRef('source'),
        contractPropRef('autoComplete'),
        contractPropRef('multiple'),
        contractPropRef('creatable'),
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter', { placeholder: ',' }),
        contractPropRef('labelField', { placeholder: 'label' }),
        contractPropRef('valueField', { placeholder: 'value' }),
        contractPropRef('transform'),
        contractPropRef('loadingConfig'),
      ]),
      group('长度与样式', [
        contractPropRef('maxLength'),
        contractPropRef('minLength'),
        contractPropRef('showCounter'),
        contractPropRef('borderMode'),
        contractPropRef('nativeAutoComplete'),
      ]),
      managedContractGroup(GROUP_TITLE_STATE, [
        ...formItemStateContractRefs(),
        contractPropRef('staticSchema'),
        contractPropRef('staticPlaceholder'),
        contractPropRef('staticClassName'),
        contractPropRef('staticLabelClassName'),
        contractPropRef('staticInputClassName'),
      ], 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    inputTextAppearance(),
  )
}

function buildFormItemPanel(): SchemaObject[] {
  return panelBody(
    [
      group(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildOptionsPanel(): SchemaObject[] {
  return panelBody(
    [
      contractTitleGroup('选项数据', [
        contractPropRef('options'),
        contractPropRef('source'),
        contractPropRef('autoComplete'),
        contractPropRef('labelField', { placeholder: 'label' }),
        contractPropRef('valueField', { placeholder: 'value' }),
      ], 'options-source', 'Options.group.source'),
      contractTitleGroup('值序列化', [
        contractPropRef('multiple'),
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter', { placeholder: ',' }),
        contractPropRef('creatable'),
        contractPropRef('clearable'),
      ], 'options-value', 'Options.group.value'),
      contractTitleGroup('搜索与选择', [
        contractPropRef('searchable'),
        contractPropRef('searchApi'),
        contractPropRef('filterOption'),
        contractPropRef('selectFirst'),
        contractPropRef('checkAll'),
        contractPropRef('checkAllBySearch'),
        contractPropRef('hideSelected'),
      ], 'options-search', 'Options.group.search'),
    ],
    [],
  )
}

function buildControlPanel(): SchemaObject[] {
  return panelBody(
    [
      group(GROUP_TITLE_BASIC, formItemBasicContractRefs(null), 'basic'),
      { ...group('包裹内容', [contractPropRef('body'), contractPropRef('control')]), __editorTitleKey: 'Control.group.body' },
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

export function crudPanelBody(): SchemaObject[] {
  return buildPanelBody('crud')!
}

function buildInputTextPanel(): SchemaObject[] {
  return inputTextPanel()
}

function buildTextareaPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'textarea-basic', 'Textarea.group.basic'),
      managedContractGroup('输入设置', [
        contractPropRef('value'),
        contractPropRef('readOnly'),
        contractPropRef('trimContents'),
        contractPropRef('clearable'),
        contractPropRef('resetValue'),
        contractPropRef('showCounter'),
        contractPropRef('maxLength'),
        contractPropRef('minLength'),
        contractPropRef('borderMode', { clearable: true }),
      ], 'textarea-input', 'Textarea.group.input'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildEditorPanel(): SchemaObject[] {
  const intellisenseIn = (value: unknown) =>
    value === true ? 'true' : value === false ? 'false' : value ?? ''
  const intellisenseOut = (value: unknown) => {
    const text = typeof value === 'string' ? value.trim() : ''
    if (!text) return undefined
    if (text === 'true') return true
    if (text === 'false') return false
    return text
  }
  const intellisenseRef = contractPropRef('intellisense', {
    pipeIn: intellisenseIn,
    pipeOut: intellisenseOut,
    customField: {
      type: 'input-text',
      placeholder: 'true / false / schema',
      pipeIn: intellisenseIn,
      pipeOut: intellisenseOut,
    },
  })
  return panelBody(
    [
      managedContractGroup(
        GROUP_TITLE_BASIC,
        formItemBasicContractRefs(contractPropRef('placeholder')),
        'editor-basic',
        'Editor.group.basic',
      ),
      managedContractGroup(
        'Language and content',
        [
          contractPropRef('language'),
          contractPropRef('value'),
          contractPropRef('editorTheme', { clearable: true }),
          contractPropRef('size', { clearable: true }),
        ],
        'editor-content',
        'Editor.group.content',
      ),
      managedContractGroup(
        'Editing behavior',
        [
          contractPropRef('allowFullscreen'),
          contractPropRef('hideButtons'),
          intellisenseRef,
          contractPropRef('editorDidMount'),
          contractPropRef('resetValue'),
        ],
        'editor-behavior',
        'Editor.group.behavior',
      ),
      managedContractGroup(
        'Monaco options',
        [contractPropRef('options', { customField: { type: 'json' } })],
        'editor-options',
        'Editor.group.options',
      ),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'editor-state', 'Editor.group.state'),
      managedContractGroup(
        GROUP_TITLE_VALIDATION,
        formItemValidationContractRefs(),
        'editor-validation',
        'Editor.group.validation',
      ),
    ],
    appearanceBody(),
  )
}

function buildDiffEditorPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(
        GROUP_TITLE_BASIC,
        formItemBasicContractRefs(null),
        'diff-editor-basic',
        'DiffEditor.group.basic',
      ),
      managedContractGroup(
        'Content and display',
        [
          contractPropRef('diffValue'),
          contractPropRef('language'),
          contractPropRef('value'),
          contractPropRef('editorTheme', { clearable: true }),
          contractPropRef('size', { clearable: true }),
          contractPropRef('resetValue'),
        ],
        'diff-editor-content',
        'DiffEditor.group.content',
      ),
      managedContractGroup(
        'Monaco options',
        [contractPropRef('options', { customField: { type: 'json' } })],
        'diff-editor-options',
        'DiffEditor.group.options',
      ),
      managedContractGroup(
        GROUP_TITLE_STATE,
        formItemStateContractRefs(),
        'diff-editor-state',
        'DiffEditor.group.state',
      ),
      managedContractGroup(
        GROUP_TITLE_VALIDATION,
        formItemValidationContractRefs(),
        'diff-editor-validation',
        'DiffEditor.group.validation',
      ),
    ],
    appearanceBody(),
  )
}

function buildInputRichTextPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(
        GROUP_TITLE_BASIC,
        formItemBasicContractRefs(contractPropRef('placeholder')),
        'input-rich-text-basic',
        'InputRichText.group.basic',
      ),
      managedContractGroup(
        'Content',
        [contractPropRef('value'), contractPropRef('readOnly')],
        'input-rich-text-content',
        'InputRichText.group.content',
      ),
      managedContractGroup(
        'Editor',
        [
          contractPropRef('vendor', { clearable: true }),
          contractPropRef('borderMode', { clearable: true }),
          contractPropRef('fileField'),
          contractPropRef('options', { customField: { type: 'json' } }),
          contractPropRef('buttons', { customField: { type: 'json' } }),
        ],
        'input-rich-text-editor',
        'InputRichText.group.editor',
      ),
      managedContractGroup(
        'Upload',
        [
          apiConfigContractPropRef('receiver'),
          apiConfigContractPropRef('videoReceiver'),
          apiConfigContractPropRef('fileReceiver'),
        ],
        'input-rich-text-upload',
        'InputRichText.group.upload',
      ),
      managedContractGroup(
        GROUP_TITLE_STATE,
        formItemStateContractRefs(),
        'input-rich-text-state',
        'InputRichText.group.state',
      ),
      managedContractGroup(
        GROUP_TITLE_VALIDATION,
        formItemValidationContractRefs(),
        'input-rich-text-validation',
        'InputRichText.group.validation',
      ),
    ],
    appearanceBody(),
  )
}

function buildInputNumberPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'number-basic', 'InputNumber.group.basic'),
      managedContractGroup('数值与精度', [
        grid2dUnionRef('min'),
        grid2dUnionRef('max'),
        grid2dUnionRef('step'),
        grid2dUnionRef('precision'),
        grid2dUnionRef('value'),
        grid2dUnionRef('resetValue'),
      ], 'number-range', 'InputNumber.group.range'),
      managedContractGroup('格式与单位', [
        contractPropRef('prefix'),
        contractPropRef('suffix'),
        contractPropRef('big'),
        contractPropRef('showAsPercent'),
        contractPropRef('unitOptions'),
        contractPropRef('displayMode', { clearable: true }),
        contractPropRef('borderMode', { clearable: true }),
      ], 'number-format', 'InputNumber.group.format'),
      managedContractGroup('步进与输入行为', [
        contractPropRef('showSteps'),
        contractPropRef('keyboard'),
        contractPropRef('clearValueOnEmpty'),
        contractPropRef('readOnly'),
      ], 'number-behavior', 'InputNumber.group.behavior'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function apiConfigContractPropRef(name: string): SchemaObject {
  return contractPropRef(name, {
    customField: { type: 'api-config-control', panelCustomControl: true },
  })
}

function matrixItemsField(name: string, labelKey: string): SchemaObject {
  return {
    ...listItemsField(name, '', {
      itemDefaults: { label: '' },
      fields: [{ key: 'label', label: '' }],
      showHeader: false,
    }),
    __editorLabelKey: labelKey,
  }
}

function buildMatrixCheckboxesPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(null), 'basic', 'MatrixCheckboxes.group.basic'),
      managedContractGroup('', [
        matrixItemsField('columns', 'MatrixCheckboxes.property.columns'),
        matrixItemsField('rows', 'MatrixCheckboxes.property.rows'),
        apiConfigContractPropRef('source'),
        contractPropRef('rowLabel'),
      ], 'matrix-data', 'MatrixCheckboxes.group.matrix'),
      managedContractGroup('', [
        contractPropRef('multiple'),
        contractPropRef('singleSelectMode', { clearable: true }),
        contractPropRef('xCheckAll'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'matrix-selection', 'MatrixCheckboxes.group.selection'),
      managedContractGroup('', [
        contractPropRef('textAlign', { clearable: true }),
        contractPropRef('mode', { clearable: true }),
        contractPropRef('size', { clearable: true }),
        contractPropRef('inline'),
        contractPropRef('labelAlign', { clearable: true }),
        contractPropRef('labelWidth'),
        contractPropRef('horizontal'),
        contractPropRef('labelOverflow'),
        contractPropRef('labelClassName'),
        contractPropRef('inputClassName'),
        contractPropRef('descriptionClassName'),
        contractPropRef('staticSchema'),
        contractPropRef('staticPlaceholder'),
        contractPropRef('staticClassName'),
        contractPropRef('staticLabelClassName'),
        contractPropRef('staticInputClassName'),
      ], 'matrix-layout', 'MatrixCheckboxes.group.layout'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'MatrixCheckboxes.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'MatrixCheckboxes.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildInputTagPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'InputTag.group.basic'),
      managedContractGroup('', [
        { ...optionsListField(), __editorLabelKey: 'Options.property.options' },
        contractPropRef('source'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
      ], 'input-tag-options', 'InputTag.group.options'),
      managedContractGroup('', [
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        contractPropRef('clearable'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'input-tag-value', 'InputTag.group.value'),
      managedContractGroup('', [
        contractPropRef('max'),
        contractPropRef('maxTagLength'),
        contractPropRef('maxTagCount'),
        contractPropRef('dropdown'),
        contractPropRef('separator'),
        sentinelContractPropRef('optionsTip'),
      ], 'input-tag-rules', 'InputTag.group.rules'),
      managedContractGroup('', [
        contractPropRef('mode', { clearable: true }),
        contractPropRef('size', { clearable: true }),
        contractPropRef('inline'),
        contractPropRef('labelAlign', { clearable: true }),
        contractPropRef('labelWidth'),
        contractPropRef('horizontal'),
        contractPropRef('labelOverflow'),
        contractPropRef('labelClassName'),
        contractPropRef('inputClassName'),
        contractPropRef('descriptionClassName'),
        contractPropRef('staticSchema'),
        contractPropRef('staticPlaceholder'),
        contractPropRef('staticClassName'),
        contractPropRef('staticLabelClassName'),
        contractPropRef('staticInputClassName'),
      ], 'input-tag-layout', 'InputTag.group.layout'),
      managedContractGroup(GROUP_TITLE_STATE, [...formItemStateContractRefs(), contractPropRef('readOnly')], 'state', 'InputTag.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'InputTag.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildChartRadiosPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(null), 'basic', 'ChartRadios.group.basic'),
      managedContractGroup('', [
        { ...optionsListField(), __editorLabelKey: 'Options.property.options' },
        contractPropRef('source'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
      ], 'chart-radios-options', 'ChartRadios.group.options'),
      managedContractGroup('', [
        contractPropRef('clearable'),
        contractPropRef('selectFirst'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'chart-radios-behavior', 'ChartRadios.group.behavior'),
      managedContractGroup('', [
        contractPropRef('chartValueField'),
        contractPropRef('config'),
      ], 'chart-radios-chart', 'ChartRadios.group.chart'),
      managedContractGroup('', [
        contractPropRef('mode', { clearable: true }),
        contractPropRef('size', { clearable: true }),
        contractPropRef('inline'),
        contractPropRef('labelAlign', { clearable: true }),
        contractPropRef('labelWidth'),
        contractPropRef('horizontal'),
        contractPropRef('labelOverflow'),
        contractPropRef('labelClassName'),
        contractPropRef('inputClassName'),
        contractPropRef('descriptionClassName'),
        contractPropRef('staticSchema'),
        contractPropRef('staticPlaceholder'),
        contractPropRef('staticClassName'),
        contractPropRef('staticLabelClassName'),
        contractPropRef('staticInputClassName'),
      ], 'chart-radios-layout', 'ChartRadios.group.layout'),
      managedContractGroup(GROUP_TITLE_STATE, [...formItemStateContractRefs(), contractPropRef('readOnly')], 'state', 'ChartRadios.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'ChartRadios.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildRadiosPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(null), 'basic', 'Radios.group.basic'),
      managedContractGroup('', [
        { ...optionsListField(), __editorLabelKey: 'Options.property.options' },
        contractPropRef('source'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
      ], 'radios-options', 'Radios.group.options'),
      managedContractGroup('', [
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('selectFirst'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'radios-behavior', 'Radios.group.behavior'),
      managedContractGroup('', [
        contractPropRef('columnsCount'),
        contractPropRef('optionType', { clearable: true }),
        contractPropRef('itemClassName'),
        contractPropRef('mode', { clearable: true }),
        contractPropRef('size', { clearable: true }),
        contractPropRef('inline'),
        contractPropRef('labelAlign', { clearable: true }),
        contractPropRef('labelWidth'),
        contractPropRef('horizontal'),
        contractPropRef('labelOverflow'),
        contractPropRef('labelClassName'),
        contractPropRef('inputClassName'),
        contractPropRef('descriptionClassName'),
        contractPropRef('staticSchema'),
        contractPropRef('staticPlaceholder'),
        contractPropRef('staticClassName'),
        contractPropRef('staticLabelClassName'),
        contractPropRef('staticInputClassName'),
      ], 'radios-layout', 'Radios.group.layout'),
      managedContractGroup(GROUP_TITLE_STATE, [
        ...formItemStateContractRefs(),
        contractPropRef('readOnly'),
        contractPropRef('readOnlyOn'),
      ], 'state', 'Radios.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'Radios.group.validation'),
    ],
    [
      { type: CONTRACT_STYLE_REF_TYPE, className: 'radiosControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'radiosClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'radiosCheckedInnerClassName' },
      ...appearanceBody(),
    ],
  )
}

function buildCheckboxesPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(null), 'basic', 'Checkboxes.group.basic'),
      managedContractGroup('', [
        { ...optionsListField(), __editorLabelKey: 'Options.property.options' },
        contractPropRef('source'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
        apiConfigContractPropRef('addApi'),
        contractPropRef('addControls'),
      ], 'checkboxes-options', 'Checkboxes.group.options'),
      managedContractGroup('', [
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        contractPropRef('selectFirst'),
        contractPropRef('creatable'),
        contractPropRef('checkAll'),
        contractPropRef('checkAllText'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'checkboxes-behavior', 'Checkboxes.group.behavior'),
      managedContractGroup('', [
        contractPropRef('columnsCount'),
        contractPropRef('optionType', { clearable: true }),
        contractPropRef('itemClassName'),
        contractPropRef('menuTpl'),
        contractPropRef('mode', { clearable: true }),
        contractPropRef('size', { clearable: true }),
        contractPropRef('inline'),
        contractPropRef('labelAlign', { clearable: true }),
        contractPropRef('labelWidth'),
        contractPropRef('horizontal'),
        contractPropRef('labelOverflow'),
        contractPropRef('labelClassName'),
        contractPropRef('inputClassName'),
        contractPropRef('descriptionClassName'),
        contractPropRef('staticSchema'),
        contractPropRef('staticPlaceholder'),
        contractPropRef('staticClassName'),
        contractPropRef('staticLabelClassName'),
        contractPropRef('staticInputClassName'),
      ], 'checkboxes-layout', 'Checkboxes.group.layout'),
      managedContractGroup(GROUP_TITLE_STATE, [
        ...formItemStateContractRefs(),
        contractPropRef('readOnly'),
        contractPropRef('readOnlyOn'),
      ], 'state', 'Checkboxes.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'Checkboxes.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildSelectPanel(): SchemaObject[] {
  const optLabel = { ...optionsListField(), __editorLabelKey: 'Options.property.options' }
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'Select.group.basic'),
      managedContractGroup('', [
        optLabel,
        contractPropRef('source'),
        contractPropRef('autoComplete'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
        contractPropRef('initFetch'),
        contractPropRef('initFetchOn'),
        contractPropRef('clearValueOnSourceChange'),
      ], 'select-options', 'Select.group.optionData'),
      managedContractGroup('', [
        contractPropRef('multiple'),
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        contractPropRef('clearable'),
        contractPropRef('creatable'),
        contractPropRef('selectFirst'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
        contractPropRef('unique'),
        contractPropRef('defaultCheckAll'),
      ], 'select-selection', 'Select.group.selection'),
      managedContractGroup('', [
        contractPropRef('searchable'),
        contractPropRef('searchApi'),
        contractPropRef('filterOption'),
        contractPropRef('checkAll'),
        contractPropRef('checkAllBySearch'),
        contractPropRef('checkAllLabel'),
        contractPropRef('hideSelected'),
        contractPropRef('noResultsText'),
        contractPropRef('searchPlaceholder'),
      ], 'select-search', 'Select.group.search'),
      managedContractGroup('', [
        contractPropRef('maxTagCount'),
        contractPropRef('valuesNoWrap'),
        contractPropRef('menuTpl'),
        contractPropRef('overflowTagPopover'),
        contractPropRef('optionClassName'),
        contractPropRef('mobileClassName'),
        contractPropRef('virtualThreshold'),
        contractPropRef('itemHeight'),
      ], 'select-display', 'Select.group.display'),
      managedContractGroup('', [
        contractPropRef('selectMode', { clearable: true }),
        contractPropRef('searchResultMode', { clearable: true }),
        contractPropRef('searchResultColumns'),
        contractPropRef('columns'),
      ], 'select-modes', 'Select.group.modes'),
      managedContractGroup('', [
        contractPropRef('mode', { clearable: true }),
        contractPropRef('size', { clearable: true }),
        contractPropRef('inline'),
        contractPropRef('labelAlign', { clearable: true }),
        contractPropRef('labelWidth'),
        contractPropRef('horizontal'),
        contractPropRef('labelOverflow'),
        contractPropRef('labelClassName'),
        contractPropRef('inputClassName'),
        contractPropRef('descriptionClassName'),
        contractPropRef('staticSchema'),
        contractPropRef('staticPlaceholder'),
        contractPropRef('staticClassName'),
        contractPropRef('staticLabelClassName'),
        contractPropRef('staticInputClassName'),
      ], 'select-layout', 'Select.group.layout'),
      managedContractGroup('', [
        contractPropRef('overlay'),
        contractPropRef('popOverContainerSelector'),
        contractPropRef('mobileUI'),
        contractPropRef('loading'),
        contractPropRef('loadingConfig'),
      ], 'select-overlay', 'Select.group.overlay'),
      managedContractGroup('', [
        contractPropRef('editable'),
        contractPropRef('removable'),
        contractPropRef('createBtnLabel'),
        contractPropRef('optionLabel'),
        apiConfigContractPropRef('addApi'),
        contractPropRef('addControls'),
        contractPropRef('addDialog'),
        apiConfigContractPropRef('editApi'),
        contractPropRef('editControls'),
        contractPropRef('editDialog'),
        apiConfigContractPropRef('editInitApi'),
        apiConfigContractPropRef('deleteApi'),
        contractPropRef('deleteConfirmText'),
      ], 'select-cud', 'Select.group.cud'),
      managedContractGroup('', [
        apiConfigContractPropRef('deferApi'),
        contractPropRef('deferField'),
        contractPropRef('onlyChildren'),
        contractPropRef('autoCheckChildren'),
        contractPropRef('initiallyOpen'),
        contractPropRef('unfoldedLevel'),
        contractPropRef('itemActions'),
      ], 'select-tree', 'Select.group.tree'),
      managedContractGroup('', [
        contractPropRef('leftOptions'),
        sentinelContractPropRef('leftDefaultValue'),
        contractPropRef('leftMode', { clearable: true }),
        contractPropRef('rightMode', { clearable: true }),
      ], 'select-associated', 'Select.group.associated'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'Select.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'Select.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildStaticPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'static-basic', 'Static.group.basic'),
      managedContractGroup('展示内容', [
        sentinelContractPropRef('value'),
        contractPropRef('tpl'),
        contractPropRef('borderMode', { clearable: true }),
      ], 'static-display', 'Static.group.display'),
      managedContractGroup('快速编辑与详情', [
        contractPropRef('quickEdit'),
        contractPropRef('quickSaveItemApi', {
          customField: { type: 'api-config-control', panelCustomControl: true, placeholder: 'http://' },
        }),
        contractPropRef('popOver'),
        contractPropRef('copyable'),
      ], 'static-interactive', 'Static.group.interactive'),
      managedContractGroup(GROUP_TITLE_STATE, [
        contractPropRef('visible'),
        contractPropRef('visibleOn'),
        contractPropRef('disabled'),
        contractPropRef('disabledOn'),
      ], 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildRadioPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('option')), 'radio-basic'),
      managedContractGroup('取值设置', [
        sentinelContractPropRef('trueValue'),
        sentinelContractPropRef('falseValue'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
        contractPropRef('checked'),
        contractPropRef('optionType', { clearable: true }),
      ], 'radio-value', 'Radio.group.value'),
      managedContractGroup('只读与角标', [
        contractPropRef('readOnly'),
        contractPropRef('readOnlyOn'),
        contractPropRef('badge'),
      ], 'radio-readonly', 'Radio.group.readonly'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildInputColorPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'input-color-basic'),
      managedContractGroup('颜色设置', [
        contractPropRef('format', { clearable: true }),
        contractPropRef('value'),
        contractPropRef('allowCustomColor'),
        contractPropRef('clearable'),
        contractPropRef('resetValue'),
        contractPropRef('presetColors'),
      ], 'input-color-format', 'InputColor.group.format'),
      managedContractGroup('弹层设置', [
        contractPropRef('mobileUI'),
      ], 'input-color-popup', 'InputColor.group.popup'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildCheckboxPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('option')), 'checkbox-basic', 'Checkbox.group.basic'),
      managedContractGroup('取值设置', [
        sentinelContractPropRef('trueValue'),
        sentinelContractPropRef('falseValue'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
        contractPropRef('checked'),
        contractPropRef('optionType', { clearable: true }),
      ], 'checkbox-value', 'Checkbox.group.value'),
      managedContractGroup('只读与角标', [
        contractPropRef('readOnly'),
        contractPropRef('readOnlyOn'),
        contractPropRef('badge'),
      ], 'checkbox-readonly', 'Checkbox.group.readonly'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildSwitchPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('option')), 'switch-basic', 'Switch.group.basic'),
      managedContractGroup('文案与取值', [
        contractPropRef('onText'),
        contractPropRef('offText'),
        sentinelContractPropRef('trueValue'),
        sentinelContractPropRef('falseValue'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'switch-text-value', 'Switch.group.textValue'),
      managedContractGroup('状态与尺寸', [
        contractPropRef('size', { clearable: true }),
        contractPropRef('readOnly'),
        contractPropRef('readOnlyOn'),
        contractPropRef('loading'),
        contractPropRef('loadingOn'),
      ], 'switch-state-size', 'Switch.group.stateSize'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function dateValueRef(name: 'value' | 'resetValue'): SchemaObject {
  return contractPropRef(name, {
    customField: {
      type: 'input-text',
      pipeOut: numericStringOut,
      __editorKeepEmptyString: true,
    },
  })
}

function buildDatePanel(prefix: 'InputDate' | 'InputMonth' | 'InputQuarter' | 'InputYear'): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(
        GROUP_TITLE_BASIC,
        formItemBasicContractRefs(contractPropRef('placeholder')),
        'date-basic',
        `${prefix}.group.basic`,
      ),
      managedContractGroup(
        '格式与显示',
        [
          dateValueRef('value'),
          contractPropRef('format'),
          contractPropRef('valueFormat'),
          contractPropRef('inputFormat'),
          contractPropRef('displayFormat'),
          contractPropRef('timeFormat'),
          contractPropRef('viewMode', { clearable: true }),
          contractPropRef('isEndDate'),
        ],
        'date-format',
        `${prefix}.group.format`,
      ),
      managedContractGroup(
        '范围与快捷键',
        [
          contractPropRef('minDate'),
          contractPropRef('maxDate'),
          contractPropRef('shortcuts'),
          contractPropRef('disabledDate'),
          contractPropRef('timeConstraints'),
          dateValueRef('resetValue'),
        ],
        'date-range',
        `${prefix}.group.range`,
      ),
      managedContractGroup(
        '交互与弹层',
        [
          contractPropRef('clearable'),
          contractPropRef('closeOnSelect'),
          contractPropRef('embed'),
          contractPropRef('inputForbid'),
          contractPropRef('borderMode', { clearable: true }),
          contractPropRef('utc'),
          contractPropRef('readOnly'),
          contractPropRef('mobileUI'),
          contractPropRef('mobileCalendarMode'),
          contractPropRef('popOverContainerSelector'),
          contractPropRef('inputControlClassName'),
          contractPropRef('nativeInputClassName'),
        ],
        'date-behavior',
        `${prefix}.group.behavior`,
      ),
      managedContractGroup(
        '日历与日程',
        [
          contractPropRef('schedules'),
          contractPropRef('scheduleAction'),
          contractPropRef('scheduleClassNames'),
        ],
        'date-calendar',
        `${prefix}.group.calendar`,
      ),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildInputDatePanel(): SchemaObject[] {
  return buildDatePanel('InputDate')
}

function buildInputMonthPanel(): SchemaObject[] {
  return buildDatePanel('InputMonth')
}

function buildInputQuarterPanel(): SchemaObject[] {
  return buildDatePanel('InputQuarter')
}

function buildInputYearPanel(): SchemaObject[] {
  return buildDatePanel('InputYear')
}

function buildDateRangePanel(
  prefix: 'InputDateRange' | 'InputMonthRange' | 'InputQuarterRange' | 'InputTimeRange' | 'InputYearRange',
): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(
        GROUP_TITLE_BASIC,
        formItemBasicContractRefs(null),
        'date-range-basic',
        `${prefix}.group.basic`,
      ),
      managedContractGroup(
        '格式与显示',
        [
          sentinelContractPropRef('value'),
          contractPropRef('format'),
          contractPropRef('valueFormat'),
          contractPropRef('inputFormat'),
          contractPropRef('displayFormat'),
          contractPropRef('timeFormat'),
          contractPropRef('viewMode', { clearable: true }),
          contractPropRef('startPlaceholder'),
          contractPropRef('endPlaceholder'),
        ],
        'date-range-format',
        `${prefix}.group.format`,
      ),
      managedContractGroup(
        '范围与快捷',
        [
          contractPropRef('minDate'),
          contractPropRef('maxDate'),
          contractPropRef('minDuration'),
          contractPropRef('maxDuration'),
          contractPropRef('shortcuts'),
          contractPropRef('ranges'),
          contractPropRef('timeConstraints'),
          contractPropRef('disabledDate'),
          contractPropRef('transform'),
          sentinelContractPropRef('resetValue'),
        ],
        'date-range-range',
        `${prefix}.group.range`,
      ),
      managedContractGroup(
        '交互与输出',
        [
          contractPropRef('joinValues'),
          contractPropRef('delimiter'),
          contractPropRef('extraName'),
          contractPropRef('clearable'),
          contractPropRef('closeOnSelect'),
          contractPropRef('utc'),
          contractPropRef('embed'),
          contractPropRef('animation'),
          contractPropRef('readOnly'),
          contractPropRef('inputForbid'),
          contractPropRef('popOverContainerSelector'),
        ],
        'date-range-behavior',
        `${prefix}.group.behavior`,
      ),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildInputDateRangePanel(): SchemaObject[] {
  return buildDateRangePanel('InputDateRange')
}

function buildInputMonthRangePanel(): SchemaObject[] {
  return buildDateRangePanel('InputMonthRange')
}

function buildInputQuarterRangePanel(): SchemaObject[] {
  return buildDateRangePanel('InputQuarterRange')
}

function buildInputTimeRangePanel(): SchemaObject[] {
  return buildDateRangePanel('InputTimeRange')
}

function buildInputYearRangePanel(): SchemaObject[] {
  return buildDateRangePanel('InputYearRange')
}

function buildComboPanel(): SchemaObject[] {
  return panelBody([
    managedContractGroup(
      'Basic',
      formItemBasicContractRefs(contractPropRef('placeholder')),
      'combo-basic',
      'Combo.group.basic',
    ),
    managedContractGroup(
      'Data and rows',
      [
        contractPropRef('items', { customField: { type: 'json' } }),
        contractPropRef('columns', { customField: { type: 'json' } }),
        contractPropRef('conditions', { customField: { type: 'json' } }),
        contractPropRef('multiple'),
        contractPropRef('flat'),
        contractPropRef('joinValues'),
        contractPropRef('delimiter'),
        contractPropRef('perPage', { customField: { type: 'input-text' } }),
        contractPropRef('nullable'),
      ],
      'combo-items',
      'Combo.group.items',
    ),
    managedContractGroup(
      'Add, remove and sort',
      [
        contractPropRef('scaffold', { customField: { type: 'json' } }),
        contractPropRef('addable'),
        contractPropRef('removable'),
        contractPropRef('draggable'),
        contractPropRef('draggableTip'),
        contractPropRef('minLength', { customField: { type: 'input-text' } }),
        contractPropRef('maxLength', { customField: { type: 'input-text' } }),
        apiConfigContractPropRef('deleteApi'),
        contractPropRef('deleteConfirmText'),
        contractPropRef('addButtonText'),
        contractPropRef('addButtonClassName'),
        contractPropRef('addattop'),
      ],
      'combo-row',
      'Combo.group.row',
    ),
    managedContractGroup(
      'Display and tabs',
      [
        contractPropRef('tabsMode'),
        contractPropRef('tabsStyle'),
        contractPropRef('tabsLabelTpl'),
        contractPropRef('lazyLoad'),
        contractPropRef('multiLine'),
        contractPropRef('noBorder'),
        contractPropRef('itemClassName'),
        contractPropRef('itemsWrapperClassName'),
        contractPropRef('formClassName'),
        contractPropRef('mobileUI'),
      ],
      'combo-display',
      'Combo.group.display',
    ),
    managedContractGroup(
      'Sub-form and advanced',
      [
        contractPropRef('subFormMode'),
        contractPropRef('subFormHorizontal', { customField: { type: 'json' } }),
        contractPropRef('canAccessSuperData'),
        contractPropRef('strictMode'),
        contractPropRef('syncFields', { customField: { type: 'json' } }),
        contractPropRef('syncDefaultValue'),
        contractPropRef('typeSwitchable'),
        contractPropRef('deleteBtn', { customField: { type: 'json' } }),
        contractPropRef('addBtn', { customField: { type: 'json' } }),
      ],
      'combo-advanced',
      'Combo.group.advanced',
    ),
    managedContractGroup('State', formItemStateContractRefs(), 'combo-state', 'Combo.group.state'),
    managedContractGroup(
      'Validation',
      formItemValidationContractRefs(),
      'combo-validation',
      'Combo.group.validation',
    ),
  ])
}

function buildInputTablePanel(): SchemaObject[] {
  return panelBody([
    managedContractGroup(
      'Basic',
      formItemBasicContractRefs(contractPropRef('placeholder')),
      'input-table-basic',
      'InputTable.group.basic',
    ),
    managedContractGroup(
      'Columns and rows',
      [
        columnsListField(true),
        contractPropRef('items', { customField: { type: 'json' } }),
        contractPropRef('scaffold', { customField: { type: 'json' } }),
        contractPropRef('showIndex'),
        contractPropRef('showTableAddBtn'),
        contractPropRef('showFooterAddBtn'),
        contractPropRef('footerAddBtn', { customField: { type: 'json' } }),
        contractPropRef('resizable'),
        contractPropRef('tableLayout'),
      ],
      'input-table-columns',
      'InputTable.group.columns',
    ),
    managedContractGroup(
      'Add, remove and confirm',
      [
        contractPropRef('addable'),
        contractPropRef('removable'),
        contractPropRef('draggable'),
        contractPropRef('editable'),
        contractPropRef('needConfirm'),
        contractPropRef('minLength', { customField: { type: 'input-text' } }),
        contractPropRef('maxLength', { customField: { type: 'input-text' } }),
        contractPropRef('perPage', { customField: { type: 'input-text' } }),
        apiConfigContractPropRef('deleteApi'),
        contractPropRef('deleteConfirmText'),
        contractPropRef('itemDraggableOn'),
      ],
      'input-table-row',
      'InputTable.group.row',
    ),
    managedContractGroup(
      'Buttons and APIs',
      [
        contractPropRef('addBtnLabel'),
        contractPropRef('addBtnIcon'),
        contractPropRef('editBtnLabel'),
        contractPropRef('editBtnIcon'),
        contractPropRef('updateBtnLabel'),
        contractPropRef('updateBtnIcon'),
        contractPropRef('deleteBtnLabel'),
        contractPropRef('deleteBtnIcon'),
        contractPropRef('copyable'),
        contractPropRef('copyBtnLabel'),
        contractPropRef('copyBtnIcon'),
        contractPropRef('showCopyBtn'),
        contractPropRef('copyData', { customField: { type: 'json' } }),
        contractPropRef('confirmBtnLabel'),
        contractPropRef('confirmBtnIcon'),
        contractPropRef('cancelBtnLabel'),
        contractPropRef('cancelBtnIcon'),
        apiConfigContractPropRef('addApi'),
        apiConfigContractPropRef('updateApi'),
      ],
      'input-table-buttons',
      'InputTable.group.buttons',
    ),
    managedContractGroup(
      'Tree and drag',
      [
        contractPropRef('childrenAddable'),
        contractPropRef('childrenColumnName'),
        contractPropRef('subAddBtnLabel'),
        contractPropRef('subAddBtnIcon'),
        apiConfigContractPropRef('deferApi'),
      ],
      'input-table-tree',
      'InputTable.group.tree',
    ),
    managedContractGroup(
      'Paging and filter',
      [
        contractPropRef('matchFunc'),
        contractPropRef('valueField'),
        contractPropRef('resetValue', { customField: { type: 'json' } }),
      ],
      'input-table-paging',
      'InputTable.group.paging',
    ),
    managedContractGroup(
      'Classes and layout',
      [
        contractPropRef('toolbarClassName'),
        contractPropRef('rowClassName'),
        contractPropRef('rowClassNameExpr'),
      ],
      'input-table-style',
      'InputTable.group.style',
    ),
    managedContractGroup(
      '',
      [contractPropRef('strictMode'), contractPropRef('canAccessSuperData')],
      'input-table-advanced',
      'InputTable.group.advanced',
    ),
    managedContractGroup(
      'State',
      formItemStateContractRefs(),
      'input-table-state',
      'InputTable.group.state',
    ),
    managedContractGroup(
      'Validation',
      formItemValidationContractRefs(),
      'input-table-validation',
      'InputTable.group.validation',
    ),
  ])
}

function buildTransferPanel(): SchemaObject[] {
  const optField = { ...optionsListField(), __editorLabelKey: 'Options.property.options' }
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'Transfer.group.basic'),
      managedContractGroup('', [
        optField,
        contractPropRef('source'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
      ], 'transfer-options', 'Transfer.group.optionData'),
      managedContractGroup('', [
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'transfer-value', 'Transfer.group.value'),
      managedContractGroup('', [
        contractPropRef('selectMode', { clearable: true }),
        contractPropRef('checkAll'),
        contractPropRef('sortable'),
        contractPropRef('statistics'),
        contractPropRef('selectTitle'),
        contractPropRef('resultTitle'),
        contractPropRef('leftTitle'),
        contractPropRef('rightTitle'),
        contractPropRef('checkAllLabel'),
        contractPropRef('resultListModeFollowSelect'),
      ], 'transfer-selection', 'Transfer.group.selection'),
      managedContractGroup('', [
        contractPropRef('searchable'),
        contractPropRef('searchApi'),
        contractPropRef('searchPlaceholder'),
        contractPropRef('resultSearchable'),
        contractPropRef('resultSearchPlaceholder'),
        contractPropRef('searchResultMode', { clearable: true }),
      ], 'transfer-search', 'Transfer.group.search'),
      managedContractGroup('', [
        contractPropRef('leftMode', { clearable: true }),
        contractPropRef('rightMode', { clearable: true }),
        contractPropRef('leftOptions'),
        sentinelContractPropRef('leftDefaultValue'),
        contractPropRef('columns'),
        contractPropRef('searchResultColumns'),
        contractPropRef('initiallyOpen'),
        contractPropRef('autoCheckChildren'),
        contractPropRef('autoCancelParent'),
        contractPropRef('unfoldedLevel'),
        apiConfigContractPropRef('deferApi'),
        contractPropRef('deferField'),
        contractPropRef('itemActions'),
        contractPropRef('pagination'),
      ], 'transfer-panes', 'Transfer.group.panes'),
      managedContractGroup('', [
        contractPropRef('onlyChildren'),
        contractPropRef('optionClassName'),
        contractPropRef('noResultsText'),
        contractPropRef('loadingConfig'),
        contractPropRef('itemHeight'),
        contractPropRef('virtualThreshold'),
        contractPropRef('showInvalidMatch'),
        contractPropRef('menuTpl'),
        contractPropRef('valueTpl'),
      ], 'transfer-display', 'Transfer.group.display'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'Transfer.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'Transfer.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildTransferPickerPanel(): SchemaObject[] {
  const optField = { ...optionsListField(), __editorLabelKey: 'Options.property.options' }
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'TransferPicker.group.basic'),
      managedContractGroup('', [
        optField,
        contractPropRef('source'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
      ], 'transfer-picker-options', 'TransferPicker.group.optionData'),
      managedContractGroup('', [
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'transfer-picker-value', 'TransferPicker.group.value'),
      managedContractGroup('', [
        contractPropRef('selectMode', { clearable: true }),
        contractPropRef('checkAll'),
        contractPropRef('sortable'),
        contractPropRef('statistics'),
        contractPropRef('showArrow'),
        contractPropRef('selectTitle'),
        contractPropRef('resultTitle'),
        contractPropRef('leftTitle'),
        contractPropRef('rightTitle'),
        contractPropRef('checkAllLabel'),
        contractPropRef('resultListModeFollowSelect'),
      ], 'transfer-picker-selection', 'TransferPicker.group.selection'),
      managedContractGroup('', [
        contractPropRef('searchable'),
        contractPropRef('searchApi'),
        contractPropRef('searchPlaceholder'),
        contractPropRef('resultSearchable'),
        contractPropRef('resultSearchPlaceholder'),
        contractPropRef('searchResultMode', { clearable: true }),
      ], 'transfer-picker-search', 'TransferPicker.group.search'),
      managedContractGroup('', [
        contractPropRef('leftMode', { clearable: true }),
        contractPropRef('rightMode', { clearable: true }),
        contractPropRef('leftOptions'),
        sentinelContractPropRef('leftDefaultValue'),
        contractPropRef('columns'),
        contractPropRef('searchResultColumns'),
        contractPropRef('initiallyOpen'),
        contractPropRef('autoCheckChildren'),
        contractPropRef('autoCancelParent'),
        contractPropRef('unfoldedLevel'),
        apiConfigContractPropRef('deferApi'),
        contractPropRef('deferField'),
        contractPropRef('itemActions'),
        contractPropRef('pagination'),
      ], 'transfer-picker-panes', 'TransferPicker.group.panes'),
      managedContractGroup('', [
        contractPropRef('pickerSize', { clearable: true }),
        contractPropRef('borderMode', { clearable: true }),
        contractPropRef('maxTagCount'),
        contractPropRef('onlyChildren'),
        contractPropRef('optionClassName'),
        contractPropRef('noResultsText'),
        contractPropRef('loadingConfig'),
        contractPropRef('itemHeight'),
        contractPropRef('virtualThreshold'),
        contractPropRef('showInvalidMatch'),
        contractPropRef('menuTpl'),
        contractPropRef('valueTpl'),
      ], 'transfer-picker-display', 'TransferPicker.group.display'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'TransferPicker.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'TransferPicker.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildTabsTransferPickerPanel(): SchemaObject[] {
  const optField = { ...optionsListField(), __editorLabelKey: 'Options.property.options' }
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'TabsTransferPicker.group.basic'),
      managedContractGroup('', [
        optField,
        contractPropRef('labelField'),
        contractPropRef('valueField'),
      ], 'tabs-transfer-picker-options', 'TabsTransferPicker.group.optionData'),
      managedContractGroup('', [
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'tabs-transfer-picker-value', 'TabsTransferPicker.group.value'),
      managedContractGroup('', [
        contractPropRef('selectMode', { clearable: true }),
        contractPropRef('checkAll'),
        contractPropRef('sortable'),
        contractPropRef('showArrow'),
        contractPropRef('resultTitle'),
        contractPropRef('rightTitle'),
        contractPropRef('checkAllLabel'),
        contractPropRef('resultListModeFollowSelect'),
      ], 'tabs-transfer-picker-selection', 'TabsTransferPicker.group.selection'),
      managedContractGroup('', [
        contractPropRef('searchable'),
        contractPropRef('searchApi'),
        contractPropRef('searchPlaceholder'),
        contractPropRef('resultSearchable'),
        contractPropRef('resultSearchPlaceholder'),
        contractPropRef('searchResultMode', { clearable: true }),
      ], 'tabs-transfer-picker-search', 'TabsTransferPicker.group.search'),
      managedContractGroup('', [
        contractPropRef('leftMode', { clearable: true }),
        contractPropRef('rightMode', { clearable: true }),
        contractPropRef('leftOptions'),
        sentinelContractPropRef('leftDefaultValue'),
        contractPropRef('columns'),
        contractPropRef('searchResultColumns'),
        contractPropRef('initiallyOpen'),
        contractPropRef('autoCheckChildren'),
        contractPropRef('autoCancelParent'),
        contractPropRef('unfoldedLevel'),
        apiConfigContractPropRef('deferApi'),
        contractPropRef('deferField'),
        contractPropRef('itemActions'),
      ], 'tabs-transfer-picker-panes', 'TabsTransferPicker.group.panes'),
      managedContractGroup('', [
        contractPropRef('pickerSize', { clearable: true }),
        contractPropRef('borderMode', { clearable: true }),
        contractPropRef('maxTagCount'),
        contractPropRef('optionClassName'),
        contractPropRef('noResultsText'),
        contractPropRef('loadingConfig'),
        contractPropRef('itemHeight'),
        contractPropRef('virtualThreshold'),
        contractPropRef('showInvalidMatch'),
        contractPropRef('menuTpl'),
        contractPropRef('valueTpl'),
      ], 'tabs-transfer-picker-display', 'TabsTransferPicker.group.display'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'TabsTransferPicker.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'TabsTransferPicker.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildTabsTransferPanel(): SchemaObject[] {
  const optField = { ...optionsListField(), __editorLabelKey: 'Options.property.options' }
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'TabsTransfer.group.basic'),
      managedContractGroup('', [
        optField,
        contractPropRef('labelField'),
        contractPropRef('valueField'),
      ], 'tabs-transfer-options', 'TabsTransfer.group.optionData'),
      managedContractGroup('', [
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'tabs-transfer-value', 'TabsTransfer.group.value'),
      managedContractGroup('', [
        contractPropRef('selectMode', { clearable: true }),
        contractPropRef('checkAll'),
        contractPropRef('sortable'),
        contractPropRef('showArrow'),
        contractPropRef('resultTitle'),
        contractPropRef('rightTitle'),
        contractPropRef('checkAllLabel'),
        contractPropRef('resultListModeFollowSelect'),
      ], 'tabs-transfer-selection', 'TabsTransfer.group.selection'),
      managedContractGroup('', [
        contractPropRef('searchable'),
        contractPropRef('searchApi'),
        contractPropRef('searchPlaceholder'),
        contractPropRef('resultSearchable'),
        contractPropRef('resultSearchPlaceholder'),
        contractPropRef('searchResultMode', { clearable: true }),
      ], 'tabs-transfer-search', 'TabsTransfer.group.search'),
      managedContractGroup('', [
        contractPropRef('leftMode', { clearable: true }),
        contractPropRef('rightMode', { clearable: true }),
        contractPropRef('leftOptions'),
        sentinelContractPropRef('leftDefaultValue'),
        contractPropRef('columns'),
        contractPropRef('searchResultColumns'),
        contractPropRef('initiallyOpen'),
        contractPropRef('autoCheckChildren'),
        contractPropRef('autoCancelParent'),
        contractPropRef('unfoldedLevel'),
        apiConfigContractPropRef('deferApi'),
        contractPropRef('deferField'),
        contractPropRef('itemActions'),
      ], 'tabs-transfer-panes', 'TabsTransfer.group.panes'),
      managedContractGroup('', [
        contractPropRef('optionClassName'),
        contractPropRef('noResultsText'),
        contractPropRef('loadingConfig'),
        contractPropRef('itemHeight'),
        contractPropRef('virtualThreshold'),
        contractPropRef('showInvalidMatch'),
        contractPropRef('menuTpl'),
        contractPropRef('valueTpl'),
      ], 'tabs-transfer-display', 'TabsTransfer.group.display'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'TabsTransfer.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'TabsTransfer.group.validation'),
    ],
    appearanceBody(),
  )
}

function treeValueGroup(includeClearable: boolean): SchemaObject {
  return group('取值与格式', [
    text('valueField', '值字段', { placeholder: 'value' }),
    text('labelField', '标签字段', { placeholder: 'label' }),
    swDefaultOn('joinValues', '拼接值'),
    sw('extractValue', '提取值'),
    ...(includeClearable ? [sw('clearable', '可清除')] : []),
  ])
}

function buildPickerPanel(): SchemaObject[] {
  const optField = { ...optionsListField(), __editorLabelKey: 'Options.property.options' }
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'Picker.group.basic'),
      managedContractGroup('', [
        optField,
        contractPropRef('source'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
      ], 'picker-options', 'Picker.group.optionData'),
      managedContractGroup('', [
        contractPropRef('multiple'),
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
        contractPropRef('clearable'),
      ], 'picker-selection', 'Picker.group.selection'),
      managedContractGroup('', [
        contractPropRef('modalTitle'),
        contractPropRef('modalMode', { clearable: true }),
        contractPropRef('modalSize', { clearable: true }),
        contractPropRef('perPage'),
      ], 'picker-modal', 'Picker.group.modal'),
      managedContractGroup('', [
        contractPropRef('maxTagCount'),
        contractPropRef('labelTpl'),
        contractPropRef('itemClearable'),
        contractPropRef('popOverContainerSelector'),
      ], 'picker-display', 'Picker.group.display'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'Picker.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'Picker.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildLocationPickerPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'LocationPicker.group.basic'),
      managedContractGroup('', [
        contractPropRef('clearable'),
        contractPropRef('getLocationPlaceholder'),
      ], 'location-picker-location', 'LocationPicker.group.location'),
      managedContractGroup('', [
        contractPropRef('vendor'),
        contractPropRef('ak'),
        contractPropRef('coordinatesType'),
        contractPropRef('autoSelectCurrentLoc'),
        contractPropRef('hideViewControl'),
      ], 'location-picker-map', 'LocationPicker.group.map'),
      managedContractGroup('', [
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'location-picker-value', 'LocationPicker.group.value'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'LocationPicker.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'LocationPicker.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildChainedSelectPanel(): SchemaObject[] {
  const optField = { ...optionsListField(), __editorLabelKey: 'Options.property.options' }
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'ChainedSelect.group.basic'),
      managedContractGroup('', [
        optField,
        contractPropRef('source'),
        contractPropRef('autoComplete'),
      ], 'chained-select-options', 'ChainedSelect.group.optionData'),
      managedContractGroup('', [
        contractPropRef('joinValues'),
        contractPropRef('delimiter'),
        sentinelContractPropRef('value'),
      ], 'chained-select-value', 'ChainedSelect.group.value'),
      managedContractGroup('', [
        contractPropRef('searchable'),
        contractPropRef('searchPlaceholder'),
      ], 'chained-select-search', 'ChainedSelect.group.search'),
      managedContractGroup('', [
        contractPropRef('popOverContainerSelector'),
      ], 'chained-select-overlay', 'ChainedSelect.group.overlay'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'ChainedSelect.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'ChainedSelect.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildTreeSelectPanel(): SchemaObject[] {
  const optField = { ...optionsListField(), __editorLabelKey: 'Options.property.options' }
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'TreeSelect.group.basic'),
      managedContractGroup('', [
        optField,
        contractPropRef('source'),
        contractPropRef('autoComplete'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
        contractPropRef('initFetch'),
        contractPropRef('initFetchOn'),
      ], 'tree-select-options', 'TreeSelect.group.optionData'),
      managedContractGroup('', [
        contractPropRef('multiple'),
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        contractPropRef('enableNodePath'),
        contractPropRef('pathSeparator'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
        sentinelContractPropRef('rootValue'),
      ], 'tree-select-value', 'TreeSelect.group.value'),
      managedContractGroup('', [
        contractPropRef('cascade'),
        contractPropRef('onlyLeaf'),
        contractPropRef('onlyChildren'),
        contractPropRef('withChildren'),
        contractPropRef('autoCheckChildren'),
        contractPropRef('autoCancelParent'),
        contractPropRef('minLength'),
        contractPropRef('maxLength'),
        contractPropRef('hideNodePathLabel'),
        contractPropRef('hideRoot'),
        contractPropRef('rootLabel'),
        contractPropRef('clearable'),
      ], 'tree-select-selection', 'TreeSelect.group.selection'),
      managedContractGroup('', [
        contractPropRef('searchable'),
        contractPropRef('searchApi'),
        contractPropRef('optionsPlaceholder'),
      ], 'tree-select-search', 'TreeSelect.group.search'),
      managedContractGroup('', [
        contractPropRef('deferField'),
        contractPropRef('initiallyOpen'),
        contractPropRef('unfoldedLevel'),
        contractPropRef('virtualThreshold'),
      ], 'tree-select-expand', 'TreeSelect.group.expand'),
      managedContractGroup('', [
        contractPropRef('creatable'),
        contractPropRef('editable'),
        contractPropRef('removable'),
        contractPropRef('rootCreatable'),
        contractPropRef('createTip'),
        contractPropRef('editTip'),
        contractPropRef('removeTip'),
        contractPropRef('rootCreateTip'),
        contractPropRef('deleteConfirmText'),
        contractPropRef('optionLabel'),
        contractPropRef('createBtnLabel'),
        apiConfigContractPropRef('addApi'),
        apiConfigContractPropRef('editApi'),
        apiConfigContractPropRef('deleteApi'),
        apiConfigContractPropRef('editInitApi'),
        apiConfigContractPropRef('deferApi'),
      ], 'tree-select-cud', 'TreeSelect.group.cud'),
      managedContractGroup('', [
        contractPropRef('maxTagCount'),
        contractPropRef('showRadio'),
        contractPropRef('showIcon'),
        contractPropRef('enableDefaultIcon'),
        contractPropRef('iconField'),
        contractPropRef('popOverContainerSelector'),
        contractPropRef('mobileUI'),
      ], 'tree-select-display', 'TreeSelect.group.display'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'TreeSelect.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'TreeSelect.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildNestedSelectPanel(): SchemaObject[] {
  const optField = { ...optionsListField(), __editorLabelKey: 'Options.property.options' }
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'NestedSelect.group.basic'),
      managedContractGroup('', [
        optField,
        contractPropRef('source'),
        contractPropRef('autoComplete'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
      ], 'nested-select-options', 'NestedSelect.group.option'),
      managedContractGroup('', [
        contractPropRef('multiple'),
        contractPropRef('cascade'),
        contractPropRef('onlyLeaf'),
        contractPropRef('onlyChildren'),
        contractPropRef('withChildren'),
      ], 'nested-select-selection', 'NestedSelect.group.selection'),
      managedContractGroup('', [
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'nested-select-value', 'NestedSelect.group.value'),
      managedContractGroup('', [
        contractPropRef('searchable'),
        contractPropRef('searchApi'),
        contractPropRef('checkAll'),
        contractPropRef('checkAllLabel'),
      ], 'nested-select-search', 'NestedSelect.group.search'),
      managedContractGroup('', [
        contractPropRef('clearable'),
        contractPropRef('noResultsText'),
        contractPropRef('menuClassName'),
      ], 'nested-select-display', 'NestedSelect.group.display'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'NestedSelect.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'NestedSelect.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildInputTreePanel(): SchemaObject[] {
  const optField = { ...optionsListField(), __editorLabelKey: 'Options.property.options' }
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'InputTree.group.basic'),
      managedContractGroup('', [
        optField,
        contractPropRef('source'),
        contractPropRef('autoComplete'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
        contractPropRef('initFetch'),
        contractPropRef('initFetchOn'),
      ], 'input-tree-options', 'InputTree.group.optionData'),
      managedContractGroup('', [
        contractPropRef('multiple'),
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        contractPropRef('enableNodePath'),
        contractPropRef('pathSeparator'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
        sentinelContractPropRef('rootValue'),
      ], 'input-tree-value', 'InputTree.group.value'),
      managedContractGroup('', [
        contractPropRef('cascade'),
        contractPropRef('onlyLeaf'),
        contractPropRef('onlyChildren'),
        contractPropRef('withChildren'),
        contractPropRef('autoCheckChildren'),
        contractPropRef('autoCancelParent'),
        contractPropRef('minLength'),
        contractPropRef('maxLength'),
        contractPropRef('hideNodePathLabel'),
        contractPropRef('hideRoot'),
        contractPropRef('rootLabel'),
      ], 'input-tree-selection', 'InputTree.group.selection'),
      managedContractGroup('', [
        contractPropRef('searchable'),
        contractPropRef('searchApi'),
      ], 'input-tree-search', 'InputTree.group.search'),
      managedContractGroup('', [
        contractPropRef('deferField'),
        contractPropRef('initiallyOpen'),
        contractPropRef('unfoldedLevel'),
        contractPropRef('virtualThreshold'),
      ], 'input-tree-expand', 'InputTree.group.expand'),
      managedContractGroup('', [
        contractPropRef('creatable'),
        contractPropRef('editable'),
        contractPropRef('removable'),
        contractPropRef('rootCreatable'),
        contractPropRef('createTip'),
        contractPropRef('editTip'),
        contractPropRef('removeTip'),
        contractPropRef('rootCreateTip'),
        contractPropRef('deleteConfirmText'),
        contractPropRef('optionLabel'),
        contractPropRef('createBtnLabel'),
        apiConfigContractPropRef('addApi'),
        apiConfigContractPropRef('editApi'),
        apiConfigContractPropRef('deleteApi'),
        apiConfigContractPropRef('editInitApi'),
        apiConfigContractPropRef('deferApi'),
      ], 'input-tree-cud', 'InputTree.group.cud'),
      managedContractGroup('', [
        contractPropRef('showRadio'),
        contractPropRef('showIcon'),
        contractPropRef('enableDefaultIcon'),
        contractPropRef('iconField'),
        contractPropRef('treeContainerClassName'),
        contractPropRef('treeClassName'),
        contractPropRef('heightAuto'),
        contractPropRef('highlightTxt'),
      ], 'input-tree-display', 'InputTree.group.display'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'InputTree.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'InputTree.group.validation'),
    ],
    appearanceBody(),
  )
}

function uploadApiRef(name: string, extra: SchemaObject = {}): SchemaObject {
  return contractPropRef(name, {
    customField: { type: 'api-config-control', panelCustomControl: true, placeholder: 'http://' },
    ...extra,
  })
}

function useChunkContractRef(): SchemaObject {
  const toText = (value: unknown) =>
    value === true ? 'true' : value === false ? 'false' : value == null ? '' : String(value)
  const fromText = (value: unknown) => {
    const text = typeof value === 'string' ? value.trim() : ''
    if (!text || text === 'auto') return undefined
    if (text === 'true') return true
    if (text === 'false') return false
    return text
  }
  return contractPropRef('useChunk', {
    pipeIn: toText,
    pipeOut: fromText,
    customField: {
      type: 'input-text',
      placeholder: 'auto / true / false',
      pipeIn: toText,
      pipeOut: fromText,
    },
  })
}

function uploadSharedContractRefs(): SchemaObject[] {
  return [
    contractPropRef('accept'),
    contractPropRef('capture'),
    contractPropRef('multiple'),
    contractPropRef('maxLength'),
    contractPropRef('maxSize'),
    uploadApiRef('receiver'),
    contractPropRef('autoUpload'),
    contractPropRef('hideUploadButton'),
    contractPropRef('asBase64'),
    contractPropRef('asBlob'),
    contractPropRef('extractValue'),
    contractPropRef('joinValues'),
    contractPropRef('delimiter', { placeholder: ',' }),
    contractPropRef('fileField'),
    contractPropRef('nameField'),
    contractPropRef('valueField'),
    contractPropRef('urlField'),
    contractPropRef('initAutoFill'),
    contractPropRef('invalidTypeMessage'),
    contractPropRef('invalidSizeMessage'),
    useChunkContractRef(),
    contractPropRef('chunkSize'),
    contractPropRef('concurrency'),
    uploadApiRef('startChunkApi'),
    uploadApiRef('chunkApi'),
    uploadApiRef('finishChunkApi'),
    contractPropRef('value'),
    contractPropRef('resetValue'),
  ]
}

function buildInputFilePanel(): SchemaObject[] {
  return panelBody([
    managedContractGroup('Basic', formItemBasicContractRefs(null), 'input-file-basic', 'InputFile.group.basic'),
    managedContractGroup(
      'Upload settings',
      uploadSharedContractRefs(),
      'input-file-upload',
      'InputFile.group.upload',
    ),
    managedContractGroup(
      'File display',
      [
        contractPropRef('btnLabel'),
        contractPropRef('drag'),
        contractPropRef('btnClassName'),
        contractPropRef('btnUploadClassName'),
        contractPropRef('downloadUrl'),
        uploadApiRef('templateUrl'),
        contractPropRef('documentation'),
        contractPropRef('documentLink'),
      ],
      'input-file-display',
      'InputFile.group.display',
    ),
    managedContractGroup('State', formItemStateContractRefs(), 'input-file-state', 'InputFile.group.state'),
    managedContractGroup(
      'Validation',
      formItemValidationContractRefs(),
      'input-file-validation',
      'InputFile.group.validation',
    ),
  ])
}

function buildInputImagePanel(): SchemaObject[] {
  return panelBody([
    managedContractGroup('Basic', formItemBasicContractRefs(null), 'input-image-basic', 'InputImage.group.basic'),
    managedContractGroup(
      'Upload settings',
      uploadSharedContractRefs(),
      'input-image-upload',
      'InputImage.group.upload',
    ),
    managedContractGroup(
      'Image settings',
      [
        contractPropRef('uploadBtnText', { customField: { type: 'json' } }),
        contractPropRef('frameImage'),
        contractPropRef('imageClassName'),
        contractPropRef('fixedSize'),
        contractPropRef('fixedSizeClassName'),
        contractPropRef('draggable'),
        contractPropRef('draggableTip'),
        contractPropRef('limit', { customField: { type: 'json' } }),
      ],
      'input-image-display',
      'InputImage.group.image',
    ),
    managedContractGroup(
      'Crop',
      [
        contractPropRef('crop', { customField: { type: 'json' } }),
        contractPropRef('dropCrop'),
        contractPropRef('initCrop'),
        contractPropRef('cropFormat'),
        contractPropRef('cropQuality'),
        contractPropRef('reCropable'),
      ],
      'input-image-crop',
      'InputImage.group.crop',
    ),
    managedContractGroup('State', formItemStateContractRefs(), 'input-image-state', 'InputImage.group.state'),
    managedContractGroup(
      'Validation',
      formItemValidationContractRefs(),
      'input-image-validation',
      'InputImage.group.validation',
    ),
  ])
}

function buildInputExcelPanel(): SchemaObject[] {
  return panelBody([
    managedContractGroup(
      'Basic',
      formItemBasicContractRefs(contractPropRef('placeholder')),
      'input-excel-basic',
      'InputExcel.group.basic',
    ),
    managedContractGroup(
      'Parse settings',
      [
        contractPropRef('allSheets'),
        contractPropRef('parseMode'),
        contractPropRef('includeEmpty'),
        contractPropRef('plainText'),
        contractPropRef('parseImage'),
        contractPropRef('imageDataURI'),
        contractPropRef('maxLength'),
        contractPropRef('multiple'),
        contractPropRef('value'),
        contractPropRef('resetValue'),
      ],
      'input-excel-parse',
      'InputExcel.group.parse',
    ),
    managedContractGroup('State', formItemStateContractRefs(), 'input-excel-state', 'InputExcel.group.state'),
    managedContractGroup(
      'Validation',
      formItemValidationContractRefs(),
      'input-excel-validation',
      'InputExcel.group.validation',
    ),
  ])
}

function buildImagePanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('image-basic', [
        contractPropRef('src'),
        contractPropRef('url'),
        contractPropRef('value'),
        contractPropRef('name'),
        contractPropRef('title', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('imageCaption', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('caption', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('defaultImage'),
        contractPropRef('placeholder', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
      ], 'image-basic'),
      __editorTitleKey: 'Image.group.basic',
    },
    {
      ...group('image-display', [
        sentinelContractPropRef('width'),
        sentinelContractPropRef('height'),
        contractPropRef('imageMode'),
        contractPropRef('thumbMode'),
        contractPropRef('thumbRatio'),
        contractPropRef('hoverMode', { clearable: true }),
        contractPropRef('maskColor'),
        contractPropRef('fontStyle', { customField: { type: 'json' } }),
      ], 'image-display'),
      __editorTitleKey: 'Image.group.display',
    },
    {
      ...group('image-preview', [
        contractPropRef('enlargeAble'),
        contractPropRef('enlargeWithGallary'),
        contractPropRef('enlargeTitle', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('enlargeCaption', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('originalSrc'),
        contractPropRef('showToolbar'),
        contractPropRef('toolbarActions', { customField: { type: 'json' } }),
        contractPropRef('imageGallaryClassName'),
      ], 'image-preview'),
      __editorTitleKey: 'Image.group.preview',
    },
    {
      ...group('image-link', [
        contractPropRef('href'),
        contractPropRef('htmlTarget'),
        contractPropRef('blank'),
        contractPropRef('clickAction'),
      ], 'image-link'),
      __editorTitleKey: 'Image.group.link',
    },
    {
      ...group('image-scale', [
        sentinelContractPropRef('maxScale'),
        sentinelContractPropRef('minScale'),
      ], 'image-scale'),
      __editorTitleKey: 'Image.group.scale',
    },
    {
      ...group('image-classes', [
        contractPropRef('innerClassName'),
        contractPropRef('imageClassName'),
        contractPropRef('thumbClassName'),
      ], 'image-classes'),
      __editorTitleKey: 'Image.group.classes',
    },
  ])
}

function buildIframePanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('iframe-basic', [
        contractPropRef('src', {
          customField: { type: 'api-config-control', panelCustomControl: true, placeholder: 'http://' },
        }),
        sentinelContractPropRef('width'),
        sentinelContractPropRef('height'),
      ], 'iframe-basic'),
      __editorTitleKey: 'Iframe.group.basic',
    },
    {
      ...group('iframe-embed', [
        contractPropRef('allow'),
        contractPropRef('sandbox'),
        contractPropRef('referrerpolicy', { clearable: true }),
        contractPropRef('frameBorder'),
      ], 'iframe-embed'),
      __editorTitleKey: 'Iframe.group.embed',
    },
  ])
}

function buildImagesPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('images-data', [
        contractPropRef('source'),
        contractPropRef('options', { customField: { type: 'json' } }),
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('name'),
        contractPropRef('src'),
        contractPropRef('originalSrc'),
        contractPropRef('defaultImage'),
        contractPropRef('placeholder'),
      ], 'images-data'),
      __editorTitleKey: 'Images.group.data',
    },
    {
      ...group('images-display', [
        contractPropRef('displayMode'),
        contractPropRef('fullThumbMode'),
        contractPropRef('thumbMode'),
        contractPropRef('thumbRatio'),
        contractPropRef('sortType', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        sentinelContractPropRef('width'),
        sentinelContractPropRef('height'),
        contractPropRef('hoverMode', { clearable: true }),
        contractPropRef('maskColor'),
        contractPropRef('fontStyle', { customField: { type: 'json' } }),
        contractPropRef('listClassName'),
      ], 'images-display'),
      __editorTitleKey: 'Images.group.display',
    },
    {
      ...group('images-preview', [
        contractPropRef('enlargeAble'),
        contractPropRef('enlargeWithGallary'),
        contractPropRef('showToolbar'),
        contractPropRef('toolbarActions', { customField: { type: 'json' } }),
        contractPropRef('imageGallaryClassName'),
      ], 'images-preview'),
      __editorTitleKey: 'Images.group.preview',
    },
  ])
}

function buildLogPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('log-data', [
        contractPropRef('source', {
          customField: { type: 'api-config-control', panelCustomControl: true, placeholder: 'http://' },
        }),
        contractPropRef('placeholder'),
        contractPropRef('credentials'),
      ], 'log-data'),
      __editorTitleKey: 'Log.group.data',
    },
    {
      ...group('log-display', [
        contractPropRef('height'),
        contractPropRef('rowHeight'),
        contractPropRef('autoScroll'),
        contractPropRef('maxLength'),
        contractPropRef('disableColor'),
      ], 'log-display'),
      __editorTitleKey: 'Log.group.display',
    },
    {
      ...group('log-controls', [
        contractPropRef('operation', { customField: { type: 'json' } }),
      ], 'log-controls'),
      __editorTitleKey: 'Log.group.controls',
    },
  ])
}

function buildOfficeViewerPanel(): SchemaObject[] {
  const docText = (name: string) =>
    contractPropRef(name, {
      customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
    })
  return panelBody([
    {
      ...group('office-viewer-basic', [
        docText('src'),
        docText('url'),
        contractPropRef('display'),
        contractPropRef('loading'),
      ], 'office-viewer-basic'),
      __editorTitleKey: 'OfficeViewer.group.basic',
    },
    {
      ...group('office-viewer-scenario', [
        contractPropRef('enableVar'),
        contractPropRef('trackExpression'),
        contractPropRef('wordOptions', { customField: { type: 'json' } }),
        contractPropRef('excelOptions', { customField: { type: 'json' } }),
      ], 'office-viewer-scenario'),
      __editorTitleKey: 'OfficeViewer.group.scenario',
    },
  ])
}

function buildPdfViewerPanel(): SchemaObject[] {
  const docText = (name: string) =>
    contractPropRef(name, {
      customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
    })
  return panelBody([
    {
      ...group('pdf-viewer-basic', [
        docText('src'),
        docText('url'),
        contractPropRef('width'),
        contractPropRef('height'),
        contractPropRef('background'),
      ], 'pdf-viewer-basic'),
      __editorTitleKey: 'PdfViewer.group.basic',
    },
  ])
}

function buildVideoPanel(): SchemaObject[] {
  const videoText = (name: string) =>
    contractPropRef(name, {
      customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
    })
  return panelBody([
    {
      ...group('video-source', [
        videoText('src'),
        videoText('poster'),
        contractPropRef('videoType', { clearable: true }),
        contractPropRef('isLive'),
      ], 'video-source'),
      __editorTitleKey: 'Video.group.source',
    },
    {
      ...group('video-playback', [
        contractPropRef('autoPlay'),
        contractPropRef('muted'),
        contractPropRef('loop'),
        contractPropRef('aspectRatio'),
      ], 'video-playback'),
      __editorTitleKey: 'Video.group.playback',
    },
    {
      ...group('video-frames', [
        contractPropRef('frames', { customField: { type: 'json' } }),
        contractPropRef('jumpFrame'),
        contractPropRef('jumpBufferDuration'),
        contractPropRef('stopOnNextFrame'),
        contractPropRef('columnsCount'),
        contractPropRef('minPosterDimension', { customField: { type: 'json' } }),
        contractPropRef('splitPoster'),
      ], 'video-frames'),
      __editorTitleKey: 'Video.group.frames',
    },
    {
      ...group('video-extras', [
        contractPropRef('minVideoDuration'),
        contractPropRef('rates', { customField: { type: 'json' } }),
        contractPropRef('playerClassName'),
      ], 'video-extras'),
      __editorTitleKey: 'Video.group.extras',
    },
  ])
}

function buildNavPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('菜单模式与层级', [
        contractPropRef('mode', { clearable: true }),
        contractPropRef('stacked'),
        contractPropRef('accordion'),
        contractPropRef('defaultOpenLevel'),
        contractPropRef('level'),
        contractPropRef('indentSize'),
      ], 'nav-mode'),
      __editorTitleKey: 'Nav.group.mode',
    },
    {
      ...group('菜单数据与定位', [
        contractPropRef('links'),
        contractPropRef('body'),
        contractPropRef('source', { customField: { type: 'input-text' } }),
        contractPropRef('valueField'),
        contractPropRef('showKey'),
      ], 'nav-data'),
      __editorTitleKey: 'Nav.group.data',
    },
    {
      ...group('搜索、拖拽与交互', [
        contractPropRef('searchable'),
        contractPropRef('searchConfig'),
        contractPropRef('draggable'),
        contractPropRef('dragOnSameLevel', { visibleOn: 'this.draggable' }),
      ], 'nav-interact'),
      __editorTitleKey: 'Nav.group.interact',
    },
    {
      ...group('角标、操作与展开外观', [
        contractPropRef('expandPosition', { clearable: true }),
        contractPropRef('expandIcon', { customField: { type: 'input-text' } }),
        contractPropRef('itemBadge'),
        contractPropRef('itemActions'),
        contractPropRef('overflow'),
        contractPropRef('deferApi', { customField: { type: 'input-text' } }),
        contractPropRef('saveOrderApi', { customField: { type: 'input-text' } }),
        contractPropRef('name'),
      ], 'nav-items'),
      __editorTitleKey: 'Nav.group.items',
    },
  ], [
    {
      ...group('弹出层类名', [
        contractPropRef('popupClassName'),
      ], 'nav-css'),
      __editorTitleKey: 'Nav.group.css',
    },
    ...appearanceBody(),
  ])
}

function buildBreadcrumbPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('基本', [
        contractPropRef('separator'),
        contractPropRef('source', { customField: { type: 'input-text' } }),
        contractPropRef('labelMaxLength'),
        contractPropRef('tooltipPosition', { clearable: true }),
      ], 'breadcrumb-basic'),
      __editorTitleKey: 'Breadcrumb.group.basic',
    },
    {
      ...group('数据', [
        contractPropRef('items'),
        contractPropRef('links'),
        contractPropRef('options'),
      ], 'breadcrumb-data'),
      __editorTitleKey: 'Breadcrumb.group.data',
    },
  ], [
    {
      ...group('样式类名', [
        contractPropRef('itemClassName'),
        contractPropRef('separatorClassName'),
        contractPropRef('dropdownClassName'),
        contractPropRef('dropdownItemClassName'),
      ], 'breadcrumb-css'),
      __editorTitleKey: 'Breadcrumb.group.css',
    },
    ...appearanceBody(),
  ])
}

function buildAnchorNavPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('锚点设置', [
        contractPropRef('links'),
        contractPropRef('active', { customField: { type: 'input-text', pipeOut: numericStringOut } }),
      ], 'anchor-nav-basic'),
      __editorTitleKey: 'AnchorNav.group.basic',
    },
  ], [
    {
      ...group('锚点类名', [
        contractPropRef('linkClassName'),
        contractPropRef('sectionClassName'),
      ], 'anchor-nav-css'),
      __editorTitleKey: 'AnchorNav.group.css',
    },
    ...appearanceBody(),
  ])
}

function buildTooltipWrapperPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('提示内容', [
        contractPropRef('title', { customField: { type: 'input-text' } }),
        contractPropRef('content', { customField: { type: 'input-text' } }),
        contractPropRef('tooltip', { customField: { type: 'input-text' } }),
        contractPropRef('body'),
      ], 'tooltip-wrapper-content'),
      __editorTitleKey: 'TooltipWrapper.group.content',
    },
    {
      ...group('触发与位置', [
        contractPropRef('placement', { clearable: true }),
        contractPropRef('trigger'),
        contractPropRef('tooltipTheme', { clearable: true }),
        contractPropRef('inline'),
        contractPropRef('wrapperComponent'),
      ], 'tooltip-wrapper-trigger'),
      __editorTitleKey: 'TooltipWrapper.group.trigger',
    },
    {
      ...group('浮层细节', [
        contractPropRef('showArrow'),
        contractPropRef('enterable'),
        contractPropRef('rootClose'),
        contractPropRef('mouseEnterDelay'),
        contractPropRef('offset'),
        contractPropRef('tooltipStyle'),
        contractPropRef('popOverContainerSelector'),
      ], 'tooltip-wrapper-advanced'),
      __editorTitleKey: 'TooltipWrapper.group.advanced',
    },
  ], [
    {
      ...group('浮层样式类名', [
        contractPropRef('tooltipClassName'),
        contractPropRef('tooltipArrowClassName'),
        contractPropRef('tooltipBodyClassName'),
      ], 'tooltip-wrapper-css'),
      __editorTitleKey: 'TooltipWrapper.group.css',
    },
    ...appearanceBody(),
  ])
}

function buildCustomPanel(): SchemaObject[] {
  const codeField = (name: string) => contractPropRef(name, { customField: { type: 'textarea', minRows: 4 } })
  return panelBody([
    {
      ...group('HTML 与内容', [
        codeField('html'),
        contractPropRef('body'),
      ], 'custom-content'),
      __editorTitleKey: 'Custom.group.content',
    },
    {
      ...group('生命周期钩子', [
        codeField('onMount'),
        codeField('onUpdate'),
        codeField('onUnmount'),
      ], 'custom-hooks'),
      __editorTitleKey: 'Custom.group.hooks',
    },
    {
      ...group('数据与标识', [
        contractPropRef('name'),
        contractPropRef('value'),
        contractPropRef('id'),
        contractPropRef('wrapperComponent'),
        contractPropRef('cssVars'),
      ], 'custom-data'),
      __editorTitleKey: 'Custom.group.data',
    },
  ], appearanceBody())
}

export function popOverHostPropertyPanelLayout(): SchemaObject[] {
  return panelBody([
    {
      ...group('弹出提示配置', [
        contractPropRef('popOver', { customField: { type: 'input-text' } }),
        contractPropRef('popOverEnable'),
        contractPropRef('popOverEnableOn'),
      ], 'popover-host-config'),
      __editorTitleKey: 'PopOver.group.host',
    },
  ], appearanceBody())
}

/** toast 配置对象宿主路径槽位（toast.* 写回宿主 schema.toast）；非独立 renderer，不入 PANEL_BUILDERS。 */
export function toastHostPropertyPanelLayout(): SchemaObject[] {
  return panelBody([
    {
      ...group('toast-host-basic', [
        contractPropRef('items', { bindPath: 'toast.items', customField: { type: 'json' } }),
        contractPropRef('title', {
          bindPath: 'toast.title',
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
      ], 'toast-host-basic'),
      __editorTitleKey: 'Toast.group.basic',
    },
    {
      ...group('toast-host-display', [
        contractPropRef('position', { bindPath: 'toast.position' }),
        contractPropRef('timeout', { bindPath: 'toast.timeout' }),
        contractPropRef('closeButton', { bindPath: 'toast.closeButton' }),
        contractPropRef('showIcon', { bindPath: 'toast.showIcon' }),
        contractPropRef('allowHtml', { bindPath: 'toast.allowHtml' }),
        contractPropRef('level', { bindPath: 'toast.level' }),
      ], 'toast-host-display'),
      __editorTitleKey: 'Toast.group.display',
    },
    {
      ...group('toast-host-aliases', [
        contractPropRef('msg', { bindPath: 'toast.msg' }),
      ], 'toast-host-aliases'),
      __editorTitleKey: 'Toast.group.aliases',
    },
  ], appearanceBody())
}

/** badge 角标对象宿主路径槽位（badge.* 写回宿主 schema.badge）；非独立 renderer，不入 PANEL_BUILDERS。 */
export function badgeHostPropertyPanelLayout(): SchemaObject[] {
  return panelBody([
    {
      ...group('badge-host-basic', [
        contractPropRef('mode', { bindPath: 'badge.mode' }),
        contractPropRef('text', {
          bindPath: 'badge.text',
          customField: { type: 'input-text', pipeOut: numericStringOut, __editorKeepEmptyString: true },
        }),
        contractPropRef('value', {
          bindPath: 'badge.value',
          customField: { type: 'input-text', pipeOut: numericStringOut, __editorKeepEmptyString: true },
        }),
      ], 'badge-host-basic'),
      __editorTitleKey: 'Badge.group.basic',
    },
    {
      ...group('badge-host-appearance', [
        contractPropRef('size', { bindPath: 'badge.size' }),
        contractPropRef('level', { bindPath: 'badge.level' }),
        contractPropRef('overflowCount', { bindPath: 'badge.overflowCount' }),
        contractPropRef('position', { bindPath: 'badge.position' }),
        contractPropRef('offset', { bindPath: 'badge.offset', customField: { type: 'json' } }),
        contractPropRef('animation', { bindPath: 'badge.animation' }),
        contractPropRef('visibleOn', { bindPath: 'badge.visibleOn' }),
      ], 'badge-host-appearance'),
      __editorTitleKey: 'Badge.group.appearance',
    },
    {
      ...group('badge-host-custom', [
        contractPropRef('className', { bindPath: 'badge.className' }),
        contractPropRef('style', { bindPath: 'badge.style', customField: { type: 'json' } }),
      ], 'badge-host-custom'),
      __editorTitleKey: 'Badge.group.custom',
    },
  ], [])
}

function buildCollapseGroupPanel(): SchemaObject[] {
  return panelBody(
    [
      {
        ...group('折叠选项', [
          contractPropRef('accordion'),
          contractPropRef('activeKey', { customField: { type: 'input-text', pipeOut: numericStringOut } }),
          contractPropRef('expandIconPosition', { clearable: true }),
        ], 'collapse-group-options'),
        __editorTitleKey: 'CollapseGroup.group.options',
      },
      {
        ...group('分组子项', [
          contractPropRef('body'),
          contractPropRef('accordions'),
          contractPropRef('expandIcon'),
        ], 'collapse-group-items'),
        __editorTitleKey: 'CollapseGroup.group.items',
      },
    ],
    appearanceBody(),
  )
}

function buildCollapsePanel(): SchemaObject[] {
  const titleRef = (name: string) =>
    contractPropRef(name, { customField: { type: 'input-text', __editorKeepEmptyString: true } })
  return panelBody(
    [
      {
        ...group('折叠行为', [
          contractPropRef('collapsed'),
          contractPropRef('collapsable'),
          contractPropRef('showArrow'),
          contractPropRef('expandIconPosition', { clearable: true }),
          contractPropRef('active'),
          contractPropRef('mountOnEnter'),
          contractPropRef('enableFieldSetStyle'),
        ], 'collapse-behavior'),
        __editorTitleKey: 'Collapse.group.behavior',
      },
      {
        ...group('标题与内容', [
          titleRef('title'),
          titleRef('header'),
          titleRef('label'),
          contractPropRef('key', { customField: { type: 'input-text', pipeOut: numericStringOut } }),
          contractPropRef('body'),
          contractPropRef('expandIcon'),
        ], 'collapse-header-body'),
        __editorTitleKey: 'Collapse.group.headerContent',
      },
    ],
    [
      {
        ...group('标题区样式', [contractPropRef('headingClassName')], 'collapse-heading-style'),
        __editorTitleKey: 'Collapse.group.headingStyle',
      },
      {
        ...group('内容区样式', [contractPropRef('bodyClassName')], 'collapse-body-style'),
        __editorTitleKey: 'Collapse.group.bodyStyle',
      },
      ...appearanceBody(),
    ],
  )
}

function buildColorPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('颜色', [
        contractPropRef('value', {
          customField: { type: 'input-text', __editorKeepEmptyString: true },
        }),
        contractPropRef('name'),
        contractPropRef('showValue'),
      ], 'color-basic'),
      __editorTitleKey: 'Color.group.basic',
    },
  ])
}

function buildNumberPanel(): SchemaObject[] {
  const percentRef = contractPropRef('percent', {
    customField: {
      type: 'input-text',
      placeholder: 'true / false / 2',
      pipeIn: (value: unknown) => (value === true ? 'true' : value === false ? 'false' : value),
      pipeOut: (value: unknown) => {
        if (typeof value !== 'string') return value
        const trimmed = value.trim()
        if (trimmed === '') return undefined
        if (trimmed === 'true') return true
        if (trimmed === 'false') return false
        const numeric = Number(trimmed)
        return Number.isFinite(numeric) ? numeric : value
      },
    },
  })
  return panelBody([
    {
      ...group('数值', [
        sentinelContractPropRef('value'),
        contractPropRef('name'),
        contractPropRef('precision'),
        percentRef,
      ], 'number-basic'),
      __editorTitleKey: 'Number.group.basic',
    },
    {
      ...group('格式与单位', [
        contractPropRef('prefix'),
        contractPropRef('suffix'),
        contractPropRef('kilobitSeparator'),
        contractPropRef('unitOptions', { customField: { type: 'json' } }),
      ], 'number-format'),
      __editorTitleKey: 'Number.group.format',
    },
  ])
}

function buildIconPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('图标与内容', [
        contractPropRef('icon'),
        contractPropRef('vendor'),
      ], 'icon-content'),
      __editorTitleKey: 'Icon.group.content',
    },
    {
      ...group('角标', [
        contractPropRef('badge', { customField: { type: 'json' } }),
      ], 'icon-overlay'),
      __editorTitleKey: 'Icon.group.overlay',
    },
  ])
}

function buildProgressPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('进度与类型', [
        sentinelContractPropRef('value'),
        contractPropRef('name'),
        contractPropRef('source'),
        contractPropRef('mode', { clearable: true }),
      ], 'progress-basic'),
      __editorTitleKey: 'Progress.group.basic',
    },
    {
      ...group('显示与模板', [
        contractPropRef('showLabel'),
        contractPropRef('valueTpl'),
      ], 'progress-display'),
      __editorTitleKey: 'Progress.group.display',
    },
    {
      ...group('样式细节', [
        contractPropRef('stripe'),
        contractPropRef('animate'),
        contractPropRef('strokeWidth'),
        contractPropRef('gapDegree'),
        contractPropRef('gapPosition', { clearable: true }),
        contractPropRef('map', { customField: { type: 'json' } }),
        contractPropRef('threshold', { customField: { type: 'json' } }),
        contractPropRef('showThresholdText'),
      ], 'progress-style'),
      __editorTitleKey: 'Progress.group.style',
    },
  ])
}

function buildQRCodePanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('内容与占位', [
        contractPropRef('value', {
          customField: { type: 'textarea', minRows: 2, maxRows: 6 },
        }),
        contractPropRef('name'),
        contractPropRef('source'),
        contractPropRef('placeholder'),
      ], 'qrcode-content'),
      __editorTitleKey: 'QRCode.group.content',
    },
    {
      ...group('尺寸与颜色', [
        contractPropRef('qrcodeClassName'),
        contractPropRef('codeSize'),
        contractPropRef('backgroundColor'),
        contractPropRef('foregroundColor'),
        contractPropRef('mode', { clearable: true }),
        contractPropRef('level', { clearable: true }),
      ], 'qrcode-render'),
      __editorTitleKey: 'QRCode.group.render',
    },
    {
      ...group('码眼与码点', [
        contractPropRef('imageSettings', { customField: { type: 'json' } }),
        contractPropRef('eyeType', { clearable: true }),
        contractPropRef('eyeBorderColor'),
        contractPropRef('eyeBorderSize', { clearable: true }),
        contractPropRef('eyeInnerColor'),
        contractPropRef('pointType', { clearable: true }),
        contractPropRef('pointSize', { clearable: true }),
      ], 'qrcode-styling'),
      __editorTitleKey: 'QRCode.group.styling',
    },
  ])
}

function buildBarCodePanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('内容', [
        contractPropRef('value', {
          customField: { type: 'input-text', __editorKeepEmptyString: true },
        }),
        contractPropRef('name'),
      ], 'barcode-content'),
      __editorTitleKey: 'BarCode.group.content',
    },
    {
      ...group('条码选项', [
        contractPropRef('options', { customField: { type: 'json' } }),
      ], 'barcode-options'),
      __editorTitleKey: 'BarCode.group.options',
    },
  ])
}

function buildStatusPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('状态与取值', [
        sentinelContractPropRef('value'),
        contractPropRef('name'),
        contractPropRef('data', { customField: { type: 'json' } }),
      ], 'status-basic'),
      __editorTitleKey: 'Status.group.basic',
    },
    {
      ...group('映射配置', [
        contractPropRef('source', { customField: { type: 'json' } }),
        contractPropRef('map', { customField: { type: 'json' } }),
        contractPropRef('labelMap', { customField: { type: 'json' } }),
      ], 'status-mapping'),
      __editorTitleKey: 'Status.group.mapping',
    },
  ])
}

function buildTagPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('内容', [
        contractPropRef('label', {
          customField: { type: 'input-text', __editorKeepEmptyString: true },
        }),
        sentinelContractPropRef('value'),
        contractPropRef('name'),
      ], 'tag-content'),
      __editorTitleKey: 'Tag.group.content',
    },
    {
      ...group('外观', [
        contractPropRef('displayMode', { clearable: true }),
        contractPropRef('color'),
        contractPropRef('icon'),
        contractPropRef('closeIcon'),
      ], 'tag-appearance'),
      __editorTitleKey: 'Tag.group.appearance',
    },
    {
      ...group('行为', [
        contractPropRef('closable'),
        contractPropRef('checkable'),
        contractPropRef('disabled'),
      ], 'tag-behavior'),
      __editorTitleKey: 'Tag.group.behavior',
    },
  ])
}

function buildCalendarPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('值与格式', [
        sentinelContractPropRef('value'),
        contractPropRef('name'),
        contractPropRef('format'),
        contractPropRef('valueFormat'),
      ], 'calendar-basic'),
      __editorTitleKey: 'Calendar.group.basic',
    },
    {
      ...group('日程与动作', [
        contractPropRef('schedules', { customField: { type: 'json' } }),
        contractPropRef('scheduleClassNames', { customField: { type: 'json' } }),
        contractPropRef('scheduleAction'),
      ], 'calendar-schedules'),
      __editorTitleKey: 'Calendar.group.schedules',
    },
    {
      ...group('视图与样式', [
        contractPropRef('todayActiveStyle', { customField: { type: 'json' } }),
      ], 'calendar-view'),
      __editorTitleKey: 'Calendar.group.view',
    },
  ])
}

function buildSparklinePanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('数据与字段', [
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('name'),
        contractPropRef('source'),
      ], 'sparkline-basic'),
      __editorTitleKey: 'Sparkline.group.basic',
    },
    {
      ...group('尺寸与占位', [
        contractPropRef('width'),
        contractPropRef('height'),
      ], 'sparkline-display'),
      __editorTitleKey: 'Sparkline.group.display',
    },
    {
      ...group('点击行为', [
        contractPropRef('clickAction'),
      ], 'sparkline-action'),
      __editorTitleKey: 'Sparkline.group.action',
    },
  ])
}

function buildTimelinePanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('数据与方向', [
        contractPropRef('items', { customField: { type: 'json' } }),
        contractPropRef('source', { customField: { type: 'json' } }),
        contractPropRef('name'),
        contractPropRef('direction', { clearable: true }),
        contractPropRef('mode', { clearable: true }),
        contractPropRef('reverse'),
      ], 'timeline-basic'),
      __editorTitleKey: 'Timeline.group.basic',
    },
    {
      ...group('字段名', [
        contractPropRef('indexKeyName'),
      ], 'timeline-fields'),
      __editorTitleKey: 'Timeline.group.fields',
    },
    {
      ...group('模板与样式', [
        contractPropRef('itemTitleSchema'),
        contractPropRef('cardSchema'),
        contractPropRef('itemClassName'),
        contractPropRef('timeClassName'),
        contractPropRef('titleClassName'),
        contractPropRef('detailClassName'),
        contractPropRef('iconClassName'),
      ], 'timeline-templates'),
      __editorTitleKey: 'Timeline.group.templates',
    },
  ])
}

function buildShapePanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('形状与尺寸', [
        contractPropRef('shapeType'),
        contractPropRef('width'),
        contractPropRef('height'),
      ], 'shape-basic'),
      __editorTitleKey: 'Shape.group.basic',
    },
    {
      ...group('填充与描边', [
        contractPropRef('color'),
        contractPropRef('stroke'),
        contractPropRef('strokeType', { clearable: true }),
      ], 'shape-appearance'),
      __editorTitleKey: 'Shape.group.appearance',
    },
    {
      ...group('自定义几何', [
        contractPropRef('radius', {
          customField: { type: 'input-text', pipeOut: numericStringOut },
        }),
        contractPropRef('paths', { customField: { type: 'json' } }),
      ], 'shape-custom'),
      __editorTitleKey: 'Shape.group.custom',
    },
  ])
}

function buildSliderPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('内容与宽度', [
        contractPropRef('body'),
        contractPropRef('left'),
        contractPropRef('right'),
        contractPropRef('bodyWidth'),
      ], 'slider-basic'),
      __editorTitleKey: 'Slider.group.basic',
    },
    {
      ...group('交互行为', [
        contractPropRef('mobileUI'),
      ], 'slider-behavior'),
      __editorTitleKey: 'Slider.group.behavior',
    },
  ])
}

function buildMappingPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('值与占位', [
        contractPropRef('name'),
        sentinelContractPropRef('value'),
        contractPropRef('defaultValue'),
      ], 'mapping-basic'),
      __editorTitleKey: 'Mapping.group.basic',
    },
    {
      ...group('映射配置', [
        contractPropRef('map', { customField: { type: 'json' } }),
        contractPropRef('source', {
          customField: { type: 'api-config-control', panelCustomControl: true },
        }),
        contractPropRef('valueField'),
        contractPropRef('labelField'),
        contractPropRef('itemSchema'),
        contractPropRef('data', { customField: { type: 'json' } }),
      ], 'mapping-map'),
      __editorTitleKey: 'Mapping.group.mapping',
    },
  ])
}

function buildStepsPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('步骤与数据', [
        contractPropRef('steps', { customField: { type: 'json' } }),
        contractPropRef('options', { customField: { type: 'json' } }),
        contractPropRef('source', { customField: { type: 'json' } }),
        contractPropRef('name'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('status'),
      ], 'steps-basic'),
      __editorTitleKey: 'Steps.group.basic',
    },
    {
      ...group('显示与布局', [
        contractPropRef('mode', { clearable: true }),
        contractPropRef('labelPlacement', { clearable: true }),
        contractPropRef('progressDot'),
        contractPropRef('mobileUI'),
      ], 'steps-display'),
      __editorTitleKey: 'Steps.group.display',
    },
    {
      ...group('文案样式', [
        contractPropRef('iconClassName'),
        contractPropRef('titleClassName'),
        contractPropRef('subTitleClassName'),
        contractPropRef('descriptionClassName'),
      ], 'steps-style'),
      __editorTitleKey: 'Steps.group.style',
    },
  ])
}

function buildChartPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('数据源与配置', [
        contractPropRef('api', { customField: { type: 'api-config-control', panelCustomControl: true } }),
        contractPropRef('source', { customField: { type: 'json' } }),
        contractPropRef('config', { customField: { type: 'json' } }),
        contractPropRef('chart', { customField: { type: 'json' } }),
        contractPropRef('dataFilter'),
        contractPropRef('data', { customField: { type: 'json' } }),
        contractPropRef('clickAction'),
      ], 'chart-data'),
      __editorTitleKey: 'Chart.group.data',
    },
    {
      ...group('尺寸与加载', [
        contractPropRef('height'),
        contractPropRef('width'),
        contractPropRef('replaceChartOption'),
        contractPropRef('trackExpression'),
        contractPropRef('interval'),
        contractPropRef('unMountOnHidden'),
        contractPropRef('name'),
      ], 'chart-display'),
      __editorTitleKey: 'Chart.group.display',
    },
    {
      ...group('主题与数据', [
        contractPropRef('chartTheme', { customField: { type: 'json' } }),
        contractPropRef('mapURL', { customField: { type: 'json' } }),
        contractPropRef('mapName'),
        contractPropRef('disableDataMapping'),
      ], 'chart-theme'),
      __editorTitleKey: 'Chart.group.theme',
    },
  ])
}

function buildButtonPanel(): SchemaObject[] {
  return panelBody([
    group('基本', [
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'label' },
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'icon', placeholder: '如 fa-check' },
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'rightIcon' },
      {
        type: CONTRACT_PROPERTY_REF_TYPE,
        name: 'tooltip',
        customField: { type: 'input-text', __editorKeepEmptyString: true },
      },
      {
        type: CONTRACT_PROPERTY_REF_TYPE,
        name: 'disabledTip',
        customField: { type: 'input-text', __editorKeepEmptyString: true },
      },
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'tooltipPlacement' },
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'confirmText' },
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'confirmTitle' },
    ]),
    group('点击动作', [
      {
        type: CONTRACT_PROPERTY_REF_TYPE,
        name: 'actionType',
        placeholderKey: 'Action.property.actionType.placeholder',
      },
      {
        type: CONTRACT_PROPERTY_REF_TYPE,
        name: 'api',
        hiddenOn: "actionType && actionType !== 'ajax'",
        customField: { type: 'input-text', __editorKeepEmptyString: true },
      },
      {
        type: CONTRACT_PROPERTY_REF_TYPE,
        name: 'msg',
        hiddenOn: "actionType && actionType !== 'toast'",
      },
      {
        type: CONTRACT_PROPERTY_REF_TYPE,
        name: 'url',
        hiddenOn: "actionType !== 'url' && actionType !== 'link'",
      },
    ]),
  ], [
    appearanceGroup('基本', [
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'level' },
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'activeLevel', visibleOn: 'this.active' },
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'size', control: 'button-group-select', size: 'xs' },
    ]),
    {
      type: CONTRACT_STYLE_REF_TYPE,
      className: 'className',
    },
    {
      type: CONTRACT_STYLE_REF_TYPE,
      className: 'iconClassName',
      extra: [
        {
          type: 'select',
          name: 'themeCss.iconClassName.iconSize',
          label: '',
          __editorLabelKey: 'Action.style.iconSize',
          __editorPlaceholderKey: 'Action.style.iconSize',
          options: themeSizeOptionContracts(),
        },
      ],
    },
  ])
}

function buildButtonGroupPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('按钮组', [
        contractPropRef('btnLevel', { clearable: true }),
        contractPropRef('size', { clearable: true }),
        contractPropRef('vertical'),
        contractPropRef('tiled'),
      ], 'button-group-options'),
      __editorTitleKey: 'ButtonGroup.group.options',
    },
    {
      ...group('按钮集合', [
        { ...buttonsListField(), __editorLabelKey: 'ButtonGroup.property.buttons' },
      ], 'button-group-items'),
      __editorTitleKey: 'ButtonGroup.group.items',
    },
  ], appearanceBody())
}

function buildButtonToolbarPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('按钮与标题', [
        contractPropRef('name'),
        contractPropRef('label'),
        contractPropRef('labelRemark'),
        contractPropRef('remark'),
        contractPropRef('description'),
        { ...buttonsListField(), __editorLabelKey: 'ButtonToolbar.property.buttons' },
      ], 'button-toolbar-basic'),
      __editorTitleKey: 'ButtonToolbar.group.basic',
    },
    {
      ...group('校验', [
        contractPropRef('required'),
        contractPropRef('validateOnChange'),
      ], 'button-toolbar-validation'),
      __editorTitleKey: 'ButtonToolbar.group.validation',
    },
  ], [
    {
      ...group('表单项外观', [
        contractPropRef('mode', { clearable: true }),
        contractPropRef('labelAlign', { clearable: true }),
        contractPropRef('labelWidth', { customField: { type: 'input-text' } }),
        contractPropRef('labelClassName'),
        contractPropRef('descriptionClassName'),
        contractPropRef('inputClassName'),
      ], 'button-toolbar-appearance-form'),
      __editorTitleKey: 'ButtonToolbar.group.appearanceFormItem',
    },
    ...appearanceBody(),
  ])
}

function buildEachPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('each-data', [
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('source', { customField: { type: 'json' } }),
        contractPropRef('name'),
      ], 'each-data'),
      __editorTitleKey: 'Each.group.data',
    },
    {
      ...group('each-template', [
        contractPropRef('items', { customField: { type: 'json' } }),
        contractPropRef('body', { customField: { type: 'json' } }),
        contractPropRef('placeholder'),
      ], 'each-template'),
      __editorTitleKey: 'Each.group.template',
    },
    {
      ...group('each-variables', [
        contractPropRef('itemKeyName'),
        sentinelContractPropRef('maxLength'),
      ], 'each-variables'),
      __editorTitleKey: 'Each.group.variables',
    },
  ])
}

function buildCardPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('card-basic', [
        contractPropRef('header', { customField: { type: 'json' } }),
        contractPropRef('title', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('subTitle', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('description', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('desc', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('avatar'),
        contractPropRef('avatarText'),
        sentinelContractPropRef('highlight'),
      ], 'card-basic'),
      __editorTitleKey: 'Card.group.basic',
    },
    {
      ...group('card-content', [
        contractPropRef('body', { customField: { type: 'json' } }),
        contractPropRef('media', { customField: { type: 'json' } }),
        contractPropRef('mediaPosition'),
        contractPropRef('href'),
        contractPropRef('blank'),
      ], 'card-content'),
      __editorTitleKey: 'Card.group.content',
    },
    {
      ...group('card-actions', [
        contractPropRef('actions', { customField: { type: 'json' } }),
        contractPropRef('actionsCount'),
        contractPropRef('toolbar', { customField: { type: 'json' } }),
        contractPropRef('itemAction'),
        contractPropRef('secondary', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
      ], 'card-actions'),
      __editorTitleKey: 'Card.group.actions',
    },
    {
      ...group('card-classes', [
        contractPropRef('bodyClassName'),
        contractPropRef('footerClassName'),
        contractPropRef('secondaryClassName'),
        contractPropRef('headerClassName'),
        contractPropRef('titleClassName'),
        contractPropRef('subTitleClassName'),
        contractPropRef('descriptionClassName'),
        contractPropRef('imageClassName'),
      ], 'card-classes'),
      __editorTitleKey: 'Card.group.classes',
    },
    {
      ...group('card-behavior', [
        contractPropRef('dragging'),
        contractPropRef('selectable'),
        contractPropRef('checkable'),
        contractPropRef('selected'),
        contractPropRef('hideCheckToggler'),
        contractPropRef('useCardLabel'),
      ], 'card-behavior'),
      __editorTitleKey: 'Card.group.behavior',
    },
  ])
}

function buildCardsPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('cards-basic', [
        contractPropRef('card', { customField: { type: 'json' } }),
        contractPropRef('source', { customField: { type: 'json' } }),
        sentinelContractPropRef('placeholder'),
        contractPropRef('title', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
      ], 'cards-basic'),
      __editorTitleKey: 'Cards.group.basic',
    },
    {
      ...group('cards-sections', [
        contractPropRef('header', { customField: { type: 'json' } }),
        contractPropRef('footer', { customField: { type: 'json' } }),
        contractPropRef('headerClassName'),
        contractPropRef('footerClassName'),
      ], 'cards-sections'),
      __editorTitleKey: 'Cards.group.sections',
    },
    {
      ...group('cards-layout', [
        sentinelContractPropRef('itemClassName'),
        contractPropRef('columnsCount'),
        contractPropRef('masonryLayout'),
      ], 'cards-layout'),
      __editorTitleKey: 'Cards.group.layout',
    },
    {
      ...group('cards-selection', [
        contractPropRef('selectable'),
        contractPropRef('multiple'),
        contractPropRef('checkOnItemClick'),
        contractPropRef('hideCheckToggler'),
        contractPropRef('hideQuickSaveBtn'),
      ], 'cards-selection'),
      __editorTitleKey: 'Cards.group.selection',
    },
  ])
}

function buildCarouselPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('carousel-data', [
        contractPropRef('options', { customField: { type: 'json' } }),
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('name'),
        contractPropRef('itemSchema'),
        contractPropRef('placeholder'),
      ], 'carousel-data'),
      __editorTitleKey: 'Carousel.group.data',
    },
    {
      ...group('carousel-playback', [
        contractPropRef('auto'),
        sentinelContractPropRef('interval'),
        sentinelContractPropRef('duration'),
        contractPropRef('controlsTheme'),
        contractPropRef('animation'),
        contractPropRef('loop'),
        contractPropRef('mouseEvent'),
      ], 'carousel-playback'),
      __editorTitleKey: 'Carousel.group.playback',
    },
    {
      ...group('carousel-layout', [
        sentinelContractPropRef('width'),
        sentinelContractPropRef('height'),
        contractPropRef('direction'),
        contractPropRef('thumbMode'),
        contractPropRef('multiple', { customField: { type: 'json' } }),
      ], 'carousel-layout'),
      __editorTitleKey: 'Carousel.group.layout',
    },
    {
      ...group('carousel-controls', [
        contractPropRef('controls', { customField: { type: 'json' } }),
        contractPropRef('icons', { customField: { type: 'json' } }),
      ], 'carousel-controls'),
      __editorTitleKey: 'Carousel.group.controls',
    },
  ])
}

function buildGridNavPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('grid-nav-data', [
        contractPropRef('options', { customField: { type: 'json' } }),
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('name'),
        contractPropRef('source'),
      ], 'grid-nav-data'),
      __editorTitleKey: 'GridNav.group.data',
    },
    {
      ...group('grid-nav-layout', [
        contractPropRef('columnNum'),
        sentinelContractPropRef('gutter'),
        contractPropRef('direction'),
        contractPropRef('square'),
        contractPropRef('center'),
        contractPropRef('border'),
        contractPropRef('iconRatio'),
      ], 'grid-nav-layout'),
      __editorTitleKey: 'GridNav.group.layout',
    },
    {
      ...group('grid-nav-items', [
        sentinelContractPropRef('itemClassName'),
        sentinelContractPropRef('contentClassName'),
      ], 'grid-nav-items'),
      __editorTitleKey: 'GridNav.group.items',
    },
  ])
}

function buildListPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('list-data', [
        contractPropRef('source', { customField: { type: 'json' } }),
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('name'),
        sentinelContractPropRef('maxLength'),
      ], 'list-data'),
      __editorTitleKey: 'List.group.data',
    },
    {
      ...group('list-template', [
        contractPropRef('title', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('listItem', { customField: { type: 'json' } }),
        contractPropRef('placeholder'),
      ], 'list-template'),
      __editorTitleKey: 'List.group.template',
    },
    {
      ...group('list-sections', [
        contractPropRef('header', { customField: { type: 'json' } }),
        contractPropRef('footer', { customField: { type: 'json' } }),
        contractPropRef('headerClassName'),
        contractPropRef('footerClassName'),
      ], 'list-sections'),
      __editorTitleKey: 'List.group.sections',
    },
    {
      ...group('list-index', [
        contractPropRef('showIndexBar'),
        contractPropRef('indexField'),
      ], 'list-index'),
      __editorTitleKey: 'List.group.index',
    },
    {
      ...group('list-selection', [
        contractPropRef('selectable'),
        contractPropRef('multiple'),
        contractPropRef('checkOnItemClick'),
        contractPropRef('itemAction'),
      ], 'list-selection'),
      __editorTitleKey: 'List.group.selection',
    },
    {
      ...group('list-classes', [
        contractPropRef('itemClassName'),
        contractPropRef('innerClassName'),
      ], 'list-classes'),
      __editorTitleKey: 'List.group.classes',
    },
  ])
}

function buildSearchBoxPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('字段与搜索目标', [
        contractPropRef('name'),
        contractPropRef('placeholder'),
        contractPropRef('target'),
        sentinelContractPropRef('value'),
      ], 'search-box-basic'),
      __editorTitleKey: 'SearchBox.group.basic',
    },
    {
      ...group('交互与加载', [
        contractPropRef('mini'),
        contractPropRef('enhance'),
        contractPropRef('clearable'),
        contractPropRef('searchImediately'),
        contractPropRef('clearAndSubmit'),
        contractPropRef('loading'),
        contractPropRef('loadingOn'),
      ], 'search-box-behavior'),
      __editorTitleKey: 'SearchBox.group.behavior',
    },
    {
      ...group('搜索历史', [
        contractPropRef('history', { customField: { type: 'json' } }),
      ], 'search-box-history'),
      __editorTitleKey: 'SearchBox.group.history',
    },
  ])
}

function buildDropdownButtonPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('按钮外观与文案', [
        contractPropRef('label'),
        contractPropRef('level', { clearable: true }),
        contractPropRef('size', { clearable: true }),
        contractPropRef('icon'),
        contractPropRef('rightIcon'),
        contractPropRef('block'),
        contractPropRef('iconOnly'),
        contractPropRef('hideCaret'),
      ], 'dropdown-button-look'),
      __editorTitleKey: 'DropdownButton.group.look',
    },
    {
      ...group('菜单与交互', [
        { ...buttonsListField(), __editorLabelKey: 'DropdownButton.property.buttons' },
        contractPropRef('trigger', { clearable: true }),
        contractPropRef('align', { clearable: true }),
        contractPropRef('defaultIsOpened'),
        contractPropRef('closeOnClick'),
        contractPropRef('closeOnOutside'),
        contractPropRef('body'),
      ], 'dropdown-button-menu'),
      __editorTitleKey: 'DropdownButton.group.menu',
    },
    {
      ...group('提示', [
        contractPropRef('tooltip', { customField: { type: 'input-text' } }),
        contractPropRef('disabledTip', { customField: { type: 'input-text' } }),
        contractPropRef('title', { customField: { type: 'input-text' } }),
        contractPropRef('tooltipPlacement', { clearable: true }),
        contractPropRef('placement', { clearable: true }),
        contractPropRef('tooltipRootClose'),
      ], 'dropdown-button-tip'),
      __editorTitleKey: 'DropdownButton.group.tip',
    },
  ], [
    {
      ...group('按钮与菜单类名', [
        contractPropRef('btnClassName'),
        contractPropRef('menuClassName'),
      ], 'dropdown-button-css'),
      __editorTitleKey: 'DropdownButton.group.css',
    },
    ...appearanceBody(),
  ])
}

function buildRemarkPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('提示内容与图标', [
        contractPropRef('content', { customField: { type: 'textarea', minRows: 2, maxRows: 6 } }),
        contractPropRef('title'),
        contractPropRef('body', { customField: { type: 'textarea', minRows: 2, maxRows: 4 } }),
        contractPropRef('tooltip', { customField: { type: 'json' } }),
        contractPropRef('label'),
        contractPropRef('icon'),
        contractPropRef('shape', { clearable: true }),
      ], 'remark-content'),
      __editorTitleKey: 'Remark.group.content',
    },
    {
      ...group('触发与浮层行为', [
        contractPropRef('placement', { clearable: true }),
        contractPropRef('trigger', { customField: { type: 'json' } }),
        contractPropRef('rootClose'),
        contractPropRef('delay', { customField: { type: 'json' } }),
        contractPropRef('mouseEnterDelay'),
        contractPropRef('mouseLeaveDelay'),
        contractPropRef('mobileUI'),
        contractPropRef('popOverContainerSelector'),
      ], 'remark-trigger'),
      __editorTitleKey: 'Remark.group.trigger',
    },
    {
      ...group('浮层外观', [
        contractPropRef('tooltipClassName'),
        contractPropRef('tooltipStyle', { customField: { type: 'json' } }),
        contractPropRef('tooltipTheme', { clearable: true }),
        contractPropRef('offset', { customField: { type: 'json' } }),
        contractPropRef('showArrow'),
        contractPropRef('enterable'),
        contractPropRef('tooltipBodyClassName'),
      ], 'remark-overlay'),
      __editorTitleKey: 'Remark.group.overlay',
    },
  ])
}

function buildPropertyPanelBody(): SchemaObject[] {
  return panelBody([
    {
      ...group('基本', [
        contractPropRef('title', { customField: { type: 'input-text', __editorKeepEmptyString: true } }),
        contractPropRef('column'),
        contractPropRef('mode', { clearable: true }),
      ], 'property-basic'),
      __editorTitleKey: 'Property.group.basic',
    },
    {
      ...group('数据与内容', [
        contractPropRef('items', { customField: { type: 'json' } }),
        contractPropRef('source', { customField: { type: 'json' } }),
      ], 'property-data'),
      __editorTitleKey: 'Property.group.data',
    },
    {
      ...group('样式配置', [
        contractPropRef('labelStyle', { customField: { type: 'json' } }),
        contractPropRef('contentStyle', { customField: { type: 'json' } }),
        contractPropRef('titleStyle', { customField: { type: 'json' } }),
      ], 'property-styles'),
      __editorTitleKey: 'Property.group.styles',
    },
  ])
}

function buildInputRatingPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup('Basic', formItemBasicContractRefs(null), 'input-rating-basic', 'InputRating.group.basic'),
      managedContractGroup('Score & interaction', [
        contractPropRef('value', { customField: { type: 'input-number', clearValueOnEmpty: true } }),
        contractPropRef('count'),
        contractPropRef('half'),
        contractPropRef('allowClear'),
        contractPropRef('readOnly'),
        contractPropRef('resetValue'),
      ], 'input-rating-score', 'InputRating.group.score'),
      managedContractGroup('Character, text & colors', [
        contractPropRef('char'),
        contractPropRef('texts'),
        contractPropRef('colors', { customField: { type: 'input-text', __editorKeepEmptyString: true } }),
        contractPropRef('inactiveColor'),
        contractPropRef('textPosition'),
        contractPropRef('charClassName'),
      ], 'input-rating-appearance', 'InputRating.group.appearance'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildFormulaPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup('Basic', [
        ...formItemBasicContractRefs(null).filter((n) => n.name === 'name'),
        contractPropRef('id'),
      ], 'formula-basic', 'Formula.group.basic'),
      managedContractGroup('Formula compute', [
        contractPropRef('formula', { customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true } }),
        contractPropRef('value'),
        contractPropRef('initSet'),
        contractPropRef('autoSet'),
      ], 'formula-compute', 'Formula.group.compute'),
      managedContractGroup('State', [
        contractPropRef('visible'),
        contractPropRef('visibleOn'),
        contractPropRef('disabled'),
        contractPropRef('disabledOn'),
      ], 'formula-state', 'Formula.group.state'),
    ],
    appearanceBody(),
  )
}

function buildInputArrayPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup('Basic', formItemBasicContractRefs(contractPropRef('placeholder')), 'input-array-basic', 'InputArray.group.basic'),
      managedContractGroup('Items & scaffold', [
        contractPropRef('value'),
        contractPropRef('items'),
        contractPropRef('item'),
        contractPropRef('scaffold'),
      ], 'input-array-items', 'InputArray.group.items'),
      managedContractGroup('Add / remove / sort', [
        contractPropRef('addable'),
        contractPropRef('addButtonText'),
        contractPropRef('removable'),
        contractPropRef('deleteApi', { customField: { type: 'api-config-control', panelCustomControl: true } }),
        contractPropRef('deleteConfirmText'),
        contractPropRef('draggable'),
        contractPropRef('minLength'),
        contractPropRef('maxLength'),
      ], 'input-array-behavior', 'InputArray.group.behavior'),
      managedContractGroup('Value format & classes', [
        contractPropRef('joinValues'),
        contractPropRef('delimiter'),
        contractPropRef('addButtonClassName'),
        contractPropRef('itemClassName'),
        contractPropRef('itemsWrapperClassName'),
      ], 'input-array-format', 'InputArray.group.format'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildInputKvPanel(): SchemaObject[] {
  return panelBody([
    managedContractGroup(
      'Basic',
      formItemBasicContractRefs(contractPropRef('placeholder')),
      'input-kv-basic',
      'InputKV.group.basic',
    ),
    managedContractGroup(
      'Key-value settings',
      [
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('valueType'),
        contractPropRef('keyPlaceholder'),
        contractPropRef('valuePlaceholder'),
        contractPropRef('keySchema', { customField: { type: 'json' } }),
        contractPropRef('valueSchema', { customField: { type: 'json' } }),
        contractPropRef('defaultValue', { customField: { type: 'input-text' } }),
        contractPropRef('autoParseJSON'),
      ],
      'input-kv-value',
      'InputKV.group.value',
    ),
    managedContractGroup(
      'Add, remove and sort',
      [
        contractPropRef('scaffold', { customField: { type: 'json' } }),
        contractPropRef('addable'),
        contractPropRef('addButtonText'),
        contractPropRef('addButtonClassName'),
        contractPropRef('removable'),
        apiConfigContractPropRef('deleteApi'),
        contractPropRef('deleteConfirmText'),
        contractPropRef('draggable'),
        contractPropRef('draggableTip'),
        contractPropRef('minLength', { customField: { type: 'input-text' } }),
        contractPropRef('maxLength', { customField: { type: 'input-text' } }),
        contractPropRef('itemClassName'),
        contractPropRef('itemsWrapperClassName'),
      ],
      'input-kv-row',
      'InputKV.group.row',
    ),
    managedContractGroup('State', formItemStateContractRefs(), 'input-kv-state', 'InputKV.group.state'),
    managedContractGroup(
      'Validation',
      formItemValidationContractRefs(),
      'input-kv-validation',
      'InputKV.group.validation',
    ),
  ])
}

function buildInputKvsPanel(): SchemaObject[] {
  return panelBody([
    managedContractGroup(
      'Basic',
      formItemBasicContractRefs(contractPropRef('placeholder')),
      'input-kvs-basic',
      'InputKVS.group.basic',
    ),
    managedContractGroup(
      'Key and value items',
      [
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('keyItem', { customField: { type: 'json' } }),
        contractPropRef('valueItems', { customField: { type: 'json' } }),
        contractPropRef('valueIsArray'),
        contractPropRef('multiLine'),
      ],
      'input-kvs-value',
      'InputKVS.group.value',
    ),
    managedContractGroup(
      'Add, remove and sort',
      [
        contractPropRef('scaffold', { customField: { type: 'json' } }),
        contractPropRef('addable'),
        contractPropRef('addButtonText'),
        contractPropRef('addButtonClassName'),
        contractPropRef('removable'),
        apiConfigContractPropRef('deleteApi'),
        contractPropRef('deleteConfirmText'),
        contractPropRef('draggable'),
        contractPropRef('draggableTip'),
        contractPropRef('minLength', { customField: { type: 'input-text' } }),
        contractPropRef('maxLength', { customField: { type: 'input-text' } }),
        contractPropRef('itemClassName'),
        contractPropRef('itemsWrapperClassName'),
      ],
      'input-kvs-row',
      'InputKVS.group.row',
    ),
    managedContractGroup('State', formItemStateContractRefs(), 'input-kvs-state', 'InputKVS.group.state'),
    managedContractGroup(
      'Validation',
      formItemValidationContractRefs(),
      'input-kvs-validation',
      'InputKVS.group.validation',
    ),
  ])
}

function buildConditionBuilderPanel(): SchemaObject[] {
  return panelBody([
    managedContractGroup(
      GROUP_TITLE_BASIC,
      formItemBasicContractRefs(null),
      'condition-builder-basic',
      'ConditionBuilder.group.basic',
    ),
    managedContractGroup(
      'Condition fields',
      [
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('fields', { customField: { type: 'json' } }),
        contractPropRef('formula', { customField: { type: 'json' } }),
        contractPropRef('resetValue', { customField: { type: 'json' } }),
      ],
      'condition-builder-fields',
      'ConditionBuilder.group.fields',
    ),
    managedContractGroup(
      'Behavior & expressions',
      [
        contractPropRef('showNot'),
        contractPropRef('addBtnVisibleOn'),
        contractPropRef('addGroupBtnVisibleOn'),
      ],
      'condition-builder-behavior',
      'ConditionBuilder.group.behavior',
    ),
    managedContractGroup(
      GROUP_TITLE_STATE,
      formItemStateContractRefs(),
      'condition-builder-state',
      'ConditionBuilder.group.state',
    ),
    managedContractGroup(
      GROUP_TITLE_VALIDATION,
      formItemValidationContractRefs(),
      'condition-builder-validation',
      'ConditionBuilder.group.validation',
    ),
  ])
}

function buildJsonSchemaPanel(): SchemaObject[] {
  return panelBody([
    managedContractGroup(
      GROUP_TITLE_BASIC,
      formItemBasicContractRefs(null),
      'json-schema-basic',
      'JsonSchema.group.basic',
    ),
    managedContractGroup(
      'Schema & value',
      [
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('schema', { customField: { type: 'json' } }),
        contractPropRef('formula', { customField: { type: 'json' } }),
      ],
      'json-schema-schema',
      'JsonSchema.group.schema',
    ),
    managedContractGroup(
      GROUP_TITLE_STATE,
      formItemStateContractRefs(),
      'json-schema-state',
      'JsonSchema.group.state',
    ),
    managedContractGroup(
      GROUP_TITLE_VALIDATION,
      formItemValidationContractRefs(),
      'json-schema-validation',
      'JsonSchema.group.validation',
    ),
  ])
}

function buildJsonSchemaEditorPanel(): SchemaObject[] {
  return panelBody([
    managedContractGroup(
      GROUP_TITLE_BASIC,
      formItemBasicContractRefs(null),
      'json-schema-editor-basic',
      'JsonSchemaEditor.group.basic',
    ),
    managedContractGroup(
      'Schema & value',
      [
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('definitions', { customField: { type: 'json' } }),
        contractPropRef('disabledTypes', { customField: { type: 'json' } }),
        contractPropRef('advancedSettings', { customField: { type: 'json' } }),
        contractPropRef('placeholder', { customField: { type: 'json' } }),
      ],
      'json-schema-editor-schema',
      'JsonSchemaEditor.group.schema',
    ),
    managedContractGroup(
      'Type options',
      [
        contractPropRef('rootTypeMutable'),
        contractPropRef('showRootInfo'),
        contractPropRef('mini'),
        contractPropRef('enableAdvancedSetting'),
      ],
      'json-schema-editor-type',
      'JsonSchemaEditor.group.type',
    ),
    managedContractGroup(
      GROUP_TITLE_STATE,
      formItemStateContractRefs(),
      'json-schema-editor-state',
      'JsonSchemaEditor.group.state',
    ),
    managedContractGroup(
      GROUP_TITLE_VALIDATION,
      formItemValidationContractRefs(),
      'json-schema-editor-validation',
      'JsonSchemaEditor.group.validation',
    ),
  ])
}

function buildInputGroupPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup('Basic', formItemBasicContractRefs(null), 'input-group-basic', 'InputGroup.group.basic'),
      managedContractGroup('Children & validation errors', [
        contractPropRef('validationConfig'),
      ], 'input-group-children', 'InputGroup.group.children'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildInputRepeatPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup('Basic', formItemBasicContractRefs(contractPropRef('placeholder')), 'input-repeat-basic', 'InputRepeat.group.basic'),
      managedContractGroup('Repeat frequency', [
        contractPropRef('value'),
        contractPropRef('options', {
          customField: { type: 'input-text', __editorKeepEmptyString: true },
          placeholder: 'hourly,daily,weekly,monthly',
        }),
      ], 'input-repeat-frequency', 'InputRepeat.group.frequency'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildButtonGroupSelectPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'ButtonGroupSelect.group.basic'),
      managedContractGroup('', [
        { ...optionsListField(), __editorLabelKey: 'Options.property.options' },
        contractPropRef('source'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
      ], 'bgs-options', 'ButtonGroupSelect.group.options'),
      managedContractGroup('', [
        contractPropRef('multiple'),
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        contractPropRef('clearable'),
        contractPropRef('selectFirst'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'bgs-behavior', 'ButtonGroupSelect.group.behavior'),
      managedContractGroup('', [
        contractPropRef('btnLevel', { clearable: true }),
        contractPropRef('btnActiveLevel', { clearable: true }),
        contractPropRef('btnClassName'),
        contractPropRef('btnActiveClassName'),
        contractPropRef('vertical'),
        contractPropRef('tiled'),
        contractPropRef('appearance', { clearable: true }),
        contractPropRef('badge'),
        contractPropRef('buttons'),
      ], 'bgs-buttons', 'ButtonGroupSelect.group.buttons'),
      managedContractGroup('', [
        contractPropRef('mode', { clearable: true }),
        contractPropRef('size', { clearable: true }),
        contractPropRef('inline'),
        contractPropRef('labelAlign', { clearable: true }),
        contractPropRef('labelWidth'),
        contractPropRef('horizontal'),
        contractPropRef('labelOverflow'),
        contractPropRef('labelClassName'),
        contractPropRef('inputClassName'),
        contractPropRef('descriptionClassName'),
        contractPropRef('staticSchema'),
        contractPropRef('staticPlaceholder'),
        contractPropRef('staticClassName'),
        contractPropRef('staticLabelClassName'),
        contractPropRef('staticInputClassName'),
      ], 'bgs-layout', 'ButtonGroupSelect.group.layout'),
      managedContractGroup(GROUP_TITLE_STATE, [
        ...formItemStateContractRefs(),
        contractPropRef('readOnly'),
        contractPropRef('readOnlyOn'),
      ], 'state', 'ButtonGroupSelect.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'ButtonGroupSelect.group.validation'),
    ],
    appearanceBody(),
  )
}

function selectBtnLevel(name: string, label: string): SchemaObject {
  return sel(name, label, LEVEL_OPTIONS)
}

function buildInputCityPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(null), 'basic', 'InputCity.group.basic'),
      managedContractGroup('', [
        contractPropRef('allowCity'),
        contractPropRef('allowDistrict'),
        contractPropRef('searchable'),
        contractPropRef('itemClassName'),
      ], 'input-city-levels', 'InputCity.group.city'),
      managedContractGroup('', [
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'input-city-value', 'InputCity.group.value'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state', 'InputCity.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'InputCity.group.validation'),
    ],
    appearanceBody(),
  )
}

function buildHiddenPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, [
        contractPropRef('name'),
        contractPropRef('value', { customField: { type: 'json' } }),
      ], 'hidden-basic', 'Hidden.group.basic'),
      managedContractGroup(GROUP_TITLE_STATE, [
        contractPropRef('visible'),
        contractPropRef('visibleOn'),
      ], 'hidden-state', 'Hidden.group.state'),
    ],
    appearanceBody(),
  )
}

function buildUuidPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, [
        contractPropRef('name'),
      ], 'uuid-basic', 'Uuid.group.basic'),
      managedContractGroup(GROUP_TITLE_STATE, [
        contractPropRef('visible'),
        contractPropRef('visibleOn'),
      ], 'uuid-state', 'Uuid.group.state'),
    ],
    appearanceBody(),
  )
}

function buildListSelectPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup(GROUP_TITLE_BASIC, formItemBasicContractRefs(contractPropRef('placeholder')), 'basic', 'ListSelect.group.basic'),
      managedContractGroup('', [
        { ...optionsListField(), __editorLabelKey: 'Options.property.options' },
        contractPropRef('source'),
        contractPropRef('labelField'),
        contractPropRef('valueField'),
      ], 'ls-options', 'ListSelect.group.options'),
      managedContractGroup('', [
        contractPropRef('multiple'),
        contractPropRef('joinValues'),
        contractPropRef('extractValue'),
        contractPropRef('delimiter'),
        contractPropRef('clearable'),
        contractPropRef('selectFirst'),
        sentinelContractPropRef('value'),
        sentinelContractPropRef('resetValue'),
      ], 'ls-behavior', 'ListSelect.group.behavior'),
      managedContractGroup('', [
        contractPropRef('itemSchema'),
        contractPropRef('activeItemSchema'),
        contractPropRef('imageClassName'),
        contractPropRef('itemClassName'),
        contractPropRef('listClassName'),
      ], 'ls-display', 'ListSelect.group.display'),
      managedContractGroup('', [
        contractPropRef('mode', { clearable: true }),
        contractPropRef('size', { clearable: true }),
        contractPropRef('inline'),
        contractPropRef('labelAlign', { clearable: true }),
        contractPropRef('labelWidth'),
        contractPropRef('horizontal'),
        contractPropRef('labelOverflow'),
        contractPropRef('labelClassName'),
        contractPropRef('inputClassName'),
        contractPropRef('descriptionClassName'),
        contractPropRef('staticSchema'),
        contractPropRef('staticPlaceholder'),
        contractPropRef('staticClassName'),
        contractPropRef('staticLabelClassName'),
        contractPropRef('staticInputClassName'),
      ], 'ls-layout', 'ListSelect.group.layout'),
      managedContractGroup(GROUP_TITLE_STATE, [
        ...formItemStateContractRefs(),
        contractPropRef('readOnly'),
        contractPropRef('readOnlyOn'),
      ], 'state', 'ListSelect.group.state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation', 'ListSelect.group.validation'),
    ],
    appearanceBody(),
  )
}

function unionScalarPipeIn(value: unknown): string {
  if (value === true) return 'true'
  if (value === false) return 'false'
  if (value == null) return ''
  return typeof value === 'string' ? value : String(value)
}

function unionScalarPipeOut(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const text = value.trim()
  if (!text) return undefined
  if (text === 'true') return true
  if (text === 'false') return false
  return text
}

function tableExprOut(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const text = value.trim()
  if (!text) return undefined
  if (/^-?\d+(\.\d+)?$/.test(text)) return Number(text)
  return text
}

function tableExprRef(name: string, placeholder?: string): SchemaObject {
  return contractPropRef(name, {
    pipeIn: unionScalarPipeIn,
    pipeOut: tableExprOut,
    customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
    ...(placeholder !== undefined ? { placeholder } : {}),
  })
}

export function buildTablePanel(): SchemaObject[] {
  const jsonRef = (name: string) => contractPropRef(name, { customField: { type: 'json' } })
  const apiRef = (name: string) =>
    contractPropRef(name, {
      customField: { type: 'api-config-control', panelCustomControl: true, placeholder: 'http://' },
    })
  return panelBody([
    {
      ...group('table-basic', [
        tableColumnsField('Table'),
        contractPropRef('title'),
        contractPropRef('source', { placeholder: '${items} 或静态数据表达式' }),
        contractPropRef('name'),
      ], 'table-basic'),
      __editorTitleKey: 'Table.group.basic',
    },
    {
      ...group('table-display', [
        contractPropRef('showHeader'),
        contractPropRef('showFooter'),
        contractPropRef('showIndex'),
        contractPropRef('placeholder'),
        contractPropRef('tableLayout'),
        contractPropRef('bordered'),
        jsonRef('footable'),
        contractPropRef('affixHeader'),
        contractPropRef('affixFooter'),
      ], 'table-display'),
      __editorTitleKey: 'Table.group.display',
    },
    {
      ...group('table-selection', [
        contractPropRef('selectable'),
        contractPropRef('multiple', { hiddenOn: '!selectable' }),
        contractPropRef('hideCheckToggler'),
        contractPropRef('checkOnItemClick'),
        contractPropRef('itemCheckableOn'),
      ], 'table-selection'),
      __editorTitleKey: 'Table.group.selection',
    },
    {
      ...group('table-behavior', [
        contractPropRef('draggable'),
        contractPropRef('itemDraggableOn'),
        contractPropRef('resizable'),
        sentinelContractPropRef('columnsTogglable'),
        contractPropRef('persistKey'),
        sentinelContractPropRef('reUseRow'),
        jsonRef('autoFillHeight'),
      ], 'table-behavior'),
      __editorTitleKey: 'Table.group.behavior',
    },
    {
      ...group('table-tree', [
        contractPropRef('childrenColumnName'),
        jsonRef('expandConfig'),
        apiRef('deferApi'),
      ], 'table-tree'),
      __editorTitleKey: 'Table.group.tree',
    },
    {
      ...group('table-combine', [
        tableExprRef('combineNum', '2 或 ${num}'),
        jsonRef('prefixRow'),
        contractPropRef('prefixRowClassName'),
        contractPropRef('prefixRowClassNameExpr'),
        jsonRef('affixRow'),
        contractPropRef('affixRowClassName'),
        contractPropRef('affixRowClassNameExpr'),
      ], 'table-combine'),
      __editorTitleKey: 'Table.group.combine',
    },
    {
      ...group('table-rows', [
        contractPropRef('rowClassName'),
        contractPropRef('rowClassNameExpr'),
        jsonRef('itemBadge'),
        jsonRef('itemActions'),
        jsonRef('itemAction'),
        contractPropRef('hideQuickSaveBtn'),
      ], 'table-rows'),
      __editorTitleKey: 'Table.group.rows',
    },
    {
      ...group('table-regions', [
        jsonRef('header'),
        jsonRef('footer'),
        jsonRef('headerToolbar'),
        jsonRef('footerToolbar'),
        jsonRef('actions'),
      ], 'table-regions'),
      __editorTitleKey: 'Table.group.regions',
    },
  ], appearanceBody([
    group('标题区样式', [
      contractPropRef('headingClassName'),
      contractPropRef('headerClassName'),
    ], 'table-heading-style'),
    group('工具栏样式', [
      contractPropRef('headerToolbarClassName'),
      contractPropRef('footerToolbarClassName'),
      contractPropRef('toolbarClassName'),
    ], 'table-toolbar-style'),
    group('内容区样式', [contractPropRef('tableClassName')], 'table-content-style'),
    group('底部区样式', [contractPropRef('footerClassName')], 'table-footer-style'),
  ]))
}

function buildTable2Panel(): SchemaObject[] {
  const jsonRef = (name: string) => contractPropRef(name, { customField: { type: 'json' } })
  const apiRef = (name: string) =>
    contractPropRef(name, {
      customField: { type: 'api-config-control', panelCustomControl: true, placeholder: 'http://' },
    })
  const schemaTextRef = (name: string) =>
    contractPropRef(name, {
      customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
    })
  return panelBody([
    {
      ...group('table2-basic', [
        tableColumnsField('Table2'),
        schemaTextRef('title'),
        schemaTextRef('footer'),
        contractPropRef('source', { placeholder: '${items} 或静态数据表达式' }),
        schemaTextRef('placeholder'),
        contractPropRef('name'),
      ], 'table2-basic'),
      __editorTitleKey: 'Table2.group.basic',
    },
    {
      ...group('table2-layout', [
        contractPropRef('size'),
        contractPropRef('bordered'),
        contractPropRef('showHeader'),
        contractPropRef('sticky'),
        jsonRef('scroll'),
        contractPropRef('tableLayout'),
        contractPropRef('resizable'),
        sentinelContractPropRef('columnsTogglable'),
        jsonRef('loading'),
      ], 'table2-layout'),
      __editorTitleKey: 'Table2.group.layout',
    },
    {
      ...group('table2-selection', [
        contractPropRef('selectable'),
        contractPropRef('multiple'),
        jsonRef('rowSelection'),
        contractPropRef('maxKeepItemSelectionLength'),
      ], 'table2-selection'),
      __editorTitleKey: 'Table2.group.selection',
    },
    {
      ...group('table2-expand', [
        jsonRef('expandable'),
        contractPropRef('childrenColumnName'),
        contractPropRef('primaryField'),
        contractPropRef('keyField'),
      ], 'table2-expand'),
      __editorTitleKey: 'Table2.group.expand',
    },
    {
      ...group('table2-rows', [
        contractPropRef('draggable'),
        contractPropRef('rowClassName'),
        contractPropRef('rowClassNameExpr'),
        jsonRef('itemBadge'),
        jsonRef('itemActions'),
        jsonRef('actions'),
        contractPropRef('lineHeight'),
      ], 'table2-rows'),
      __editorTitleKey: 'Table2.group.rows',
    },
    {
      ...group('table2-summary', [
        jsonRef('headSummary'),
        jsonRef('footSummary'),
      ], 'table2-summary'),
      __editorTitleKey: 'Table2.group.summary',
    },
    {
      ...group('table2-quick-edit', [
        apiRef('quickSaveApi'),
        apiRef('quickSaveItemApi'),
        contractPropRef('saveImmediately'),
        contractPropRef('hideQuickSaveBtn'),
        contractPropRef('reload'),
        jsonRef('messages'),
      ], 'table2-quick-edit'),
      __editorTitleKey: 'Table2.group.quickEdit',
    },
    {
      ...group('table2-classes', [
        contractPropRef('headingClassName'),
      ], 'table2-classes'),
      __editorTitleKey: 'Table2.group.classes',
    },
  ])
}

function buildTableViewPanel(): SchemaObject[] {
  const jsonRef = (name: string) => contractPropRef(name, { customField: { type: 'json' } })
  return panelBody([
    {
      ...group('table-view-basic', [
        overlayUnionRef('width', '100%'),
        overlayUnionRef('padding'),
        contractPropRef('border'),
      ], 'table-view-basic'),
      __editorTitleKey: 'TableView.group.basic',
    },
    {
      ...group('table-view-caption', [
        contractPropRef('caption'),
        contractPropRef('captionSide'),
      ], 'table-view-caption'),
      __editorTitleKey: 'TableView.group.caption',
    },
    {
      ...group('table-view-structure', [
        jsonRef('cols'),
        jsonRef('trs'),
      ], 'table-view-structure'),
      __editorTitleKey: 'TableView.group.structure',
    },
  ])
}

function buildTplPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('模板内容', [
        contractPropRef('tpl', {
          customField: { type: 'textarea', minRows: 2, maxRows: 8, __editorKeepEmptyString: true },
        }),
        contractPropRef('html', {
          customField: { type: 'textarea', minRows: 2, maxRows: 8, __editorKeepEmptyString: true },
        }),
        contractPropRef('text', {
          customField: { type: 'textarea', minRows: 2, maxRows: 6, __editorKeepEmptyString: true },
        }),
        contractPropRef('raw', {
          customField: { type: 'textarea', minRows: 2, maxRows: 6, __editorKeepEmptyString: true },
        }),
        sentinelContractPropRef('value'),
        contractPropRef('name'),
      ], 'tpl-content'),
      __editorTitleKey: 'Tpl.group.content',
    },
    {
      ...group('排版与标题', [
        contractPropRef('inline'),
        contractPropRef('wrapperComponent'),
        contractPropRef('showNativeTitle'),
        contractPropRef('maxLine'),
      ], 'tpl-layout'),
      __editorTitleKey: 'Tpl.group.layout',
    },
    {
      ...group('角标与弹层', [
        contractPropRef('badge', { customField: { type: 'json' } }),
        contractPropRef('popOver'),
        contractPropRef('popOverEnable'),
        contractPropRef('popOverEnabled'),
        contractPropRef('popOverEnableOn'),
        contractPropRef('textOverflow', { clearable: true }),
      ], 'tpl-overlay'),
      __editorTitleKey: 'Tpl.group.overlay',
    },
  ])
}

function buildCodePanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('内容与语言', [
        contractPropRef('value', {
          customField: { type: 'textarea', minRows: 4, maxRows: 14, __editorKeepEmptyString: true },
        }),
        contractPropRef('name'),
        contractPropRef('language'),
        contractPropRef('customLang', { customField: { type: 'json' } }),
      ], 'code-basic'),
      __editorTitleKey: 'Code.group.basic',
    },
    {
      ...group('显示行为', [
        contractPropRef('editorTheme', { clearable: true }),
        contractPropRef('tabSize'),
        contractPropRef('wordWrap'),
        contractPropRef('lineNumbers', { clearable: true }),
        contractPropRef('folding'),
        contractPropRef('maxHeight', {
          customField: { type: 'input-text', placeholder: '200 / 20rem', pipeOut: numericStringOut },
        }),
      ], 'code-display'),
      __editorTitleKey: 'Code.group.display',
    },
  ])
}

function buildJsonPanel(): SchemaObject[] {
  const thresholdRef = (name: string) =>
    contractPropRef(name, {
      customField: {
        type: 'input-text',
        placeholder: 'false / 40',
        pipeOut: numericOrFalseOut,
      },
    })
  return panelBody([
    {
      ...group('数据与字段', [
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('name'),
        contractPropRef('source'),
        contractPropRef('placeholder'),
      ], 'json-basic'),
      __editorTitleKey: 'Json.group.basic',
    },
    {
      ...group('展示与格式', [
        contractPropRef('levelExpand'),
        contractPropRef('displayDataTypes'),
        contractPropRef('quotesOnKeys'),
        thresholdRef('ellipsisThreshold'),
      ], 'json-display'),
      __editorTitleKey: 'Json.group.display',
    },
    {
      ...group('搜索、复制与编辑', [
        contractPropRef('mutable'),
        contractPropRef('enableClipboard'),
        contractPropRef('enablePathCopy'),
        contractPropRef('searchable'),
        contractPropRef('searchPlaceholder'),
        thresholdRef('virtualThreshold'),
      ], 'json-interaction'),
      __editorTitleKey: 'Json.group.interaction',
    },
  ])
}

function buildLinkPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('链接与内容', [
        contractPropRef('href'),
        contractPropRef('body', {
          customField: { type: 'textarea', minRows: 2, maxRows: 6, __editorKeepEmptyString: true },
        }),
        contractPropRef('title'),
      ], 'link-content'),
      __editorTitleKey: 'Link.group.content',
    },
    {
      ...group('行为设置', [
        contractPropRef('blank'),
        contractPropRef('htmlTarget'),
        contractPropRef('disabled'),
      ], 'link-behavior'),
      __editorTitleKey: 'Link.group.behavior',
    },
    {
      ...group('图标与角标', [
        contractPropRef('icon'),
        contractPropRef('rightIcon'),
        contractPropRef('badge', { customField: { type: 'json' } }),
      ], 'link-appearance'),
      __editorTitleKey: 'Link.group.appearance',
    },
  ])
}

function buildMarkdownPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('内容来源与选项', [
        contractPropRef('value', {
          customField: { type: 'textarea', minRows: 4, maxRows: 14, __editorKeepEmptyString: true },
        }),
        contractPropRef('name'),
        contractPropRef('src', {
          customField: { type: 'api-config-control', panelCustomControl: true },
        }),
        contractPropRef('options', { customField: { type: 'json' } }),
      ], 'markdown-content'),
      __editorTitleKey: 'Markdown.group.content',
    },
  ])
}

function buildDisplayDatePanel(prefix: 'Date' | 'Datetime' | 'Time' | 'Month'): SchemaObject[] {
  return panelBody([
    {
      ...group('基本', [
        sentinelContractPropRef('value'),
        contractPropRef('name'),
        contractPropRef('placeholder'),
      ], `${prefix.toLowerCase()}-display-basic`),
      __editorTitleKey: `${prefix}.group.basic`,
    },
    {
      ...group('格式与显示', [
        contractPropRef('format'),
        contractPropRef('displayFormat'),
        contractPropRef('valueFormat'),
        contractPropRef('fromNow'),
        contractPropRef('updateFrequency'),
      ], `${prefix.toLowerCase()}-display-format`),
      __editorTitleKey: `${prefix}.group.format`,
    },
  ])
}

function buildDateDisplayPanel(): SchemaObject[] {
  return buildDisplayDatePanel('Date')
}

function buildDatetimeDisplayPanel(): SchemaObject[] {
  return buildDisplayDatePanel('Datetime')
}

function buildTimeDisplayPanel(): SchemaObject[] {
  return buildDisplayDatePanel('Time')
}

function buildMonthDisplayPanel(): SchemaObject[] {
  return buildDisplayDatePanel('Month')
}

function buildContainerPanel(): SchemaObject[] {
  return panelBody(
    [
      group('基本', [contractPropRef('wrapperComponent')], 'basic'),
      group('内容', [contractPropRef('body')], 'container-content'),
    ],
    [
      { type: CONTRACT_STYLE_REF_TYPE, className: 'baseControlClassName' },
      {
        ...group('CSS 类名', [
          text('className', 'CSS 类名'),
          contractPropRef('bodyClassName'),
        ], 'container-css-class'),
        __editorTitleKey: 'Container.group.cssClass',
      },
    ],
  )
}

function buildPanelPanel(): SchemaObject[] {
  return panelBody(
    [
      group('基本', [
        contractPropRef('title', {
          customField: { type: 'input-text', __editorKeepEmptyString: true },
        }),
        contractPropRef('header'),
        contractPropRef('body'),
        contractPropRef('footer'),
        contractPropRef('actions'),
      ], 'basic'),
      group('折叠与排版', [
        contractPropRef('collapsible'),
        contractPropRef('affixFooter'),
        contractPropRef('mobileUI'),
        contractPropRef('subFormMode'),
        contractPropRef('subFormHorizontal'),
      ], 'panel-behavior'),
    ],
    [
      { type: CONTRACT_STYLE_REF_TYPE, className: 'baseControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'headerControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'bodyControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'titleControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'footerControlClassName' },
      {
        ...group('CSS 类名', [
          text('className', '外层 CSS 类名'),
          contractPropRef('headerClassName'),
          contractPropRef('bodyClassName'),
          contractPropRef('footerClassName'),
          contractPropRef('footerWrapClassName'),
          contractPropRef('actionsClassName'),
          contractPropRef('bodyControlClassName'),
          contractPropRef('headerTitleControlClassName'),
          contractPropRef('actionsControlClassName'),
          contractPropRef('panelClassName'),
        ], 'panel-css-classes'),
        __editorTitleKey: 'Panel.group.cssClass',
      },
    ],
  )
}

function buildWrapperPanel(): SchemaObject[] {
  return panelBody(
    [
      group('基本', [contractPropRef('size'), contractPropRef('innerClassName')], 'basic'),
      group('内容', [contractPropRef('body')], 'wrapper-body'),
    ],
    appearanceBody(),
  )
}

function buildFlexPanel(): SchemaObject[] {
  return panelBody(
    [
      group('布局', [
        contractPropRef('direction'),
        contractPropRef('justify'),
        contractPropRef('alignItems'),
      ], 'flex-layout'),
      group('子节点与窄屏', [
        contractPropRef('items'),
        contractPropRef('body'),
        contractPropRef('mobile'),
      ], 'flex-items'),
    ],
    [
      { type: CONTRACT_STYLE_REF_TYPE, className: 'baseControlClassName' },
      ...appearanceBody(),
    ],
  )
}

function buildGridPanel(): SchemaObject[] {
  return panelBody(
    [
      group('栅格设置', [
        contractPropRef('gap'),
        contractPropRef('align'),
      ], 'grid-settings'),
      group('列与内容', [
        contractPropRef('columns'),
        contractPropRef('body'),
      ], 'grid-columns'),
    ],
    [
      { type: CONTRACT_STYLE_REF_TYPE, className: 'baseControlClassName' },
      ...appearanceBody(),
    ],
  )
}

function buildTabsPanel(): SchemaObject[] {
  return panelBody(
    [
      {
        ...group('展示与模式', [
          contractPropRef('tabsMode', { clearable: true }),
          contractPropRef('sidePosition', { clearable: true }),
          contractPropRef('defaultKey', { customField: { type: 'input-text', pipeOut: numericStringOut } }),
          contractPropRef('activeKey', { customField: { type: 'input-text', pipeOut: numericStringOut } }),
        ], 'tabs-display'),
        __editorTitleKey: 'Tabs.group.display',
      },
      {
        ...group('数据源与工具栏', [
          contractPropRef('source', { placeholder: '${tabs}' }),
          contractPropRef('toolbar', { customField: { type: 'json' } }),
        ], 'tabs-data'),
        __editorTitleKey: 'Tabs.group.data',
      },
      {
        ...group('选项卡列表', [
          {
            ...listItemsField('tabs', '选项卡', {
              addText: '新增',
              itemDefaults: { title: '标签页', body: [] },
              fields: [{ key: 'title', label: '标题' }],
              showMove: true,
            }),
            __editorLabelKey: 'Tabs.property.tabs',
          },
        ], 'tabs-list'),
        __editorTitleKey: 'Tabs.group.tabs',
      },
    ],
    [
      { type: CONTRACT_STYLE_REF_TYPE, className: 'titleControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'toolbarControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'contentControlClassName' },
      {
        ...group('CSS 类名', [
          contractPropRef('linksClassName'),
          contractPropRef('toolbarClassName'),
          contractPropRef('contentClassName'),
        ], 'tabs-css-class'),
        __editorTitleKey: 'Tabs.group.cssClass',
      },
      ...appearanceBody(),
    ],
  )
}

function buildDividerPanel(): SchemaObject[] {
  return panelBody([
    group('基本', [
      {
        type: CONTRACT_PROPERTY_REF_TYPE,
        name: 'title',
        customField: { type: 'input-text', __editorKeepEmptyString: true, clearValueOnEmpty: true },
      },
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'lineStyle' },
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'direction' },
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'titlePosition', hiddenOn: "direction === 'vertical'" },
    ]),
  ], appearanceBody([
    group('分割线颜色', [
      { type: CONTRACT_PROPERTY_REF_TYPE, name: 'color', placeholder: '#e5e7eb' },
    ]),
    { type: CONTRACT_STYLE_REF_TYPE, className: 'titleWrapperControlClassName' },
    { type: CONTRACT_STYLE_REF_TYPE, className: 'titleControlClassName' },
  ]))
}

function buildAlertPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('alert-basic', [
        contractPropRef('level'),
        contractPropRef('title', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('body', { customField: { type: 'textarea', minRows: 2, maxRows: 4 } }),
        contractPropRef('tpl'),
        contractPropRef('actions', { customField: { type: 'json' } }),
      ], 'alert-basic'),
      __editorTitleKey: 'Alert.group.basic',
    },
    {
      ...group('alert-icon', [
        contractPropRef('showIcon'),
        contractPropRef('icon'),
        contractPropRef('iconClassName'),
      ], 'alert-icon'),
      __editorTitleKey: 'Alert.group.icon',
    },
    {
      ...group('alert-close', [
        contractPropRef('showCloseButton'),
        contractPropRef('closeButtonClassName'),
      ], 'alert-close'),
      __editorTitleKey: 'Alert.group.close',
    },
    {
      ...group('alert-data', [
        contractPropRef('data', { customField: { type: 'json' } }),
      ], 'alert-data'),
      __editorTitleKey: 'Alert.group.data',
    },
  ])
}

function buildSpinnerPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('spinner-basic', [
        contractPropRef('show'),
        contractPropRef('showOn'),
        contractPropRef('overlay'),
        contractPropRef('delay'),
      ], 'spinner-basic'),
      __editorTitleKey: 'Spinner.group.basic',
    },
    {
      ...group('spinner-appearance', [
        contractPropRef('size', { clearable: true }),
        contractPropRef('icon'),
        contractPropRef('tip'),
        contractPropRef('spinnerClassName'),
        contractPropRef('spinnerWrapClassName'),
      ], 'spinner-appearance'),
      __editorTitleKey: 'Spinner.group.appearance',
    },
    {
      ...group('spinner-content', [
        contractPropRef('body', { customField: { type: 'json' } }),
        contractPropRef('loadingConfig', { customField: { type: 'json' } }),
      ], 'spinner-content'),
      __editorTitleKey: 'Spinner.group.content',
    },
  ])
}

function buildAvatarPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('avatar-content', [
        contractPropRef('src'),
        contractPropRef('defaultAvatar'),
        contractPropRef('text'),
        contractPropRef('icon'),
      ], 'avatar-content'),
      __editorTitleKey: 'Avatar.group.content',
    },
    {
      ...group('avatar-appearance', [
        contractPropRef('size', {
          customField: { type: 'input-text', pipeOut: numericStringOut },
        }),
        contractPropRef('shape'),
        contractPropRef('fit'),
        contractPropRef('gap'),
      ], 'avatar-appearance'),
      __editorTitleKey: 'Avatar.group.appearance',
    },
    {
      ...group('avatar-image', [
        contractPropRef('alt'),
        contractPropRef('onError', { customField: { type: 'input-text' } }),
        contractPropRef('crossOrigin', { clearable: true }),
        contractPropRef('badge', { customField: { type: 'json' } }),
        contractPropRef('data', { customField: { type: 'json' } }),
      ], 'avatar-image'),
      __editorTitleKey: 'Avatar.group.image',
    },
  ])
}

function buildAudioPanel(): SchemaObject[] {
  const audioText = (name: string) =>
    contractPropRef(name, {
      customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
    })
  return panelBody([
    {
      ...group('audio-source', [audioText('src')], 'audio-source'),
      __editorTitleKey: 'Audio.group.source',
    },
    {
      ...group('audio-playback', [
        contractPropRef('autoPlay'),
        contractPropRef('inline'),
      ], 'audio-playback'),
      __editorTitleKey: 'Audio.group.playback',
    },
    {
      ...group('audio-controls', [
        contractPropRef('rates', { customField: { type: 'json' } }),
        contractPropRef('controls', { customField: { type: 'json' } }),
        contractPropRef('progressInterval'),
      ], 'audio-controls'),
      __editorTitleKey: 'Audio.group.controls',
    },
  ])
}

function buildTasksPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('tasks-data', [
        contractPropRef('items', { customField: { type: 'json' } }),
        apiConfigContractPropRef('checkApi'),
        contractPropRef('interval'),
        apiConfigContractPropRef('submitApi'),
        apiConfigContractPropRef('reSubmitApi'),
      ], 'tasks-data'),
      __editorTitleKey: 'Tasks.group.data',
    },
    {
      ...group('tasks-labels', [
        contractPropRef('taskNameLabel'),
        contractPropRef('operationLabel'),
        contractPropRef('statusLabel'),
        contractPropRef('remarkLabel'),
        contractPropRef('btnText'),
        contractPropRef('retryBtnText'),
      ], 'tasks-labels'),
      __editorTitleKey: 'Tasks.group.labels',
    },
    {
      ...group('tasks-status', [
        contractPropRef('statusTextMap', { customField: { type: 'json' } }),
        contractPropRef('statusLabelMap', { customField: { type: 'json' } }),
        contractPropRef('initialStatusCode'),
        contractPropRef('readyStatusCode'),
        contractPropRef('loadingStatusCode'),
        contractPropRef('errorStatusCode'),
        contractPropRef('finishStatusCode'),
        contractPropRef('canRetryStatusCode'),
      ], 'tasks-status'),
      __editorTitleKey: 'Tasks.group.status',
    },
    {
      ...group('tasks-classes', [
        contractPropRef('tableClassName'),
        contractPropRef('btnClassName'),
        contractPropRef('retryBtnClassName'),
      ], 'tasks-classes'),
      __editorTitleKey: 'Tasks.group.classes',
    },
  ])
}

function buildWebComponentPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('web-component-basic', [
        contractPropRef('tag'),
        contractPropRef('props', { customField: { type: 'json' } }),
        contractPropRef('body', { customField: { type: 'json' } }),
      ], 'web-component-basic'),
      __editorTitleKey: 'WebComponent.group.basic',
    },
  ])
}

function buildVamisEmbedPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('vamis-content', [
        contractPropRef('value', { customField: { type: 'json' } }),
        contractPropRef('schema', { customField: { type: 'json' } }),
        contractPropRef('body', { customField: { type: 'json' } }),
      ], 'vamis-content'),
      __editorTitleKey: 'VamisEmbed.group.content',
    },
    {
      ...group('vamis-data', [
        contractPropRef('defaultValue', { customField: { type: 'json' } }),
        contractPropRef('props', { customField: { type: 'json' } }),
      ], 'vamis-data'),
      __editorTitleKey: 'VamisEmbed.group.data',
    },
  ])
}

function buildWizardPanel(): SchemaObject[] {
  return panelBody([
    managedContractGroup(
      'Basic',
      [
        contractPropRef('name'),
        contractPropRef('mode'),
        contractPropRef('wrapWithPanel'),
      ],
      'wizard-basic',
      'Wizard.group.basic',
    ),
    managedContractGroup(
      'Initialization',
      [
        apiConfigContractPropRef('initApi'),
        contractPropRef('initFetchOn'),
        apiConfigContractPropRef('api'),
      ],
      'wizard-init',
      'Wizard.group.init',
    ),
    managedContractGroup(
      'Steps',
      [
        contractPropRef('steps', { customField: { type: 'json' } }),
        contractPropRef('startStep', { customField: { type: 'input-text' } }),
      ],
      'wizard-steps',
      'Wizard.group.steps',
    ),
    managedContractGroup(
      'Buttons and finish',
      [
        contractPropRef('target'),
        contractPropRef('redirect'),
        contractPropRef('reload'),
        contractPropRef('actionPrevLabel'),
        contractPropRef('actionNextLabel'),
        contractPropRef('actionNextSaveLabel'),
        contractPropRef('actionFinishLabel'),
      ],
      'wizard-navigation',
      'Wizard.group.navigation',
    ),
    managedContractGroup(
      'Classes and layout',
      [
        contractPropRef('actionClassName'),
        contractPropRef('stepsClassName'),
        contractPropRef('stepClassName'),
        contractPropRef('bodyClassName'),
        contractPropRef('footerClassName'),
      ],
      'wizard-style',
      'Wizard.group.style',
    ),
    managedContractGroup(
      '状态',
      [
        sw('visible', '可见', {
          pipeIn: visiblePipeIn,
          pipeOut: visiblePipeOut,
        }),
        text('visibleOn', '条件', { placeholder: '表达式为真时显示' }),
      ],
      'wizard-state',
    ),
  ])
}

type PanelBuilder = () => SchemaObject[]


function buildPaginationWrapperPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('分页与位置', [
        contractPropRef('position', { clearable: true }),
        contractPropRef('perPage'),
        contractPropRef('mode', { clearable: true }),
        contractPropRef('showPageInput'),
        contractPropRef('maxButtons'),
      ], 'pagination-wrapper-paging'),
      __editorTitleKey: 'PaginationWrapper.group.paging',
    },
    {
      ...group('数据域映射', [
        contractPropRef('inputName'),
        contractPropRef('outputName'),
      ], 'pagination-wrapper-data'),
      __editorTitleKey: 'PaginationWrapper.group.data',
    },
    {
      ...group('分页内容', [contractPropRef('body')], 'pagination-wrapper-body'),
      __editorTitleKey: 'PaginationWrapper.group.body',
    },
  ])
}


function buildPaginationPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('分页模式与尺寸', [
        contractPropRef('mode', { clearable: true }),
        contractPropRef('size', { clearable: true }),
        contractPropRef('perPage'),
        contractPropRef('maxButtons'),
        contractPropRef('ellipsisPageGap'),
      ], 'pagination-mode'),
      __editorTitleKey: 'Pagination.group.mode',
    },
    {
      ...group('页码与总数', [
        contractPropRef('activePage'),
        contractPropRef('total'),
        contractPropRef('lastPage'),
        contractPropRef('value'),
      ], 'pagination-pages'),
      __editorTitleKey: 'Pagination.group.pages',
    },
    {
      ...group('部件开关', [
        contractPropRef('showPerPage'),
        contractPropRef('showPageInput'),
        contractPropRef('hasNext'),
        contractPropRef('layout'),
        contractPropRef('perPageAvailable'),
      ], 'pagination-widgets'),
      __editorTitleKey: 'Pagination.group.widgets',
    },
  ])
}


function buildPortletPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('栏目显示', [
        contractPropRef('tabsMode', { clearable: true }),
        contractPropRef('description'),
        contractPropRef('hideHeader'),
        contractPropRef('divider'),
        contractPropRef('mountOnEnter'),
        contractPropRef('activeKey', { customField: { type: 'input-text', pipeOut: numericStringOut } }),
      ], 'portlet-display'),
      __editorTitleKey: 'Portlet.group.display',
    },
    {
      ...group('栏目与工具栏', [
        contractPropRef('tabs'),
        contractPropRef('toolbar'),
      ], 'portlet-items'),
      __editorTitleKey: 'Portlet.group.items',
    },
  ], [
    {
      ...group('CSS 类名', [
        contractPropRef('tabsClassName'),
        contractPropRef('linksClassName'),
        contractPropRef('contentClassName'),
      ], 'portlet-css-class'),
      __editorTitleKey: 'Portlet.group.cssClass',
    },
    ...appearanceBody(),
  ])
}



function buildFieldSetPanel(): SchemaObject[] {
  const titleRef = (name: string) =>
    contractPropRef(name, { customField: { type: 'input-text', __editorKeepEmptyString: true } })
  return panelBody(
    [
      {
        ...group('基本', [
          titleRef('title'),
          contractPropRef('label'),
          contractPropRef('collapsable'),
          contractPropRef('collapsed', { visibleOn: 'this.collapsable' }),
          contractPropRef('titlePosition', { clearable: true }),
        ], 'fieldset-basic'),
        __editorTitleKey: 'FieldSet.group.basic',
      },
      {
        ...group('折叠与内容', [
          titleRef('collapseTitle'),
          contractPropRef('mountOnEnter'),
          contractPropRef('unmountOnExit'),
          contractPropRef('showArrow'),
          contractPropRef('expandIcon'),
          contractPropRef('body'),
        ], 'fieldset-collapse'),
        __editorTitleKey: 'FieldSet.group.collapse',
      },
      {
        ...group('子表单布局', [
          contractPropRef('subFormMode', { clearable: true }),
          contractPropRef('mode', { clearable: true }),
        ], 'fieldset-subform'),
        __editorTitleKey: 'FieldSet.group.subForm',
      },
    ],
    [
      {
        ...group('内容区样式', [contractPropRef('bodyClassName')], 'fieldset-body-style'),
        __editorTitleKey: 'FieldSet.group.bodyStyle',
      },
      ...appearanceBody(),
    ],
  )
}

function buildGroupPanel(): SchemaObject[] {
  return panelBody(
    [
      {
        ...group('基本', [
          contractPropRef('label'),
          contractPropRef('description'),
          contractPropRef('labelRemark', { customField: { type: 'remark-switch-control', panelCustomControl: true } }),
          contractPropRef('remark', { customField: { type: 'remark-switch-control', panelCustomControl: true } }),
        ], 'group-basic'),
        __editorTitleKey: 'Group.group.basic',
      },
      {
        ...group('布局与列', [
          contractPropRef('body'),
          contractPropRef('direction', { clearable: true }),
          contractPropRef('gap', { clearable: true }),
          contractPropRef('subFormMode', { clearable: true }),
          contractPropRef('mode'),
        ], 'group-layout'),
        __editorTitleKey: 'Group.group.layout',
      },
      {
        ...group('标签样式', [
          contractPropRef('labelAlign'),
          contractPropRef('labelWidth', { customField: { type: 'input-text' } }),
          contractPropRef('labelOverflow'),
          contractPropRef('inputClassName'),
        ], 'group-label-style'),
        __editorTitleKey: 'Group.group.labelStyle',
      },
    ],
    appearanceBody(),
  )
}

function buildInputRangePanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup('Basic', formItemBasicContractRefs(null), 'input-range-basic', 'InputRange.group.basic'),
      managedContractGroup('Range & step', [
        grid2dUnionRef('min'),
        grid2dUnionRef('max'),
        grid2dUnionRef('step'),
      ], 'input-range-range', 'InputRange.group.range'),
      managedContractGroup('Dual & format', [
        contractPropRef('value', { customField: { type: 'input-number', clearValueOnEmpty: true } }),
        contractPropRef('multiple'),
        contractPropRef('joinValues'),
        contractPropRef('delimiter'),
        contractPropRef('extraName'),
      ], 'input-range-format', 'InputRange.group.format'),
      managedContractGroup('Input, marks & tooltip', [
        contractPropRef('showInput'),
        contractPropRef('clearable'),
        contractPropRef('unit'),
        contractPropRef('readOnly'),
        contractPropRef('resetValue'),
        contractPropRef('tooltipVisible'),
        contractPropRef('tooltipPlacement'),
        contractPropRef('showSteps'),
        contractPropRef('parts', { customField: { type: 'input-number', clearValueOnEmpty: true } }),
        contractPropRef('marks'),
      ], 'input-range-display', 'InputRange.group.display'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildInputVerificationCodePanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup('Basic', formItemBasicContractRefs(null), 'input-verification-code-basic', 'InputVerificationCode.group.basic'),
      managedContractGroup('Code settings', [
        contractPropRef('value'),
        contractPropRef('length'),
        contractPropRef('masked'),
        contractPropRef('readOnly'),
        contractPropRef('separator', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
      ], 'input-verification-code-settings', 'InputVerificationCode.group.code'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildInputSignaturePanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup('Basic', formItemBasicContractRefs(null), 'input-signature-basic', 'InputSignature.group.basic'),
      managedContractGroup('Canvas', [
        contractPropRef('value'),
        contractPropRef('width'),
        contractPropRef('height'),
        contractPropRef('color'),
        contractPropRef('bgColor'),
        contractPropRef('embed'),
        contractPropRef('readOnly'),
      ], 'input-signature-canvas', 'InputSignature.group.canvas'),
      managedContractGroup('Buttons', [
        contractPropRef('clearBtnLabel'),
        contractPropRef('clearBtnIcon'),
        contractPropRef('undoBtnLabel'),
        contractPropRef('undoBtnIcon'),
        contractPropRef('confirmBtnLabel', { visibleOn: 'this.embed !== true' }),
        contractPropRef('confirmBtnIcon', { visibleOn: 'this.embed !== true' }),
        contractPropRef('embedConfirmLabel', { visibleOn: 'this.embed === true' }),
        contractPropRef('embedConfirmIcon', { visibleOn: 'this.embed === true' }),
        contractPropRef('ebmedCancelLabel', { visibleOn: 'this.embed === true' }),
        contractPropRef('ebmedCancelIcon', { visibleOn: 'this.embed === true' }),
        contractPropRef('embedBtnIcon', { visibleOn: 'this.embed === true' }),
        contractPropRef('uploadApi', { visibleOn: 'this.embed === true' }),
      ], 'input-signature-buttons', 'InputSignature.group.buttons'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildInputSubFormPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup('Basic', formItemBasicContractRefs(contractPropRef('placeholder')), 'input-sub-form-basic', 'InputSubForm.group.basic'),
      managedContractGroup('Form schema & summary', [
        contractPropRef('form'),
        contractPropRef('value'),
        contractPropRef('multiple'),
        contractPropRef('labelField'),
        contractPropRef('btnLabel'),
      ], 'input-sub-form-form', 'InputSubForm.group.form'),
      managedContractGroup('Add/remove, count & drag', [
        contractPropRef('addable'),
        contractPropRef('addButtonText'),
        contractPropRef('removable'),
        contractPropRef('minLength', { visibleOn: 'this.multiple' }),
        contractPropRef('maxLength', { visibleOn: 'this.multiple' }),
        contractPropRef('draggable'),
      ], 'input-sub-form-behavior', 'InputSubForm.group.behavior'),
      managedContractGroup('Custom classes', [
        contractPropRef('addButtonClassName'),
        contractPropRef('itemClassName'),
        contractPropRef('itemsClassName'),
      ], 'input-sub-form-classes', 'InputSubForm.group.classes'),
      managedContractGroup(GROUP_TITLE_STATE, [...formItemStateContractRefs(), contractPropRef('readOnly'), contractPropRef('resetValue')], 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function buildInputFormulaPanel(): SchemaObject[] {
  return panelBody(
    [
      managedContractGroup('Basic', formItemBasicContractRefs(contractPropRef('placeholder')), 'input-formula-basic', 'InputFormula.group.basic'),
      managedContractGroup('Formula & variables/functions', [
        contractPropRef('value', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('variables'),
        contractPropRef('functions'),
        contractPropRef('evalMode'),
        contractPropRef('mixedMode'),
      ], 'input-formula-formula', 'InputFormula.group.formula'),
      managedContractGroup('Input mode & button style', [
        contractPropRef('inputMode'),
        contractPropRef('allowInput'),
        contractPropRef('level'),
        contractPropRef('btnLabel'),
      ], 'input-formula-mode', 'InputFormula.group.mode'),
      managedContractGroup(GROUP_TITLE_STATE, formItemStateContractRefs(), 'state'),
      managedContractGroup(GROUP_TITLE_VALIDATION, formItemValidationContractRefs(), 'validation'),
    ],
    appearanceBody(),
  )
}

function overlayUnionRef(name: string, placeholder?: string): SchemaObject {
  return contractPropRef(name, {
    customField: { type: 'input-text', pipeOut: numericStringOut },
    ...(placeholder !== undefined ? { placeholder } : {}),
  })
}

function buildDialogPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('dialog-basic', [
        contractPropRef('title', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('body', { customField: { type: 'textarea', minRows: 2, maxRows: 4 } }),
        contractPropRef('size'),
        overlayUnionRef('width', '500px'),
        overlayUnionRef('height'),
      ], 'dialog-basic'),
      __editorTitleKey: 'Dialog.group.basic',
    },
    {
      ...group('dialog-behavior', [
        contractPropRef('confirm'),
        contractPropRef('showCloseButton'),
        contractPropRef('closeOnEsc'),
        contractPropRef('closeOnOutside'),
        contractPropRef('showErrorMsg'),
        contractPropRef('showLoading'),
        contractPropRef('disabled'),
      ], 'dialog-behavior'),
      __editorTitleKey: 'Dialog.group.behavior',
    },
    {
      ...group('dialog-regions', [
        contractPropRef('headerClassName'),
        contractPropRef('bodyClassName'),
        contractPropRef('footerClassName'),
      ], 'dialog-regions'),
      __editorTitleKey: 'Dialog.group.regions',
    },
    {
      ...group('dialog-data', [
        contractPropRef('actions', { customField: { type: 'json' } }),
        contractPropRef('data', { customField: { type: 'json' } }),
        contractPropRef('name'),
      ], 'dialog-data'),
      __editorTitleKey: 'Dialog.group.data',
    },
  ])
}

function buildDrawerPanel(): SchemaObject[] {
  return panelBody([
    {
      ...group('drawer-basic', [
        contractPropRef('title', {
          customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
        }),
        contractPropRef('body', { customField: { type: 'textarea', minRows: 2, maxRows: 4 } }),
        contractPropRef('position'),
        contractPropRef('size'),
        overlayUnionRef('width', '500px'),
        overlayUnionRef('height', '500px'),
      ], 'drawer-basic'),
      __editorTitleKey: 'Drawer.group.basic',
    },
    {
      ...group('drawer-behavior', [
        contractPropRef('confirm'),
        contractPropRef('showCloseButton'),
        contractPropRef('closeOnEsc'),
        contractPropRef('closeOnOutside'),
      ], 'drawer-behavior'),
      __editorTitleKey: 'Drawer.group.behavior',
    },
    {
      ...group('drawer-regions', [
        contractPropRef('headerClassName'),
        contractPropRef('bodyClassName'),
        contractPropRef('footerClassName'),
      ], 'drawer-regions'),
      __editorTitleKey: 'Drawer.group.regions',
    },
    {
      ...group('drawer-data', [
        contractPropRef('actions', { customField: { type: 'json' } }),
        contractPropRef('data', { customField: { type: 'json' } }),
        contractPropRef('name'),
      ], 'drawer-data'),
      __editorTitleKey: 'Drawer.group.data',
    },
  ])
}

const PAGE_REGION_DEFAULT = ['body', 'toolbar', 'aside', 'header']
const pageRegionsIn = (value: unknown) =>
  Array.isArray(value)
    ? value
    : typeof value === 'string' && value.trim()
      ? value.split(',').map((item) => item.trim()).filter(Boolean)
      : [...PAGE_REGION_DEFAULT]
const pageRegionsOut = (value: unknown) =>
  Array.isArray(value) && value.length ? value : [...PAGE_REGION_DEFAULT]

function pageRegionsControl(): SchemaObject {
  return {
    type: 'checkboxes',
    name: 'regions',
    label: 'Regions',
    __editorLabelKey: 'Page.property.regions',
    pipeIn: pageRegionsIn,
    pipeOut: pageRegionsOut,
    joinValues: false,
    extractValue: true,
    inline: false,
    options: [
      { label: 'Body', value: 'body', __editorLabelKey: 'Page.region.body' },
      { label: 'Header', value: 'header', __editorLabelKey: 'Page.region.header' },
      { label: 'Toolbar', value: 'toolbar', __editorLabelKey: 'Page.region.toolbar' },
      { label: 'Aside', value: 'aside', __editorLabelKey: 'Page.region.aside' },
    ],
  }
}

function hostStateGroup(type: string): SchemaObject {
  return { ...commonStateGroup(type), __editorContractGroup: true }
}

export function buildPagePanel(): SchemaObject[] {
  const apiRef = () =>
    contractPropRef('initApi', {
      customField: { type: 'api-config-control', panelCustomControl: true, placeholder: 'http://' },
    })
  const jsonRef = (name: string) => contractPropRef(name, { customField: { type: 'json' } })
  const titleText = (name: string) =>
    contractPropRef(name, {
      customField: { type: 'input-text', trimContents: false, __editorKeepEmptyString: true },
    })
  const noAside = "regions && !ARRAYINCLUDES(regions, 'aside')"
  return panelBody(
    [
      managedContractGroup(
        'Basic',
        [
          pageRegionsControl(),
          titleText('title'),
          titleText('subTitle'),
          contractPropRef('remark', {
            customField: { type: 'remark-switch-control', panelCustomControl: true },
            hiddenOn: "!title || (regions && !ARRAYINCLUDES(regions, 'header'))",
          }),
          contractPropRef('name'),
        ],
        'page-basic',
        'Page.group.basic',
      ),
      managedContractGroup(
        'Layout and regions',
        [
          jsonRef('toolbar'),
          jsonRef('aside'),
          jsonRef('body'),
          contractPropRef('remarkPlacement'),
        ],
        'page-layout',
        'Page.group.layout',
      ),
      managedContractGroup(
        'Sidebar',
        [
          contractPropRef('asideResizor', { hiddenOn: noAside }),
          contractPropRef('asideSticky', { hiddenOn: noAside }),
          contractPropRef('asidePosition', {
            hiddenOn: noAside,
            control: 'button-group-select',
            size: 'sm',
          }),
          contractPropRef('asideMinWidth', { hiddenOn: `${noAside} || !asideResizor` }),
          contractPropRef('asideMaxWidth', { hiddenOn: `${noAside} || !asideResizor` }),
        ],
        'page-sidebar',
        'Page.group.sidebar',
      ),
      managedContractGroup(
        'Data',
        [jsonRef('data'), apiRef()],
        'page-data',
        'Page.group.data',
      ),
      managedContractGroup(
        'Loading and refresh',
        [
          contractPropRef('initFetch'),
          contractPropRef('interval'),
          contractPropRef('silentPolling'),
          contractPropRef('stopAutoRefreshWhen'),
          jsonRef('loadingConfig'),
        ],
        'page-lifecycle',
        'Page.group.lifecycle',
      ),
      managedContractGroup(
        'Mobile',
        [
          contractPropRef('mobileUI'),
          contractPropRef('useMobileUI'),
          jsonRef('pullRefresh'),
        ],
        'page-mobile',
        'Page.group.mobile',
      ),
      managedContractGroup(
        'Region classes',
        [
          contractPropRef('headerClassName'),
          contractPropRef('toolbarClassName'),
          contractPropRef('bodyClassName'),
          contractPropRef('asideClassName'),
          jsonRef('css'),
          jsonRef('cssVars'),
        ],
        'page-classes',
        'Page.group.classes',
      ),
      hostStateGroup('page'),
    ],
    [
      { type: CONTRACT_STYLE_REF_TYPE, className: 'baseControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'bodyControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'headerControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'titleControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'toolbarControlClassName' },
      { type: CONTRACT_STYLE_REF_TYPE, className: 'asideControlClassName' },
    ],
  )
}

function buildAppPanel(): SchemaObject[] {
  const jsonRef = (name: string) => contractPropRef(name, { customField: { type: 'json' } })
  return panelBody([
    managedContractGroup(
      'Basic',
      [
        contractPropRef('brandName'),
        contractPropRef('logo'),
        contractPropRef('name'),
      ],
      'app-basic',
      'App.group.basic',
    ),
    managedContractGroup(
      'Layout',
      [
        contractPropRef('layout'),
        contractPropRef('viewport'),
        contractPropRef('sidebarWidth'),
        contractPropRef('headerHeight'),
        contractPropRef('collapsibleSidebar'),
        contractPropRef('sidebarFolded'),
        contractPropRef('brandPlacement'),
        contractPropRef('breadcrumbPlacement'),
        contractPropRef('asideDark'),
        contractPropRef('showBreadcrumb'),
        contractPropRef('showBreadcrumbHomePath'),
      ],
      'app-layout',
      'App.group.layout',
    ),
    managedContractGroup(
      'Region content',
      [
        jsonRef('header'),
        jsonRef('asideHeader'),
        jsonRef('asideBefore'),
        jsonRef('asideAfter'),
        jsonRef('asideFooter'),
        jsonRef('footer'),
      ],
      'app-regions',
      'App.group.regions',
    ),
    managedContractGroup(
      'Data and menu',
      [
        jsonRef('pages'),
        contractPropRef('api', {
          customField: { type: 'api-config-control', panelCustomControl: true, placeholder: 'http://' },
        }),
        jsonRef('data'),
      ],
      'app-data',
      'App.group.data',
    ),
    managedContractGroup(
      'Appearance',
      [jsonRef('appearance')],
      'app-appearance',
      'App.group.appearance',
    ),
    hostStateGroup('app'),
  ])
}

function buildServicePanel(): SchemaObject[] {
  const apiRef = (name: string) =>
    contractPropRef(name, {
      customField: { type: 'api-config-control', panelCustomControl: true, placeholder: 'http://' },
    })
  const jsonRef = (name: string) => contractPropRef(name, { customField: { type: 'json' } })
  return panelBody([
    managedContractGroup(
      'Request config',
      [apiRef('api'), apiRef('schemaApi'), jsonRef('ws')],
      'service-request',
      'Service.group.request',
    ),
    managedContractGroup(
      'Loading and polling',
      [
        contractPropRef('initFetch'),
        contractPropRef('initFetchSchema'),
        contractPropRef('interval'),
        contractPropRef('stopAutoRefreshWhen'),
      ],
      'service-policy',
      'Service.group.policy',
    ),
    managedContractGroup(
      'Data and content',
      [jsonRef('data'), jsonRef('body'), contractPropRef('name')],
      'service-data',
      'Service.group.data',
    ),
    managedContractGroup(
      'Messages and loading',
      [
        contractPropRef('dataProvider', {
          customField: { type: 'textarea', minRows: 3 },
        }),
        jsonRef('messages'),
        contractPropRef('showErrorMsg'),
        jsonRef('loadingConfig'),
      ],
      'service-messages',
      'Service.group.messages',
    ),
    hostStateGroup('service'),
  ])
}

const PANEL_BUILDERS: Record<string, PanelBuilder> = {
  group: buildGroupPanel,
  fieldset: buildFieldSetPanel,
  form: formPanelBodyBase,
  crud: crudPanelBodyBase,
  tpl: buildTplPanel,
  code: buildCodePanel,
  json: buildJsonPanel,
  link: buildLinkPanel,
  markdown: buildMarkdownPanel,
  dialog: buildDialogPanel,
  drawer: buildDrawerPanel,
  page: buildPagePanel,
  app: buildAppPanel,
  service: buildServicePanel,
  date: buildDateDisplayPanel,
  datetime: buildDatetimeDisplayPanel,
  time: buildTimeDisplayPanel,
  month: buildMonthDisplayPanel,
  container: buildContainerPanel,
  panel: buildPanelPanel,
  wrapper: buildWrapperPanel,
  flex: buildFlexPanel,
  grid: buildGridPanel,
  'grid-2d': buildGrid2DPanel,
  hbox: buildHBoxPanel,
  'switch-container': buildSwitchContainerPanel,
  'pagination-wrapper': buildPaginationWrapperPanel,
  pagination: buildPaginationPanel,
  portlet: buildPortletPanel,
  tabs: buildTabsPanel,
  divider: buildDividerPanel,
  alert: buildAlertPanel,
  spinner: buildSpinnerPanel,
  avatar: buildAvatarPanel,
  audio: buildAudioPanel,
  tasks: buildTasksPanel,
  'web-component': buildWebComponentPanel,
  vamis: buildVamisEmbedPanel,
  wizard: buildWizardPanel,
  'input-text': buildInputTextPanel,
  'input-email': buildInputTextPanel,
  'input-password': () => inputTextPanel([contractPropRef('revealPassword')]),
  'input-url': buildInputTextPanel,
  textarea: buildTextareaPanel,
  'input-rich-text': buildInputRichTextPanel,
  'diff-editor': buildDiffEditorPanel,
  editor: buildEditorPanel,
  'input-number': buildInputNumberPanel,
  select: buildSelectPanel,
  formitem: buildFormItemPanel,
  options: buildOptionsPanel,
  control: buildControlPanel,
  checkbox: buildCheckboxPanel,
  'input-color': buildInputColorPanel,
  radio: buildRadioPanel,
  static: buildStaticPanel,
  switch: buildSwitchPanel,
  'input-date': buildInputDatePanel,
  'input-month': buildInputMonthPanel,
  'input-quarter': buildInputQuarterPanel,
  'input-year': buildInputYearPanel,
  'input-date-range': buildInputDateRangePanel,
  'input-month-range': buildInputMonthRangePanel,
  'input-quarter-range': buildInputQuarterRangePanel,
  'input-time-range': buildInputTimeRangePanel,
  'input-year-range': buildInputYearRangePanel,
  combo: buildComboPanel,
  'input-table': buildInputTablePanel,
  transfer: buildTransferPanel,
  'transfer-picker': buildTransferPickerPanel,
  'tabs-transfer': buildTabsTransferPanel,
  'tabs-transfer-picker': buildTabsTransferPickerPanel,
  picker: buildPickerPanel,
  'chained-select': buildChainedSelectPanel,
  'location-picker': buildLocationPickerPanel,
  'tree-select': buildTreeSelectPanel,
  'nested-select': buildNestedSelectPanel,
  'input-tree': buildInputTreePanel,
  'input-file': buildInputFilePanel,
  'input-image': buildInputImagePanel,
  'input-excel': buildInputExcelPanel,
  image: buildImagePanel,
  iframe: buildIframePanel,
  images: buildImagesPanel,
  log: buildLogPanel,
  'office-viewer': buildOfficeViewerPanel,
  'pdf-viewer': buildPdfViewerPanel,
  video: buildVideoPanel,
  nav: buildNavPanel,
  breadcrumb: buildBreadcrumbPanel,
  'anchor-nav': buildAnchorNavPanel,
  'tooltip-wrapper': buildTooltipWrapperPanel,
  custom: buildCustomPanel,
  'collapse-group': buildCollapseGroupPanel,
  collapse: buildCollapsePanel,
  progress: buildProgressPanel,
  status: buildStatusPanel,
  color: buildColorPanel,
  number: buildNumberPanel,
  icon: buildIconPanel,
  qrcode: buildQRCodePanel,
  barcode: buildBarCodePanel,
  tag: buildTagPanel,
  calendar: buildCalendarPanel,
  sparkline: buildSparklinePanel,
  timeline: buildTimelinePanel,
  shape: buildShapePanel,
  slider: buildSliderPanel,
  mapping: buildMappingPanel,
  steps: buildStepsPanel,
  chart: buildChartPanel,
  button: buildButtonPanel,
  action: buildButtonPanel,
  'button-group': buildButtonGroupPanel,
  'button-toolbar': buildButtonToolbarPanel,
  each: buildEachPanel,
  card: buildCardPanel,
  cards: buildCardsPanel,
  carousel: buildCarouselPanel,
  'grid-nav': buildGridNavPanel,
  list: buildListPanel,
  'search-box': buildSearchBoxPanel,
  'dropdown-button': buildDropdownButtonPanel,
  remark: buildRemarkPanel,
  property: buildPropertyPanelBody,
  'input-rating': buildInputRatingPanel,
  formula: buildFormulaPanel,
  'input-array': buildInputArrayPanel,
  'input-kv': buildInputKvPanel,
  'input-kvs': buildInputKvsPanel,
  'condition-builder': buildConditionBuilderPanel,
  'json-schema': buildJsonSchemaPanel,
  'json-schema-editor': buildJsonSchemaEditorPanel,
  'input-group': buildInputGroupPanel,
  'input-repeat': buildInputRepeatPanel,
  'input-range': buildInputRangePanel,
  'input-verification-code': buildInputVerificationCodePanel,
  'input-signature': buildInputSignaturePanel,
  'input-sub-form': buildInputSubFormPanel,
  'input-formula': buildInputFormulaPanel,
  'checkboxes': buildCheckboxesPanel,
  'radios': buildRadiosPanel,
  'chart-radios': buildChartRadiosPanel,
  'input-tag': buildInputTagPanel,
  'matrix-checkboxes': buildMatrixCheckboxesPanel,
  'button-group-select': buildButtonGroupSelectPanel,
  'input-city': buildInputCityPanel,
  uuid: buildUuidPanel,
  hidden: buildHiddenPanel,
  'list-select': buildListSelectPanel,
  table: buildTablePanel,
  table2: buildTable2Panel,
  'table-view': buildTableViewPanel,
}

function grid2dUnionRef(name: string, placeholder?: string): SchemaObject {
  return contractPropRef(name, {
    customField: { type: 'input-text', pipeOut: numericStringOut },
    ...(placeholder !== undefined ? { placeholder } : {}),
  })
}

function buildGrid2DPanel(): SchemaObject[] {
  return panelBody(
    [
      group('二维网格设置', [
        grid2dUnionRef('gap'),
        grid2dUnionRef('gapRow'),
        grid2dUnionRef('rowGap'),
        grid2dUnionRef('rowHeight', '3.125rem'),
        grid2dUnionRef('width', 'auto'),
      ], 'grid2d-settings'),
      group('格子集合', [contractPropRef('grids')], 'grid2d-grids'),
    ],
    appearanceBody(),
  )
}

function buildHBoxPanel(): SchemaObject[] {
  return panelBody(
    [
      group('水平布局', [
        contractPropRef('gap'),
        contractPropRef('align'),
        contractPropRef('subFormMode', { clearable: true }),
      ], 'hbox-layout'),
      group('列与子表单', [
        contractPropRef('columns'),
        contractPropRef('body'),
        contractPropRef('subFormHorizontal'),
      ], 'hbox-columns'),
    ],
    appearanceBody(),
  )
}

function buildSwitchContainerPanel(): SchemaObject[] {
  return panelBody(
    [
      group('基本', [contractPropRef('items')], 'basic'),
    ],
    [
      { type: CONTRACT_STYLE_REF_TYPE, className: 'baseControlClassName' },
      ...appearanceBody(),
    ],
  )
}

const PANEL_ALIASES: Record<string, string> = {
  fieldSet: 'fieldset',
  'static-table': 'table',
  'multi-select': 'select',
  'input-datetime': 'input-date',
  'input-time': 'input-date',
  'input-datetime-range': 'input-date-range',
  html: 'tpl',
  'qr-code': 'qrcode',
  amis: 'vamis',
}

export function dedicatedPanelTypes(): string[] {
  return [...Object.keys(PANEL_BUILDERS), ...Object.keys(PANEL_ALIASES)]
}

export function hasDedicatedPanel(type?: string): boolean {
  if (!type) return false
  const key = PANEL_ALIASES[type] || type
  return Object.prototype.hasOwnProperty.call(PANEL_BUILDERS, key)
}

export function buildPanelBody(
  type: string,
  options: {
    composeContractProperties?: boolean
    composeContractStyles?: boolean
    translate?: TranslateFn
    exclude?: readonly string[]
    excludeStyles?: readonly string[]
    schema?: SchemaObject
  } = {},
): SchemaObject[] | undefined {
  const key = PANEL_ALIASES[type] || type
  const builder = Object.prototype.hasOwnProperty.call(PANEL_BUILDERS, key) ? PANEL_BUILDERS[key] : undefined
  if (!builder) return undefined
  const common = withCommonPropertyGroups(key, builder())
  const composeProps = options.composeContractProperties !== false
  const composeStyles = options.composeContractStyles ?? composeProps
  if (!composeProps && !composeStyles) return common
  let body = common
  const translate = options.translate ?? makeTranslator()
  if (composeProps) {
    const resolved = resolveEditorProperties({ type: key, schema: options.schema })
    body = composePropertyContractPanel(body, resolved.properties, {
      type: key,
      schema: options.schema,
      translate,
      exclude: options.exclude,
      enabled: resolved.source === 'contract' || resolved.source === 'host',
      strict: false,
    }).body
  }
  if (composeStyles) {
    const resolvedStyles = resolveEditorStyles({ type: key, schema: options.schema })
    body = composeStyleContractPanel(body, resolvedStyles.styles, {
      type: key,
      schema: options.schema,
      translate,
      exclude: options.excludeStyles,
      autoCollect: true,
      enabled: resolvedStyles.source === 'contract' || resolvedStyles.source === 'host',
      strict: false,
    }).body
  }
  return localizePropertyContractPanel(body, translate)
}

function controlFor(node: SchemaObject): PropField['control'] | undefined {
  if (node.type === 'input-text' || node.type === 'api-config-control' || node.type === 'remark-switch-control') return 'text'
  if (node.type === 'textarea' || node.type === 'json') return 'textarea'
  if (node.type === 'input-number') return 'number'
  if (node.type === 'switch') return 'boolean'
  if (node.type === 'select') return 'select'
  return undefined
}

export function collectTopLevelFields(nodes: unknown, out: PropField[], seen: Set<string>) {
  if (!Array.isArray(nodes)) return
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    if (item.type === 'collapse') {
      collectTopLevelFields(item.body, out, seen)
      continue
    }
    if (item.type === 'tabs' && Array.isArray(item.tabs)) {
      const itemTabs = item.tabs as SchemaObject[]
      const propTab = itemTabs.find((tab) =>
        tab?.__editorId ? tab.__editorId === 'properties' : tab?.title === '属性',
      )
      if (propTab) collectTopLevelFields(propTab.body, out, seen)
      else itemTabs.forEach((tab) => collectTopLevelFields(tab?.body, out, seen))
      continue
    }
    const control = controlFor(item)
    if (!control || typeof item.name !== 'string' || !item.name || item.name.includes('.') || seen.has(item.name)) continue
    seen.add(item.name)
    const field: PropField = {
      key: item.name,
      label: typeof item.label === 'string' && item.label ? item.label : item.name,
      control,
    }
    if (control === 'select' && Array.isArray(item.options)) {
      field.options = (item.options as Option[])
        .filter((opt) => opt && typeof opt.value === 'string')
        .map((opt) => ({ label: String(opt.label), value: opt.value }))
    }
    out.push(field)
  }
}

/** 从专用面板提取顶层属性页字段作为向后兼容的 PropField 列表。 */
export function legacyFieldsForPanel(type?: string): PropField[] | undefined {
  if (!hasDedicatedPanel(type) || !type) return undefined
  const body = buildPanelBody(type) || []
  const out: PropField[] = []
  collectTopLevelFields(body, out, new Set())
  return out
}
