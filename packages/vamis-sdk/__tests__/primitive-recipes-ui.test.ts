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
  const scoped = embed(host, schema, data ? { data } : undefined)
  mounts.push(scoped)
  return { host, scoped }
}

function formData(scoped: ReturnType<typeof embed>, name: string) {
  return (
    scoped.getComponentByName(name) as { getData?: () => Record<string, unknown> } | undefined
  )?.getData?.()
}

describe('primitive recipes after package-boundary audit', () => {
  it('JsonSchema boolean fields use the shared Amis switch recipe', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'schemaForm',
      actions: [],
      body: {
        type: 'json-schema',
        name: 'value',
        label: 'JSON Schema',
        schema: {
          type: 'object',
          properties: { enabled: { type: 'boolean', title: '启用' } },
        },
      },
    })
    await nextTick()

    expect(host.querySelector('[data-slot="switch"]')).toBeNull()
    const switcher = host.querySelector('.vamis-switch')
    expect(switcher).toBeTruthy()
    const input = switcher!.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    expect(input.checked).toBe(false)

    input.checked = true
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()
    expect(formData(scoped, 'schemaForm')?.value).toEqual({ enabled: true })
  })

  it('InputTag renders Amis select chips instead of shadcn Badge', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        name: 'tagForm',
        actions: [],
        body: {
          type: 'input-tag',
          name: 'tags',
          label: '标签',
          options: ['甲', '乙'],
        },
      },
      { tags: '甲,乙' },
    )
    await nextTick()

    expect(host.querySelector('[data-slot="badge"]')).toBeNull()
    expect([...host.querySelectorAll('.vamis-select__chip-label')].map(el => el.textContent)).toEqual([
      '甲',
      '乙',
    ])
    host.querySelector<HTMLButtonElement>('.vamis-select__chip-close')!.click()
    await nextTick()
    expect(host.querySelectorAll('.vamis-select__chip')).toHaveLength(1)
    expect(formData(scoped, 'tagForm')?.tags).toBe('乙')
  })

  it('Tasks status uses Amis label classes', async () => {
    const { host } = mount({
      type: 'tasks',
      items: [
        { label: '未开始', status: 0 },
        { label: '就绪', status: 1 },
        { label: '进行中', status: 2 },
        { label: '出错', status: 3 },
        { label: '已完成', status: 4 },
        { label: '可重试', status: 5 },
      ],
    })
    await nextTick()

    expect(host.querySelector('[data-slot="badge"]')).toBeNull()
    const labels = [...host.querySelectorAll<HTMLElement>('td > span.label')]
    expect(labels.map(el => el.textContent)).toEqual([
      '未开始',
      '就绪',
      '进行中',
      '出错',
      '已完成',
      '出错',
    ])
    expect(labels.map(el => el.className)).toEqual([
      'label label-warning',
      'label label-info',
      'label label-info',
      'label label-danger',
      'label label-success',
      'label label-danger',
    ])
  })

  it('GridNav badge overlays the icon through the shared BadgeHost', async () => {
    const { host } = mount({
      type: 'grid-nav',
      options: [
        { icon: 'fa fa-home', text: '首页', badge: { mode: 'text', text: '3' } },
        { icon: 'fa fa-cog', text: '设置' },
        { text: '无图标', badge: { mode: 'dot' } },
      ],
    })
    await nextTick()

    expect(host.querySelector('[data-slot="badge"]')).toBeNull()
    const items = [...host.querySelectorAll<HTMLElement>('.vamis-grid-nav__item')]
    expect(items[0]?.querySelector('.vamis-badge')).toBeTruthy()
    expect(items[0]?.querySelector('.vamis-badge__text')?.textContent).toBe('3')
    expect(items[1]?.querySelector('.vamis-badge')).toBeNull()
    expect(items[2]?.querySelector('.vamis-badge')).toBeNull()
  })

  it('JsonNode data types use react-json-view labels, not Badge', async () => {
    const { host } = mount({
      type: 'json',
      displayDataTypes: true,
      value: { a: 1, b: 'x', c: true, d: null, e: [1] },
    })
    await nextTick()

    expect(host.querySelector('[data-slot="badge"]')).toBeNull()
    expect([...host.querySelectorAll('.vamis-json-node__type')].map(el => el.textContent)).toEqual([
      'int',
      'string',
      'bool',
    ])
  })

  it('StaticValue password no longer uses the shadcn Badge recipe', async () => {
    const { host } = mount({ type: 'password', value: 'secret' })
    await nextTick()

    expect(host.querySelector('[data-slot="badge"]')).toBeNull()
    expect(host.querySelector('.vamis-static-value')?.textContent).toBe('••••••')
  })
})
