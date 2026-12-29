import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { computed } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import {
  applyFormItemDefaults,
  applyServerErrors,
  autoFillApi,
  autoFillMapping,
  autoFillRow,
  clearHiddenFormValues,
  collectFormItems,
  FORM_ITEM_LAZY_CHANGE_MS,
  formItemDescriptionHtml,
  formItemDescriptionNode,
  formItemHideLabel,
  formItemRequired,
  formItemStatic,
  formItemStaticSchema,
  formItemStaticSelectorNode,
  formBodyHidesDefaultActions,
  formClosesDialogOnSubmit,
  formItemStaticWords,
  formItemSubmitOnChange,
  formItemValidateOnChange,
  hiddenFieldsToClear,
  initFormStoreData,
  syncFormItemsOnTrack,
  syncInheritedParentData,
  validateApiMessage,
} from '../src/utils/form-item'
import {
  GROUP_GAP_TIERS,
  comboApplyRadio,
  comboChildSchema,
  comboItemMode,
  formLayoutSkipCol,
  groupChildSchema,
  groupFormMode,
  groupGapTier,
  groupHasLabelWrapper,
} from '../src/utils/form-group'
import { resetStatusStore, setStatusStatic, statusStaticOf } from '../src/status-store'
import { createFormItemLazyWrite } from '../src/utils/form-item-lazy'
import { getPathValue } from '../src/utils/path-value'
import { validateValue } from '../src/validate'

const here = dirname(fileURLToPath(import.meta.url))

describe('form lazy change', () => {
  it('matches Amis wrapControl lazyEmitChange 250ms', () => {
    expect(FORM_ITEM_LAZY_CHANGE_MS).toBe(250)
  })

  it('keeps tmp immediately and commits after trailing delay', () => {
    vi.useFakeTimers()
    try {
      const store: Record<string, unknown> = {}
      const writer = createFormItemLazyWrite({
        getCommitted: (name) => store[name],
        commit: (name, value) => {
          store[name] = value
        },
      })
      writer.set('n', '12', 'input')
      expect(writer.get('n')).toBe('12')
      expect(store.n).toBeUndefined()
      vi.advanceTimersByTime(249)
      expect(store.n).toBeUndefined()
      vi.advanceTimersByTime(1)
      expect(store.n).toBe('12')
      expect(writer.get('n')).toBe('12')
    } finally {
      vi.useRealTimers()
    }
  })

  it('resets the trailing timer and flushes on demand', () => {
    vi.useFakeTimers()
    try {
      const store: Record<string, unknown> = {}
      const writer = createFormItemLazyWrite({
        getCommitted: (name) => store[name],
        commit: (name, value) => {
          store[name] = value
        },
      })
      writer.set('n', '1', 'input')
      vi.advanceTimersByTime(200)
      writer.set('n', '12', 'input')
      vi.advanceTimersByTime(249)
      expect(store.n).toBeUndefined()
      writer.flush()
      expect(store.n).toBe('12')
    } finally {
      vi.useRealTimers()
    }
  })

  it('writes immediately for omitted reason and non-input reasons', () => {
    const store: Record<string, unknown> = {}
    const writer = createFormItemLazyWrite({
      getCommitted: (name) => store[name],
      commit: (name, value) => {
        store[name] = value
      },
    })
    writer.set('n', 1)
    expect(store.n).toBe(1)
    expect(writer.pending('n')).toBe(false)
    writer.set('n', 0, 'action')
    expect(store.n).toBe(0)
    expect(writer.pending('n')).toBe(false)
  })

  it('does not keep wrapControl debounce inside InputNumber', () => {
    const vue = readFileSync(
      resolve(here, '../../vamis/src/renderers/form/InputNumber.vue'),
      'utf8',
    )
    expect(vue).not.toMatch(/writeTimer|FORM_ITEM_LAZY_CHANGE_MS/)
  })

  it('typing controls opt into wrapControl debounce with reason input', () => {
    const files = [
      'InputNumber.vue',
      'InputText.vue',
      'Textarea.vue',
      'Editor.vue',
      'DiffEditor.vue',
      'InputRichText.vue',
      'InputVerificationCode.vue',
    ]
    for (const file of files) {
      const vue = readFileSync(resolve(here, '../../vamis/src/renderers/form', file), 'utf8')
      expect(vue, file).toMatch(/setValue[\s\S]{0,80}['"]input['"]|writeValue[\s\S]{0,40}['"]input['"]/)
    }
    const search = readFileSync(resolve(here, '../../vamis/src/renderers/SearchBox.vue'), 'utf8')
    expect(search).toMatch(/setValue\([^;]*['"]input['"]/)
  })
})

describe('formItemHideLabel', () => {
  it('only drops the label column when label is false', () => {
    expect(formItemHideLabel({})).toBe(false)
    expect(formItemHideLabel({ label: '数量' })).toBe(false)
    expect(formItemHideLabel({ label: '' })).toBe(false)
    expect(formItemHideLabel({ label: false })).toBe(true)
  })
})

describe('formItemDescription', () => {
  it('keeps html in string descriptions for innerHTML', () => {
    expect(
      formItemDescriptionHtml(
        { description: '<span class="text-danger">请修改该下拉选择器查看效果</span>' },
        {},
      ),
    ).toBe('<span class="text-danger">请修改该下拉选择器查看效果</span>')
    expect(formItemDescriptionHtml({ desc: '数量 ${n}' }, { n: 2 })).toBe('数量 2')
    expect(formItemDescriptionNode({ description: '<span>x</span>' })).toBeNull()
  })

  it('treats object descriptions as schema nodes', () => {
    expect(formItemDescriptionNode({ description: { type: 'tpl', tpl: 'hi' } })).toEqual({
      type: 'tpl',
      tpl: 'hi',
    })
    expect(formItemDescriptionNode({ description: [{ type: 'tpl', tpl: 'a' }] })).toEqual({
      type: 'wrapper',
      body: [{ type: 'tpl', tpl: 'a' }],
    })
  })
})

describe('formItemRequired', () => {
  it('honors required and requiredOn', () => {
    expect(formItemRequired({ required: true }, {})).toBe(true)
    expect(formItemRequired({ requiredOn: 'this.number > 1' }, { number: 0 })).toBe(false)
    expect(formItemRequired({ requiredOn: 'this.number > 1' }, { number: 2 })).toBe(true)
  })
})

describe('formItemStatic', () => {
  it('honors static, staticOn, and form-level static', () => {
    expect(formItemStatic({ static: true }, {})).toBe(true)
    expect(formItemStatic({ static: false }, {}, true)).toBe(false)
    expect(formItemStatic({ staticOn: 'this.number > 1' }, { number: 0 })).toBe(false)
    expect(formItemStatic({ staticOn: 'this.number > 1' }, { number: 2 })).toBe(true)
    expect(formItemStatic({}, {}, true)).toBe(true)
  })

  it('lets action override beat schema.static', () => {
    expect(formItemStatic({ static: true }, {}, false, false)).toBe(false)
    expect(formItemStatic({ static: false }, {}, true, true)).toBe(true)
    expect(formItemSubmitOnChange({ submitOnChange: true }, {})).toBe(true)
    expect(formItemSubmitOnChange({}, { submitOnChange: true })).toBe(true)
    expect(formItemSubmitOnChange({ submitOnChange: false }, { submitOnChange: true })).toBe(false)
  })

  it('status store keys by id then name', () => {
    resetStatusStore()
    setStatusStatic('formItemSwitch', true)
    expect(statusStaticOf({ id: 'formItemSwitch', name: 'var1' })).toBe(true)
    setStatusStatic('formItemSwitch', false)
    expect(statusStaticOf({ id: 'formItemSwitch' })).toBe(false)
    resetStatusStore()
    expect(statusStaticOf({ id: 'formItemSwitch' })).toBeUndefined()
  })

  it('status store is reactive for computed readers', () => {
    resetStatusStore()
    const schema = { id: 'formItemSwitch', name: 'var1' }
    const flag = computed(() => statusStaticOf(schema))
    expect(flag.value).toBeUndefined()
    setStatusStatic('formItemSwitch', true)
    expect(flag.value).toBe(true)
    setStatusStatic('formItemSwitch', false)
    expect(flag.value).toBe(false)
    resetStatusStore()
  })

  it('wraps staticSchema strings and typed nodes', () => {
    expect(formItemStaticSchema({ staticSchema: { limit: 3 } })).toBeNull()
    expect(formItemStaticSchema({ staticSchema: '前缀' })).toEqual([
      { type: 'tpl', tpl: '前缀', inline: true },
    ])
    const nodes = formItemStaticSchema({
      staticSchema: ['自定义前缀 | ', { type: 'tpl', tpl: '${var3}' }, ' | 自定义后缀'],
    })
    expect(nodes).toHaveLength(3)
    expect(nodes?.[0]).toEqual({ type: 'tpl', tpl: '自定义前缀 | ', inline: true })
    expect(nodes?.[1]).toEqual({ type: 'tpl', tpl: '${var3}' })
  })

  it('turns input-tag staticSchema.limit into tags + words', () => {
    const schema = {
      type: 'input-tag',
      name: 'tags',
      staticSchema: { limit: 3 },
      options: [
        { label: '选项1', value: '选项1' },
        { label: '选项2', value: '选项2' },
      ],
    }
    expect(formItemStaticSchema(schema)).toBeNull()
    expect(formItemStaticWords(schema, '1,2,3,4,5,6,7,8')).toEqual(['1', '2', '3', '4', '5', '6', '7', '8'])
    expect(formItemStaticSelectorNode(schema, '1,2,3,4,5,6,7,8')).toEqual({
      type: 'tags',
      words: ['1', '2', '3', '4', '5', '6', '7', '8'],
      limit: 3,
    })
  })

  it('maps select values to option labels for words static', () => {
    const schema = {
      type: 'select',
      multiple: true,
      options: [
        { label: '苹果', value: 'a' },
        { label: '梨', value: 'b' },
      ],
    }
    expect(formItemStaticSelectorNode(schema, 'a,b')).toEqual({
      type: 'words',
      words: ['苹果', '梨'],
    })
  })
})

describe('validateValue requiredOn', () => {
  it('treats requiredOn as required when the expression is true', () => {
    const schema = { name: 'text', label: '文本', type: 'input-text', requiredOn: 'this.number > 1' }
    expect(validateValue(schema, '', { number: 0 })).toBeNull()
    expect(validateValue(schema, '', { number: 2 })).toBe('这是必填项')
  })
})

describe('initFormStoreData', () => {
  it('does not copy unrelated parent keys into the form domain', () => {
    const parent = { arr: ['A', 'B', 'C'], other: 1 }
    const own = initFormStoreData(
      collectFormItems([{ type: 'each', source: '${arr}', items: { type: 'input-text', name: 'text${index}' } }]),
      parent,
    )
    expect(own).toEqual({})
    expect(Object.keys(own)).not.toContain('arr')
  })

  it('seeds same-name form items from parent when canAccessSuperData', () => {
    expect(
      initFormStoreData([{ type: 'input-text', name: 'name' }], { name: 'Ada', arr: ['A'] }),
    ).toEqual({ name: 'Ada' })
    expect(
      initFormStoreData([{ type: 'input-text', name: 'name' }], { name: 'Ada', arr: ['A'] }, undefined, false),
    ).toEqual({})
  })

  it('keeps mapped schema.data and lets value expressions read the parent', () => {
    expect(
      initFormStoreData(
        [{ type: 'input-text', name: 'title' }],
        { arr: ['A'], title: 'page' },
        { title: 'form', flag: '${arr}' },
      ),
    ).toEqual({ title: 'form', flag: ['A'] })
    expect(
      initFormStoreData([{ type: 'input-text', name: 'pick', value: '${arr}' }], { arr: ['A', 'B'] }),
    ).toEqual({ pick: ['A', 'B'] })
  })

  it('unescapes leading \\${...} form defaults to literal ${...} like Amis', () => {
    expect(
      initFormStoreData([{ type: 'input-text', name: 'mix', value: '\\${SUM(1, 2)}' }], {}),
    ).toEqual({ mix: '${SUM(1, 2)}' })
    expect(
      initFormStoreData([{ type: 'input-text', name: 'tpl', value: 'my name is \\${name}' }], {}),
    ).toEqual({ tpl: 'my name is ${name}' })
  })

  it('flattens public parent keys when inheritData is false', () => {
    expect(
      initFormStoreData(
        [{ type: 'input-text', name: 'name' }],
        { name: 'Ada', engine: 'Chromium', __super: { secret: 1 } },
        undefined,
        true,
        false,
      ),
    ).toEqual({ name: 'Ada', engine: 'Chromium' })
    expect(
      initFormStoreData(
        [{ type: 'input-text', name: 'name' }],
        { name: 'Ada', engine: 'Chromium' },
        undefined,
        false,
        false,
      ),
    ).toEqual({ name: 'Ada', engine: 'Chromium' })
    expect(
      initFormStoreData(
        [{ type: 'input-text', name: 'name' }],
        { name: 'page', engine: 'Chromium' },
        { name: 'form' },
        true,
        false,
      ),
    ).toEqual({ name: 'form', engine: 'Chromium' })
  })
})

describe('formClosesDialogOnSubmit', () => {
  it('closes unless the flag is false or the action forbids close', () => {
    expect(formClosesDialogOnSubmit(undefined)).toBe(true)
    expect(formClosesDialogOnSubmit({})).toBe(true)
    expect(formClosesDialogOnSubmit({ closeDialogOnSubmit: true })).toBe(true)
    expect(formClosesDialogOnSubmit({ closeDialogOnSubmit: false })).toBe(false)
    expect(formClosesDialogOnSubmit({ closeDialogOnSubmit: false }, true)).toBe(false)
    expect(formClosesDialogOnSubmit({}, false)).toBe(false)
    expect(formClosesDialogOnSubmit({ closeDialogOnSubmit: true }, false)).toBe(false)
  })
})

describe('syncInheritedParentData', () => {
  it('lets parent keys win and keeps form-only fields', () => {
    const target = { name: 'Ada', engine: 'old', extra: 1 }
    expect(
      syncInheritedParentData(target, { name: 'Bob', engine: 'Chromium', __hidden: true }),
    ).toBe(true)
    expect(target).toEqual({ name: 'Bob', engine: 'Chromium', extra: 1 })
    expect(syncInheritedParentData(target, { name: 'Bob', engine: 'Chromium' })).toBe(false)
  })
})

describe('applyFormItemDefaults', () => {
  it('prefers value expressions, then name mapping, then plain value', () => {
    const data: Record<string, unknown> = { item1: 'hello world!', item2: 'hello amis!', item3: 'hello amis-editor!' }
    applyFormItemDefaults(
      [
        { name: 'test1', value: '123' },
        { name: 'item1' },
        { name: 'item2', value: '345' },
        { name: 'test4', value: '${item3}' },
        { name: 'person.name', value: 'Ada' },
      ],
      data,
    )
    expect(data.test1).toBe('123')
    expect(data.item1).toBe('hello world!')
    expect(data.item2).toBe('hello amis!')
    expect(data.test4).toBe('hello amis-editor!')
    expect(getPathValue(data, 'person.name')).toBe('Ada')
  })
})

describe('clearValueOnHidden', () => {
  it('lists hidden fields with clearValueOnHidden', () => {
    const items = [
      { name: 'number', value: 0 },
      { name: 'text', hiddenOn: 'this.number > 1', clearValueOnHidden: true },
      { name: 'keep', hiddenOn: 'this.number > 1' },
    ]
    const shown = { number: 0, text: 'hi', keep: 'x' }
    expect(hiddenFieldsToClear(items, shown)).toEqual([])
    const hidden = { number: 2, text: 'hi', keep: 'x' }
    expect(hiddenFieldsToClear(items, hidden)).toEqual(['text'])
    clearHiddenFormValues(items, hidden)
    expect(hidden).toEqual({ number: 2, keep: 'x' })
  })
})

describe('groupChildSchema', () => {
  it('lets group mode:inline flow to children that did not set mode', () => {
    const group = { type: 'group', mode: 'inline' }
    expect(groupFormMode(group, 'horizontal')).toBe('inline')
    expect(groupChildSchema({ type: 'input-text', name: 'a' }, group, 'normal')).toEqual({
      type: 'input-text',
      name: 'a',
      mode: 'inline',
    })
    expect(
      groupChildSchema({ type: 'input-text', name: 'b', mode: 'horizontal' }, group, 'normal'),
    ).toEqual({ type: 'input-text', name: 'b', mode: 'horizontal' })
    expect(groupChildSchema({ type: 'input-text', name: 'c', inline: true }, group, 'normal')).toEqual(
      { type: 'input-text', name: 'c', inline: true },
    )
  })

  it('does not stamp normal onto children', () => {
    expect(groupChildSchema({ type: 'input-text', name: 'a' }, { type: 'group' }, 'normal')).toEqual({
      type: 'input-text',
      name: 'a',
    })
  })
})

describe('group gap / label contract', () => {
  it('accepts only the documented gap tiers (xs / sm / normal)', () => {
    expect([...GROUP_GAP_TIERS]).toEqual(['xs', 'sm', 'normal'])
    expect(groupGapTier('xs')).toBe('xs')
    expect(groupGapTier('sm')).toBe('sm')
    expect(groupGapTier('normal')).toBe('normal')
    // Amis 6.13.0 schema 类型只声明三档；md / lg 是 SCSS 里未声明的遗留类。
    expect(groupGapTier('md')).toBe('')
    expect(groupGapTier('lg')).toBe('')
    expect(groupGapTier('')).toBe('')
    expect(groupGapTier(undefined)).toBe('')
    expect(groupGapTier(1)).toBe('')
  })

  it('wraps on any defined label, including false / empty string', () => {
    expect(groupHasLabelWrapper({ type: 'group', label: '组标签' })).toBe(true)
    expect(groupHasLabelWrapper({ type: 'group', label: '' })).toBe(true)
    expect(groupHasLabelWrapper({ type: 'group', label: false })).toBe(true)
    expect(groupHasLabelWrapper({ type: 'group' })).toBe(false)
  })
})

describe('form row / combo layout', () => {
  it('skips col wrap for inline hidden formula', () => {
    expect(formLayoutSkipCol({ type: 'input-text', name: 'a' })).toBe(false)
    expect(formLayoutSkipCol({ type: 'input-text', inline: true })).toBe(true)
    expect(formLayoutSkipCol({ type: 'hidden', name: 'h' })).toBe(true)
    expect(formLayoutSkipCol({ type: 'formula', name: 'f' })).toBe(true)
    expect(formLayoutSkipCol({ type: 'input-text', mode: 'inline' })).toBe(true)
  })

  it('combo default is row; multiLine uses subFormMode', () => {
    expect(comboItemMode({ type: 'combo' })).toBe('row')
    expect(comboItemMode({ type: 'combo', multiLine: true })).toBe('normal')
    expect(comboItemMode({ type: 'combo', multiLine: true, subFormMode: 'horizontal' })).toBe('horizontal')
    // Amis renderItems：tabsMode 不看 multiLine，直接走 subFormMode（默认 normal）。
    expect(comboItemMode({ type: 'combo', tabsMode: true })).toBe('normal')
    expect(comboItemMode({ type: 'combo', tabsMode: true, subFormMode: 'horizontal' })).toBe('horizontal')
    expect(comboChildSchema({ type: 'input-text', name: 'age' }, 'row')).toEqual({
      type: 'input-text',
      name: 'age',
      mode: 'row',
    })
    expect(comboChildSchema({ type: 'input-text', name: 'age', mode: 'inline' }, 'row')).toEqual({
      type: 'input-text',
      name: 'age',
      mode: 'inline',
    })
  })

  it('combo radio exclusive writes trueValue on the clicked row', () => {
    const next = comboApplyRadio(
      [
        { isAnswer: true, answer: 'A' },
        { isAnswer: false, answer: 'B' },
      ],
      1,
      'isAnswer',
      1,
      0,
    )
    expect(next).toEqual([
      { isAnswer: 0, answer: 'A' },
      { isAnswer: 1, answer: 'B' },
    ])
    expect(comboApplyRadio([{ isAnswer: false }], 0, 'isAnswer', true, false)).toBeNull()
    expect(comboApplyRadio(['x', 'y'], 0, 'isAnswer', true, false)).toBeNull()
  })
})

describe('collectFormItems / validateOnChange', () => {
  it('walks group body and reads validateOnChange from item then form', () => {
    const items = collectFormItems([
      { type: 'input-text', name: 'a' },
      { type: 'group', body: [{ type: 'input-text', name: 'b' }] },
    ])
    expect(items.map((item) => item.name)).toEqual(['a', 'b'])
    expect(formItemValidateOnChange({ name: 'a' }, { validateOnChange: true })).toBe(true)
    expect(formItemValidateOnChange({ name: 'a', validateOnChange: false }, { validateOnChange: true })).toBe(false)
    expect(formItemValidateOnChange({ name: 'a', validateOnChange: true }, {})).toBe(true)
  })

  it('walks grid columns so nested defaults still apply', () => {
    const items = collectFormItems([
      {
        type: 'grid',
        columns: [{ body: [{ type: 'input-text', name: 'name', value: 'amis' }] }],
      },
    ])
    expect(items.map((item) => item.name)).toEqual(['name'])
    expect(applyFormItemDefaults(items, {})).toEqual({ name: 'amis' })
  })

  it('does not collect each.items as form fields', () => {
    const items = collectFormItems([
      {
        type: 'each',
        source: '${arr}',
        items: { type: 'input-text', name: 'text${index}', label: 'Input${item}' },
      },
    ])
    expect(items.map((item) => item.name)).toEqual([])
  })

  it('does not collect combo / input-array / input-table items as parent form fields', () => {
    const items = collectFormItems([
      {
        type: 'combo',
        name: 'rows',
        items: [{ type: 'input-text', name: 'text', required: true }],
      },
      {
        type: 'input-array',
        name: 'tags',
        items: { type: 'input-text', name: 'tag' },
      },
      {
        type: 'input-table',
        name: 'table',
        columns: [{ type: 'input-text', name: 'engine' }],
      },
    ])
    expect(items.map((item) => item.name)).toEqual(['rows', 'tags', 'table'])
  })
})

describe('server errors / autoFill', () => {
  it('writes field errors from an errors object', () => {
    const target: Record<string, string> = {}
    expect(applyServerErrors({ test2: '服务器端说，这个有错误。' }, target)).toBe(true)
    expect(target.test2).toBe('服务器端说，这个有错误。')
    expect(applyServerErrors('当前用户已存在', {})).toBe(false)
  })

  it('reads validateApi string errors', () => {
    expect(validateApiMessage({ status: 422, errors: '当前用户已存在' }, '失败')).toBe('当前用户已存在')
    expect(validateApiMessage({ status: 422, msg: '不行' }, '失败')).toBe('不行')
  })

  it('picks a single autoFill row and mapping', () => {
    expect(autoFillRow({ rows: [{ browser: 'chrome', version: '1' }] })).toEqual({
      browser: 'chrome',
      version: '1',
    })
    expect(autoFillRow({ rows: [{ a: 1 }, { a: 2 }] })).toBeNull()
    expect(autoFillRow({ browser: 'chrome' })).toEqual({ browser: 'chrome' })
    expect(autoFillApi({ autoFill: { api: '/api/x', fillMapping: { v: '${version}' } } })).toBe('/api/x')
    expect(autoFillMapping({ autoFill: { showSuggestion: true, api: '/api/x' } })).toBeNull()
    expect(autoFillMapping({ autoFill: { api: '/api/x', fillMapping: { v: '${version}' } } })).toEqual({
      v: '${version}',
    })
    expect(autoFillMapping({ autoFill: { type: '${type}' } })).toEqual({ type: '${type}' })
  })
})

describe('syncFormItemsOnTrack', () => {
  it('syncs declared fields only when the tracked value changes', () => {
    const target = { name: 'old', age: 1 }
    const items = [{ name: 'name' }, { name: 'age' }]
    expect(syncFormItemsOnTrack(items, target, '${sync ? name : ""}', { sync: false, name: 'a' }, { sync: false, name: 'b' })).toBe(false)
    expect(target).toEqual({ name: 'old', age: 1 })
    expect(syncFormItemsOnTrack(items, target, '${sync ? name : ""}', { sync: false, name: 'b' }, { sync: true, name: 'b' })).toBe(true)
    expect(target).toEqual({ name: 'b', age: 1 })
    expect(syncFormItemsOnTrack(items, target, '${sync ? name : ""}', { sync: true, name: 'b' }, { sync: true, name: 'c', age: 2 })).toBe(true)
    expect(target).toEqual({ name: 'c', age: 2 })
  })

  it('supports none and nested field paths', () => {
    const target: Record<string, unknown> = {}
    expect(syncFormItemsOnTrack([{ name: 'user.name' }], target, 'none', { user: { name: 'a' } }, { user: { name: 'b' } })).toBe(false)
    expect(syncFormItemsOnTrack([{ name: 'user.name' }], target, '${user.name}', { user: { name: 'a' } }, { user: { name: 'b' } })).toBe(true)
    expect(getPathValue(target, 'user.name')).toBe('b')
  })
})

describe('formBodyHidesDefaultActions', () => {
  it('hides the default footer when body already has a button', () => {
    expect(formBodyHidesDefaultActions([{ type: 'input-text' }])).toBe(false)
    expect(formBodyHidesDefaultActions([{ type: 'submit', label: '登录' }])).toBe(true)
    expect(formBodyHidesDefaultActions([{ type: 'button' }, { type: 'input-text' }])).toBe(true)
    expect(formBodyHidesDefaultActions([{ type: 'button-toolbar' }])).toBe(true)
    expect(formBodyHidesDefaultActions([{ type: 'group', body: [{ type: 'submit' }] }])).toBe(true)
    expect(formBodyHidesDefaultActions([{ type: 'group', body: [{ type: 'input-text' }] }])).toBe(false)
  })
})
