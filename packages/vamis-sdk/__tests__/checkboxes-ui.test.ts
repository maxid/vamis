import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function labels(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLElement>('.vamis-checkboxes label')]
}

describe('Checkboxes', () => {
  it('joins selected values by default and can select all', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'checkboxes',
          name: 'colors',
          checkAll: true,
          options: [
            { label: 'OptionA', value: 'a' },
            { label: 'OptionB', value: 'b' },
          ],
        },
        { type: 'tpl', tpl: '值:${colors}' },
      ],
    })
    await flush()
    const items = labels(host)
    expect(items.map((item) => item.textContent?.trim())).toEqual(['全选/不选', 'OptionA', 'OptionB'])

    items[1].click()
    await flush()
    expect(host.textContent).toContain('值:a')
    expect(items[0].classList.contains('is-partial')).toBe(true)
    expect(items[0].classList.contains('is-checked')).toBe(true)

    items[0].click()
    await flush()
    expect(host.textContent).toContain('值:a,b')
    expect(items[0].classList.contains('is-checked')).toBe(true)

    items[0].click()
    await flush()
    expect(host.textContent).toContain('值:')
    expect(host.textContent).not.toContain('值:a')
  })

  it('keeps an array when joinValues is false and lays out columnsCount', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'checkboxes',
          name: 'colors',
          joinValues: false,
          columnsCount: 2,
          options: [
            { label: 'A', value: 'a' },
            { label: 'B', value: 'b' },
            { label: 'C', value: 'c' },
          ],
        },
        { type: 'tpl', tpl: '值:${colors|json}' },
      ],
    })
    await flush()
    const rows = host.querySelectorAll('.vamis-checkboxes__row')
    expect(rows.length).toBe(2)
    expect(rows[0].querySelectorAll('label').length).toBe(2)

    labels(host)[0].click()
    await flush()
    expect(host.textContent).toContain('"a"')
  })

  it('renders optionType button as joined toggle buttons', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'checkboxes',
          name: 'colors',
          optionType: 'button',
          options: [
            { label: 'A', value: 'a' },
            { label: 'B', value: 'b' },
          ],
        },
      ],
    })
    await flush()
    const buttons = [...host.querySelectorAll<HTMLElement>('.vamis-checkbox--button')]
    expect(buttons.map((item) => item.textContent?.trim())).toEqual(['A', 'B'])
    expect(host.querySelector('.vamis-checkbox-option')).toBeNull()
    buttons[1].click()
    await flush()
    expect(buttons[1].classList.contains('is-checked')).toBe(true)
  })
})

describe('Checkboxes groups/menuTpl/creatable', () => {
  it('renders grouped children and toggles options inside groups', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'checkboxes',
          name: 'cities',
          inline: false,
          checkAll: true,
          options: [
            {
              label: 'A类型',
              children: [
                { label: '选项 A-1', value: 'a-1' },
                { label: '选项 A-2', value: 'a-2' },
              ],
            },
            {
              label: 'B类型',
              children: [
                { label: '选项 B-1', value: 'b-1' },
              ],
            },
          ],
        },
        { type: 'tpl', tpl: '值:${cities}' },
      ],
    })
    await flush()
    const groups = [...host.querySelectorAll('.vamis-checkboxes__group')]
    expect(groups.length).toBe(2)
    expect(groups[0].querySelector('.vamis-checkboxes__group-label')?.textContent).toContain('A类型')
    expect([...groups[0].querySelectorAll('label')].map((el) => el.textContent?.trim())).toEqual(['选项 A-1', '选项 A-2'])
    groups[0].querySelectorAll<HTMLElement>('label')[0]?.click()
    await flush()
    expect(host.textContent).toContain('值:a-1')

    // checkAll sits outside groups; toggling it checks every grouped leaf.
    const all = host.querySelector<HTMLElement>('.vamis-checkbox-option')!
    expect(all.textContent).toContain('全选')
    all.click()
    await flush()
    expect(host.textContent).toContain('值:a-1,a-2,b-1')
  })

  it('renders menuTpl with the option as extra data', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'checkboxes',
          name: 'pick',
          menuTpl: "<span class='label label-${klass}'>${label}</span>",
          options: [
            { label: 'OptionA', value: 'a', klass: 'success' },
            { label: 'OptionB', value: 'b', klass: 'danger' },
          ],
        },
      ],
    })
    await flush()
    const label = host.querySelector('.vamis-checkbox-option .label')
    expect(label?.className).toContain('label-success')
    expect(label?.textContent).toContain('OptionA')
    host.querySelector<HTMLElement>('.vamis-checkbox-option')?.click()
    await flush()
    expect(host.querySelector('.vamis-checkbox-option')?.classList.contains('is-checked')).toBe(true)
  })

  it('creatable adds a new option through the shared options dialog', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: [
        {
          type: 'checkboxes',
          name: 'pick',
          creatable: true,
          options: [
            { label: 'A', value: 'a' },
            { label: 'B', value: 'b' },
          ],
        },
        { type: 'tpl', tpl: '值:${pick}' },
      ],
    })
    await flush()
    const add = host.querySelector<HTMLElement>('.vamis-checkboxes-add-btn')
    expect(add?.textContent).toContain('新增选项')
    add?.click()
    await vi.waitFor(() => {
      expect(document.querySelector('[data-slot="dialog-content"]')).toBeTruthy()
    })
    const input = document.querySelector<HTMLInputElement>('[data-slot="dialog-content"] input')!
    input.value = 'C'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    const confirm = [...document.querySelectorAll<HTMLButtonElement>('[data-slot="dialog-content"] button')]
      .find((btn) => btn.textContent?.trim() === '确认')
    confirm?.click()
    await vi.waitFor(() => {
      expect(host.querySelectorAll('.vamis-checkbox-option').length).toBe(3)
      expect(host.textContent).toContain('值:C')
    })
  })
})
