import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import 'vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mountInClip(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, {
    type: 'container',
    className: 'overlay-preview-clip',
    style: { overflow: 'clip' },
    body: schema,
  })
  mounts.push(scoped)
  return host
}

describe('PopOver portal contract', () => {
  it('teleports NestedSelect menus outside clipped ancestors', async () => {
    const host = mountInClip({
      type: 'nested-select',
      name: 'city',
      options: [
        {
          label: '浙江',
          value: 'zj',
          children: [{ label: '杭州', value: 'hz' }],
        },
      ],
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('button')?.click()
    const menu = await vi.waitFor(() => {
      const next = document.querySelector<HTMLElement>('.vamis-overlay .vamis-nested-select__menu')
      expect(next).toBeTruthy()
      return next!
    })
    expect(menu.closest('.overlay-preview-clip')).toBeNull()
  })

  it('teleports Table2 selection menus outside clipped ancestors', async () => {
    const host = mountInClip({
      type: 'table2',
      items: [{ id: 1, name: 'A' }],
      columns: [{ name: 'name', label: '名称' }],
      selectable: true,
      rowSelection: {
        selectedRowKeys: [1],
        selections: [{ key: 'all', text: '全选' }],
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-table2-menu-btn')?.click()
    const menu = await vi.waitFor(() => {
      const next = document.querySelector<HTMLElement>('.vamis-overlay .vamis-table2-menu')
      expect(next).toBeTruthy()
      return next!
    })
    expect(menu.closest('.overlay-preview-clip')).toBeNull()
  })

  it('teleports Breadcrumb dropdowns outside clipped ancestors', async () => {
    const host = mountInClip({
      type: 'breadcrumb',
      items: [
        {
          label: '更多',
          dropdown: [{ label: '首页', href: '/' }],
        },
      ],
    })

    await nextTick()
    host.querySelector<HTMLElement>('[data-vamis-breadcrumb-dropdown]')?.click()
    const menu = await vi.waitFor(() => {
      const next = document.querySelector<HTMLElement>('.vamis-overlay .vamis-breadcrumb__menu')
      expect(next).toBeTruthy()
      return next!
    })
    expect(menu.closest('.overlay-preview-clip')).toBeNull()
  })

  it('teleports Static quickEdit popovers outside clipped ancestors', async () => {
    const host = mountInClip({
      type: 'form',
      body: {
        type: 'static',
        name: 'static',
        label: '静态展示',
        value: 'aaa',
        quickEdit: { type: 'number' },
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-field-quick-edit-btn')?.click()
    const layer = await vi.waitFor(() => {
      const next = document.querySelector<HTMLElement>('.vamis-overlay .vamis-quick-edit-popover')
      expect(next).toBeTruthy()
      return next!
    })
    expect(layer.closest('.overlay-preview-clip')).toBeNull()
  })
})
