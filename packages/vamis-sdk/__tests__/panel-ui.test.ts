import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, env?: { mobileUI?: boolean }) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  return host
}

describe('Panel region control className', () => {
  it('applies Amis control class names to the internal regions', async () => {
    const host = mount({
      type: 'panel',
      title: '面板标题',
      body: '面板内容',
      footer: '面板脚注',
      actions: [{ type: 'button', label: '提交' }],
      headerControlClassName: 'heading-control',
      headerTitleControlClassName: 'title-control',
      bodyControlClassName: 'body-control',
      actionsControlClassName: 'actions-control',
    })

    await nextTick()

    expect(
      host.querySelector('[data-vamis-panel-heading]')?.classList.contains(
        'heading-control',
      ),
    ).toBe(true)
    expect(
      host.querySelector('[data-vamis-panel-title]')?.classList.contains(
        'title-control',
      ),
    ).toBe(true)
    expect(
      host.querySelector('[data-vamis-panel-body]')?.classList.contains(
        'body-control',
      ),
    ).toBe(true)
    expect(
      host.querySelector('[data-vamis-panel-actions]')?.classList.contains(
        'actions-control',
      ),
    ).toBe(true)
    expect(
      host.querySelector('[data-vamis-panel-footer]')?.classList.contains(
        'actions-control',
      ),
    ).toBe(true)
  })

  it('applies subFormMode and subFormHorizontal to panel children', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'panel',
        title: '横向面板',
        subFormMode: 'horizontal',
        subFormHorizontal: { left: 4, right: 8 },
        body: {
          type: 'input-text',
          name: 'name',
          label: '名称',
        },
      },
    })

    await nextTick()

    const item = host.querySelector('.vamis-form-item')
    expect(item?.classList.contains('vamis-form-item--horizontal')).toBe(true)
    expect(
      host.querySelector('.vamis-form-item__label')?.classList.contains(
        'vamis-form-col--4',
      ),
    ).toBe(true)
  })

  it('applies subFormMode to a standalone panel without an ancestor Form', async () => {
    const host = mount({
      type: 'panel',
      title: '横向面板',
      subFormMode: 'horizontal',
      subFormHorizontal: { left: 4, right: 8 },
      body: { type: 'input-text', name: 'name', label: '名称' },
    })

    await nextTick()

    expect(host.querySelector('.vamis-form-item--horizontal')).not.toBeNull()
    expect(
      host.querySelector('.vamis-form-item__label')?.classList.contains(
        'vamis-form-col--4',
      ),
    ).toBe(true)
  })
})

describe('Panel Amis region semantics', () => {
  it('always renders the body box while expanded, even without body', async () => {
    const host = mount({ type: 'panel', title: '只有标题' })
    await nextTick()
    expect(host.querySelector('[data-vamis-panel-body]')).not.toBeNull()
  })

  it('uses author region class instead of the default skin class', async () => {
    const host = mount({
      type: 'panel',
      title: 'T',
      body: 'B',
      footer: 'F',
      actions: [{ type: 'button', label: 'A' }],
      headerClassName: 'my-head',
      bodyClassName: 'my-body',
      footerClassName: 'my-footer',
      actionsClassName: 'my-actions',
      footerWrapClassName: 'my-wrap',
    })
    await nextTick()

    const heading = host.querySelector('[data-vamis-panel-heading]')
    expect(heading?.classList.contains('my-head')).toBe(true)
    expect(heading?.classList.contains('vamis-panel-heading')).toBe(false)
    const body = host.querySelector('[data-vamis-panel-body]')
    expect(body?.classList.contains('my-body')).toBe(true)
    expect(body?.classList.contains('vamis-panel-body')).toBe(false)
    const actions = host.querySelector('[data-vamis-panel-actions]')
    expect(actions?.classList.contains('my-actions')).toBe(true)
    expect(actions?.classList.contains('vamis-panel-footer')).toBe(false)
    const footer = host.querySelector('[data-vamis-panel-footer]')
    expect(footer?.classList.contains('my-footer')).toBe(true)
    expect(footer?.classList.contains('vamis-panel-footer')).toBe(false)
    expect(
      host
        .querySelector('[data-vamis-panel-footer-wrap]')
        ?.classList.contains('my-wrap'),
    ).toBe(true)

    const defaults = mount({
      type: 'panel',
      title: 'T',
      body: 'B',
      footer: 'F',
      actions: [{ type: 'button', label: 'A' }],
    })
    await nextTick()
    expect(
      defaults.querySelector('[data-vamis-panel-heading]')?.classList.contains(
        'vamis-panel-heading',
      ),
    ).toBe(true)
    expect(
      defaults.querySelector('[data-vamis-panel-body]')?.classList.contains(
        'vamis-panel-body',
      ),
    ).toBe(true)
    expect(
      defaults.querySelector('[data-vamis-panel-actions]')?.classList.contains(
        'vamis-panel-footer',
      ),
    ).toBe(true)
    expect(
      defaults.querySelector('[data-vamis-panel-footer]')?.classList.contains(
        'vamis-panel-footer',
      ),
    ).toBe(true)
  })

  it('keeps footer truthy semantics (empty array renders, empty string does not)', async () => {
    const emptyArray = mount({ type: 'panel', title: 'T', body: 'B', footer: [] })
    await nextTick()
    expect(emptyArray.querySelector('[data-vamis-panel-footer]')).not.toBeNull()
    expect(emptyArray.querySelector('[data-vamis-panel-footer-wrap]')).not.toBeNull()

    const emptyString = mount({ type: 'panel', title: 'T', body: 'B', footer: '' })
    await nextTick()
    expect(emptyString.querySelector('[data-vamis-panel-footer-wrap]')).toBeNull()
  })

  it('does not mark a header schema as collapsible and renders the arrow for title', async () => {
    const headerSchema = mount({
      type: 'panel',
      header: { type: 'tpl', tpl: '自定义头部' },
      title: '被忽略',
      collapsible: true,
      body: '正文',
    })
    await nextTick()
    const headerHeading = headerSchema.querySelector('[data-vamis-panel-heading]')
    expect(headerHeading?.textContent).toContain('自定义头部')
    expect(headerHeading?.classList.contains('is-collapsible')).toBe(false)
    expect(headerSchema.querySelector('[data-vamis-panel-title]')).toBeNull()
    expect(headerSchema.querySelector('[data-vamis-panel-arrow-wrap]')).toBeNull()

    const titled = mount({
      type: 'panel',
      title: '折叠标题',
      collapsible: true,
      body: '折叠正文',
    })
    await nextTick()
    const heading = titled.querySelector('[data-vamis-panel-heading]')
    expect(heading?.classList.contains('is-collapsible')).toBe(true)
    const arrow = titled.querySelector('[data-vamis-panel-arrow-wrap]')
    expect(arrow).not.toBeNull()
    expect(arrow?.querySelector('svg')).not.toBeNull()

    ;(arrow as HTMLElement).click()
    await nextTick()
    expect(titled.querySelector('[data-vamis-panel-body]')).toBeNull()
    expect(arrow?.getAttribute('aria-expanded')).toBe('false')
    ;(arrow as HTMLElement).click()
    await nextTick()
    expect(titled.querySelector('[data-vamis-panel-body]')).not.toBeNull()
    expect(arrow?.getAttribute('aria-expanded')).toBe('true')
  })

  it('starts collapsed on mobileUI like the Amis Panel constructor', async () => {
    const host = mount(
      { type: 'panel', title: '折叠标题', collapsible: true, body: '折叠正文' },
      { mobileUI: true },
    )
    await nextTick()
    expect(host.querySelector('[data-vamis-panel-body]')).toBeNull()
    expect(host.querySelector('[data-vamis-panel-footer-wrap]')).toBeNull()
    const heading = host.querySelector('[data-vamis-panel-heading]')
    ;(host.querySelector('[data-vamis-panel-arrow-wrap]') as HTMLElement).click()
    await nextTick()
    expect(heading?.classList.contains('is-collapsible')).toBe(true)
    expect(host.querySelector('[data-vamis-panel-body]')).not.toBeNull()
  })
})

describe('Panel color variants', () => {
  it('copies Amis Panel--* theme class onto the inner chrome', async () => {
    const host = mount({
      type: 'panel',
      className: 'Panel--primary',
      title: '主色',
      body: '色档',
    })

    await nextTick()

    const panel = host.querySelector('[data-vamis-panel]')
    expect(panel?.classList.contains('Panel--primary')).toBe(true)
    expect(panel?.classList.contains('Panel--default')).toBe(false)
  })

  it('defaults inner chrome to Panel--default', async () => {
    const host = mount({
      type: 'panel',
      title: '面板标题',
      body: '面板内容',
    })

    await nextTick()

    expect(
      host.querySelector('[data-vamis-panel]')?.classList.contains('Panel--default'),
    ).toBe(true)
  })
})
