import { describe, expect, it } from 'vitest'
import {
  formatCustomStyle,
  formatStyle,
  hasCustomStyleExpression,
  inheritValueMap,
  isStyleExpression,
  setThemeClassName,
  themeStateWeights,
  valueMap,
  type CustomStyleClassName,
} from '../src/custom-style'

// 用例直接对应 Amis 6.13.0 packages/amis-core/__tests__/utils/styleHelper.test.ts
const customStyleCases: Array<[any, string]> = [
  [
    { root: { color: 'red' } },
    '\n.wrapperCustomStyle-test {\n  color: red;\n}',
  ],
  [
    { root: { a: { color: 'blue' } } },
    '\n.wrapperCustomStyle-test a {\n  color: blue;\n}',
  ],
  [
    { root: { 'a,i': { color: 'blue' } } },
    '\n.wrapperCustomStyle-test a,.wrapperCustomStyle-test i {\n  color: blue;\n}',
  ],
  [
    { root: { 'a,i': { span: { color: 'blue' } } } },
    '\n.wrapperCustomStyle-test a span,.wrapperCustomStyle-test i span {\n  color: blue;\n}',
  ],
  [
    { root: { 'a,i': { 'span,.custom': { color: 'blue' } } } },
    '\n.wrapperCustomStyle-test a span,.wrapperCustomStyle-test i span,.wrapperCustomStyle-test a .custom,.wrapperCustomStyle-test i .custom {\n  color: blue;\n}',
  ],
  [
    { '.cxd-Table': { 'td,th': { color: 'red' } } },
    '\n.wrapperCustomStyle-test .cxd-Table td,.wrapperCustomStyle-test .cxd-Table th {\n  color: red;\n}',
  ],
]

describe('formatCustomStyle (wrapperCustomStyle)', () => {
  it.each(customStyleCases)('formats nested selectors like Amis', (customStyle, expected) => {
    const { content, id, index } = formatCustomStyle({ customStyle, id: 'test' })
    expect(content).toBe(expected)
    expect(id).toBe('test')
    expect(index).toBe('')
  })

  it('strips the u: prefix, applies customStyleClassPrefix and expression index', () => {
    const { content, id, index } = formatCustomStyle({
      customStyle: { root: { color: '${color}' } },
      id: 'u:row1',
      data: { color: 'red', index: 3 },
      cssHasExpression: true,
      customStyleClassPrefix: '.dark',
    })
    expect(id).toBe('row1')
    expect(index).toBe('-3')
    expect(content).toBe('\n.dark .wrapperCustomStyle-row1-3 {\n  color: red;\n}')
  })

  it('resolves expressions and strips quotes like Amis', () => {
    const { content } = formatCustomStyle({
      customStyle: { '.item': { color: '${color}', border: '1px solid red' } },
      id: 'x',
      data: { color: 'rgb(1, 2, 3)' },
    })
    expect(content).toBe(
      "\n.wrapperCustomStyle-x .item {\n  color: rgb(1, 2, 3);\n  border: 1px solid red;\n}",
    )
  })

  it('handles flat top-level properties and empty styles', () => {
    expect(formatCustomStyle({ customStyle: { color: 'red' }, id: 'flat' }).content).toBe(
      '\n.wrapperCustomStyle-flat {\n  color: red\n}',
    )
    expect(formatCustomStyle({ customStyle: {}, id: 'empty' }).content).toBe('')
  })
})

const baseClasses: CustomStyleClassName[] = [{ key: 'baseControlClassName' }]

describe('formatStyle (themeCss)', () => {
  it('maps themeCss class keys to classes and CSS declarations', () => {
    const { value, origin } = formatStyle(
      {
        baseControlClassName: {
          'font:default': { color: 'red', fontSize: '14px', fontWeight: 700 },
          'padding-and-margin:default': { marginTop: '4px', paddingLeft: '8px' },
          'background:default': '#fff',
          '--local-var': '2px',
        },
      },
      baseClasses,
      'u:abc',
    )
    // Amis formatStyle 模板固定拼 `${parent} .${cx} ${inner}{`：parent 为空时首字符是空格。
    expect(value).toBe(
      [
        ' .baseControlClassName-abc {',
        '  color: red;',
        '  font-size: 14px;',
        '  font-weight: 700;',
        '  margin-top: 4px;',
        '  padding-left: 8px;',
        '  background: #fff;',
        '  --local-var: 2px;',
        '}',
      ].join('\n'),
    )
    expect(origin).toHaveLength(1)
    expect(origin[0].className).toBe('baseControlClassName-abc')
  })

  it('emits hover / active / focused / disabled status rules with pseudo selectors', () => {
    const { value } = formatStyle(
      {
        baseControlClassName: {
          color: 'red',
          'color:hover': 'blue',
          'color:active': 'green',
          'color:focused': 'orange',
          'color:disabled': 'gray',
        },
      },
      baseClasses,
      'id',
    )
    expect(value).toContain('.baseControlClassName-id {\n  color: red;\n}')
    expect(value).toContain('.baseControlClassName-id:hover {\n  color: blue;\n}')
    expect(value).toContain('.baseControlClassName-id:hover:active {\n  color: green;\n}')
    expect(value).toContain('.baseControlClassName-id {\n  color: orange;\n}')
    expect(value).toContain('.baseControlClassName-id {\n  color: gray;\n}')
  })

  it('applies classNames weights: important / parent / pre / suf / inner', () => {
    const { value } = formatStyle(
      {
        titleControlClassName: {
          color: 'red',
          'color:hover': 'blue',
        },
      },
      [
        {
          key: 'titleControlClassName',
          weights: {
            default: { parent: '.wrap', suf: '.is-active', inner: '> button', important: true },
            hover: { parent: '.wrap', suf: '.is-active', inner: '> button', important: true },
          },
        },
      ],
      'u:x',
    )
    expect(value).toBe(
      [
        '.wrap .titleControlClassName-x.is-active > button{',
        '  color: red !important;',
        '}',
        '.wrap .titleControlClassName-x.is-active:hover > button{',
        '  color: blue !important;',
        '}',
      ].join('\n'),
    )
  })

  it('handles radius, iconSize, nested background object and defaultData inherit', () => {
    const defaultData = { default: { body: { 'bg-color': 'white', border: { color: 'black' } } } }
    const { value } = formatStyle(
      {
        baseControlClassName: {
          'radius:default': {
            'top-left-border-radius': '4px',
            'top-right-border-radius': '4px',
          },
          'iconSize:default': '16px',
          'background:default': 'white',
          'background:hover': 'inherit',
          'font:default': { color: 'black' },
          'font:active': { color: 'inherit' },
        },
      },
      baseClasses,
      'u:id',
      defaultData,
    )
    expect(value).toContain('border-radius: 4px 4px 0 0;')
    expect(value).toContain('width: 16px;')
    expect(value).toContain('height: 16px;')
    expect(value).toContain('font-size: 16px;')
    expect(value).toContain('.baseControlClassName-id:hover {\n  background: white;\n}')
    expect(value).toContain('.baseControlClassName-id:hover:active {\n  color: black;\n}')
  })

  it('resolves expressions and adds data.index suffix only when themeCss has expressions', () => {
    const expr = formatStyle(
      {
        baseControlClassName: {
          'font:default': { color: '${color}' },
        },
      },
      baseClasses,
      'id',
      undefined,
      { color: 'red', index: 2 },
    )
    expect(expr.value).toBe(' .baseControlClassName-id-2 {\n  color: red;\n}')

    const plain = formatStyle(
      {
        baseControlClassName: {
          'font:default': { color: 'red' },
        },
      },
      baseClasses,
      'id',
      undefined,
      { color: 'blue', index: 2 },
    )
    expect(plain.value).toBe(' .baseControlClassName-id {\n  color: red;\n}')
  })

  it('skips null/undefined values and unknown classNames', () => {
    expect(
      formatStyle(
        { baseControlClassName: { color: null, background: undefined } },
        baseClasses,
        'id',
      ).value,
    ).toBe('')
    expect(formatStyle({ other: { color: 'red' } }, baseClasses, 'id').value).toBe('')
    expect(formatStyle(null, baseClasses, 'id')).toEqual({ value: '', origin: [] })
  })

  it('keeps Amis valueMap / inheritValueMap aliases', () => {
    expect(valueMap.marginTop).toBe('margin-top')
    expect(valueMap.fontSize).toBe('font-size')
    expect(inheritValueMap.background).toBe('bg-color')
    expect(inheritValueMap.radius).toBe('border')
  })
})

describe('hasCustomStyleExpression / isStyleExpression', () => {
  it('detects unescaped ${...} expressions only', () => {
    expect(isStyleExpression('${color}')).toBe(true)
    expect(isStyleExpression('1px solid ${border}')).toBe(true)
    expect(isStyleExpression('\\${color}')).toBe(false)
    expect(isStyleExpression('red')).toBe(false)
    expect(isStyleExpression(12)).toBe(false)
  })

  it('detects expressions inside nested themeCss / wrapperCustomStyle', () => {
    expect(hasCustomStyleExpression({ base: { color: 'red' } })).toBe(false)
    expect(hasCustomStyleExpression({ base: { 'font:default': { color: '${c}' } } })).toBe(true)
    expect(hasCustomStyleExpression({ root: { color: '${c}' } })).toBe(true)
    expect(hasCustomStyleExpression({ root: { color: 'red' } })).toBe(false)
    expect(hasCustomStyleExpression(null)).toBe(false)
  })
})

describe('setThemeClassName', () => {
  it('returns the class only when themeCss defines the key and id exists', () => {
    const themeCss = { baseControlClassName: { color: 'red' }, titleControlClassName: { color: 'blue' } }
    expect(setThemeClassName({ name: 'baseControlClassName', id: 'u:abc', themeCss })).toBe(
      'baseControlClassName-abc',
    )
    expect(setThemeClassName({ name: 'missingControlClassName', id: 'abc', themeCss })).toBe('')
    expect(setThemeClassName({ name: 'baseControlClassName', id: undefined, themeCss })).toBe('')
    expect(setThemeClassName({ name: 'baseControlClassName', id: 'abc', themeCss: undefined })).toBe('')
  })

  it('supports name arrays, extra suffix and expression index', () => {
    const themeCss = { a: { color: '${c}' }, b: { color: 'blue' } }
    expect(
      setThemeClassName({
        name: ['a', 'b', 'missing'],
        id: 'row',
        themeCss,
        extra: 'item',
        data: { c: 'red', index: 4 },
      }),
    ).toBe('a-row-item-4 b-row-item-4')
    expect(
      setThemeClassName({
        name: 'b',
        id: 'row',
        themeCss,
        data: { c: 'red', index: 4 },
      }),
    ).toBe('b-row-4')
  })

  it('always emits wrapperCustomStyle when themeCss arg is truthy', () => {
    expect(
      setThemeClassName({ name: 'wrapperCustomStyle', id: 'u:id', themeCss: { root: {} }, extra: 'item' }),
    ).toBe('wrapperCustomStyle-id-item')
  })
})


describe('themeStateWeights multi-state selectors (ED-NP1-13 / ED-NP1-18)', () => {
  it('emits distinct default/hover/active/focused/disabled selectors with element suffix and important states', () => {
    const weights = themeStateWeights({ suf: '.vamis-page__body', defaultImportant: false })
    expect(weights.default).toEqual({ suf: '.vamis-page__body' })
    const { value } = formatStyle(
      {
        bodyControlClassName: {
          'background:default': '#111111',
          'background:hover': '#22c55e',
          'background:active': '#ff0000',
          'background:focused': '#0000ff',
          'background:disabled': '#999999',
          'boxShadow:default': '0px 8px 16px 0px rgba(0, 0, 0, 0.15)',
        },
      },
      [{ key: 'bodyControlClassName', weights }],
      'u:body1',
    )
    expect(value).toContain(' .bodyControlClassName-body1.vamis-page__body {')
    expect(value).toContain('background: #111111;')
    expect(value).toContain(' .bodyControlClassName-body1.vamis-page__body:hover {')
    expect(value).toContain(' .bodyControlClassName-body1.vamis-page__body:hover:active {')
    expect(value).toContain(' .bodyControlClassName-body1.vamis-page__body:focus-within {')
    expect(value).toContain(' .bodyControlClassName-body1.vamis-page__body.is-disabled {')
    expect(value).toContain('box-shadow: 0px 8px 16px 0px rgba(0, 0, 0, 0.15);')
    const selectors = value
      .split('}')
      .map((block) => block.split('{')[0]?.trim())
      .filter(Boolean)
    expect(new Set(selectors).size).toBe(selectors.length)
  })

  it('supports parent-scoped focused/disabled selectors for input wrappers', () => {
    const weights = themeStateWeights({
      defaultImportant: true,
      focusedParent: '.vamis-text-control.is-focused',
      disabledParent: '.vamis-text-control.is-disabled',
    })
    const { value } = formatStyle(
      {
        inputControlClassName: {
          'background:default': '#fff',
          'background:focused': '#eef',
          'background:disabled': '#eee',
        },
      },
      [{ key: 'inputControlClassName', weights }],
      'u:i1',
    )
    expect(value).toContain(' .inputControlClassName-i1 {')
    expect(value).toContain('.vamis-text-control.is-focused .inputControlClassName-i1 {')
    expect(value).toContain('.vamis-text-control.is-disabled .inputControlClassName-i1 {')
  })
})
