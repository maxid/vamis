// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

import Collapse from '../../vamis/src/renderers/Collapse.vue'
import Switch from '../../vamis/src/renderers/form/Switch.vue'
import InputText from '../../vamis/src/renderers/form/InputText.vue'
import VamisEditor from './VamisEditor.vue'
import { EditorManager } from './manager'
import { BasePlugin, type PanelItem } from './plugin'
import { panelBodyForType } from './panels'
import type { EditorProps } from './types'

registerRenderer({ type: 'collapse', name: 'Collapse', component: Collapse })
registerRenderer({ type: 'switch', name: 'Switch', isFormItem: true, component: Switch })
registerRenderer({ type: 'input-text', name: 'InputText', isFormItem: true, component: InputText })
registerRenderer({ type: 'title-probe', name: 'TitleProbe', component: { render: () => null } })

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function bodyWithTitles(source: SchemaObject[], titles: string[]): SchemaObject[] {
  return source.map((root) => {
    if (root.type !== 'tabs' || !Array.isArray(root.tabs)) return { ...root }
    return {
      ...root,
      tabs: (root.tabs as SchemaObject[]).map((tab, index) => ({
        ...tab,
        title: titles[index] ?? String(tab.title),
        body: Array.isArray(tab.body) ? (tab.body as SchemaObject[]).map((node) => ({ ...node })) : tab.body,
      })),
    }
  })
}

function tabButtons(el: HTMLElement): HTMLButtonElement[] {
  const grid = el.querySelector('aside.vamis-editor-right-panel > div.grid')!
  expect(grid).toBeTruthy()
  return Array.from(grid.querySelectorAll<HTMLButtonElement>('button'))
}

describe('VamisEditor rightTab stable ID', () => {
  it('keeps active tab ID, current body, selection, schema and undo stack when only tab titles change', async () => {
    const basePanel = panelBodyForType('input-text')!
    const titleLang = ref<'zh' | 'en'>('zh')

    class TitleSwitchPlugin extends BasePlugin {
      name = '标题切换探针'
      rendererName = 'title-probe'
      order = -100
      panelBodyCreator = () =>
        titleLang.value === 'zh'
          ? bodyWithTitles(basePanel, ['属性', '外观', '事件'])
          : bodyWithTitles(basePanel, ['Props-EN', 'Style-EN', 'Events-EN'])
    }

    const onChange = vi.fn()
    let exposed: { manager: EditorManager } | null = null
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app = createApp({
      render: () =>
        h(VamisEditor, {
          ref: (instance: unknown) => { exposed = instance as { manager: EditorManager } | null },
          ...({
            value: { type: 'title-probe', label: '业务标题', className: 'keep-me' },
            disableBultinPlugin: true,
            plugins: [TitleSwitchPlugin],
            onChange,
          } satisfies Partial<EditorProps> & Record<string, unknown>),
        }),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush()

    const manager = exposed!.manager
    const buttons = tabButtons(el)
    expect(buttons.map((btn) => btn.textContent?.trim())).toEqual(['属性', '外观', '事件'])
    buttons[1].click()
    await flush()

    expect(tabButtons(el)[1].className).toContain('border-primary')
    expect(el.querySelector('.vamis-editor-right-panel-content .vamis-editor-controls input')).toBeTruthy()

    const activeIdBefore = manager.activeId
    const schemaBefore = JSON.stringify(manager.schema)
    const canUndoBefore = manager.canUndo
    const changesBefore = onChange.mock.calls.length

    titleLang.value = 'en'
    manager.buildPanels()
    await flush()

    const enButtons = tabButtons(el)
    expect(enButtons.map((btn) => btn.textContent?.trim())).toEqual(['Props-EN', 'Style-EN', 'Events-EN'])
    expect(enButtons[1].className).toContain('border-primary')
    expect(enButtons[0].className).not.toContain('border-primary')
    expect(el.querySelector('.vamis-editor-right-panel-content .vamis-editor-controls input')).toBeTruthy()
    expect(el.querySelector('.vamis-editor-right-panel-content')?.textContent).not.toContain('当前组件暂无')

    expect(manager.activeId).toBe(activeIdBefore)
    expect(JSON.stringify(manager.schema)).toBe(schemaBefore)
    expect(JSON.stringify(manager.schema)).not.toContain('__editorId')
    expect(manager.canUndo).toBe(canUndoBefore)
    expect(onChange.mock.calls.length).toBe(changesBefore)

    titleLang.value = 'zh'
    manager.buildPanels()
    await flush()

    const backButtons = tabButtons(el)
    expect(backButtons.map((btn) => btn.textContent?.trim())).toEqual(['属性', '外观', '事件'])
    expect(backButtons[1].className).toContain('border-primary')
    expect(el.querySelector('.vamis-editor-right-panel-content .vamis-editor-controls input')).toBeTruthy()
    expect(manager.activeId).toBe(activeIdBefore)
    expect(JSON.stringify(manager.schema)).toBe(schemaBefore)
    expect(onChange.mock.calls.length).toBe(changesBefore)
  })

  it('falls back to tab titles as IDs for external legacy layouts without __editorId', async () => {
    class LegacyTabsPlugin extends BasePlugin {
      name = '旧版外部面板'
      rendererName = 'legacy-probe'
      panelBody = [
        {
          type: 'tabs',
          tabs: [
            { title: '旧属性', body: [{ type: 'input-text', name: 'title' }] },
            { title: '旧空页', body: [] },
          ],
        },
      ] as SchemaObject[]
    }
    registerRenderer({ type: 'legacy-probe', component: { render: () => null } })

    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp({
      render: () =>
        h(VamisEditor, {
          value: { type: 'legacy-probe', title: 'abc' },
          disableBultinPlugin: true,
          plugins: [LegacyTabsPlugin],
        } satisfies Partial<EditorProps>),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush()

    const buttons = tabButtons(el)
    expect(buttons.map((btn) => btn.textContent?.trim())).toEqual(['旧属性', '旧空页'])
    buttons[1].click()
    await flush()
    expect(tabButtons(el)[1].className).toContain('border-primary')
    expect(el.querySelector('.vamis-editor-right-panel-content')?.textContent).toContain('当前组件暂无旧空页配置')
  })
})
