// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, registerLocale } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
const rootMounts: Array<{ unmount: () => void; remove: () => void }> = []

afterEach(async () => {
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
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: {
    locale?: string
    data?: Record<string, unknown>
    alert?: (msg: string, title?: string) => void
    fetcher?: (api: any, data?: any) => unknown
    notify?: (level: string, msg: string, conf?: Record<string, unknown>) => void
  } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const env: Record<string, unknown> = {}
  if (options.alert) env.alert = options.alert
  if (options.fetcher) env.fetcher = options.fetcher
  if (options.notify) env.notify = options.notify
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.locale ? { locale: options.locale } : {}),
      ...(options.data ? { data: options.data } : {}),
    },
    env as never,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function mountRoot(
  schema: Record<string, unknown>,
  options: { locale?: string; translate?: (key: string) => string } = {},
) {
  const rootHost = document.createElement('div')
  document.body.appendChild(rootHost)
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
  app.mount(rootHost)
  rootMounts.push({ unmount: () => app.unmount(), remove: () => rootHost.remove() })
  return rootHost
}

function clickButton(host: HTMLElement, text: string) {
  const button = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(
    (node) => node.textContent?.trim() === text,
  )
  if (!button) throw new Error(`Button not found: ${text}`)
  button.click()
}

function taskItems() {
  return [0, 1, 2, 3, 4, 5].map((status) => ({
    key: `k${status}`,
    label: `业务任务${status}`,
    status,
    remark: `业务备注${status}`,
  }))
}

describe('B-Feed2 runtime i18n: Tasks built-in copy and host overrides', () => {
  it('switches one mounted Tasks instance zh->en->zh for default labels, statuses and buttons', async () => {
    const { host, scoped } = mount(
      {
        type: 'tasks',
        interval: 0,
        items: taskItems(),
      },
      { locale: 'zh-CN' },
    )
    await flush(12)
    const headers = () =>
      [...host.querySelectorAll<HTMLElement>('.vamis-tasks thead th')].map((node) => node.textContent?.trim())
    expect(headers()).toEqual(['任务名称', '操作', '状态', '备注说明'])
    for (const text of ['未开始', '就绪', '进行中', '出错', '已完成']) {
      expect(host.textContent, text).toContain(text)
    }
    expect(host.textContent).toContain('上线')
    expect(host.textContent).toContain('重试')
    expect(host.textContent).toContain('业务任务0')
    expect(host.textContent).toContain('业务备注4')

    scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(headers()).toEqual(['Task name', 'Operation', 'Status', 'Remarks'])
    for (const text of ['Not started', 'Ready', 'In progress', 'Failed', 'Completed']) {
      expect(host.textContent, text).toContain(text)
    }
    expect(host.textContent).toContain('Launch')
    expect(host.textContent).toContain('Retry')
    expect(host.textContent).toContain('业务任务0')
    expect(host.textContent).toContain('业务备注4')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush(14)
    expect(headers()).toEqual(['任务名称', '操作', '状态', '备注说明'])
    expect(host.textContent).toContain('已完成')
    expect(host.textContent).toContain('上线')
    expect(host.textContent).toContain('业务任务0')
  })

  it('localizes missing-config alerts at trigger time in zh and en', async () => {
    const alert = vi.fn()
    const first = mount(
      {
        type: 'tasks',
        interval: 0,
        items: [{ key: 'a', label: '任务甲', status: 1 }],
      },
      { locale: 'zh-CN', alert },
    )
    await flush(12)
    clickButton(first.host, '上线')
    await flush()
    expect(alert).toHaveBeenLastCalledWith('submitApi 没有配置')

    const second = mount(
      {
        type: 'tasks',
        interval: 0,
        items: [{ key: 'a', label: '任务甲', status: 1 }],
      },
      { locale: 'en-US', alert },
    )
    await flush(12)
    clickButton(second.host, 'Launch')
    await flush()
    expect(alert).toHaveBeenLastCalledWith('submitApi is not configured')

    const third = mount(
      {
        type: 'tasks',
        interval: 3000,
        items: [{ key: 'a', label: '任务甲', status: 2 }],
      },
      { locale: 'en-US', alert },
    )
    await flush(12)
    expect(alert).toHaveBeenLastCalledWith('checkApi is not configured; task status cannot be polled in time')

    const fourth = mount(
      {
        type: 'tasks',
        interval: 0,
        submitApi: '/api/submit',
        items: [{ key: 'a', label: '任务甲', status: 5 }],
      },
      { locale: 'zh-CN', alert },
    )
    await flush(12)
    clickButton(fourth.host, '重试')
    await flush()
    expect(alert).toHaveBeenLastCalledWith('reSubmitApi 没有配置')
  })

  it('retranslates load and submit failure fallbacks on the same mounted instance', async () => {
    const alert = vi.fn()
    const load = mount(
      {
        type: 'tasks',
        checkApi: '/api/check',
        interval: 3000,
        items: [],
      },
      {
        locale: 'zh-CN',
        alert,
        fetcher: async () => ({ status: 500, msg: '' }),
      },
    )
    await flush(16)
    expect(load.host.querySelector('.text-danger')?.textContent).toContain('获取任务状态失败')
    load.scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(load.host.querySelector('.text-danger')?.textContent).toContain('Failed to load task status')

    const submit = mount(
      {
        type: 'tasks',
        interval: 0,
        submitApi: '/api/submit',
        items: [{ key: 'a', label: '任务甲', status: 1 }],
      },
      {
        locale: 'zh-CN',
        alert,
        fetcher: async () => ({ status: 500, msg: '' }),
      },
    )
    await flush(12)
    clickButton(submit.host, '上线')
    await flush(16)
    expect(submit.host.textContent).toContain('提交失败')
    submit.scoped.updateProps({ locale: 'en-US' })
    await flush(14)
    expect(submit.host.textContent).toContain('Submit failed')
  })

  it('honors host preset and later extendLocale overrides over the cover:false runtime pack', async () => {
    try {
      registerLocale('zh-CN', { 'Tasks.runtime.btnText': '预设启动' })
      const preset = mount(
        {
          type: 'tasks',
          interval: 0,
          items: [{ key: 'a', label: '任务甲', status: 1 }],
        },
        { locale: 'zh-CN' },
      )
      await flush(12)
      expect(preset.host.textContent).toContain('预设启动')
    } finally {
      registerLocale('zh-CN', { 'Tasks.runtime.btnText': '上线' })
    }
    try {
      extendLocale('en-US', { 'Tasks.runtime.btnText': 'LATE_LAUNCH' })
      const late = mount(
        {
          type: 'tasks',
          interval: 0,
          items: [{ key: 'a', label: '任务甲', status: 1 }],
        },
        { locale: 'en-US' },
      )
      await flush(12)
      expect(late.host.textContent).toContain('LATE_LAUNCH')
    } finally {
      registerLocale('en-US', { 'Tasks.runtime.btnText': 'Launch' })
    }
  })

  it('lets VamisRoot translate override Tasks runtime copy and falls back to built-in packs', async () => {
    const root = mountRoot(
      {
        type: 'tasks',
        interval: 0,
        items: [{ key: 'a', label: '业务任务甲', status: 4, remark: '业务备注' }],
      },
      {
        locale: 'zh-CN',
        translate: (key: string) => (key === 'Tasks.runtime.statusFinish' ? 'ROOT_DONE' : key),
      },
    )
    await flush(16)
    expect(root.querySelector('.vamis-tasks')?.textContent).toContain('ROOT_DONE')
    expect(root.querySelector('.vamis-tasks')?.textContent).toContain('业务任务甲')
    const fallback = mountRoot(
      {
        type: 'tasks',
        interval: 0,
        items: [{ key: 'a', label: '业务任务甲', status: 4 }],
      },
      { locale: 'en-US' },
    )
    await flush(16)
    expect(fallback.querySelector('.vamis-tasks')?.textContent).toContain('Completed')
    expect(fallback.querySelector('.vamis-tasks')?.textContent).toContain('Task name')
  })
})

describe('B-Feed2 runtime i18n: no invented runtime copy for Audio/WebComponent/VamisEmbed', () => {
  it('keeps locale packs truthful and renders Audio/WebComponent/VamisEmbed without runtime keys', async () => {
    for (const type of ['audio', 'web-component', 'vamis', 'amis']) {
      const lookup = ns.getComponentContractLocales(type)
      expect(lookup.status, type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(
        Object.keys(lookup.locales['zh-CN']).filter((key) => key.includes('.runtime.')),
        type,
      ).toEqual([])
    }
    const tasksLookup = ns.getComponentContractLocales('tasks')
    expect(tasksLookup.status).toBe('found')
    if (tasksLookup.status === 'found') {
      expect(
        Object.keys(tasksLookup.locales['zh-CN']).filter((key) => key.includes('.runtime.')),
      ).toHaveLength(18)
    }
    const { host } = mount(
      {
        type: 'page',
        body: [
          { type: 'audio', src: '/a.mp3', rates: [1], controls: ['rates'] },
          { type: 'web-component', tag: 'div', props: { title: '原始文案' }, body: [{ type: 'tpl', tpl: '原始子节点' }] },
          { type: 'vamis', value: { type: 'tpl', tpl: '原始内嵌' } },
        ],
      },
      { locale: 'en-US' },
    )
    await flush()
    expect(host.querySelector('.vamis-audio__rates')?.textContent?.trim()).toBe('x1.0')
    expect(host.querySelector('[title="原始文案"]')).toBeTruthy()
    expect(host.textContent).toContain('原始子节点')
    expect(host.textContent).toContain('原始内嵌')
  })
})
