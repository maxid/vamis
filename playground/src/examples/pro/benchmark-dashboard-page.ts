/** 原地升级 /dashboard 的纯 Schema 内容组装（保留原指标卡、演示数据与趋势文案、admin GROSS_REVENUE 指标）。 */

import {
  BENCHMARK_COMPETITOR_URLS as URLS,
  SELF_CHECK_MODES as MODES,
  buildBenchmarkSelfCheckCard,
  type SchemaRec,
} from './benchmark-shared'

export function buildDashboardExtraTabsBody(existingBarsAndRank: unknown[]): SchemaRec[] {
  return [
    {
      type: 'tabs',
      className: 'dashboard-benchmark-tabs',
      mountOnEnter: true,
      tabs: [
        {
          title: '分析看板',
          body: [
            {
              type: 'container',
              className: 'dashboard-admin-revenue-block',
              visibleOn: 'canViewAdminReport',
              body: [
                {
                  type: 'crud',
                  name: 'DashboardRevenueCrud',
                  api: '/api/pro-mock/admin-report',
                  perPage: 2,
                  headerToolbar: [],
                  columns: [
                    { name: 'metric', label: '经营指标标识' },
                    { name: 'value', label: '经营指标数值' },
                  ],
                },
              ],
            },
            {
              type: 'grid',
              className: 'dashboard-native-charts-grid',
              gap: 'md',
              columns: [
                {
                  md: 4,
                  xs: 12,
                  body: {
                    type: 'panel',
                    title: '成交金额趋势（折线图）',
                    body: [
                      {
                        type: 'chart',
                        className: 'benchmark-dash-line-chart',
                        height: 240,
                        api: '/api/pro-mock/benchmark/dashboard-charts',
                        config: {
                          backgroundColor: 'transparent',
                          animation: false,
                          tooltip: { trigger: 'axis' },
                          legend: { top: 0, textStyle: { color: '#707d91' } },
                          grid: { left: 8, right: 16, top: 36, bottom: 24, containLabel: true },
                          xAxis: { type: 'category', data: '${categories || []}', axisLabel: { color: '#707d91' } },
                          yAxis: { type: 'value', axisLabel: { color: '#707d91' } },
                          series: [{ type: 'line', name: '成交金额', smooth: true, data: '${lineSeries || []}' }],
                        },
                      },
                    ],
                  },
                },
                {
                  md: 4,
                  xs: 12,
                  body: {
                    type: 'panel',
                    title: '新增订单柱状对比（柱状图）',
                    body: [
                      {
                        type: 'chart',
                        className: 'benchmark-dash-bar-chart',
                        height: 240,
                        api: '/api/pro-mock/benchmark/dashboard-charts',
                        config: {
                          backgroundColor: 'transparent',
                          animation: false,
                          tooltip: { trigger: 'axis' },
                          legend: { top: 0, textStyle: { color: '#707d91' } },
                          grid: { left: 8, right: 16, top: 36, bottom: 24, containLabel: true },
                          xAxis: { type: 'category', data: '${categories || []}', axisLabel: { color: '#707d91' } },
                          yAxis: { type: 'value', axisLabel: { color: '#707d91' } },
                          series: [{ type: 'bar', name: '新增订单', data: '${barSeries || []}' }],
                        },
                      },
                    ],
                  },
                },
                {
                  md: 4,
                  xs: 12,
                  body: {
                    type: 'panel',
                    title: '资产分类占比（饼图，点击扇区联动）',
                    body: [
                      {
                        type: 'chart',
                        className: 'benchmark-dash-pie-chart',
                        height: 240,
                        api: '/api/pro-mock/benchmark/dashboard-charts',
                        config: {
                          backgroundColor: 'transparent',
                          animation: false,
                          tooltip: { trigger: 'item' },
                          series: [{ type: 'pie', name: '资产分类', radius: '60%', label: { color: '#707d91' }, data: '${pieData || []}' }],
                        },
                        onEvent: {
                          click: {
                            actions: [
                              { actionType: 'setValue', target: 'selectedPie', value: '${event.data.name}' },
                            ],
                          },
                        },
                      },
                      { type: 'input-text', name: 'selectedPie', label: false, className: 'pie-selected-input', placeholder: '点击饼图扇区选择资产分类' },
                      { type: 'tpl', className: 'pie-selected-tpl', tpl: "当前饼图选中分类：${selectedPie || '全部资产'}" },
                    ],
                  },
                },
              ],
            },
            ...existingBarsAndRank,
          ],
        },
        {
          title: '工作台',
          body: [
            {
              type: 'panel',
              title: '快捷入口',
              body: [
                {
                  type: 'button-group',
                  buttons: [
                    { type: 'button', label: '通用资产 CRUD', actionType: 'url', url: '/crud-general', level: 'primary' },
                    { type: 'button', label: '基础表单', actionType: 'url', url: '/form-basic' },
                    { type: 'button', label: '分步表单', actionType: 'url', url: '/form-step' },
                    { type: 'button', label: '日历日程', actionType: 'url', url: '/calendar' },
                  ],
                },
              ],
            },
            {
              type: 'table',
              className: 'dashboard-workbench-todo',
              title: '我的待办',
              data: [
                { id: 'todo-1', orderNo: 'V-002', title: '待审核订单 V-002 复核', level: '高' },
                { id: 'todo-2', orderNo: 'PO-2026-0001', title: '采购履约单 PO-2026-0001 跟进', level: '中' },
              ],
              columns: [
                { name: 'title', label: '待办事项' },
                { name: 'level', label: '优先级' },
                {
                  type: 'operation',
                  label: '操作',
                  buttons: [
                    { type: 'button', label: '去处理', size: 'sm', actionType: 'url', url: '/detail-advanced/${orderNo}', level: 'link' },
                  ],
                },
              ],
            },
            {
              type: 'panel',
              title: '最新动态（演示数据）',
              body: [
                { type: 'timeline', className: 'dashboard-workbench-timeline', source: '/api/pro-mock/benchmark/workbench-feed' },
              ],
            },
            buildBenchmarkSelfCheckCard({
              competitorName: 'Ant Design Pro 分析看板与工作台（preview.pro.ant.design/dashboard/analysis）',
              competitorUrl: URLS.antProDashboard,
              mode: MODES.native,
              verified: '原生 tabs 分析看板/工作台双标签；原生 chart（line/bar/pie config 模板绑定 service 数据域）饼图点击事件回写分类到 tpl；admin 指标接口保留 GROSS_REVENUE 与角色隔离；工作台快捷入口路由跳转、待办跳详情与 timeline 远程动态。',
              gaps: '图表下钻看板编辑布局未内聚为专用 dashboard 模板组件（归 C-DASH 候选）。',
            }),
          ],
        },
      ],
    },
  ]
}
