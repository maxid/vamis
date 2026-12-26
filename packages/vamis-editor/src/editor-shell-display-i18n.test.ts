// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { makeTranslator, registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => {
  const normalizeEditorValue = (value: unknown) => (typeof value === 'string' ? value : String(value ?? ''))
  return {
    mountCodeEditor: vi.fn(),
    mountDiffEditor: vi.fn(),
    editorHeight: () => '220px',
    normalizeEditorValue,
    syncEditorPlaceholder: vi.fn(),
    syncOverflowHostTheme: vi.fn(),
    applyEditorTheme: vi.fn(),
    mountFormEditor: vi.fn(async (el: HTMLElement, opts: { value?: string }) => {
      const textarea = document.createElement('textarea')
      textarea.setAttribute('data-fake-source-editor', '')
      textarea.value = normalizeEditorValue(opts?.value)
      el.appendChild(textarea)
      const listeners = new Set<() => void>()
      textarea.addEventListener('input', () => {
        for (const fn of [...listeners]) fn()
      })
      return {
        monaco: { editor: { setModelLanguage() {} } },
        editor: {
          getValue: () => textarea.value,
          setValue: (next: string) => {
            textarea.value = next
          },
          getModel: () => ({ getValue: () => textarea.value }),
          updateOptions() {},
          layout() {},
          onDidLayoutChange: () => ({ dispose() {} }),
          onDidChangeModelContent: (fn: () => void) => {
            listeners.add(fn)
            return { dispose: () => listeners.delete(fn) }
          },
          onDidFocusEditorWidget: () => ({ dispose() {} }),
          onDidBlurEditorWidget: () => ({ dispose() {} }),
        },
        dispose() {
          textarea.remove()
        },
      }
    }),
  }
})

import VamisEditor from './VamisEditor.vue'
import { crudPanelBody, panelTabDescriptorsForBody, panelTabTitlesForBody } from './panels'
import { BasePlugin } from './plugin'
import type { EditorManager } from './manager'
import type { EditorProps } from './types'
import './builtins'

registerRenderer({ type: 'crud-tabs-probe', name: 'CrudTabsProbe', component: { render: () => null } })
registerRenderer({ type: 'common-groups-probe', name: 'CommonGroupsProbe', component: { render: () => null } })

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function rightTabs(el: HTMLElement): HTMLButtonElement[] {
  return Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel > div.grid button.border-b-2'))
}

function leftHeading(el: HTMLElement): string {
  return (el.querySelector('.vamis-editor-left-panel h2')?.textContent || '').trim()
}

function previewText(el: HTMLElement): string {
  return (el.querySelector('.vamis-editor-preview-btn')?.textContent || '').trim()
}

function mountOne(props: Record<string, unknown>): { el: HTMLElement; exposed: { manager: EditorManager } } {
  let exposed: { manager: EditorManager } | null = null
  const el = document.createElement('div')
  document.body.appendChild(el)
  const app: App = createApp({
    render: () =>
      h(VamisEditor, {
        ref: (instance: unknown) => { exposed = instance as { manager: EditorManager } | null },
        ...props,
      } as Partial<EditorProps> & Record<string, unknown>),
  })
  app.use(createPinia())
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return { el, get exposed() { return exposed! } }
}

describe('VamisEditor shell display copy i18n (G3D-a)', () => {
  it('translates left panel titles, standard right tabs and preview/edit button in real DOM across zh→en→zh while preserving Manager, rightTab, schema, undo and source draft', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const schema: SchemaObject = { type: 'button', label: '业务按钮原名', onEvent: { click: { actions: [] } } }
    const snapshot = JSON.stringify(schema)
    const { el, exposed } = mountOne({ value: schema, vamisEnv, onChange })
    await flush()

    const managerBefore = exposed.manager
    expect(leftHeading(el)).toBe('组件')
    expect(rightTabs(el).map((b) => b.textContent?.trim())).toEqual(['属性', '外观', '事件'])
    expect(previewText(el)).toBe('预览')

    el.querySelector<HTMLButtonElement>('[data-rail-key="outline"]')!.click()
    await flush()
    expect(leftHeading(el)).toBe('视图结构')
    el.querySelector<HTMLButtonElement>('[data-rail-key="source"]')!.click()
    await flush()
    expect(leftHeading(el)).toBe('源码')
    el.querySelector<HTMLButtonElement>('[data-rail-key="globals"]')!.click()
    await flush()
    expect(leftHeading(el)).toBe('全局变量')

    rightTabs(el)[2].click()
    await flush()
    expect(rightTabs(el)[2].className).toContain('border-primary')
    expect(exposed.manager.activeId).toBeTruthy()

    el.querySelector<HTMLButtonElement>('[data-rail-key="source"]')!.click()
    await flush()
    const draft = el.querySelector<HTMLTextAreaElement>('textarea[data-fake-source-editor]')
    expect(draft).toBeTruthy()
    draft!.value = 'label: "未提交外壳草稿-XYZ\n'
    draft!.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()

    const activeIdBefore = exposed.manager.activeId
    const canUndoBefore = exposed.manager.canUndo
    const modelBefore = JSON.stringify(exposed.manager.value)
    const changesBefore = onChange.mock.calls.length

    vamisEnv.locale = 'en'
    await flush()

    expect(exposed.manager).toBe(managerBefore)
    expect(leftHeading(el)).toBe('Source')
    expect(rightTabs(el).map((b) => b.textContent?.trim())).toEqual(['Properties', 'Appearance', 'Events'])
    expect(rightTabs(el)[2].className).toContain('border-primary')
    expect(previewText(el)).toBe('Preview')

    el.querySelector<HTMLButtonElement>('[data-rail-key="components"]')!.click()
    await flush()
    expect(leftHeading(el)).toBe('Components')
    el.querySelector<HTMLButtonElement>('[data-rail-key="outline"]')!.click()
    await flush()
    expect(leftHeading(el)).toBe('Outline')
    el.querySelector<HTMLButtonElement>('[data-rail-key="globals"]')!.click()
    await flush()
    expect(leftHeading(el)).toBe('Global Variables')
    expect(el.querySelector('[data-editor-canvas]')?.textContent).toContain('业务按钮原名')

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(rightTabs(el).map((b) => b.textContent?.trim())).toEqual(['属性', '外观', '事件'])
    expect(rightTabs(el)[2].className).toContain('border-primary')
    expect(leftHeading(el)).toBe('全局变量')
    expect(previewText(el)).toBe('预览')

    expect(exposed.manager).toBe(managerBefore)
    expect(exposed.manager.activeId).toBe(activeIdBefore)
    expect(JSON.stringify(exposed.manager.value)).toBe(modelBefore)
    expect(JSON.stringify(schema)).toBe(snapshot)
    expect(exposed.manager.canUndo).toBe(canUndoBefore)
    expect(onChange.mock.calls.length).toBe(changesBefore)
  })

  it('translates CRUD general/api/other tab labels by stable tab id while keeping legacy Chinese APIs and rightTab id intact', async () => {
    expect(panelTabTitlesForBody(crudPanelBody())).toEqual(['常规', '接口', '外观', '事件', '其他'])
    expect(panelTabDescriptorsForBody(crudPanelBody()).map((t) => t.id)).toEqual([
      'general', 'api', 'appearance', 'events', 'other',
    ])

    class CrudTabsPlugin extends BasePlugin {
      name = 'CRUD tabs probe'
      rendererName = 'crud-tabs-probe'
      panelBody = crudPanelBody() as SchemaObject[]
    }
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, exposed } = mountOne({
      value: { type: 'crud-tabs-probe', title: '业务CRUD标题' },
      plugins: [CrudTabsPlugin],
      disableBultinPlugin: true,
      vamisEnv,
    })
    await flush()

    expect(rightTabs(el).map((b) => b.textContent?.trim())).toEqual(['常规', '接口', '外观', '事件', '其他'])
    rightTabs(el)[1].click()
    await flush()
    expect(rightTabs(el)[1].className).toContain('border-primary')

    vamisEnv.locale = 'en-US'
    await flush()
    expect(rightTabs(el).map((b) => b.textContent?.trim())).toEqual(['General', 'API', 'Appearance', 'Events', 'Other'])
    expect(rightTabs(el)[1].className).toContain('border-primary')
    expect(exposed.manager.value.title).toBe('业务CRUD标题')
  })

  it('translates basic/state/validation/other-properties group display copies without touching custom groups, business labels or stable ids', async () => {
    class CommonGroupsPlugin extends BasePlugin {
      name = 'common groups probe'
      rendererName = 'common-groups-probe'
      panelBody = [
        {
          type: 'tabs',
          tabs: [
            {
              __editorId: 'properties',
              title: '属性',
              body: [
                { type: 'collapse', __editorId: 'basic', title: '基本', collapsed: false, body: [{ type: 'input-text', name: 'customText', label: '业务自定义标签' }] },
                { type: 'collapse', __editorId: 'state', title: '状态', collapsed: false, body: [] },
                { type: 'collapse', __editorId: 'validation', title: '校验', collapsed: false, body: [] },
                { type: 'collapse', __editorId: 'other-properties', title: '其他属性', collapsed: false, body: [{ type: 'input-text', name: 'otherField', label: '其他业务字段' }] },
                { type: 'collapse', __editorId: 'biz-only-group', title: '业务专属组', collapsed: false, body: [] },
              ],
            },
          ],
        },
      ] as SchemaObject[]
    }
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, exposed } = mountOne({
      value: { type: 'common-groups-probe', customText: '保留业务文本' },
      plugins: [CommonGroupsPlugin],
      disableBultinPlugin: true,
      vamisEnv,
      onChange,
    })
    await flush()

    const titles = () =>
      Array.from(el.querySelectorAll('.vamis-editor-right-panel .vamis-collapse__title')).map((n) => n.textContent?.trim())
    expect(titles()).toEqual(['基本', '状态', '校验', '其他属性', '业务专属组'])

    vamisEnv.locale = 'en-US'
    await flush()
    expect(titles()).toEqual(['Basic', 'State', 'Validation', 'Other properties', '业务专属组'])
    expect(el.querySelector('.vamis-editor-right-panel')?.textContent).toContain('业务自定义标签')
    expect(exposed.manager.value.customText).toBe('保留业务文本')
    expect(onChange).not.toHaveBeenCalled()

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(titles()).toEqual(['基本', '状态', '校验', '其他属性', '业务专属组'])
  })

  it('keeps side-by-side VamisEditor instances isolated and lets host translate override shell strings', async () => {
    const envA = reactive({ locale: 'zh-CN' })
    const envB = reactive({
      locale: 'en-US',
      translate: (str: string, data?: Record<string, unknown>) =>
        str === 'Editor.tab.properties' ? 'HostShellProps' : makeTranslator(envB.locale)(str, data),
    })
    const wrap = document.createElement('div')
    document.body.appendChild(wrap)
    const app: App = createApp(
      defineComponent({
        setup() {
          return () =>
            h('div', { class: 'dual-editors' }, [
              h(VamisEditor, { key: 'a', value: { type: 'button', label: '甲按钮' }, vamisEnv: envA }),
              h(VamisEditor, { key: 'b', value: { type: 'button', label: '乙按钮' }, vamisEnv: envB }),
            ])
        },
      }),
    )
    app.use(createPinia())
    app.mount(wrap)
    cleanups.push(() => {
      app.unmount()
      wrap.remove()
    })
    await flush()

    const editorRoots = Array.from(wrap.querySelectorAll<HTMLElement>('.vamis-editor-shell'))
    expect(editorRoots).toHaveLength(2)
    const [rootA, rootB] = editorRoots
    expect(leftHeading(rootA)).toBe('组件')
    expect(leftHeading(rootB)).toBe('Components')
    expect(rightTabs(rootA).map((b) => b.textContent?.trim())).toEqual(['属性', '外观', '事件'])
    expect(rightTabs(rootB).map((b) => b.textContent?.trim())).toEqual(['HostShellProps', 'Appearance', 'Events'])

    envA.locale = 'en-US'
    await flush()
    expect(rightTabs(rootA).map((b) => b.textContent?.trim())).toEqual(['Properties', 'Appearance', 'Events'])
    expect(rightTabs(rootB).map((b) => b.textContent?.trim())).toEqual(['HostShellProps', 'Appearance', 'Events'])
    expect(leftHeading(rootB)).toBe('Components')
  })
})
