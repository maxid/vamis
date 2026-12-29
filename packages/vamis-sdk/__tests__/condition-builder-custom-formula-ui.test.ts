import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown, data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema as never, data ? { data } : undefined)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 2) {
  for (let i = 0; i < times; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  }
}

function parseTpl<T = any>(host: HTMLElement, prefix: string): T {
  const hit = [...host.querySelectorAll('.vamis-html')]
    .map((node) => node.textContent || '')
    .find((text) => text.startsWith(prefix))
  return JSON.parse((hit || prefix).slice(prefix.length)) as T
}

function inputEvent(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, value?: string) {
  if (value !== undefined && el instanceof HTMLInputElement) el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('ConditionBuilder custom field values', () => {
  it('renders field.value control, applies defaultValue and writes value changes back', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          fields: [
            {
              label: '自定义',
              type: 'custom',
              name: 'a',
              value: { type: 'input-color' },
              defaultOp: 'equal',
              defaultValue: '#ff0000',
              operators: ['equal', { label: '等于（自定义）', value: 'custom_equal' }],
            },
          ],
          value: {
            conjunction: 'and',
            children: [{ left: { type: 'field', field: 'a' }, op: 'equal', right: '#ff0000' }],
          },
        },
        { type: 'tpl', tpl: 'CB=${cb|json}' },
      ],
    })
    await flush(3)
    const customInput = host.querySelector<HTMLInputElement>(
      '.vamis-condition-custom-value input.vamis-color-picker__input',
    )
    expect(customInput).toBeTruthy()
    expect(customInput!.value).toBe('#ff0000')
    customInput!.value = '#00ff00'
    customInput!.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    expect(parseTpl(host, 'CB=').children[0].right).toBe('#00ff00')

    ;(host.querySelector('.vamis-cb-item__op .vamis-cb-picker__trigger') as HTMLButtonElement).click()
    await flush(2)
    const labels = [...document.querySelectorAll('.vamis-cb-picker__menu .vamis-cb-picker__option')].map(
      (node) => node.textContent?.trim(),
    )
    expect(labels).toContain('等于')
    expect(labels).toContain('等于（自定义）')
  })

  it('renders operator values schemas with object right values and preserves siblings', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          fields: [
            {
              label: '自定义',
              type: 'custom',
              name: 'a',
              operators: [
                { label: '等于（自定义）', value: 'custom_equal' },
                {
                  label: '属于',
                  value: 'belong',
                  values: [
                    { type: 'input-text', name: 'color1' },
                    { type: 'tpl', tpl: '~' },
                    { type: 'input-text', name: 'color2' },
                  ],
                },
              ],
            },
          ],
          value: {
            conjunction: 'and',
            children: [
              {
                left: { type: 'field', field: 'a' },
                op: 'belong',
                right: { color1: 'first', color2: 'second' },
              },
            ],
          },
        },
        { type: 'tpl', tpl: 'CB=${cb|json}' },
      ],
    })
    await flush(3)
    const inputs = [...host.querySelectorAll<HTMLInputElement>('.vamis-condition-custom-value input')]
    expect(inputs.map((input) => input.value)).toEqual(['first', 'second'])
    expect(host.querySelector('.vamis-condition-value')?.textContent).toContain('~')
    inputEvent(inputs[0], 'changed')
    await flush(2)
    expect(parseTpl(host, 'CB=').children[0].right).toEqual({ color1: 'changed', color2: 'second' })
  })

  it('hides operator and value pickers for a custom field without operators', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          fields: [{ label: '自定义', type: 'custom', name: 'a' }],
          value: { conjunction: 'and', children: [{ left: { type: 'field', field: 'a' }, op: '', right: '' }] },
        },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-cb-item__field')?.textContent).toContain('自定义')
    expect(host.querySelector('.vamis-cb-item__op')).toBeNull()
    expect(host.querySelector('.vamis-condition-value')).toBeNull()
    expect(host.querySelector('.vamis-condition-custom-value')).toBeNull()
  })
})

describe('ConditionBuilder formula.inputSettings typed inputs', () => {
  const fields = [{ label: '数字', type: 'number', name: 'num' }]
  const valueOf = (right: unknown, fieldsList = fields) => ({
    type: 'condition-builder',
    name: 'cb',
    fields: fieldsList,
    formula: { inputSettings: { type: 'number', min: 1, max: 10, step: 2, precision: 1 } },
    value: { conjunction: 'and', children: [{ left: { type: 'field', field: 'num' }, op: 'equal', right }] },
  })

  it('uses typed number input and rounds according to precision', async () => {
    const { host } = mount({
      type: 'form',
      body: [valueOf(5), { type: 'tpl', tpl: 'CB=${cb|json}' }],
    })
    await flush(2)
    const input = host.querySelector<HTMLInputElement>(
      '.vamis-condition-formula-input__typed',
    )
    expect(input).toBeTruthy()
    expect(input!.type).toBe('number')
    expect(input!.value).toBe('5')
    expect(input!.min).toBe('1')
    expect(input!.max).toBe('10')
    expect(input!.step).toBe('2')
    inputEvent(input!, '7.26')
    await flush(2)
    expect(parseTpl(host, 'CB=').children[0].right).toBe(7.3)
  })

  it('supports boolean labels, select multiple and date/time typed controls', async () => {
    const fieldList = [
      { label: '布尔', type: 'boolean', name: 'flag' },
      { label: '选项', type: 'select', name: 'sel' },
      { label: '日期', type: 'date', name: 'day' },
    ]
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          fields: fieldList,
          formula: {
            inputSettings: { type: 'boolean', trueLabel: '真值', falseLabel: '假值' },
          },
          value: {
            conjunction: 'and',
            children: [
              { left: { type: 'field', field: 'flag' }, op: 'equal', right: true },
              {
                left: { type: 'field', field: 'sel' },
                op: 'select_equals',
                right: 'a',
              },
              { left: { type: 'field', field: 'day' }, op: 'equal', right: '2026-01-02' },
            ],
          },
        },
        { type: 'tpl', tpl: 'CB=${cb|json}' },
      ],
    })
    await flush(3)
    const boolTrigger = host.querySelector<HTMLButtonElement>(
      '.vamis-cb-item__op + .vamis-condition-value .vamis-condition-formula-input__typed .vamis-cb-picker__trigger',
    ) ?? host.querySelector<HTMLButtonElement>('.vamis-condition-formula-input__typed .vamis-cb-picker__trigger')
    expect(boolTrigger).toBeTruthy()
    expect(boolTrigger!.textContent).toContain('真值')
    boolTrigger!.click()
    await flush(2)
    const falseOption = [...document.querySelectorAll<HTMLButtonElement>('.vamis-cb-picker__option')].find(
      (node) => node.textContent?.trim() === '假值',
    )
    expect(falseOption).toBeTruthy()
    falseOption!.click()
    await flush(2)
    expect(parseTpl(host, 'CB=').children[0].right).toBe(false)

    // select multiple + date are driven separately because formula.inputSettings is one config per builder
    const multi = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          fields: [{ label: '选项', type: 'select', name: 'sel' }],
          formula: {
            inputSettings: {
              type: 'select',
              multiple: true,
              options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }],
            },
          },
          value: {
            conjunction: 'and',
            children: [{ left: { type: 'field', field: 'sel' }, op: 'select_equals', right: 'a' }],
          },
        },
        { type: 'tpl', tpl: 'CB=${cb|json}' },
      ],
    })
    await flush(3)
    const select = multi.host.querySelector<HTMLSelectElement>('select.vamis-condition-formula-input__typed')
    expect(select).toBeTruthy()
    expect(select!.multiple).toBe(true)
    expect([...select!.options].map((option) => option.textContent?.trim())).toEqual(['A', 'B'])
    select!.options[0].selected = true
    select!.options[1].selected = true
    select!.dispatchEvent(new Event('change', { bubbles: true }))
    await flush(2)
    expect(parseTpl(multi.host, 'CB=').children[0].right).toBe('a,b')

    const dated = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          fields: [{ label: '日期', type: 'date', name: 'day' }],
          formula: { inputSettings: { type: 'date' } },
          value: {
            conjunction: 'and',
            children: [{ left: { type: 'field', field: 'day' }, op: 'equal', right: '2026-01-02' }],
          },
        },
        { type: 'tpl', tpl: 'CB=${cb|json}' },
      ],
    })
    await flush(3)
    const dateInput = dated.host.querySelector<HTMLInputElement>('input[type=date].vamis-condition-formula-input__typed')
    expect(dateInput).toBeTruthy()
    expect(dateInput!.value).toBe('2026-01-02')
    inputEvent(dateInput!, '2026-02-03')
    await flush(2)
    expect(parseTpl(dated.host, 'CB=').children[0].right).toBe('2026-02-03')
  })

  it('falls back to text input when value is a mixedMode expression', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          fields,
          formula: { mixedMode: true, inputSettings: { type: 'number' } },
          value: {
            conjunction: 'and',
            children: [{ left: { type: 'field', field: 'num' }, op: 'equal', right: '${price + 1}' }],
          },
        },
      ],
    })
    await flush(2)
    expect(host.querySelector('input[type=number].vamis-condition-formula-input__typed')).toBeNull()
    const input = host.querySelector<HTMLInputElement>('.vamis-condition-formula-input input')
    expect(input?.value).toBe('${price + 1}')
  })
})
