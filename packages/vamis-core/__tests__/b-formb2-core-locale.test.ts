import { describe, expect, it } from 'vitest'
import { makeTranslator } from '../src/locale'

describe('B-FormB2 core runtime locale pack self-containment', () => {
  it('provides Signature/FormulaEditor/Condition.formula_placeholder/Combo.add in core zh-CN and en-US without SFC-mounted pack registration', () => {
    const zh = makeTranslator('zh-CN')
    const en = makeTranslator('en-US')

    expect(zh('Signature.confirm')).toBe('确认')
    expect(en('Signature.confirm')).toBe('confirm')
    expect(en('Signature.clear')).toBe('clear')
    expect(en('Signature.undo')).toBe('undo')
    expect(en('Signature.cancel')).toBe('cancel')
    expect(en('Signature.embedLabel')).toBe('Click to sign')
    expect(en('Signature.embedUpdateLabel')).toBe('Update to sign')

    expect(zh('FormulaEditor.btnLabel')).toBe('公式编辑')
    expect(en('FormulaEditor.btnLabel')).toBe('Formula Edit')
    expect(en('FormulaEditor.variable')).toBe('Variable')
    expect(zh('FormulaEditor.invalidData', { err: 'E1' })).toContain('E1')
    expect(en('FormulaEditor.invalidData', { err: 'E1' })).toBe('invalid data, position or reason is E1')

    expect(zh('Condition.formula_placeholder')).toBe('请输入公式')
    expect(en('Condition.formula_placeholder')).toBe('Please enter a formula')
    expect(zh('Combo.add')).toBe('新增')
    expect(en('Combo.add')).toBe('Add')
    expect(en('Dialog.close')).toBe('Close')
    expect(en('SubForm.add')).toBe('New')
  })
})
