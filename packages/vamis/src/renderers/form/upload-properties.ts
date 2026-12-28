import type { LocaleConfig } from '@maxid-open/vamis-core'
import type {
  ComponentActionContract,
  ComponentEventContract,
  ComponentPropertyContract,
} from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, hostMouseEventLocalePair } from '../host-mouse-events'

export type UploadKind = 'file' | 'image'

interface UploadOptionSpec {
  value: string
  labelZh: string
  labelEn: string
}

interface UploadPropertySpec {
  name: string
  valueType: ComponentPropertyContract['valueType']
  edit: 'auto' | 'custom'
  labelZh: string
  labelEn: string
  descriptionZh?: string
  descriptionEn?: string
  accepts?: readonly (string | number | boolean | null)[]
  defaultValue?: string | number | boolean | null
  editorPrecision?: number
  options?: readonly UploadOptionSpec[]
}

/** InputFile.vue / InputImage（同一 SFC）共同读取的通用上传字段。 */
const UPLOAD_SHARED_SPECS: readonly UploadPropertySpec[] = [
  { name: 'value', valueType: 'string', edit: 'auto', labelZh: '当前值', labelEn: 'Current value' },
  { name: 'resetValue', valueType: 'string', edit: 'auto', labelZh: '重置回退值', labelEn: 'Reset fallback value' },
  { name: 'accept', valueType: 'string', edit: 'auto', labelZh: '接受的文件类型', labelEn: 'Accepted file types' },
  { name: 'capture', valueType: 'string', edit: 'auto', labelZh: '移动端捕获方式', labelEn: 'Capture source' },
  { name: 'multiple', valueType: 'boolean', edit: 'auto', labelZh: '多选上传', labelEn: 'Multiple upload' },
  {
    name: 'maxLength',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
    labelZh: '最大数量',
    labelEn: 'Max count',
  },
  {
    name: 'maxSize',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
    labelZh: '最大文件大小（字节）',
    labelEn: 'Max file size (bytes)',
  },
  { name: 'asBase64', valueType: 'boolean', edit: 'auto', labelZh: '按 Base64 存储', labelEn: 'Store as Base64' },
  { name: 'asBlob', valueType: 'boolean', edit: 'auto', labelZh: '按 Blob 存储', labelEn: 'Store as Blob' },
  {
    name: 'autoUpload',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
    labelZh: '自动上传',
    labelEn: 'Auto upload',
  },
  {
    name: 'hideUploadButton',
    valueType: 'boolean',
    edit: 'auto',
    labelZh: '隐藏上传按钮',
    labelEn: 'Hide upload button',
  },
  {
    name: 'receiver',
    valueType: 'object',
    edit: 'custom',
    accepts: ['string'],
    descriptionZh: '上传接口（字符串或 API 配置）；文件以 form-data 的 fileField 字段提交',
    descriptionEn: 'Upload API (string or API config); the file is posted as the form-data field fileField',
    labelZh: '上传接口',
    labelEn: 'Upload API',
  },
  {
    name: 'initAutoFill',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
    labelZh: '初始化时自动填充',
    labelEn: 'Auto fill on init',
  },
  {
    name: 'invalidTypeMessage',
    valueType: 'string',
    edit: 'auto',
    labelZh: '类型校验失败提示',
    labelEn: 'Invalid type message',
  },
  {
    name: 'invalidSizeMessage',
    valueType: 'string',
    edit: 'auto',
    labelZh: '大小校验失败提示',
    labelEn: 'Invalid size message',
  },
  { name: 'extractValue', valueType: 'boolean', edit: 'auto', labelZh: '仅提取值', labelEn: 'Extract values only' },
  {
    name: 'joinValues',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
    labelZh: '拼接多选值',
    labelEn: 'Join multiple values',
  },
  { name: 'delimiter', valueType: 'string', edit: 'auto', labelZh: '分隔符', labelEn: 'Delimiter' },
  { name: 'fileField', valueType: 'string', edit: 'auto', labelZh: '文件字段名', labelEn: 'File field name' },
  { name: 'nameField', valueType: 'string', edit: 'auto', labelZh: '名称字段', labelEn: 'Name field' },
  { name: 'valueField', valueType: 'string', edit: 'auto', labelZh: '值字段', labelEn: 'Value field' },
  { name: 'urlField', valueType: 'string', edit: 'auto', labelZh: 'URL 字段', labelEn: 'URL field' },
  {
    name: 'useChunk',
    valueType: 'string',
    edit: 'custom',
    accepts: [true, false],
    descriptionZh: 'true 强制分块、false 关闭，留空或 auto 按 chunkSize 自动判断',
    descriptionEn: 'true forces chunks, false disables them; empty or auto decides by chunkSize',
    labelZh: '分块上传',
    labelEn: 'Chunked upload',
  },
  {
    name: 'chunkSize',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
    labelZh: '分块大小（字节）',
    labelEn: 'Chunk size (bytes)',
  },
  {
    name: 'concurrency',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
    labelZh: '分块并发数',
    labelEn: 'Chunk concurrency',
  },
  {
    name: 'startChunkApi',
    valueType: 'object',
    edit: 'custom',
    accepts: ['string'],
    labelZh: '分块初始化接口',
    labelEn: 'Start chunk API',
  },
  {
    name: 'chunkApi',
    valueType: 'object',
    edit: 'custom',
    accepts: ['string'],
    labelZh: '分块上传接口',
    labelEn: 'Chunk upload API',
  },
  {
    name: 'finishChunkApi',
    valueType: 'object',
    edit: 'custom',
    accepts: ['string'],
    labelZh: '分块完成接口',
    labelEn: 'Finish chunk API',
  },
]

/** input-file 专有字段（image 模式不渲染/不读取）。 */
const UPLOAD_FILE_SPECS: readonly UploadPropertySpec[] = [
  { name: 'btnLabel', valueType: 'string', edit: 'auto', labelZh: '上传按钮文案', labelEn: 'Upload button text' },
  { name: 'drag', valueType: 'boolean', edit: 'auto', labelZh: '拖拽上传', labelEn: 'Drag and drop upload' },
  { name: 'btnClassName', valueType: 'string', edit: 'auto', labelZh: '上传按钮类名', labelEn: 'Upload button class' },
  {
    name: 'btnUploadClassName',
    valueType: 'string',
    edit: 'auto',
    labelZh: '上传操作按钮类名',
    labelEn: 'Upload action button class',
  },
  {
    name: 'downloadUrl',
    valueType: 'string',
    edit: 'auto',
    accepts: [false],
    descriptionZh: '字符串作为下载地址前缀；false 禁用文件名链接',
    descriptionEn: 'String prefix for download URLs; false disables filename links',
    labelZh: '下载地址前缀',
    labelEn: 'Download URL prefix',
  },
  {
    name: 'templateUrl',
    valueType: 'object',
    edit: 'custom',
    accepts: ['string'],
    descriptionZh: '模板下载地址（字符串或 API 配置），支持模板变量',
    descriptionEn: 'Template download URL (string or API config); supports template variables',
    labelZh: '模板下载地址',
    labelEn: 'Template URL',
  },
  { name: 'documentation', valueType: 'string', edit: 'auto', labelZh: '说明文档内容', labelEn: 'Documentation text' },
  { name: 'documentLink', valueType: 'string', edit: 'auto', labelZh: '说明文档链接', labelEn: 'Documentation link' },
]

/** input-image 专有字段（file 模式不渲染/不读取）。 */
const UPLOAD_IMAGE_SPECS: readonly UploadPropertySpec[] = [
  {
    name: 'uploadBtnText',
    valueType: 'schema',
    edit: 'custom',
    accepts: ['string'],
    descriptionZh: '字符串文案或 Schema 节点；对象按 SchemaRenderer 渲染',
    descriptionEn: 'String text or a Schema node rendered by SchemaRenderer',
    labelZh: '上传区文案',
    labelEn: 'Upload button content',
  },
  {
    name: 'limit',
    valueType: 'object',
    edit: 'custom',
    descriptionZh: '限制图片宽高/最小/最大尺寸与宽高比（width/height/minWidth/minHeight/maxWidth/maxHeight/aspectRatio）',
    descriptionEn: 'Restrict image dimensions and aspect ratio (width/height/minWidth/minHeight/maxWidth/maxHeight/aspectRatio)',
    labelZh: '图片尺寸限制',
    labelEn: 'Image size limit',
  },
  { name: 'frameImage', valueType: 'string', edit: 'auto', labelZh: '占位图地址', labelEn: 'Frame image URL' },
  { name: 'fixedSize', valueType: 'boolean', edit: 'auto', labelZh: '固定尺寸', labelEn: 'Fixed size' },
  {
    name: 'fixedSizeClassName',
    valueType: 'string',
    edit: 'auto',
    labelZh: '固定尺寸类名',
    labelEn: 'Fixed size class',
  },
  { name: 'draggable', valueType: 'boolean', edit: 'auto', labelZh: '可拖拽排序', labelEn: 'Draggable ordering' },
  { name: 'draggableTip', valueType: 'string', edit: 'auto', labelZh: '拖拽提示', labelEn: 'Drag tip' },
  { name: 'imageClassName', valueType: 'string', edit: 'auto', labelZh: '图片类名', labelEn: 'Image class' },
  {
    name: 'crop',
    valueType: 'object',
    edit: 'custom',
    accepts: ['boolean'],
    descriptionZh: 'true 使用默认裁剪配置，或传 cropperjs 选项对象；与 multiple 互斥',
    descriptionEn: 'true uses default crop options or pass a cropperjs options object; mutually exclusive with multiple',
    labelZh: '裁剪配置',
    labelEn: 'Crop configuration',
  },
  {
    name: 'dropCrop',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
    labelZh: '选图后裁剪',
    labelEn: 'Crop after selecting',
  },
  { name: 'initCrop', valueType: 'boolean', edit: 'auto', labelZh: '初始图裁剪', labelEn: 'Crop initial image' },
  { name: 'cropFormat', valueType: 'string', edit: 'auto', labelZh: '裁剪输出格式', labelEn: 'Crop output format' },
  { name: 'cropQuality', valueType: 'number', edit: 'auto', labelZh: '裁剪质量', labelEn: 'Crop quality' },
  {
    name: 'reCropable',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
    labelZh: '允许再次裁剪',
    labelEn: 'Allow re-crop',
  },
]

function uploadSpecs(kind: UploadKind): readonly UploadPropertySpec[] {
  return [...UPLOAD_SHARED_SPECS, ...(kind === 'file' ? UPLOAD_FILE_SPECS : UPLOAD_IMAGE_SPECS)]
}

export function createUploadOwnProperties(prefix: string, kind: UploadKind): ComponentPropertyContract[] {
  return uploadSpecs(kind).map((spec) => {
    const prop: ComponentPropertyContract = {
      name: spec.name,
      labelKey: `${prefix}.property.${spec.name}`,
      valueType: spec.valueType,
      edit: spec.edit,
    }
    if (spec.descriptionZh && spec.descriptionEn) prop.descriptionKey = `${prefix}.property.${spec.name}.description`
    if (spec.accepts) prop.accepts = [...spec.accepts]
    if (spec.defaultValue !== undefined) prop.defaultValue = spec.defaultValue
    if (spec.editorPrecision !== undefined) prop.editorPrecision = spec.editorPrecision
    if (spec.options) {
      prop.options = spec.options.map((option) => ({
        labelKey: `${prefix}.property.${spec.name}.option.${option.value}`,
        value: option.value,
      }))
    }
    return prop
  })
}

export function createUploadProperties(prefix: string, kind: UploadKind): ComponentPropertyContract[] {
  return composeContractProperties([
    createFormItemProperties({ exclude: ['placeholder'] }),
    createUploadOwnProperties(prefix, kind),
  ])
}

function uploadDataSchema(prefix: string, fields: readonly string[]): Array<Record<string, unknown>> {
  const properties: Record<string, unknown> = {}
  for (const field of fields) {
    properties[field] = { title: `${prefix}.event.data.${field}` }
  }
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: `${prefix}.event.data.data`,
          properties,
        },
      },
    },
  ]
}

export const UPLOAD_FILE_EVENT = {
  change: 'change',
  remove: 'remove',
  success: 'success',
  fail: 'fail',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type UploadFileEventName = (typeof UPLOAD_FILE_EVENT)[keyof typeof UPLOAD_FILE_EVENT]

export function createUploadEvents(prefix: string): ComponentEventContract[] {
  return [
    {
      eventName: 'change',
      eventLabel: `${prefix}.event.change`,
      description: `${prefix}.event.change.description`,
      dataSchema: uploadDataSchema(prefix, ['value', 'file']),
    },
    {
      eventName: 'remove',
      eventLabel: `${prefix}.event.remove`,
      description: `${prefix}.event.remove.description`,
      dataSchema: uploadDataSchema(prefix, ['value', 'item', 'path', 'file']),
    },
    {
      eventName: 'success',
      eventLabel: `${prefix}.event.success`,
      description: `${prefix}.event.success.description`,
      dataSchema: uploadDataSchema(prefix, ['value', 'item', 'result', 'path', 'file']),
    },
    {
      eventName: 'fail',
      eventLabel: `${prefix}.event.fail`,
      description: `${prefix}.event.fail.description`,
      dataSchema: uploadDataSchema(prefix, ['value', 'item', 'error', 'path', 'file']),
    },
    ...createHostMouseEvents(prefix),
  ]
}

export const UPLOAD_SHARED_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Upload.runtime.selectAgain': '重新选择',
    'Upload.runtime.addMore': '继续添加',
    'Upload.runtime.documentation': '帮助文档',
    'Upload.runtime.downloadTemplate': '下载模板',
    'Upload.runtime.dragHere': '将文件拖到此处，或',
    'Upload.runtime.clickUpload': '点击上传',
    'Upload.runtime.uploadFailed': '文件上传失败，请重试',
    'Upload.runtime.apiError': '接口返回错误，请仔细检查',
    'Upload.runtime.readFailed': '文件读取失败',
    'Upload.runtime.uploadPending': '文件上传未完成',
    'Upload.runtime.invalidSizeMessage': '文件大小不超过 {{maxSize}}',
    'Upload.runtime.invalidTypeMessage': '{{files}} 不符合类型的 {{accept}} 的设定，请仔细检查',
    'Upload.runtime.remove': '移除',
    'Upload.runtime.retryUpload': '重试上传',
    'Upload.runtime.pauseUpload': '暂停上传',
    'Upload.runtime.startUpload': '开始上传',
    'Upload.runtime.summaryFilePrefix': '已成功上传 {{uploaded}} 个文件，{{failed}} 个文件上传失败，',
    'Upload.runtime.summaryFileSuffix': '失败文件',
    'Upload.runtime.summaryImagePrefix': '已成功上传 {{uploaded}} 个图片，{{failed}} 个图片上传失败，',
    'Upload.runtime.summaryImageSuffix': '失败图片',
    'Upload.runtime.imageReadFailed': '图片读取失败',
    'Upload.runtime.imageLimitWidth': '请上传宽度 {{width}}px 的图片',
    'Upload.runtime.imageLimitHeight': '请上传高度 {{height}}px 的图片',
    'Upload.runtime.imageLimitMinWidth': '请上传不要小于 {{minWidth}}px 宽的图片',
    'Upload.runtime.imageLimitMinHeight': '请上传不要小于 {{minHeight}}px 高的图片',
    'Upload.runtime.imageLimitMaxWidth': '请上传不要大于 {{maxWidth}}px 宽的图片',
    'Upload.runtime.imageLimitMaxHeight': '请上传不要大于 {{maxHeight}}px 高的图片',
    'Upload.runtime.imageLimitRatio': '请上传尺寸比率为 {{ratio}} 的图片',
    'Upload.runtime.imagePlaceholderName': '图片',
    'Upload.runtime.draggableTip': '拖拽排序',
  },
  'en-US': {
    'Upload.runtime.selectAgain': 'Select again',
    'Upload.runtime.addMore': 'Add more',
    'Upload.runtime.documentation': 'Documentation',
    'Upload.runtime.downloadTemplate': 'Download template',
    'Upload.runtime.dragHere': 'Drag files here, or ',
    'Upload.runtime.clickUpload': 'click to upload',
    'Upload.runtime.uploadFailed': 'File upload failed, please try again',
    'Upload.runtime.apiError': 'The API returned an error, please check',
    'Upload.runtime.readFailed': 'Failed to read file',
    'Upload.runtime.uploadPending': 'File upload is not finished',
    'Upload.runtime.invalidSizeMessage': 'File size must not exceed {{maxSize}}',
    'Upload.runtime.invalidTypeMessage': '{{files}} do not match the accepted types {{accept}}, please check',
    'Upload.runtime.remove': 'Remove',
    'Upload.runtime.retryUpload': 'Retry upload',
    'Upload.runtime.pauseUpload': 'Pause upload',
    'Upload.runtime.startUpload': 'Start upload',
    'Upload.runtime.summaryFilePrefix': '{{uploaded}} files uploaded successfully, {{failed}} files failed to upload, ',
    'Upload.runtime.summaryFileSuffix': 'failed files',
    'Upload.runtime.summaryImagePrefix': '{{uploaded}} images uploaded successfully, {{failed}} images failed to upload, ',
    'Upload.runtime.summaryImageSuffix': 'failed images',
    'Upload.runtime.imageReadFailed': 'Failed to read image',
    'Upload.runtime.imageLimitWidth': 'Please upload an image {{width}}px wide',
    'Upload.runtime.imageLimitHeight': 'Please upload an image {{height}}px high',
    'Upload.runtime.imageLimitMinWidth': 'Please upload an image at least {{minWidth}}px wide',
    'Upload.runtime.imageLimitMinHeight': 'Please upload an image at least {{minHeight}}px high',
    'Upload.runtime.imageLimitMaxWidth': 'Please upload an image no wider than {{maxWidth}}px',
    'Upload.runtime.imageLimitMaxHeight': 'Please upload an image no taller than {{maxHeight}}px',
    'Upload.runtime.imageLimitRatio': 'Please upload an image with an aspect ratio of {{ratio}}',
    'Upload.runtime.imagePlaceholderName': 'Image',
    'Upload.runtime.draggableTip': 'Drag to sort',
  },
}

export function createUploadOwnLocaleEntries(
  prefix: string,
  kind: UploadKind,
): { zh: LocaleConfig; en: LocaleConfig } {
  const hostPair = hostMouseEventLocalePair(prefix)
  const zh: LocaleConfig = {
    ...UPLOAD_SHARED_RUNTIME_LOCALES['zh-CN'],
    ...hostPair.zh,
    [`${prefix}.event.data.data`]: '事件数据',
    [`${prefix}.event.data.value`]: '当前表单值',
    [`${prefix}.event.data.file`]: '文件快照',
    [`${prefix}.event.data.item`]: '文件项',
    [`${prefix}.event.data.result`]: '上传接口返回值',
    [`${prefix}.event.data.error`]: '错误信息',
    [`${prefix}.event.data.path`]: '文件名称',
    [`${prefix}.event.change`]: '值变化',
    [`${prefix}.event.change.description`]:
      '上传值与文件状态变化（含上传失败）时派发；data.value 为当前表单值，data.file 为文件快照；preventDefault 阻止写回表单字段',
    [`${prefix}.event.remove`]: '移除文件',
    [`${prefix}.event.remove.description`]:
      '移除文件前派发；data.item 为被移除项，data.path 为文件名；preventDefault 阻止移除',
    [`${prefix}.event.success`]: '上传成功',
    [`${prefix}.event.success.description`]:
      '单个文件上传成功后派发；data.item 为上传项，data.result 为接口返回，data.path 为文件名；preventDefault 时本次成功结果不落盘',
    [`${prefix}.event.fail`]: '上传失败',
    [`${prefix}.event.fail.description`]:
      '单个文件上传失败后派发；data.item 为失败项，data.error 为错误信息；失败状态照常落盘',
    [`${prefix}.action.clear`]: '清空',
    [`${prefix}.action.clear.description`]:
      '清空当前组件内部文件列表并把表单字段写为空字符串；不派发 change 事件',
    [`${prefix}.group.basic`]: '基本',
    [`${prefix}.group.upload`]: '上传设置',
    [`${prefix}.group.state`]: '状态',
    [`${prefix}.group.validation`]: '校验',
  }
  const en: LocaleConfig = {
    ...UPLOAD_SHARED_RUNTIME_LOCALES['en-US'],
    ...hostPair.en,
    [`${prefix}.event.data.data`]: 'Event data',
    [`${prefix}.event.data.value`]: 'Current form value',
    [`${prefix}.event.data.file`]: 'File snapshot',
    [`${prefix}.event.data.item`]: 'File item',
    [`${prefix}.event.data.result`]: 'Upload API response',
    [`${prefix}.event.data.error`]: 'Error message',
    [`${prefix}.event.data.path`]: 'File name',
    [`${prefix}.event.change`]: 'Value change',
    [`${prefix}.event.change.description`]:
      'Dispatched when the uploaded value or file state changes (including failures); data.value is the current form value and data.file is a file snapshot; preventDefault blocks writing the form field',
    [`${prefix}.event.remove`]: 'Remove file',
    [`${prefix}.event.remove.description`]:
      'Dispatched before removing a file; data.item is the removed item and data.path is its name; preventDefault keeps the file',
    [`${prefix}.event.success`]: 'Upload succeeded',
    [`${prefix}.event.success.description`]:
      'Dispatched after one file uploads successfully; data.item is the uploaded item, data.result is the API response and data.path is its name; preventDefault keeps the success result from being committed',
    [`${prefix}.event.fail`]: 'Upload failed',
    [`${prefix}.event.fail.description`]:
      'Dispatched after one file upload fails; data.item is the failed item and data.error is the error message; the failed state is still committed',
    [`${prefix}.action.clear`]: 'Clear',
    [`${prefix}.action.clear.description`]:
      'Clear the internal file list and write an empty string to the form field; change is not dispatched',
    [`${prefix}.group.basic`]: 'Basic',
    [`${prefix}.group.upload`]: 'Upload settings',
    [`${prefix}.group.state`]: 'State',
    [`${prefix}.group.validation`]: 'Validation',
  }
  if (kind === 'file') {
    zh[`${prefix}.group.display`] = '文件展示'
    en[`${prefix}.group.display`] = 'File display'
  } else {
    zh[`${prefix}.group.image`] = '图片设置'
    en[`${prefix}.group.image`] = 'Image settings'
    zh[`${prefix}.group.crop`] = '裁剪'
    en[`${prefix}.group.crop`] = 'Crop'
  }
  for (const spec of uploadSpecs(kind)) {
    zh[`${prefix}.property.${spec.name}`] = spec.labelZh
    en[`${prefix}.property.${spec.name}`] = spec.labelEn
    if (spec.descriptionZh && spec.descriptionEn) {
      zh[`${prefix}.property.${spec.name}.description`] = spec.descriptionZh
      en[`${prefix}.property.${spec.name}.description`] = spec.descriptionEn
    }
    if (spec.options) {
      for (const option of spec.options) {
        zh[`${prefix}.property.${spec.name}.option.${option.value}`] = option.labelZh
        en[`${prefix}.property.${spec.name}.option.${option.value}`] = option.labelEn
      }
    }
  }
  return { zh, en }
}

export function createUploadLocales(
  prefix: string,
  kind: UploadKind,
  formItemLocales: Record<string, LocaleConfig>,
): Record<string, LocaleConfig> {
  const own = createUploadOwnLocaleEntries(prefix, kind)
  return {
    'zh-CN': {
      ...formItemLocales['zh-CN'],
      ...own.zh,
    },
    'en-US': {
      ...formItemLocales['en-US'],
      ...own.en,
    },
  }
}

export const UPLOAD_FILE_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'clear',
    actionLabel: 'InputFile.action.clear',
    description: 'InputFile.action.clear.description',
  },
]

export const UPLOAD_IMAGE_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'clear',
    actionLabel: 'InputImage.action.clear',
    description: 'InputImage.action.clear.description',
  },
]
