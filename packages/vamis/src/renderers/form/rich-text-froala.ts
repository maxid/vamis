import 'froala-editor/css/froala_editor.pkgd.min.css'
import 'froala-editor/css/froala_style.min.css'
import FroalaEditor from 'froala-editor'
import 'froala-editor/js/plugins/align.min.js'
import 'froala-editor/js/plugins/colors.min.js'
import 'froala-editor/js/plugins/char_counter.min.js'
import 'froala-editor/js/plugins/code_view.min.js'
import 'froala-editor/js/plugins/draggable.min.js'
import 'froala-editor/js/plugins/entities.min.js'
import 'froala-editor/js/plugins/font_family.min.js'
import 'froala-editor/js/plugins/font_size.min.js'
import 'froala-editor/js/plugins/forms.min.js'
import 'froala-editor/js/plugins/fullscreen.min.js'
import 'froala-editor/js/plugins/help.min.js'
import 'froala-editor/js/plugins/image.min.js'
import 'froala-editor/js/plugins/inline_class.min.js'
import 'froala-editor/js/plugins/inline_style.min.js'
import 'froala-editor/js/plugins/line_breaker.min.js'
import 'froala-editor/js/plugins/line_height.min.js'
import 'froala-editor/js/plugins/link.min.js'
import 'froala-editor/js/plugins/lists.min.js'
import 'froala-editor/js/plugins/paragraph_format.min.js'
import 'froala-editor/js/plugins/paragraph_style.min.js'
import 'froala-editor/js/plugins/print.min.js'
import 'froala-editor/js/plugins/quick_insert.min.js'
import 'froala-editor/js/plugins/quote.min.js'
import 'froala-editor/js/plugins/save.min.js'
import 'froala-editor/js/plugins/special_characters.min.js'
import 'froala-editor/js/plugins/table.min.js'
import 'froala-editor/js/plugins/url.min.js'
import 'froala-editor/js/plugins/video.min.js'
import 'froala-editor/js/plugins/word_paste.min.js'
import 'froala-editor/js/languages/zh_cn.js'
import type { RichTextCreateOptions, RichTextEditorHandle } from './rich-text-editor'

const Froala = ((FroalaEditor as unknown as { default?: any }).default || FroalaEditor) as any
if (Froala) {
  Froala.VIDEO_PROVIDERS = [
    {
      test_regex: /.*/,
      url_regex: '',
      url_text: '',
      html: '<span class="fr-video fr-dvb fr-draggable" contenteditable="false" draggable="true"><video class="fr-draggable" controls="" data-msg="ok" data-status="0" src="{url}" style="width: 600px;"></video></span>',
    },
  ]
}

export function createFroalaEditor(opts: RichTextCreateOptions): Promise<RichTextEditorHandle> {
  return new Promise<RichTextEditorHandle>((resolve, reject) => {
    const target = document.createElement('textarea')
    target.value = opts.value || ''
    opts.target.appendChild(target)
    let current = opts.value || ''
    let editor: any = null
    let destroyed = false
    let settled = false

    const handle: RichTextEditorHandle = {
      setContent(value: string) {
        if (value === current) return
        current = value
        if (editor && !destroyed) {
          try {
            editor.html.set(value || '')
          } catch {
            /* ignore */
          }
        }
      },
      destroy() {
        if (destroyed) return
        destroyed = true
        try {
          editor?.destroy?.()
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

    const userOptions = { ...(opts.options || {}) }
    const userEvents = userOptions.events && typeof userOptions.events === 'object' ? userOptions.events : {}
    delete userOptions.events

    const imageEditButtons = [
      'imageReplace',
      'imageAlign',
      'imageRemove',
      '|',
      'imageLink',
      'linkOpen',
      'linkEdit',
      'linkRemove',
      '-',
      'imageDisplay',
      'imageStyle',
      'imageAlt',
      'imageSize',
    ]

    const config: Record<string, any> = {
      imageAllowedTypes: ['jpeg', 'jpg', 'png', 'gif'],
      imageDefaultAlign: 'left',
      imageEditButtons,
      key: opts.richTextToken || undefined,
      attribution: false,
      ...userOptions,
      placeholderText: opts.placeholder,
      imageUploadURL: opts.imageApi.url,
      imageUploadParams: { from: 'rich-text', ...opts.imageApi.data },
      videoUploadURL: opts.videoApi.url,
      videoUploadParams: { from: 'rich-text', ...opts.videoApi.data },
      language: !opts.locale || opts.locale === 'zh-CN' ? 'zh_cn' : '',
      ...(opts.buttons ? { toolbarButtons: opts.buttons } : {}),
      events: {
        ...userEvents,
        initialized(this: any) {
          if (destroyed) return
          try {
            editor.html.set(current || '')
            if (opts.disabled) editor.edit?.off?.()
            userEvents.initialized?.call(this)
          } catch (err) {
            if (!settled) {
              settled = true
              reject(err)
            }
            return
          }
          if (!settled) {
            settled = true
            resolve(handle)
          }
        },
        contentChanged() {
          if (destroyed) return
          const next = editor?.html?.get?.() ?? ''
          if (typeof next === 'string' && next !== current) {
            current = next
            opts.onChange(next)
          }
        },
        focus(this: any) {
          opts.onFocus?.()
          userEvents.focus?.call(this)
        },
        blur(this: any) {
          opts.onBlur?.()
          userEvents.blur?.call(this)
        },
      },
    }

    try {
      editor = new Froala(target, config)
    } catch (err) {
      if (!settled) {
        settled = true
        handle.destroy()
        reject(err)
      }
    }
  })
}
