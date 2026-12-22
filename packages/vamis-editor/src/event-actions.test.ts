import { describe, expect, it } from 'vitest'
import {
  actionLabel,
  actionOptionFor,
  changeActionType,
  cloneOnEvent,
  createAction,
  eventsForType,
  getActionValue,
  setActionValue,
} from './event-actions'

describe('editor event action catalog', () => {
  it('offers common events plus type specific events without duplicates', () => {
    const common = eventsForType('input-text').map((item) => item.name)
    expect(common).toEqual(expect.arrayContaining(['click', 'change', 'focus', 'blur', 'mouseenter', 'mouseleave', 'enter']))
    const form = eventsForType('form').map((item) => item.name)
    expect(form).toEqual(expect.arrayContaining(['submit', 'submitSucc', 'submitFail', 'inited', 'asyncApiFinished']))
    expect(new Set(form).size).toBe(form.length)
    const crud = eventsForType('crud').map((item) => item.name)
    expect(crud).toEqual(expect.arrayContaining(['itemClick', 'columnToggled', 'quickSaveSucc']))
  })

  it('creates actions with the documented defaults', () => {
    expect(createAction('toast')).toEqual({ actionType: 'toast', msg: '操作成功', level: 'info' })
    expect(createAction('dialog')).toMatchObject({
      actionType: 'dialog',
      dialog: { title: '对话框', body: { type: 'tpl', tpl: '内容' }, size: 'md' },
    })
    expect(createAction('drawer')).toMatchObject({ actionType: 'drawer', drawer: { title: '抽屉' } })
    expect(createAction('setValue')).toMatchObject({ actionType: 'setValue', value: {} })
    expect(createAction('unknown-action')).toEqual({ actionType: 'unknown-action' })
    expect(actionOptionFor('toast')?.label).toBe('轻提示')
    expect(actionLabel('custom')).toBe('自定义脚本')
  })

  it('reads and writes nested action fields and removes empty groups', () => {
    const action = createAction('dialog')
    expect(getActionValue(action, 'dialog.title')).toBe('对话框')
    const withTitle = setActionValue(action, 'dialog.title', '确认')
    expect(getActionValue(withTitle, 'dialog.title')).toBe('确认')
    expect(getActionValue(action, 'dialog.title')).toBe('对话框')
    const cleared = setActionValue(withTitle, 'dialog.title', undefined)
    expect(getActionValue(cleared, 'dialog.title')).toBeUndefined()
    expect(cleared.dialog).toBeDefined()
    const clearedBody = setActionValue(cleared, 'dialog.body', undefined)
    const clearedSize = setActionValue(clearedBody, 'dialog.size', undefined)
    expect(clearedSize.dialog).toBeUndefined()
  })

  it('switches action type while keeping common fields', () => {
    const action = { ...createAction('toast'), expression: '${status === 1}', confirmText: '继续？', componentId: 'form-1' }
    const next = changeActionType(action, 'reload')
    expect(next).toMatchObject({ actionType: 'reload', expression: '${status === 1}', confirmText: '继续？', componentId: 'form-1' })
    expect(next.msg).toBeUndefined()
    expect(next.level).toBeUndefined()
  })

  it('deep clones onEvent values before mutation', () => {
    const source = { click: { actions: [{ actionType: 'toast', msg: 'a' }], debounce: { wait: 100 } } }
    const cloned = cloneOnEvent(source)
    expect(cloned).toEqual(source)
    cloned.click.actions[0].msg = 'b'
    expect(source.click.actions[0].msg).toBe('a')
    expect(cloneOnEvent(undefined)).toEqual({})
  })
})
