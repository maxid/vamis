# Tabs 选项卡 · `tabs` 设计

> 状态：**已完成 100%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/tabs) · Amis：`/zh-CN/components/tabs`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Tabs 是**选项卡容器**：tabs/source、activeKey/defaultKey、九种 tabsMode、工具栏/图标/提示、表单 name 写值、增删改拖、折叠「更多」、hash 同步、change/delete 事件。2026-12-23 补齐 `swipeable` 移动端手势切换、chrome 两侧耳朵 SVG、单项 `unmountOnExit` / `reload` 与 `onSelect` 字符串，并完成桌面 / 375px × 浅 / 深双站实测（[验证规格](../../../superpowers/specs/component/layout/2026-12-23-tabs-dual-site-verify.md)）。themeCss / wrapperCustomStyle 经共享 CustomStyle 管道接入（2026-12-20）。

## 1. 边界与优先级（先读）

1. **tabs/source**：tabsFromSource；visible 过滤；activeKey/defaultKey 初始化；空不崩。
2. **切换**：先 change 事件，prevented 不切换；写 name/scope/hash；只渲染 active/visited。
3. **模式**：九种 tabsMode/sidePosition；不要各模式各写状态。
4. **增删改拖**：addable/editable；Sortable 250ms；拖完按对象重绑 active；delete 事件。
5. **折叠/溢出**：按容器溢出显示「更多」；collapseBtnLabel；不要写死宽度。
6. **hash（逐项 `tabs[i].hash` 字符串字段，非组件级布尔开关）**：已核 Amis 6.13.0 源码（`../amis` commit `43a33ee06`）——`hash?: string` 定义在单个 tab 上（`packages/amis/src/renderers/Tabs.tsx:67-69`，官方文档「配置 hash」同）。Amis 读**根注入的 `props.location.hash`**（`Tabs.tsx:284-289,414-433`，经 `packages/amis-core/src/Root.tsx:23,119` 沿渲染链传入）匹配 `tab.hash` 回切，**组件自身不挂 `window` 的 `hashchange`/`popstate` 监听**；选中时先 `dispatchEvent('change')`（`prevented` 则返回不切），key 为字符串时 `env.updateLocation('#'+key)`，从字符串 key 切到无 `hash` 项时 `env.updateLocation('#')`（`Tabs.tsx:692-707`）。
   - **Vamis 现状对比**：`tabKey` 优先取 `tab.hash`（经 `filterTpl`，`packages/vamis-core/src/utils/tabs.ts:164-172`），`tabHasHash` 判非空 hash 字符串（`tabs.ts:194-198`），`syncHash` 同样调 `env.updateLocation('#'+key)`/`('#')`（`Tabs.vue:177-185`），**写地址逻辑与 Amis 一致**；差异是 Vamis 在**每个 Tabs 实例上自行监听全局 `window` 的 `hashchange`/`popstate`** 并直接读 `window.location.hash`（`Tabs.vue:590-607`），不消费注入的 `location`（不区分实例，也不受 `env` 路由接管约束）。
   - **与 App hash 路由冲突约束**：App 用 `#/orders` 作路由地址，若内层 tab 配置了非空 `hash` 字符串，点击就会经 `env.updateLocation('#key')` 覆盖路由地址并触发路由重匹配；同时 Vamis 的全局 window 监听在多实例下彼此可见。因此在 App/Pro 导航所有者管理 URL 的场景中，**组合编译器/集成方不得给内层 tab 生成非空 `hash` 字段**（`Tabs.vue` 在 App `AppRouteOwner` 下亦已强制忽略 `hash` 同步）（注意：约束对象是 tab 项的 `hash` 字符串字段，不是组件级属性），由导航协议分区管理页签状态（[Pro §4.4 第 2 条](../../../superpowers/specs/2026-12-26-vamis-pro-design.md)、[App 设计](../functional/app.md)）；本约束不削弱独立 `tabs` 页自身的 Amis 对齐完成度。
7. **包边界**：无 `<style>`、无 fetch；tabs token。

### 边界用例

- 空/单/多/activeKey/defaultKey/visible
- form name/独立 scope/hash/切换阻止
- 九种 mode/side/icon/tooltip/toolbar
- 增删改拖/折叠/溢出/unmountOnExit/reload/swipeable 手势/onSelect 字符串
- 窄屏 375px/深色/浅色

### 优先级

1. tabs/active/change；2. 模式/工具栏；3. 增删改拖/折叠；4. hash/样式。

## 2. 复杂度

- 等级：**XL 特重**（Amis 1182 行；Vamis 780 行）；依赖 container/action/tpl。
- 风险：模式/hash/拖拽/折叠多状态。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| tabs/source/activeKey | 状态 | 已接 |
| tabsMode/side/icon/toolbar | 外观 | 已接 |
| addable/editable/delete | 增删改 | 已接 |
| 拖拽/折叠/hash | 交互 | 已接 |
| swipeable | 仅 `mobileUI` 下 pane 触摸切换相邻项（速度阈值 0.25） | 已接（2026-12-23） |
| chrome 耳朵 SVG | 每项 `.chrome-tab-background` 双 SVG，hover / active 底色 + 8px 上圆角 | 已接（2026-12-23） |
| tabs[x].unmountOnExit / reload | `reload` 布尔 > 单项 `unmountOnExit` > 组件级；`mountOnEnter=false` 预挂 | 已接（2026-12-23） |
| onSelect | 函数或 trusted 字符串（参数 `key`, `props`）；点当前项也触发 | 已接（2026-12-23） |
| themeCss / wrapperCustomStyle | root / title / toolbar / content / 每 tab panelControlClassName | 已接共享管道（2026-12-20） |

## 4. 架构

- [`Tabs.vue`](../../../../packages/vamis/src/renderers/Tabs.vue)：tabs/active/mode/CUD/drag/collapse/hash。
- [`tabs.ts`](../../../../packages/vamis-core/src/utils/tabs.ts)：source/mode/key/visible。
- [`SchemaRenderer`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：tab body。

## 5. 样式

- tab/link/content/折叠 token；无 `<style>`；窄屏/深色单独核。
- chrome：`.vamis-tabs--chrome .chrome-tab-background` 绝对定位 z4、上圆角 `--tabs-chrome-radius`（8px），左右 SVG 各负偏移 8px；hover z3 底色 `--tabs-chrome-hover`（fill-10），active 底色 `--tabs-chrome-active`（card / fill-11）。内容区保留基础 Tabs-content 边框 / 底色（与 Amis 同，不并入无边框模式组）。
- 移动端 767px 断点（Amis `_form.scss`）：`.vamis-tabs__pane` padding 0。
- themeCss：titleControlClassName 权重 inner 用 `> button`（Vamis 链接为 div > button）；每个 tab 的 panelControlClassName 同时挂链接与 pane（对齐 Amis Tab），并挂 `<CustomStyle>` 注入 tab themeCss。

## 6. 缺口

无主路径缺口（2026-12-23，指独立 `tabs` 组件对齐 Amis）。保留的差异均写入在线文档「和 Amis 文档的差异」与验证规格：line 下划线滑动动画、默认溢出滚动；`onSelect` 字符串受 `env.trusted` 门控、`swipeable` 读显式 `env.mobileUI`；全局深色 token 与 375px 字号差。

**企业组合边界（非 Amis 缺陷，属宿主导航集成约束）**：当 `tabs` 放进 App `pages` 或由 Vue 宿主路由托管时，组件内 `hash` 配置与 `hashchange` 监听（`Tabs.vue` `syncHash`/`onHashChange`）会写全局 `#key` 并与 App 的 `#/orders` 地址栏竞争。**Pro-01a 已落地门控**：`Tabs.vue` 注入 `useAppRouteOwner()`（App 页面上下文），在 App 导航所有者下跳过 `syncHash`、跳过初始 hash 读取（`tabsInitialActive` 传空 hash）且不注册全局 `hashchange`/`popstate` 监听；App 外的独立 Tabs 也加了「至少一个 tab 配置 `tabHasHash`」门控，避免无关 hash 触发页签切换。编译器/集成方仍约定不主动生成内层 tab 的非空 `hash`（页签状态由导航所有者/本地状态管理，不在本阶段引入 URL 分区页签键）。

## 7. 验收

- active/change/mode/增删拖/hash/折叠/窄屏/深色/手势/单项卸载；双站实测与差异表见验证规格。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（含单项 `unmountOnExit` / `reload` / `swipeable` / `onSelect`）
- [x] 事件 / 动作逐项核对（`change` / `delete` / `changeActiveKey` / `deleteTab` / `onSelect`）
- [x] 边界用例逐项核对（首末项手势、阈值、trusted、卸载优先级、`mountOnEnter=false`、数据域）
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关：core tabs 12 / style-system 31、SDK tabs-gaps 8 等通过；既有 `spec-layout` 白名单失败另记）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page tabs` 桌面（35 例，34 过 / 1 个 `src-components-tabs-9` named 方向差，P0 0）
- [x] `pnpm compare --page tabs --mobile` 移动（同 34 过 / 1 方向差，P0 0）
- [x] 深色 / 375px 窄屏核对（桌面 / 375 × 浅 / 深截图与计算样式见验证规格）
- [ ] App / Vue 宿主后台组合场景验收（Pro §4.4 目标）：开启路由管理的页面内嵌 `tabs` 时各 tab 项不带非空 `hash` 字符串字段，点击 tab 不发 `#key` 的 `env.updateLocation`、不改变 `#/orders?...` 路由与外层查询，`popstate`/前进后退由单一导航所有者恢复页面与内部选中态；并补对照：独立页面给 tab 配 `hash: 'tab1'` 时行为与 Amis 一致（`#tab1` 选中对应 tab、切到无 `hash` 项写 `#`）

## 8. 后续

无未接主路径项。若后续做 chrome 多标签溢出等增强，另立增强项，不改 schema 语义。

---

返回 [组件设计索引](../README.md)
