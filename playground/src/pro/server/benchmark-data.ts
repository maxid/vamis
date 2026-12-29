/** Pro 演示对标基准 Mock 的确定性种子数据与纯数据类型（纯内存、零副作用）。 */

export interface BenchmarkItem {
  id: string
  code: string
  title: string
  status: string
  category: string
  priority: string
  ownerId: string
  deptId: string
  amount: number
  stock: number
  version: number
  updatedAt: string
  remark?: string
}

export interface DeptNode {
  label: string
  value: string
  children?: DeptNode[]
}

export interface DictTypeSeed {
  code: string
  name: string
  version: number
  remark: string
}

export interface DictItemSeed {
  id: string
  type: string
  label: string
  value: string
  sort: number
  enabled: boolean
  version: number
}

export interface ArticleSeed {
  id: string
  tab: 'articles' | 'projects' | 'applications'
  title: string
  summary: string
  author: string
  updatedAt: string
  tag: string
  favorite: boolean
}

export interface ScheduleSeed {
  id: string
  startTime: string
  endTime: string
  content: string
  className: string
}

export interface PipelineCard {
  id: string
  title: string
  amount: number
  stage: string
  ownerId: string
  locked?: boolean
  version: number
}

export const BENCHMARK_DEPT_TREE: DeptNode[] = [
  {
    label: 'Vamis 研发中心',
    value: 'd-dev',
    children: [
      { label: '前端研发组', value: 'd-dev-web' },
      { label: '平台架构组', value: 'd-dev-platform' },
    ],
  },
  {
    label: '运营保障中心',
    value: 'd-ops',
    children: [{ label: '网络运维组', value: 'd-ops-net' }],
  },
  { label: '体验设计部', value: 'd-design' },
]

export function collectDeptIdsWithDescendants(value: string, nodes: DeptNode[] = BENCHMARK_DEPT_TREE): string[] | null {
  for (const node of nodes) {
    if (node.value === value) {
      const out = [node.value]
      const walk = (list: DeptNode[]) => {
        for (const child of list) {
          out.push(child.value)
          if (child.children) walk(child.children)
        }
      }
      if (node.children) walk(node.children)
      return out
    }
    if (node.children) {
      const found = collectDeptIdsWithDescendants(value, node.children)
      if (found) return found
    }
  }
  return null
}

export const BENCHMARK_ASSET_CATEGORIES = [
  { label: '计算设备', value: 'compute' },
  { label: '网络设备', value: 'network' },
  { label: '存储设备', value: 'storage' },
  { label: '安全设备', value: 'security' },
]

export const BENCHMARK_ASSET_PRIORITIES = [
  { label: '低优先级', value: 'low' },
  { label: '中优先级', value: 'medium' },
  { label: '高优先级', value: 'high' },
]

const ITEM_STATUSES = ['enabled', 'disabled', 'repairing'] as const
const ITEM_CATEGORIES = ['compute', 'network', 'storage', 'security'] as const
const ITEM_PRIORITIES = ['low', 'medium', 'high'] as const
const ITEM_DEPTS = ['d-dev-web', 'd-dev-web', 'd-dev-platform', 'd-ops-net', 'd-design', 'd-dev-platform'] as const
const ITEM_OWNERS = ['u-admin', 'u-manager', 'u-viewer'] as const

const ASSET_NOUNS = ['边缘计算节点', '核心交换机', '分布式存储阵列', '防火墙网关', '应用服务器', '负载均衡器']

export function createBenchmarkItemSeeds(): BenchmarkItem[] {
  const list: BenchmarkItem[] = []
  for (let i = 1; i <= 36; i++) {
    const noun = ASSET_NOUNS[(i - 1) % ASSET_NOUNS.length]
    list.push({
      id: `item-${i}`,
      code: `AST-${1000 + i}`,
      title: `${noun}-${String(i).padStart(2, '0')}`,
      status: ITEM_STATUSES[(i - 1) % ITEM_STATUSES.length],
      category: ITEM_CATEGORIES[(i - 1) % ITEM_CATEGORIES.length],
      priority: ITEM_PRIORITIES[(i - 1) % ITEM_PRIORITIES.length],
      ownerId: ITEM_OWNERS[(i - 1) % ITEM_OWNERS.length],
      deptId: ITEM_DEPTS[(i - 1) % ITEM_DEPTS.length],
      amount: 1200 + i * 135,
      stock: 10 + (i % 25),
      version: 1,
      updatedAt: `2026-12-${String(10 + (i % 19)).padStart(2, '0')} 09:30:00`,
      remark: `Vamis 演示资产第 ${i} 号种子记录`,
    })
  }
  return list
}

export function createBenchmarkDictSeeds(): { types: DictTypeSeed[]; items: DictItemSeed[] } {
  return {
    types: [
      { code: 'asset_status', name: '资产状态', version: 1, remark: '通用资产条目与字典联动演示专用状态字典' },
      { code: 'demo_priority', name: '演示优先级', version: 1, remark: '低 / 中 / 高优先级字典' },
    ],
    items: [
      { id: 'dict-as-1', type: 'asset_status', label: '启用', value: 'enabled', sort: 1, enabled: true, version: 1 },
      { id: 'dict-as-2', type: 'asset_status', label: '停用', value: 'disabled', sort: 2, enabled: true, version: 1 },
      { id: 'dict-as-3', type: 'asset_status', label: '维修中', value: 'repairing', sort: 3, enabled: true, version: 1 },
      { id: 'dict-pri-1', type: 'demo_priority', label: '低', value: 'low', sort: 1, enabled: true, version: 1 },
      { id: 'dict-pri-2', type: 'demo_priority', label: '中', value: 'medium', sort: 2, enabled: true, version: 1 },
      { id: 'dict-pri-3', type: 'demo_priority', label: '高', value: 'high', sort: 3, enabled: true, version: 1 },
    ],
  }
}

export function createBenchmarkArticles(): ArticleSeed[] {
  const out: ArticleSeed[] = []
  const specs: Array<{ tab: ArticleSeed['tab']; prefix: string; tag: string; count: number }> = [
    { tab: 'articles', prefix: '低代码组件设计笔记', tag: '技术文章', count: 8 },
    { tab: 'projects', prefix: '企业控制台标杆项目', tag: '项目案例', count: 8 },
    { tab: 'applications', prefix: 'Vamis 行业应用模板', tag: '应用方案', count: 8 },
  ]
  let seq = 1
  for (const spec of specs) {
    for (let i = 1; i <= spec.count; i++) {
      out.push({
        id: `art-${seq++}`,
        tab: spec.tab,
        title: `${spec.prefix} ${i}`,
        summary: `基于 Vamis 原生 Schema 与宿主能力组装的${spec.tag}演示摘要第 ${i} 篇，支持收藏与搜索。`,
        author: ['林晓', '陈远', '周宁', '何静'][i % 4],
        updatedAt: `2026-12-${String(10 + i).padStart(2, '0')} 16:20:00`,
        tag: spec.tag,
        favorite: i % 4 === 0,
      })
    }
  }
  return out
}

export interface MenuTreeNode {
  label: string
  value: string
  children?: MenuTreeNode[]
}

export const BENCHMARK_MENU_TREE: MenuTreeNode[] = [
  { label: '经营工作台', value: 'dashboard' },
  {
    label: '表单场景',
    value: 'group-form',
    children: [
      { label: '基础表单', value: 'form-basic' },
      { label: '分步表单', value: 'form-step' },
      { label: '高级表单', value: 'form-advanced' },
    ],
  },
  {
    label: '列表与表格',
    value: 'group-list',
    children: [
      { label: '通用增删改查', value: 'crud-general' },
      { label: '高级列表', value: 'list-advanced' },
    ],
  },
  {
    label: '系统管理',
    value: 'group-system',
    children: [
      { label: '字典管理', value: 'system-dict' },
      { label: '角色菜单权限', value: 'system-role-menu' },
    ],
  },
]

export function flattenMenuTreeLabels(ids: string[], nodes: MenuTreeNode[] = BENCHMARK_MENU_TREE): string[] {
  const out: string[] = []
  const walk = (list: MenuTreeNode[]) => {
    for (const node of list) {
      if (ids.includes(node.value)) out.push(node.label)
      if (node.children) walk(node.children)
    }
  }
  walk(nodes)
  return out
}

export const BENCHMARK_ROLE_SEEDS = [
  { value: 'admin', label: '系统管理员', remark: '拥有全部后台菜单与写操作权限' },
  { value: 'manager', label: '部门主管', remark: '拥有业务表单与列表管理权限' },
  { value: 'viewer', label: '访客角色', remark: '仅开放只读浏览入口' },
]

export function createInitialRoleMenus(): Record<string, string[]> {
  return {
    admin: ['dashboard', 'form-basic', 'crud-general'],
    manager: ['dashboard', 'crud-general'],
    viewer: ['dashboard'],
  }
}

export function createBenchmarkSchedules(): ScheduleSeed[] {
  return [
    { id: 'sch-1', startTime: '2026-12-10 10:00:00', endTime: '2026-12-10 11:00:00', content: '月度架构评审会', className: 'bg-info' },
    { id: 'sch-2', startTime: '2026-12-18 14:00:00', endTime: '2026-12-18 16:00:00', content: '资产盘点与巡检', className: 'bg-success' },
    { id: 'sch-3', startTime: '2026-12-29 09:30:00', endTime: '2026-12-29 10:30:00', content: '年终安全策略复盘', className: 'bg-warning' },
    { id: 'sch-4', startTime: '2026-12-29 14:00:00', endTime: '2026-12-29 15:00:00', content: 'Vamis 版本发布对齐', className: 'bg-info' },
  ]
}

export function createPipelineSeed() {
  return {
    stages: [
      { key: 'lead', label: '线索' },
      { key: 'negotiate', label: '洽谈' },
      { key: 'won', label: '成交' },
    ],
    cards: [
      { id: 'pipe-1', title: '星海制造采购商机', amount: 128000, stage: 'lead', ownerId: 'u-admin', version: 1 },
      { id: 'pipe-2', title: '云杉零售扩容商机', amount: 86000, stage: 'lead', ownerId: 'u-manager', version: 1 },
      { id: 'pipe-3', title: '长风物流数字看板', amount: 230000, stage: 'negotiate', ownerId: 'u-admin', version: 1 },
      { id: 'pipe-4', title: '远山能源锁单项目', amount: 350000, stage: 'negotiate', ownerId: 'u-admin', locked: true, version: 1 },
      { id: 'pipe-5', title: '青禾科技年度框架', amount: 420000, stage: 'won', ownerId: 'u-admin', version: 1 },
    ] as PipelineCard[],
  }
}

export const BENCHMARK_THRESHOLD_DEFAULTS = [
  { id: 't1', label: 'CPU 使用率', min: 0, max: 80 },
  { id: 't2', label: '内存使用率', min: 0, max: 85 },
]

export function createOrderDetail(orderNo: string, localeEn = false) {
  const safeNo = orderNo || 'PO-2026-0001'
  const num = Array.from(safeNo).reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  const statusKey = num % 3 === 0 ? 'enabled' : num % 3 === 1 ? 'repairing' : 'disabled'
  const statusMap: Record<string, string> = localeEn
    ? { enabled: 'Active', repairing: 'In transit', disabled: 'Completed' }
    : { enabled: '待审核', repairing: '履约中', disabled: '已完成' }
  const amount = 12800 + (num % 40) * 310
  return {
    orderNo: safeNo,
    title: `${safeNo} 采购履约单`,
    customer: localeEn ? 'Vamis Industrial Co.' : '星海智能制造有限公司',
    owner: localeEn ? 'Demo Owner' : '演示负责人',
    status: statusKey === 'enabled' ? 'pending' : statusKey === 'repairing' ? 'processing' : 'finished',
    statusLabel: statusMap[statusKey],
    statusStep: statusKey === 'enabled' ? 1 : statusKey === 'repairing' ? 2 : 3,
    amount,
    currency: 'CNY',
    createdAt: '2026-12-20 10:00:00',
    updatedAt: '2026-12-28 15:40:00',
    remark: '演示详情数据来自 /api/pro-mock/benchmark/orders-detail（Mock 种子）。',
    steps: [
      { title: localeEn ? 'Submitted' : '提交申请', description: '2026-12-20 10:00' },
      { title: localeEn ? 'In progress' : '业务处理中', description: '2026-12-24 14:30' },
      { title: localeEn ? 'Finished' : '完成归档', description: '2026-12-28 15:40' },
    ],
    lines: [
      { lineNo: 'L1', name: '边缘计算节点 Pro', spec: '64C / 128G', qty: 2, price: 4200, total: 8400 },
      { lineNo: 'L2', name: '核心交换机 48 口', spec: '万兆上联', qty: 1, price: 5600, total: 5600 },
    ],
  }
}

export function createAuditLogs(orderNo: string) {
  return [
    { id: `${orderNo}-log-1`, time: '2026-12-20 10:00:00', title: '创建单据', detail: `单据 ${orderNo} 由系统创建并提交审批`, operator: '系统管理员' },
    { id: `${orderNo}-log-2`, time: '2026-12-21 09:20:00', title: '补充附件', detail: '上传采购技术规格书与报价单', operator: '陈远' },
    { id: `${orderNo}-log-3`, time: '2026-12-24 14:30:00', title: '部门初审通过', detail: '预算与供应商资质校验通过，进入履约环节', operator: '部门主管' },
    { id: `${orderNo}-log-4`, time: '2026-12-28 15:40:00', title: '更新履约进度', detail: '供应商已确认排产计划并回传交付日期', operator: '周宁' },
  ]
}
