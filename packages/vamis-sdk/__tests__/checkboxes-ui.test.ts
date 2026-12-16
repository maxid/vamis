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
