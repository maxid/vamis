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
  return { host, scoped }
}

async function flush() {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 10))
}

describe('themeCss region state / boxShadow / font / css runtime consumption', () => {
  it('applies Page region background default + boxShadow + title font rules and standard CSS string', async () => {
    const { host } = mount({
      type: 'page',
      id: 'u:page-boxshadow-test',
      title: '页面标题',
      body: [{ type: 'tpl', tpl: '正文' }],
      themeCss: {
        bodyControlClassName: {
          'background:default': '#fef3c7',
          'background:hover': '#fde68a',
          'boxShadow:default': '0px 8px 16px 0px rgba(0, 0, 0, 0.15)',
        },
        titleControlClassName: {
          'font:default': { fontSize: '20px', fontWeight: '700', lineHeight: '28px', color: '#1e3a8a' },
        },
      },
      css: '.vamis-page__title { text-decoration: underline rgb(1, 2, 3); }',
    })
    await flush()

    const style = document.getElementById('amis-page-boxshadow-test') as HTMLStyleElement
    expect(style).not.toBeNull()
    const text = style.textContent || ''
    expect(text).toContain('.bodyControlClassName-page-boxshadow-test.vamis-page__body {')
    expect(text).toContain('background: #fef3c7;')
    expect(text).toContain('.bodyControlClassName-page-boxshadow-test.vamis-page__body:hover {')
    expect(text).toContain('background: #fde68a !important;')
    expect(text).toContain('box-shadow: 0px 8px 16px 0px rgba(0, 0, 0, 0.15);')
    expect(text).toContain('font-size: 20px;')
    expect(text).toContain('font-weight: 700;')

    const bodyEl = host.querySelector('.vamis-page__body') as HTMLElement
    expect(bodyEl.classList.contains('bodyControlClassName-page-boxshadow-test')).toBe(true)
    expect(bodyEl.style.backgroundColor).toBe('')
    const h1 = host.querySelector('h1.vamis-page__title') as HTMLElement
    expect(h1.classList.contains('titleControlClassName-page-boxshadow-test')).toBe(true)

    const inlinePageStyle = host.querySelector('.vamis-page > style') as HTMLStyleElement
    expect(inlinePageStyle?.textContent).toContain('.vamis-page__title { text-decoration: underline rgb(1, 2, 3); }')
  })

  it('keeps Page css object format working and rejects dangerous CSS strings', async () => {
    const { host, scoped } = mount({
      type: 'page',
      id: 'u:page-css-compat',
      title: '标题',
      css: { h1: { color: '#1d4ed8' } },
    })
    await flush()
    expect(host.querySelector('.vamis-page > style')?.textContent).toContain('color: #1d4ed8')

    scoped.updateSchema({
      type: 'page',
      id: 'u:page-css-compat',
      title: '标题',
      css: '.x { color: red; } </style><script>window.__evil=1</script>',
    })
    await flush()
    expect(host.querySelector('.vamis-page > style')).toBeNull()
    expect((window as unknown as Record<string, unknown>).__evil).toBeUndefined()
  })

  it('compiles Panel and Form body / actions themeCss rules with region classes attached', async () => {
    const { host } = mount({
      type: 'page',
      id: 'u:outer-page',
      body: [
        {
          type: 'panel',
          id: 'u:panel-box-test',
          title: '面板',
          body: '内容',
          footer: '底部',
          themeCss: {
            baseControlClassName: { 'background:default': 'rgb(250, 250, 250)' },
            bodyControlClassName: {
              'background:default': '#fef3c7',
              'boxShadow:default': '0px 8px 16px 0px rgba(0, 0, 0, 0.15)',
            },
          },
        },
        {
          type: 'form',
          id: 'u:form-box-test',
          title: '表单',
          body: [{ type: 'input-text', name: 'a', label: 'A' }],
          actions: [{ type: 'button', label: '提交' }],
          themeCss: {
            bodyControlClassName: { 'background:default': '#fef3c7' },
            actionsControlClassName: {
              'boxShadow:default': '0px 4px 8px 0px rgba(0, 0, 0, 0.1)',
            },
          },
        },
      ],
    })
    await flush()

    const panelBody = host.querySelector('[data-vamis-panel-body]') as HTMLElement
    expect(panelBody.classList.contains('bodyControlClassName-panel-box-test')).toBe(true)
    const panelCss = document.getElementById('amis-panel-box-test')?.textContent || ''
    expect(panelCss).toContain('background: #fef3c7;')
    expect(panelCss).toContain('box-shadow: 0px 8px 16px 0px rgba(0, 0, 0, 0.15);')

    const formCss = document.getElementById('amis-form-box-test')?.textContent || ''
    expect(formCss).toContain('.bodyControlClassName-form-box-test {')
    expect(formCss).toContain('background: #fef3c7 !important;')
    expect(formCss).toContain('box-shadow: 0px 4px 8px 0px rgba(0, 0, 0, 0.1) !important;')
    expect(host.querySelector('.vamis-form-actions.actionsControlClassName-form-box-test')).not.toBeNull()
  })

  it('compiles input-text inputControlClassName and labelClassName into a single injected style tag', async () => {
    const schema = {
      type: 'page',
      id: 'u:input-theme-page',
      body: [
        {
          type: 'input-text',
          id: 'u:input-theme-1',
          name: 'keyword',
          label: '关键词',
          inputControlClassName: 'custom-input-string',
          themeCss: {
            inputControlClassName: {
              'background:default': 'rgb(36, 104, 242)',
              'background:hover': '#22c55e',
              'background:disabled': '#fee2e2',
            },
            labelClassName: {
              'font:default': { color: '#1e3a8a', fontSize: '16px' },
            },
          },
        },
      ],
    }
    const { host, scoped } = mount(schema)
    await flush()

    const inputBox = host.querySelector('.vamis-text-control__input') as HTMLElement
    expect(inputBox.classList.contains('inputControlClassName-input-theme-1')).toBe(true)
    expect(inputBox.classList.contains('custom-input-string')).toBe(true)
    const labelEl = host.querySelector('.vamis-form-item__label') as HTMLElement
    expect(labelEl.classList.contains('labelClassName-input-theme-1')).toBe(true)

    let styleEl = document.getElementById('amis-input-theme-1') as HTMLStyleElement
    expect(styleEl).not.toBeNull()
    expect(document.querySelectorAll('#amis-input-theme-1')).toHaveLength(1)
    let css = styleEl.textContent || ''
    expect(css).toContain(' .inputControlClassName-input-theme-1 {')
    expect(css).toContain('background: rgb(36, 104, 242) !important;')
    expect(css).toContain(' .inputControlClassName-input-theme-1:hover {')
    expect(css).toContain('.vamis-text-control.is-disabled .inputControlClassName-input-theme-1 {')
    expect(css).toContain(' .labelClassName-input-theme-1 {')
    expect(css).toContain('color: #1e3a8a !important;')
    expect(getComputedStyle(inputBox).backgroundColor).toBe('rgb(36, 104, 242)')

    scoped.updateSchema({
      ...schema,
      body: [
        {
          ...schema.body[0],
          themeCss: {
            ...schema.body[0].themeCss,
            inputControlClassName: { 'background:default': '#ff0000' },
          },
        },
      ],
    })
    await flush()
    styleEl = document.getElementById('amis-input-theme-1') as HTMLStyleElement
    expect(document.querySelectorAll('#amis-input-theme-1')).toHaveLength(1)
    expect(styleEl.textContent).toContain('background: #ff0000 !important;')
    expect(styleEl.textContent).not.toContain('rgb(36, 104, 242)')
    expect(['rgb(255, 0, 0)', '#ff0000']).toContain(getComputedStyle(inputBox).backgroundColor)
  })

  it('compiles button themeCss className rules on Action button element', async () => {
    const { host } = mount({
      type: 'page',
      id: 'u:action-page',
      body: [
        {
          type: 'button',
          id: 'u:btn-theme-1',
          label: '按钮甲',
          themeCss: {
            className: {
              'background:default': '#ff0000',
              'background:hover': '#00ff00',
            },
          },
        },
      ],
    })
    await flush()
    const btn = host.querySelector('button') as HTMLElement
    expect(btn?.classList.contains('className-btn-theme-1')).toBe(true)
    const css = document.getElementById('amis-btn-theme-1')?.textContent || ''
    expect(css).toContain('background: #ff0000 !important;')
    expect(css).toContain('.className-btn-theme-1:not(:disabled):not(.is-disabled):hover')
  })
})
