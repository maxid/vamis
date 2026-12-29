# 权限管理与访问控制

权限体系按职责细分为**六层**（§1 总览表）：前端的壳菜单与路由权限（`pro-admin` 内聚 `ProAccess`）、页面内按钮/字段/行级权限（Schema 节点 `access` 元字段与 `compileResourceCrud` 权限编译）负责展示与交互收敛，后端的接口与 Schema 鉴权才是安全边界。本篇把权限数据模型、规则语法、`accessExpr` 上下文、拒绝策略映射、权限管理功能搭建方法和常见坑一次讲清。

在线体验入口：[全站示例「角色菜单权限」](/pro/demo/system/role-menu)（左侧菜单与授权树同源 RBAC）· [异步菜单与场景转场示例](/pro/scene-demo)（后端按角色下发菜单与页面 Schema）· [返回全站示例首页](/pro/demo)。

## 1. 权限模型总览：六层职责与前后端边界

| 层级 | 控制对象 | 配置入口 | 实现机制与生效位置 |
| --- | --- | --- | --- |
| ① 菜单显隐 | 左侧导航项 | `pro-admin` `access`（路由 `pages[]` 的 `access` / `accessExpr` / `onDeny`）或后端 `menuApi` 按角色过滤 | `pro-admin` 在生成内层 `app.pages` 前判权，按 `onDeny` 改写 `visible`（`hideInMenu` 是通用布局字段，不代表权限隐藏） |
| ② 路由直达 | 浏览器地址栏输入 URL、刷新、深链、外链跳转 | 同上 | 非分组叶子路由无权限时把该路由 `schema` 替换为 403 页（`forbidden`/`hide`）或自定义 `fallback` Schema，并删除 `schemaApi` 防止再拉远端页面 |
| ③ 按钮与页面节点 | 页面 Schema 里的按钮、容器、操作项 | 节点写 `access` / `accessExpr` / `accessOnDeny` | `pro-admin` 自动调用 `compileNodeAccessInSchema` 编译成原生 `visibleOn` / `disabledOn` 或互斥兄弟节点 |
| ④ CRUD 操作按钮 | `compileResourceCrud` 生成的列表操作按钮（`create` / `update` / `remove` / `batchRemove`） | `actions.<key>.access` + `accessOnDeny`（`'hide'` 或 `'disable'`） | 在生成按钮时合并进原生 `visibleOn` / `disabledOn`（详见 §6 与 `ProAccess` 输入差异） |
| ⑤ 字段与行级数据 | 表单项、详情项、行内按钮按当前用户与当前行数据的关系 | `ProResourceField.access` / `accessOnDeny`；`accessExpr` 引用行字段（如 `ownerId`）与 `accessSubject` | 编译进表单项/详情项的 `visibleOn`/`disabledOn`；行按钮在 CRUD 行作用域里结合当前行字段求值。`sensitive: true` 字段强制不进筛选表单与 URL query 同步 |
| ⑥ 后端硬鉴权（必须做） | 业务数据接口、写操作、授权保存接口、页面 Schema 下发接口 | 后端按 `Authorization: Bearer` 会话自行校验角色与权限码 | 后端独立鉴权，与前端显隐无关；拒绝时返回 HTTP 401/403 或协议失败码 |

> **安全红线**：前端 `ProAccess`、按钮 `visibleOn`、`permissionFlag` 都只是**展示与交互收敛层**，用户在浏览器里可以改数据、改表达式或直接发请求。真正的权限边界永远在后端——包括「谁有权保存角色权限」「某角色能否拉取某页面 Schema」（如 `/pro/scene-demo` 的 `/page-schema` 对未授权页面编码返回业务码 `40301`）。表格列当前**不自动**消费 `ProResourceField.access`（`columnProps` 可原样透传原生列属性）。

## 2. 权限主体 `ProAccessSubject` 与 `subjectApi`

### 2.1 主体字段（`ProAccessSubject`）

```json
{
  "roles": ["manager"],
  "codes": ["menu:/orders", "order:approve"],
  "userId": "u_1024",
  "permissionRevision": 7,
  "attrs": { "deptId": "d_01", "region": "east" }
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `roles` | `string[]`（必填） | 角色标识列表；运行时非数组会被归一为 `[]`，非字符串元素会被过滤掉 |
| `codes` | `string[]`（必填） | 权限码列表（按钮码、菜单码、数据权限码都可放这里，由你的规则命名约定区分）；同样过滤为非字符串即剔除的字符串数组 |
| `userId` | `string \| number` | 当前用户 ID，常用于行级 `accessExpr`（如 `ownerId == accessSubject.userId`）；非字符串/数字忽略 |
| `permissionRevision` | `string \| number` | 权限版本号。**强烈建议后端维护并返回**：授权表每次变更时递增，前端据此精确失效缓存分区 |
| `attrs` | `Record<string, string \| number \| boolean \| null>` | 扩展属性（部门 ID、租户 ID 等），公式里经 `accessSubject.attrs.deptId` 访问 |

### 2.2 `subject` 与 `subjectApi` 加载规则

`pro-admin` 的 `access` 里可写静态 `subject`（纯 JSON，也可作为加载完成前的初值）或 `subjectApi`（`string` URL 或纯 JSON `ApiObject`），也可通过 JS 的 `useProAccess().setSubject(...)` 动态更新：

- **请求方式**：默认 `GET`（对象形式可显式写 `method: 'post'` 等），**强制 `cache: 0`** 不走接口缓存；经壳 `childEnv` 的 `requestApi` 发出（自动带会话 Bearer 头与协议/`apiEnvelope` 解包）。
- **响应提取（`extractSubjectCandidate`）**：壳依次在解包结果 `result.data`、`result.payload.data`、`result.payload`（以及这些对象内层的 `.data`）中找第一个**含有 `roles` / `codes` / `userId` / `permissionRevision` / `attrs` 任一自有字段**的对象作为主体。
  - `pro-admin` 默认自管会话时协议 fetcher 已把 `{ status: 0, data: { roles, codes } }` 解包一次，因此后端返回 `data: { roles, codes }` 时直接命中 `result.data`。
  - 后端如果返回 `{ roles: [...], codes: [...] }` 直接作为顶层对象（不带 `data` 包装），在协议 fetcher 下会被当成非标准协议失败，请按壳协议信封包装 `data`（或配 `apiEnvelope` 映射到实际字段）。
- **未就绪门控**：配了 `subjectApi` 时，主体尚未首次加载成功（`ready === false`）之前，`pro-admin` 不渲染业务菜单与页面内容，避免越权菜单先闪现再消失；加载失败会记录 `subjectError` 并保持未就绪状态。
- **缓存分区隔离**：`applySubject` 会比较主体内容指纹——未提供 `permissionRevision` 时壳自动生成递增版本号；当 `userId` 或 `permissionRevision` 变化时调用 `setEnvCacheIdentity(childEnv, { userId, permissionRevision })`，**切换接口缓存分区并中止旧身份的在途请求**，防止切换角色后 CRUD/字典读到上一角色的缓存响应。
- **Scope 注入**：`pro-admin` 通过 `provideScope` 把 `{ accessSubject: { ...subject } }` 注入到外层数据链并随主体更新实时 `merge`，内部 `page`、`form`、`crud`（含 `scope: 'self'`）的 `visibleOn` / `disabledOn` 公式都能直接读到 `accessSubject.codes`、`accessSubject.roles`、`accessSubject.userId`、`accessSubject.attrs.*`。

### 2.3 JS 侧读取与操作

- `useProAccess()`（从 `@maxid-open/vamis-pro/renderers` 导入）返回 `{ subject, ready, setSubject(next), refresh() }`（未开启 `access` 时返回 `null`）：`setSubject` 立即应用新主体并触发菜单/节点重算与缓存分区切换；`refresh()` 重新请求 `subjectApi`。
- 外层宿主也可以在 `provideProAdminHost({ onAccessContext(ctx) })` 里拿到同一个 `ctx`（便于在壳外工具栏切权限预览角色）。
- 纯 TS 判权函数 `evaluateAccess(rule, subject, options?)` / `evaluateAccessDetail(...)`（包根导出）：同步计算 `codes`/`roles` 规则并返回 `boolean`（或 `{ allowed, reason }`）。注意：如果规则里含 `accessExpr` 而 `options` 没传 `accessExprEvaluator`，纯 TS 函数**不会自己去解析公式**（该分支判 `false`）；需要公式求值时用 `pro-admin`（内部自动注入 core `evalExpression`），或先用 `compileAccessExpr` 生成公式字符串再交 Vamis 公式引擎 `evalExpression` 求值。

## 3. 权限规则写法（`ProAccessRule` 与 `accessExpr`）

### 3.1 规则对象（`ProAccessRule`）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `codes` | `string[]` 或 `{ all?: string[], any?: string[] }` | 权限码条件。`['a','b']` 数组简写等价 `{ any: ['a','b'] }`（任一命中）；`{ all: [...] }` 要求全部具备，`{ any: [...] }` 要求至少一个；`all` 与 `any` 同时存在时两组都须满足 |
| `roles` | `string[]` 或 `{ all?: string[], any?: string[] }` | 角色条件，规则同上（注意角色规则与权限码规则同时给出时如何组合见下方 `mode`） |
| `mode` | `'any'`（默认）或 `'all'` | 控制 `codes` 组与 `roles` 组之间的连接符：`'any'` → `codes组 \|\| roles组`；`'all'` → `codes组 && roles组` |
| `accessExpr` | `string` | 附加公式表达式片段，**始终与前面 `codes`/`roles` 的结果做 AND**（即使 `mode: 'any'` 也一样） |

举例：
- `{ codes: ['order:approve', 'order:edit'] }`（`mode` 默认 `'any'`）：拥有 `order:approve` **或** `order:edit` 任一权限码即可。
- `{ codes: ['order:approve'], roles: ['admin', 'manager'] }`（默认 `'any'`）：有 `order:approve` 权限码**或**角色是 `admin`/`manager` 之一（两维之间是 OR！想要「既有码又是这两个角色之一」要显式写 `mode: 'all'`）。
- `{ codes: { all: ['order:read', 'order:write'] } }`：两个权限码必须**全部**拥有。

权限码与角色标识 token 使用 `ACCESS_TOKEN_RE` 校验：`/^[A-Za-z0-9_:.\-\/]+$/`（允许字母、数字、下划线、连字符 `-`、冒号 `:`、点 `.`、斜杠 `/`）。含空格、引号、括号、分号等字符会抛 `ProCompileError('INVALID_ACCESS_RULE', path)`。因此权限码既可以用 `order.approve` 也可以用 `order:approve` 或 `menu:/orders`（推荐团队统一一种风格，如菜单用 `menu:` 前缀、按钮用 `资源:动作`）。

### 3.2 节点/路由上的 `access` 字段三种输入（`ProAccessRuleInput`）

1. **规则对象**：`access: { codes: ['order:approve'] }`。
2. **命名规则键字符串**：`access: 'orderApprove'` —— 先在 `access.rules` 表里按同名键查找；找到则用该命名规则（命名规则也可以只写 `accessExpr`，不带 `codes`/`roles`，此时会提取其 `accessExpr` 正常编译）。
3. **表达式字符串**：`access: 'ARRAYINCLUDES(accessSubject.codes, \'order:approve\')'` —— 字符串在 `access.rules` 里**找不到同名键**时，整个字符串当作 `accessExpr` 公式处理。

### 3.3 `accessExpr` 公式上下文与安全限制

`accessExpr` 就是标准 Vamis 公式表达式，求值上下文为：

- `accessSubject`：当前权限主体（`accessSubject.roles`、`accessSubject.codes`、`accessSubject.userId`、`accessSubject.permissionRevision`、`accessSubject.attrs.*`）。**`roles` 和 `codes` 不会直接平铺到顶层变量**，必须写 `accessSubject.roles` / `accessSubject.codes`，列表包含判断用公式函数 `ARRAYINCLUDES(accessSubject.codes, '权限码')`（或数组方法之外的内置集合函数）。
- 当前数据链：页面数据字段、当前表单字段、CRUD 行字段（如行按钮里的 `ownerId`、`status`）、`params` / `query` 等。

常用示例：
- `ownerId == accessSubject.userId`（只能操作自己创建的行；`userId` 未返回时是 `undefined`）
- `ARRAYINCLUDES(accessSubject.roles, 'admin') || ownerId == accessSubject.userId`（管理员或本人）
- `deptId == accessSubject.attrs.deptId`（同部门数据，前提是主体 `attrs.deptId` 与行 `deptId` 都存在）

`assertSafeAccessExpr` 静态拦截以下危险或注入内容（违反即抛 `INVALID_ACCESS_RULE`）：
- 空白字符串或长度超过 `2000`；
- 匹配 `eval`、`function`、`import(`、`constructor`、`__proto__`、`prototype` 的词（不区分大小写）；
- 分号 `;`、反引号 `` ` ``；
- 赋值等号：先剥离 `===`、`!==`、`==`、`!=`、`>=`、`<=` 后，只要还含单个 `=` 就拒绝。

### 3.4 纯函数代码示例（本文测试从 Markdown 原样提取执行）

下面示例演示 `ProAccess` 的规则求值与页面子树 `compileNodeAccessInSchema` 编译，生成的 `visibleOn`/`disabledOn` 可直接交给 Vamis 原生公式引擎求值：

```ts
import {
  compileAccessExpr,
  compileNodeAccessInSchema,
  evaluateAccess,
} from '@maxid-open/vamis-pro'

export function runProAccessRuleDemo() {
  const rules = {
    orderApprove: { codes: ['order:approve'] },
  }
  const adminSubject = { roles: ['admin'], codes: ['order:read'], userId: 'u1' }
  const staffSubject = { roles: ['staff'], codes: ['order:approve'], userId: 'u2' }

  const pageSchema = {
    type: 'page',
    body: [
      { type: 'button', name: 'approveBtn', label: '审核', access: { codes: ['order:approve'] }, accessOnDeny: 'disable' },
      { type: 'button', name: 'deleteBtn', label: '删除', access: 'orderApprove', accessOnDeny: 'hide' },
      { type: 'input-text', name: 'remark', label: '备注', accessExpr: 'ownerId == accessSubject.userId' },
    ],
  }

  const compiled = compileNodeAccessInSchema(pageSchema, { rules, defaultOnDeny: 'hide' })
  const combinedExpr = compileAccessExpr({ codes: ['order:approve'], roles: ['admin'], mode: 'all' })

  return {
    adminCanApprove: evaluateAccess({ codes: ['order:approve'] }, adminSubject),
    staffCanApprove: evaluateAccess('orderApprove', staffSubject, { rules }),
    compiled,
    combinedExpr,
  }
}
```

## 4. 菜单与路由权限（`pro-admin` `access`）

### 4.1 壳级配置与三种 `accessMode`

在 `pro-admin` 节点配 `access` 开启（完整字段表与默认值另见[配置说明](/pro/configuration) §6）：

```json
{
  "type": "pro-admin",
  "schemaUrl": "/api/bootstrap/schema",
  "access": {
    "accessMode": "frontend",
    "subjectApi": "/api/auth/subject",
    "onDeny": "hide",
    "rules": {
      "canApproveOrder": { "codes": ["order:approve"] }
    }
  },
  "pages": [
    { "label": "登录", "url": "/login", "bare": true, "visible": false, "schema": { "type": "pro-login", "mode": "password", "api": "/api/auth/login" } },
    {
      "label": "订单中心",
      "url": "/orders",
      "access": { "codes": ["menu:/orders"] },
      "schema": { "type": "pro-page", "layout": "list", "title": "订单" }
    }
  ]
}
```

- **`frontend`（默认）**：菜单来自内联 `pages` / `menuApi`（或 `schemaUrl`），`pro-admin` 在本地用 `subject` / `subjectApi` 对每个非公开节点的 `access` / `accessExpr` 求值。适合「后端只下发权限码主体 `subjectApi`」或「菜单与权限标签都由壳配置声明」的架构。
- **`backend`**：菜单以后端 `schemaUrl` 下发的 `pages` 为准（后端已按角色裁好菜单，本地不逐个判 `access`）；本地内联 `pages` 里的登录/bare 页若不在后端列表会自动补齐。额外由 `onRouteUnlisted`（默认 `'forbidden'`）把未下发路由的 `App` 兜底页（`isDefaultPage`）内容替换为 403 禁止访问页，拦截手动拼 URL 直达；`onRouteUnlisted: 'allow'` 保留原兜底行为。
- **`mixed`**：用 `mergeMixedAdminPages` 合并本地 `pages` 与远端 `schemaUrl` 的 `pages`（本地节点的 `access` / `onDeny` 在合并时保留），非公开节点须**同时满足**「完整 URL 在后端 `pages` 地址集合内」且「本地 `access` 规则通过」，任一不满足按 `onDeny` 处理。适合「本地声明静态页面权限码 + 后端下发动态业务菜单」的混合后台。

公开豁免规则：`bare: true`、`isDefaultPage: true`（404 兜底，但 `backend` 模式下按 `onRouteUnlisted` 处理）、`pro-login` / `layout: 'login'` 以及 `loginRoutes` 中的路径不当作受限业务节点裁剪。

### 4.2 路由 `onDeny` 四态（`pro-admin` 路由位置）

| `onDeny` | 侧栏菜单 | 非分组叶子路由被点击或地址栏直达 | 说明 |
| --- | --- | --- | --- |
| `'hide'`（路由默认） | 标 `visible: false` 隐藏 | 路由 `schema` 替换为 403 页并删除 `schemaApi` | 菜单上看不到，拼 URL 也进不去 |
| `'forbidden'` | 保留可见（若原本未设 `visible: false`） | 进入 403 禁止访问页 | 菜单可见但不可用的「明示受限入口」 |
| `'fallback'` | 保留可见 | 页面替换为节点 `fallback` → `access.fallback` → 内置默认提示页 | 用业务自定义引导页代替生硬 403 |
| `'disable'` | **抛 `ProCompileError('INVALID_ACCESS_RULE', ...)`** | 编译中止报错 | 菜单不支持禁用态；请改用 `'forbidden'` 或 `'hide'`（`disable` 仅用于按钮等页面内部节点） |

分组节点（有 `children` 的项）在拒绝时只调整 `visible`，不会把分组自身替换成 403 页面；其子项各自按各自规则判权。

### 4.3 菜单辅助字段 `flatMenu` 与 `hideChildrenInMenu`

`pro-admin` 在跑权限判权前先执行纯函数 `projectAdminMenuTree(pages)`（包根也单独导出），消费两个通用菜单元字段（处理后从输出中删除）：

- `flatMenu: true`：不渲染这个分组容器本身，把递归处理后的直接子项**按序提升**到父级位置（子项自身的子菜单保留）。
- `hideChildrenInMenu: true`：分组保留，但其直接子项在菜单中标 `visible: false`（`App` 路由仍包含这些隐藏路由，URL 仍可访问——适合「详情/向导页不进侧栏，但属于该分组」的场景）。

### 4.4 与 `menuApi` / `menuTransition` 组合的边界

- **`menuOptions.format: 'tree'`（`menuApi` 默认在开启转场时使用）**：`compileBusinessMenuTree` 只把业务节点编译成 `{ name, label, icon?, url?, schemaApi?/schema?, visible?, children? }` 标准内层字段，**不会把业务节点上的 `access` 字段拷进内层 page**。因此在 `menuApi` 模式下，菜单层权限推荐由**后端菜单接口按角色直接裁剪下发**（如 `/pro/scene-demo` 的 `POST /scene/menu/tree`），`access.subjectApi` 继续用于页面内按钮/字段权限。若你希望本地 `ProAccess` 参与菜单判权，使用 `menuOptions.format: 'pages'`（该模式保留 `item` 自有字段，`item.access` 会进入 `walkProAdminPages` 判权）或在本地静态 `pages` 声明权限码。
- **与场景转场的作用顺序**：`pro-admin` 依次执行 `projectAdminMenuTree` → `walkProAdminPages`（`ProAccess` 权限投影）→ `applyMenuTransitionToPages`（场景转场侧栏收敛）。转场只会切换 `visible` / `hideInMenu` / `hideInBreadcrumb` 并在进入无权限路由时由路由层呈现 403，**不会把已被 `ProAccess` 判无权替换掉的 `schema` 恢复回来**。

## 5. 页面内部节点的权限（`access` / `accessExpr` / `accessOnDeny`）

### 5.1 与路由节点字段名的区别

- **路由 `pages[]` 节点**：权限字段是 `access` / `accessExpr` / **`onDeny`**（同时兼容 `accessOnDeny`）/ `fallback`；默认策略取 `item.onDeny ?? item.accessOnDeny ?? access.onDeny ?? 'hide'`。
- **页面内部 Schema 节点**（`pages[].schema` 里的按钮、表单控件、容器等）：`pro-admin` 调用 `compileNodeAccessInSchema(schema, { rules, defaultOnDeny: 'hide' })`，只识别 **`access` / `accessExpr` / `accessOnDeny`**（**不认 `onDeny`**；没写 `accessOnDeny` 时默认 `'hide'`，不继承壳级 `access.onDeny`）。

编译只深入标准 Schema 子槽位（`body`、`children`、`columns`、`buttons`、`actions`、`items`、`steps`、`tabs`、`toolbar`、`filter`、`panel`、`header`、`footer`、`aside` 等），**不会**遍历 `data`、`props`、`api`、`headers` 等业务数据对象——所以表单初始值或接口参数里出现同名 `access` 字段不会被误改。编译完成后 `access` / `accessExpr` / `accessOnDeny` 从输出节点中删除。

### 5.2 页面内部节点的 `accessOnDeny` 四态映射

| `accessOnDeny` | 编译后的原生 Schema 结果 | 适用场景 |
| --- | --- | --- |
| `'hide'`（`pro-admin` 内默认） | 保留节点，`visibleOn` 与允许表达式做 AND 合并（原 `visibleOn` 保留，`visible: false` 也会并入） | 无权限时直接看不到按钮/字段 |
| `'disable'` | 保留节点，`disabledOn` 与「非允许表达式」做 OR 合并（原有 `disabledOn` 保留） | 按钮可见但置灰（最常见的「有菜单可看、无按钮可点」体验） |
| `'forbidden'` | **同样合并进 `disabledOn`（禁用态）** | 注意：在页面内部节点上，`forbidden` 是禁用按钮，**不会弹出 403 页面**（403 页替换只发生在路由位置） |
| `'fallback'` | 返回互斥兄弟二元数组 `[原节点(仅允许时可见), fallback节点(仅拒绝时可见)]`，恰好一个可见；单节点槽位会自动包一层 `{ type: 'wrapper', body: [...] }` | 无权限处显示「只读提示 / 申请权限入口」；`compileNodeAccessInSchema` 的兜底 Schema 由 `options.fallback` 指定（`pro-admin` 内未传，使用默认 `Pro.access.denied` 词包提示） |

如果你只想手写条件而不用 `access` 元字段，任何普通 `visibleOn` / `disabledOn` 也都能直接写 `ARRAYINCLUDES(accessSubject.codes, 'order:approve')`——因为 `accessSubject` 已经在数据链里。

### 5.3 `compileNodeAccessInSchema` 自定义 `subjectVar` 与 `defaultOnDeny`

包根纯函数 `compileNodeAccessInSchema(schema, { rules, subjectVar, defaultOnDeny, fallback })` 可独立在服务端/构建期预编译：
- 默认 `subjectVar` 是 `'accessSubject'`；传 `subjectVar: 'myPerm'` 则生成的表达式引用 `myPerm.codes`（要求你在对应数据链或 Scope 里提供 `myPerm` 对象，并自行维护其更新）。
- `pro-admin` 运行时会对 `pages[].schema` 再做一次编译，但**已剥离 `access` 字段的预编译节点没有 `access`/`accessExpr`/`accessOnDeny`，会直接跳过不重复编译**——所以服务端预编译与壳内编译可以安全叠加，不会把条件 AND 两遍。

## 6. `compileResourceCrud` / `ProCrudSpec` 权限（与 `ProAccess` 的关键差异）

**这是最容易写错的地方**：`crudSpec` 的 `access` 由包根 `resource/fields.ts` 的 `compileProAccessRuleExpr` 编译，它和 `ProAccess`（`access/rule.ts`）虽然类型名相近，但输入语义不完全相同：

| 维度 | `ProAccess`（`pro-admin` `access`、路由/页面节点 `access`、`compileAccessExpr`） | `crudSpec`（`compileResourceCrud` / `compileProFields` 的 `field.access` 与 `actions.*.access`） |
| --- | --- | --- |
| 字符串 `access` 含义 | 先查 `rules` 命名规则表，未命中才当 `accessExpr` | **始终当作 `accessExpr` 表达式原文**（没有 `rules` 表可查） |
| `codes` / `roles` 取值 | 支持 `string[]` 或 `{ all, any }` 对象 | **只支持 `string[]`**（传 `{ all, any }` 会抛 `INVALID_ACCESS_RULE`） |
| 权限码/角色 token 字符集 | `[A-Za-z0-9_:.\-\/]`（允许 `/`） | **`/^[A-Za-z0-9_.:-]+$/`（不允许 `/`！）**——`menu:/orders` 这种带斜杠的码不能放进 `crudSpec` 的对象 `codes` |
| `codes`/`roles` 空数组 | `{ codes: [] }` 编译为 `false`（条件恒不成立） | **抛 `INVALID_ACCESS_RULE`**（要求非空数组，或干脆省略该字段） |
| `accessExpr` 安全校验 | `assertSafeAccessExpr`（另禁分号、反引号、赋值 `=`） | `assertSafeAccessExprText`（非空、≤2000 字符、禁 `eval(`/`Function(`/`import(`/`constructor`/`__proto__`） |
| `accessOnDeny` 取值与映射 | 路由四态、body 四态（见上） | 只支持 `'hide'`（默认，`visibleOn`）或 `'disable'`（`disabledOn`），其他值报错 |
| `access` 生效位置 | 路由 + 页面 Schema 子节点 | 动作按钮（`create` / `update` / `remove` / `batchRemove` 等生成的操作按钮）与字段的**表单项（筛选/新建/编辑）和详情项**；**表格列不自动消费 `field.access`**（详情按钮也不走 `access` 编译） |

由此得到三条实操规则：
1. `crudSpec` 里按权限码控按钮/字段，**写对象形式** `access: { codes: ['order:approve'] }`（码里别带 `/`，用 `order:approve` 而不是 `menu:/orders`）。
2. **不要写** `access: 'order:approve'` 或 `access: 'orderApprove'`：`order:approve` 在公式里含冒号不是合法路径表达式，`orderApprove` 会被当数据变量读取——想要字符串写法请写完整公式 `access: "ARRAYINCLUDES(accessSubject.codes, 'order:approve')"`。
3. `access` 会与已有的 `visibleOn` / `disabledOn` 以及绑定上的 `visibleOn` / `disabledOn` **用 `&&` 叠加**（不会覆盖你已有的条件）；`field.sensitive: true` 或密码类字段强制不进筛选表单与 URL query 白名单。

### 6.1 行级与操作权限示例（本文测试原样实跑）

下面 `crudSpec` 演示：新增按钮无 `order:create` 码时禁用；编辑按钮要求「订单处于 pending 且（本人单或管理员）」；删除按钮要求 `order:delete` 码；金额字段在表单/详情按 `order:amount:view` 显隐；内部备注为敏感字段不进筛选栏且仅管理员可见：

```ts
import { compileResourceCrud } from '@maxid-open/vamis-pro'

export function buildProtectedCrudSpec() {
  return compileResourceCrud({
    resource: 'orders',
    fields: [
      { name: 'orderNo', label: '订单号', filterable: true },
      { name: 'status', label: '状态' },
      { name: 'ownerId', label: '负责人' },
      { name: 'amount', label: '金额', access: { codes: ['order:amount:view'] } },
      { name: 'secretNote', label: '内部备注', type: 'input-password', sensitive: true, access: { roles: ['admin'] } },
    ],
    actions: {
      list: { url: '/api/orders', method: 'get' },
      create: { url: '/api/orders', method: 'post', access: { codes: ['order:create'] }, accessOnDeny: 'disable' },
      update: {
        url: '/api/orders/${id}',
        method: 'put',
        access: "status == 'pending' && (ownerId == accessSubject.userId || ARRAYINCLUDES(accessSubject.roles, 'admin'))",
      },
      remove: { url: '/api/orders/${id}', method: 'delete', access: { codes: ['order:delete'] } },
    },
  })
}
```

`compileResourceCrud` 产出的是单个 `type: 'crud'` 节点（详情配置由 `spec.detail` / `actions.detail` 决定，上例未开详情弹窗）：新增按钮位于 `headerToolbar`，编辑/删除按钮位于末尾 `type: 'operation'` 列的 `buttons` 数组中；列表的 `filter.body` 中不含 `secretNote`，编辑表单中包含 `amount` 与 `secretNote` 各自的 `visibleOn` 条件。

## 7. 搭建生产级「菜单权限管理」闭环（角色 × 权限树 × 保存生效）

权限管理功能本身也是一个普通的 Vamis 页面，不需要前端另写一套管理组件。生产级闭环分六步：

### 7.1 后端四个接口契约

| 接口 | 方法与路径示例 | 请求 | 响应（以默认 `{ status: 0, data }` 信封为例） |
| --- | --- | --- | --- |
| 权限目录树 | `GET /api/perm/menu-tree` | 无（或带 `async: false`） | `data` 为权限树数组，每项 `{ value: '权限码', label: '菜单标题', icon: 'fa fa-...', children: [...] }`——**`value` 必须与菜单/按钮规则里的权限码完全一致**，`icon` 用与左侧菜单相同的图标 |
| 角色列表 | `GET /api/perm/roles` | 无 | `data: { items: [{ label, value }], total }`（可直接作 `select` 的 `source` 或静态 `options`） |
| 查询某角色已授权码 | `GET /api/perm/role-menus?targetRole=...` | query `targetRole` | `data: { menuIds: ['menu:/orders', 'order:approve', ...] }`（`menuIds` 键名对应下方表单的 `name: 'menuIds'`） |
| 保存角色授权 | `POST /api/perm/roles/{role}/menus` | `{ menuIds: string[] }`（JSON） | `data: { saved: true, ... }`，成功后端递增全局权限版本号 |

后端保存授权时务必做两件事：
1. **校验调用者本身有权管理权限**（如要求管理员角色或 `perm:grant` 权限码；演示站 `/pro/demo` 对 `viewer` 的写请求返回 HTTP 403）。
2. **补全父目录闭包并递增权限版本**：如果用户只勾了子菜单没勾父目录，后端要把祖先目录权限码一并写入角色的 `codes`（否则左侧菜单父分组会因缺目录码而隐藏，子菜单连带不可见）；同时递增该角色或全局的 `permissionRevision` 并让 `subjectApi` 返回新版本号，触发前端缓存分区刷新。

### 7.2 前端权限管理页 Schema（纯 JSON 可直接下发）

```json
{
  "type": "form",
  "name": "roleMenuForm",
  "wrapWithPanel": false,
  "data": { "role": "viewer" },
  "initApi": { "method": "get", "url": "/api/perm/role-menus?targetRole=${role}" },
  "api": {
    "method": "post",
    "url": "/api/perm/roles/${role}/menus",
    "dataType": "json",
    "data": { "menuIds": "${menuIds}" }
  },
  "onEvent": {
    "submitSucc": {
      "actions": [
        { "actionType": "proReloadMenus" }
      ]
    }
  },
  "body": [
    {
      "type": "select",
      "name": "role",
      "label": "目标角色",
      "options": [
        { "label": "系统管理员（admin）", "value": "admin" },
        { "label": "部门主管（manager）", "value": "manager" },
        { "label": "访客角色（viewer）", "value": "viewer" }
      ]
    },
    {
      "type": "input-tree",
      "name": "menuIds",
      "label": "授权菜单树（与左侧菜单同源）",
      "multiple": true,
      "cascade": true,
      "autoCheckChildren": true,
      "joinValues": false,
      "extractValue": true,
      "resetValue": [],
      "labelField": "label",
      "valueField": "value",
      "iconField": "icon",
      "showIcon": true,
      "source": "/api/perm/menu-tree"
    },
    { "type": "submit", "label": "保存菜单权限", "level": "primary" }
  ]
}
```

逐项说明关键字段为什么这样配：

- **`initApi` 自动按 `${role}` 重拉回填**：`initApi.url` 引用表单数据字段 `role`，切换「目标角色」下拉会触发 `initApi` 重新请求并用返回 `data` 里的 `menuIds` 数组回填 `input-tree` 的已勾选节点（注意表单 `data` 与 `initApi` 字段名对齐）。保存地址 `api.url` 同样引用 `${role}` 拼出目标角色路径，`api.data` 把 `menuIds` 原数组提交。
- **`input-tree` 的 `joinValues: false` + `extractValue: true` 必须保留**：让表单值保持**字符串数组**（`string[]`）。如果漏掉 `joinValues: false`，多选树会按默认逗号拼接成 `'a,b'` 字符串，后端校验 `Array.isArray(menuIds)` 会拒绝。`resetValue: []` 保证切换到一个零授权角色时清空旧勾选而不是保留上一个角色的值；`cascade` / `autoCheckChildren` 处理父子级联勾选。
- **`labelField` / `valueField` / `iconField` / `showIcon`**：与后端权限树的字段名对齐，让授权树与左侧导航显示同样的标题和图标。
- **`onEvent.submitSucc` 里只放 `{ "actionType": "proReloadMenus" }` 即可**：`pro-admin` 内聚执行：① 有 `menuApi` 重拉菜单接口（无 `menuApi` 但有 `schemaUrl` 时重拉壳配置）；② 配了 `access.subjectApi` 时并发重拉权限主体 `codes`；③ 完成后刷新内层路由位置。左侧菜单显隐和当前页面的直达权限**立即原地生效，不需要 `location.reload()`**。
- 如果需要「以目标角色预览」按钮，可由宿主通过 `registerProRenderers({ env: { actionHandlers: { previewRole: ... } } })`（或外层 `env.actionHandlers`）注入一个自定义动作：调后端切换角色/签发新角色 token 后 `session.update({ ...identity, token, role })`；`pro-admin` 会自动因 token 变化重拉 `menuApi`，配合 `proReloadMenus` 或主体刷新完成视角切换（`/pro/scene-demo` 顶栏切换预览就是这个机制）。单纯验证「保存后其他角色生效」时，用另一个账号重新登录或切角色预览即可。

### 7.3 菜单权限码与左侧菜单同源的建议做法

为了保证「权限树勾掉的菜单，左侧一定消失；直接输 URL 也进不去」，避免维护两份菜单表：

1. **同源投影**：后端从生成左侧 `pages` 的**同一份配置源**生成权限树（目录给 `menu:group:...` 码，页面给 `menu:<完整路径>` 码），并给 `pages` 节点标注 `access: { codes: [对应权限码] }`。
2. **隐藏页与参数路由继承父菜单码**：像 `/order/:id` 参数详情页或 `visible: false` 不进菜单的向导页，它们没有自己的菜单勾选项——让它们的权限码**继承最近可见父菜单的权限码**（演示站 `menu-rbac.ts` 的 `annotatePagesWithMenuAccess` 就是这么做的），这样用户勾了「订单中心」就有权访问其详情子页，取消「订单中心」时详情页也无法直达。
3. **目录码与子项码**：后端保存授权时补父目录闭包；前端 `ProAccess` 判权时目录和子页面各看各的 `codes`，避免「有子码但目录隐藏导致菜单不显示」。

## 8. 两个演示站的权限实测路径与默认授权

### 8.1 `/pro/demo`（全站示例）

- 打开[角色菜单权限页](/pro/demo/system/role-menu)（深链 `/pro/demo/system/role-menu`；菜单位于「权限与系统」分组下，标题「角色菜单权限」）。
- **先过首登改密关**：`/pro/demo` 密码登录仅支持 `admin` / `demo-admin-pwd` 和 `viewer` / `demo-viewer-pwd`，两者初始 `firstLoginDone` 均为 `false`——首次登录都会先跳 `/pro/demo/first-password` 完成一次演示改密（演示页说明不会改真实口令），之后才能进后台目标页；「重置演示数据」会重置两个账号的首登状态。`manager` 不是密码登录账号，需登录后通过演示控制条或权限页「以所选角色预览左侧导航」切换体验。
- 默认授权表（Mock 内存存储，「重置演示数据」恢复）：
  - `admin`（系统管理员）：拥有全部菜单权限码，也可正常保存角色授权。
  - `manager`（部门主管）：**默认不含「权限与系统」分组**与「系统配置」权限码——切到 `manager` 角色看不到该分组，直接访问 `/pro/demo/system/role-menu` 会显示 403 页。
  - `viewer`（访客角色）：默认只排除「管理报表」（`menu:/reports`）——完成首登后能看到「角色菜单权限」页与授权树，但点击「保存角色菜单权限」时后端写接口以 HTTP 403 拒绝（Mock `scenarioGate` 对 `viewer` 的非白名单写操作一律 403）。
- 页面下半部分还有一块「声明式 `ProAccess` 规则实验」卡片：使用自定义 `subjectVar: 'roleMenuProSubject'` 与 `rules`（`userAdd`/`userEdit`/`userRemove` 命名规则），演示在服务端用 `compileNodeAccessInSchema` 预编译按钮的禁用/隐藏条件，点击按钮切换模拟 `codes` 可立即看到按钮态变化，与左侧菜单的 `accessSubject` 互不干扰。
- 推荐手动验收顺序：
  1. 以 `admin` / `demo-admin-pwd` 登录并完成一次演示首登改密，进入「权限与系统 → 角色菜单权限」。
  2. 目标角色选 `viewer`（下拉切换会自动重拉 `role-menus?targetRole=viewer` 回填该角色的已勾选菜单码），在树上取消某个业务菜单权限码并保存，观察左侧菜单**立即原地更新**（无需刷新浏览器）。
  3. 点页面上的「以所选角色预览左侧导航」（或演示控制条切角色）切到 `manager` 视角，验证「权限与系统」分组不可见、直接访问 `/pro/demo/system/role-menu` 为 403。
  4. 切回 `admin` 在演示控制条点「重置演示数据」（或在权限页把取消的勾选项重新勾上保存），左侧立即还原。

### 8.2 `/pro/scene-demo`（异步菜单与页面 Schema 鉴权）

- 进入「系统管理 → 菜单权限管理」（路由 `/pro/scene-demo/system/menu-permission`，`admin` 默认有权限）。授权树来自后端 `/scene/permission/menu-tree`（与后端 `/scene/menu/tree` 同一个菜单目录源投影）。
- 保存调 `POST /api/pro-mock/scene/permission/roles/${role}/menus`（提交 `{ menuIds: [...] }`），`submitSucc` 动作链同时执行 `{ "actionType": "proReloadMenus" }` 和刷新权限摘要 `service`。
- 三角色初始差异：`admin` 全量；`manager` 无「用户管理」与「主题映射管理」；`viewer` 无整个「系统管理」子树与「主题映射管理」。即使把未授权页面的 URL 直接拼到地址栏或手动请求 `/api/pro-mock/scene/page-schema?code=...`，后端也会按 Bearer token 对应角色拒绝返回 Schema（业务码 `40301`），演示了「前端菜单显隐 + 后端页面 Schema 下发鉴权」的双重防线。

延伸阅读：[配置说明（§6 ProAccess 配置参考）](/pro/configuration) · [异步菜单与场景转场](/pro/menu-transition) · [接入指南](/pro/getting-started) · [企业协议接入](/pro/protocol-integration) · [全站示例](/pro/demo) · [返回 Pro 宣传页](/pro)
