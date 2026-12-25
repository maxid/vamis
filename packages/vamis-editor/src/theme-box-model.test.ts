import { describe, expect, it } from 'vitest'
import { formatStyle, type CustomStyleClassName } from '@maxid-open/vamis-core'
import {
  buildBorderField,
  buildRadiusField,
  buildSpacingField,
  pxValue,
  readBorderModel,
  readRadiusModel,
  setSpacingValue,
  type BorderModel,
  type RadiusValues,
  type SpacingModel,
} from './theme-box-model'
import { buildThemeFieldPatch } from './theme-css-keys'

describe('theme box model pure builders (ED-NP1-16)', () => {
  it('normalizes px strings including numeric 0 to truthy 0px', () => {
    expect(pxValue(0)).toBe('0px')
    expect(pxValue('0')).toBe('0px')
    expect(pxValue('12')).toBe('12px')
    expect(pxValue('1rem')).toBe('1rem')
    expect(pxValue('')).toBeUndefined()
  })

  it('builds radius object with exact 4 corner keys and compiles via formatStyle', () => {
    const obj = buildRadiusField({
      'top-left-border-radius': '20px',
      'top-right-border-radius': '12px',
      'bottom-right-border-radius': '12px',
      'bottom-left-border-radius': '12px',
    })!
    expect(Object.keys(obj).sort()).toEqual(
      [
        'top-left-border-radius',
        'top-right-border-radius',
        'bottom-left-border-radius',
        'bottom-right-border-radius',
      ].sort(),
    )
    const css = formatStyle({ bodyControlClassName: { 'radius:default': obj } }, [{ key: 'bodyControlClassName' }], 'u:r1').value
    expect(css).toContain('border-radius: 20px 12px 12px 12px;')

    const uniform = buildRadiusField({
      'top-left-border-radius': '12',
      'top-right-border-radius': '12',
      'bottom-right-border-radius': '12',
      'bottom-left-border-radius': '12',
    })!
    expect(uniform['top-left-border-radius']).toBe('12px')
    expect(readRadiusModel(uniform)['top-left-border-radius']).toBe('12px')
    expect(buildRadiusField({ 'top-left-border-radius': '' } as Partial<RadiusValues>)).toBeUndefined()
  })

  it('builds border object with valueMap hyphen keys and no border wrapper', () => {
    const model: BorderModel = readBorderModel(undefined)
    model.sides.top.width = '2px'
    model.sides.top.style = 'dashed'
    model.sides.top.color = '#2468f2'
    const obj = buildBorderField(model)!
    expect(obj).toMatchObject({
      'top-border-width': '2px',
      'top-border-style': 'dashed',
      'top-border-color': '#2468f2',
      'right-border-width': '1px',
      'right-border-style': 'solid',
    })
    expect('border' in obj).toBe(false)
    const css = formatStyle({ baseControlClassName: { 'border:default': obj } }, [{ key: 'baseControlClassName' }], 'b1').value
    expect(css).toContain('border-top-width: 2px;')
    expect(css).toContain('border-top-style: dashed;')
    expect(css).toContain('border-top-color: #2468f2;')
    expect(css).not.toContain('[object Object]')
  })

  it('merges margin and padding direction keys without UI helper keys, and deletes cleanly', () => {
    let model: SpacingModel = {}
    model = setSpacingValue(model, 'padding-all', '8')
    expect(model).toEqual({
      paddingTop: '8px',
      paddingRight: '8px',
      paddingBottom: '8px',
      paddingLeft: '8px',
    })
    expect('padding' in model).toBe(false)
    model = setSpacingValue(model, 'marginTop', '6')
    const built = buildSpacingField(model)!
    expect(built).toMatchObject({ marginTop: '6px', paddingTop: '8px', paddingLeft: '8px' })
    expect('margin' in built).toBe(false)
    expect('padding' in built).toBe(false)

    const css = formatStyle(
      { headerControlClassName: { 'padding-and-margin:default': built } },
      [{ key: 'headerControlClassName' }] as CustomStyleClassName[],
      'm1',
    ).value
    expect(css).toContain('margin-top: 6px;')
    expect(css).toContain('padding-left: 8px;')

    const ctrlData = {
      themeCss: {
        headerControlClassName: {
          'padding-and-margin:default': built,
          'radius:default': buildRadiusField({
            'top-left-border-radius': '4',
            'top-right-border-radius': '4',
            'bottom-right-border-radius': '4',
            'bottom-left-border-radius': '4',
          }),
          'border:default': buildBorderField(readBorderModel(undefined)),
          'color:default': '#333333',
        },
      },
    }
    const patch = buildThemeFieldPatch(ctrlData, 'themeCss.headerControlClassName.padding-and-margin:default', undefined)
    const ctrl = patch.value as Record<string, unknown>
    expect('padding-and-margin:default' in ctrl).toBe(false)
    expect(ctrl['radius:default']).toEqual(ctrlData.themeCss.headerControlClassName['radius:default'])
    expect(ctrl['border:default']).toEqual(ctrlData.themeCss.headerControlClassName['border:default'])
    expect(ctrl['color:default']).toBe('#333333')
  })
})
