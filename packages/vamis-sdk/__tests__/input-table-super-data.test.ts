import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import 'vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema)
  mounts.push(scoped)
  return host
}

function tableInput(host: HTMLElement) {
  return host.querySelector<HTMLInputElement>('.vamis-input-table input')
}

function statusText(host: HTMLElement) {
  return host.querySelector('.vamis-input-table .vamis-status')?.textContent?.trim() ?? ''
}

describe('InputTable canAccessSuperData', () => {
  it('does not map parent fields unless canAccessSuperData is enabled', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: { super_text: '123', list: [{}] },
      body: [
        { type: 'input-text', name: 'super_text' },
        {
          type: 'input-table',
          name: 'list',
          needConfirm: false,
          addable: true,
          columns: [{ type: 'text', name: 'super_text', label: 'A' }],
        },
      ],
    })

    await nextTick()
    expect(tableInput(host)?.value).toBe('')
  })

  it('maps sibling field value defaults like the docs example', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      debug: true,
      mode: 'horizontal',
      body: [
        { type: 'input-text', label: '父级文本框', name: 'super_text', value: '123' },
        { type: 'switch', label: '父级勾选框', name: 'super_switch', value: false },
        {
          type: 'input-table',
          name: 'list',
          label: '可获取父级数据',
          addable: true,
          needConfirm: false,
          canAccessSuperData: true,
          strictMode: false,
          value: [{}],
          columns: [
            {
              name: 'super_text',
              type: 'text',
              label: '表单项',
              quickEdit: { disabledOn: 'this.super_switch' },
            },
            {
              name: 'super_switch',
              type: 'status',
              quickEdit: false,
              label: '非表单项',
            },
          ],
        },
      ],
    })

    await nextTick()
    await nextTick()
    expect(tableInput(host)?.value).toBe('123')
    const status = host.querySelector('.vamis-input-table .vamis-status')
    expect(status?.getAttribute('style') || '').toContain('destructive')
    expect(statusText(host)).not.toBe('-')
  })

  it('maps parent values into empty rows when canAccessSuperData is enabled', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: { super_text: '123', super_switch: false, list: [{}] },
      body: [
        { type: 'input-text', name: 'super_text' },
        { type: 'switch', name: 'super_switch' },
        {
          type: 'input-table',
          name: 'list',
          needConfirm: false,
          addable: true,
          canAccessSuperData: true,
          strictMode: false,
          columns: [
            { type: 'text', name: 'super_text', label: '表单项' },
            { type: 'status', name: 'super_switch', label: '非表单项', quickEdit: false },
          ],
        },
      ],
    })

    await nextTick()
    expect(tableInput(host)?.value).toBe('123')
    const status = host.querySelector('.vamis-input-table .vamis-status')
    expect(status?.getAttribute('style') || '').toContain('destructive')
    expect(statusText(host)).not.toBe('-')
  })

  it('live-updates non-form-item cells when parent data changes', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: { super_text: '123', super_switch: false, list: [{}] },
      body: [
        { type: 'input-text', name: 'super_text' },
        { type: 'switch', name: 'super_switch' },
        {
          type: 'input-table',
          name: 'list',
          needConfirm: false,
          canAccessSuperData: true,
          strictMode: false,
          columns: [
            { type: 'text', name: 'super_text', label: '表单项' },
            { type: 'status', name: 'super_switch', label: '非表单项', quickEdit: false },
          ],
        },
      ],
    })

    await nextTick()
    const parentText = host.querySelector<HTMLInputElement>('.vamis-form input')
    expect(parentText?.value).toBe('123')
    if (parentText) {
      parentText.value = '456'
      parentText.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await nextTick()
    expect(tableInput(host)?.value).toBe('123')

    const status = host.querySelector('.vamis-input-table .vamis-status')
    expect(status?.getAttribute('style') || '').toContain('destructive')
    host.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click()
    await vi.waitFor(() => {
      expect(host.querySelector('.vamis-input-table .vamis-status')?.getAttribute('style') || '').toContain(
        'success',
      )
    })
  })
})
