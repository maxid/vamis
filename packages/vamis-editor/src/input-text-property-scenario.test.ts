import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import { resolveEditorProperties } from './property-contract'

describe('P-IT InputText property scenario filtering', () => {
  it('scopes revealPassword to input-password without polluting input-text or other aliases and keeps generic fields in password', () => {
    expect(makeTranslator('zh-CN')('InputText.property.placeholder')).toBe('InputText.property.placeholder')

    const text = resolveEditorProperties({ type: 'input-text' })
    expect(text.source).toBe('contract')
    expect(text.canonicalType).toBe('input-text')
    expect(text.diagnostics).toEqual([])
    const textNames = text.properties.map((p) => p.name)
    expect(textNames).not.toContain('revealPassword')
    expect(textNames).toHaveLength(29)
    for (const name of ['readOnly', 'placeholder', 'clearable', 'maxLength', 'borderMode', 'options', 'transform', 'loadingConfig']) {
      expect(textNames, `text has ${name}`).toContain(name)
    }

    const password = resolveEditorProperties({ type: 'input-password' })
    expect(password.source).toBe('contract')
    const passwordProps = password.properties
    const reveal = passwordProps.find((p) => p.name === 'revealPassword')
    expect(reveal).toBeTruthy()
    expect(reveal?.types).toEqual(['input-password'])
    expect(passwordProps).toHaveLength(30)
    for (const name of ['readOnly', 'placeholder', 'clearable', 'maxLength', 'minLength', 'borderMode', 'showCounter', 'trimContents']) {
      expect(passwordProps.map((p) => p.name), `password keeps ${name}`).toContain(name)
    }

    const email = resolveEditorProperties({ type: 'input-email' })
    expect(email.properties.map((p) => p.name)).not.toContain('revealPassword')

    expect(makeTranslator('zh-CN')('InputText.property.placeholder')).toBe('占位提示')
    expect(makeTranslator('en-US')('InputText.property.revealPassword')).toBe('Password reveal toggle')
  })
})
