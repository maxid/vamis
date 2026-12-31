/** 列表与表格对标纯 Schema 配方：/list-advanced、/crud-general、/list-cards、/tree-master。 */

import {
  BENCHMARK_COMPETITOR_URLS as URLS,
  SELF_CHECK_MODES as MODES,
  buildBenchmarkPage,
  buildBenchmarkSelfCheckCard,
  buildDetailPropertyItems,
  buildFieldSelect,
  buildOverlayPresentationSwitch,
  buildSwitchableDetailButtons,
  buildSwitchableWriteButtons,
  buildWriteDialogButton,
  overlayPresentationData,
  type OverlayPresentationOptions,
  type SchemaRec,
} from './benchmark-shared'

const STATUS_OPTIONS = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' },
  { label: '维修中', value: 'repairing' },
]

const CATEGORY_OPTIONS = [
  { label: '计算设备', value: 'compute' },
  { label: '网络设备', value: 'network' },
  { label: '存储设备', value: 'storage' },
  { label: '安全设备', value: 'security' },
]

const DICT_MAPPING_SOURCE = '/api/pro-mock/benchmark/dict-options?type=asset_status'

const STATUS_MAPPING_COLUMN: SchemaRec = {
  name: 'status',
  label: '状态（远程字典）',
  type: 'mapping',
  source: { method: 'get', url: DICT_MAPPING_SOURCE, cache: 0 },
  labelField: 'label',
  valueField: 'value',
  width: 120,
}

function itemWriteFields(prefixLabel: string): SchemaRec[] {
  return [
    { type: 'input-text', name: 'title', label: '资产名称', required: true, placeholder: `${prefixLabel}名称` },
    { type: 'select', name: 'status', label: '状态', options: STATUS_OPTIONS },
    { type: 'select', name: 'category', label: '资产分类', options: CATEGORY_OPTIONS },
    { type: 'input-number', name: 'amount', label: '金额' },
  ]
}

function assetDetailButtons(className: string, buttonLabel = '详情'): SchemaRec[] {
  return buildSwitchableDetailButtons({
    label: buttonLabel,
    items: buildDetailPropertyItems([
      { name: 'code', label: '资产编码' },
      { name: 'title', label: '资产名称' },
      { name: 'status', label: '状态' },
      { name: 'category', label: '分类' },
      { name: 'amount', label: '金额' },
      { name: 'version', label: '版本' },
    ]),
    buttonExtra: { className },
  })
}

function itemEditButtons(options: {
  reloadTarget: string
  formName: string
  className?: string
  label?: string
  dialogTitle?: string
  url?: string
  confirmLabel?: string
}): SchemaRec[] {
  const url = options.url || '/api/pro-mock/benchmark/items/${id}'
  const byCode = url.includes('${code}')
  return buildSwitchableWriteButtons({
    label: options.label || '编辑',
    dialogTitle: options.dialogTitle || '编辑资产条目（乐观锁 version）',
    url,
    initApi: url,
    formName: options.formName,
    buttonExtra: {
      ...(options.className ? { className: options.className } : {}),
      data: byCode ? { code: '${code}', version: '${version}' } : { id: '${id}', version: '${version}' },
    },
    formData: byCode
      ? { code: '${code}', version: '${version}', title: '${title}' }
      : { id: '${id}', version: '${version}', title: '${title}', status: '${status}', category: '${category}', amount: '${amount}' },
    apiData: { title: '${title}', status: '${status}', category: '${category}', amount: '${amount}', version: '${version}' },
    fields: itemWriteFields('编辑'),
    reloadTarget: options.reloadTarget,
    confirmLabel: options.confirmLabel || '保存修改',
  })
}

function itemOperationColumn(label: string, reloadTarget: string, prefix: string, formPrefix: string): SchemaRec {
  return {
    type: 'operation',
    label,
    width: 240,
    buttons: [
      ...assetDetailButtons(`${prefix}-detail-btn`),
      ...itemEditButtons({ reloadTarget, formName: `${formPrefix}EditOverlayForm`, className: `${prefix}-edit-btn` }),
    ],
  }
}

export function buildListAdvancedPage(options: OverlayPresentationOptions = {}): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.listAdvanced.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: 'Ant Design Pro 查询表格（preview.pro.ant.design/list/table-list）',
        competitorUrl: URLS.antProTable,
        mode: MODES.native,
        verified: '原生 CRUD filter 筛选 + filterTogglable/filter-toggler 展开收起、columnsTogglable 列显隐、headerToolbar 内建字符串 export-csv/reload/bulkActions、超宽列与 fixed 声明、状态列远程字典 mapping source、App 白名单 URL query 同步（仅 filter 字段与 page/perPage）；行详情/编辑支持弹框或抽屉切换。',
        gaps: 'URL query 由宿主 App 壳统一接管而非 CRUD 直接写 window.location；列 fixed sticky 视觉属于底座列渲染能力。',
      }),
      buildOverlayPresentationSwitch(),
      {
        type: 'crud',
        name: 'BenchmarkAdvancedCrud',
        className: 'benchmark-advanced-crud',
        api: '/api/pro-mock/benchmark/items',
        primaryField: 'id',
        perPage: 5,
        selectable: true,
        filterTogglable: true,
        filterDefaultVisible: true,
        columnsTogglable: true,
        filter: {
          type: 'form',
          mode: 'inline',
          body: [
            { type: 'input-text', name: 'code', label: '资产编码' },
            { type: 'input-text', name: 'title', label: '资产名称' },
            buildFieldSelect('status', '资产状态', STATUS_OPTIONS, { clearable: true }),
          ],
        },
        headerToolbar: ['bulkActions', 'filter-toggler', 'reload', 'export-csv'],
        bulkActions: [
          buildWriteDialogButton({
            label: '批量启用',
            dialogTitle: '批量启用确认',
            url: '/api/pro-mock/benchmark/items/batch-status',
            buttonExtra: { className: 'bulk-enable-btn', level: 'primary' },
            apiData: { ids: '${ids}', status: 'enabled' },
            formData: { ids: '${ids}' },
            fields: [{ type: 'alert', level: 'info', body: '将选中的资产记录批量设为启用状态，取消不会发送请求。' }],
            confirmLabel: '确认批量启用',
            reloadTarget: 'BenchmarkAdvancedCrud',
          }),
        ],
        columns: [
          { name: 'code', label: '资产编码', width: 150, fixed: 'left' },
          { name: 'title', label: '资产名称', width: 200, fixed: 'left' },
          STATUS_MAPPING_COLUMN,
          { name: 'category', label: '分类', width: 150 },
          { name: 'deptId', label: '部门编号', width: 160 },
          { name: 'ownerId', label: '负责人', width: 140 },
          { name: 'amount', label: '金额（元）', width: 150 },
          { name: 'stock', label: '库存', width: 120 },
          { name: 'priority', label: '优先级', width: 120 },
          { name: 'version', label: '版本号', width: 100 },
          { name: 'updatedAt', label: '更新时间', width: 190, fixed: 'right' },
          itemOperationColumn('操作', 'BenchmarkAdvancedCrud', 'advanced', 'Advanced'),
        ],
      },
    ],
    { className: 'pro-page-list-advanced', data: overlayPresentationData(options) },
  )
}

export function buildCrudGeneralPage(options: OverlayPresentationOptions = {}): SchemaRec {
  const generalCrud = {
    type: 'crud',
    name: 'BenchmarkGeneralCrud',
    className: 'benchmark-general-crud',
    api: '/api/pro-mock/benchmark/items',
    primaryField: 'id',
    perPage: 5,
    selectable: true,
    filter: {
      type: 'form',
      mode: 'inline',
      body: [
        { type: 'input-text', name: 'code', label: '资产编码' },
        { type: 'input-text', name: 'title', label: '资产名称' },
      ],
    },
    headerToolbar: [
      'bulkActions',
      'reload',
      buildWriteDialogButton({
        label: '新建资产',
        dialogTitle: '新建资产条目',
        url: '/api/pro-mock/benchmark/items',
        buttonExtra: { className: 'crud-create-btn', level: 'primary' },
        fields: [
          { type: 'input-text', name: 'code', label: '资产编码（留空自动生成）' },
          ...itemWriteFields('新建'),
          { type: 'input-text', name: 'deptId', label: '所属部门编号' },
        ],
        formData: { status: 'enabled', category: 'compute', amount: 100, deptId: 'd-dev-web' },
        reloadTarget: 'BenchmarkGeneralCrud',
        confirmLabel: '确认新建',
      }),
    ],
    bulkActions: [
      buildWriteDialogButton({
        label: '批量删除',
        dialogTitle: '批量删除确认',
        url: '/api/pro-mock/benchmark/items/batch-delete',
        buttonExtra: { className: 'crud-batch-delete-btn', level: 'danger' },
        apiData: { ids: '${ids}' },
        formData: { ids: '${ids}' },
        fields: [{ type: 'alert', level: 'warning', body: '确认删除选中的全部记录？点击取消不会发送任何请求。' }],
        confirmLabel: '确认批量删除',
        reloadTarget: 'BenchmarkGeneralCrud',
      }),
    ],
    columns: [
      { name: 'id', label: 'ID', width: 110 },
      { name: 'code', label: '资产编码', width: 120 },
      { name: 'title', label: '资产名称', width: 180 },
      STATUS_MAPPING_COLUMN,
      { name: 'category', label: '分类', width: 110 },
      { name: 'ownerId', label: '负责人', width: 110 },
      { name: 'amount', label: '金额', width: 110 },
      { name: 'version', label: '版本', width: 80 },
      {
        type: 'operation',
        name: '__op',
        label: '操作',
        width: 250,
        buttons: [
          ...assetDetailButtons('crud-detail-btn'),
          ...itemEditButtons({
            reloadTarget: 'BenchmarkGeneralCrud',
            formName: 'GeneralEditOverlayForm',
            className: 'crud-edit-btn',
          }),
          buildWriteDialogButton({
            label: '删除',
            dialogTitle: '删除确认',
            url: '/api/pro-mock/benchmark/items/${id}/delete',
            buttonExtra: {
              className: 'crud-delete-btn',
              level: 'danger',
              data: { id: '${id}', version: '${version}' },
            },
            apiData: { id: '${id}', version: '${version}' },
            formData: { id: '${id}', version: '${version}' },
            fields: [{ type: 'alert', level: 'warning', body: '确认删除当前这一行吗？取消将关闭弹窗且不产生删除请求。' }],
            confirmLabel: '确认删除',
            reloadTarget: 'BenchmarkGeneralCrud',
          }),
        ],
      },
    ],
  }

  const codeCrud = {
    type: 'crud',
    name: 'BenchmarkCodeCrud',
    className: 'benchmark-code-crud',
    api: '/api/pro-mock/benchmark/items',
    primaryField: 'code',
    perPage: 5,
    columns: [
      { name: 'code', label: '业务编码（主键 code）', width: 140 },
      { name: 'title', label: '资产名称', width: 200 },
      { name: 'version', label: '版本', width: 90 },
      {
        type: 'operation',
        name: '__codeOp',
        label: '按 code 操作',
        width: 270,
        buttons: [
          ...assetDetailButtons('code-detail-btn', '详情'),
          ...buildSwitchableWriteButtons({
            label: '按code改名',
            dialogTitle: '按业务编码编辑（非 id 主键）',
            url: '/api/pro-mock/benchmark/items/by-code/${code}',
            formName: 'CodeEditOverlayForm',
            buttonExtra: { className: 'code-edit-btn' },
            formData: { code: '${code}', version: '${version}', title: '${title}' },
            apiData: { title: '${title}', version: '${version}' },
            fields: [{ type: 'input-text', name: 'title', label: '资产名称', required: true }],
            reloadTarget: 'BenchmarkCodeCrud',
            confirmLabel: '按编码保存',
          }),
          buildWriteDialogButton({
            label: '按code删除',
            dialogTitle: '按业务编码删除（非 id 主键）',
            url: '/api/pro-mock/benchmark/items/by-code/${code}/delete',
            buttonExtra: { className: 'code-delete-btn', level: 'danger' },
            formData: { code: '${code}', version: '${version}' },
            apiData: { version: '${version}' },
            fields: [{ type: 'alert', level: 'warning', body: '仅删除 code 精确匹配的这一行，同前缀编码行不受影响。' }],
            confirmLabel: '确认按编码删除',
            reloadTarget: 'BenchmarkCodeCrud',
          }),
        ],
      },
    ],
  }

  return buildBenchmarkPage(
    'ProDemo.crudGeneral.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: 'RuoYi 通用增删改查标尺（http://vue.ruoyi.vip 通用 CRUD）',
        competitorUrl: URLS.ruoyiLive,
        mode: MODES.recipe,
        verified: '原生 CRUD + 弹窗 Form WRITE-01：新建/编辑行值回填/乐观锁 version 409 冲突保留输入/删除二次确认取消 0 请求/批量勾选删除/内置单飞防连点；非 id 主键 primaryField=code 按 code 精确更新与删除；Form.reload 缺省改由 submitSucc reload 目标刷新（不污染筛选与 URL）；详情与编辑均可切换弹框或抽屉交互。',
        gaps: '整套 CRUD 表单回填/白名单提交/乐观锁错误交互尚未封装为单一 pro-crud 模板组件，属于宿主配方组装，待 C-CRUD 项内聚。',
      }),
      buildOverlayPresentationSwitch(),
      generalCrud,
      {
        type: 'fieldset',
        title: '非 id 主键对照区（primaryField: code）',
        collapsable: true,
        collapsed: false,
        body: [codeCrud],
      },
    ],
    { className: 'pro-page-crud-general', data: overlayPresentationData(options) },
  )
}

function cardListPair(tabKey: string, crudBaseName: string): SchemaRec[] {
  const crudName = `${crudBaseName}Crud`
  const favoriteBtn = (cls: string) => ({
    type: 'button',
    label: '切换收藏',
    actionType: 'ajax',
    level: 'link',
    size: 'sm',
    className: cls,
    reload: crudName,
    api: { method: 'post', url: '/api/pro-mock/benchmark/articles/${id}/toggle-favorite' },
  })
  return [
    {
      type: 'crud',
      name: crudName,
      className: `benchmark-article-crud ${crudBaseName.toLowerCase()}-crud`,
      mode: 'cards',
      api: `/api/pro-mock/benchmark/articles?tab=${tabKey}`,
      primaryField: 'id',
      perPage: 4,
      selectable: false,
      visibleOn: "viewMode !== 'list'",
      filter: {
        type: 'form',
        mode: 'inline',
        body: [{ type: 'input-text', name: 'keyword', label: '关键词搜索' }],
      },
      card: {
        title: '${title}',
        subTitle: '${tag} · ${author}',
        body: [
          { type: 'tpl', tpl: '${summary}' },
          { type: 'tpl', className: 'article-fav-state', tpl: "状态：${favorite ? '已收藏' : '未收藏'}（${updatedAt}）" },
          { type: 'container', body: [favoriteBtn('article-fav-btn')] },
        ],
      },
    },
    {
      type: 'crud',
      name: `${crudName}Table`,
      className: 'benchmark-article-table-crud',
      mode: 'table',
      api: `/api/pro-mock/benchmark/articles?tab=${tabKey}`,
      primaryField: 'id',
      perPage: 4,
      selectable: false,
      visibleOn: "viewMode === 'list'",
      filter: {
        type: 'form',
        mode: 'inline',
        body: [{ type: 'input-text', name: 'keyword', label: '关键词搜索' }],
      },
      columns: [
        { name: 'title', label: '标题', width: 220 },
        { name: 'author', label: '作者', width: 100 },
        { name: 'favorite', label: '是否收藏', width: 100 },
        { name: 'updatedAt', label: '更新时间', width: 170 },
        { type: 'operation', label: '操作', buttons: [favoriteBtn('article-fav-btn-table')] },
      ],
    },
  ]
}

export function buildListCardsPage(): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.listCards.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: 'Ant Design Pro 卡片列表（preview.pro.ant.design/list/card-list）',
        competitorUrl: URLS.antProCardList,
        mode: MODES.native,
        verified: '原生 tabs 三频道（articles/projects/applications）各自拉取列表数据并支持 keyword 搜索、卡片/表格视图按钮经数据域 viewMode + visibleOn 互斥切换、切换收藏写接口并精确 reload 当前 CRUD。',
        gaps: '卡片封面图上传与 masonry 瀑布流布局未内聚为专用卡片列表模板（C-LIST 候选）。',
      }),
      {
        type: 'container',
        className: 'benchmark-list-cards-body',
        body: [
          {
            type: 'button-group',
            className: 'article-view-switcher',
            buttons: [
              { type: 'button', label: '卡片视图', actionType: 'setValue', args: { viewMode: 'cards' }, className: 'view-mode-cards-btn' },
              { type: 'button', label: '列表视图', actionType: 'setValue', args: { viewMode: 'list' }, className: 'view-mode-list-btn' },
            ],
          },
          {
            type: 'tabs',
            className: 'article-list-tabs',
            tabs: [
              { title: '文章（articles）', value: 'articles', body: cardListPair('articles', 'ArticlesCards') },
              { title: '项目（projects）', value: 'projects', body: cardListPair('projects', 'ProjectsCards') },
              { title: '应用（applications）', value: 'applications', body: cardListPair('applications', 'ApplicationsCards') },
            ],
          },
        ],
      },
    ],
    { className: 'pro-page-list-cards', data: { viewMode: 'cards' } },
  )
}

export function buildTreeMasterPage(options: OverlayPresentationOptions = {}): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.treeMaster.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: '若依部门树联动列表（http://vue.ruoyi.vip 树表）',
        competitorUrl: URLS.ruoyiLive,
        mode: MODES.native,
        verified: '左侧 input-tree（source 远程部门树，子字段 children）itemClick 事件携带 event.data.item.value → reload 右侧 CRUD 并合并 deptId 且重置 page=1；「全部部门」清空 deptId 恢复全量；右侧宽表多列，行详情/编辑支持弹框或抽屉切换。',
        gaps: '树表左栏折叠拖拽宽度未内聚为专用 tree-crud 模板（C-TREECRUD 候选）。',
      }),
      { type: 'tpl', className: 'tree-master-selected-hint', tpl: '部门联动说明：点击左侧部门节点后右侧自动按子树部门过滤并重置第 1 页（当前部门筛选由列表请求携带）。' },
      buildOverlayPresentationSwitch(),
      {
        type: 'grid',
        gap: 'md',
        columns: [
          {
            md: 4,
            body: {
              type: 'panel',
              title: false,
              body: [
                { type: 'button', label: '全部部门', actionType: 'reload', target: 'TreeMasterCrud', data: { deptId: '' }, className: 'tree-master-reset-btn mb-3', size: 'sm' },
                {
                  type: 'input-tree',
                  name: 'masterDeptTree',
                  label: false,
                  className: 'tree-master-dept-input',
                  source: '/api/pro-mock/benchmark/depts',
                  labelField: 'label',
                  valueField: 'value',
                  initiallyOpen: true,
                  onEvent: {
                    itemClick: {
                      actions: [
                        {
                          actionType: 'reload',
                          target: 'TreeMasterCrud',
                          data: { deptId: '${event.data.item.value}' },
                        },
                      ],
                    },
                  },
                },
              ],
            },
          },
          {
            md: 8,
            body: [
              {
                type: 'crud',
                name: 'TreeMasterCrud',
                className: 'benchmark-tree-master-crud',
                api: '/api/pro-mock/benchmark/items',
                primaryField: 'id',
                perPage: 5,
                headerToolbar: ['reload'],
                columns: [
                  { name: 'code', label: '编码', width: 130, fixed: 'left' },
                  { name: 'title', label: '资产名称', width: 180 },
                  { name: 'deptId', label: '部门编号', width: 150 },
                  { name: 'category', label: '分类', width: 140 },
                  { name: 'ownerId', label: '负责人', width: 140 },
                  { name: 'amount', label: '金额', width: 140 },
                  { name: 'stock', label: '库存', width: 120 },
                  { name: 'updatedAt', label: '更新时间', width: 180, fixed: 'right' },
                  itemOperationColumn('操作', 'TreeMasterCrud', 'tree', 'Tree'),
                ],
              },
            ],
          },
        ],
      },
    ],
    { className: 'pro-page-tree-master', data: overlayPresentationData(options) },
  )
}
