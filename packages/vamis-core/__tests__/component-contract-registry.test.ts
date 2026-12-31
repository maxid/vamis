import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { registerRenderer, resolveRenderer, unRegisterRenderer } from '../src/factory'
import {
  getRuntimeComponentContract,
  unregisterComponentContract,
} from '../src/component-contract-registry'
import { catalogFor } from '../src/schema-type-catalog'
import { makeTranslator } from '../src/locale'
import { validateSchema } from '../src/schema-validate'
import type { ComponentContract } from '../src/component-contract'

const CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'test-registered-widget',
  labelKey: 'TW.meta.name',
  category: '扩展',
  scaffold: { type: 'test-registered-widget', props: { level: 1 } },
  properties: [
    { name: 'title', labelKey: 'TW.prop.title', valueType: 'string', edit: 'auto' },
    { name: 'level', bindPath: 'props.level', labelKey: 'TW.prop.level', valueType: 'number', edit: 'auto' },
  ],
  slots: [{ key: 'side', multiple: false, maxItems: 1 }],
  events: [{ eventName: 'changed', eventLabel: 'TW.event.changed' }],
  actions: [{ actionType: 'twAction', actionLabel: 'TW.action.twAction' }],
}

const LOCALES = {
  'zh-CN': { 'TW.meta.name': '测试组件', 'TW.prop.title': '标题', 'TW.prop.level': '等级', 'TW.event.changed': '变化', 'TW.action.twAction': '专有动作' },
  'en-US': { 'TW.meta.name': 'Test Widget', 'TW.prop.title': 'Title', 'TW.prop.level': 'Level', 'TW.event.changed': 'Changed', 'TW.action.twAction': 'Do TW' },
}

const Dummy = defineComponent({ render: () => h('div', 'tw') })

afterEach(() => {
  unRegisterRenderer('test-registered-widget')
  unregisterComponentContract('test-registered-widget')
})

describe('Vamis 标准组件注册机制（registerRenderer + 运行时 ComponentContract）', () => {
  it('一次 registerRenderer({ ..., contract, contractLocales }) 同步完成渲染器、契约、词包与补全目录注册', () => {
    registerRenderer({ type: 'test-registered-widget', component: Dummy, contract: CONTRACT, contractLocales: LOCALES })

    expect(resolveRenderer('test-registered-widget')?.component).toBe(Dummy)
    const registered = getRuntimeComponentContract('test-registered-widget')
    expect(registered).toBeTruthy()
    expect(registered?.properties).toHaveLength(2)

    expect(makeTranslator('zh-CN')('TW.meta.name')).toBe('测试组件')
    expect(makeTranslator('en-US')('TW.meta.name')).toBe('Test Widget')

    const catalog = catalogFor('test-registered-widget')
    expect(catalog.properties?.['title']?.title).toBe('标题')
    expect(catalog.properties?.['props.level']?.title).toBe('等级')
    expect(catalog.events?.changed?.title).toBe('变化')
    expect(catalog.actions?.twAction?.title).toBe('专有动作')
    expect(catalog.slots).toContain('side')
  })

  it('validateSchema 不传 contracts 也自动识别运行时契约的事件、专有动作与插槽约束', () => {
    registerRenderer({ type: 'test-registered-widget', component: Dummy, contract: CONTRACT, contractLocales: LOCALES })
    const base = {
      type: 'page',
      body: [
        {
          type: 'test-registered-widget',
          props: { level: 2 },
          onEvent: { changed: { actions: [{ actionType: 'twAction', target: 'w1' }] } },
        },
      ],
    }
    const ok = validateSchema(base, { availableTypes: ['page', 'test-registered-widget'] })
    expect(ok.valid).toBe(true)

    const bad = validateSchema(
      {
        type: 'page',
        body: [
          {
            type: 'test-registered-widget',
            side: [{ type: 'tpl', tpl: 'a' }, { type: 'tpl', tpl: 'b' }],
            onEvent: { fakeEvent: { actions: [{ actionType: 'fakeAction' }] } },
          },
        ],
      },
      { availableTypes: ['page', 'test-registered-widget', 'tpl'] },
    )
    const codes = bad.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code)
    expect(codes).toContain('SLOT_CARDINALITY_INVALID')
    expect(codes).toContain('UNKNOWN_COMPONENT_EVENT')
    expect(codes).toContain('UNKNOWN_ACTION_TYPE')
  })
})
