import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { data }, { notify: () => {} } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return { host, scoped }
}

async function flush() {
  await nextTick()
  await nextTick()
}

function styleText(id: string): string | null {
  return document.getElementById(id)?.textContent ?? null
}

function expectRemOrPx(actual: string, rem: string, px: string) {
  expect([rem, px]).toContain(actual)
}

describe('Appearance panel runtime themeCss / wrapperCustomStyle consumption', () => {
  it('mounts and injects input-text descriptionClassName on description and keeps label/input styles', async () => {
    const makeSchema = (descColor: string | null) => ({
      type: 'input-text',
      id: 'u:desc-addon-1',
      name: 'city',
      label: '城市',
      description: '填写所在城市',
      descriptionClassName: 'custom-desc-string',
      addOn: { type: 'text', label: '北京', position: 'left' },
      labelClassName: 'custom-label-string',
      inputControlClassName: 'custom-input-string',
      themeCss: {
        ...(descColor
          ? {
              descriptionClassName: {
                'font:default': { color: descColor, fontSize: '13px' },
                'font:hover': { color: 'rgb(101, 67, 33)' },
                'font:active': { fontWeight: '700' },
                'font:disabled': { color: 'rgb(150, 150, 150)' },
              },
            }
          : {}),
        labelClassName: {
          'font:default': { color: 'rgb(30, 58, 138)' },
        },
        inputControlClassName: {
          'background:default': 'rgb(240, 249, 255)',
        },
        addOnClassName: {
          'font:default': { color: 'rgb(255, 0, 170)' },
          'font:hover': { color: 'rgb(0, 255, 170)' },
          'font:disabled': { color: 'rgb(180, 180, 180)' },
          'padding-and-margin:default': { paddingLeft: '9px' },
        },
      },
    })

    const { host, scoped } = mount(makeSchema('rgb(18, 52, 86)'))
    await flush()

    const desc = host.querySelector<HTMLElement>('.vamis-form-description')!
    expect(desc).not.toBeNull()
    expect(desc.classList.contains('custom-desc-string')).toBe(true)
    expect(desc.classList.contains('descriptionClassName-desc-addon-1-item')).toBe(true)
    expect(getComputedStyle(desc).color).toBe('rgb(18, 52, 86)')
    expect(getComputedStyle(desc).fontSize).toBe('13px')

    const descCss = styleText('amis-desc-addon-1-item') || ''
    expect(descCss).toContain('.descriptionClassName-desc-addon-1-item:hover {')
    expect(descCss).toContain('color: rgb(101, 67, 33) !important;')
    expect(descCss).toContain('.descriptionClassName-desc-addon-1-item:hover:active {')
    expect(descCss).toContain('.vamis-form-item.is-disabled .descriptionClassName-desc-addon-1-item {')

    const label = host.querySelector<HTMLElement>('.vamis-form-item__label')!
    expect(label.classList.contains('labelClassName-desc-addon-1')).toBe(true)
    expect(label.classList.contains('custom-label-string')).toBe(true)
    expect(getComputedStyle(label).color).toBe('rgb(30, 58, 138)')

    const inputBox = host.querySelector<HTMLElement>('.vamis-text-control__input')!
    expect(inputBox.classList.contains('custom-input-string')).toBe(true)
    expect(getComputedStyle(inputBox).backgroundColor).toBe('rgb(240, 249, 255)')

    const addon = host.querySelector<HTMLElement>('.vamis-text-control__addon')!
    expect(addon.classList.contains('vamis-text-control__addon--text')).toBe(true)
    expect(addon.classList.contains('addOnClassName-desc-addon-1')).toBe(true)
    expect(getComputedStyle(addon).color).toBe('rgb(255, 0, 170)')
    expect(getComputedStyle(addon).paddingLeft).toBe('9px')
    const inputCss = styleText('amis-desc-addon-1') || ''
    expect(inputCss).toContain('.addOnClassName-desc-addon-1:hover {')
    expect(inputCss).toContain('color: rgb(0, 255, 170) !important;')
    expect(inputCss).toContain('.vamis-text-control.is-disabled .addOnClassName-desc-addon-1 {')

    scoped.updateSchema({
      ...makeSchema(null),
      description: undefined,
      descriptionClassName: undefined,
      addOn: { type: 'text', label: '右侧', position: 'right' },
    })
    await flush()

    const rightAddon = host.querySelector<HTMLElement>('.vamis-text-control__addon:last-child') as HTMLElement
    expect(rightAddon?.classList.contains('addOnClassName-desc-addon-1')).toBe(true)
    expect(getComputedStyle(rightAddon).color).toBe('rgb(255, 0, 170)')
    expect(host.querySelector('.vamis-form-description')).toBeNull()
    expect(document.getElementById('amis-desc-addon-1-item')).toBeNull()
    expect(host.querySelector('.vamis-text-control')?.classList.contains('vamis-text-control--with-addon')).toBe(true)

    scoped.unmount()
    mounts.pop()
    await flush()
    expect(document.getElementById('amis-desc-addon-1')).toBeNull()
  })

  it('mounts iconClassName on left and right Action icons with iconSize rules, and renders no empty icon nodes', async () => {
    const { host } = mount({
      type: 'page',
      id: 'u:icon-size-page',
      body: [
        {
          type: 'button',
          id: 'u:btn-icon-size',
          label: '左右图标',
          icon: 'https://example.com/left.png',
          rightIcon: 'https://example.com/right.png',
          themeCss: {
            className: { 'font:default': { color: 'rgb(20, 30, 40)' } },
            iconClassName: {
              'iconSize:default': '1.5rem',
              'iconSize:hover': '2rem',
              'iconSize:active': '2.5rem',
            },
            'nonexistent': undefined,
          },
          wrapperCustomStyle: {
            span: { 'letter-spacing': '3px' },
          },
        },
        {
          type: 'button',
          id: 'u:btn-no-icon',
          label: '无图标',
          themeCss: { iconClassName: { 'iconSize:default': '2rem' } },
        },
      ],
    })
    await flush()

    const btn = host.querySelector<HTMLButtonElement>('button')!
    const themedIcons = btn.querySelectorAll<HTMLElement>('.iconClassName-btn-icon-size')
    expect(themedIcons).toHaveLength(2)
    expect(btn.querySelector('img[src$="left.png"]')?.classList.contains('iconClassName-btn-icon-size')).toBe(true)
    expect(btn.querySelector('img[src$="right.png"]')?.classList.contains('iconClassName-btn-icon-size')).toBe(true)
    for (const iconEl of Array.from(themedIcons)) {
      expectRemOrPx(getComputedStyle(iconEl).width, '1.5rem', '24px')
      expectRemOrPx(getComputedStyle(iconEl).height, '1.5rem', '24px')
      expectRemOrPx(getComputedStyle(iconEl).fontSize, '1.5rem', '24px')
    }

    const btnCss = styleText('amis-btn-icon-size') || ''
    expect(btnCss).toContain('.iconClassName-btn-icon-size:not(:disabled):not(.is-disabled):hover {')
    expect(btnCss).toContain('width: 2rem !important;')
    expect(btnCss).toContain('height: 2rem !important;')
    expect(btnCss).toContain('font-size: 2rem !important;')
    expect(btnCss).toContain('.iconClassName-btn-icon-size:not(:disabled):not(.is-disabled):hover:active {')

    const labelSpan = Array.from(btn.children).find((el) => el.tagName === 'SPAN' && el.textContent === '左右图标') as HTMLElement
    expect(labelSpan).toBeDefined()
    expect(labelSpan.className).toBe('')
    expect(getComputedStyle(labelSpan).letterSpacing).toBe('3px')

    const noIconBtn = host.querySelectorAll<HTMLButtonElement>('button')[1]
    expect(noIconBtn.className).not.toContain('iconClassName-btn-no-icon')
    expect(noIconBtn.querySelector('i, img, svg, .vamis-icon-svg')).toBeNull()
    expect(noIconBtn.textContent).toContain('无图标')
  })

  it('bridges wrapperCustomStyle to outer label while keeping root, text-control, input and native blocks computed', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'input-text',
          id: 'u:wrapper-label-1',
          name: 'title',
          label: '标题',
          wrapperCustomStyle: {
            root: { 'border-top-width': '3px', 'border-top-style': 'solid' },
            '.vamis-form-item__label': { color: 'rgb(18, 171, 52)', 'letter-spacing': '2px' },
            '.vamis-text-control': { 'border-top-left-radius': '9px' },
            '.vamis-text-control__input': { 'padding-top': '11px' },
            '.vamis-text-control__native': { color: 'rgb(51, 68, 85)' },
          },
        },
      ],
    })
    await flush()

    const formItem = host.querySelector<HTMLElement>('.vamis-form-item')!
    const textControl = host.querySelector<HTMLElement>('.vamis-text-control')!
    const label = host.querySelector<HTMLElement>('.vamis-form-item__label')!
    const inputBox = host.querySelector<HTMLElement>('.vamis-text-control__input')!
    const nativeInput = host.querySelector<HTMLElement>('.vamis-text-control__native')!

    expect(formItem.classList.contains('wrapperCustomStyle-wrapper-label-1')).toBe(true)
    expect(textControl.classList.contains('wrapperCustomStyle-wrapper-label-1')).toBe(true)
    expect(document.querySelectorAll('#amis-wrapperCustomStyle-wrapper-label-1')).toHaveLength(1)

    const css = styleText('amis-wrapperCustomStyle-wrapper-label-1') || ''
    expect(css).toContain('.wrapperCustomStyle-wrapper-label-1 .vamis-form-item__label {')

    expect(getComputedStyle(label).color).toBe('rgb(18, 171, 52)')
    expect(getComputedStyle(label).letterSpacing).toBe('2px')
    expect(getComputedStyle(formItem).borderTopWidth).toBe('3px')
    expect(getComputedStyle(textControl).borderTopWidth).toBe('3px')
    expect(getComputedStyle(textControl).borderTopLeftRadius).toBe('9px')
    expect(getComputedStyle(inputBox).paddingTop).toBe('11px')
    expect(getComputedStyle(nativeInput).color).toBe('rgb(51, 68, 85)')
  })

  it('consumes Form labelOverflow on FormItem label DOM with item override and reactive updates', async () => {
    const longLabel = '这是一个非常非常长的表单项标题用于测试溢出省略'
    const makeSchema = (formOverflow?: string, itemOverflow?: string) => ({
      type: 'form',
      mode: 'horizontal',
      labelWidth: '80px',
      ...(formOverflow ? { labelOverflow: formOverflow } : {}),
      body: [
        {
          type: 'input-text',
          name: 'city',
          label: longLabel,
          ...(itemOverflow ? { labelOverflow: itemOverflow } : {}),
        },
      ],
    })

    const { host, scoped } = mount(makeSchema('ellipsis'))
    await flush()

    const labelEl = (): HTMLElement => host.querySelector<HTMLElement>('.vamis-form-item__label')!
    const labelTextEl = (): HTMLElement => host.querySelector<HTMLElement>('.vamis-form-item__label-text')!
    expect(labelEl().classList.contains('vamis-form-item__label--ellipsis')).toBe(true)
    expect(labelTextEl().getAttribute('title')).toBe(longLabel)

    scoped.updateSchema(makeSchema('default'))
    await flush()
    expect(labelEl().classList.contains('vamis-form-item__label--ellipsis')).toBe(false)
    expect(labelTextEl().getAttribute('title')).toBeNull()

    scoped.updateSchema(makeSchema('ellipsis', 'default'))
    await flush()
    expect(labelEl().classList.contains('vamis-form-item__label--ellipsis')).toBe(false)

    scoped.updateSchema(makeSchema('default', 'ellipsis'))
    await flush()
    expect(labelEl().classList.contains('vamis-form-item__label--ellipsis')).toBe(true)
  })

  it('consumes input-text size schema on FormItem control width wrapper', async () => {
    const makeSchema = (size?: string) => ({
      type: 'input-text',
      name: 'city',
      label: '城市',
      ...(size ? { size } : {}),
    })
    const { host, scoped } = mount(makeSchema('sm'))
    await flush()

    const wrapper = (): HTMLElement => {
      const input = host.querySelector('.vamis-text-control')!
      return input.parentElement as HTMLElement
    }
    expect(wrapper().classList.contains('vamis-control--sm')).toBe(true)
    expect(wrapper().classList.contains('vamis-control--fluid')).toBe(false)

    scoped.updateSchema(makeSchema('lg'))
    await flush()
    expect(wrapper().classList.contains('vamis-control--lg')).toBe(true)
    expect(wrapper().classList.contains('vamis-control--sm')).toBe(false)

    scoped.updateSchema(makeSchema())
    await flush()
    expect(wrapper().classList.contains('vamis-control--fluid')).toBe(true)
    expect(wrapper().classList.contains('vamis-control--lg')).toBe(false)
  })
})
