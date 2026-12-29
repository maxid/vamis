import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('InputRichText')

export const INPUT_RICH_TEXT_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'InputRichText.runtime.loadFailed': '富文本编辑器加载失败',
    'InputRichText.runtime.uploadFailed': '上传失败',
  },
  'en-US': {
    'InputRichText.runtime.loadFailed': 'Failed to load rich text editor',
    'InputRichText.runtime.uploadFailed': 'Upload failed',
  },
}

export const INPUT_RICH_TEXT_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'InputRichText.group.basic': '基本',
    'InputRichText.group.content': '内容',
    'InputRichText.group.editor': '编辑器',
    'InputRichText.group.upload': '上传',
    'InputRichText.group.state': '状态',
    'InputRichText.group.validation': '校验',
    'InputRichText.property.value': '富文本内容',
    'InputRichText.property.vendor': '编辑器类型',
    'InputRichText.property.vendor.option.tinymce': 'TinyMCE',
    'InputRichText.property.vendor.option.froala': 'Froala',
    'InputRichText.property.receiver': '图片上传接口',
    'InputRichText.property.videoReceiver': '视频上传接口',
    'InputRichText.property.fileReceiver': '文件上传接口',
    'InputRichText.property.fileField': '上传文件字段名',
    'InputRichText.property.borderMode': '边框模式',
    'InputRichText.property.borderMode.option.full': '完整边框',
    'InputRichText.property.borderMode.option.half': '半边框',
    'InputRichText.property.borderMode.option.none': '无边框',
    'InputRichText.property.options': '编辑器配置',
    'InputRichText.property.buttons': 'Froala 工具栏按钮',
    'InputRichText.property.readOnly': '只读',
    'InputRichText.event.change': '值变化',
    'InputRichText.event.change.description': '富文本内容变化时触发',
    'InputRichText.event.data.data': '事件数据',
    'InputRichText.event.data.value': '富文本内容',
    ...INPUT_RICH_TEXT_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'InputRichText.group.basic': 'Basic',
    'InputRichText.group.content': 'Content',
    'InputRichText.group.editor': 'Editor',
    'InputRichText.group.upload': 'Upload',
    'InputRichText.group.state': 'State',
    'InputRichText.group.validation': 'Validation',
    'InputRichText.property.value': 'Rich text content',
    'InputRichText.property.vendor': 'Editor type',
    'InputRichText.property.vendor.option.tinymce': 'TinyMCE',
    'InputRichText.property.vendor.option.froala': 'Froala',
    'InputRichText.property.receiver': 'Image upload API',
    'InputRichText.property.videoReceiver': 'Video upload API',
    'InputRichText.property.fileReceiver': 'File upload API',
    'InputRichText.property.fileField': 'Upload file field',
    'InputRichText.property.borderMode': 'Border mode',
    'InputRichText.property.borderMode.option.full': 'Full border',
    'InputRichText.property.borderMode.option.half': 'Half border',
    'InputRichText.property.borderMode.option.none': 'No border',
    'InputRichText.property.options': 'Editor options',
    'InputRichText.property.buttons': 'Froala toolbar buttons',
    'InputRichText.property.readOnly': 'Read only',
    'InputRichText.event.change': 'Value change',
    'InputRichText.event.change.description': 'Triggered when rich text content changes',
    'InputRichText.event.data.data': 'Event data',
    'InputRichText.event.data.value': 'Rich text content',
    ...INPUT_RICH_TEXT_RUNTIME_LOCALES['en-US'],
  },
}
