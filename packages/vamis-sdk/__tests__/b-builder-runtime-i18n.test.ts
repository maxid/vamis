// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator } from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
const rootMounts: Array<{ unmount: () => void; remove: () => void }> = []
const restorePairs: Array<{ locale: 'zh-CN' | 'en-US'; key: string; value: string }> = []

afterEach(async () => {
  while (restorePairs.length) {
    const item = restorePairs.pop()!
    extendLocale(item.locale, { [item.key]: item.value })
  }
  while (rootMounts.length) {
    const item = rootMounts.pop()!
    item.unmount()
    item.remove()
  }
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 12) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: { locale?: string; data?: Record<string, unknown>; env?: Record<string, unknown> } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.locale ? { locale: options.locale } : {}),
      ...(options.data ? { data: options.data } : {}),
    },
    options.env as never,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function mountRoot(
  schema: Record<string, unknown>,
  options: { locale?: string; translate?: (key: string, data?: Record<string, unknown>) => string } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(
    defineComponent({
      setup() {
        return () =>
          h(VamisRoot as never, {
            schema,
            locale: options.locale || 'zh-CN',
            ...(options.translate ? { translate: options.translate } : {}),
          })
      },
    }),
  )
  app.mount(host)
  rootMounts.push({ unmount: () => app.unmount(), remove: () => host.remove() })
  return host
}

function overrideLocale(locale: 'zh-CN' | 'en-US', key: string, value: string) {
  const original = makeTranslator(locale)(key)
  restorePairs.push({ locale, key, value: original === key ? '' : String(original) })
  extendLocale(locale, { [key]: value })
}

function selectedText(select: HTMLSelectElement | null | undefined): string {
  return select?.selectedOptions[0]?.textContent?.trim() || ''
}

function formData(scoped: ReturnType<typeof embed>, name: string): Record<string, any> {
  return (
    (scoped.getComponentByName(name) as { getData?: () => Record<string, any> } | undefined)?.getData?.() || {}
  )
}

const CB_FIELDS = [
  { label: '文本', type: 'text', name: 'text' },
  { label: '选项', type: 'select', name: 'select', options: [{ label: 'A', value: 'a' }] },
]

describe('B-Builder runtime i18n, host overrides and style boundaries', () => {
  it('condition-builder switches built-in Condition copy live and honors host overrides', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'cb-i18n-form',
        actions: [],
        body: [
          {
            type: 'condition-builder',
            id: 'cb-i18n',
            name: 'cb',
            label: '业务标签不翻译',
            showNot: true,
            fields: CB_FIELDS,
            className: 'builder-rt-class',
            style: { color: 'rgb(18, 52, 86)' },
            themeCss: { baseControlClassName: { background: 'rgb(1, 2, 3)' } },
            wrapperCustomStyle: { '.keep-builder-style': { 'letter-spacing': '9px' } },
          },
        ],
      },
      {
        locale: 'zh-CN',
        data: {
          cb: {
            conjunction: 'and',
            children: [{ left: { type: 'field', field: 'select' }, op: 'select_equals', right: '' }],
          },
        },
      },
    )
    await flush()
    const dataBefore = JSON.stringify(formData(scoped, 'cb-i18n-form'))
    expect(host.textContent).toContain('业务标签不翻译')
    expect(host.querySelector('.vamis-cb-group__toolbar button')?.textContent?.trim()).toBe('非')
    expect(selectedText(host.querySelector<HTMLSelectElement>('.vamis-cb-group__conjunction'))).toBe('且')
    expect(selectedText(host.querySelector<HTMLSelectElement>('.vamis-cb-item__field'))).toBe('选项')
    expect(selectedText(host.querySelector<HTMLSelectElement>('.vamis-cb-item__op'))).toBe('等于')
    expect(selectedText(host.querySelector<HTMLSelectElement>('.vamis-condition-value__select'))).toBe('请选择')
    expect(host.querySelector('.vamis-cb-group__add')?.textContent?.trim()).toBe('添加条件')
    expect(host.querySelector('.vamis-cb-group__add-group')?.textContent?.trim()).toBe('添加条件组')
    expect(host.querySelector('.vamis-cb-item__remove')?.getAttribute('aria-label')).toBe('删除')
    const node = host.querySelector('.vamis-condition-builder')?.closest('.vamis-node') as HTMLElement
    expect(node.classList.contains('builder-rt-class')).toBe(true)
    expect(getComputedStyle(node).color).toBe('rgb(18, 52, 86)')
    expect(host.innerHTML).not.toContain('baseControlClassName')
    expect(
      Array.from(document.querySelectorAll('style')).some((style) =>
        (style.textContent || '').includes('.keep-builder-style'),
      ),
    ).toBe(false)

    scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(host.querySelector('.vamis-cb-group__toolbar button')?.textContent?.trim()).toBe('not')
    expect(selectedText(host.querySelector<HTMLSelectElement>('.vamis-cb-group__conjunction'))).toBe('and')
    expect(selectedText(host.querySelector<HTMLSelectElement>('.vamis-cb-item__field'))).toBe('选项')
    expect(selectedText(host.querySelector<HTMLSelectElement>('.vamis-cb-item__op'))).toBe('equals')
    expect(selectedText(host.querySelector<HTMLSelectElement>('.vamis-condition-value__select'))).toBe('Select')
    expect(host.querySelector('.vamis-cb-group__add')?.textContent?.trim()).toBe('add condition')
    expect(host.querySelector('.vamis-cb-group__add-group')?.textContent?.trim()).toBe('add condition group')
    expect(host.querySelector('.vamis-cb-item__remove')?.getAttribute('aria-label')).toBe('Delete')
    expect(host.textContent).toContain('业务标签不翻译')
    expect(JSON.stringify(formData(scoped, 'cb-i18n-form'))).toBe(dataBefore)

    scoped.updateProps({ locale: 'zh-CN' })
    await flush(14)
    expect(host.querySelector('.vamis-cb-group__add')?.textContent?.trim()).toBe('添加条件')
    expect(selectedText(host.querySelector<HTMLSelectElement>('.vamis-condition-value__select'))).toBe('请选择')

    overrideLocale('zh-CN', 'Condition.add_cond', 'HOST_CB_ADD')
    const preset = mount(
      {
        type: 'form',
        id: 'cb-host-form',
        actions: [],
        body: [{ type: 'condition-builder', id: 'cb-host', name: 'cb', fields: CB_FIELDS }],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(preset.host.querySelector('.vamis-cb-group__add')?.textContent?.trim()).toBe('HOST_CB_ADD')

    const root = mountRoot(
      {
        type: 'form',
        id: 'cb-root-form',
        actions: [],
        body: [
          {
            type: 'condition-builder',
            id: 'cb-root',
            name: 'cb',
            fields: CB_FIELDS,
            value: { conjunction: 'and', children: [{ left: { type: 'field', field: '' }, op: 'equal', right: '' }] },
          },
        ],
      },
      {
        locale: 'zh-CN',
        translate: (key) => (key === 'Condition.field_placeholder' ? 'ROOT_CB_FIELD' : key),
      },
    )
    await flush()
    expect(root.querySelector('.vamis-cb-item__field')?.textContent).toContain('ROOT_CB_FIELD')
  }, 60000)

  it('json-schema switches built-in runtime copy live and honors host overrides', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'js-i18n-form',
        actions: [],
        body: [
          {
            type: 'json-schema',
            id: 'js-i18n',
            name: 'payload',
            label: '业务标签不翻译',
            schema: {
              type: 'object',
              properties: {
                kind: { type: 'string', title: '类型' },
                choice: { type: 'string', enum: ['a', 'b'] },
                tags: { type: 'array', title: '标签', items: { type: 'string' } },
              },
            },
            themeCss: { baseControlClassName: { background: 'rgb(1, 2, 3)' } },
            wrapperCustomStyle: { '.keep-builder-style': { 'letter-spacing': '9px' } },
          },
        ],
      },
      { locale: 'zh-CN', data: { payload: { kind: 'x', choice: '' } } },
    )
    await flush()
    const dataBefore = JSON.stringify(formData(scoped, 'js-i18n-form'))
    const rootObject = host.querySelector<HTMLElement>(
      '.vamis-json-schema > .vamis-json-schema-object-wrap > .vamis-json-schema-object',
    )!
    expect(host.textContent).toContain('业务标签不翻译')
    expect(rootObject.querySelector(':scope > .vamis-json-schema-object__add')?.textContent?.trim()).toBe('添加属性')
    expect(selectedText(host.querySelector<HTMLSelectElement>('.vamis-json-schema-field__select'))).toBe('请选择')
    const tagsWrap = host.querySelector<HTMLElement>('.vamis-json-schema-array-wrap')!
    expect(tagsWrap.querySelector('.vamis-json-schema-array-wrap > .vamis-json-schema-object__caret')).toBeTruthy()
    ;(tagsWrap.querySelector<HTMLElement>('.vamis-json-schema-object__caret') as HTMLElement).click()
    await flush(4)
    expect(tagsWrap.querySelector('.vamis-json-schema-object__add')?.textContent?.trim()).toBe('添加项')
    ;(rootObject.querySelector<HTMLButtonElement>(':scope > .vamis-json-schema-object__add') as HTMLButtonElement).click()
    await flush(4)
    const keyInput = rootObject.querySelector<HTMLInputElement>(
      ':scope > .vamis-json-schema-member:last-of-type .vamis-json-schema-member__key input',
    )!
    expect(keyInput.getAttribute('placeholder')).toBe('字段名')
    expect(host.innerHTML).not.toContain('baseControlClassName')
    expect(
      Array.from(document.querySelectorAll('style')).some((style) =>
        (style.textContent || '').includes('.keep-builder-style'),
      ),
    ).toBe(false)
    // 给新增属性一个键名以出现删除按钮并验证 aria 文案
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(keyInput, 'extra')
    keyInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(4)
    expect(host.querySelector('.vamis-json-schema-member__remove')?.getAttribute('aria-label')).toBe('删除')
    const dataAfterAdd = formData(scoped, 'js-i18n-form')
    expect(dataAfterAdd.payload.extra).toBe('')

    scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(rootObject.querySelector(':scope > .vamis-json-schema-object__add')?.textContent?.trim()).toBe('Add property')
    expect(selectedText(host.querySelector<HTMLSelectElement>('.vamis-json-schema-field__select'))).toBe('Select')
    const tagsWrapEn = host.querySelector<HTMLElement>('.vamis-json-schema-array-wrap')!
    expect(tagsWrapEn.querySelector('.vamis-json-schema-object__add')?.textContent?.trim()).toBe('Add item')
    expect(
      rootObject.querySelector<HTMLInputElement>(
        ':scope > .vamis-json-schema-member:last-of-type .vamis-json-schema-member__key input',
      )?.getAttribute('placeholder'),
    ).toBe('Field name')
    expect(host.querySelector('.vamis-json-schema-member__remove')?.getAttribute('aria-label')).toBe('Delete')
    expect(host.textContent).toContain('业务标签不翻译')
    expect(host.textContent).toContain('类型')
    expect(host.textContent).not.toContain('baseControlClassName')
    expect(JSON.stringify(formData(scoped, 'js-i18n-form'))).toBe(JSON.stringify(dataAfterAdd))

    scoped.updateProps({ locale: 'zh-CN' })
    await flush(14)
    expect(rootObject.querySelector(':scope > .vamis-json-schema-object__add')?.textContent?.trim()).toBe('添加属性')
    expect(selectedText(host.querySelector<HTMLSelectElement>('.vamis-json-schema-field__select'))).toBe('请选择')

    overrideLocale('zh-CN', 'JsonSchema.runtime.addProperty', 'HOST_JS_ADD')
    const preset = mount(
      {
        type: 'form',
        id: 'js-host-form',
        actions: [],
        body: [
          {
            type: 'json-schema',
            id: 'js-host',
            name: 'payload',
            schema: { type: 'object', properties: { id: { type: 'number', title: 'ID' } } },
          },
        ],
      },
      { locale: 'zh-CN', data: { payload: {} } },
    )
    await flush()
    expect(preset.host.querySelector('.vamis-json-schema-object__add')?.textContent?.trim()).toBe('HOST_JS_ADD')

    const root = mountRoot(
      {
        type: 'form',
        id: 'js-root-form',
        actions: [],
        body: [
          {
            type: 'json-schema',
            id: 'js-root',
            name: 'payload',
            schema: { type: 'object', properties: { id: { type: 'number', title: 'ID' } } },
          },
        ],
      },
      {
        locale: 'en-US',
        translate: (key) => (key === 'JsonSchema.runtime.addProperty' ? 'ROOT_JS_ADD' : key),
      },
    )
    await flush()
    expect(root.querySelector('.vamis-json-schema-object__add')?.textContent?.trim()).toBe('ROOT_JS_ADD')
  }, 60000)

  it('json-schema-editor switches type/placeholder/required/items copy live and honors host overrides', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'jse-i18n-form',
        actions: [],
        body: [
          {
            type: 'json-schema-editor',
            id: 'jse-i18n',
            name: 'schema',
            label: '业务标签不翻译',
            showRootInfo: true,
            rootTypeMutable: true,
            value: {
              type: 'object',
              properties: {
                id: { type: 'number', title: 'ID' },
                tags: { type: 'array', title: '标签', items: { type: 'string' } },
              },
            },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const dataBefore = JSON.stringify(formData(scoped, 'jse-i18n-form'))
    const rootSelect = host.querySelector<HTMLSelectElement>(
      '.vamis-schema-editor > .vamis-schema-editor-field > .vamis-schema-editor__item .vamis-schema-editor__type',
    )!
    expect(host.textContent).toContain('业务标签不翻译')
    expect(Array.from(rootSelect.options).map((option) => option.textContent?.trim())).toEqual([
      '字符串',
      '数字',
      '整数',
      '布尔',
      '对象',
      '数组',
    ])
    expect(host.querySelector('.vamis-schema-editor__key')?.getAttribute('placeholder')).toBe('字段名')
    expect(host.querySelector('.vamis-schema-editor__title')?.getAttribute('placeholder')).toBe('名称')
    expect(host.querySelector('.vamis-schema-editor__required')?.textContent?.trim()).toBe('必填')
    expect(host.querySelector('.vamis-schema-editor__items-label')?.textContent?.trim()).toBe('成员类型')
    expect(host.querySelector('.vamis-schema-editor__add')?.textContent?.trim()).toBe('添加属性')

    scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(Array.from(rootSelect.options).map((option) => option.textContent?.trim())).toEqual([
      'String',
      'Number',
      'Integer',
      'Boolean',
      'Object',
      'Array',
    ])
    expect(host.querySelector('.vamis-schema-editor__key')?.getAttribute('placeholder')).toBe('Field name')
    expect(host.querySelector('.vamis-schema-editor__title')?.getAttribute('placeholder')).toBe('Title')
    expect(host.querySelector('.vamis-schema-editor__required')?.textContent?.trim()).toBe('Required')
    expect(host.querySelector('.vamis-schema-editor__items-label')?.textContent?.trim()).toBe('Item type')
    expect(host.querySelector('.vamis-schema-editor__add')?.textContent?.trim()).toBe('Add property')
    expect(host.textContent).toContain('业务标签不翻译')
    expect(host.textContent).toContain('标签')
    expect(JSON.stringify(formData(scoped, 'jse-i18n-form'))).toBe(dataBefore)

    scoped.updateProps({ locale: 'zh-CN' })
    await flush(14)
    expect(host.querySelector('.vamis-schema-editor__add')?.textContent?.trim()).toBe('添加属性')
    expect(host.querySelector('.vamis-schema-editor__items-label')?.textContent?.trim()).toBe('成员类型')

    // 空 Schema 占位切换
    const empty = mount(
      {
        type: 'form',
        id: 'jse-empty-form',
        actions: [],
        body: [
          {
            type: 'json-schema-editor',
            id: 'jse-empty',
            name: 'schema',
            value: { type: 'object', properties: {} },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(empty.host.querySelector('.vamis-schema-editor__placeholder')?.textContent?.trim()).toBe('<空>')
    empty.scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(empty.host.querySelector('.vamis-schema-editor__placeholder')?.textContent?.trim()).toBe('<Empty>')

    overrideLocale('zh-CN', 'JsonSchemaEditor.runtime.required', 'HOST_JSE_REQUIRED')
    const preset = mount(
      {
        type: 'form',
        id: 'jse-host-form',
        actions: [],
        body: [
          {
            type: 'json-schema-editor',
            id: 'jse-host',
            name: 'schema',
            value: { type: 'object', properties: { id: { type: 'number', title: 'ID' } } },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(preset.host.querySelector('.vamis-schema-editor__required')?.textContent?.trim()).toBe('HOST_JSE_REQUIRED')

    const root = mountRoot(
      {
        type: 'form',
        id: 'jse-root-form',
        actions: [],
        body: [
          {
            type: 'json-schema-editor',
            id: 'jse-root',
            name: 'schema',
            value: { type: 'object', properties: { id: { type: 'number', title: 'ID' } } },
          },
        ],
      },
      {
        locale: 'en-US',
        translate: (key) => (key === 'JsonSchemaEditor.runtime.addProperty' ? 'ROOT_JSE_ADD' : key),
      },
    )
    await flush()
    expect(root.querySelector('.vamis-schema-editor__add')?.textContent?.trim()).toBe('ROOT_JSE_ADD')
  }, 60000)
})
