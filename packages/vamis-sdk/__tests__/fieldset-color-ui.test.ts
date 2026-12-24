import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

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
    expect(host.querySelector('.vamis-fieldset__legend')?.textContent).toContain('展开更多设置')
    expect(host.querySelector('.vamis-fieldset__body')?.classList.contains('is-collapsed')).toBe(true)
    ;(host.querySelector('.vamis-fieldset__toggle') as HTMLButtonElement)?.click()
    await flush()
    expect(host.querySelector('.vamis-fieldset__legend')?.textContent).toContain('收起设置')
    expect(host.querySelector('.vamis-fieldset__body')?.classList.contains('is-collapsed')).toBe(false)
  })


  it('supports mountOnEnter/unmountOnExit and custom arrow icons', async () => {
    const host = mount({
      type: 'form',
      data: { group: '标题' },
      body: [
        {
          type: 'fieldSet',
          title: { type: 'tpl', tpl: '分组:${group}' },
          collapsable: true,
          collapsed: true,
          mountOnEnter: true,
          unmountOnExit: true,
          expandIcon: { type: 'tpl', tpl: '★' },
          body: [{ type: 'input-text', name: 'text1', label: '文本1' }],
        },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-fieldset__legend')?.textContent).toContain('分组:标题')
    expect(host.querySelector('.vamis-fieldset__arrow')?.textContent).toContain('★')
    expect(host.querySelector('input[name="text1"]')).toBeNull()
    ;(host.querySelector('.vamis-fieldset__toggle') as HTMLButtonElement)?.click()
    await flush()
    expect(host.querySelector('input[name="text1"]')).toBeTruthy()
    ;(host.querySelector('.vamis-fieldset__toggle') as HTMLButtonElement)?.click()
    await new Promise((resolve) => setTimeout(resolve, 240))
    await flush()
    expect(host.querySelector('input[name="text1"]')).toBeNull()
  })

  it('hides the arrow when showArrow is false', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'fieldSet',
          title: '无箭头',
          collapsable: true,
          showArrow: false,
          body: [],
        },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-fieldset__arrow')).toBeNull()
    expect(host.querySelector('.vamis-fieldset__toggle')?.textContent).toContain('无箭头')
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
    const presets = document.querySelectorAll<HTMLElement>('.vamis-color-presets__item')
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
    expect(document.querySelectorAll('.vamis-color-sketch .vamis-sketch-fields input').length).toBe(5)
  })
})
describe('InputColor mobile PopUp', () => {
  it('buffers the draft until confirm and discards on cancel', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'input-color', name: 'color', label: '颜色', mobileUI: true },
        { type: 'tpl', tpl: '值:${color}' },
      ],
    })
    await flush()
    host.querySelector<HTMLInputElement>('.vamis-color-picker__input')?.click()
    await flush()
    expect(document.querySelector('.vamis-popup .vamis-color-sketch')).toBeTruthy()
    document.querySelector<HTMLElement>('.vamis-popup .vamis-color-presets__item')?.click()
    await flush()
    expect(host.textContent).not.toContain('值:#d0021b')
    document.querySelector<HTMLButtonElement>('.vamis-popup__ok')?.click()
    await flush()
    expect(host.textContent?.toLowerCase()).toContain('值:#d0021b')

    host.querySelector<HTMLInputElement>('.vamis-color-picker__input')?.click()
    await flush()
    document.querySelectorAll<HTMLElement>('.vamis-popup .vamis-color-presets__item')[1]?.click()
    await flush()
    document.querySelector<HTMLButtonElement>('.vamis-popup__cancel')?.click()
    await flush()
    expect(host.textContent?.toLowerCase()).toContain('值:#d0021b')
    expect(host.textContent?.toLowerCase()).not.toContain('#f5a623')
  })
})
