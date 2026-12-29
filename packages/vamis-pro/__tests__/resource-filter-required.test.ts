import { describe, expect, it } from 'vitest'
import { compileProFields } from '../src/resource/fields'

describe('compileProFields filter 模式不继承编辑态 required', () => {
  it('required: true 字段在编辑表单必填，但在筛选表单不带 required', () => {
    const fields = [{ name: 'title', label: '名称', type: 'input-text', required: true }]
    const filterItem = compileProFields(fields, 'filter')[0]
    const createItem = compileProFields(fields, 'create')[0]
    expect(filterItem).toEqual({ type: 'input-text', name: 'title', label: '名称' })
    expect('required' in filterItem).toBe(false)
    expect(createItem.required).toBe(true)
  })
})
