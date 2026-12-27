// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormCore full Form.vue A/B and B->A->B upgrade fidelity', () => {
  it('upgrades trackExpression, mode.row, mouseenter and itemLabelClassName style in B only with full A single-field edit fidelity', async () => {
    const initial: SchemaObject = {
      type: 'form',
      name: 'abFullForm',
      title: 'A/B 表单原标题',
      submitText: '业务提交文案',
      mode: 'horizontal',
      wrapWithPanel: true,
      api: { url: '/api/mock-save-form', method: 'post', messages: { failed: '接口自定义失败文案' } },
      initApi: { url: '/api/mock-init-form', method: 'get', mockResponse: { status: 0, msg: '', data: {} } },
      rules: [{ rule: 'valids.required', name: 'realName', message: '请填写姓名' }],
      messages: { saveSuccess: '业务自定义成功文案' },
      onValidate: 'return true;',
      body: [
        { type: 'input-text', name: 'realName', label: '姓名', required: true, placeholder: '请输入姓名' },
        { type: 'input-text', name: 'age', label: '年龄' },
      ],
      data: { nestedKeep: { list: [1, 2, 3] } },
      unknownFormField: { enabled: false, count: 0, text: '' },
      themeCss: { unknownFormRegion: { fontSize: '18px' } },
      wrapperCustomStyle: { '.keep-form-wrap': { letterSpacing: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        submit: { actions: [{ actionType: 'toast', msg: 'KEEP-FORM-SUBMIT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'form',
      initial,
      filter: {
        excludeProps: ['trackExpression'],
        excludeStyles: ['itemLabelClassName'],
        excludeEvents: ['mouseenter'],
        excludeOptionValues: { mode: ['row'] },
      },
      bEventNames: [
        'inited', 'change', 'formItemValidateSucc', 'formItemValidateError', 'validateSucc', 'validateError',
        'submit', 'submitSucc', 'submitFail', 'initApiFinished', 'asyncApiFinished',
        'click', 'mouseenter', 'mouseleave',
      ],
      bOnlyPropName: 'trackExpression',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'input', name: 'trackExpression', value: '${age > 1}', expectValue: '${age > 1}' },
      aWrite: { kind: 'input', name: 'title', value: 'A只改表单标题', expectValue: 'A只改表单标题' },
      eventTarget: (el) => {
        const form = el.querySelector('[data-editor-canvas] form.vamis-form')
        return (form?.closest('.vamis-node') as HTMLElement) || form
      },
    })
    const extended = res as unknown as {
      aStyleNames: string[]
      aAppearanceText: string
      b1StyleNames: string[]
      b2StyleNames: string[]
    }
    expect(res.fullPropNames).toHaveLength(62)
    expect(res.aPropNames).toHaveLength(61)
    expect(extended.b1StyleNames).toHaveLength(8)
    expect(extended.aStyleNames).toHaveLength(7)
    expect(extended.aStyleNames).not.toContain('itemLabelClassName')
    expect(extended.aAppearanceText).not.toContain('表单项标签样式')
    expect(extended.b2StyleNames).toEqual(extended.b1StyleNames)
    expect(res.managerB2.schema.title).toBe('A只改表单标题')
    expect(res.managerB2.schema.onValidate).toBe('return true;')
    expect(cleanNodeSourceValue(res.managerB2.schema.messages)).toEqual({ saveSuccess: '业务自定义成功文案' })
    expect(cleanNodeSourceValue(res.managerB2.schema.body)).toEqual(cleanNodeSourceValue(initial.body))
    expect(cleanNodeSourceValue(res.managerB2.schema.rules)).toEqual(cleanNodeSourceValue(initial.rules))
  }, 120000)
})
