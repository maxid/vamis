export type RichTextVendor = 'tinymce' | 'froala'

export interface RichTextUploadResult {
  link: string
  meta: Record<string, unknown>
}

export interface RichTextUploadApiInfo {
  url: string
  data: Record<string, unknown>
}

export interface RichTextCreateOptions {
  vendor: RichTextVendor
  target: HTMLElement
  value: string
  disabled: boolean
  locale: string
  placeholder: string
  fileField: string
  options: Record<string, any>
  buttons?: string[]
  richTextToken?: string
  imageApi: RichTextUploadApiInfo
  videoApi: RichTextUploadApiInfo
  uploadFile: (
    blob: Blob,
    filename: string,
    mediaType: 'file' | 'image' | 'media',
  ) => Promise<RichTextUploadResult>
  loadTinymcePlugin?: (tinymce: any) => void | Promise<void>
  onChange: (value: string) => void
  onFocus?: () => void
  onBlur?: () => void
}

export interface RichTextEditorHandle {
  destroy(): void
  setContent(value: string): void
}

export const FROALA_DEFAULT_BUTTONS: readonly string[] = [
  'undo',
  'redo',
  'paragraphFormat',
  'textColor',
  'backgroundColor',
  'bold',
  'underline',
  'strikeThrough',
  'formatOL',
  'formatUL',
  'align',
  'quote',
  'insertLink',
  'insertImage',
  'insertEmotion',
  'insertTable',
  'html',
]

export const TINYMCE_DEFAULT_PLUGINS: readonly string[] = [
  'advlist',
  'autolink',
  'autoresize',
  'link',
  'image',
  'lists',
  'charmap',
  'preview',
  'anchor',
  'pagebreak',
  'searchreplace',
  'wordcount',
  'visualblocks',
  'visualchars',
  'code',
  'fullscreen',
  'insertdatetime',
  'media',
  'nonbreaking',
  'table',
  'emoticons',
  'template',
  'help',
  'quickbars',
]

export const TINYMCE_DEFAULT_TOOLBAR =
  'undo redo | blocks | bold italic | alignleft aligncenter alignright alignjustify | ' +
  'bullist numlist outdent indent | link image | preview media | ' +
  'fontfamily fontsize forecolor backcolor emoticons | print help'

export const TINYMCE_DEFAULT_CONTENT_STYLE = [
  '.mce-content-body div.mce-resizehandle { background-color: #4099ff; border-color: #4099ff; border-style: solid; border-width: 1px; box-sizing: border-box; height: 10px; position: absolute; width: 10px; z-index: 1298 } .mce-content-body .mce-clonedresizable { cursor: default; opacity: .5; outline: 1px dashed #000; position: absolute; z-index: 10001 }',
  '[data-mce-bogus] video {display:none;}',
].join('\n')

export const TINYMCE_DEFAULT_MENU = {
  file: { title: 'File', items: 'newdocument restoredraft | preview | print ' },
  edit: {
    title: 'Edit',
    items: 'undo redo | cut copy paste | selectall | searchreplace',
  },
  view: {
    title: 'View',
    items: 'code | visualaid visualchars visualblocks | preview fullscreen',
  },
  insert: {
    title: 'Insert',
    items:
      'image link media template codesample inserttable | charmap emoticons hr | pagebreak nonbreaking anchor toc | insertdatetime',
  },
  format: {
    title: 'Format',
    items:
      'bold italic underline strikethrough superscript subscript codeformat | styles blocks fontsize align | forecolor backcolor | removeformat',
  },
  tools: { title: 'Tools', items: 'code wordcount' },
  table: {
    title: 'Table',
    items: 'inserttable | cell row column | tableprops deletetable',
  },
  help: { title: 'Help', items: 'help' },
}

/** 按 vendor 懒加载对应编辑器模块（TinyMCE 与 Froala 各自独立 chunk / CSS）。 */
export async function createRichTextEditor(
  opts: RichTextCreateOptions,
): Promise<RichTextEditorHandle> {
  if (opts.vendor === 'froala') {
    const mod = await import('./rich-text-froala')
    return mod.createFroalaEditor(opts)
  }
  const mod = await import('./rich-text-tinymce')
  return mod.createTinymceEditor(opts)
}
