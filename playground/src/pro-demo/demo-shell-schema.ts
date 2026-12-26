/**
 * Pro 全站示例的初始外壳 Schema（§9.4.1 第 3 项宿主深链接入切片）。
 * 页面暂为内嵌骨架页（零 schemaApi 网络依赖）；订单筛选/审核、Mock 与角色投影在后续 §9.4.3 / §9.4.4 切片替换。
 */

export interface ProDemoShellOptions {
  brandName?: string
}

interface DemoPageSeed {
  label: string
  url: string
  slug: string
  description: string
}

const DEFAULT_PAGES: readonly DemoPageSeed[] = [
  {
    label: '工作台',
    url: '/dashboard',
    slug: 'dashboard',
    description: '指标与趋势概览（后续切片接入演示指标与标注数据源）。',
  },
  {
    label: '订单中心',
    url: '/orders',
    slug: 'orders',
    description: '订单分页、筛选、详情抽屉与审核写将在接入文档站 Mock 后开放。',
  },
  {
    label: '管理报表',
    url: '/reports',
    slug: 'reports',
    description: '角色菜单与访问权限投影演示页（后续切片接入角色控制）。',
  },
  {
    label: '个人中心',
    url: '/profile',
    slug: 'profile',
    description: '资料与修改密码表单交互演示页（后续切片接入完整 Profile 模板）。',
  },
]

export function buildProDemoShellSchema(options: ProDemoShellOptions = {}) {
  return {
    type: 'app',
    brandName: options.brandName ?? 'Vamis Pro 全站示例',
    pages: DEFAULT_PAGES.map((item) => ({
      label: item.label,
      url: item.url,
      schema: {
        type: 'container',
        className: `pro-demo-page pro-demo-page-${item.slug}`,
        body: [
          { type: 'tpl', tpl: `<h3>${item.label}</h3>` },
          { type: 'tpl', tpl: `<p>${item.description}</p>` },
        ],
      },
    })),
  }
}
