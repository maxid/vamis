// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { getByPath, registerRenderer, setByPathCopy, type SchemaObject } from '@maxid-open/vamis-core'
import Collapse from '../../vamis/src/renderers/Collapse.vue'
import Switch from '../../vamis/src/renderers/form/Switch.vue'
import InputText from '../../vamis/src/renderers/form/InputText.vue'
import Textarea from '../../vamis/src/renderers/form/Textarea.vue'
import SchemaControls from './SchemaControls.vue'
import {
  buildPanelData,
  collectPanelFields,
  convertPanelWriteValue,
  isPanelFieldNode,
} from './panel-data'
import { buildPanelBody, dedicatedPanelTypes } from './panel-metadata'
import { listItemsField } from './list-items-control'

registerRenderer({ type: 'collapse', name: 'Collapse', component: Collapse })
registerRenderer({ type: 'switch', name: 'Switch', isFormItem: true, component: Switch })
registerRenderer({ type: 'input-text', name: 'InputText', isFormItem: true, component: InputText })
registerRenderer({ type: 'textarea', name: 'Textarea', isFormItem: true, component: Textarea })

const FORM_ITEM_TYPES = [
  'input-text',
  'input-number',
  'select',
  'switch',
  'checkbox',
  'textarea',
  'input-date',
  'input-date-range',
  'combo',
  'input-table',
  'input-file',
  'input-image',
  'transfer',
  'tree-select',
  'nested-select',
  'input-tree',
  'input-rating',
  'button-group-select',
  'input-city',
  'list-select',
  'input-email',
  'input-password',
  'input-url',
]

function propertyTab(type: string): SchemaObject {
  const body = buildPanelBody(type)!
  const tabs = (body[0].tabs as SchemaObject[])
  return tabs.find((tab) => tab.title === '属性')!
}

function groupByTitle(body: SchemaObject[], title: string): SchemaObject | undefined {
  return body.find((node) => node.title === title)
}

function fieldNames(nodes: unknown): string[] {
  if (!Array.isArray(nodes)) return []
  const names: string[] = []
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    if (item.panelCustomControl === true) {
      if (typeof item.name === 'string' && item.name) names.push(item.name)
      continue
    }
    if (item.type !== 'tabs' && typeof item.name === 'string' && item.name) names.push(item.name)
    for (const key of ['body', 'tabs', 'controls']) {
      if (Array.isArray(item[key])) names.push(...fieldNames(item[key]))
    }
  }
  return names
}

function findField(type: string, name: string): SchemaObject | undefined {
  const visit = (nodes: unknown): SchemaObject | undefined => {
    if (!Array.isArray(nodes)) return undefined
    for (const item of nodes as SchemaObject[]) {
      if (!item || typeof item !== 'object') continue
      if (item.type !== 'tabs' && item.name === name) return item
      for (const key of ['body', 'tabs', 'controls']) {
        const found = visit(item[key])
        if (found) return found
      }
    }
    return undefined
  }
  return visit(buildPanelBody(type))
}

const cleanups: Array<() => void> = []

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
})

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function applyPatch(schema: SchemaObject, field: string, value: unknown): SchemaObject {
  if (field.includes('.') || field.includes('[')) return setByPathCopy(schema, field, value)
  const next = { ...schema }
  if (value === undefined) delete next[field]
  else next[field] = value
  return next
}

describe('panel coverage alignment', () => {
  const allTypes = dedicatedPanelTypes()

  it('gives every buildPanelBody type a 状态 group with 可见/条件 and unique field names in 属性', () => {
    expect(allTypes.length).toBeGreaterThanOrEqual(23)
    for (const type of allTypes) {
      const body = buildPanelBody(type)!
      const tabs = body[0].tabs as SchemaObject[]
      const propTab = tabs.find((tab) => tab.title === '属性')
      if (propTab) {
        const groups = propTab.body as SchemaObject[]
        const state = groupByTitle(groups, '状态')
        expect(state, `${type} 状态组`).toBeTruthy()
        const stateFields = state!.body as SchemaObject[]
        expect(stateFields.find((f) => f.name === 'visible')?.label, `${type} 可见`).toBe('可见')
        expect(stateFields.find((f) => f.name === 'visibleOn')?.label, `${type} 条件`).toBe('条件')

        const names = fieldNames(groups)
        expect(new Set(names).size, `${type} 属性页重复 name: ${names.join(',')}`).toBe(names.length)
      } else {
        expect(type).toBe('crud')
        const otherTab = tabs.find((tab) => tab.title === '其他')!
        const otherGroups = otherTab.body as SchemaObject[]
        const state = groupByTitle(otherGroups, '状态')
        expect(state, 'crud 其他页状态组').toBeTruthy()
        const stateFields = state!.body as SchemaObject[]
        expect(stateFields.find((f) => f.name === 'visible')?.label).toBe('可见')
        expect(stateFields.find((f) => f.name === 'visibleOn')?.label).toBe('条件')

        const names = fieldNames(body)
        expect(new Set(names).size, `${type} 整树重复 name: ${names.join(',')}`).toBe(names.length)
      }

      const appearance = tabs.find((t) => t.title === '外观')!
      expect(groupByTitle(appearance.body as SchemaObject[], '状态'), `${type} 外观状态组已移除`).toBeUndefined()
    }
  })

  it('puts 禁用 only on runtime-disabled consumers and never exposes hidden alongside visible', () => {
    expect(findField('divider', 'disabled')).toBeUndefined()
    expect(findField('tpl', 'disabled')).toBeUndefined()
    expect(findField('image', 'disabled')).toBeUndefined()
    expect(findField('container', 'disabled')).toBeUndefined()
    expect(findField('panel', 'disabled')).toBeUndefined()
    expect(findField('flex', 'disabled')).toBeUndefined()
    expect(findField('crud', 'disabled')).toBeUndefined()
    expect(findField('input-text', 'disabled')).toBeTruthy()
    expect(findField('button', 'disabled')).toBeTruthy()
    expect(findField('form', 'disabled')).toBeTruthy()
    expect(findField('divider', 'hidden')).toBeUndefined()
  })

  it('exposes 校验 with runtime validation fields on every form item panel and no validateTrigger', () => {
    for (const type of FORM_ITEM_TYPES) {
      const tab = propertyTab(type)
      const groups = tab.body as SchemaObject[]
      const validation = groupByTitle(groups, '校验')
      expect(validation, `${type} 校验组`).toBeTruthy()
      const fields = validation!.body as SchemaObject[]
      expect(
        fields.some((field) => field.name === 'required' || field.name === 'validateApi'),
        `${type} 校验字段`,
      ).toBe(true)
      const basicBody = groupByTitle(groups, '基本')?.body as SchemaObject[] | undefined
      expect(
        Array.isArray(basicBody) && basicBody.some((node) => node.name === 'required'),
        `${type} 基本组不再放 required`,
      ).toBe(false)
      if (type !== 'switch') {
        expect(fields.some((field) => field.name === 'required'), `${type} 必填`).toBe(true)
      }
      expect(fields.some((field) => field.name === 'validateApi')).toBe(true)
      expect(fields.some((field) => field.name === 'validateOnChange')).toBe(true)
    }
    for (const type of allTypes) {
      expect(findField(type, 'validateTrigger'), `${type} 不提供未消费的 validateTrigger`).toBeUndefined()
    }
  })

  it('uses list-items-editor for options/tabs/columns/buttons while keeping schema names', () => {
    const select = propertyTab('select')
    expect(findField('select', 'options')?.type).toBe('list-items-editor')
    expect(findField('select', 'source')).toBeTruthy()
    expect(isPanelFieldNode({ type: 'list-items-editor', name: 'options', panelCustomControl: true })).toBe(false)
    expect(collectPanelFields(select.body as SchemaObject[]).has('options')).toBe(false)

    for (const type of ['transfer', 'tree-select', 'nested-select', 'input-tree', 'button-group-select', 'list-select']) {
      expect(findField(type, 'options')?.type, `${type}.options`).toBe('list-items-editor')
    }
    for (const type of ['table', 'crud', 'input-table']) {
      expect(findField(type, 'columns')?.type, `${type}.columns`).toBe('list-items-editor')
    }
    for (const type of ['button-group', 'button-toolbar', 'dropdown-button']) {
      expect(findField(type, 'buttons')?.type, `${type}.buttons`).toBe('list-items-editor')
    }
    expect(findField('tabs', 'tabs')?.type).toBe('list-items-editor')
    expect(findField('tabs', 'defaultKey')).toBeTruthy()
  })

  it('runs visible pipeIn/pipeOut once for display and write-back with delete-on-undefined semantics', () => {
    const body = propertyTab('input-text').body as SchemaObject[]
    const fields = collectPanelFields(body)
    const visibleNode = fields.get('visible')!
    expect(visibleNode).toBeTruthy()

    expect(buildPanelData(fields, {}).visible).toBe(true)
    expect(buildPanelData(fields, { visible: false }).visible).toBe(false)
    expect(buildPanelData(fields, { visible: true }).visible).toBe(true)

    const onWrite = convertPanelWriteValue(visibleNode, true, { visible: false })
    expect(onWrite).toEqual({ ok: true, value: undefined })
    const offWrite = convertPanelWriteValue(visibleNode, false, {})
    expect(offWrite).toEqual({ ok: true, value: false })
    expect(applyPatch({ visible: false }, 'visible', onWrite.value)).toEqual({})
  })

  it('keeps raw array data for list-items-editor and emits patches on add/edit preserving extra keys', async () => {
    const field = listItemsField('options', '选项', {
      addText: '添加选项',
      itemDefaults: { label: '选项', value: '1' },
      fields: [
        { key: 'label', label: '标签' },
        { key: 'value', label: '值' },
      ],
    })
    const initialOptions = [{ label: '原选项', value: 'a', disabled: true, icon: 'fa-star' }]
    const el = document.createElement('div')
    document.body.appendChild(el)
    const patches: Array<[string, unknown]> = []
    const state = reactive({
      value: { options: initialOptions } as SchemaObject,
    })
    const app: App = createApp({
      render() {
        return h(SchemaControls, {
          nodes: [field],
          value: state.value,
          onPatch: (name: string, value: unknown) => {
            patches.push([name, value])
            state.value = applyPatch(state.value, name, value)
          },
        })
      },
    })
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })

    await flush()
    const root = el.querySelector('[data-panel-control="list-items-editor"]') as HTMLElement
    expect(root).toBeTruthy()
    expect(root.querySelectorAll('.vamis-list-items-editor__row')).toHaveLength(1)

    const addButton = root.querySelector('.vamis-list-items-editor__add') as HTMLButtonElement
    expect(addButton.textContent).toContain('添加选项')
    addButton.click()
    await flush()

    expect(patches.at(-1)?.[0]).toBe('options')
    const afterAdd = patches.at(-1)?.[1] as Array<Record<string, unknown>>
    expect(Array.isArray(afterAdd)).toBe(true)
    expect(afterAdd).toHaveLength(2)
    expect(afterAdd[0]).toEqual({ label: '原选项', value: 'a', disabled: true, icon: 'fa-star' })
    expect(afterAdd[1]).toEqual({ label: '选项', value: '1' })
    expect(afterAdd).not.toBe(initialOptions)

    const labelInput = root.querySelector(
      '.vamis-list-items-editor__row[data-index="0"] .vamis-list-items-editor__input[data-key="label"]',
    ) as HTMLInputElement
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(labelInput, '新名称')
    labelInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()

    const lastPatch = patches.at(-1)!
    expect(lastPatch[0]).toBe('options')
    const edited = lastPatch[1] as Array<Record<string, unknown>>
    expect(edited).toHaveLength(2)
    expect(edited[0]).toEqual({ label: '新名称', value: 'a', disabled: true, icon: 'fa-star' })
    expect(getByPath(state.value, 'options.0.label')).toBe('新名称')
  })
})
