/**
 * `ProResourceField.type` 支持的标准表单编辑控件 type 集合（静态只读常量）。
 * 与 core 静态表单目录 `FORM_ITEM_TYPES`（`vamis-core` 包内静态常量）保持一致：
 * 因 Pro 纯函数层不允许对 core 做值导入（package-boundary 守卫），此处存放纯字面量常量，
 * 并由单测交叉断言它与 core `FORM_ITEM_TYPES` 集合严格相等，杜绝两份词表漂移。
 * 不包含 `date` / `datetime` 等纯展示 StaticValue type（编辑态应写 `input-date` / `input-datetime`）。
 * 宿主自定义表单 Block type 通过 `validateProCrudSpec` 的 `options.customFieldTypes` 显式追加。
 */
export const PRO_FORM_FIELD_TYPES: readonly string[] = [
  'cascader-select',
  'chained-select',
  'checkbox',
  'checkboxes',
  'combo',
  'diff-editor',
  'editor',
  'fieldset',
  'formula',
  'group',
  'hidden',
  'input-array',
  'input-city',
  'input-color',
  'input-date',
  'input-date-range',
  'input-datetime',
  'input-datetime-range',
  'input-excel',
  'input-file',
  'input-formula',
  'input-group',
  'input-image',
  'input-kv',
  'input-kvs',
  'input-month',
  'input-month-range',
  'input-number',
  'input-password',
  'input-quarter',
  'input-quarter-range',
  'input-range',
  'input-rating',
  'input-repeat',
  'input-rich-text',
  'input-signature',
  'input-sub-form',
  'input-table',
  'input-tag',
  'input-text',
  'input-time',
  'input-time-range',
  'input-tree',
  'input-verification-code',
  'input-year',
  'input-year-range',
  'json-schema',
  'json-schema-editor',
  'list-select',
  'location-picker',
  'matrix-checkboxes',
  'nested-select',
  'picker',
  'radio',
  'radios',
  'select',
  'static',
  'switch',
  'tabs-transfer',
  'tabs-transfer-picker',
  'textarea',
  'transfer',
  'transfer-picker',
  'tree-select',
  'uuid',
] as const

const PRO_FORM_FIELD_TYPE_SET: ReadonlySet<string> = new Set(PRO_FORM_FIELD_TYPES)

/** 判断字段 type 是否在 `ProCrudSpec` 内置表单控件词表内（纯字符串精确匹配）。 */
export function isProFormFieldType(type: string): boolean {
  return PRO_FORM_FIELD_TYPE_SET.has(type)
}
