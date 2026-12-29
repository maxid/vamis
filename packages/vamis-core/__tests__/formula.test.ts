import { describe, expect, it } from 'vitest'
import { evalExpression, evalTemplate, filterTpl, isVisible, resolveValue } from '../src/formula'

describe('D2 template string main path', () => {
  it('leaves plain text unchanged', () => {
    expect(filterTpl('Hello World!', {})).toBe('Hello World!')
  })

  it('interpolates ${text} from the data domain', () => {
    expect(filterTpl('Hello ${text}', { text: 'World!' })).toBe('Hello World!')
    expect(filterTpl('Hello ${text}', {})).toBe('Hello ')
  })

  it('maps whole-string $title like Amis tokenize', () => {
    expect(filterTpl('$title', { title: 'Test Page Component' })).toBe('Test Page Component')
    expect(resolveValue('$title', { title: 'Test Page Component' })).toBe('Test Page Component')
    expect(filterTpl('$title', {})).toBe('$title')
  })

  it('resolves $name tokens embedded in API-like strings', () => {
    expect(filterTpl('/api/mock2/tree/search?term=$term', { term: 'node-1' })).toBe(
      '/api/mock2/tree/search?term=node-1',
    )
  })

  it('evaluates a ternary inside ${}', () => {
    expect(filterTpl("${xxx == 1 ? 'One' : 'Others'}", { xxx: 1 })).toBe('One')
    expect(filterTpl("${xxx == 1 ? 'One' : 'Others'}", { xxx: 0 })).toBe('Others')
  })

  it('reads ${xxx} from the domain, not ${data.xxx}', () => {
    expect(filterTpl("${xxx === 'a'}", { xxx: 'a' })).toBe('true')
    expect(filterTpl("${data.xxx === 'a'}", { xxx: 'a' })).not.toBe('true')
  })

  it('matches Amis Tpl: static tags stay, interpolations default to |html', () => {
    const plain = evalTemplate('<h1>Hello</h1> <span>${text}</span>', { text: 'World!' }, { asHtml: true })
    expect(plain.html).toBe('<h1>Hello</h1> <span>World!</span>')
    const escaped = evalTemplate(
      '<h1>Hello</h1> <span>${text}</span>',
      { text: '<b>World!</b>' },
      { asHtml: true },
    )
    expect(escaped.html).toBe('<h1>Hello</h1> <span>&lt;b&gt;World!&lt;&#x2F;b&gt;</span>')
  })

  it('lets |raw keep markup inside asHtml', () => {
    const result = evalTemplate(
      '<h1>Hello</h1> <span>${text|raw}</span>',
      { text: '<b>World!</b>' },
      { asHtml: true },
    )
    expect(result.html).toBe('<h1>Hello</h1> <span><b>World!</b></span>')
  })
})

describe('D2 evalTemplate', () => {
  it('keeps interpolations as text unless |raw', () => {
    const result = evalTemplate('你好，${name}', { name: '<b>Ada</b>' })
    expect(result.text).toBe('你好，<b>Ada</b>')
    expect(result.html).toBeUndefined()
    expect(result.usedFilters).not.toContain('raw')
  })

  it('exposes html when |raw is used', () => {
    const result = evalTemplate('你好，${name|raw}', { name: '<b>Ada</b>' })
    expect(result.html).toBe('你好，<b>Ada</b>')
    expect(result.usedFilters).toContain('raw')
  })

  it('escapes other interpolations when mixed with |raw', () => {
    const result = evalTemplate('${plain} ${html|raw}', { plain: '<x>', html: '<b>ok</b>' })
    expect(result.html).toBe('&lt;x&gt; <b>ok</b>')
  })
})

describe('D2 runtime filters', () => {
  it('|json stringifies objects', () => {
    expect(filterTpl('${obj|json}', { obj: { a: 1 } })).toBe('{"a":1}')
  })

  it('|json formats only when tabSize is provided', () => {
    const data = { obj: { a: 1, nested: { b: 2 } } }
    expect(filterTpl('${obj|json}', data)).toBe('{"a":1,"nested":{"b":2}}')
    expect(filterTpl('${obj|json:2}', data)).toBe('{\n  "a": 1,\n  "nested": {\n    "b": 2\n  }\n}')
  })

  it('|json does not turn undefined into null', () => {
    expect(filterTpl('${v|json}', {})).toBe('')
    expect(filterTpl('${event.data.value|json}', { event: { data: {} } })).toBe('')
    expect(filterTpl('${event.data.value|json}', { event: { data: { value: undefined } } })).toBe('')
    expect(filterTpl('${event.data.value|json}', { event: { data: { value: null } } })).toBe('null')
    expect(filterTpl('${event.data.value|json}', { event: { data: { value: '' } } })).toBe('""')
  })

  it('|date formats with a dayjs pattern', () => {
    expect(filterTpl("${d|date:'YYYY/MM/DD':'YYYY-MM-DD'}", { d: '2021-06-15' })).toBe('2021/06/15')
  })

  it('|datetime formats a datetime string', () => {
    expect(filterTpl("${t|datetime:'YYYY-MM-DD HH:mm'}", { t: '2021-01-01 15:04:05' })).toBe(
      '2021-01-01 15:04',
    )
  })

  it('|number adds thousands separators', () => {
    expect(filterTpl('${n|number}', { n: 1234567.89 })).toBe('1,234,567.89')
  })

  it('|percent multiplies by 100', () => {
    expect(filterTpl('${n|percent}', { n: 0.12 })).toBe('12%')
    expect(filterTpl('${n|percent:2}', { n: 0.1234 })).toBe('12.34%')
  })

  it('|truncate shortens long text', () => {
    expect(filterTpl('${s|truncate:5}', { s: 'hello world' })).toBe('hello...')
  })

  it('|default still fills empty values', () => {
    expect(filterTpl("${age|default:'-'}", {})).toBe('-')
  })

  it('|pick extracts a field from objects or arrays', () => {
    expect(filterTpl('${item|pick:label}', { item: { label: 'Option A', value: 'a' } })).toBe('Option A')
    expect(filterTpl('${items|pick:label}', { items: [{ label: 'A' }, { label: 'B' }] })).toBe('A,B')
    expect(filterTpl('${items|first|pick:label}', { items: [{ label: 'Option A' }, { label: 'Option B' }] })).toBe(
      'Option A',
    )
  })

  it('|sum adds array numbers, optionally by field', () => {
    expect(filterTpl('${rows|pick:version|sum}', { rows: [{ version: 4.0 }, { version: 1.7 }, { version: 522.1 }] })).toBe(
      '527.8',
    )
    expect(filterTpl('${rows|sum:version}', { rows: [{ version: '1.5' }, { version: 2 }] })).toBe('3.5')
    expect(filterTpl('${n|sum}', { n: 8 })).toBe('8')
  })

  it('evaluates table rowClassNameExpr ternary', () => {
    expect(filterTpl("${id % 2 ? 'bg-success' : 'bg-blue-50'}", { id: 1 })).toBe('bg-success')
    expect(filterTpl("${id % 2 ? 'bg-success' : 'bg-blue-50'}", { id: 2 })).toBe('bg-blue-50')
  })
})

describe('D2 expression main path', () => {
  it('reads members, index expressions and computed keys', () => {
    const data = { a: 1, key: 'y', obj: { x: 2, y: 3 }, arr: [1, 2, 3] }
    expect(filterTpl('${a + 1}', data)).toBe('2')
    expect(filterTpl('${obj.x}', data)).toBe('2')
    expect(filterTpl("${obj['x']}", data)).toBe('2')
    expect(filterTpl('${obj[key]}', data)).toBe('3')
    expect(filterTpl('${arr[0]}', data)).toBe('1')
    expect(filterTpl('${arr[a]}', data)).toBe('2')
    expect(filterTpl('${arr[a + 1]}', data)).toBe('3')
  })

  it('reads a variable whose name contains dots via backslash escape', () => {
    expect(filterTpl('${com\\.xxx\\.xx}', { 'com.xxx.xx': 'abc' })).toBe('abc')
  })

  it('runs formula functions and single-expression arrows', () => {
    expect(filterTpl('${AVG(1, 2, 3, 4)}', {})).toBe('2.5')
    expect(filterTpl("${IF(score > 80, '优秀', '继续努力')}", { score: 81 })).toBe('优秀')
    expect(filterTpl('${ARRAYMAP(arr, item => item * 2)}', { arr: [1, 2, 3] })).toBe('2,4,6')
  })
})

describe('evalExpression visibleOn', () => {
  it('treats missing fields as undefined without typeof', () => {
    expect(evalExpression('${id !== undefined}', {})).toBe(false)
    expect(evalExpression('${id !== undefined}', { id: 1 })).toBe(true)
  })

  it('can switch odd/even cards with index modulo', () => {
    expect(evalExpression('index % 2 === 0', { index: 0 })).toBe(true)
    expect(evalExpression('index % 2 === 0', { index: 1 })).toBe(false)
    expect(evalExpression('index % 2 === 1', { index: 1 })).toBe(true)
    expect(filterTpl("${index % 2 === 0 ? 'h-stretch' : 'cover'}", { index: 0 })).toBe('h-stretch')
    expect(filterTpl("${index % 2 === 0 ? 'h-stretch' : 'cover'}", { index: 1 })).toBe('cover')
    expect(filterTpl("${index % 2 === 0 ? imageHeight : ''}", { index: 0, imageHeight: '200px' })).toBe(
      '200px',
    )
    expect(filterTpl("${index % 2 === 0 ? imageHeight : ''}", { index: 1, imageHeight: '200px' })).toBe('')
  })

  it('hides SchemaNode by hidden / visible / hiddenOn', () => {
    expect(isVisible({ hidden: true }, {})).toBe(false)
    expect(isVisible({ visible: false }, {})).toBe(false)
    expect(isVisible({ hiddenOn: '${number > 1}' }, { number: 0 })).toBe(true)
    expect(isVisible({ hiddenOn: '${number > 1}' }, { number: 2 })).toBe(false)
  })

  it('does not parse JS typeof as a unary operator', () => {
    expect(evalExpression("${typeof id !== 'undefined'}", { id: 1 })).toBe(false)
    expect(evalExpression("typeof data.id !== 'undefined'", { id: 1 })).toBe(false)
  })

  it('supports Amis bare data.xxx expressions while ${data.xxx} keeps formula domain semantics', () => {
    expect(evalExpression('data.excel', { excel: [{ name: 'a' }] })).toBe(true)
    expect(evalExpression('data.excel', {})).toBe(false)
    expect(evalExpression('data.count > 1', { count: 2 })).toBe(true)
    expect(isVisible({ visibleOn: 'data.excel' }, { excel: [] })).toBe(true)
    expect(evalExpression('this.count > 1', { count: 2 })).toBe(true)
  })

  it('unescapes \\${xxx} to literal ${xxx} like Amis data mapping', () => {
    expect(resolveValue('\\${rick}', { rick: 'nope' })).toBe('${rick}')
    expect(resolveValue('hello \\${rick}', {})).toBe('hello ${rick}')
  })
})
