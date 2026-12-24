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

const group = {
  type: 'input-group',
  name: 'input-group',
  label: '输入组合校验',
  body: [
    {
      type: 'input-text',
      name: 'group-input1',
      label: '子元素一',
      validations: { isNumeric: true, maxLength: 6 },
    },
    {
      type: 'input-text',
      name: 'group-input2',
      required: true,
      validations: { minLength: 5 },
    },
  ],
}

describe('InputGroup validation', () => {
  it('collects child errors onto the group with an index identifier', async () => {
    const host = mount({
      type: 'form',
      body: [group, { type: 'submit', label: '提交' }],
    })
    await flush()
    host.querySelector<HTMLButtonElement>('button')?.click()
    await flush()
    expect(host.textContent).toContain('(2):')
    expect(host.textContent).toContain('这是必填项')
    expect(host.textContent).not.toContain('(1)')
    const groupEl = host.querySelector('.vamis-input-group')
    expect(groupEl?.classList.contains('is-full')).toBe(true)
  })

  it('joins multiple messages for one child with the delimiter', async () => {
    const host = mount({
      type: 'form',
      data: { 'group-input1': 'abcdefg', 'group-input2': 'long-enough' },
      body: [group, { type: 'submit', label: '提交' }],
    })
    await flush()
    host.querySelector<HTMLButtonElement>('button')?.click()
    await flush()
    expect(host.textContent).toContain('(1)子元素一:')
    expect(host.textContent).toContain('请输入数字')
    expect(host.textContent).toContain('; ')
  })
})
