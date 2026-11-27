import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import 'vamis'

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
})
