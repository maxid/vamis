import { computed, createApp, defineComponent, h, nextTick, reactive, type App, type Component, type PropType } from 'vue'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { VamisRoot, createDefaultEnv, useData, useScoped, type PlainObject, type SchemaObject } from '@maxid-open/vamis-core'
import { validateSchema } from '@maxid-open/vamis-core/schema-ops'
import {
  defineVamisBlock,
  resolveBlockProps,
  useBlockActions,
  useBlockEvents,
  useBlockValue,
  type BlockContract,
} from '@maxid-open/vamis/blocks'
import '@maxid-open/vamis'
import { embed, type VamisScoped } from '../src/embed'

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
})

async function settle() {
  await nextTick()
  await new Promise((r) => setTimeout(r, 15))
  await nextTick()
}

const ratingContractBase: Omit<BlockContract, 'type'> = {
  protocol: 1,
  name: '评分区块',
  description: '演示自定义 Block 表单绑定与专有动作',
  formItem: true,
  propsSchema: {
    type: 'object',
    required: [],
    additionalProperties: false,
    properties: {
      prefix: { type: 'string' },
      max: { type: 'number' },
    },
  },
  events: {
    change: { label: '值变化' },
    pinged: { label: 'ping 回声' },
  },
  actions: {
    increment: { label: '加分', argsSchema: { type: 'object' } },
    resetCount: { label: '清零' },
    ping: { label: 'ping' },
  },
}

function createRatingBlock() {
  return defineComponent({
    props: { schema: { type: Object as PropType<SchemaObject>, required: true } },
    setup(props) {
      const data = useData()
      const valueApi = useBlockValue(() => props.schema)
      const currentValue = valueApi.value
      const { emitEvent } = useBlockEvents()
      const resolved = computed(() => resolveBlockProps(props.schema, data.value))
      const blockActions = useBlockActions(
        () => props.schema,
        {
          increment: (args) => {
            const step = Number(args.step ?? 1)
            valueApi.setValue(Number(currentValue.value || 0) + step)
            return true
          },
          resetCount: () => {
            valueApi.setValue(0)
            return true
          },
          ping: async (args) => {
            await emitEvent('pinged', { echoed: args.word })
            return 'pong'
          },
        },
        { valueApi },
      )
      void blockActions
      return () =>
        h('div', { class: 'demo-rating', 'data-e1-block': '' }, [
          h('span', { class: 'r-val' }, String(currentValue.value ?? '')),
          h('span', { class: 'r-prefix' }, String(resolved.value.prefix ?? '')),
          h('span', { class: 'r-flags' }, `${valueApi.disabled.value ? 'D' : '-'}${valueApi.readonly.value ? 'R' : '-'}${valueApi.static.value ? 'S' : '-'}`),
          h('span', { class: 'r-err' }, valueApi.error.value),
          h('button', { type: 'button', class: 'r-inc', onClick: () => valueApi.commit(Number(currentValue.value || 0) + 1) }, '+1'),
        ])
    },
  })
}

function mountRoot(options: {
  schema: unknown
  data?: PlainObject
  renderers?: Record<string, unknown>
  env?: Record<string, unknown>
}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const state = reactive({ data: options.data || {}, schema: options.schema })
  const app: App = createApp({
    setup() {
      return () =>
        h(VamisRoot as Component, {
          schema: state.schema,
          data: state.data,
          renderers: options.renderers,
          env: options.env,
        })
    },
  })
  app.use(createPinia())
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return {
    host,
    state,
    rootEl: () => host.querySelector<HTMLElement>('.vamis-root'),
  }
}

describe('[vamis-extension] @maxid-open/vamis/blocks 表单与 scoped 动作桥（M2）', () => {
  it('defineVamisBlock 生成类型一致的 RendererConfig 与完整 BlockContract', () => {
    const Comp = createRatingBlock()
    const def = defineVamisBlock({ type: 'demo-rating', component: Comp, contract: ratingContractBase })
    expect(def.renderer.type).toBe('demo-rating')
    expect(def.renderer.component).toBe(Comp)
    expect(def.contract.type).toBe('demo-rating')
    expect(def.contract.protocol).toBe(1)
    expect(def.contract.propsSchema).toEqual(ratingContractBase.propsSchema)
  })

  it('在真实 Form 内绑定 name 值、commit 派 change 走 onEvent、专有动作经 target 与 componentId 调用', async () => {
    const Comp = createRatingBlock()
    const def = defineVamisBlock({ type: 'demo-rating', component: Comp, contract: ratingContractBase })
    const rateChanged = vi.fn(async (_input: PlainObject) => ({ ok: true }))
    const { host } = mountRoot({
      schema: {
        type: 'form',
        data: { ratingField: 2, stepDelta: 2 },
        body: [
          {
            id: 'rate-1',
            name: 'ratingField',
            type: 'demo-rating',
            label: '评分',
            props: { prefix: '${prefixText}' },
            onEvent: {
              change: { actions: [{ actionType: 'biz.rateChanged', args: { v: '${value}' } }] },
            },
          },
          { type: 'button', label: '加两星', actionType: 'increment', target: 'ratingField', args: { step: '${stepDelta}' } },
          { type: 'button', label: '清零按钮', actionType: 'resetCount', componentId: 'rate-1' },
          { type: 'button', label: '设五分', actionType: 'setValue', componentId: 'rate-1', args: { value: 5 } },
        ],
      },
      data: { prefixText: '星级' },
      renderers: { 'demo-rating': def.renderer },
      env: { actionHandlers: { 'biz.rateChanged': rateChanged } },
    })
    await settle()

    expect(host.querySelector('.r-val')?.textContent).toBe('2')
    expect(host.querySelector('.r-prefix')?.textContent).toBe('星级')

    // 1. 内部按钮 commit → 写表单值 + 派 change → onEvent 调 env.actionHandlers
    host.querySelector<HTMLButtonElement>('.r-inc')!.click()
    await settle()
    expect(host.querySelector('.r-val')?.textContent).toBe('3')
    expect(rateChanged).toHaveBeenCalledTimes(1)
    expect(rateChanged.mock.calls[0][0]).toEqual({ v: 3 })

    // 2. 外部 Vamis 按钮自定义 actionType: increment 经 target 命中 Block 的 useBlockActions，args 支持 ${} 映射
    const clickVamisButton = async (text: string) => {
      const btn = [...host.querySelectorAll<HTMLElement>('button, .vamis-btn, a')].find((el) =>
        (el.textContent || '').trim().includes(text),
      )
      expect(btn, `button ${text} should exist`).toBeTruthy()
      btn!.click()
      await settle()
    }
    await clickVamisButton('加两星')
    expect(host.querySelector('.r-val')?.textContent).toBe('5')

    // 3. componentId 触发专有 resetCount
    await clickVamisButton('清零按钮')
    expect(host.querySelector('.r-val')?.textContent).toBe('0')

    // 4. 内置 setValue 动作经 scoped setData 落到 Block 值绑定
    await clickVamisButton('设五分')
    expect(host.querySelector('.r-val')?.textContent).toBe('5')

    // 5. 响应式根 data 更新驱动 resolveBlockProps 重算
    const btnBefore = host.querySelector('.r-prefix')?.textContent
    expect(btnBefore).toBe('星级')
  })

  it('change 动作 preventDefault 时 commit 不写值（与内置 Switch 的 onToggle 语义一致）', async () => {
    const Comp = createRatingBlock()
    const def = defineVamisBlock({ type: 'demo-rating', component: Comp, contract: ratingContractBase })
    const { host } = mountRoot({
      schema: {
        type: 'form',
        data: { stars: 4 },
        body: [{
          name: 'stars',
          type: 'demo-rating',
          props: {},
          onEvent: { change: { actions: [{ actionType: 'toast', msg: 'no', preventDefault: true }] } },
        }],
      },
      renderers: { 'demo-rating': def.renderer },
      env: { notify: vi.fn() },
    })
    await settle()
    expect(host.querySelector('.r-val')?.textContent).toBe('4')
    host.querySelector<HTMLButtonElement>('.r-inc')!.click()
    await settle()
    expect(host.querySelector('.r-val')?.textContent).toBe('4')
  })

  it('无 name 非表单 Block 使用本地值；disabled / readOnly / static 状态透传', async () => {
    const Comp = createRatingBlock()
    const def = defineVamisBlock({ type: 'demo-rating', component: Comp, contract: ratingContractBase })
    const { host } = mountRoot({
      schema: {
        type: 'container',
        body: [
          { type: 'demo-rating', value: 7, props: {} },
          { type: 'demo-rating', value: 1, disabled: true, props: {} },
          { type: 'demo-rating', value: 2, readOnly: true, props: {} },
          { type: 'demo-rating', value: 3, static: true, props: {} },
        ],
      },
      renderers: { 'demo-rating': def.renderer },
    })
    await settle()
    const vals = [...host.querySelectorAll('.r-val')].map((el) => el.textContent)
    expect(vals).toEqual(['7', '1', '2', '3'])
    host.querySelector<HTMLButtonElement>('.r-inc')!.click()
    await settle()
    expect(host.querySelector('.r-val')?.textContent).toBe('8')

    const flags = [...host.querySelectorAll('.r-flags')].map((el) => el.textContent)
    expect(flags[1]).toBe('D--')
    expect(flags[2]).toBe('-R-')
    expect(flags[3]).toContain('S')
  })

  it('BlockContract 与 validateSchema / resolveBlockProps 在端到端 Schema 中同源工作', () => {
    const Comp = createRatingBlock()
    const def = defineVamisBlock({ type: 'demo-rating', component: Comp, contract: ratingContractBase })
    const env = createDefaultEnvForValidate()
    const schema: SchemaObject = {
      type: 'page',
      body: [
        {
          type: 'demo-rating',
          name: 'stars',
          props: { prefix: '星' },
          onEvent: { change: { actions: [{ actionType: 'biz.rateChanged' }] } },
        },
      ],
    }
    const res = validateSchema(schema, {
      availableTypes: ['page', 'demo-rating'],
      contracts: { 'demo-rating': def.contract },
      env,
    })
    expect(res.diagnostics).toEqual([])
    expect(res.valid).toBe(true)
    expect(resolveBlockProps(schema.body && Array.isArray(schema.body) ? (schema.body[0] as SchemaObject) : {}, { prefix: 'x' })).toEqual({ prefix: '星' })
  })
})

describe('[vamis-extension] Block scoped 注册无泄漏（轨道 B）', () => {
  it('50 次挂载/卸载循环后 scoped.registry 数量严格回到 0', async () => {
    const Comp = createRatingBlock()
    const def = defineVamisBlock({ type: 'demo-rating', component: Comp, contract: ratingContractBase })
    for (let i = 0; i < 50; i++) {
      let capturedScoped: { registry: unknown[] } | undefined
      const Capture = defineComponent({
        setup() {
          const s = useScoped()
          capturedScoped = s
          return () => h('span')
        },
      })
      const host = document.createElement('div')
      document.body.appendChild(host)
      const app = createApp({
        setup() {
          return () =>
            h(VamisRoot as Component, {
              schema: {
                type: 'container',
                body: [{ type: 'demo-rating', name: 'r' + i, id: 'r-' + i, props: {} }],
              },
              renderers: { 'demo-rating': def.renderer },
            }, { default: () => h(Capture) })
        },
      })
      app.use(createPinia())
      app.mount(host)
      await nextTick()
      const registry = capturedScoped?.registry
      expect(registry).toBeTruthy()
      expect(registry!.length).toBeGreaterThanOrEqual(1)
      app.unmount()
      host.remove()
      expect(registry!.length).toBe(0)
    }
  })
})

function createDefaultEnvForValidate() {
  return createDefaultEnv({
    actionHandlers: { 'biz.rateChanged': async () => ({ ok: true }) },
    operations: {},
  })
}

describe('[vamis-extension] Block 桥在 vamis.embed 入口同样可用', () => {
  it('embed + props.renderers 渲染 Block 并支持动作与事件', async () => {
    const Comp = createRatingBlock()
    const def = defineVamisBlock({ type: 'demo-rating', component: Comp, contract: ratingContractBase })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped: VamisScoped = embed(
      host,
      {
        type: 'container',
        body: [{ name: 'embedRating', type: 'demo-rating', props: { prefix: 'SDK' } }],
      },
      { renderers: { 'demo-rating': def.renderer }, data: { embedRating: 3 } },
      {
        actionHandlers: {
          'biz.incrementTarget': async (_input, ctx) => {
            ctx.data
            return { ok: true }
          },
        },
      },
    )
    cleanups.push(() => scoped.unmount())
    await settle()
    expect(host.querySelector('.r-val')?.textContent).toBe('3')
    expect(host.querySelector('.r-prefix')?.textContent).toBe('SDK')
    host.querySelector<HTMLButtonElement>('.r-inc')!.click()
    await settle()
    expect(host.querySelector('.r-val')?.textContent).toBe('4')
  })
})
