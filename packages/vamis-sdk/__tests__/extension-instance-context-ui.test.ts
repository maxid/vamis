import { createApp, defineComponent, h, nextTick, type App, type Component } from 'vue'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  VamisRoot as CoreVamisRoot,
  provideRendererScope,
  resolveRenderer,
  useEnv,
  type LocalRendererEntry,
  type PlainObject,
  type RendererEnv,
} from '@maxid-open/vamis-core'
import { VamisRoot as WrappedVamisRoot } from '@maxid-open/vamis'
import { embed, type VamisScoped } from '../src/embed'

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
})

async function settle() {
  await nextTick()
  await new Promise((r) => setTimeout(r, 10))
  await nextTick()
}

function mountVue(options: {
  schema: unknown
  data?: PlainObject
  env?: Partial<RendererEnv>
  renderers?: Record<string, LocalRendererEntry>
  appearanceScope?: 'local' | 'document'
  useWrapper?: boolean
  slotRender?: () => unknown
}): { host: HTMLElement; app: App; rootEl: () => HTMLElement | null } {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const RootComp = options.useWrapper ? WrappedVamisRoot : CoreVamisRoot
  const app = createApp({
    setup() {
      return () =>
        h(
          RootComp as Component,
          {
            schema: options.schema,
            data: options.data,
            env: options.env,
            renderers: options.renderers,
            appearanceScope: options.appearanceScope,
          },
          options.slotRender ? { default: options.slotRender } : undefined,
        )
    },
  })
  app.use(createPinia())
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return { host, app, rootEl: () => host.querySelector<HTMLElement>('.vamis-root') }
}

function textComp(className: string, label: string): Component {
  return defineComponent({
    props: { schema: { type: Object, required: true } },
    setup(props) {
      return () => h('div', { class: className, 'data-e1-label': label }, String((props.schema as PlainObject).text || label))
    },
  })
}

function docRootSnapshot(): string {
  const root = document.documentElement
  const attrs = Array.from(root.attributes)
    .map((a) => `${a.name}=${a.value}`)
    .sort()
    .join('|')
  return `${attrs}::${root.className}::${root.getAttribute('style') || ''}`
}

describe('[vamis-extension] 实例级渲染器解析与局部覆盖（M1.1）', () => {
  it('env.rendererResolver 按 Amis 契约接管解析并支持组合全局 resolveRenderer 回退', async () => {
    const LocalLeaf = textComp('e1-env-leaf', 'env-leaf')
    const schema = { type: 'container', body: [{ type: 'e1-host-leaf', text: 'from resolver' }, { type: 'tpl', tpl: 'builtin-tpl' }] }
    const { host } = mountVue({
      schema,
      env: {
        rendererResolver(path, s) {
          expect(typeof path).toBe('string')
          if (s?.type === 'e1-host-leaf') return { type: 'e1-host-leaf', component: LocalLeaf }
          return resolveRenderer(s?.type, s || undefined)
        },
      },
    })
    await settle()
    expect(host.querySelector('.e1-env-leaf')?.textContent).toBe('from resolver')
    expect(host.textContent).toContain('builtin-tpl')
  })

  it('env.rendererResolver 遵循 Amis 替换语义：显式返回 null 时不暗地回退全局渲染器', async () => {
    const { host } = mountVue({
      schema: { type: 'tpl', tpl: 'should-not-render-tpl' },
      env: {
        rendererResolver() {
          return null
        },
      },
    })
    await settle()
    expect(host.textContent).not.toContain('should-not-render-tpl')
  })

  it('VamisRoot :renderers 支持自定义 type 与覆盖内置 type，同页其它实例与全局注册表完全隔离', async () => {
    const schema = { type: 'container', body: [{ type: 'tpl', tpl: 'tpl-text' }] }
    const a = mountVue({
      schema,
      renderers: { tpl: textComp('e1-local-tpl-a', 'A') },
    })
    const b = mountVue({ schema })

    await settle()
    expect(a.host.querySelector('.e1-local-tpl-a')).not.toBeNull()
    expect(b.host.querySelector('.e1-local-tpl-a')).toBeNull()
    expect(b.host.textContent).toContain('tpl-text')

    // :renderers 里的 key 不污染全局注册表
    const onlyLocal = mountVue({ schema: { type: 'e1-only-local', text: 'x' } })
    expect(onlyLocal.host.textContent).not.toContain('x')
    expect(resolveRenderer('e1-only-local')).toBeNull()

    const localOnly = mountVue({
      schema: { type: 'e1-only-local', text: 'local-value' },
      renderers: { 'e1-only-local': textComp('e1-only-local-comp', 'L') },
    })
    await settle()
    expect(localOnly.host.querySelector('.e1-only-local-comp')?.textContent).toBe('local-value')
  })

  it('嵌套 provideRendererScope 就近覆盖并向外回退到父级局部作用域', async () => {
    const OuterA = textComp('e1-outer-a', 'OuterA')
    const InnerA = textComp('e1-inner-a', 'InnerA')
    const InnerB = textComp('e1-inner-b', 'InnerB')
    const ChildProvider = defineComponent({
      setup(_, { slots }) {
        provideRendererScope({ 'e1-inner': InnerB })
        return () => slots.default?.()
      },
    })
    const { host } = mountVue({
      schema: { type: 'page', body: 'x' },
      renderers: { 'e1-outer': OuterA, 'e1-inner': InnerA },
      slotRender: () => [
        h(ChildProvider, null, {
          default: () => [
            h(CoreVamisRoot, {
              schema: { type: 'container', body: [{ type: 'e1-inner' }, { type: 'e1-outer' }] },
            }),
          ],
        }),
      ],
    })
    await settle()
    // slot 在 rootEl 内部挂载的 CoreVamisRoot 会继承外层 provide（Vue inject 走组件父链）
    const localRoots = host.querySelectorAll('.vamis-root')
    expect(localRoots.length).toBeGreaterThanOrEqual(2)
    const innerRoot = localRoots[localRoots.length - 1]
    expect(innerRoot.querySelector('.e1-inner-b')).not.toBeNull()
    expect(innerRoot.querySelector('.e1-inner-a')).toBeNull()
    expect(innerRoot.querySelector('.e1-outer-a')).not.toBeNull()
  })

  it('嵌套 SchemaRenderer 子组件继承外层实例级 renderers 覆盖', async () => {
    const { host } = mountVue({
      schema: { type: 'container', body: [{ type: 'e1-nested-leaf', text: 'deep' }] },
      renderers: { 'e1-nested-leaf': textComp('e1-deep-comp', 'D') },
    })
    await settle()
    expect(host.querySelector('.e1-deep-comp')?.textContent).toBe('deep')
  })
})

describe('[vamis-extension] 画布公式与自定义 actionType 集成（M1.2 / M1.3）', () => {
  it('env.formulaFunctions 驱动 visibleOn 与 tpl 表达式', async () => {
    const schema = {
      type: 'container',
      body: [
        { type: 'tpl', tpl: 'V=${E1CANVASFN(n)}', visibleOn: 'E1CANVASFN(n) === 10' },
        { type: 'tpl', tpl: 'SHOULD-HIDE', visibleOn: 'E1CANVASFN(n) === 999' },
      ],
    }
    const a = mountVue({
      schema,
      data: { n: 5 },
      env: { formulaFunctions: { E1CANVASFN: (n: number) => n * 2 } },
    })
    await settle()
    expect(a.host.textContent).toContain('V=10')
    expect(a.host.textContent).not.toContain('SHOULD-HIDE')
  })

  it('画布 onEvent 中的自定义 actionType 经 env.actionHandlers 执行并支持 sequence 短路', async () => {
    const calls: string[] = []
    const schema = {
      type: 'container',
      className: 'e1-click-zone',
      body: [{ type: 'tpl', tpl: 'ClickZone' }],
      onEvent: {
        click: {
          actions: [
            {
              actionType: 'sequence',
              children: [
                { actionType: 'biz.record', args: { tag: '${tagName}' } },
                { actionType: 'biz.stopHere' },
                { actionType: 'biz.unreachable' },
              ],
            },
          ],
        },
      },
    }
    const { host } = mountVue({
      schema,
      data: { tagName: 'from-data' },
      env: {
        actionHandlers: {
          'biz.record': async (input: PlainObject) => {
            calls.push(`record:${input.tag}`)
            return { ok: true, value: 1 }
          },
          'biz.stopHere': async () => {
            calls.push('stop')
            return { ok: false, msg: 'stop here' }
          },
          'biz.unreachable': async () => {
            calls.push('unreachable')
            return { ok: true }
          },
        },
      },
    })
    await settle()
    const zone = host.querySelector<HTMLElement>('.e1-click-zone')
    expect(zone).not.toBeNull()
    zone!.click()
    await settle()
    expect(calls).toEqual(['record:from-data', 'stop'])
  })
})

describe('[vamis-extension] appearanceScope: local 局部外观与浮层容器（M1.4）', () => {
  it('外观写入 rootEl 而不改 document.documentElement，多实例互不覆盖', async () => {
    const before = docRootSnapshot()
    const a = mountVue({
      schema: {
        type: 'page',
        appearance: { theme: 'antd', dark: true, chromeRadius: 'round', brandColor: '#ff5500', density: 'comfortable' },
        body: 'A',
      },
      appearanceScope: 'local',
    })
    const b = mountVue({
      schema: {
        type: 'page',
        appearance: { theme: 'green', dark: false, chromeRadius: 'default', brandColor: '#00aa00', density: 'compact' },
        body: 'B',
      },
      appearanceScope: 'local',
    })
    await settle()

    const rootA = a.rootEl()!
    const rootB = b.rootEl()!
    expect(rootA.getAttribute('data-theme')).toBe('antd')
    expect(rootA.getAttribute('data-accent')).toBe('blue')
    expect(rootA.classList.contains('dark')).toBe(true)
    expect(rootA.getAttribute('data-vamis-radius')).toBe('round')
    expect(rootA.getAttribute('data-density')).toBe('comfortable')
    expect(rootA.style.getPropertyValue('--colors-brand-5')).toBe('#ff5500')

    expect(rootB.getAttribute('data-theme')).toBe('green')
    expect(rootB.getAttribute('data-accent')).toBe('green')
    expect(rootB.classList.contains('dark')).toBe(false)
    expect(rootB.style.getPropertyValue('--colors-brand-5')).toBe('#00aa00')
    // A 未被 B 覆盖
    expect(rootA.style.getPropertyValue('--colors-brand-5')).toBe('#ff5500')
    expect(rootA.getAttribute('data-theme')).toBe('antd')

    expect(docRootSnapshot()).toBe(before)
  })

  it('默认 local 浮层容器指向局部 rootEl 内部，显式 env.getModalContainer 优先', async () => {
    let capturedEnv: RendererEnv | undefined
    const getCapturedEnv = (): RendererEnv | undefined => capturedEnv
    const Probe = defineComponent({
      setup() {
        capturedEnv = useEnv()
        return () => h('span')
      },
    })
    const explicitBox = document.createElement('div')
    document.body.appendChild(explicitBox)

    const a = mountVue({
      schema: { type: 'container', body: [{ type: 'e1-probe' }] },
      renderers: { 'e1-probe': Probe },
      appearanceScope: 'local',
    })
    await settle()
    const containerA = getCapturedEnv()?.getModalContainer?.()
    expect(containerA).toBeTruthy()
    expect(containerA).not.toBe(document.body)
    expect(a.rootEl()!.contains(containerA as Node)).toBe(true)

    capturedEnv = undefined
    const b = mountVue({
      schema: { type: 'container', body: [{ type: 'e1-probe' }] },
      renderers: { 'e1-probe': Probe },
      appearanceScope: 'local',
      env: { getModalContainer: () => explicitBox },
    })
    await settle()
    expect(getCapturedEnv()?.getModalContainer?.()).toBe(explicitBox)
    expect(b.rootEl()!.getAttribute('data-theme')).toBeNull()
  })

  it('默认 appearanceScope=document 保持原行为，不传 appearance 的普通页面不触碰全局主题', async () => {
    const before = docRootSnapshot()
    const { rootEl } = mountVue({
      schema: { type: 'page', body: 'plain' },
      env: { chromeRadius: 'round' },
    })
    await settle()
    expect(rootEl()?.getAttribute('data-vamis-radius')).toBe('round')
    expect(docRootSnapshot()).not.toBe(before) // document 模式 round 写全局属性（既有行为）
  })

  it('50 次 local 挂载/卸载循环 documentElement 完全恢复且无残留节点', async () => {
    const before = docRootSnapshot()
    for (let i = 0; i < 50; i++) {
      const host = document.createElement('div')
      document.body.appendChild(host)
      const app = createApp({
        render: () =>
          h(CoreVamisRoot, {
            schema: {
              type: 'page',
              appearance: { theme: 'antd', dark: true, brandColor: '#2468f2', chromeRadius: 'round' },
              body: `loop-${i}`,
            },
            appearanceScope: 'local',
          }),
      })
      app.use(createPinia())
      app.mount(host)
      await settle()
      expect(host.querySelector('.vamis-root')?.getAttribute('data-theme')).toBe('antd')
      expect(docRootSnapshot()).toBe(before)
      app.unmount()
      host.remove()
      expect(docRootSnapshot()).toBe(before)
    }
  })

  it('Vamis 包装壳 VamisRoot（VamisApp.vue）透传 renderers 与 appearanceScope', async () => {
    const before = docRootSnapshot()
    const { host } = mountVue({
      schema: { type: 'e1-wrap-leaf', text: 'wrapped' },
      renderers: { 'e1-wrap-leaf': textComp('e1-wrap-leaf-comp', 'W') },
      appearanceScope: 'local',
      useWrapper: true,
    })
    await settle()
    expect(host.querySelector('.e1-wrap-leaf-comp')?.textContent).toBe('wrapped')
    expect(docRootSnapshot()).toBe(before)
  })
})

describe('[vamis-extension] vamis.embed 双入口一致（SDK 入口）', () => {
  it('embed 透传 renderers / appearanceScope 并支持 env.formulaFunctions 与 env.actionHandlers', async () => {
    let called = 0
    const before = docRootSnapshot()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped: VamisScoped = embed(
      host,
      {
        type: 'container',
        body: [
          { type: 'e1-sdk-leaf', text: 'sdk' },
          { type: 'tpl', tpl: 'CALC=${E1SDKCALC(3)}' },
          {
            type: 'container',
            className: 'e1-sdk-action',
            body: 'go',
            onEvent: { click: { actions: [{ actionType: 'biz.embedAct', args: { v: 7 } }] } },
          },
        ],
      },
      {
        data: { n: 3 },
        renderers: { 'e1-sdk-leaf': textComp('e1-sdk-leaf-comp', 'S') },
        appearanceScope: 'local',
      },
      {
        formulaFunctions: { E1SDKCALC: (n: number) => n + 10 },
        actionHandlers: {
          'biz.embedAct': async () => {
            called += 1
            return { ok: true }
          },
        },
      },
    )
    cleanups.push(() => scoped.unmount())
    await settle()

    expect(host.querySelector('.e1-sdk-leaf-comp')?.textContent).toBe('sdk')
    expect(host.textContent).toContain('CALC=13')
    host.querySelector<HTMLElement>('.e1-sdk-action')?.click()
    await settle()
    expect(called).toBe(1)
    expect(docRootSnapshot()).toBe(before)

    scoped.unmount()
    expect(docRootSnapshot()).toBe(before)
  })
})
