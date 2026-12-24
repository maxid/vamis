import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('cropperjs', () => {
  class FakeCropper {
    rotate = vi.fn()
    destroy = vi.fn()
    getCroppedCanvas() {
      return {
        toBlob(cb: (blob: Blob | null) => void, type?: string) {
          cb(new Blob(['cropped'], { type: type || 'image/png' }))
        },
      }
    }
  }
  return { default: FakeCropper }
})
vi.mock('cropperjs/dist/cropper.css', () => ({}))

import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema)
  mounts.push(scoped)
  return host
}

describe('InputImage UI', () => {
  it('opens the shared image gallery instead of a new browser window', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'input-image',
        name: 'image',
        value: 'https://example.com/a.png',
      },
    })

    await nextTick()
    host.querySelector<HTMLElement>('.vamis-image-control__img')?.click()
    await nextTick()

    expect(open).not.toHaveBeenCalled()
    expect(document.querySelector('.vamis-image-gallery')).not.toBeNull()
    expect(document.querySelector<HTMLImageElement>('.vamis-image-gallery__main img')?.src).toBe(
      'https://example.com/a.png',
    )
  })

  it('renders uploadBtnText as a schema node', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'input-image',
        name: 'image',
        uploadBtnText: { type: 'tpl', tpl: '选择图片' },
      },
    })

    await nextTick()
    expect(host.querySelector('.vamis-image-control__add-text')?.textContent?.trim()).toBe('选择图片')
  })

  it('applies imageClassName to the thumbnail image', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'input-image',
        name: 'image',
        value: 'https://example.com/a.png',
        imageClassName: 'custom-image',
      },
    })

    await nextTick()
    expect(host.querySelector('.vamis-image-control__img')?.classList.contains('custom-image')).toBe(true)
  })

  it('opens cropper after pick and commits the cropped file', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'input-image',
        name: 'image',
        crop: true,
        autoUpload: false,
      },
    })
    await nextTick()
    const input = host.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['raw'], 'photo.png', { type: 'image/png' })
    Object.defineProperty(input, 'files', { configurable: true, value: [file] })
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()
    const cropImg = host.querySelector<HTMLImageElement>('.vamis-image-control__cropper img')
    expect(cropImg).not.toBeNull()
    cropImg?.dispatchEvent(new Event('load'))
    await vi.waitFor(() => expect(host.querySelector('.vamis-image-control__cropper.is-ready')).not.toBeNull())
    expect(host.querySelectorAll('.vamis-image-control__crop-tool svg')).toHaveLength(3)
    host.querySelector<HTMLElement>('.vamis-image-control__crop-confirm')?.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-image-control__item')).not.toBeNull())
    expect(host.querySelector('.vamis-image-control__cropper')).toBeNull()
  })

  it('alerts when crop and multiple are both set', async () => {
    const alert = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        actions: [],
        body: {
          type: 'input-image',
          name: 'image',
          crop: true,
          multiple: true,
        },
      },
      undefined,
      { alert },
    )
    mounts.push(scoped)
    await nextTick()
    expect(alert).toHaveBeenCalledWith('图片多选配置和裁剪配置只能设置一个')
    expect(host.querySelector('.vamis-image-control__cropper')).toBeNull()
  })

  it('sets fixedSize width from frameImage aspect after load', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'input-image',
        name: 'image',
        fixedSize: true,
        fixedSizeClassName: 'w-40 h-20',
        frameImage: 'https://example.com/frame.png',
      },
    })
    await nextTick()
    const add = host.querySelector<HTMLLabelElement>('.vamis-image-control__add')
    const frame = host.querySelector<HTMLImageElement>('.vamis-image-control__frame')
    expect(add).not.toBeNull()
    expect(frame).not.toBeNull()
    Object.defineProperty(add, 'clientHeight', { configurable: true, value: 122 })
    Object.defineProperty(frame, 'naturalWidth', { configurable: true, value: 200 })
    Object.defineProperty(frame, 'naturalHeight', { configurable: true, value: 100 })
    frame?.dispatchEvent(new Event('load'))
    await nextTick()
    expect(add?.style.width).toBe('240px')
    expect(add?.classList.contains('is-fixed-size')).toBe(true)
  })
})
