import tinymce from 'tinymce/tinymce'
import 'tinymce/icons/default'
import 'tinymce/themes/silver'
import 'tinymce/models/dom'
import 'tinymce/plugins/advlist'
import 'tinymce/plugins/autolink'
import 'tinymce/plugins/autoresize'
import 'tinymce/plugins/lists'
import 'tinymce/plugins/link'
import 'tinymce/plugins/image'
import 'tinymce/plugins/charmap'
import 'tinymce/plugins/preview'
import 'tinymce/plugins/anchor'
import 'tinymce/plugins/searchreplace'
import 'tinymce/plugins/visualblocks'
import 'tinymce/plugins/code'
import 'tinymce/plugins/fullscreen'
import 'tinymce/plugins/insertdatetime'
import 'tinymce/plugins/media'
import 'tinymce/plugins/table'
import 'tinymce/plugins/help'
import 'tinymce/plugins/wordcount'
import 'tinymce/plugins/pagebreak'
import 'tinymce/plugins/visualchars'
import 'tinymce/plugins/template'
import 'tinymce/plugins/nonbreaking'
import 'tinymce/plugins/emoticons'
import 'tinymce/plugins/emoticons/js/emojis'
import 'tinymce/plugins/quickbars'
import 'tinymce/plugins/help/js/i18n/keynav/zh_CN'
import 'tinymce/plugins/help/js/i18n/keynav/en'
import 'tinymce/plugins/help/js/i18n/keynav/de'
import 'tinymce/skins/ui/oxide/skin.min.css'
import { TINYMCE_ZH_CN } from './rich-text-tinymce-zh'
import {
  TINYMCE_DEFAULT_CONTENT_STYLE,
  TINYMCE_DEFAULT_MENU,
  TINYMCE_DEFAULT_PLUGINS,
  TINYMCE_DEFAULT_TOOLBAR,
  type RichTextCreateOptions,
  type RichTextEditorHandle,
} from './rich-text-editor'

const tiny = ((tinymce as unknown as { default?: typeof tinymce }).default || tinymce) as typeof tinymce

let localeInstalled = false
function ensureTinymceLocale() {
  if (localeInstalled) return
  localeInstalled = true
  try {
    tiny.addI18n('zh_CN', TINYMCE_ZH_CN)
  } catch {
    /* ignore */
  }
}

export async function createTinymceEditor(opts: RichTextCreateOptions): Promise<RichTextEditorHandle> {
  if (typeof document !== 'undefined' && document.compatMode !== 'CSS1Compat') {
    throw new Error('TinyMCE requires standards mode')
  }
  ensureTinymceLocale()
  await opts.loadTinymcePlugin?.(tiny)
  const userOptions = { ...(opts.options || {}) }
  const onLoaded = userOptions.onLoaded
  delete userOptions.onLoaded
  delete userOptions.target
  delete userOptions.setup
  delete userOptions.images_upload_handler
  delete userOptions.file_picker_callback

  return new Promise<RichTextEditorHandle>((resolve, reject) => {
    const target = document.createElement('textarea')
    target.value = opts.value || ''
    opts.target.appendChild(target)
    let current = opts.value || ''
    let editor: any = null
    let initialized = false
    let destroyed = false
    let settled = false

    const handle: RichTextEditorHandle = {
      setContent(value: string) {
        if (value === current) return
        current = value
        if (initialized && editor && !destroyed) {
          try {
            editor.setContent(value || '')
          } catch {
            /* ignore */
          }
        }
      },
      destroy() {
        if (destroyed) return
        destroyed = true
        initialized = false
        try {
          if (editor && tiny?.remove) tiny.remove(editor)
        } catch {
          /* ignore */
        }
        editor = null
        try {
          target.remove()
        } catch {
          /* ignore */
        }
      },
    }

    const config: Record<string, any> = {
      inline: false,
      skin: false,
      content_css: false,
      height: 400,
      language: !opts.locale || opts.locale === 'zh-CN' ? 'zh_CN' : 'en',
      branding: false,
      plugins: [...TINYMCE_DEFAULT_PLUGINS],
      toolbar: TINYMCE_DEFAULT_TOOLBAR,
      quickbars_selection_toolbar: 'bold italic | link h2 h3 blockquote',
      quickbars_insert_toolbar: 'quickimage quicktable',
      menu: TINYMCE_DEFAULT_MENU,
      paste_data_images: true,
      content_style: TINYMCE_DEFAULT_CONTENT_STYLE,
      ...userOptions,
      images_file_types: 'gif,jpg,png,svg,webp',
      file_picker_types: 'file media image',
      images_upload_handler: (blobInfo: any) => {
        const blob = blobInfo.blob()
        const filename = blobInfo.filename()
        return opts.uploadFile(blob, filename, 'image').then((item) => item.link)
      },
      file_picker_callback: (callback: (url: string, meta?: any) => void, _value: string, meta: any) => {
        const input = document.createElement('input')
        input.setAttribute('type', 'file')
        if (meta?.filetype === 'media') input.setAttribute('accept', 'video/*')
        else if (meta?.filetype === 'image') input.setAttribute('accept', 'image/*')
        input.onchange = (event: Event) => {
          const file = (event.target as HTMLInputElement).files?.[0]
          if (!file) return
          const mediaType = meta?.filetype === 'media' ? 'media' : meta?.filetype === 'file' ? 'file' : 'image'
          void opts.uploadFile(file, file.name, mediaType).then(
            (item) => callback(item.link, item.meta),
            () => undefined,
          )
        }
        input.click()
      },
      target,
      disabled: opts.disabled,
      readonly: opts.disabled,
      promotion: false,
      setup: (ed: any) => {
        editor = ed
        ed.on('init', () => {
          if (destroyed) return
          initialized = true
          try {
            ed.setContent(current || '')
          } catch {
            /* ignore */
          }
          ed.on('change keyup setcontent', () => {
            if (destroyed || !opts || !editor) return
            const next = editor.getContent({ format: 'html' })
            if (next !== current) {
              current = next
              opts.onChange(next)
            }
          })
          ed.on('focus', () => opts.onFocus?.())
          ed.on('blur', () => opts.onBlur?.())
          if (!settled) {
            settled = true
            resolve(handle)
          }
          void onLoaded
        })
      },
    }

    try {
      const initResult = tiny.init(config)
      if (initResult && typeof initResult.catch === 'function') {
        initResult.catch((err: unknown) => {
          if (settled) return
          settled = true
          handle.destroy()
          reject(err)
        })
      }
    } catch (err) {
      settled = true
      handle.destroy()
      reject(err)
    }
  })
}
