// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  setInputValue,
  setTextareaValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { shouldRunFullUndoRedo } from './test-undo-sampler'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function jsonTextarea(el: HTMLElement, field: string): HTMLTextAreaElement {
  const item = fieldItems(el, field)[0]
  const textarea = item?.querySelector<HTMLTextAreaElement>('textarea')
  if (!textarea) throw new Error(`JSON textarea field not found: ${field}`)
  return textarea
}

async function writeJson(el: HTMLElement, field: string, text: string) {
  await setTextareaValue(jsonTextarea(el, field), text)
}

async function writeBody(el: HTMLElement, field: string, text: string) {
  const item = fieldItems(el, field)[0]
  const textarea = item?.querySelector<HTMLTextAreaElement>('textarea')
  if (!textarea) throw new Error(`Textarea field not found: ${field}`)
  await setTextareaValue(textarea, text)
}

async function writeAndUndoRedo(
  el: HTMLElement,
  manager: {
    schema: SchemaObject
    undo: () => void
    redo: () => void
    canUndo: boolean
  },
  field: string,
  run: () => Promise<void>,
  expected: unknown,
  label: string,
) {
  const before = clone(cleanNodeSourceValue(manager.schema)) as SchemaObject
  await run()
  expect((cleanNodeSourceValue(manager.schema) as SchemaObject)[field], `${label} write`).toEqual(expected)
  expect(manager.canUndo, `${label} undoable`).toBe(true)
  const after: SchemaObject = { ...before, [field]: expected }
  expect(clone(cleanNodeSourceValue(manager.schema)), `${label} only target`).toEqual(clone(after))
  if (shouldRunFullUndoRedo(manager)) {
    manager.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} undo`).toEqual(before)
    manager.redo()
    await flush()
    expect((cleanNodeSourceValue(manager.schema) as SchemaObject)[field], `${label} redo`).toEqual(expected)
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} redo schema`).toEqual(clone(after))
    manager.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} undo again`).toEqual(before)
  } else {
    manager.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} undo again`).toEqual(before)
  }
}

describe('B-Overlay real VamisEditor writeback, undo/redo and defaultValue safety', () => {
  it('writes all 19 dialog properties with exact undo/redo and preserves unknown schema', async () => {
    const initial: SchemaObject = {
      type: 'dialog',
      id: 'dialog-write-1',
      title: '旧标题',
      body: '旧正文',
      size: 'sm',
      width: 320,
      height: '240px',
      confirm: true,
      actions: [{ type: 'button', label: '旧按钮', actionType: 'cancel' }],
      showCloseButton: true,
      closeOnEsc: false,
      closeOnOutside: false,
      showErrorMsg: true,
      showLoading: true,
      disabled: false,
      draggable: false,
      headerClassName: 'old-header',
      bodyClassName: 'old-body',
      footerClassName: 'old-footer',
      data: { keep: 'old' },
      name: 'dialogName',
      unknownDialog: { keep: [0, '', false, null] },
      themeCss: { unknownDialogTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-dialog': { padding: '1px' } },
      onEvent: { customDialogEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-DIALOG' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)
    const steps: Array<[string, () => Promise<void>, unknown]> = [
      ['title', () => setInputValue(fieldInput(el, 'title'), '新弹窗标题'), '新弹窗标题'],
      ['body', () => writeBody(el, 'body', '新弹窗正文'), '新弹窗正文'],
      ['size', () => chooseSelectOption(el, 'size', '大'), 'lg'],
      ['width', () => setInputValue(fieldInput(el, 'width'), '480'), 480],
      ['height', () => setInputValue(fieldInput(el, 'height'), '360px'), '360px'],
      ['confirm', () => clickSwitch(el, 'confirm'), false],
      [
        'actions',
        () => writeJson(el, 'actions', '[{"type":"button","label":"新按钮","actionType":"confirm"}]'),
        [{ type: 'button', label: '新按钮', actionType: 'confirm' }],
      ],
      ['showCloseButton', () => clickSwitch(el, 'showCloseButton'), false],
      ['closeOnEsc', () => clickSwitch(el, 'closeOnEsc'), true],
      ['closeOnOutside', () => clickSwitch(el, 'closeOnOutside'), true],
      ['showErrorMsg', () => clickSwitch(el, 'showErrorMsg'), false],
      ['showLoading', () => clickSwitch(el, 'showLoading'), false],
      ['disabled', () => clickSwitch(el, 'disabled'), true],
      ['draggable', () => clickSwitch(el, 'draggable'), true],
      ['headerClassName', () => setInputValue(fieldInput(el, 'headerClassName'), 'new-header'), 'new-header'],
      ['bodyClassName', () => setInputValue(fieldInput(el, 'bodyClassName'), 'new-body'), 'new-body'],
      ['footerClassName', () => setInputValue(fieldInput(el, 'footerClassName'), 'new-footer'), 'new-footer'],
      ['data', () => writeJson(el, 'data', '{"keep":"new"}'), { keep: 'new' }],
      ['name', () => setInputValue(fieldInput(el, 'name'), 'dialogNext'), 'dialogNext'],
    ]
    for (const [field, run, expected] of steps) {
      await writeAndUndoRedo(el, m, field, run, expected, `dialog.${field}`)
    }
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 120000)

  it('writes all 17 drawer properties with exact undo/redo and preserves unknown schema', async () => {
    const initial: SchemaObject = {
      type: 'drawer',
      id: 'drawer-write-1',
      title: '旧抽屉',
      body: '旧正文',
      position: 'right',
      size: 'md',
      width: 320,
      height: 240,
      confirm: true,
      actions: [{ type: 'button', label: '旧按钮', actionType: 'cancel' }],
      overlay: true,
      showCloseButton: true,
      closeOnEsc: false,
      closeOnOutside: false,
      headerClassName: 'old-header',
      bodyClassName: 'old-body',
      footerClassName: 'old-footer',
      data: { keep: 'old' },
      name: 'drawerName',
      unknownDrawer: { keep: [0, '', false, null] },
      themeCss: { unknownDrawerTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-drawer': { padding: '1px' } },
      onEvent: { customDrawerEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-DRAWER' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)
    const steps: Array<[string, () => Promise<void>, unknown]> = [
      ['title', () => setInputValue(fieldInput(el, 'title'), '新抽屉标题'), '新抽屉标题'],
      ['body', () => writeBody(el, 'body', '新抽屉正文'), '新抽屉正文'],
      ['position', () => chooseSelectOption(el, 'position', '左侧'), 'left'],
      ['size', () => chooseSelectOption(el, 'size', '特大'), 'xl'],
      ['width', () => setInputValue(fieldInput(el, 'width'), '480'), 480],
      ['height', () => setInputValue(fieldInput(el, 'height'), '360'), 360],
      ['confirm', () => clickSwitch(el, 'confirm'), false],
      [
        'actions',
        () => writeJson(el, 'actions', '[{"type":"button","label":"新按钮","actionType":"confirm"}]'),
        [{ type: 'button', label: '新按钮', actionType: 'confirm' }],
      ],
      ['overlay', () => clickSwitch(el, 'overlay'), false],
      ['showCloseButton', () => clickSwitch(el, 'showCloseButton'), false],
      ['closeOnEsc', () => clickSwitch(el, 'closeOnEsc'), true],
      ['closeOnOutside', () => clickSwitch(el, 'closeOnOutside'), true],
      ['headerClassName', () => setInputValue(fieldInput(el, 'headerClassName'), 'new-header'), 'new-header'],
      ['bodyClassName', () => setInputValue(fieldInput(el, 'bodyClassName'), 'new-body'), 'new-body'],
      ['footerClassName', () => setInputValue(fieldInput(el, 'footerClassName'), 'new-footer'), 'new-footer'],
      ['data', () => writeJson(el, 'data', '{"keep":"new"}'), { keep: 'new' }],
      ['name', () => setInputValue(fieldInput(el, 'name'), 'drawerNext'), 'drawerNext'],
    ]
    for (const [field, run, expected] of steps) {
      await writeAndUndoRedo(el, m, field, run, expected, `drawer.${field}`)
    }
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 120000)

  it('does not write dynamic defaults, keeps unknown enums and keeps object/array schema fields as readonly cards', async () => {
    for (const type of ['dialog', 'drawer'] as const) {
      const bare = await mountBl01Editor({ type })
      const m = bare.manager()
      expect(clone(cleanNodeSourceValue(m.schema)), `${type} bare`).toEqual({ type })
      expect(m.canUndo, `${type} bare canUndo`).toBe(false)
      await switchRightTab(bare.el, 'appearance')
      await switchRightTab(bare.el, 'properties')
      expect(clone(cleanNodeSourceValue(m.schema)), `${type} tabs`).toEqual({ type })
      expect(m.canUndo, `${type} tabs canUndo`).toBe(false)
    }

    const complexInitial: SchemaObject = {
      type: 'dialog',
      id: 'dialog-complex-1',
      title: { type: 'tpl', tpl: '对象标题' },
      body: [{ type: 'tpl', tpl: '数组正文' }],
      size: 'legacy-size',
      unknownEnumField: 'legacy-unknown',
      data: { nested: { keep: true } },
    }
    const complex = await mountBl01Editor(complexInitial)
    const cm = complex.manager()
    expect(clone(cleanNodeSourceValue(cm.schema))).toEqual(clone(complexInitial))
    expect(cm.canUndo).toBe(false)
    expect(complex.el.querySelector('[data-contract-readonly][data-field-name="title"]')).toBeTruthy()
    expect(complex.el.querySelector('[data-contract-readonly][data-field-name="body"]')).toBeTruthy()
    expect(complex.el.querySelector('.vamis-editor-right-panel .vamis-form-item[data-name="size"] .vamis-select__input')).toBeTruthy()
    expect(complex.el.querySelector('.vamis-editor-right-panel textarea[data-field="title"]')).toBeNull()
    cm.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(cm.schema))).toEqual(clone(complexInitial))

    const drawerInitial: SchemaObject = {
      type: 'drawer',
      id: 'drawer-complex-1',
      title: false,
      size: 'legacy-drawer-size',
      position: 'legacy-position',
    }
    const drawer = await mountBl01Editor(drawerInitial)
    const dm = drawer.manager()
    expect(clone(cleanNodeSourceValue(dm.schema))).toEqual(clone(drawerInitial))
    expect(dm.canUndo).toBe(false)
    expect(drawer.el.querySelector('[data-contract-readonly][data-field-name="title"]')).toBeTruthy()
    expect(drawer.el.querySelector('.vamis-editor-right-panel .vamis-form-item[data-name="size"] .vamis-select__input')).toBeTruthy()
    expect(drawer.el.querySelector('.vamis-editor-right-panel .vamis-form-item[data-name="position"] .vamis-select__input')).toBeTruthy()
  }, 120000)
})
