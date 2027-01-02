// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  fieldItems,
  fieldNumberInput,
  flush,
  mountBl01Editor,
  setInputValue,
  setTextareaValue,
} from './bl01-test-harness-fixtures'
import { shouldRunFullUndoRedo } from './test-undo-sampler'
import { badgeHostPropertyPanelLayout, toastHostPropertyPanelLayout } from './panel-metadata'
import { resolveEditorProperties } from './property-contract'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function jsonTextarea(el: HTMLElement, field: string): HTMLTextAreaElement {
  const item = fieldItems(el, field)[0]
  const textarea = item?.querySelector<HTMLTextAreaElement>('textarea')
  if (!textarea) throw new Error(`Textarea field not found: ${field}`)
  return textarea
}

async function writeJson(el: HTMLElement, field: string, text: string) {
  await setTextareaValue(jsonTextarea(el, field), text)
}

async function writeAndUndoRedo(
  el: HTMLElement,
  manager: { schema: SchemaObject; undo: () => void; redo: () => void; canUndo: boolean },
  run: () => Promise<void>,
  read: (schema: SchemaObject) => unknown,
  expected: unknown,
  label: string,
) {
  const before = clone(cleanNodeSourceValue(manager.schema))
  const beforeValue = read(manager.schema)
  await run()
  expect(read(manager.schema), `${label} write`).toEqual(expected)
  expect(manager.canUndo, `${label} undoable`).toBe(true)
  if (shouldRunFullUndoRedo(manager)) {
    manager.undo()
    await flush()
    expect(cleanNodeSourceValue(manager.schema), `${label} undo`).toEqual(before)
    expect(read(manager.schema), `${label} undo value`).toEqual(beforeValue)
    manager.redo()
    await flush()
    expect(read(manager.schema), `${label} redo`).toEqual(expected)
    manager.undo()
    await flush()
    expect(cleanNodeSourceValue(manager.schema), `${label} undo again`).toEqual(before)
  } else {
    manager.undo()
    await flush()
    expect(cleanNodeSourceValue(manager.schema), `${label} undo again`).toEqual(before)
  }
}

async function mountHostPanel(
  initial: SchemaObject,
  hostType: 'button' | 'avatar',
  contractType: 'toast' | 'badge',
  layout: SchemaObject[],
) {
  const { el, manager } = await mountBl01Editor(initial)
  const m = manager()
  const plugin = m.plugins.find(
    (item) => item.rendererName === hostType && (item as unknown as { contractPanelLayout?: boolean }).contractPanelLayout === true,
  ) as unknown as { panelBody: SchemaObject[] } | undefined
  expect(plugin, `${hostType} palette plugin`).toBeTruthy()
  plugin!.panelBody = layout
  m.pluginProperties[hostType] = () => resolveEditorProperties({ type: contractType }).properties
  m.rebuild()
  await flush()
  const nodes = [...(m as unknown as { nodes: Map<string, { id: string; schema: SchemaObject; parent?: unknown }> }).nodes.values()]
  const rootNode =
    nodes.find((node) => initial.id != null && node.schema?.id === initial.id) ||
    nodes.find((node) => node.schema?.type === hostType)
  expect(rootNode, `${hostType} root node`).toBeTruthy()
  m.setActiveId(rootNode!.id)
  await flush()
  return { el, m }
}

describe('B-Feed1 real VamisEditor writeback, undo/redo and defaultValue safety', () => {
  it('writes alert and closes via the shared close event with exact undo/redo', async () => {
    const initial: SchemaObject = {
      type: 'alert',
      level: 'warning',
      title: '旧标题',
      body: '旧内容',
      msg: '旧消息',
      tpl: '旧模板',
      showIcon: true,
      icon: 'fa fa-bell',
      iconClassName: 'old-icon-cls',
      showCloseButton: true,
      closeButtonClassName: 'old-close-cls',
      actions: [{ type: 'button', label: '旧操作' }],
      data: { foo: 'bar' },
      unknownAlert: { keep: [0, '', false, null] },
      themeCss: { unknownAlertTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-alert': { padding: '1px' } },
      onEvent: { keepAlertEvent: { actions: [{ actionType: 'toast', msg: 'KEEP' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)
    const read = (schema: SchemaObject) => schema
    const steps: Array<[string, () => Promise<void>, (s: SchemaObject) => unknown, unknown]> = [
      ['level', () => chooseSelectOption(el, 'level', '危险'), (s) => s.level, 'danger'],
      ['title', () => setInputValue(fieldInput(el, 'title'), '新标题'), (s) => s.title, '新标题'],
      ['body', () => setTextareaValue(jsonTextarea(el, 'body'), '新内容'), (s) => s.body, '新内容'],
      ['msg', () => setInputValue(fieldInput(el, 'msg'), '新消息'), (s) => s.msg, '新消息'],
      ['tpl', () => setInputValue(fieldInput(el, 'tpl'), '新模板'), (s) => s.tpl, '新模板'],
      ['showIcon', () => clickSwitch(el, 'showIcon'), (s) => s.showIcon, false],
      ['icon', () => setInputValue(fieldInput(el, 'icon'), 'fa fa-check'), (s) => s.icon, 'fa fa-check'],
      ['iconClassName', () => setInputValue(fieldInput(el, 'iconClassName'), 'new-icon-cls'), (s) => s.iconClassName, 'new-icon-cls'],
      ['showCloseButton', () => clickSwitch(el, 'showCloseButton'), (s) => s.showCloseButton, false],
      ['closeButtonClassName', () => setInputValue(fieldInput(el, 'closeButtonClassName'), 'new-close-cls'), (s) => s.closeButtonClassName, 'new-close-cls'],
      ['actions', () => writeJson(el, 'actions', '[{"type":"button","label":"新操作"}]'), (s) => s.actions, [{ type: 'button', label: '新操作' }]],
      ['data', () => writeJson(el, 'data', '{"foo":"baz"}'), (s) => s.data, { foo: 'baz' }],
    ]
    for (const [label, run, readField, expected] of steps) {
      await writeAndUndoRedo(el, m, run, readField, expected, `alert.${label}`)
    }
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    const unknown = (cleanNodeSourceValue(m.schema) as SchemaObject).unknownAlert as unknown
    expect(unknown).toEqual({ keep: [0, '', false, null] })
    expect(read(m.schema)).toBeTruthy()
  }, 60000)

  it('writes spinner fields with typed delay and preserves default-true show hint without writing schema', async () => {
    const initial: SchemaObject = {
      type: 'spinner',
      showOn: 'this.loading',
      size: 'sm',
      overlay: false,
      tip: '旧提示',
      tipPlacement: 'left',
      delay: 10,
      icon: 'reload',
      spinnerClassName: 'old-spin-icon',
      spinnerWrapClassName: 'old-spin-wrap',
      body: [{ type: 'tpl', tpl: '旧内容' }],
      loadingConfig: { root: '#old-root' },
      unknownSpinner: { keep: 0, empty: '', flag: false },
      themeCss: { unknownSpinnerTheme: { color: 'navy' } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect('show' in m.schema).toBe(false)
    expect(m.canUndo).toBe(false)
    const showSwitch = fieldItems(el, 'show')[0]?.querySelector<HTMLInputElement>('input.vamis-switch__input')
    expect(showSwitch?.checked, 'show hint displays checked').toBe(true)
    const steps: Array<[string, () => Promise<void>, (s: SchemaObject) => unknown, unknown]> = [
      ['show', () => clickSwitch(el, 'show'), (s) => s.show, false],
      ['showOn', () => setInputValue(fieldInput(el, 'showOn'), 'this.busy'), (s) => s.showOn, 'this.busy'],
      ['size', () => chooseSelectOption(el, 'size', '大'), (s) => s.size, 'lg'],
      ['overlay', () => clickSwitch(el, 'overlay'), (s) => s.overlay, true],
      ['tip', () => setInputValue(fieldInput(el, 'tip'), '新提示'), (s) => s.tip, '新提示'],
      ['tipPlacement', () => chooseSelectOption(el, 'tipPlacement', '右'), (s) => s.tipPlacement, 'right'],
      ['delay', () => setInputValue(fieldNumberInput(el, 'delay'), '300'), (s) => s.delay, 300],
      ['icon', () => setInputValue(fieldInput(el, 'icon'), '/spin.png'), (s) => s.icon, '/spin.png'],
      ['spinnerClassName', () => setInputValue(fieldInput(el, 'spinnerClassName'), 'new-spin-icon'), (s) => s.spinnerClassName, 'new-spin-icon'],
      ['spinnerWrapClassName', () => setInputValue(fieldInput(el, 'spinnerWrapClassName'), 'new-spin-wrap'), (s) => s.spinnerWrapClassName, 'new-spin-wrap'],
      ['body', () => writeJson(el, 'body', '[{"type":"tpl","tpl":"新内容"}]'), (s) => s.body, [{ type: 'tpl', tpl: '新内容' }]],
      ['loadingConfig', () => writeJson(el, 'loadingConfig', '{"root":"#new-root","show":true}'), (s) => s.loadingConfig, { root: '#new-root', show: true }],
    ]
    for (const [label, run, readField, expected] of steps) {
      await writeAndUndoRedo(el, m, run, readField, expected, `spinner.${label}`)
    }
    expect('show' in (cleanNodeSourceValue(m.schema) as SchemaObject)).toBe(false)
  }, 60000)

  it('writes avatar fields, keeps size numeric via pipeOut, preserves badge/data objects and auto-collects draggable', async () => {
    const initial: SchemaObject = {
      type: 'avatar',
      src: '/old.png',
      defaultAvatar: '/default.png',
      text: '旧文字',
      icon: 'fa fa-user',
      size: 60,
      shape: 'circle',
      fit: 'cover',
      gap: 4,
      alt: '旧替代',
      draggable: false,
      crossOrigin: 'anonymous',
      onError: 'return true',
      badge: { mode: 'dot' },
      data: { foo: 'bar' },
      unknownAvatar: { keep: [1, 'two', null] },
      themeCss: { unknownAvatarTheme: { color: 'navy' } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)
    const steps: Array<[string, () => Promise<void>, (s: SchemaObject) => unknown, unknown]> = [
      ['src', () => setInputValue(fieldInput(el, 'src'), '/new.png'), (s) => s.src, '/new.png'],
      ['defaultAvatar', () => setInputValue(fieldInput(el, 'defaultAvatar'), '/default2.png'), (s) => s.defaultAvatar, '/default2.png'],
      ['text', () => setInputValue(fieldInput(el, 'text'), '新文字'), (s) => s.text, '新文字'],
      ['icon', () => setInputValue(fieldInput(el, 'icon'), 'fa fa-star'), (s) => s.icon, 'fa fa-star'],
      ['size', () => setInputValue(fieldInput(el, 'size'), '48'), (s) => s.size, 48],
      ['shape', () => chooseSelectOption(el, 'shape', '方形'), (s) => s.shape, 'square'],
      ['fit', () => chooseSelectOption(el, 'fit', '完整显示'), (s) => s.fit, 'contain'],
      ['gap', () => setInputValue(fieldNumberInput(el, 'gap'), '7'), (s) => s.gap, 7],
      ['alt', () => setInputValue(fieldInput(el, 'alt'), '新替代'), (s) => s.alt, '新替代'],
      ['draggable', () => clickSwitch(el, 'draggable'), (s) => s.draggable, true],
      ['crossOrigin', () => chooseSelectOption(el, 'crossOrigin', '携带凭据'), (s) => s.crossOrigin, 'use-credentials'],
      ['onError', () => setInputValue(fieldInput(el, 'onError'), 'return false'), (s) => s.onError, 'return false'],
      ['badge', () => writeJson(el, 'badge', '{"mode":"text","text":5}'), (s) => s.badge, { mode: 'text', text: 5 }],
      ['data', () => writeJson(el, 'data', '{"foo":"baz"}'), (s) => s.data, { foo: 'baz' }],
    ]
    for (const [label, run, readField, expected] of steps) {
      await writeAndUndoRedo(el, m, run, readField, expected, `avatar.${label}`)
    }
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 60000)

  it('writes toast.* host paths on a real button Action with exact undo/redo, no default writes, and preserves unknown toast fields', async () => {
    const initial: SchemaObject = {
      type: 'button',
      id: 'feed1-toast-root',
      label: '弹出提示',
      actionType: 'toast',
      msg: '按钮提示',
      toast: {
        items: [{ body: '旧列表' }],
        position: 'top-center',
        timeout: 1000,
        closeButton: false,
        level: 'info',
        title: '旧标题',
        msg: '旧消息',
        unknownToastKeep: { keep: [0, '', false, null] },
      },
      unknownButton: { keep: [1, 2, 3] },
      onEvent: { click: { actions: [{ actionType: 'toast', msg: 'KEEP-BUTTON' }] } },
    }
    const { el, m } = await mountHostPanel(initial, 'button', 'toast', toastHostPropertyPanelLayout())
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)
    const toastSchema = (s: SchemaObject) => s.toast as Record<string, unknown>
    expect('showIcon' in toastSchema(m.schema)).toBe(false)
    expect('allowHtml' in toastSchema(m.schema)).toBe(false)
    expect(fieldItems(el, 'toast.showIcon')[0]?.querySelector<HTMLInputElement>('input.vamis-switch__input')?.checked).toBe(true)
    const steps: Array<[string, () => Promise<void>, unknown]> = [
      ['toast.items', () => writeJson(el, 'toast.items', '[{"body":"新列表","level":"success"}]'), [{ body: '新列表', level: 'success' }]],
      ['toast.position', () => chooseSelectOption(el, 'toast.position', '底部居中'), 'bottom-center'],
      ['toast.timeout', () => setInputValue(fieldNumberInput(el, 'toast.timeout'), '2500'), 2500],
      ['toast.closeButton', () => clickSwitch(el, 'toast.closeButton'), true],
      ['toast.showIcon', () => clickSwitch(el, 'toast.showIcon'), false],
      ['toast.level', () => chooseSelectOption(el, 'toast.level', '警告'), 'warning'],
      ['toast.title', () => setInputValue(fieldInput(el, 'toast.title'), '新标题'), '新标题'],
      ['toast.allowHtml', () => clickSwitch(el, 'toast.allowHtml'), false],
      ['toast.msg', () => setInputValue(fieldInput(el, 'toast.msg'), '新消息'), '新消息'],
    ]
    for (const [path, run, expected] of steps) {
      const key = path.slice('toast.'.length)
      await writeAndUndoRedo(
        el,
        m,
        run,
        (s) => toastSchema(s)[key],
        expected,
        path,
      )
    }
    expect((cleanNodeSourceValue(m.schema) as SchemaObject).toast).toMatchObject({
      unknownToastKeep: { keep: [0, '', false, null] },
    })
    expect((cleanNodeSourceValue(m.schema) as SchemaObject).unknownButton).toEqual({ keep: [1, 2, 3] })
  }, 90000)

  it('writes badge.* host paths on a real avatar BadgeHost with exact undo/redo and preserves unknown badge fields', async () => {
    const initial: SchemaObject = {
      type: 'avatar',
      src: '/a.png',
      id: 'feed1-badge-root',
      badge: {
        mode: 'dot',
        text: '旧',
        value: '旧值',
        size: 8,
        level: 'info',
        overflowCount: 50,
        position: 'top-right',
        offset: [1, 2],
        animation: false,
        visibleOn: 'this.x',
        className: 'old-badge-cls',
        style: { background: 'red' },
        unknownBadgeKeep: { keep: [0, '', false, null] },
      },
      unknownAvatar: { keep: [3, 2, 1] },
    }
    const { el, m } = await mountHostPanel(initial, 'avatar', 'badge', badgeHostPropertyPanelLayout())
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)
    const badgeSchema = (s: SchemaObject) => s.badge as Record<string, unknown>
    const steps: Array<[string, () => Promise<void>, unknown]> = [
      ['badge.mode', () => chooseSelectOption(el, 'badge.mode', '文字'), 'text'],
      ['badge.text', () => setInputValue(fieldInput(el, 'badge.text'), '新'), '新'],
      ['badge.value', () => setInputValue(fieldInput(el, 'badge.value'), '9'), 9],
      ['badge.size', () => setInputValue(fieldNumberInput(el, 'badge.size'), '10'), 10],
      ['badge.level', () => chooseSelectOption(el, 'badge.level', '成功'), 'success'],
      ['badge.overflowCount', () => setInputValue(fieldNumberInput(el, 'badge.overflowCount'), '99'), 99],
      ['badge.position', () => chooseSelectOption(el, 'badge.position', '左下'), 'bottom-left'],
      ['badge.offset', () => writeJson(el, 'badge.offset', '[3,4]'), [3, 4]],
      ['badge.animation', () => clickSwitch(el, 'badge.animation'), true],
      ['badge.visibleOn', () => setInputValue(fieldInput(el, 'badge.visibleOn'), 'this.y > 1'), 'this.y > 1'],
      ['badge.className', () => setInputValue(fieldInput(el, 'badge.className'), 'new-badge-cls'), 'new-badge-cls'],
      ['badge.style', () => writeJson(el, 'badge.style', '{"background":"blue"}'), { background: 'blue' }],
    ]
    for (const [path, run, expected] of steps) {
      const key = path.slice('badge.'.length)
      await writeAndUndoRedo(el, m, run, (s) => badgeSchema(s)[key], expected, path)
    }
    expect(badgeSchema(cleanNodeSourceValue(m.schema) as SchemaObject).unknownBadgeKeep).toEqual({
      keep: [0, '', false, null],
    })
    expect((cleanNodeSourceValue(m.schema) as SchemaObject).unknownAvatar).toEqual({ keep: [3, 2, 1] })
  }, 90000)
})
