import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  ACTION_GROUPS,
  ACTION_OPTIONS,
  actionFieldSchema,
  actionGroupTree,
  actionLabel,
  actionOptionFor,
  actionSummaryOf,
  changeActionType,
  cloneOnEvent,
  createAction,
  eventOptionFor,
  eventsForType,
  getActionValue,
  reorderActions,
  setActionValue,
  unwrapEventPanelNodes,
} from './event-actions'

describe('editor event action catalog', () => {
  it('matches Amis event labels and Vamis real emitted events per component type without fake cross-type options', () => {
    expect(eventsForType('button').map((item) => [item.name, item.label])).toEqual([
      ['click', '点击'],
      ['mouseenter', '鼠标移入'],
      ['mouseleave', '鼠标移出'],
    ])
    expect(eventsForType('button').find((item) => item.name === 'click')?.defaultShow).toBe(true)

    expect(eventsForType('input-text').map((item) => item.name)).toEqual([
      'change',
      'focus',
      'blur',
      'clear',
    ])
    expect(eventsForType('input-text').map((item) => item.label)).toEqual([
      '值变化',
      '获取焦点',
      '失去焦点',
      '清空',
    ])
    expect(eventsForType('input-password').map((item) => item.name)).toEqual([
      'change',
      'focus',
      'blur',
      'clear',
      'review',
      'encrypt',
    ])

    const form = eventsForType('form').map((item) => item.name)
    expect(form).toEqual([
      'inited',
      'change',
      'formItemValidateSucc',
      'formItemValidateError',
      'validateSucc',
      'validateError',
      'submit',
      'submitSucc',
      'submitFail',
      'initApiFinished',
      'asyncApiFinished',
      'click',
      'mouseenter',
      'mouseleave',
    ])
    expect(eventOptionFor('asyncApiFinished', 'form').label).toBe('远程请求轮询结束')

    const crud = eventsForType('crud').map((item) => item.name)
    expect(crud).toEqual([
      'selectedChange',
      'columnToggled',
      'rowClick',
      'quickSaveSucc',
      'quickSaveFail',
      'quickSaveItemSucc',
      'quickSaveItemFail',
      'click',
      'mouseenter',
      'mouseleave',
    ])
    expect(crud).not.toContain('itemClick')

    expect(eventsForType('page').map((item) => item.name)).toEqual([
      'init',
      'inited',
      'pullRefresh',
      'click',
      'mouseenter',
      'mouseleave',
    ])
    expect(new Set(eventsForType('page').map((item) => item.name)).size).toBe(6)
    expect(eventOptionFor('itemClick', 'crud').label).toBe('行点击')
  })

  it('provides 18 real actions across the five Amis action groups', () => {
    expect(ACTION_OPTIONS).toHaveLength(18)
    expect(new Set(ACTION_OPTIONS.map((item) => item.type)).size).toBe(18)
    const tree = actionGroupTree()
    expect(tree.map((item) => item.group)).toEqual(ACTION_GROUPS)
    expect(tree.every((item) => item.items.length > 0)).toBe(true)
    expect(actionLabel('toast')).toBe('消息提醒')
    expect(actionOptionFor('download')?.label).toBe('下载文件')
  })

  it('maps action fields to registered Vamis SchemaRenderer controls with runtime field keys', () => {
    for (const option of ACTION_OPTIONS) {
      for (const field of option.fields) {
        const node = actionFieldSchema(field)
        expect(['input-text', 'textarea', 'input-number', 'switch', 'select', 'button-group-select', 'event-json-field']).toContain(node.type)
        expect(node.name).toBe(field.key)
        expect(node.label).toBe(field.label)
        expect(node.mode).toBe('horizontal')
      }
    }
    expect(actionFieldSchema({ key: 'timeout', label: '持续时间(ms)', control: 'number', min: 0, suffix: 'ms' })).toMatchObject({
      type: 'input-number',
      min: 0,
      suffix: 'ms',
    })
    expect(actionOptionFor('confirmDialog')?.fields.map((f) => f.key)).toEqual(['args.msg', 'args.title'])
  })

  it('creates actions with the documented defaults and switches types while keeping common config', () => {
    expect(createAction('toast')).toEqual({
      actionType: 'toast',
      msg: '操作成功',
      level: 'info',
      args: { position: 'top-right', closeButton: true, showIcon: true },
    })
    expect(createAction('dialog')).toMatchObject({
      actionType: 'dialog',
      dialog: { title: '对话框', body: { type: 'tpl', tpl: '内容' }, size: 'md' },
    })
    expect(createAction('drawer')).toMatchObject({ actionType: 'drawer', drawer: { title: '抽屉' } })
    expect(createAction('setValue')).toMatchObject({ actionType: 'setValue', value: {} })
    expect(createAction('confirmDialog')).toEqual({ actionType: 'confirmDialog', args: { msg: '确认执行该操作？' } })
    expect(createAction('unknown-action')).toEqual({ actionType: 'unknown-action' })

    const action: SchemaObject = {
      ...createAction('toast'),
      expression: '${status === 1}',
      confirmText: '继续？',
      stopPropagation: 'stop',
      preventDefault: true,
      ignoreError: true,
      description: '备注',
      componentId: 'form-1',
    }
    const next = changeActionType(action, 'reload')
    expect(next).toMatchObject({
      actionType: 'reload',
      expression: '${status === 1}',
      confirmText: '继续？',
      stopPropagation: 'stop',
      preventDefault: true,
      ignoreError: true,
      description: '备注',
      componentId: 'form-1',
    })
    expect(next.msg).toBeUndefined()
    expect(next.level).toBeUndefined()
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

    const msgCleared = setActionValue(createAction('confirmDialog'), 'args.msg', undefined)
    expect(msgCleared.args).toBeUndefined()
  })

  it('clones onEvent and strips editor $$id metadata recursively without mutating source', () => {
    const source = {
      $$id: 'u:map',
      click: {
        $$id: 'u:evt',
        actions: [{ actionType: 'toast', msg: 'a', $$id: 'u:act', dialog: { title: 'T', $$id: 'u:d' } }],
      },
    }
    const cloned = cloneOnEvent(source)
    expect(cloned).toEqual({ click: { actions: [{ actionType: 'toast', msg: 'a', dialog: { title: 'T' } }] } })
    expect(cloneOnEvent(undefined)).toEqual({})
  })

  it('summarizes actions and reorders immutably with bounds checks', () => {
    expect(actionSummaryOf({ actionType: 'toast', msg: '保存成功' })).toBe('保存成功')
    expect(actionSummaryOf({ actionType: 'setValue', componentId: 'ipt' })).toBe('ipt')
    const list = [{ actionType: 'a' }, { actionType: 'b' }, { actionType: 'c' }]
    expect(reorderActions(list, 0, 2).map((item) => item.actionType)).toEqual(['b', 'c', 'a'])
    expect(reorderActions(list, 0, 5).map((item) => item.actionType)).toEqual(['a', 'b', 'c'])
    expect(list[0].actionType).toBe('a')
  })

  it('unwraps only pure event-editor collapse groups for the event tab body', () => {
    const unwrapped = unwrapEventPanelNodes([
      { type: 'collapse', title: '事件动作', body: [{ type: 'event-editor', name: 'onEvent', label: '事件配置' }] },
      { type: 'collapse', title: '其他组', body: [{ type: 'input-text', name: 'title' }] },
    ])
    expect(unwrapped).toHaveLength(2)
    expect(unwrapped[0]).toEqual({ type: 'event-editor', name: 'onEvent' })
    expect(unwrapped[1]).toMatchObject({ type: 'collapse', title: '其他组' })
  })
})

describe('common use actions persistence', () => {
  it('stores only user-confirmed actions sorted by use count and capped at 5', async () => {
    const { getCommonUseActions, recordCommonUseAction } = await import('./event-actions')
    const store = new Map<string, string>()
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
    expect(getCommonUseActions(storage)).toEqual([])
    recordCommonUseAction({ label: '消息提醒', value: 'toast' }, storage)
    recordCommonUseAction({ label: '发送请求', value: 'ajax' }, storage)
    recordCommonUseAction({ label: '消息提醒', value: 'toast' }, storage)
    expect(getCommonUseActions(storage).map((item) => item.value)).toEqual(['toast', 'ajax'])
    expect(getCommonUseActions(storage)[0].use).toBe(2)
    for (const t of ['setValue', 'reload', 'copy', 'url', 'link']) recordCommonUseAction({ label: t, value: t }, storage)
    expect(getCommonUseActions(storage)).toHaveLength(5)
  })
})
