// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { VamisDiagnostic } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { setChartRuntimeLoader } from '../../vamis/src/renderers/chartRuntime'
import '@maxid-open/vamis'

/**
 * 与 playground/src/samples.ts 同一加载方式：glob 实际示例文件，不写死数量。
 * 新增/删除 YAML 后这里会自动跟着变，并强制为每个新样例补上关键文案期望。
 */
const yamlFiles = import.meta.glob('../../../playground/src/examples/*.yaml', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

interface SampleExpectation {
  title: string
  texts: string[]
}

const EXPECTATIONS: Record<string, SampleExpectation> = {
  'combo-form.yaml': {
    title: '巡检清单',
    texts: ['Combo / input-table', '测点', '任务', '提交'],
  },
  'crud-extra.yaml': {
    title: 'CRUD 进阶',
    texts: ['本地 table2', '泵房-A', '详情', '批量 ajax'],
  },
  'crud-page.yaml': {
    title: '设备清单',
    texts: ['条件搜索', '关键字', '渲染引擎', '操作'],
  },
  'display-extra.yaml': {
    title: '展示与富媒体',
    texts: ['媒体', 'Markdown', '码与趋势', '文档预览占位'],
  },
  'editor-showcase.yaml': {
    title: '编辑器示例',
    texts: ['新建工单', '工单标题', '优先级', '提交工单', '工单列表'],
  },
  'events-page.yaml': {
    title: '事件与列表',
    texts: ['onEvent', '写入默认名', '打开抽屉', '刷新列表', '泵房-A', '筛选'],
  },
  'form-extra.yaml': {
    title: '表单扩展控件',
    texts: ['负责人', '标签', '主题色', '联系方式', '筛选条件', '月份区间'],
  },
  'form-page.yaml': {
    title: '表单页面',
    texts: ['Name', 'Email', 'VIP', '提交'],
  },
  'layout-extra.yaml': {
    title: '布局与导航',
    texts: ['泵站监控', '设备列表页', 'hbox / vbox / grid-2d', '生产环境', '数据开发', 'Trident / 7'],
  },
  'pickers-page.yaml': {
    title: '选择器',
    texts: ['人员与组织', '远程下拉', '穿梭器', '诸葛亮', '级联地区', '部门树', '头像图片上传', '提交'],
  },
  'validation-page.yaml': {
    title: '表单验证',
    texts: ['校验规则', '必填', 'Email', 'URL', '长度限制', '数值限制', '正则', '数字', '提交'],
  },
  'vamis-rest.yaml': {
    title: '补齐控件',
    texts: ['更多操作', '设备属性', '单元格 A', '单元格 B', '补齐表单项', '按钮组选择', '弹层穿梭'],
  },
  'vamis-semantic.yaml': {
    title: '表单语义加深',
    texts: ['需确认', '横排 + addOn', '关键字', '搜索', 'JSON', '原生日期', '左列', '右列', 'online'],
  },
  'widgets-page.yaml': {
    title: '展示控件',
    texts: ['首页', 'Playground', '打开对话框', '示意图', 'Vamis 文档', '同步中', '状态与进度', '72%', '步骤'],
  },
  'wizard-page.yaml': {
    title: '设备接入向导',
    texts: ['基本信息', '运行窗口', '设备名', '区域', '下一步'],
  },
}

const samples = Object.entries(yamlFiles)
  .map(([path, yaml]) => ({ file: path.split('/').pop() || path, yaml }))
  .sort((a, b) => a.file.localeCompare(b.file))

const chartInstance = {
  setOption() {},
  dispose() {},
  resize() {},
  on() {},
  dispatchAction() {},
  showLoading() {},
  hideLoading() {},
}

const chartRuntime = {
  init: () => chartInstance,
  registerTheme() {},
  registerMap() {},
}

/**
 * happy-dom 没有可用 Canvas，真实 ECharts 在 widgets-page 的 chart 上会因 getContext() 为 null
 * 反复抛 clearRect 错。这里沿用图表测试的 loader 测试替身，只隔离图表绘制；
 * 本冒烟测试断言的是样例挂载、关键文案与未知类型占位，不声称覆盖 Canvas 绘制。
 */
setChartRuntimeLoader(async () => chartRuntime as never)

const fetcher = async () => ({
  status: 0,
  msg: '',
  data: { items: [], total: 0, options: [] },
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

async function settle() {
  for (let i = 0; i < 8; i++) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(file: string, yaml: string, diagnostics: VamisDiagnostic[]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  // happy-dom 不加载跨域 iframe：关闭页面加载后它会在挂载时 console.error 一条固定错误。
  // 只吞掉这条已知环境错误，其它 console.error 照常输出。
  const originalError = console.error
  const consoleError =
    file === 'display-extra.yaml'
      ? vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
          if (args.some((arg) => String(arg).includes('Iframe page loading is disabled'))) return
          originalError(...args)
        })
      : null
  const scoped = embed(host, yaml, undefined, {
    trusted: true,
    parseLocation: false,
    fetcher: fetcher as never,
    notify: () => {},
    onDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
  })
  mounts.push(scoped)
  consoleError?.mockRestore()
  return host
}

describe('playground YAML examples smoke', () => {
  it('discovers the actual YAML files and keeps a key-content expectation for each', () => {
    expect(samples.length).toBeGreaterThan(0)
    const fileNames = samples.map((sample) => sample.file)
    expect(fileNames.filter((file) => !EXPECTATIONS[file]), '新增 YAML 需要补关键文案期望').toEqual([])
    expect(Object.keys(EXPECTATIONS).filter((file) => !fileNames.includes(file)), '移除 YAML 需同步清理期望').toEqual([])
  })

  it.each(samples.map((sample): [string, string] => [sample.file, sample.yaml]))(
    'mounts %s without unknown placeholders and renders its key content',
    async (file, yaml) => {
      const expected = EXPECTATIONS[file]
      expect(expected, `${file}: missing expectation`).toBeTruthy()

      const diagnostics: VamisDiagnostic[] = []
      const host = mount(file, yaml, diagnostics)

      await vi.waitFor(
        () => {
          expect(host.querySelector('.vamis-root'), `${file}: missing .vamis-root`).not.toBeNull()
          expect(host.textContent || '', `${file}: missing title ${expected.title}`).toContain(expected.title)
        },
        { timeout: 3000 },
      )
      await settle()

      const unknownNodes = [...host.querySelectorAll('[data-slot="unknown-renderer"]')].map((node) =>
        (node.textContent || '').replace(/\s+/g, ' ').trim(),
      )
      expect(unknownNodes, `${file}: rendered unknown renderer placeholder`).toEqual([])
      expect(host.textContent || '', `${file}: rendered 未知类型 text`).not.toContain('未知类型')

      const unknownDiagnostics = diagnostics.filter(
        (diagnostic) => diagnostic.type === 'renderer' && diagnostic.message.includes('未知类型'),
      )
      expect(unknownDiagnostics, `${file}: reported unknown renderer diagnostic`).toEqual([])

      expect(host.querySelectorAll('.vamis-node').length, `${file}: no rendered node`).toBeGreaterThan(0)
      for (const text of [expected.title, ...expected.texts]) {
        expect(host.textContent || '', `${file}: missing key text "${text}"`).toContain(text)
      }
      // office-viewer / pdf-viewer 自 384b4c9e 起为真实查看器（加载失败态文本不含连字符 type 名），
      // 改断言真实渲染器根节点的 data-slot 标记存在，比占位时代的字符串文本更直接。
      if (file === 'display-extra.yaml') {
        expect(host.querySelector('[data-slot="office-viewer"]'), 'display-extra.yaml: office-viewer mounted').not.toBeNull()
        expect(host.querySelector('[data-slot="pdf-viewer"]'), 'display-extra.yaml: pdf-viewer mounted').not.toBeNull()
      }
    },
  )
})
