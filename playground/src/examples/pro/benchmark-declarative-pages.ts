/** 声明内聚对照纯 Schema 配方：pro-resource crudSpec 与 pro-page fields/dicts/tree 自动接线。 */

import type { ProCrudSpec, ProDictSpec } from '@maxid-open/vamis-pro'
import {
  BENCHMARK_COMPETITOR_URLS as URLS,
  BENCHMARK_ICONS as ICON,
  SELF_CHECK_MODES as MODES,
  buildBenchmarkPage,
  buildBenchmarkSelfCheckCard,
  buildOverlayModePair,
  buildOverlayPresentationSwitch,
  type OverlayPresentation,
  type SchemaRec,
} from './benchmark-shared'

/** crudSpec 弹层方式配置：presentation 同时设定详情与编辑默认承载，detailPresentation / editPresentation 可单独覆盖。 */
export interface ProCrudPresentationOptions {
  presentation?: OverlayPresentation
  detailPresentation?: OverlayPresentation
  editPresentation?: OverlayPresentation
}

function buildAssetStatusDicts(): Record<string, ProDictSpec> {
  return {
    assetStatus: {
      options: [
        { label: 'ProDemo.declDict.enabled', value: 'enabled' },
        { label: 'ProDemo.declDict.disabled', value: 'disabled' },
        { label: 'ProDemo.declDict.repairing', value: 'repairing' },
      ],
    },
  }
}

function buildDeclarativeCompareBanner(baselineUrl: string, linkLabelKey: string): SchemaRec {
  return {
    type: 'container',
    className: 'decl-compare-banner w-full min-w-0 flex items-center gap-3 flex-wrap',
    body: [
      { type: 'tpl', tpl: 'ProDemo.decl.compareHint' },
      { type: 'button', actionType: 'url', url: baselineUrl, label: linkLabelKey, size: 'sm', level: 'link', className: 'decl-baseline-link' },
    ],
  }
}

export function buildCrudSpecDeclarativeConfig(options: ProCrudPresentationOptions = {}): ProCrudSpec {
  return {
    resource: 'Device',
    name: 'DeviceCrudSpec',
    primaryField: 'id',
    versionField: 'version',
    presentation: options.presentation ?? 'dialog',
    detail: options.detailPresentation ? { enabled: true, presentation: options.detailPresentation } : true,
    columnsTogglable: true,
    persistColumnsKey: 'pro-demo-crud-declarative-cols',
    search: { togglable: true, defaultVisible: true },
    refresh: { mode: 'manual' },
    syncLocation: false,
    view: { pageSize: 5, syncLocation: false },
    dicts: buildAssetStatusDicts(),
    fields: [
      { name: 'code', label: 'ProDemo.decl.field.code', type: 'input-text', views: ['list', 'detail'], filterable: false },
      { name: 'title', label: 'ProDemo.decl.field.title', type: 'input-text', required: true, filterable: true },
      { name: 'status', label: 'ProDemo.decl.field.status', type: 'select', dict: 'assetStatus', filterable: true },
      { name: 'category', label: 'ProDemo.decl.field.category', type: 'input-text', filterable: true },
      { name: 'amount', label: 'ProDemo.decl.field.amount', type: 'input-number', filterable: false },
      { name: 'ownerId', label: 'ProDemo.decl.field.ownerId', type: 'input-text', filterable: false },
      { name: 'secretNote', label: 'ProDemo.decl.field.secretNote', type: 'input-text', sensitive: true, filterable: true },
    ],
    actions: {
      list: { url: '/api/pro-mock/benchmark/items', method: 'get' },
      create: { url: '/api/pro-mock/benchmark/items', method: 'post' },
      update: {
        url: '/api/pro-mock/benchmark/items/${id}',
        method: 'post',
        ...(options.editPresentation ? { presentation: options.editPresentation } : {}),
      },
      remove: { url: '/api/pro-mock/benchmark/items/${id}/delete', method: 'post' },
      batchRemove: { url: '/api/pro-mock/benchmark/items/batch-delete', method: 'post' },
    },
  }
}

function crudSpecResourceNode(crudSpec: ProCrudSpec, titleKey: string): SchemaRec {
  return { type: 'pro-resource', resource: crudSpec.resource, title: titleKey, crudSpec: crudSpec as unknown as Record<string, unknown> }
}

export function buildCrudDeclarativePage(options: ProCrudPresentationOptions = {}): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.decl.crud.title',
    [
      buildDeclarativeCompareBanner('/crud-general', 'ProDemo.decl.gotoCrudBaseline'),
      buildOverlayPresentationSwitch({ combinedVar: 'crudOverlay' }),
      ...buildOverlayModePair('crudOverlay', (presentation) =>
        crudSpecResourceNode(buildCrudSpecDeclarativeConfig({ ...options, presentation }), 'ProDemo.decl.crud.title'),
      ),
      buildBenchmarkSelfCheckCard({
        competitorName: 'RuoYi 通用增删改查（http://vue.ruoyi.vip）',
        competitorUrl: URLS.ruoyiLive,
        mode: MODES.pro,
        verified: 'pro-resource crudSpec 内聚：fields/dicts/actions 声明一次同源生成列表 mapping、筛选 Form（自动带查询按钮）、新建/编辑/详情与批量删除（presentation 统一指定弹框或抽屉，detail.presentation / actions.update.presentation 可单独覆盖，本页支持一键切换验证）；自动 pin id/version 回填、白名单 api.data、submitSucc reload 目标 CRUD、原生 persistKey 列持久化、sensitive 字段剔除筛选与 URL、内置单飞与失败保留输入；原生手写胶水大幅收敛。',
        gaps: '专有概念由手写 filter 内嵌 Form / onEvent.submitSucc / target / formData / apiData 模板变量收敛为 resource/fields/dicts/actions.url 等约 6–8 个声明键；底层仍输出纯原生 CRUD + Form Schema。',
      }),
    ],
    { className: 'pro-page-crud-declarative', data: { crudOverlay: options.presentation ?? 'dialog' } },
  )
}

export function buildDictCrudSpecConfig(options: ProCrudPresentationOptions = {}): ProCrudSpec {
  return {
    ...buildCrudSpecDeclarativeConfig(options),
    name: 'DictDemoCrudSpec',
    persistColumnsKey: 'pro-demo-dict-declarative-cols',
  }
}

export function buildDictDeclarativePage(options: ProCrudPresentationOptions = {}): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.decl.dict.title',
    [
      buildDeclarativeCompareBanner('/system/dict', 'ProDemo.decl.gotoDictBaseline'),
      {
        type: 'alert',
        level: 'info',
        title: 'ProDemo.decl.dict.cacheTitle',
        body: 'ProDemo.decl.dict.cacheBody',
        className: 'decl-dict-cache-note',
      },
      buildOverlayPresentationSwitch({ combinedVar: 'crudOverlay' }),
      ...buildOverlayModePair('crudOverlay', (presentation) =>
        crudSpecResourceNode(buildDictCrudSpecConfig({ ...options, presentation }), 'ProDemo.decl.dict.title'),
      ),
      buildBenchmarkSelfCheckCard({
        competitorName: 'Ant Design Pro 字典与查询表格（preview.pro.ant.design）',
        competitorUrl: URLS.antProTable,
        mode: MODES.pro,
        verified: '字段级 dict 元数据一处声明同源驱动筛选下拉、新建/编辑下拉、列表 mapping、详情 property mapping 四视图（详情与编辑均支持弹框/抽屉切换且字典 label 同源）；静态 options 的 label 使用 ProDemo.* 词包键，切语言 label 热切而业务 value 与未提交筛选草稿不变。',
        gaps: '字典项后台 CRUD 维护界面本身仍是原生页面 /system/dict（宿主预演），本页内聚的是字段级 dict 元数据四视图同源契约（C4 字典部分）；远程字典缓存失效（invalidateDictCache / cache: 0）只清接口缓存，组件数据刷新仍走标准 reload。',
      }),
    ],
    { className: 'pro-page-dict-declarative', data: { crudOverlay: options.presentation ?? 'dialog' } },
  )
}

export function buildDetailDeclarativePage(): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.decl.detail.title',
    [
      buildDeclarativeCompareBanner('/detail-basic', 'ProDemo.decl.gotoDetailBaseline'),
      {
        type: 'pro-page',
        layout: 'detail',
        title: 'ProDemo.decl.detail.title',
        data: {
          code: 'AST-1001',
          title: '边缘计算节点-01（声明式详情）',
          status: 'enabled',
          category: 'compute',
          amount: 1335,
          ownerId: 'u-admin',
        },
        dicts: buildAssetStatusDicts(),
        fields: [
          { name: 'code', label: 'ProDemo.decl.field.code', colSpan: 1 },
          { name: 'title', label: 'ProDemo.decl.field.title', colSpan: 2 },
          { name: 'status', label: 'ProDemo.decl.field.status', dict: 'assetStatus', colSpan: 1 },
          { name: 'amount', label: 'ProDemo.decl.field.amount', colSpan: 1 },
          { name: 'category', label: 'ProDemo.decl.field.category', colSpan: 1 },
          { name: 'ownerId', label: 'ProDemo.decl.field.ownerId', colSpan: 1 },
        ],
      },
      buildBenchmarkSelfCheckCard({
        competitorName: 'Ant Design Pro 高级详情页（preview.pro.ant.design/profile/advanced）',
        competitorUrl: URLS.antProDetail,
        mode: MODES.pro,
        verified: 'pro-page layout: detail 下只传 fields/dicts（不传 items）即可自动 compileProFields 为原生 property items；字段 label 词包翻译、colSpan 跨列与 status 字典 mapping 标签自动接线。',
        gaps: '未内聚项：复杂详情页多 Tab、关联表格与自定义区块布局仍通过 pro-page related/back/toolbar 或原生 Slot 组合。',
      }),
    ],
    { className: 'pro-page-detail-declarative' },
  )
}

function treeTableDeclarativeNode(presentation: OverlayPresentation, options: ProCrudPresentationOptions = {}): SchemaRec {
  return {
    type: 'pro-page',
    layout: 'tree-table',
    title: 'ProDemo.decl.treeTable.title',
    tree: {
      source: { url: '/api/pro-mock/benchmark/depts' },
      field: 'deptId',
      labelField: 'label',
      valueField: 'value',
      target: 'TreeTableDeclCrud',
    },
    crudSpec: {
      resource: 'DeptAsset',
      name: 'TreeTableDeclCrud',
      primaryField: 'id',
      presentation,
      detail: options.detailPresentation ? { enabled: true, presentation: options.detailPresentation } : true,
      syncLocation: false,
      refresh: { mode: 'manual' },
      view: { pageSize: 5, syncLocation: false },
      fields: [
        { name: 'code', label: 'ProDemo.decl.field.code', filterable: false },
        { name: 'title', label: 'ProDemo.decl.field.title', filterable: false },
        { name: 'deptId', label: 'ProDemo.decl.field.deptId', filterable: false },
      ],
      actions: {
        list: { url: '/api/pro-mock/benchmark/items', method: 'get' },
        update: {
          url: '/api/pro-mock/benchmark/items/${id}',
          method: 'post',
          ...(options.editPresentation ? { presentation: options.editPresentation } : {}),
        },
      },
    },
  }
}

export function buildTreeTableDeclarativePage(options: ProCrudPresentationOptions = {}): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.decl.treeTable.title',
    [
      buildDeclarativeCompareBanner('/tree-master', 'ProDemo.decl.gotoTreeBaseline'),
      buildOverlayPresentationSwitch({ combinedVar: 'crudOverlay' }),
      ...buildOverlayModePair('crudOverlay', (presentation) => treeTableDeclarativeNode(presentation, options)),
      buildBenchmarkSelfCheckCard({
        competitorName: 'Ant Design Pro 树表联动查询表格（preview.pro.ant.design/list/table-list）',
        competitorUrl: URLS.antProTable,
        mode: MODES.pro,
        verified: 'pro-page tree 声明自动编译左树 input-tree（labelField/valueField/source）并生成 itemClick → reload target 事件链（携带 deptId=${event.data.item.value} 且 page 归 1）；右侧 crudSpec 编译原生 CRUD，行详情与编辑支持弹框/抽屉切换。',
        gaps: '右树形栅格布局（md 3:9）与 CRUD 表格列/分页为底座原生能力；右侧列表目前可直接传 table 原生 Slot 或 crudSpec 声明，本页采用 crudSpec。',
      }),
    ],
    { className: 'pro-page-tree-table-declarative', data: { crudOverlay: options.presentation ?? 'dialog' } },
  )
}

export function buildDeclarativeMenuGroup(): Record<string, unknown> {
  return {
    label: 'ProDemo.nav.declarativeScenes',
    icon: ICON.table,
    children: [
      { label: 'ProDemo.nav.crudDeclarative', url: '/crud-declarative', icon: ICON.table, schema: buildCrudDeclarativePage() },
      { label: 'ProDemo.nav.dictDeclarative', url: '/dict-declarative', icon: ICON.dict, schema: buildDictDeclarativePage() },
      { label: 'ProDemo.nav.detailDeclarative', url: '/detail-declarative', icon: ICON.detail, schema: buildDetailDeclarativePage() },
      { label: 'ProDemo.nav.treeTableDeclarative', url: '/tree-table-declarative', icon: ICON.tree, schema: buildTreeTableDeclarativePage() },
    ],
  }
}
