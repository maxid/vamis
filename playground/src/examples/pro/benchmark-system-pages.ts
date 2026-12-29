/** 字典同源、角色菜单权限与日历专属视图纯 Schema 配方。 */

import { compileAccessExpr, compileNodeAccessInSchema } from '@maxid-open/vamis-pro'
import {
  BENCHMARK_COMPETITOR_URLS as URLS,
  SELF_CHECK_MODES as MODES,
  buildBenchmarkPage,
  buildBenchmarkSelfCheckCard,
  buildFieldSelect,
  buildWriteDialogButton,
  type SchemaRec,
} from './benchmark-shared'

export function buildSystemDictPage(): SchemaRec {
  const reloadBoth = ['DictItemsCrud', 'DictSameSourceService']
  return buildBenchmarkPage(
    'ProDemo.systemDict.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: '若依字典管理（doc.ruoyi.vip 系统管理字典章节）',
        competitorUrl: URLS.ruoyiDoc,
        mode: MODES.recipe,
        verified: '字典项 CRUD 编辑 label 保存后写接口使字典 version+1；onEvent.submitSucc 同时 reload 字典项 CRUD 与外层同源 service（强制重拉 /dict-options，绕开 URL 缓存）；同源 service 数据域 options 驱动 select 下拉、map 对象经 mapping source=$map 驱动状态映射标签同步更新，无需刷新浏览器。',
        gaps: '跨页缓存主动失效由 G-B 缓存域能力负责；本页演示同源数据重拉保证不陈旧，另可在 /list-advanced 与 /crud-general 的远程字典 mapping 列跨页复核新标签。',
      }),
      buildFieldSelect('currentDictType', '当前维护字典类型', [
        { label: '资产状态字典（asset_status）', value: 'asset_status' },
        { label: '演示优先级字典（demo_priority）', value: 'demo_priority' },
      ], { className: 'dict-type-switcher' }),
      {
        type: 'fieldset',
        title: '字典项维护（写成功自动重拉字典项列表与下方同源数据）',
        body: [
          {
            type: 'crud',
            name: 'DictItemsCrud',
            className: 'dict-items-crud',
            api: { method: 'get', url: '/api/pro-mock/benchmark/dict-items?type=${currentDictType}', forceAppendDataToQuery: true },
            primaryField: 'id',
            perPage: 10,
            headerToolbar: [
              'reload',
              buildWriteDialogButton({
                label: '新增字典项',
                dialogTitle: '新增字典项',
                url: '/api/pro-mock/benchmark/dict-items',
                apiData: { type: '${type}', label: '${label}', value: '${value}', sort: '${sort}' },
                formData: { type: '${currentDictType}', sort: 10 },
                fields: [
                  { type: 'input-text', name: 'label', label: '字典项标签', required: true },
                  { type: 'input-text', name: 'value', label: '字典值编码', required: true },
                  { type: 'input-number', name: 'sort', label: '排序号' },
                ],
                reloadTarget: reloadBoth,
                confirmLabel: '新增字典项保存',
                buttonExtra: { className: 'dict-add-btn' },
              }),
            ],
            columns: [
              { name: 'label', label: '字典项标签', width: 150 },
              { name: 'value', label: '字典值编码', width: 120 },
              { name: 'sort', label: '排序', width: 80 },
              { name: 'enabled', label: '是否启用', width: 90 },
              {
                type: 'operation',
                label: '操作',
                buttons: [
                  buildWriteDialogButton({
                    label: '编辑字典项',
                    dialogTitle: '编辑字典项标签',
                    url: '/api/pro-mock/benchmark/dict-items/${id}',
                    formData: { id: '${id}', label: '${label}', sort: '${sort}', enabled: '${enabled}', type: '${type}' },
                    apiData: { label: '${label}', sort: '${sort}', enabled: '${enabled}' },
                    fields: [
                      { type: 'input-text', name: 'label', label: '字典项标签', required: true },
                      { type: 'input-number', name: 'sort', label: '排序号' },
                      { type: 'switch', name: 'enabled', label: '是否启用' },
                    ],
                    reloadTarget: reloadBoth,
                    confirmLabel: '保存字典项修改',
                    buttonExtra: { className: 'dict-edit-btn' },
                  }),
                ],
              },
            ],
          },
        ],
      },
      {
        type: 'service',
        name: 'DictSameSourceService',
        className: 'dict-same-source-service',
        api: '/api/pro-mock/benchmark/dict-options?type=asset_status',
        data: { dictPreviewSelect: 'enabled', sampleEnabled: 'enabled', sampleDisabled: 'disabled', sampleRepairing: 'repairing' },
        body: [
          { type: 'alert', level: 'info', body: '同源验证区（固定引用 asset_status 字典）：编辑上方「启用」项标签后，下方 select 选中项/下拉与三个 mapping 映射标签同步变为新文案。' },
          { type: 'tpl', className: 'dict-version-tpl', tpl: '当前资产状态字典版本号：v${version}' },
          {
            type: 'select',
            name: 'dictPreviewSelect',
            label: '资产状态同源下拉',
            className: 'dict-source-select',
            source: '${options}',
            labelField: 'label',
            valueField: 'value',
          },
          {
            type: 'container',
            className: 'dict-map-probe',
            body: [
              { type: 'tag', label: '同源映射标签：' },
              { type: 'mapping', name: 'sampleEnabled', className: 'map-probe-enabled', source: '$map' },
              { type: 'mapping', name: 'sampleDisabled', className: 'map-probe-disabled', source: '$map' },
              { type: 'mapping', name: 'sampleRepairing', className: 'map-probe-repairing', source: '$map' },
            ],
          },
        ],
      },
      {
        type: 'fieldset',
        title: '跨页引用同一字典的列表（远程字典 mapping source）',
        body: [
          { type: 'button', label: '去高级列表验证远程字典标签', actionType: 'url', url: '/list-advanced', size: 'sm', className: 'dict-go-advanced-list' },
          {
            type: 'crud',
            name: 'DictLinkedAssetsCrud',
            api: '/api/pro-mock/benchmark/items',
            perPage: 3,
            columns: [
              { name: 'code', label: '编码' },
              { name: 'title', label: '资产名称' },
              {
                name: 'status',
                label: '同源状态列',
                type: 'mapping',
                source: { method: 'get', url: '/api/pro-mock/benchmark/dict-options?type=asset_status', cache: 0 },
                labelField: 'label',
                valueField: 'value',
              },
            ],
          },
        ],
      },
    ],
    { className: 'pro-page-system-dict', data: { currentDictType: 'asset_status' } },
  )
}

export function buildSystemRoleMenuPage(): SchemaRec {
  const proRules = {
    userAdd: { codes: { all: ['system:user:add'] } },
    userEdit: { codes: { all: ['system:user:edit'] } },
    userRemove: { codes: { all: ['system:user:remove'] } },
  }
  const subjectAction = (codes: string[], roles: string[]): SchemaRec => ({
    type: 'button',
    size: 'sm',
    actionType: 'setValue',
    args: {
      roleMenuProSubject: {
        userId: 'u-manager',
        roles: [...roles],
        codes: [...codes],
      },
    },
  })
  const roleMenuDeclarativeRaw: SchemaRec = {
    type: 'container',
    className: 'pro-role-menu-declarative-lab',
    body: [
      { type: 'fieldset', title: 'ProDemo.accessPro.roleMenuTitle', body: [
        { type: 'alert', level: 'info', body: 'ProDemo.accessPro.roleMenuIntro' },
        { type: 'tpl', className: 'role-menu-pro-codes-text', tpl: '声明版当前模拟 codes：${roleMenuProSubject.codes}（roles：${roleMenuProSubject.roles}）' },
        {
          type: 'container',
          bodyClassName: 'role-menu-pro-switch-row',
          body: [
            { ...subjectAction(['system:user:add', 'system:user:edit', 'system:user:remove'], ['admin']), label: '声明版切换全量 codes', className: 'role-menu-pro-codes-all-btn', level: 'primary' },
            { ...subjectAction(['system:user:add', 'system:user:edit'], ['manager']), label: '声明版切换仅增改 codes', className: 'role-menu-pro-codes-cr-btn' },
            { ...subjectAction([], ['viewer']), label: '声明版切换空 codes', className: 'role-menu-pro-codes-none-btn' },
          ],
        },
        {
          type: 'container',
          bodyClassName: 'role-menu-pro-buttons-row',
          body: [
            { type: 'button', label: '声明版-新增', className: 'role-menu-pro-add-btn', level: 'primary', size: 'sm', actionType: 'toast', msg: '声明版：打开新增用户', access: 'userAdd', accessOnDeny: 'disable' },
            { type: 'button', label: '声明版-编辑', className: 'role-menu-pro-edit-btn', size: 'sm', actionType: 'toast', msg: '声明版：打开编辑用户', access: 'userEdit', accessOnDeny: 'disable' },
            { type: 'button', label: '声明版-删除', className: 'role-menu-pro-remove-btn', level: 'danger', size: 'sm', actionType: 'toast', msg: '声明版：删除用户', access: 'userRemove', accessOnDeny: 'hide' },
          ],
        },
        {
          type: 'property',
          mode: 'table',
          column: 1,
          items: [
            { label: '删除按钮规则编译表达式', content: compileAccessExpr('userRemove', 'roleMenuProSubject', { rules: proRules }) },
          ],
        },
      ] },
    ],
  }
  const roleMenuDeclarative = compileNodeAccessInSchema(roleMenuDeclarativeRaw, {
    rules: proRules,
    subjectVar: 'roleMenuProSubject',
    defaultOnDeny: 'disable',
  })
  const selfCheck = buildBenchmarkSelfCheckCard({
    competitorName: '若依角色菜单权限分配（doc.ruoyi.vip 角色管理章节）',
    competitorUrl: URLS.ruoyiDoc,
    mode: MODES.recipe,
    verified: '角色选择驱动 Form initApi 与预览 service 重拉；input-tree multiple+cascade+joinValues=false+extractValue=true 输出 string[]；initApi 回填 menuIds 数组；保存 POST menuIds 数组到角色菜单接口；submitSucc reload 预览 service 立即展示最新已授权菜单标签集合。【D-B3 增量补充】本页底部新增 ProAccess 权限码声明投影对照区（.pro-role-menu-declarative-lab）：声明 system:user:add/edit/remove 权限码规则，经 vamis-pro 包根 compileNodeAccessInSchema 编译为原生 disabledOn/visibleOn 按钮组（声明版-新增/编辑/删除），由模拟 codes 切换按钮驱动主体变化；编译与规则投影由 vamis-pro 包根纯函数与 pro-admin 壳契约驱动。',
    gaps: '权限指令与路由守卫自动重算由宿主 RBAC 接入负责（C-RBAC 缺口说明）。（D-B3 补充：整壳 ProAccess 三模式 access 声明与实时路由复核已在 pro-admin 内聚，页内对照区为纯原生编译产物演示。）',
  })
  return buildBenchmarkPage(
    'ProDemo.systemRoleMenu.title',
    [
      buildFieldSelect('selectedRoleCode', '选择要配置的角色', [
        { label: '系统管理员（admin）', value: 'admin' },
        { label: '部门主管（manager）', value: 'manager' },
        { label: '访客角色（viewer）', value: 'viewer' },
      ], { className: 'role-menu-role-select' }),
      {
        type: 'form',
        name: 'roleMenuForm',
        className: 'role-menu-form',
        wrapWithPanel: false,
        mode: 'normal',
        initApi: { method: 'get', url: '/api/pro-mock/benchmark/role-menus?targetRole=${selectedRoleCode}' },
        api: {
          method: 'post',
          url: '/api/pro-mock/benchmark/roles/${role}/menus',
          dataType: 'json',
          data: { role: '${role}', menuIds: '${menuIds}' },
        },
        onEvent: {
          submitSucc: {
            actions: [{ actionType: 'reload', target: 'RoleMenuPreviewService' }],
          },
        },
        body: [
          {
            type: 'input-tree',
            name: 'menuIds',
            label: '授权菜单树（多选级联）',
            className: 'role-menu-input-tree',
            multiple: true,
            cascade: true,
            autoCheckChildren: true,
            joinValues: false,
            extractValue: true,
            resetValue: [],
            labelField: 'label',
            valueField: 'value',
            source: '/api/pro-mock/benchmark/menu-tree',
          },
          { type: 'submit', label: '保存角色菜单权限', level: 'primary', className: 'role-menu-submit' },
        ],
      },
      {
        type: 'service',
        name: 'RoleMenuPreviewService',
        className: 'role-menu-preview-service',
        api: '/api/pro-mock/benchmark/role-menus?targetRole=${selectedRoleCode}',
        body: [
          { type: 'alert', level: 'success', body: '以该角色视角预览（保存后立即刷新权限标签集合）' },
          { type: 'tpl', className: 'role-menu-preview-summary', tpl: '已授权菜单：${menuSummary}' },
        ],
      },
      roleMenuDeclarative,
      selfCheck,
    ],
    {
      className: 'pro-page-system-role-menu',
      data: {
        selectedRoleCode: 'manager',
        roleMenuProSubject: {
          userId: 'u-manager',
          roles: ['manager'],
          codes: ['system:user:add', 'system:user:edit'],
        },
      },
    },
  )
}

export function buildCalendarPage(): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.calendar.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: 'Ant Design Pro / Vben 日程月历视图（https://ant.vben.pro/）',
        competitorUrl: URLS.vben,
        mode: MODES.native,
        verified: '原生 calendar（largeMode 月历格子直接展示事项）schedules 绑定外层 service 数据域 ${schedules}、valueFormat=YYYY-MM-DD、name=selectedDay、点日期 change 事件更新选中日期提示、点事项 chip 触发 scheduleAction 当日日程弹窗表格、新增日程 Form 成功后 reload service 使日历事项即时出现。',
        gaps: '周视图拖拽排程与跨时区重复规则未内聚（原生 calendar 为紧凑月历日程控件）。',
      }),
      {
        type: 'service',
        name: 'BenchmarkCalendarService',
        className: 'benchmark-calendar-service',
        api: '/api/pro-mock/benchmark/schedules',
        data: { selectedDay: '2026-12-29' },
        body: [
          {
            type: 'container',
            bodyClassName: 'calendar-toolbar-row',
            body: [
              { type: 'tpl', className: 'calendar-selected-day', tpl: '当前选中日期：${calendarDayHint || selectedDay}' },
              { type: 'input-text', name: 'calendarDayHint', id: 'calendarDayHint', label: false, className: 'calendar-day-hint-field', readOnly: true, placeholder: '点选日期后回显' },
              buildWriteDialogButton({
                label: '新增日程',
                dialogTitle: '新增日程事项',
                url: '/api/pro-mock/benchmark/schedules',
                apiData: { content: '${content}', startTime: '${startTime}', className: '${className}' },
                formData: { className: 'bg-success', startTime: '2026-12-29 16:00:00' },
                fields: [
                  { type: 'input-text', name: 'content', label: '日程事项内容', required: true },
                  { type: 'input-text', name: 'startTime', label: '开始时间', placeholder: '2026-12-29 16:00:00', required: true },
                  buildFieldSelect('className', '日程标签色', [
                    { label: '信息（蓝）', value: 'bg-info' },
                    { label: '成功（绿）', value: 'bg-success' },
                    { label: '警告（黄）', value: 'bg-warning' },
                  ]),
                ],
                reloadTarget: 'BenchmarkCalendarService',
                confirmLabel: '保存日程事项',
                buttonExtra: { className: 'calendar-add-btn' },
              }),
            ],
          },
          {
            type: 'calendar',
            name: 'selectedDay',
            className: 'benchmark-calendar',
            largeMode: true,
            schedules: '${schedules}',
            valueFormat: 'YYYY-MM-DD',
            scheduleAction: {
              actionType: 'dialog',
              dialog: {
                title: '当日日程',
                actions: [{ type: 'button', actionType: 'cancel', label: '关闭日程' }],
                body: {
                  type: 'table',
                  data: '${scheduleData}',
                  columns: [
                    { name: 'time', label: '时间' },
                    { name: 'content', label: '事项' },
                  ],
                },
              },
            },
            onEvent: {
              change: {
                actions: [
                  { actionType: 'setValue', target: 'calendarDayHint', value: '${event.data.value}' },
                ],
              },
            },
          },
        ],
      },
    ],
    { className: 'pro-page-calendar' },
  )
}
