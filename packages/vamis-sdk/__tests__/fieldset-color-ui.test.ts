import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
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
  const scoped = embed(host, schema, {}, { notify: () => {} } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return host
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

describe('FieldSet and InputColor', () => {
  it('keeps a fieldset open unless collapsable, and applies mode to children', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'fieldSet',
          title: '基本配置',
          mode: 'horizontal',
          body: [{ type: 'input-text', name: 'text1', label: '文本1' }],
        },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-fieldset__toggle')).toBeNull()
    expect(host.querySelector('.vamis-fieldset__legend')?.textContent).toContain('基本配置')
    expect(host.querySelector('.vamis-form-item--horizontal')).toBeTruthy()
    expect(host.querySelector('input[name="text1"]')).toBeTruthy()
  })

  it('starts collapsed and switches to collapseTitle', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'fieldSet',
          title: '展开更多设置',
          collapseTitle: '收起设置',
          titlePosition: 'bottom',
          collapsable: true,
          collapsed: true,
          body: [{ type: 'input-text', name: 'text1', label: '文本1' }],
        },
      ],
    })
    await flush()
    const box = host.querySelector('.vamis-fieldset')
    expect(box?.classList.contains('is-collapsed')).toBe(true)
    expect(box?.classList.contains('is-bottom')).toBe(true)
    expect(host.querySelector('.vamis-fieldset__legend')?.textContent).toContain('收起设置')
    expect(host.querySelector('.vamis-fieldset__body')?.getAttribute('style')).toContain('display: none')
  })

  it('stores an empty color until one is chosen and lists the default presets', async () => {
    const host = mount({
      type: 'form',
      body: [{ type: 'input-color', name: 'color', label: '普通色盘' }, { type: 'tpl', tpl: '值:${color}' }],
    })
    await flush()
    const input = host.querySelector<HTMLInputElement>('.vamis-color-picker__input')
    expect(input?.value).toBe('')
    input?.click()
    await flush()
    const presets = document.querySelectorAll<HTMLButtonElement>('.vamis-color-presets__item')
    expect(presets.length).toBe(15)
    presets[0]?.click()
    await flush()
    expect(host.textContent?.toLowerCase()).toContain('值:#d0021b')
  })

  it('shows a checkerboard alpha track for rgba', async () => {
    mount({
      type: 'form',
      body: [{ type: 'input-color', name: 'color', format: 'rgba', label: '透明' }],
    })
    await flush()
    document.querySelector<HTMLInputElement>('.vamis-color-picker__input')?.click()
    await flush()
    const alpha = document.querySelector('.vamis-color-alpha')
    expect(alpha).toBeTruthy()
    expect(alpha?.querySelector('.vamis-color-alpha__fade')?.getAttribute('style')).toContain('linear-gradient')
    expect(alpha?.classList.contains('vamis-color-checker')).toBe(true)
  })
})