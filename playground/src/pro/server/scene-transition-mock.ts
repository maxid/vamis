/**
 * 【后端模拟】低码平台管理的三段式 Pro 菜单 / 页面 Schema / RBAC Mock（挂载于 `/api/pro-mock/scene/*`）。
 *
 * 与真实 xdmp 对齐的生产形态：
 * - 统一非 Amis 信封 `{ code: 2000000, message, success: true, data }`（验证 `requestApi`/protocol 信封映射）；
 * - 后端按 `Authorization: Bearer` 识别会话角色（不依赖 URL `?role=`）；
 * - 菜单接口只下发菜单元数据（不含任何页面 `schema`），页面 Schema 由 `/page-schema` 按需异步下发；
 * - 菜单权限分配树与左侧菜单同源（同一后端菜单目录），角色授权保存后实时驱动该角色的菜单下发。
 */
import { resolveSceneMenuIcon } from '../../examples/pro/scene-menu-icons'
import { jsonRaw, type MockRaw } from '../../mock/raw-response'
import type { MockPayload } from '../../mock/handler'

export interface SceneMockInput {
  method: string
  subPath: string
  query: Record<string, string>
  body: Record<string, unknown>
  headers?: Record<string, string>
}

type Payload = MockPayload | MockRaw

type SceneRole = 'admin' | 'manager' | 'viewer'

const ROLES: readonly SceneRole[] = ['admin', 'manager', 'viewer']

function normRole(v: unknown): SceneRole {
  return v === 'viewer' || v === 'manager' ? v : 'admin'
}

function roleName(role: SceneRole): string {
  return role === 'admin' ? '系统管理员' : role === 'manager' ? '部门主管' : '访客用户'
}

function tokenOf(role: SceneRole): string {
  return `scene-demo-token-${role}`
}

function roleFromToken(token: string): SceneRole | null {
  const m = /^scene-demo-token-(admin|manager|viewer)$/.exec(token)
  return m ? (m[1] as SceneRole) : null
}

function sessionRoleOf(input: SceneMockInput): SceneRole {
  const h = input.headers || {}
  const auth = String(h.authorization || h.Authorization || '')
  const bearer = auth.replace(/^Bearer\s+/i, '').trim()
  const fromTok = roleFromToken(bearer)
  if (fromTok) return fromTok
  return normRole(input.query.role || input.body.role || 'admin')
}

function okData(data: unknown, message = '成功'): MockRaw {
  return jsonRaw(200, { code: 2000000, message, success: true, data })
}

function bizFail(code: number, message: string): MockRaw {
  return jsonRaw(200, { code, message, success: false, data: null })
}

interface MenuRec {
  id: string
  key: string
  title: string
  hide: boolean
  enabled: boolean
  extend: {
    code: string
    type: string
    name: string
    path: string
    routePath: string
    icon: string
    component: string
    visibleFlag: boolean
  }
  children: MenuRec[]
}

function node(id: string, key: string, type: string, title: string, path: string, routePath: string, icon = '', visibleFlag = true, component = ''): MenuRec {
  return {
    id,
    key,
    title,
    hide: false,
    enabled: true,
    extend: { code: key, type, name: title, path, routePath, icon, component, visibleFlag },
    children: [],
  }
}

function buildCatalog(): MenuRec[] {
  const projectScene = node('1120', 'ROLE_IOT_MANAGEMENT', '3', '项目管理', '', '/iot/project', 'fa fa-project-diagram', false)
  projectScene.children = [
    node('1121', 'ROLE_PROJECT_COCKPIT_MANAGEMENT', '1', '项目驾驶舱', '/cockpit', '/iot/project/cockpit', 'fa fa-tachometer-alt'),
    node('1130', 'ROLE_PRODUCT_MANAGEMENT', '1', '产品管理', '/product', '/iot/project/product', 'fa fa-cubes'),
    node('1140', 'ROLE_ROBOT_MANAGEMENT', '1', '机器人管理', '/robot', '/iot/project/robot', 'fa fa-robot'),
    node('1150', 'ROLE_DEVICE_MANAGEMENT', '1', '设备管理', '/device', '/iot/project/device', 'fa fa-microchip'),
    node('1160', 'ROLE_GROUP_MANAGEMENT', '1', '分组管理', '/device/group', '/iot/project/device/group', 'fa fa-folder'),
    node('1180', 'ROLE_ALERT_MANAGEMENT', '1', '告警管理', '/alert', '/iot/project/alert', 'fa fa-bell'),
    node('1190', 'ROLE_TOPIC_MAPPING_MANAGEMENT', '1', '主题映射管理', '/topic/mapping', '/iot/project/topic/mapping', 'fa fa-exchange-alt'),
  ]

  const project = node('1110', 'ROLE_PROJECT_MANAGEMENT', '1', '项目管理', '/iot/project', '/iot/project', 'icon-project', true, 'project/index')
  project.children = [
    node('1111', 'ROLE_PROJECT_CREATE', '2', '项目创建', '', '', '', true),
    node('1112', 'ROLE_PROJECT_UPDATE', '2', '项目更新', '', '', '', true),
    node('1113', 'ROLE_PROJECT_DELETE', '2', '项目删除', '', '', '', true),
    node('1114', 'ROLE_PROJECT_DETAIL', '1', '项目详情', '/detail', '/iot/project/detail', '', false, 'project/detail'),
    projectScene,
  ]

  const rule = node('1200', 'ROLE_RULE_ENGINE', '0', '规则引擎', '/iot/sense', '/iot/sense', 'fa fa-bolt')
  rule.children = [node('1201', 'ROLE_SCENE_RULE', '1', '场景联动', '/rule', '/iot/sense/rule', 'fa fa-link')]

  const system = node('1300', 'ROLE_SYSTEM', '0', '系统管理', '/system', '/system', 'fa fa-cog')
  system.children = [
    node('1301', 'ROLE_MENU_PERMISSION', '1', '菜单权限管理', '/menu-permission', '/system/menu-permission', 'fa fa-shield-alt', true, 'system/menu-permission'),
    node('1302', 'ROLE_USER_MANAGEMENT', '1', '用户管理', '/users', '/system/users', 'fa fa-users', true, 'system/users'),
  ]

  return [
    node('1000', 'ROLE_HOME', '1', '平台首页', '/index', '/index', 'fa fa-home', true, 'home/index'),
    node('1060', 'ROLE_TSL', '1', '物模型管理', '/iot/thing', '/iot/thing', 'fa fa-cube', true, 'iot/thing'),
    project,
    rule,
    system,
  ]
}

function indexCatalog(roots: MenuRec[]) {
  const byKey: Record<string, MenuRec> = {}
  const parentOf: Record<string, string | null> = {}
  const allKeys: string[] = []
  const hiddenKeys: string[] = []
  const walk = (ns: MenuRec[], parentKey: string | null) => {
    for (const n of ns) {
      byKey[n.key] = n
      parentOf[n.key] = parentKey
      allKeys.push(n.key)
      if (n.extend.visibleFlag === false) hiddenKeys.push(n.key)
      walk(n.children, n.key)
    }
  }
  walk(roots, null)
  return { byKey, parentOf, allKeys, hiddenKeys }
}

const catalogRoots = buildCatalog()
const catIndex = indexCatalog(catalogRoots)

function initialGrants(): Record<SceneRole, string[]> {
  const all = [...catIndex.allKeys]
  const systemSubtree = new Set<string>()
  const collect = (k: string) => {
    systemSubtree.add(k)
    catIndex.byKey[k]?.children.forEach((c) => collect(c.key))
  }
  collect('ROLE_SYSTEM')
  const viewer = all.filter((k) => !systemSubtree.has(k) && k !== 'ROLE_TOPIC_MAPPING_MANAGEMENT')
  const manager = all.filter((k) => k !== 'ROLE_USER_MANAGEMENT' && k !== 'ROLE_TOPIC_MAPPING_MANAGEMENT')
  return { admin: all, manager, viewer }
}

let roleGrants: Record<SceneRole, string[]> = initialGrants()
let grantVersion = 1

const sceneLogoutCalls: Array<{ authorization: string }> = []

export function getSceneLogoutCalls(): Array<{ authorization: string }> {
  return sceneLogoutCalls.map((item) => ({ ...item }))
}

export function resetSceneMock(): void {
  sceneLogoutCalls.length = 0
  roleGrants = initialGrants()
  grantVersion = 1
}

function expandParentKeys(keys: Iterable<string>): Set<string> {
  const out = new Set<string>()
  for (const k of keys) {
    if (!catIndex.byKey[k]) continue
    let cur: string | null | undefined = k
    while (cur && !out.has(cur)) {
      out.add(cur)
      cur = catIndex.parentOf[cur] || null
    }
  }
  return out
}

function checkedIdsForTree(granted: Set<string>, nodes: MenuRec[]): string[] {
  const out: string[] = []
  const visit = (n: MenuRec): boolean => {
    const isAssignable = isAssignablePermissionNode(n)
    const kids = n.children.filter((c) => isAssignablePermissionNode(c))
    const kidsOk = kids.every((k) => visit(k))
    // 按钮子项仍遍历子项，但不作为表单直接勾选值参与最小集计算
    n.children.filter((c) => !kids.includes(c)).forEach((c) => visit(c))
    if (!isAssignable) return kidsOk
    const ok = granted.has(n.key) && (kids.length ? kidsOk : true)
    if (ok) out.push(n.key)
    return ok
  }
  nodes.forEach((n) => visit(n))
  return out
}

function saveGrants(target: SceneRole, submitted: string[]) {
  const base = expandParentKeys(submitted)
  // 隐藏页权限码跟随其父链授权保留（不在分配树中直接勾选）
  for (const hk of catIndex.hiddenKeys) {
    const parent = catIndex.parentOf[hk]
    if (!parent || base.has(parent)) base.add(hk)
  }
  roleGrants[target] = [...base]
  grantVersion += 1
}

function filterMenuTree(nodes: MenuRec[], granted: Set<string>): MenuRec[] {
  const out: MenuRec[] = []
  for (const n of nodes) {
    if (n.extend.type === '2') continue // 按钮权限节点不作为菜单项下发
    if (!granted.has(n.key)) continue
    const item: MenuRec = { ...n, extend: { ...n.extend }, children: filterMenuTree(n.children, granted) }
    out.push(item)
  }
  return out
}

function isAssignablePermissionNode(n: MenuRec): boolean {
  if (n.extend.type === '2') return false
  // type='3' 转场容器在主菜单隐藏（visibleFlag=false），但它是其专属场景子菜单的结构父级，必须在权限树中保留以便授权
  return n.extend.type === '3' || n.extend.visibleFlag !== false
}

function permissionTreeNodes(nodes: MenuRec[]): Array<{ label: string; value: string; key: string; icon: string; type: string; children: unknown[] }> {
  const out: Array<{ label: string; value: string; key: string; icon: string; type: string; children: unknown[] }> = []
  for (const n of nodes) {
    if (!isAssignablePermissionNode(n)) continue
    const isDir = n.extend.type === '0' || n.extend.type === '3'
    out.push({
      label: n.title,
      value: n.key,
      key: n.key,
      icon: resolveSceneMenuIcon(n.extend.icon, isDir),
      type: n.extend.type,
      children: permissionTreeNodes(n.children),
    })
  }
  return out
}

// ---------- 业务演示数据 ----------

const projectsSeed = [
  { id: 1, name: '默认项目', deviceCount: 10, createdAt: '2026-09-14 14:29:17' },
  { id: 6602, name: '测试项目', deviceCount: 3, createdAt: '2026-08-19 15:15:49' },
  { id: 6601, name: '南方基地机器人', deviceCount: 1, createdAt: '2026-08-19 09:38:13' },
  { id: 5701, name: '测试扫地机项目', deviceCount: 16, createdAt: '2026-08-07 15:54:35' },
  { id: 5001, name: '机器人项目', deviceCount: 1, createdAt: '2026-08-07 09:54:23' },
]

const devicesSeed = [
  { id: 1, deviceName: '1号装配机器人', deviceKey: 'RK-7F2A91', productName: '工业机器人 X1', status: 'online', statusText: '在线', activeText: '已激活', groupName: '总装一线', createdAt: '2026-11-05 15:51:04', enabledText: '已启用' },
  { id: 2, deviceName: '环境温湿度网关', deviceKey: 'GW-19C3B2', productName: '环境采集网关 S2', status: 'offline', statusText: '离线', activeText: '已激活', groupName: '仓储东区', createdAt: '2026-11-04 10:12:40', enabledText: '已启用' },
  { id: 3, deviceName: '二号巡检机器人', deviceKey: 'RB-55D8E0', productName: '巡检机器人 P5', status: 'offline', statusText: '离线', activeText: '未激活', groupName: '未分组', createdAt: '2026-11-03 09:21:11', enabledText: '已停用' },
]

const LOGO_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#2563eb"/><path d="M8 20h16l8 16 8-16h16L36 52h-8z" fill="#fff"/></svg>')

// ---------- 页面 Schema 生成（按需接口返回单页纯 Schema，绝不含 pro-* 私有依赖） ----------

function banner(icon: string, title: string, desc: string): Record<string, unknown> {
  return {
    type: 'container',
    className: 'scene-demo-banner',
    bodyClassName: 'scene-demo-banner-body',
    body: [
      { type: 'container', className: 'scene-demo-banner-icon', body: [{ type: 'icon', icon, className: 'scene-demo-banner-fa' }] },
      {
        type: 'container',
        className: 'scene-demo-banner-text',
        bodyClassName: 'scene-demo-banner-text-body',
        body: [
          { type: 'tpl', tpl: title, className: 'scene-demo-banner-title' },
          { type: 'tpl', tpl: desc, className: 'scene-demo-banner-desc' },
        ],
      },
    ],
  }
}

function projectListPage(): Record<string, unknown> {
  return {
    type: 'page',
    className: 'scene-page scene-page-project-list',
    body: [
      banner('fa fa-layer-group', '项目管理', '以项目为单位进行某一领域的应用场景管理。可查看驾驶舱、项目设备与项目数据。'),
      {
        type: 'crud',
        name: 'sceneProjectCrud',
        className: 'scene-project-crud',
        api: '/api/pro-mock/scene/projects',
        perPage: 10,
        filter: {
          body: [{ type: 'input-text', name: 'projectName', label: '项目名称', placeholder: '请输入项目名称' }],
        },
        toolbar: [
          { type: 'button', label: '新建项目', level: 'primary', icon: 'fa fa-plus', actionType: 'toast', msg: '演示环境：新建项目弹窗入口' },
        ],
        columns: [
          { name: 'name', label: '项目名称' },
          { name: 'id', label: '项目ID' },
          { name: 'deviceCount', label: '设备数' },
          { name: 'createdAt', label: '创建时间' },
          {
            type: 'operation',
            label: '操作',
            width: 270,
            buttons: [
              {
                type: 'button',
                level: 'link',
                label: '项目管理',
                actionType: 'link',
                url: '/iot/project/device',
                args: { params: { projectId: '${id}', projectName: '${name}' } },
                className: 'scene-enter-project-btn',
              },
              { type: 'button', level: 'link', label: '编辑', actionType: 'toast', msg: '演示环境：编辑当前行' },
              { type: 'button', level: 'link', label: '查看', actionType: 'link', url: '/iot/project/cockpit' },
              { type: 'button', level: 'link', label: '删除', actionType: 'toast', msg: '演示环境：删除操作示意' },
            ],
          },
        ],
      },
    ],
  }
}

function devicePage(): Record<string, unknown> {
  return {
    type: 'page',
    className: 'scene-page scene-page-device',
    initApi: '/api/pro-mock/scene/device-overview',
    body: [
      banner('fa fa-microchip', '设备管理', '物理设备接入平台后在此统一建档。设备管理模块提供设备列表、产品归属、分组与启停状态管理。'),
      {
        type: 'container',
        className: 'scene-stat-strip',
        bodyClassName: 'scene-stat-strip-body',
        body: [
          { type: 'container', className: 'scene-stat-item', bodyClassName: 'scene-stat-item-body', body: [{ type: 'tpl', tpl: '设备总数', className: 'scene-stat-label' }, { type: 'tpl', tpl: '${totalDevices}', className: 'scene-stat-value' }] },
          { type: 'container', className: 'scene-stat-item', bodyClassName: 'scene-stat-item-body', body: [{ type: 'tpl', tpl: '在线设备数', className: 'scene-stat-label' }, { type: 'tpl', tpl: '${onlineDevices}', className: 'scene-stat-value' }] },
          { type: 'container', className: 'scene-stat-item', bodyClassName: 'scene-stat-item-body', body: [{ type: 'tpl', tpl: '激活设备数', className: 'scene-stat-label' }, { type: 'tpl', tpl: '${activeDevices}', className: 'scene-stat-value' }] },
        ],
      },
      {
        type: 'crud',
        name: 'sceneDeviceCrud',
        className: 'scene-device-crud',
        api: '/api/pro-mock/scene/devices',
        perPage: 10,
        filter: {
          body: [
            { type: 'input-text', name: 'deviceName', label: '设备名称', placeholder: '请输入设备名称' },
            { type: 'select', name: 'status', label: '设备状态', options: [{ label: '在线', value: 'online' }, { label: '离线', value: 'offline' }], clearable: true },
          ],
        },
        toolbar: [
          { type: 'button', label: '添加设备', level: 'primary', icon: 'fa fa-plus', actionType: 'toast', msg: '演示环境：添加设备入口' },
          { type: 'button', label: '批量启用', actionType: 'toast', msg: '演示环境：批量启用示意' },
          { type: 'button', label: '批量停用', actionType: 'toast', msg: '演示环境：批量停用示意' },
        ],
        columns: [
          { name: 'deviceName', label: '设备名称' },
          { name: 'deviceKey', label: 'deviceKey' },
          { name: 'productName', label: '所属产品' },
          { name: 'statusText', label: '设备状态' },
          { name: 'activeText', label: '激活状态' },
          { name: 'groupName', label: '分组' },
          { name: 'createdAt', label: '创建时间' },
          { name: 'enabledText', label: '启停状态' },
          {
            type: 'operation',
            label: '操作',
            buttons: [
              { type: 'button', level: 'link', label: '详情', actionType: 'toast', msg: '演示环境：设备详情抽屉' },
              { type: 'button', level: 'link', label: '停用', actionType: 'toast', msg: '演示环境：停用确认' },
            ],
          },
        ],
      },
    ],
  }
}

function simpleScenePage(key: string, title: string, desc: string, note: string): Record<string, unknown> {
  return {
    type: 'page',
    className: `scene-page scene-page-generic scene-key-${key.toLowerCase()}`,
    body: [
      banner('fa fa-folder-open', title, desc),
      {
        type: 'panel',
        title: `${title} · 异步加载验证`,
        body: [
          { type: 'tpl', tpl: `页面标识：${key}`, className: 'scene-page-code' },
          { type: 'tpl', tpl: note },
          { type: 'alert', level: 'success', showClose: false, body: `本页 Schema 由低码平台页面接口按需下发（${key}），左侧菜单与面包屑随当前路由上下文联动。` },
        ],
      },
    ],
  }
}

function permissionPage(sessionRole: SceneRole): Record<string, unknown> {
  return {
    type: 'page',
    className: 'scene-page scene-page-permission',
    body: [
      { type: 'tpl', tpl: '菜单权限管理', className: 'scene-permission-title' },
      { type: 'alert', level: 'info', showClose: false, body: `当前会话角色：${roleName(sessionRole)}（${sessionRole}）。权限分配树与左侧菜单来自同一后端菜单目录；保存当前角色后左侧菜单立即重拉更新，也可切换会话角色预览不同角色的菜单。` },
      {
        type: 'form',
        name: 'sceneRoleMenuForm',
        className: 'scene-role-menu-form',
        wrapWithPanel: false,
        data: { role: sessionRole },
        initApi: { method: 'get', url: '/api/pro-mock/scene/permission/role-menus?targetRole=${role}' },
        api: {
          method: 'post',
          url: '/api/pro-mock/scene/permission/roles/${role}/menus',
          dataType: 'json',
          data: { menuIds: '${menuIds}' },
        },
        onEvent: {
          submitSucc: {
            actions: [
              { actionType: 'proReloadMenus' },
              { actionType: 'reload', target: 'SceneGrantSummaryService' },
            ],
          },
        },
        body: [
          {
            type: 'select',
            name: 'role',
            label: '目标角色',
            className: 'scene-role-select',
            options: ROLES.map((r) => ({ label: `${roleName(r)}（${r}）`, value: r })),
          },
          {
            type: 'input-tree',
            name: 'menuIds',
            label: '授权菜单树（与左侧菜单同源）',
            className: 'scene-permission-tree',
            multiple: true,
            cascade: true,
            autoCheckChildren: true,
            joinValues: false,
            extractValue: true,
            resetValue: [],
            labelField: 'label',
            valueField: 'value',
            iconField: 'icon',
            showIcon: true,
            source: '/api/pro-mock/scene/permission/menu-tree',
          },
          { type: 'submit', label: '保存菜单权限', level: 'primary', className: 'scene-save-grant-btn' },
          {
            type: 'button',
            label: '以该角色进入系统预览',
            level: 'default',
            actionType: 'sceneSwitchPreviewRole',
            args: { role: '${role}' },
            className: 'scene-switch-role-btn',
          },
          {
            type: 'service',
            name: 'SceneGrantSummaryService',
            className: 'scene-grant-summary-service',
            api: '/api/pro-mock/scene/permission/role-menus?targetRole=${role}',
            body: [{ type: 'tpl', className: 'scene-grant-summary-text', tpl: '已授权菜单：${menuSummary}' }],
          },
        ],
      },
    ],
  }
}

function pageSchemaByKey(key: string, sessionRole: SceneRole): Record<string, unknown> | null {
  switch (key) {
    case 'ROLE_HOME':
      return simpleScenePage(key, '平台首页', '平台级总览入口，展示运行态势与常用导航。', '点击左侧「项目管理」可进入平台级项目列表，再点行内「项目管理」进入该项目专属工作台。')
    case 'ROLE_TSL':
      return simpleScenePage(key, '物模型管理', '统一管理物模型定义与标准属性模板。', '物模型列表由低码平台页面 Schema 接口按需下发。')
    case 'ROLE_PROJECT_MANAGEMENT':
      return projectListPage()
    case 'ROLE_PROJECT_COCKPIT_MANAGEMENT':
      return simpleScenePage(key, '项目驾驶舱', '当前项目的运行指标与设备态势总览。', '当前已处于「项目空间」专属侧栏，顶部可点「返回上级菜单」回到平台菜单。')
    case 'ROLE_PRODUCT_MANAGEMENT':
      return simpleScenePage(key, '产品管理', '当前项目空间下的产品定义与品类管理。', '场景内切换菜单不会重置左侧项目空间，仅按需拉取目标页 Schema。')
    case 'ROLE_ROBOT_MANAGEMENT':
      return simpleScenePage(key, '机器人管理', '项目内机器人台账与作业状态。', '页面 Schema 经 schemaApi 异步拉取并带缓存。')
    case 'ROLE_DEVICE_MANAGEMENT':
      return devicePage()
    case 'ROLE_GROUP_MANAGEMENT':
      return simpleScenePage(key, '分组管理', '按区域或业务线组织设备分组。', '左侧顶部返回区与项目上下文标题保持常驻。')
    case 'ROLE_ALERT_MANAGEMENT':
      return simpleScenePage(key, '告警管理', '项目设备告警规则与告警记录。', '顶部进度条追踪页面 Schema 加载与路由切换。')
    case 'ROLE_TOPIC_MAPPING_MANAGEMENT':
      return simpleScenePage(key, '主题映射管理', 'MQTT 主题与物模型属性映射配置。', '访客角色默认未授权本菜单（可在权限管理中调整授权对比）。')
    case 'ROLE_PROJECT_DETAIL':
      return simpleScenePage(key, '项目详情', '项目档案详情（菜单隐藏但可直达的路由页）。', '隐藏页权限跟随父菜单授权。')
    case 'ROLE_SCENE_RULE':
      return simpleScenePage(key, '场景联动', '规则引擎场景联动规则配置。', '规则引擎目录下的业务页面。')
    case 'ROLE_MENU_PERMISSION':
      return permissionPage(sessionRole)
    case 'ROLE_USER_MANAGEMENT':
      return simpleScenePage(key, '用户管理', '平台用户账号与角色分配。', '不同角色可在菜单权限管理中调整本菜单授权。')
    default:
      return null
  }
}

// ---------- 接口分发 ----------

export function handleSceneMock(input: SceneMockInput): Payload | null {
  const { method, query, body } = input
  const sub = input.subPath.replace(/\/+$/, '') || ''
  if (!sub.startsWith('/scene')) return null
  const rest = sub.slice('/scene'.length) || ''
  const sessionRole = sessionRoleOf(input)

  if (rest === '/shell') {
    if (method !== 'GET') return jsonRaw(405, { code: 405, message: 'Method Not Allowed', success: false })
    return okData({
      type: 'pro-admin',
      brandName: 'Vamis IoT 平台',
      logo: LOGO_SVG,
      collapsibleSidebar: true,
      showBreadcrumb: true,
    })
  }

  if (rest === '/auth/logout') {
    if (method !== 'POST') return jsonRaw(405, { code: 405, message: 'Method Not Allowed', success: false })
    const h = input.headers || {}
    sceneLogoutCalls.push({ authorization: String(h.authorization || h.Authorization || '') })
    return okData({ loggedOut: true }, '已退出登录')
  }

  if (rest === '/auth/login') {
    if (method !== 'POST') return jsonRaw(405, { code: 405, message: 'Method Not Allowed', success: false })
    const username = String(body.username || '')
    const password = String(body.password || '')
    const expected: Record<string, { pwd: string; role: SceneRole }> = {
      admin: { pwd: 'demo-admin-pwd', role: 'admin' },
      manager: { pwd: 'demo-manager-pwd', role: 'manager' },
      viewer: { pwd: 'demo-viewer-pwd', role: 'viewer' },
    }
    const row = expected[username]
    if (!row || row.pwd !== password) return bizFail(4001, '账号或密码错误（演示账号 admin / demo-admin-pwd）')
    return okData({ token: tokenOf(row.role), role: row.role, name: roleName(row.role), firstLogin: false }, '登录成功')
  }

  if (rest === '/auth/issue-role') {
    if (method !== 'POST') return jsonRaw(405, { code: 405, message: 'Method Not Allowed', success: false })
    const r = normRole(body.role)
    return okData({ token: tokenOf(r), role: r, name: roleName(r) }, '已切换演示角色身份')
  }

  if (rest === '/menu/tree') {
    if (method !== 'POST') return jsonRaw(405, { code: 405, message: 'Method Not Allowed', success: false })
    const granted = expandParentKeys(roleGrants[sessionRole] || [])
    return okData(filterMenuTree(catalogRoots, granted))
  }

  if (rest === '/page-schema') {
    const code = String(query.code || body.code || '')
    const targetKey = catIndex.byKey[code] ? code : ''
    if (!targetKey) return bizFail(40404, `页面标识不存在：${code}`)
    const roleSet = expandParentKeys(roleGrants[sessionRole] || [])
    if (!roleSet.has(targetKey)) return bizFail(40301, '当前角色未授权访问该页面（页面 Schema 接口已拦截）')
    const page = pageSchemaByKey(targetKey, sessionRole)
    if (!page) return bizFail(40404, `页面 Schema 未定义：${code}`)
    return okData(page)
  }

  if (rest === '/projects') {
    const kw = String(query.projectName || '').trim()
    const rows = kw ? projectsSeed.filter((p) => p.name.includes(kw)) : projectsSeed
    return okData({ items: rows, total: rows.length })
  }

  if (rest === '/device-overview') {
    return okData({ totalDevices: 9, onlineDevices: 0, activeDevices: 1 })
  }

  if (rest === '/devices') {
    const kw = String(query.deviceName || '').trim()
    const st = String(query.status || '').trim()
    let rows = devicesSeed
    if (kw) rows = rows.filter((d) => d.deviceName.includes(kw))
    if (st) rows = rows.filter((d) => d.status === st)
    return okData({ items: rows, total: rows.length })
  }

  if (rest === '/permission/menu-tree') {
    return okData(permissionTreeNodes(catalogRoots))
  }

  if (rest === '/permission/role-menus') {
    const target = normRole(query.targetRole || sessionRole)
    const set = expandParentKeys(roleGrants[target] || [])
    const labels: string[] = []
    const collectLabels = (ns: MenuRec[]) => {
      for (const n of ns) {
        if (n.extend.type !== '2' && set.has(n.key)) labels.push(n.title)
        collectLabels(n.children)
      }
    }
    collectLabels(catalogRoots)
    return okData({
      role: target,
      roleLabel: roleName(target),
      sessionRole,
      sessionRoleLabel: roleName(sessionRole),
      menuIds: checkedIdsForTree(set, catalogRoots),
      menuSummary: labels.join('、') || '暂无已授权菜单',
      grantVersion,
    })
  }

  const saveMatch = /^\/permission\/roles\/([^/]+)\/menus$/.exec(rest)
  if (saveMatch) {
    if (method !== 'POST') return jsonRaw(405, { code: 405, message: 'Method Not Allowed', success: false })
    const target = normRole(decodeURIComponent(saveMatch[1]!))
    if (!Array.isArray(body.menuIds)) return bizFail(4006, 'menuIds 必须为数组')
    saveGrants(target, body.menuIds.map((v) => String(v)))
    return okData({ role: target, grantVersion }, '菜单权限已保存')
  }

  return null
}
