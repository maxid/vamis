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
  const scoped = embed(host, schema, undefined, undefined)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function formOf(scoped: ReturnType<typeof embed>, name: string) {
  return scoped.getComponentByName(name) as {
    getData?: () => Record<string, unknown>
  }
}

describe('Group gap tiers', () => {
  it('emits gap classes only on horizontal groups and keeps documented tiers', async () => {
    const { host } = mount({
      type: 'form',
      mode: 'horizontal',
      body: [
        { type: 'group', gap: 'xs', body: [{ type: 'input-text', name: 'a' }] },
        { type: 'group', gap: 'sm', body: [{ type: 'input-text', name: 'b' }] },
        { type: 'group', gap: 'normal', body: [{ type: 'input-text', name: 'c' }] },
        { type: 'group', body: [{ type: 'input-text', name: 'd' }] },
        { type: 'group', gap: 'md', body: [{ type: 'input-text', name: 'e' }] },
        {
          type: 'group',
          direction: 'vertical',
          gap: 'xs',
          body: [{ type: 'input-text', name: 'f' }],
        },
      ],
    })
    await flush()
    const groups = [...host.querySelectorAll<HTMLElement>('.vamis-form-group')]
    expect(groups).toHaveLength(6)
    expect(groups[0].classList.contains('vamis-form-group--xs')).toBe(true)
    expect(groups[1].classList.contains('vamis-form-group--sm')).toBe(true)
    expect(groups[2].classList.contains('vamis-form-group--normal')).toBe(true)
    expect(groups[3].classList.contains('vamis-form-group--xs')).toBe(false)
    expect(groups[3].classList.contains('vamis-form-group--normal')).toBe(false)
    expect(groups[3].classList.contains('vamis-form-group--sm')).toBe(false)
    expect(groups[3].classList.contains('vamis-form-group--horizontal')).toBe(true)
    // md / lg 不在 Group schema 契约里，不输出未声明档。
    expect(groups[4].className).not.toContain('vamis-form-group--md')
    // Amis renderVertical 不输出 gap 类。
    expect(groups[5].classList.contains('vamis-form-group--ver')).toBe(true)
    expect(groups[5].classList.contains('vamis-form-group--xs')).toBe(false)
  })
})

describe('Group label wrapper', () => {
  it('wraps label with FormItem layout in normal mode and keeps columnRatio intact', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'group',
          label: '组标签',
          gap: 'xs',
          body: [
            { type: 'input-text', name: 'ratio8', label: '甲', columnRatio: 8 },
            { type: 'input-text', name: 'ratio4', label: '乙', columnRatio: 4 },
          ],
        },
      ],
    })
    await flush()
    const wrapper = host.querySelector<HTMLElement>('.vamis-form-item--normal')
    expect(wrapper).toBeTruthy()
    const label = wrapper?.querySelector('.vamis-form-item__label')
    expect(label?.textContent).toContain('组标签')
    const group = wrapper?.querySelector<HTMLElement>('.vamis-form-group')
    expect(group).toBeTruthy()
    expect(group?.className).toContain('vamis-form-group--hor')
    expect(group?.className).toContain('vamis-form-group--normal')
    expect(group?.className).toContain('vamis-form-group--xs')
    const cols = [...(group?.querySelectorAll<HTMLElement>('.vamis-form-group-col') ?? [])]
    expect(cols).toHaveLength(2)
    expect(parseFloat(cols[0].style.maxWidth)).toBeCloseTo(66.6667, 3)
    expect(parseFloat(cols[1].style.maxWidth)).toBeCloseTo(33.3333, 3)
    expect(cols[0].style.flex).toContain('66.666')
  })

  it('uses horizontal FormItem layout for group label and inherits mode to children', async () => {
    const { host } = mount({
      type: 'form',
      mode: 'horizontal',
      body: [
        {
          type: 'group',
          label: '文本组',
          body: [
            { type: 'input-text', name: 'a', label: '文本1' },
            { type: 'input-text', name: 'b', label: false },
          ],
        },
      ],
    })
    await flush()
    const wrapper = host.querySelector<HTMLElement>('.vamis-form-item--horizontal')
    expect(wrapper).toBeTruthy()
    expect(wrapper?.querySelector('.vamis-form-item__label')?.textContent).toContain('文本组')
    const group = wrapper?.querySelector<HTMLElement>('.vamis-form-group')
    expect(group?.className).toContain('vamis-form-group--horizontal')
    const items = [...(group?.querySelectorAll<HTMLElement>('.vamis-form-item') ?? [])]
    expect(items).toHaveLength(2)
    expect(items[0].className).toContain('vamis-form-item--horizontal')
    expect(items[1].className).toContain('vamis-form-item--horizontal')
    expect(items[1].className).toContain('vamis-form-item--no-label')
  })

  it('keeps the wrapper for label:false / empty label but renders no label text', async () => {
    const { host } = mount({
      type: 'form',
      mode: 'horizontal',
      body: [
        { type: 'group', label: false, body: [{ type: 'input-text', name: 'a' }] },
        { type: 'group', label: '', body: [{ type: 'input-text', name: 'b' }] },
        { type: 'group', body: [{ type: 'input-text', name: 'c' }] },
      ],
    })
    await flush()
    const groups = [...host.querySelectorAll<HTMLElement>('.vamis-form-group')]
    expect(groups).toHaveLength(3)
    // Amis `typeof label !== 'undefined'`：false / '' 仍进 FormItemWrap，只是不画 label。
    const wrappers = groups.map((g) => g.closest<HTMLElement>('.vamis-form-item'))
    expect(wrappers[0]).toBeTruthy()
    expect(wrappers[1]).toBeTruthy()
    expect(wrappers[2]).toBeNull()
    expect(wrappers[0]?.querySelector(':scope > .vamis-form-item__label')).toBeNull()
    const emptyLabel = wrappers[1]?.querySelector(':scope > .vamis-form-item__label')
    expect(emptyLabel).toBeTruthy()
    expect(emptyLabel?.textContent?.trim()).toBe('')
    expect(wrappers[0]?.classList.contains('vamis-form-item--no-label')).toBe(true)
  })

  it('renders templated label and preserves subFormMode on the group/children', async () => {
    const { host } = mount({
      type: 'form',
      mode: 'normal',
      data: { kind: '客户' },
      body: [
        {
          type: 'group',
          label: '${kind}组',
          subFormMode: 'horizontal',
          body: [
            { type: 'input-text', name: 'a', label: '甲' },
            { type: 'input-text', name: 'b', label: '乙', mode: 'inline' },
          ],
        },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-form-item__label')?.textContent).toContain('客户组')
    const group = host.querySelector<HTMLElement>('.vamis-form-group')
    expect(group?.className).toContain('vamis-form-group--horizontal')
    const cols = group?.querySelectorAll('.vamis-form-group-col') ?? []
    // 第二个子项 mode:inline 跳过列盒，与 Amis 一致。
    expect(cols).toHaveLength(1)
    expect(group?.querySelectorAll('.vamis-form-item--horizontal').length).toBeGreaterThan(0)
    expect(group?.querySelectorAll('.vamis-form-item--inline').length).toBe(1)
  })

  it('does not collapse a labelled group to static text in static forms', async () => {
    const { host } = mount({
      type: 'form',
      static: true,
      data: { a: '甲值', b: '乙值' },
      body: [
        {
          type: 'group',
          label: '组标签',
          body: [
            { type: 'input-text', name: 'a', label: '甲' },
            { type: 'input-text', name: 'b', label: '乙' },
          ],
        },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-form-item__label')?.textContent).toContain('组标签')
    expect(host.querySelector('.vamis-form-group')).toBeTruthy()
    expect(host.textContent).toContain('甲值')
    expect(host.textContent).toContain('乙值')
  })

  it('keeps group children in the same form data domain', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'groupDataForm',
      actions: [],
      body: [
        {
          type: 'group',
          label: '组标签',
          gap: 'sm',
          body: [
            { type: 'input-text', name: 'first', label: '甲', columnRatio: 6 },
            { type: 'input-text', name: 'second', label: '乙', columnRatio: 6 },
          ],
        },
      ],
    })
    await flush()
    const first = host.querySelector<HTMLInputElement>('input[name="first"]')
    const second = host.querySelector<HTMLInputElement>('input[name="second"]')
    expect(first).toBeTruthy()
    expect(second).toBeTruthy()
    first!.value = '甲值'
    first!.dispatchEvent(new Event('input', { bubbles: true }))
    second!.value = '乙值'
    second!.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 320))
    const data = formOf(scoped, 'groupDataForm').getData?.()
    expect(data?.first).toBe('甲值')
    expect(data?.second).toBe('乙值')
  })
})
