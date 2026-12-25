// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App, type Ref } from 'vue'
import { provideData, provideValueHost, resolveRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import './builtins'
import RemarkSwitchControl from './RemarkSwitchControl.vue'
import SchemaControls from './SchemaControls.vue'
import {
  remarkField,
  registerPanelSpecialControls,
} from './panel-special-controls'
import {
  createRemarkDialogDraft,
  defaultRemarkValue,
  isRemarkSwitchChecked,
  mergeRemarkDialogDraft,
  remarkSwitchWriteValue,
} from './remark-control'
import { buildPanelBody, formPanelBody } from './panel-metadata'
import { crudPanelBody } from './panels'
import { PagePlugin } from './builtins'
import { EditorManager } from './manager'

const DEFAULT_REMARK = {
  icon: 'fa fa-question-circle',
  trigger: ['hover'],
  className: 'Remark--warning',
  placement: 'top',
}

const apps: Array<{ app: App; el: HTMLElement }> = []

afterEach(async () => {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.el.remove()
  }
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function mountComponent(component: unknown, schema: SchemaObject, initialData: SchemaObject) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const calls: Array<[string, unknown]> = []
  const data: Ref<SchemaObject> = ref({ ...initialData })
  const app = createApp(
    defineComponent({
      setup() {
        provideData(data)
        provideValueHost({
          setValue(name, value) {
            calls.push([name, value])
            const next = { ...data.value }
            if (value === undefined) delete next[name]
            else next[name] = value
            data.value = next
          },
        })
        return () => h(component as never, { schema })
      },
    }),
  )
  app.mount(el)
  apps.push({ app, el })
  return { el, calls, data }
}

function setNativeValue(target: Element | null, value: string) {
  if (!target) throw new Error('Input target not found')
  ;(target as HTMLInputElement).value = value
  target.dispatchEvent(new Event('input', { bubbles: true }))
}

function click(target: Element | null) {
  if (!target) throw new Error('Click target not found')
  ;(target as HTMLElement).click()
}

function findDialog(): HTMLElement | null {
  return document.body.querySelector('[role="dialog"]')
}

function dialogButton(text: string): HTMLElement {
  const dialog = findDialog()
  const btn = Array.from(dialog?.querySelectorAll('button') || []).find(
    (item) => item.textContent?.trim() === text,
  )
  if (!btn) throw new Error(`Dialog button ${text} not found`)
  return btn
}

function rowSwitchInput(root: ParentNode): HTMLInputElement {
  const input = root.querySelector('.vamis-switch input[type="checkbox"]')
  if (!input) throw new Error('Row switch input not found')
  return input as HTMLInputElement
}

function rowSettingEntry(root: ParentNode): HTMLElement | null {
  return root.querySelector('[data-action="edit-remark"]')
}

function collectFields(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    for (const key of ['body', 'tabs', 'controls']) {
      if (Array.isArray(item[key])) collectFields(item[key], out)
    }
  }
  return out
}

function tabBody(panel: SchemaObject[], title: string): SchemaObject[] {
  const tabsRoot = panel[0]
  const tabs = tabsRoot.tabs as SchemaObject[]
  const tab = tabs.find((item) => item.title === title)!
  return tab.body as SchemaObject[]
}

describe('remark-control helpers', () => {
  it('matches Amis checked condition and default / delete write values', () => {
    expect(isRemarkSwitchChecked(undefined)).toBe(false)
    expect(isRemarkSwitchChecked(null)).toBe(false)
    expect(isRemarkSwitchChecked(false)).toBe(false)
    expect(isRemarkSwitchChecked({})).toBe(true)
    expect(isRemarkSwitchChecked('旧字符串')).toBe(true)

    expect(defaultRemarkValue()).toEqual(DEFAULT_REMARK)
    expect(defaultRemarkValue()).not.toBe(defaultRemarkValue())
    expect(defaultRemarkValue().trigger).not.toBe(defaultRemarkValue().trigger)

    expect(remarkSwitchWriteValue(undefined, true)).toEqual(DEFAULT_REMARK)
    expect(remarkSwitchWriteValue({ icon: 'fa fa-star', custom: 1 }, true)).toEqual({
      icon: 'fa fa-star',
      custom: 1,
    })
    expect(remarkSwitchWriteValue(DEFAULT_REMARK, false)).toBeUndefined()
  })

  it('builds draft from flat / legacy values and merges preserving unexposed keys', () => {
    const original = {
      icon: 'fa fa-question-circle',
      trigger: ['hover'],
      className: 'Remark--warning',
      placement: 'top',
      tooltipTheme: 'dark',
      offset: [0, 10],
      customKey: 'keep-me',
    }
    const draft = createRemarkDialogDraft(original)
    expect(draft).toMatchObject({
      title: '',
      content: '',
      placement: 'top',
      icon: 'fa fa-question-circle',
      className: 'Remark--warning',
      trigger: ['hover'],
      rootClose: false,
    })
    draft.title = '提示A'
    draft.content = '内容B'
    draft.placement = 'right'
    draft.trigger = ['hover', 'click']
    draft.rootClose = true

    const merged = mergeRemarkDialogDraft(original, draft)
    expect(merged).toEqual({
      ...original,
      title: '提示A',
      content: '内容B',
      placement: 'right',
      trigger: ['hover', 'click'],
      rootClose: true,
    })
    expect(merged.trigger).not.toBe(draft.trigger)
    expect(original).not.toHaveProperty('title')

    const withoutClick = mergeRemarkDialogDraft(
      { ...merged, rootClose: false },
      { ...draft, trigger: ['hover'] },
    )
    expect(withoutClick.rootClose).toBe(false)

    expect(mergeRemarkDialogDraft('纯文本提示', createRemarkDialogDraft('纯文本提示')).content).toBe(
      '纯文本提示',
    )
    expect(mergeRemarkDialogDraft(null, { ...draft, trigger: [] }).trigger).toEqual(['hover'])
    expect(mergeRemarkDialogDraft([1, 2], draft).trigger).toEqual(['hover', 'click'])
  })
})

describe('remarkField registration and panel applicability', () => {
  it('registers remark-switch-control renderer and returns custom field schema', () => {
    registerPanelSpecialControls()
    registerPanelSpecialControls()
    expect(remarkField('labelRemark', '标题提示')).toMatchObject({
      type: 'remark-switch-control',
      name: 'labelRemark',
      label: '标题提示',
      panelCustomControl: true,
    })
    expect(resolveRenderer('remark-switch-control')).toBeTruthy()
  })

  it('adds labelRemark before remark in form item 属性 基本 group and never on Form / 外观', () => {
    for (const type of [
      'input-text',
      'input-number',
      'select',
      'textarea',
      'input-date',
      'switch',
      'checkbox',
    ]) {
      const property = tabBody(buildPanelBody(type)!, '属性')
      const basic = property.find((node) => node.title === '基本')!.body as SchemaObject[]
      const labelIdx = basic.findIndex((node) => node.name === 'labelRemark')
      const remarkIdx = basic.findIndex((node) => node.name === 'remark')
      expect(labelIdx, `${type} labelRemark`).toBeGreaterThan(-1)
      expect(remarkIdx, `${type} remark`).toBeGreaterThan(labelIdx)
      expect(basic[labelIdx]).toMatchObject({
        type: 'remark-switch-control',
        label: '标题提示',
        panelCustomControl: true,
      })
      expect(basic[remarkIdx]).toMatchObject({
        type: 'remark-switch-control',
        label: '控件提示',
        panelCustomControl: true,
      })
      const placeholderIdx = basic.findIndex((node) => node.name === 'placeholder')
      if (placeholderIdx >= 0) expect(remarkIdx).toBeLessThan(placeholderIdx)

      const appearance = tabBody(buildPanelBody(type)!, '外观')
      const appearanceNames = collectFields(appearance)
        .map((node) => node.name)
        .filter(Boolean)
      expect(appearanceNames).not.toContain('labelRemark')
      expect(appearanceNames).not.toContain('remark')
    }

    for (const panel of [formPanelBody(), crudPanelBody()]) {
      const names = collectFields(panel).map((node) => node.name).filter(Boolean)
      expect(names).not.toContain('labelRemark')
      expect(names.filter((name) => name === 'remark')).toHaveLength(0)
    }
  })
})

describe('RemarkSwitchControl component', () => {
  it('toggles default object / deletes key and only shows 设置 when on', async () => {
    const mounted = mountComponent(
      RemarkSwitchControl,
      remarkField('remark', '控件提示'),
      {},
    )
    expect(mounted.el.querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('控件提示')
    expect(rowSwitchInput(mounted.el).checked).toBe(false)
    expect(rowSettingEntry(mounted.el)).toBeNull()

    click(rowSwitchInput(mounted.el))
    await flush()
    expect(mounted.calls.at(-1)).toEqual(['remark', DEFAULT_REMARK])
    expect(mounted.data.value.remark).toEqual(DEFAULT_REMARK)
    expect(rowSwitchInput(mounted.el).checked).toBe(true)
    expect(rowSettingEntry(mounted.el)?.textContent?.trim()).toContain('设置')

    click(rowSwitchInput(mounted.el))
    await flush()
    expect(mounted.calls.at(-1)).toEqual(['remark', undefined])
    expect('remark' in mounted.data.value).toBe(false)
    expect(rowSettingEntry(mounted.el)).toBeNull()
  })

  it('opens dialog with Amis fields, conditionally shows rootClose and confirms merged values', async () => {
    const initialRemark = {
      ...DEFAULT_REMARK,
      tooltipTheme: 'light',
      tooltip: { placement: 'top' },
    }
    const mounted = mountComponent(
      RemarkSwitchControl,
      remarkField('remark', '控件提示'),
      { remark: initialRemark },
    )
    click(rowSettingEntry(mounted.el))
    await flush()

    const dialog = findDialog()!
    expect(dialog).toBeTruthy()
    expect(dialog.textContent).toContain('控件提示')
    expect(dialog.className).toContain('vamis-remark-dialog')
    expect(dialog.getAttribute('data-slot')).toBe('dialog-content')
    expect(dialog.className).toContain('w-[800px]')

    const classInput = dialog.querySelector('input[data-field="className"]') as HTMLInputElement
    expect(classInput.tagName).toBe('INPUT')
    expect(classInput.type).toBe('text')
    expect(classInput.value).toBe('Remark--warning')
    expect(dialog.querySelector('select[name="className"]')).toBeNull()

    const titleInput = dialog.querySelector('input[data-field="title"]') as HTMLInputElement
    expect(titleInput.placeholder).toBe('请输入提示标题')
    const placementButtons = Array.from(
      dialog.querySelectorAll('[data-field="placement"] button'),
    )
    expect(placementButtons.map((b) => b.textContent?.trim())).toEqual(['上', '下', '左', '右'])
    expect(placementButtons[0].getAttribute('aria-pressed')).toBe('true')

    expect(dialog.textContent).not.toContain('点击空白关闭')
    click(dialog.querySelector('[data-action="toggle-trigger"]'))
    await flush()
    const clickCheckbox = dialog.querySelector(
      '[data-value="click"]',
    ) as HTMLElement
    expect(clickCheckbox).toBeTruthy()
    click(clickCheckbox)
    await flush()
    expect(dialog.textContent).toContain('点击空白关闭')

    setNativeValue(titleInput, '提示A')
    setNativeValue(dialog.querySelector('textarea[data-field="content"]'), '内容B')
    click(placementButtons[3])
    await flush()
    expect(placementButtons[3].getAttribute('aria-pressed')).toBe('true')
    expect(placementButtons[3].className).toContain('is-active')

    const rootCloseInput = dialog.querySelector(
      '[data-field="rootClose"] input[type="checkbox"]',
    ) as HTMLInputElement
    click(rootCloseInput)
    await flush()

    click(dialogButton('确认'))
    await flush()

    expect(findDialog()).toBeNull()
    expect(mounted.calls.at(-1)).toEqual([
      'remark',
      {
        icon: 'fa fa-question-circle',
        trigger: ['hover', 'click'],
        className: 'Remark--warning',
        placement: 'right',
        tooltipTheme: 'light',
        tooltip: { placement: 'top' },
        title: '提示A',
        content: '内容B',
        rootClose: true,
      },
    ])
  })

  it('cancel discards draft and reopen resets it; labelRemark uses 标题提示 labels', async () => {
    const initial = { ...DEFAULT_REMARK, title: '原题', content: '原文' }
    const mounted = mountComponent(
      RemarkSwitchControl,
      remarkField('labelRemark', '标题提示'),
      { labelRemark: initial },
    )
    expect(mounted.el.querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('标题提示')

    click(rowSettingEntry(mounted.el))
    await flush()
    let dialog = findDialog()!
    expect(dialog.textContent).toContain('标题提示')
    expect((dialog.querySelector('input[data-field="title"]') as HTMLInputElement).value).toBe('原题')
    setNativeValue(dialog.querySelector('input[data-field="title"]'), '别的标题')
    await flush()
    click(dialogButton('取消'))
    await flush()
    expect(findDialog()).toBeNull()
    expect(mounted.calls).toHaveLength(0)
    expect(mounted.data.value.labelRemark).toEqual(initial)

    click(rowSettingEntry(mounted.el))
    await flush()
    dialog = findDialog()!
    expect((dialog.querySelector('input[data-field="title"]') as HTMLInputElement).value).toBe('原题')
    setNativeValue(dialog.querySelector('input[data-field="title"]'), '确认标题')
    await flush()
    click(dialogButton('确认'))
    await flush()
    expect(mounted.calls).toHaveLength(1)
    expect((mounted.calls[0][1] as SchemaObject).title).toBe('确认标题')
    expect(mounted.data.value.labelRemark).toEqual({
      ...DEFAULT_REMARK,
      title: '确认标题',
      content: '原文',
    })
  })
})

describe('Page / FormItem panel integration with EditorManager', () => {
  function mountPanelControls(initialSchema: SchemaObject, nodes: SchemaObject[]) {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const manager = new EditorManager({ disableBultinPlugin: true, autoFocus: true }, initialSchema)
    const app = createApp(
      defineComponent({
        setup() {
          return () =>
            h(SchemaControls, {
              nodes,
              value: (() => {
                void manager.state.version
                return manager.activeNode?.schema || {}
              })(),
              onPatch: (field: string, value: unknown) => {
                manager.updateField(manager.activeId, field, value)
              },
            })
        },
      }),
    )
    app.mount(el)
    apps.push({ app, el })
    return { el, manager }
  }

  it('Page 控件提示 switch + dialog round-trip preserves title/regions and supports undo/redo', async () => {
    const initial: SchemaObject = {
      type: 'page',
      title: 'Simple Form Page',
      regions: ['header', 'body'],
      body: [],
    }
    const managerProbe = new EditorManager({}, initial)
    const pagePlugin = new PagePlugin(managerProbe)
    const propertyGroups = tabBody(pagePlugin.panelBody!, '属性')
    const basicGroup = propertyGroups.find((node) => node.title === '基本')!
    const basicNodes = (basicGroup.body as SchemaObject[]).filter((node) => node.name === 'remark')

    const { el, manager } = mountPanelControls(initial, basicNodes)
    await flush()

    const row = () => el.querySelector('[data-panel-control="remark-switch-control"][data-name="remark"]') as HTMLElement
    expect(row()).toBeTruthy()
    expect(row().querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('控件提示')
    expect(rowSwitchInput(row()).checked).toBe(false)
    expect(rowSettingEntry(row())).toBeNull()

    click(rowSwitchInput(row()))
    await flush()
    let nodeSchema = manager.getSchema(manager.activeId)
    expect(nodeSchema.remark).toEqual(DEFAULT_REMARK)
    expect(nodeSchema.regions).toEqual(['header', 'body'])
    expect(nodeSchema.title).toBe('Simple Form Page')
    expect(rowSettingEntry(row())).not.toBeNull()

    click(rowSettingEntry(row()))
    await flush()
    const dialog = findDialog()!
    setNativeValue(dialog.querySelector('input[data-field="title"]'), '提示A')
    setNativeValue(dialog.querySelector('textarea[data-field="content"]'), '内容B')
    click(Array.from(dialog.querySelectorAll('[data-field="placement"] button')).find((b) => b.textContent?.trim() === '右')!)
    click(dialog.querySelector('[data-action="toggle-trigger"]'))
    await flush()
    click(dialog.querySelector('[data-value="click"]'))
    await flush()
    click(dialog.querySelector('[data-field="rootClose"] input[type="checkbox"]'))
    await flush()
    click(dialogButton('确认'))
    await flush()

    nodeSchema = manager.getSchema(manager.activeId)
    expect(nodeSchema.remark).toEqual({
      ...DEFAULT_REMARK,
      placement: 'right',
      title: '提示A',
      content: '内容B',
      trigger: ['hover', 'click'],
      rootClose: true,
    })
    expect(nodeSchema.title).toBe('Simple Form Page')
    expect(nodeSchema.regions).toEqual(['header', 'body'])

    click(rowSettingEntry(row()))
    await flush()
    setNativeValue(findDialog()!.querySelector('input[data-field="title"]'), '别的标题')
    await flush()
    click(dialogButton('取消'))
    await flush()
    expect(manager.getSchema(manager.activeId).remark).toMatchObject({ title: '提示A' })

    click(rowSwitchInput(row()))
    await flush()
    nodeSchema = manager.getSchema(manager.activeId)
    expect('remark' in nodeSchema).toBe(false)
    expect(rowSettingEntry(row())).toBeNull()

    manager.undo()
    await flush()
    expect(manager.getSchema(manager.activeId).remark).toMatchObject({ title: '提示A', rootClose: true })
    manager.undo()
    await flush()
    expect(manager.getSchema(manager.activeId).remark).toEqual(DEFAULT_REMARK)
    manager.undo()
    await flush()
    expect('remark' in manager.getSchema(manager.activeId)).toBe(false)

    manager.redo()
    await flush()
    expect(manager.getSchema(manager.activeId).remark).toEqual(DEFAULT_REMARK)
    manager.redo()
    await flush()
    expect(manager.getSchema(manager.activeId).remark).toMatchObject({ title: '提示A' })
    manager.redo()
    await flush()
    expect('remark' in manager.getSchema(manager.activeId)).toBe(false)
  })

  it('Page switch never dirties regions when regions is omitted initially', async () => {
    const initial: SchemaObject = { type: 'page', title: '无 regions 页面', body: [] }
    const managerProbe = new EditorManager({}, initial)
    const pagePlugin = new PagePlugin(managerProbe)
    const propertyGroups = tabBody(pagePlugin.panelBody!, '属性')
    const basicNodes = (propertyGroups.find((node) => node.title === '基本')!.body as SchemaObject[]).filter(
      (node) => node.name === 'remark',
    )

    const { el, manager } = mountPanelControls(initial, basicNodes)
    await flush()

    const row = el.querySelector('[data-panel-control="remark-switch-control"][data-name="remark"]') as HTMLElement
    expect(row).toBeTruthy()
    click(rowSwitchInput(row))
    await flush()

    const nodeSchema = manager.getSchema(manager.activeId)
    expect(nodeSchema.remark).toEqual(DEFAULT_REMARK)
    expect('regions' in nodeSchema).toBe(false)
    expect(nodeSchema.title).toBe('无 regions 页面')
  })

  it('input-text panel keeps labelRemark and remark independent in schema', async () => {
    const inputPanel = buildPanelBody('input-text')!
    const basicGroup = tabBody(inputPanel, '属性').find((node) => node.title === '基本')!
    const basicNodes = (basicGroup.body as SchemaObject[]).filter(
      (node) => node.name === 'labelRemark' || node.name === 'remark',
    )
    const initial: SchemaObject = { type: 'input-text', name: 'title', label: '标题' }
    const { el, manager } = mountPanelControls(initial, basicNodes)
    await flush()

    const rowFor = (name: string) =>
      el.querySelector(`[data-panel-control="remark-switch-control"][data-name="${name}"]`) as HTMLElement
    expect(rowFor('labelRemark')).toBeTruthy()
    expect(rowFor('remark')).toBeTruthy()

    click(rowSwitchInput(rowFor('labelRemark')))
    await flush()
    click(rowSwitchInput(rowFor('remark')))
    await flush()

    let nodeSchema = manager.getSchema(manager.activeId)
    expect(nodeSchema.labelRemark).toEqual(DEFAULT_REMARK)
    expect(nodeSchema.remark).toEqual(DEFAULT_REMARK)
    expect(nodeSchema.type).toBe('input-text')
    expect(nodeSchema.name).toBe('title')
    expect(nodeSchema.label).toBe('标题')

    click(rowSettingEntry(rowFor('labelRemark')))
    await flush()
    expect(findDialog()?.textContent).toContain('标题提示')
    setNativeValue(findDialog()!.querySelector('input[data-field="title"]'), '标签标题')
    setNativeValue(findDialog()!.querySelector('textarea[data-field="content"]'), '标签内容')
    click(dialogButton('确认'))
    await flush()

    click(rowSettingEntry(rowFor('remark')))
    await flush()
    expect(findDialog()?.textContent).toContain('控件提示')
    setNativeValue(findDialog()!.querySelector('input[data-field="title"]'), '控件标题')
    setNativeValue(findDialog()!.querySelector('textarea[data-field="content"]'), '控件内容')
    click(Array.from(findDialog()!.querySelectorAll('[data-field="placement"] button')).find((b) => b.textContent?.trim() === '下')!)
    click(dialogButton('确认'))
    await flush()

    nodeSchema = manager.getSchema(manager.activeId)
    expect(nodeSchema.labelRemark).toEqual({
      ...DEFAULT_REMARK,
      title: '标签标题',
      content: '标签内容',
    })
    expect(nodeSchema.remark).toMatchObject({
      title: '控件标题',
      content: '控件内容',
      placement: 'bottom',
    })

    click(rowSwitchInput(rowFor('remark')))
    await flush()
    nodeSchema = manager.getSchema(manager.activeId)
    expect('remark' in nodeSchema).toBe(false)
    expect(nodeSchema.labelRemark).toMatchObject({ title: '标签标题' })
  })
})
