import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(
  schema: unknown,
  data?: Record<string, unknown>,
  env?: Parameters<typeof embed>[3],
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { data }, env ?? ({ notify: () => {} } as Parameters<typeof embed>[3]))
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

describe('Page / Form themeCss UI pipeline', () => {
  it('applies Page themeCss region classes, injects rules and cleans style on unmount', async () => {
    const { host, scoped } = mount({
      type: 'page',
      id: 'u:page-theme-test',
      title: '页面标题',
      body: '正文内容',
      themeCss: {
        baseControlClassName: { background: 'rgb(248, 250, 252)' },
        headerControlClassName: { background: 'rgb(224, 242, 254)' },
        bodyControlClassName: { background: 'rgb(254, 243, 199)' },
        titleControlClassName: { color: 'rgb(30, 58, 138)' },
      },
      wrapperCustomStyle: {
        root: { borderColor: 'rgb(13, 14, 15)' },
      },
    })
    await flush()

    const root = host.querySelector('.vamis-page')
    expect(root?.classList.contains('baseControlClassName-page-theme-test')).toBe(true)
    expect(root?.classList.contains('wrapperCustomStyle-page-theme-test')).toBe(true)
    expect(
      host.querySelector('.vamis-page__header')?.classList.contains('headerControlClassName-page-theme-test'),
    ).toBe(true)
    expect(
      host.querySelector('.vamis-page__body')?.classList.contains('bodyControlClassName-page-theme-test'),
    ).toBe(true)
    expect(
      host.querySelector('h1.vamis-page__title')?.classList.contains('titleControlClassName-page-theme-test'),
    ).toBe(true)

    const css = styleText('amis-page-theme-test')
    expect(css).toContain('.headerControlClassName-page-theme-test.vamis-page__header {')
    expect(css).toContain('background: rgb(224, 242, 254);')
    expect(css).toContain('.bodyControlClassName-page-theme-test.vamis-page__body {')
    expect(css).toContain('background: rgb(254, 243, 199);')
    expect(css).toContain('.titleControlClassName-page-theme-test.vamis-page__title {')
    expect(css).toContain('color: rgb(30, 58, 138);')
    expect(css).toContain('.baseControlClassName-page-theme-test {')
    expect(styleText('amis-wrapperCustomStyle-page-theme-test')).toContain(
      '.wrapperCustomStyle-page-theme-test {',
    )

    scoped.unmount()
    mounts.pop()
    await flush()
    expect(document.getElementById('amis-page-theme-test')).toBeNull()
    expect(document.getElementById('amis-wrapperCustomStyle-page-theme-test')).toBeNull()
  })

  it('applies Form themeCss classes, updates rules via updateSchema and cleans style on unmount', async () => {
    const makeSchema = (titleColor: string, labelColor: string) => ({
      type: 'form',
      id: 'u:form-theme-test',
      wrapWithPanel: true,
      title: '表单',
      body: [{ type: 'input-text', name: 'username', label: '用户名' }],
      themeCss: {
        headerControlClassName: { background: 'rgb(224, 242, 254)' },
        headerTitleControlClassName: { color: titleColor },
        itemLabelClassName: { color: labelColor },
      },
    })
    const { host, scoped } = mount(makeSchema('rgb(30, 58, 138)', 'rgb(185, 28, 28)'))
    await flush()

    expect(
      host.querySelector('.vamis-form-panel__header')?.classList.contains('headerControlClassName-form-theme-test'),
    ).toBe(true)
    expect(
      host.querySelector('h3[data-slot="card-title"]')?.classList.contains('headerTitleControlClassName-form-theme-test'),
    ).toBe(true)
    expect(host.querySelector('.vamis-form-item__label')).not.toBeNull()

    let css = styleText('amis-form-theme-test')
    expect(css).toContain('.headerControlClassName-form-theme-test {')
    expect(css).toContain('background: rgb(224, 242, 254) !important;')
    expect(css).toContain('.headerTitleControlClassName-form-theme-test {')
    expect(css).toContain('color: rgb(30, 58, 138) !important;')
    expect(css).toContain('.itemLabelClassName-form-theme-test .vamis-form-item__label{')
    expect(css).toContain('color: rgb(185, 28, 28);')

    scoped.updateSchema(makeSchema('rgb(21, 128, 61)', 'rgb(30, 64, 175)'))
    await flush()

    css = styleText('amis-form-theme-test')
    expect(css).toContain('color: rgb(21, 128, 61) !important;')
    expect(css).toContain('color: rgb(30, 64, 175);')
    expect(css).not.toContain('rgb(30, 58, 138)')
    expect(css).not.toContain('rgb(185, 28, 28)')

    scoped.unmount()
    mounts.pop()
    await flush()
    expect(document.getElementById('amis-form-theme-test')).toBeNull()
  })
})
