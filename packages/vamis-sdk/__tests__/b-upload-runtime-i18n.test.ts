// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator } from '@maxid-open/vamis-core'
import ExcelJS from 'exceljs'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
const rootMounts: Array<{ unmount: () => void; remove: () => void }> = []
const restorePairs: Array<{ locale: 'zh-CN' | 'en-US'; key: string; value: string }> = []

afterEach(async () => {
  while (restorePairs.length) {
    const item = restorePairs.pop()!
    extendLocale(item.locale, { [item.key]: item.value })
  }
  while (rootMounts.length) {
    const item = rootMounts.pop()!
    item.unmount()
    item.remove()
  }
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 12) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

async function waitFor(check: () => boolean, timeout = 6000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
  }
  throw new Error('waitFor timeout')
}

function mount(
  schema: Record<string, unknown>,
  options: { locale?: string; data?: Record<string, unknown>; env?: Record<string, unknown> } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.locale ? { locale: options.locale } : {}),
      ...(options.data ? { data: options.data } : {}),
    },
    options.env as never,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function mountRoot(
  schema: Record<string, unknown>,
  options: { locale?: string; translate?: (key: string, data?: Record<string, unknown>) => string } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(
    defineComponent({
      setup() {
        return () =>
          h(VamisRoot as never, {
            schema,
            locale: options.locale || 'zh-CN',
            ...(options.translate ? { translate: options.translate } : {}),
          })
      },
    }),
  )
  app.mount(host)
  rootMounts.push({ unmount: () => app.unmount(), remove: () => host.remove() })
  return host
}

function overrideLocale(locale: 'zh-CN' | 'en-US', key: string) {
  const value = makeTranslator(locale)(key)
  restorePairs.push({ locale, key, value: value === key ? '' : String(value) })
  extendLocale(locale, { [key]: `HOST_OVERRIDE_${key}` })
}

function selectFile(host: HTMLElement, file: File) {
  const input = host.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('file input missing')
  Object.defineProperty(input, 'files', { configurable: true, value: [file] })
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

function fileForm(body: Record<string, unknown> | Record<string, unknown>[]) {
  return { type: 'form', id: 'upload-i18n-form', actions: [], body }
}

describe('B-Upload runtime i18n, host overrides and style boundaries', () => {
  it('switches input-file copy live, keeps business text, honors host overrides/translate and ignores themeCss', async () => {
    const { host, scoped } = mount(
      fileForm({
        type: 'input-file',
        id: 'upload-file-i18n',
        name: 'attachment',
        label: '业务标签不翻译',
        accept: 'text/plain',
        autoUpload: false,
        receiver: '/api/upload',
        maxSize: 1048576,
        templateUrl: '/template.xlsx',
        placeHolder: 'ignored',
        themeCss: { baseControlClassName: { background: 'rgb(1, 2, 3)' }, fileThemeControlClassName: { color: 'red' } },
        wrapperCustomStyle: { root: { 'letter-spacing': '9px' } },
      }),
      { locale: 'zh-CN' },
    )
    await flush()
    expect(host.textContent).toContain('业务标签不翻译')
    expect(host.querySelector('.vamis-file__size')?.textContent?.trim()).toBe('文件大小不超过 1 MB')
    expect(host.querySelector('.vamis-file__select')?.textContent?.trim()).toBe('文件上传')
    expect(host.querySelector('.vamis-file__tpl')?.textContent?.trim()).toBe('下载模板')
    expect(document.getElementById('amis-upload-file-i18n')).toBeNull()
    expect(host.innerHTML).not.toContain('baseControlClassName')
    expect(
      Array.from(document.querySelectorAll('style')).some((node) =>
        (node.textContent || '').includes('.keep-upload'),
      ),
    ).toBe(false)

    selectFile(host, new File(['hello'], 'hello.txt', { type: 'text/plain' }))
    await flush()
    expect(host.querySelector('.vamis-file__select')?.textContent?.trim()).toBe('重新选择')
    expect(host.querySelector('.vamis-file__clear')?.getAttribute('data-tooltip')).toBe('移除')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(host.textContent).toContain('业务标签不翻译')
    expect(host.querySelector('.vamis-file__size')?.textContent?.trim()).toBe('File size must not exceed 1 MB')
    expect(host.querySelector('.vamis-file__select')?.textContent?.trim()).toBe('Select again')
    expect(host.querySelector('.vamis-file__tpl')?.textContent?.trim()).toBe('Download template')
    expect(host.querySelector('.vamis-file__clear')?.getAttribute('data-tooltip')).toBe('Remove')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(host.querySelector('.vamis-file__size')?.textContent?.trim()).toBe('文件大小不超过 1 MB')
    expect(host.querySelector('.vamis-file__select')?.textContent?.trim()).toBe('重新选择')

    scoped.updateProps({ locale: 'fr-FR' })
    await flush()
    expect(host.querySelector('.vamis-file__size')?.textContent?.trim()).toBe('文件大小不超过 1 MB')
    expect(host.querySelector('.vamis-file__select')?.textContent?.trim()).toBe('重新选择')

    overrideLocale('en-US', 'Upload.runtime.remove')
    overrideLocale('en-US', 'InputFile.runtime.upload')
    const overridden = mount(
      fileForm({
        type: 'input-file',
        id: 'upload-file-i18n-host',
        name: 'attachment',
        label: 'Host',
        accept: 'text/plain',
        autoUpload: false,
        receiver: '/api/upload',
        value: 'https://example.com/a.txt',
      }),
      { locale: 'en-US' },
    )
    await flush()
    expect(overridden.host.querySelector('.vamis-file__clear')?.getAttribute('data-tooltip')).toBe(
      'HOST_OVERRIDE_Upload.runtime.remove',
    )
    expect(overridden.host.querySelector('.vamis-file__select')?.textContent?.trim()).toBe('Select again')
    const overriddenUpload = mount(
      fileForm({
        type: 'input-file',
        id: 'upload-file-i18n-host-upload',
        name: 'attachment',
        label: 'Host upload',
      }),
      { locale: 'en-US' },
    )
    await flush()
    expect(overriddenUpload.host.querySelector('.vamis-file__select')?.textContent?.trim()).toBe(
      'HOST_OVERRIDE_InputFile.runtime.upload',
    )

    const root = mountRoot(
      fileForm({
        type: 'input-file',
        id: 'upload-file-i18n-root',
        name: 'attachment',
        label: 'Root',
        autoUpload: false,
        value: 'https://example.com/a.txt',
      }),
      {
        locale: 'en-US',
        translate: (key) => (key === 'Upload.runtime.remove' ? 'HOST_ROOT_FILE_REMOVE' : key),
      },
    )
    await flush()
    expect(root.querySelector('.vamis-file__clear')?.getAttribute('data-tooltip')).toBe('HOST_ROOT_FILE_REMOVE')
  }, 120000)

  it('switches input-image default copy live, keeps explicit uploadBtnText and honors host translate', async () => {
    const { host, scoped } = mount(
      fileForm({
        type: 'input-image',
        id: 'upload-image-i18n',
        name: 'photo',
        label: '业务图片标签',
        multiple: true,
        draggable: true,
        autoUpload: false,
        receiver: '/api/upload',
        accept: 'image/*',
        value: 'https://example.com/a.png',
      }),
      { locale: 'zh-CN' },
    )
    await flush()
    expect(host.textContent).toContain('业务图片标签')
    expect(host.querySelector('.vamis-image-control__add-text')?.textContent?.trim()).toBe('图片上传')
    expect(host.querySelector('.vamis-image-control__item')?.getAttribute('data-tooltip')).toBe('拖拽排序')
    expect(host.querySelector('.vamis-file__upload-btn')?.textContent?.trim()).toBe('开始上传')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(host.textContent).toContain('业务图片标签')
    expect(host.querySelector('.vamis-image-control__add-text')?.textContent?.trim()).toBe('Upload image')
    expect(host.querySelector('.vamis-image-control__item')?.getAttribute('data-tooltip')).toBe('Drag to sort')
    expect(host.querySelector('.vamis-file__upload-btn')?.textContent?.trim()).toBe('Start upload')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(host.querySelector('.vamis-image-control__add-text')?.textContent?.trim()).toBe('图片上传')
    expect(host.querySelector('.vamis-image-control__item')?.getAttribute('data-tooltip')).toBe('拖拽排序')

    const explicit = mount(
      fileForm({
        type: 'input-image',
        id: 'upload-image-i18n-explicit',
        name: 'photo',
        label: '图片',
        uploadBtnText: '业务上传文案不翻译',
        multiple: true,
        autoUpload: false,
      }),
      { locale: 'zh-CN' },
    )
    await flush()
    expect(explicit.host.querySelector('.vamis-image-control__add-text')?.textContent?.trim()).toBe(
      '业务上传文案不翻译',
    )
    explicit.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(explicit.host.querySelector('.vamis-image-control__add-text')?.textContent?.trim()).toBe(
      '业务上传文案不翻译',
    )

    overrideLocale('en-US', 'InputImage.runtime.upload')
    const overridden = mount(
      fileForm({
        type: 'input-image',
        id: 'upload-image-i18n-host',
        name: 'photo',
        label: 'Host',
        multiple: true,
      }),
      { locale: 'en-US' },
    )
    await flush()
    expect(overridden.host.querySelector('.vamis-image-control__add-text')?.textContent?.trim()).toBe(
      'HOST_OVERRIDE_InputImage.runtime.upload',
    )

    const root = mountRoot(
      fileForm({
        type: 'input-image',
        id: 'upload-image-i18n-root',
        name: 'photo',
        label: 'Root',
        multiple: true,
      }),
      {
        locale: 'en-US',
        translate: (key) => (key === 'InputImage.runtime.upload' ? 'HOST_ROOT_IMAGE_UPLOAD' : key),
      },
    )
    await flush()
    expect(root.querySelector('.vamis-image-control__add-text')?.textContent?.trim()).toBe(
      'HOST_ROOT_IMAGE_UPLOAD',
    )
  }, 120000)

  it('switches input-excel placeholder/parsed copy live, keeps explicit placeholder, localizes errors and honors host translate', async () => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Sheet1')
    sheet.addRow(['名称'])
    sheet.addRow(['苹果'])
    const out = await workbook.xlsx.writeBuffer()
    const bytes = new Uint8Array(out as ArrayBuffer)
    const makeXlsx = () => {
      const file = new File([bytes], 'fruit.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      if (typeof file.arrayBuffer !== 'function') {
        Object.defineProperty(file, 'arrayBuffer', { value: async () => bytes.buffer })
      }
      return file
    }

    const { host, scoped } = mount(
      fileForm({
        type: 'input-excel',
        id: 'upload-excel-i18n',
        name: 'excel',
        label: '业务 Excel 标签',
      }),
      { locale: 'zh-CN' },
    )
    await flush()
    expect(host.textContent).toContain('业务 Excel 标签')
    expect(host.querySelector('.vamis-excel-control__dropzone')?.textContent).toContain(
      '拖拽 Excel 到这，或点击上传',
    )
    selectFile(host, makeXlsx())
    await waitFor(() => (host.textContent || '').includes('已解析 fruit.xlsx'))

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(host.textContent).toContain('业务 Excel 标签')
    expect(host.querySelector('.vamis-excel-control__dropzone')?.textContent).toContain('Parsed fruit.xlsx')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(host.querySelector('.vamis-excel-control__dropzone')?.textContent).toContain('已解析 fruit.xlsx')

    const explicit = mount(
      fileForm({
        type: 'input-excel',
        id: 'upload-excel-i18n-explicit',
        name: 'excel',
        label: 'Excel',
        placeholder: '业务占位不翻译',
      }),
      { locale: 'zh-CN' },
    )
    await flush()
    expect(explicit.host.querySelector('.vamis-excel-control__dropzone')?.textContent).toContain(
      '业务占位不翻译',
    )
    explicit.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(explicit.host.querySelector('.vamis-excel-control__dropzone')?.textContent).toContain(
      '业务占位不翻译',
    )

    const englishError = mount(
      fileForm({ type: 'input-excel', id: 'upload-excel-i18n-en', name: 'excel', label: 'Excel' }),
      { locale: 'en-US' },
    )
    await flush()
    expect(englishError.host.querySelector('.vamis-excel-control__dropzone')?.textContent).toContain(
      'Drag an Excel file here, or click to upload',
    )
    selectFile(englishError.host, new File(['xls'], 'legacy.xls', { type: 'application/vnd.ms-excel' }))
    await waitFor(() =>
      (englishError.host.textContent || '').includes('.xls is not supported yet (requires an xlsx converter)'),
    )

    overrideLocale('en-US', 'InputExcel.runtime.placeholder')
    const overridden = mount(
      fileForm({ type: 'input-excel', id: 'upload-excel-i18n-host', name: 'excel', label: 'Host' }),
      { locale: 'en-US' },
    )
    await flush()
    expect(overridden.host.querySelector('.vamis-excel-control__dropzone')?.textContent).toContain(
      'HOST_OVERRIDE_InputExcel.runtime.placeholder',
    )

    const root = mountRoot(
      fileForm({ type: 'input-excel', id: 'upload-excel-i18n-root', name: 'excel', label: 'Root' }),
      {
        locale: 'en-US',
        translate: (key) => (key === 'InputExcel.runtime.placeholder' ? 'HOST_ROOT_EXCEL_PLACEHOLDER' : key),
      },
    )
    await flush()
    expect(root.querySelector('.vamis-excel-control__dropzone')?.textContent).toContain(
      'HOST_ROOT_EXCEL_PLACEHOLDER',
    )
  }, 120000)

  it('does not invent themeCss/wrapperCustomStyle injection for any upload component', async () => {
    for (const type of ['input-file', 'input-image', 'input-excel'] as const) {
      const { host } = mount(
        fileForm({
          type,
          id: `upload-style-${type}`,
          name: 'upload',
          label: 'Style boundary',
          className: 'upload-business-class',
          style: { color: 'rgb(18, 52, 86)' },
          themeCss: { [`unknown_${type}_theme`]: { background: 'rgb(1, 2, 3)' } },
          wrapperCustomStyle: { '.keep-upload': { padding: '9px' } },
        }),
        { locale: 'zh-CN' },
      )
      await flush()
      expect(document.getElementById(`amis-upload-style-${type}`), type).toBeNull()
      expect(document.getElementById(`amis-wrapperCustomStyle-upload-style-${type}`), type).toBeNull()
      expect(host.innerHTML, type).not.toContain(`unknown_${type}_theme`)
      expect(host.innerHTML, type).not.toContain('keep-upload')
      const node = host.querySelector<HTMLElement>('.upload-business-class')
      expect(node, type).toBeTruthy()
      expect(node?.style.color, type).toBe('rgb(18, 52, 86)')
    }
  }, 120000)
})
