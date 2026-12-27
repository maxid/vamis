// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { ComponentPropertyContract } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { BasePlugin, type RegionConfig } from './plugin'
import { flush, fieldInput, mountBl01Editor, setInputValue } from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const HOST_PROPS: ComponentPropertyContract[] = [
  { name: 'hostOnlyLabel', labelKey: 'Editor.styleContract.cap.font', valueType: 'string', edit: 'auto' },
]

class GroupHostPlugin extends BasePlugin {
  static id = 'BFormCoreGroupHostPlugin'
  static scene = ['global', 'layout']
  rendererName = 'group'
  name = '宿主组插件'
  description = '宿主显式属性/事件/样式接管测试'
  panelTitle = '宿主组设置'
  contractPanelLayout = true
  properties = HOST_PROPS
  events = [{ eventName: 'hostCustomEvt', eventLabel: '宿主专属事件' }]
  styles: never[] = []
  regions: RegionConfig[] = []
  panelBody = [
    {
      type: 'tabs',
      tabsMode: 'line',
      tabs: [
        { __editorId: 'properties', title: '属性', body: [{ type: 'contract-property', name: 'hostOnlyLabel' }] },
        { __editorId: 'appearance', title: '外观', body: [] },
        { __editorId: 'events', title: '事件', body: [{ type: 'event-editor', name: 'onEvent', label: '事件配置' }] },
      ],
    },
  ]
}

class FieldSetHostEmptyPlugin extends BasePlugin {
  static id = 'BFormCoreFieldSetHostEmptyPlugin'
  static scene = ['global', 'layout']
  rendererName = 'fieldset'
  name = '宿主空接管字段集'
  description = '宿主显式空数组接管测试'
  panelTitle = '宿主空面板'
  contractPanelLayout = true
  properties: ComponentPropertyContract[] = []
  events: never[] = []
  styles: never[] = []
  panelBody = [
    {
      type: 'tabs',
      tabsMode: 'line',
      tabs: [
        { __editorId: 'properties', title: '属性', body: [] },
        { __editorId: 'appearance', title: '外观', body: [] },
        { __editorId: 'events', title: '事件', body: [{ type: 'event-editor', name: 'onEvent', label: '事件配置' }] },
      ],
    },
  ]
}

describe('B-FormCore host explicit properties/events/styles override priority', () => {
  it('lets host properties/events/styles (including explicit []) override group/fieldset built-in contracts in Manager and real VamisEditor with undo/redo', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = await mountBl01Editor(
      { type: 'group', label: '原组标题', direction: 'vertical', body: [{ type: 'input-text', name: 'a' }] },
      { vamisEnv, disableBuiltinPlugin: true, plugins: [GroupHostPlugin, FieldSetHostEmptyPlugin] },
    )
    const m = manager()
    expect(m.getPluginProperties('group')).toEqual(HOST_PROPS)
    expect(m.getPluginEvents('group')?.map((e) => e.eventName)).toEqual(['hostCustomEvt'])
    expect(m.getPluginStyles('group')).toEqual([])
    expect(m.getPluginProperties('fieldset')).toEqual([])
    expect(m.getPluginEvents('fieldset')).toEqual([])
    expect(m.getPluginStyles('fieldset')).toEqual([])
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])

    await flush()
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-form-item[data-name="direction"]')).toHaveLength(0)
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-form-item[data-name="hostOnlyLabel"]')).toHaveLength(1)
    await setInputValue(fieldInput(el, 'hostOnlyLabel'), '宿主值A')
    expect(m.schema.hostOnlyLabel).toBe('宿主值A')
    expect(m.schema.label).toBe('原组标题')
    expect(m.schema.direction).toBe('vertical')
    m.undo()
    await flush()
    expect('hostOnlyLabel' in m.schema).toBe(false)
    m.redo()
    await flush()
    expect(m.schema.hostOnlyLabel).toBe('宿主值A')
    expect(m.getPropertyContractDiagnostics()).toEqual([])
  }, 30000)
})
