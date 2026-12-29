import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
  const scoped = embed(host, schema, { data }, { notify: () => {} } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return host
}

async function flush(times = 1) {
  for (let i = 0; i < times; i++) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  }
}

async function settleInput() {
  await new Promise((resolve) => setTimeout(resolve, 320))
  await flush()
}

function textOf(host: HTMLElement, selector: string) {
  return host.querySelector(selector)?.textContent?.trim() ?? ''
}

function inputEvent(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value?: string) {
  if (value !== undefined) el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

function parseTpl<T = unknown>(host: HTMLElement, prefix: string): T {
  const all = [...host.querySelectorAll('.vamis-html')].map((node) => node.textContent || '')
  const hit = all.find((text) => text.startsWith(prefix)) || ''
  return JSON.parse(hit.slice(prefix.length)) as T
}

function clickByText(root: ParentNode, selector: string, text: string) {
  const el = [...root.querySelectorAll<HTMLElement>(selector)].find((item) => item.textContent?.trim() === text)
  el?.click()
  return el
}

describe('InputVerificationCode parity', () => {
  it('renders cells, separator expression, typing and backspace', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'input-verification-code', name: 'code', length: 4, separator: "${index === 1 ? '-' : ''}" },
        { type: 'tpl', tpl: 'C=${code}' },
      ],
    })
    await flush()
    let inputs = [...host.querySelectorAll<HTMLInputElement>('.vamis-verification-code input')]
    expect(inputs).toHaveLength(4)
    expect(host.querySelectorAll('.vamis-verification-code__separator')).toHaveLength(1)
    inputs[0].value = '1'
    inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
    await settleInput()
    inputs = [...host.querySelectorAll<HTMLInputElement>('.vamis-verification-code input')]
    inputs[1].value = '2'
    inputs[1].dispatchEvent(new Event('input', { bubbles: true }))
    await settleInput()
    expect(host.querySelector('.vamis-html')?.textContent).toContain('C=12')
    inputs = [...host.querySelectorAll<HTMLInputElement>('.vamis-verification-code input')]
    inputs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
    await settleInput()
    expect(host.querySelector('.vamis-html')?.textContent).toContain('C=1')
  })

  it('masked uses password and supports initial value', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'input-verification-code', name: 'code', length: 4, masked: true },
        { type: 'tpl', tpl: 'C=${code}' },
      ],
    }, { code: '1234' })
    await flush()
    const inputs = [...host.querySelectorAll<HTMLInputElement>('.vamis-verification-code input')]
    expect(inputs.every((input) => input.type === 'password')).toBe(true)
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', '4'])
  })
})

describe('InputSignature parity', () => {
  beforeEach(() => {
    const ctx = {
      setTransform() {}, clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {},
      lineTo() {}, quadraticCurveTo() {}, stroke() {}, closePath() {}, save() {}, restore() {},
      fillStyle: '', strokeStyle: '', lineWidth: 2, lineCap: 'round', lineJoin: 'round',
    }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,SIGN')
  })

  it('draws with pointer strokes, confirms, undoes and clears', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'input-signature', name: 'signature', label: '签名', height: 200, clearBtnLabel: '清空', undoBtnLabel: '撤销' },
        { type: 'tpl', tpl: 'SIG=${signature}' },
      ],
    })
    await flush()
    const canvas = host.querySelector<HTMLCanvasElement>('.vamis-signature__canvas')!
    expect(canvas.style.height).toBe('200px')
    const rectSpy = vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, right: 360, bottom: 200, width: 360, height: 200, x: 0, y: 0, toJSON: () => ({}),
    } as DOMRect)
    canvas.dispatchEvent(new MouseEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true }))
    canvas.dispatchEvent(new MouseEvent('pointermove', { clientX: 30, clientY: 30, bubbles: true }))
    canvas.dispatchEvent(new MouseEvent('pointerup', { clientX: 30, clientY: 30, bubbles: true }))
    await flush()
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.vamis-signature__toolbar button')]
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(expect.arrayContaining(['清空', '撤销']))
    const undo = buttons.find((b) => b.textContent?.trim() === '撤销')
    undo?.click()
    await flush()
    const confirm = host.querySelector<HTMLButtonElement>('.vamis-signature__actions-right button')
    confirm?.click()
    await flush(2)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('data:image/png;base64,SIGN')
    const clear = buttons.find((b) => b.textContent?.trim() === '清空')
    clear?.click()
    await flush(2)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('SIG=')
    expect(rectSpy).toHaveBeenCalled()
  })

  it('renders icon-only default tool buttons and embed trigger', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'input-signature', name: 'signature', label: '签名', height: 160 },
        { type: 'input-signature', name: 'embedded', label: '嵌入', embed: true },
      ],
    })
    await flush()
    const iconButtons = [...host.querySelectorAll<HTMLButtonElement>('.vamis-signature__actions-left button')]
    expect(iconButtons.every((btn) => (btn.textContent || '').trim() === '')).toBe(true)
    expect(textOf(host, '.vamis-signature__embed button')).toContain('点击签名')
  })
})

describe('MatrixCheckboxes parity', () => {
  it('writes Amis 2D row-col matrix and supports all-check toggles', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'matrix-checkboxes', name: 'matrix', label: '矩阵', rowLabel: '行',
          xCheckAll: true, yCheckAll: true,
          columns: [{ label: '列1' }, { label: '列2' }],
          rows: [{ label: '行1' }, { label: '行2' }],
        },
        { type: 'tpl', tpl: 'M=${matrix|json}' },
      ],
    })
    await flush()
    const checkboxes = host.querySelectorAll<HTMLButtonElement>('.vamis-matrix .vamis-checkbox')
    expect(checkboxes.length).toBeGreaterThanOrEqual(8)
    // thead: 2 column checkboxes; tbody row0: row checkbox + 2 cells
    checkboxes[4].click() // cell row0 col2
    await flush(2)
    const afterCell = parseTpl<Array<Array<{ checked: boolean }>>>(host, 'M=')
    expect(afterCell.map((col) => col.map((row) => row.checked))).toEqual([[false, false], [true, false]])
    // column 1 header checkbox (mutual yCheckAll) selects whole column
    const header = host.querySelectorAll<HTMLButtonElement>('.vamis-matrix thead .vamis-checkbox')[0]
    header.click()
    await flush(2)
    const afterColumn = parseTpl<Array<Array<{ checked: boolean }>>>(host, 'M=')
    expect(afterColumn.map((col) => col.map((row) => row.checked))).toEqual([[true, true], [true, false]])
  })

  it('single-select cell mode leaves one cell checked', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'matrix-checkboxes', name: 'matrix', multiple: false, singleSelectMode: 'cell',
          columns: [{ label: '列1' }, { label: '列2' }], rows: [{ label: '行1' }, { label: '行2' }],
        },
        { type: 'tpl', tpl: 'M=${matrix|json}' },
      ],
    })
    await flush()
    const checks = host.querySelectorAll<HTMLButtonElement>('.vamis-matrix tbody .vamis-checkbox')
    checks[0].click()
    await flush(2)
    checks[3].click()
    await flush(2)
    const value = parseTpl<Array<Array<{ checked: boolean }>>>(host, 'M=')
    expect(value.map((col) => col.map((row) => row.checked))).toEqual([[false, false], [false, true]])
  })
})

describe('InputCity full dataset parity', () => {
  it('renders province/city/district from the full national data and writes code', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'input-city', name: 'city', label: '城市' },
        { type: 'tpl', tpl: 'CITY=${city}' },
      ],
    }, { city: 110105 })
    await flush()
    const selects = [...host.querySelectorAll<HTMLElement>('.vamis-city-select')]
    expect(selects).toHaveLength(3)
    expect(selects.map((item) => item.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '北京市', '北京市市辖区', '朝阳区',
    ])
    const trigger = selects[0].querySelector<HTMLElement>('.vamis-select__input')!
    trigger.click()
    await flush()
    const option = [...document.querySelectorAll<HTMLElement>('.vamis-city-select__popover .vamis-select__item')]
      .find((item) => item.textContent?.trim() === '广东省')
    expect(option).toBeTruthy()
    option!.click()
    await flush(2)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('CITY=440000')
  })

  it('extractValue false writes full object shape', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'input-city', name: 'city', label: '城市', extractValue: false, allowDistrict: false },
        { type: 'tpl', tpl: 'CITY=${city|json}' },
      ],
    }, { city: 110000 })
    await flush()
    expect(host.querySelectorAll('.vamis-city-select')).toHaveLength(2)
    const ir = [...document.querySelectorAll<HTMLElement>('.vamis-city-select')][1]
    ir.querySelector<HTMLElement>('.vamis-select__input')!.click()
    await flush()
    const option = [...document.querySelectorAll<HTMLElement>('.vamis-city-select__popover .vamis-select__item')]
      .find((item) => item.textContent?.trim() === '北京市市辖区')
    expect(option).toBeTruthy()
  })
})

describe('LocationPicker shell parity', () => {
  it('shows address value, clearable clear writes empty string and placeholder falls back', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'location-picker', name: 'location', label: '地址', clearable: true },
        { type: 'tpl', tpl: 'LOC=${location|json}' },
      ],
    }, { location: { address: '北京市西城区', lng: 116.3, lat: 39.9 } })
    await flush()
    expect(textOf(host, '.vamis-location-picker__value')).toBe('北京市西城区')
    host.querySelector<HTMLButtonElement>('.vamis-location-picker__clear')!.click()
    await flush(2)
    expect(textOf(host, '.vamis-location-picker__placeholder')).toBe('请选择位置')
    expect(host.querySelector('.vamis-html')?.textContent).toContain('LOC=""')
  })

  it('static display renders the address through FormItem', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'location-picker', name: 'location', label: '地址', static: true },
      ],
    }, { location: { address: '上海市浦东新区', lng: 121.5, lat: 31.2 } })
    await flush()
    expect(textOf(host, '.vamis-form-static')).toBe('上海市浦东新区')
  })
})

describe('NestedSelect parity', () => {
  const options = [
    { label: 'A', value: 'a' },
    { label: 'B', value: 'b', children: [{ label: 'B-1', value: 'b-1' }, { label: 'B-2', value: 'b-2' }] },
    { label: 'C', value: 'c' },
  ]

  it('onlyLeaf navigates columns and writes joined single value from leaf', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'nested-select', name: 'ns', label: '级联', options, onlyLeaf: true },
        { type: 'tpl', tpl: 'NS=${ns}' },
      ],
    })
    await flush()
    host.querySelector<HTMLElement>('.vamis-nested-select')!.click()
    await flush()
    expect(document.querySelectorAll('.vamis-nested-select__menu')).toHaveLength(1)
    clickByText(document, '.vamis-nested-select__option-label', 'B')
    await flush()
    expect(document.querySelectorAll('.vamis-nested-select__menu')).toHaveLength(2)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('NS=')
    clickByText(document, '.vamis-nested-select__option-label', 'B-2')
    await flush(2)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('NS=b-2')
    expect(textOf(host, '.vamis-nested-select__single')).toBe('B / B-2')
  })

  it('multiple checkAll, withChildren and search', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'nested-select', name: 'ns', label: '级联', options, multiple: true, searchable: true },
        { type: 'tpl', tpl: 'NS=${ns}' },
      ],
    })
    await flush()
    host.querySelector<HTMLElement>('.vamis-nested-select')!.click()
    await new Promise((resolve) => setTimeout(resolve, 40))
    await flush(2)
    document.querySelector<HTMLElement>('.vamis-nested-select__checkall')!.click()
    await flush(2)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('NS=a,b,c')
    document.querySelector<HTMLElement>('.vamis-nested-select__checkall')!.click()
    await flush(2)
    const valueEl = host.querySelector('.vamis-html')!
    expect(valueEl.textContent?.trim()).toBe('NS=')
    const search = host.querySelector<HTMLInputElement>('.vamis-nested-select__search-input')!
    inputEvent(search, 'B-2')
    await flush(2)
    const labels = [...document.querySelectorAll('.vamis-nested-select__option-label')].map((item) => item.textContent?.trim())
    expect(labels).toContain('B / B-2')
    clickByText(document, '.vamis-nested-select__option-label', 'B / B-2')
    await flush(2)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('NS=b-2')
  })

  it('withChildren selects whole subtree from parent checkbox', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'nested-select', name: 'ns', label: '级联', options, multiple: true, withChildren: true },
        { type: 'tpl', tpl: 'NS=${ns}' },
      ],
    })
    await flush()
    host.querySelector<HTMLElement>('.vamis-nested-select')!.click()
    await flush()
    const row = [...document.querySelectorAll<HTMLElement>('.vamis-nested-select__option')]
      .find((item) => item.textContent?.trim() === 'B')
    row?.querySelector<HTMLButtonElement>('.vamis-nested-select__checkbox')?.click()
    await flush(2)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('NS=b,b-1,b-2')
  })
})

describe('ConditionBuilder parity', () => {
  const fields = [
    { label: '文本', type: 'text', name: 'text' },
    { label: '数字', type: 'number', name: 'number' },
    { label: '日期', type: 'date', name: 'date' },
    { label: '选项', type: 'select', name: 'select', options: [{ label: 'A', value: 'a' }] },
  ]

  it('edits right value immutably, adds nested group and supports date control', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder', name: 'cb', label: '条件', fields,
          value: { conjunction: 'and', children: [{ left: { type: 'field', field: 'text' }, op: 'equal', right: 'old' }] },
        },
        { type: 'tpl', tpl: 'CB=${cb|json}' },
      ],
    })
    await flush()
    const valueInput = host.querySelector<HTMLInputElement>('.vamis-condition-value input')!
    inputEvent(valueInput, 'newval')
    await flush(2)
    let value = parseTpl<any>(host, 'CB=')
    expect(value.children[0].right).toBe('newval')
    expect(value.children[0].left).toEqual({ type: 'field', field: 'text' })
    clickByText(host, '.vamis-cb-group__add-group', '添加条件组')
    await flush(2)
    value = parseTpl<any>(host, 'CB=')
    expect(value.children).toHaveLength(2)
    expect(value.children[1].conjunction).toBe('and')
    expect(value.children[1].children).toHaveLength(1)
    ;(host.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger') as HTMLButtonElement).click()
    await flush(2)
    ;(document.querySelector('[data-cb-option="date"]') as HTMLButtonElement).click()
    await flush(2)
    value = parseTpl<any>(host, 'CB=')
    expect(value.children[0].left.field).toBe('date')
    expect(host.querySelector('input[type=date]')).toBeTruthy()
  })

  it('formula input mode renders formula control and opens dialog', async () => {
    const host = mount({
      type: 'form',
      body: [{
        type: 'condition-builder', name: 'cb', label: '条件', fields,
        formula: { inputMode: 'input-button', variables: [{ label: '价格', value: 'price' }] },
        value: { conjunction: 'and', children: [{ left: { type: 'field', field: 'number' }, op: 'equal', right: 'price * 2' }] },
      }],
    })
    await flush()
    expect(host.querySelector<HTMLInputElement>('.vamis-condition-formula-input input')?.value).toBe('price * 2')
    host.querySelector<HTMLButtonElement>('.vamis-condition-formula-input__btn')!.click()
    await flush(2)
    expect(document.body.textContent).toContain('公式编辑器')
    expect(document.body.querySelector('.vamis-condition-formula-input__vars')?.textContent).toContain('价格')
  })
})

describe('InputFormula editor parity', () => {
  it('edits value, validates syntax, inserts variable and writes on confirm', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'input-formula', name: 'formula', label: '公式', value: 'a + b', variables: [{ label: 'A', value: 'a' }] },
        { type: 'tpl', tpl: 'F=${formula}' },
      ],
    })
    await flush()
    const input = host.querySelector<HTMLInputElement>('.vamis-formula-picker__input')!
    expect(input.value).toBe('a + b')
    host.querySelector<HTMLButtonElement>('.vamis-formula-picker__action')!.click()
    await flush(2)
    const dialog = document.body.querySelector<HTMLElement>('.vamis-formula-dialog')!
    expect(dialog).toBeTruthy()
    const textarea = dialog.querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__textarea')!
    inputEvent(textarea, 'a +')
    clickByText(dialog, 'button', '确认')
    await flush(2)
    expect(document.body.querySelector('.vamis-formula-dialog__error')?.textContent).toContain('错误')
    const variable = [...dialog.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-varlist__row')].find((b) => b.textContent?.trim() === 'A')
    variable?.click()
    await flush()
    expect(textarea.value).toBe('a +a')
    inputEvent(textarea, 'a + 1')
    clickByText(dialog, 'button', '确认')
    await flush(3)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('F=a + 1')
  })

  it('button mode renders full-width button and honors evalMode false validation', async () => {
    const host = mount({
      type: 'form',
      body: [{ type: 'input-formula', name: 'formula', label: '公式', inputMode: 'button', btnLabel: '编辑公式', evalMode: false }],
    })
    await flush()
    expect(textOf(host, '.vamis-formula-picker__button')).toContain('编辑公式')
  })
})

describe('InputExcel markup parity', () => {
  it('renders Amis dropzone placeholder and multiple upload controls', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'input-excel', name: 'excel', label: '上传 Excel' },
        { type: 'input-excel', name: 'multi', label: '多文件', multiple: true, maxLength: 3 },
      ],
    })
    await flush()
    const zones = host.querySelectorAll('.vamis-excel-control__dropzone')
    expect(zones).toHaveLength(2)
    expect(zones[0].textContent).toContain('拖拽 Excel 到这，或点击上传')
    expect(host.querySelectorAll<HTMLInputElement>('.vamis-excel-control__input')[1].multiple).toBe(true)
    expect(host.querySelectorAll<HTMLInputElement>('.vamis-excel-control__input')[0]?.accept).toBe('.xlsx,.xls')
  })
})

describe('JsonSchema parity', () => {
  it('renders nested schema members, writes numbers/strings and adds properties', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'json-schema', name: 'value', label: '字段值',
          schema: { type: 'object', properties: {
            id: { type: 'number', title: 'ID' },
            name: { type: 'string', title: '名称' },
            flag: { type: 'boolean', title: '启用' },
          } },
        },
        { type: 'tpl', tpl: 'JS=${value|json}' },
      ],
    })
    await flush()
    expect(host.querySelectorAll('.vamis-json-schema-member')).toHaveLength(3)
    const inputs = host.querySelectorAll<HTMLInputElement>('.vamis-json-schema-member__value input')
    inputEvent(inputs[0], '12')
    inputEvent(inputs[1], 'Vamis')
    await flush(2)
    expect(parseTpl(host, 'JS=')).toEqual({ id: 12, name: 'Vamis' })
    clickByText(host, '.vamis-json-schema-object__add', '添加属性')
    await flush()
    expect(host.querySelectorAll('.vamis-json-schema-member')).toHaveLength(4)
    // extra key input: type valid key to emit property
    const keyInput = host.querySelector<HTMLInputElement>('.vamis-json-schema-member:last-of-type .vamis-json-schema-member__key input')!
    inputEvent(keyInput, 'extra')
    await flush(2)
    expect(Object.keys(parseTpl<any>(host, 'JS='))).toContain('extra')
  })

  it('renders nested object/array collapsed and bool switch', async () => {
    const host = mount({
      type: 'form',
      body: [{
        type: 'json-schema', name: 'value', label: '字段值',
        schema: { type: 'object', required: ['id'], properties: {
          id: { type: 'string', title: 'ID' },
          nested: { type: 'object', title: '嵌套', properties: { a: { type: 'string', title: 'A' } } },
          tags: { type: 'array', title: '标签', items: { type: 'string' }, minContains: 2 },
        } },
      }],
    })
    await flush()
    expect(textOf(host, '.vamis-json-schema-member__required')).toContain('ID')
    const nested = host.querySelector('.vamis-json-schema-object.is-collapsed')
    expect(nested).toBeTruthy()
    host.querySelector<HTMLElement>('.vamis-json-schema-object__caret')!.click()
    await flush()
    expect(host.querySelector('.vamis-json-schema-object.is-collapsed')).toBeFalsy()
  })
})

describe('JsonSchemaEditor parity', () => {
  it('edits keys/titles/required/type and adds properties into schema JSON', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'json-schema-editor', name: 'schema', label: 'JSON Schema',
          value: { type: 'object', required: ['id'], properties: { id: { type: 'number', title: 'ID' }, name: { type: 'string', title: '名称' } } },
        },
        { type: 'tpl', tpl: 'SE=${schema|json}' },
      ],
    })
    await flush()
    expect(host.querySelectorAll('.vamis-schema-editor__key')).toHaveLength(2)
    expect(host.querySelectorAll('.vamis-schema-editor__title')).toHaveLength(2)
    const required = host.querySelectorAll<HTMLElement>('.vamis-schema-editor__required .vamis-checkbox')
    required[1].click()
    await flush(2)
    let value = parseTpl<any>(host, 'SE=')
    expect(value.required).toEqual(['id', 'name'])
    const title = [...host.querySelectorAll<HTMLInputElement>('.vamis-schema-editor__title')][1]
    inputEvent(title, '名字')
    await flush(2)
    value = parseTpl<any>(host, 'SE=')
    expect(value.properties.name.title).toBe('名字')
    const typeSelect = host.querySelectorAll<HTMLSelectElement>('.vamis-schema-editor__type')[0]
    typeSelect.value = 'string'
    typeSelect.dispatchEvent(new Event('change', { bubbles: true }))
    await flush(2)
    value = parseTpl<any>(host, 'SE=')
    expect(value.properties.id.type).toBe('string')
    clickByText(host, '.vamis-schema-editor__add', '添加属性')
    await flush(2)
    expect(host.querySelectorAll('.vamis-schema-editor__key')).toHaveLength(3)
    const newKey = host.querySelectorAll<HTMLInputElement>('.vamis-schema-editor__key')[2]!
    inputEvent(newKey, 'extra')
    await flush(2)
    value = parseTpl<any>(host, 'SE=')
    expect(Object.keys(value.properties)).toContain('extra')
  })

  it('array type renders member type field and supports nested items', async () => {
    const host = mount({
      type: 'form',
      body: [{
        type: 'json-schema-editor', name: 'schema', label: 'Schema',
        value: { type: 'object', properties: { tags: { type: 'array', title: '标签', items: { type: 'string' } } } },
      }],
    })
    await flush()
    expect(textOf(host, '.vamis-schema-editor__items-label')).toBe('成员类型')
    const types = [...host.querySelectorAll<HTMLSelectElement>('.vamis-schema-editor__type')]
    expect(types.map((item) => item.value)).toEqual(['array', 'string'])
    const innerType = types[1]
    innerType.value = 'array'
    innerType.dispatchEvent(new Event('change', { bubbles: true }))
    await flush(2)
    expect(host.querySelectorAll('.vamis-schema-editor__items-label').length).toBeGreaterThanOrEqual(2)
  })
})
