# 可视化编辑器逐组件点击对标 TODO LIST（Amis 6.13 × Vamis）

> 状态：**进行中（Vamis 编辑器整体保持 70%，本轮已修完用户点名 6 处并扩展核对）** · 审计日期：2026-12-24 至 2026-12-25
> 审计基准：本地 Amis **6.13.0** 编辑器 `http://127.0.0.1:8888/packages/amis-editor/`（源码 `../amis/packages/amis-editor`、`../amis/packages/amis-editor-core`） vs Vamis `http://127.0.0.1:5173/editor`。
> 关联验证规格：[2026-12-23-editor-panels-events-iframe-verify.md](../specs/2026-12-23-editor-panels-events-iframe-verify.md)（§5–§7）。

## 1. 审计方法与口径

- **真实鼠标 / 键盘点击，不靠 `el.click()` 冒充**：左轨图标、页签、折叠组、开关、输入框键盘输入、下拉选项点选、右键菜单、悬停子菜单、抽屉内物料点击、底部「替换 / 插入 / 取消」按钮、侧栏收缩手柄均用 Playwright `page.mouse` / `locator.click` / `pressSequentially` 触发。
- **独立上下文隔离**：每个组件用独立浏览器 context 注入同一份基准 Schema，避免 Amis 编辑器 `editorStore.setSchema` 连续热切换在个别组件（如 `input-number`）后触发页面主线程卡死；单组件设硬超时并增量落盘。
- **三类证据交叉核对**：
  1. 运行时计算样式 / 盒模型 / 菜单文本 / 按钮 `data-tooltip` / Schema 与画布变化；
  2. 双站并排截图（左 Amis、右 Vamis）逐张人工查看；
  3. Amis 本地源码（`amis-editor-core` / `amis-editor`）确认触发入口、条件分支和默认参数，避免把脚本点击位置偏差当成产品差异。
- **字段标签统计口径**：下表「标签重合」比较两边「属性」页 DOM 中采集到的非空标签样本（Amis 部分折叠组保留 DOM，数字用于横向对比定位缺口，不等同于最终字段完成率；字段须以 Vamis 运行时真实消费为前提，不为了凑标签写运行时不认识的假配置）。

### 汇总

- 本轮真实点选核对组件 **23 个**（覆盖 `page`、`form`、12 个常用表单项、6 个布局/展示结构件、CRUD/表格、按钮/图片/文本）+ 工作区入口（左轨 4 面板、系统/自定义物料、大纲、全局变量、源码、左右手柄、预览/撤销重做、工具条、右键菜单、两类抽屉）。
- 其中 **21 个组件做了真实键盘输入或下拉点选回写测试，21/21 均同时更新了 `schema` 对应字段与画布显示**（`container` 与 `flex` 的特殊面板项分别单独核，未计入失败的用例均为脚本点击坐标落在子元素或 margin 所致，已逐一复核）。
- 22 个平铺属性页组件的标签样本：Amis 采集 360 个标签，Vamis 同名重合 **96 个（26.7%）**；`page` 主分组 `基本 / 数据 / 移动端` 已对齐，边栏条件项经开关联动验证一致。
- 待办项统计：**P0 共 7 项，P1 共 13 项，P2 共 5 项（合计 25 项待办）**；已完成勾选 **14 项**。

### 关键证据文件（`/tmp`，不入库）

- 本轮双站并排图（左 Amis / 右 Vamis）：
  - `/tmp/vamis-editor-align/s6-pair-custom.png`（自定义组件页签与右面板默认布局）
  - `/tmp/vamis-editor-align/s6-pair-collapsed.png`（左右侧栏同时收缩）
  - `/tmp/vamis-editor-align/s6-pair-default-panel.png`（Page 属性面板与占位）
  - `/tmp/vamis-editor-align/s6-pair-resizor-on.png`（打开「边栏宽度可调节」显示 160 / 350）
  - `/tmp/vamis-editor-align/s6-pair-insert-drawer.png`（「插入组件面板」抽屉）
  - `/tmp/vamis-editor-align/s6-pair-replace-picker.png`（「更改组件类型」选择抽屉）
- 审计原始数据：
  - `/tmp/vamis-editor-align/amis-component-audit-final.json`、`amis-extra-audit.json`
  - `/tmp/vamis-editor-align/vamis-component-audit.json`、`vamis-fill-audit.json`、`vamis-fill-audit2.json`
  - `/tmp/vamis-editor-align/comparison-stats.json`、`six-points-report.json`、`/tmp/audit-amis-positions.json`

---

## 2. 23 个已核组件逐一对照总表

工具条按钮列去掉了 Vamis 的「选中父级：…」辅助按钮名，只列图标动作 tooltip / 文案；右键菜单只列名称顺序要点，详见各节证据 JSON。

| 组件 | Amis 属性页分组 | Vamis 属性页分组 | 标签重合 | 工具条差异要点 | 右键菜单差异要点 | 真实编辑回写 |
|------|----------------|----------------|---------|---------------|----------------|-------------|
| `page` 页面 | 基本 / 数据 / 移动端 | 基本 / 数据 / 移动端 | 7/7（另补齐边栏条件项） | Amis 有「上下文数据」，Vamis 无；余（更多）对齐 | 本轮已对齐插入抽屉与区域顺序；粘贴配置已对齐 | ✅ `title` 改值画布同步 |
| `form` 表单 | 数据源 / 基本 / 提交设置 / 组合校验 / 状态 / 高级 | 数据源 / 基本 / 提交设置 / 组合校验 / 高级 | 8/15 | Amis 有「上下文数据」；Vamis 快速构建等已对齐 | 本轮已补 `表单集合/操作区` 插入区域与抽屉 | ✅ `title` 实时同步 |
| `input-text` 文本框 | 基本 / 状态 / 校验 | 基本 / 输入设置 / 长度与样式 | 7/23 | 差「上下文数据」；编辑按钮本轮已确认不应有 | 本轮去掉多余 `插入组件(d)`，余一致 | ✅ `name` 写入 |
| `input-number` 数字框 | 基本 / 状态 / 校验 | 基本 / 数值范围 / 显示与格式 | 11/27 | 差「上下文数据」 | 本轮去掉 `插入组件(d)`，余一致 | ✅ `name` 写入 |
| `select` 下拉框 | 基本 / 选项 / 高级 / 状态 / 校验 | 基本 / 选项数据 / 选择行为 / 搜索与展示 | 7/27 | 差「上下文数据」 | 本轮去掉 `插入组件(d)`，余一致 | ✅ `name` 写入；缺选项列表可视编辑 |
| `switch` 开关 | 基本 / 状态 / 校验 | 基本 / 文案与取值 | 2/18 | 差「上下文数据」 | 本轮去掉 `插入组件(d)`，余一致 | ✅ `name` 写入 |
| `checkbox` 勾选框 | 基本 / 状态 / 校验 | 基本 / 取值设置 | 4/18 | 差「上下文数据」 | 本轮去掉 `插入组件(d)`，余一致 | ✅ `name` 写入 |
| `textarea` 多行文本框 | 基本 / 状态 / 校验 | 基本 / 输入设置 | 6/21 | 差「上下文数据」 | 本轮去掉 `插入组件(d)`，余一致 | ✅ `name` 写入 |
| `input-date` 日期 | 基本 / 状态 / 校验 | 基本 / 格式设置 / 交互设置 | 6/25 | 差「上下文数据」 | 本轮去掉 `插入组件(d)`，余一致 | ✅ `name` 写入 |
| `combo` 组合输入 | 常用 / 高级 / 状态 / 校验 | 基本 / 表单项 / 增删与排序 / 高级 | 11/28 | 差「上下文数据」 | 单区域插入与替换已对齐 | ✅ `name` 写入 |
| `input-table` 表格录入 | 基本 / 高级 / 状态 / 校验 | 基本 / 行列操作 / 按钮与接口 | 9/25 | 差「上下文数据」；快速构建/插入对齐 | 插入与快速构建对齐 | ✅ `name` 写入 |
| `input-file` 文件上传 | 基本 / 状态 / 校验 | 基本 / 上传设置 | 6/27 | 差「上下文数据」 | 本轮去掉 `插入组件(d)`，余一致 | ✅ `name` 写入 |
| `container` 容器 | 基本 / 状态 / 高级 | 基本 | 0/14 | 差「上下文数据」 | 本轮已对齐 `插入组件 / 清空容器 / 替换组件` | 子项点选正常（改子项编辑） |
| `panel` 面板 | 基本 / 状态 | 基本 / 布局与样式 | 1/4 | 差「上下文数据」 | 本轮已补 `内容区 / 按钮组` 区域与占位 | ✅ `title` 写入 |
| `flex` Flex 布局 | 基础 / 状态 / 高级 | 布局 | 0/17 | 差「上下文数据」 | 单区域插入已对齐 | ✅ 主轴方向下拉点选写 `direction` |
| `tabs` 选项卡 | 基本 / 状态 / 高级 | 基本 / 交互 / 关联数据 | 0/11 | 差「上下文数据」 | 插入已对齐；缺选项卡可视编辑 | ✅ `defaultKey` 写入 |
| `collapse` 折叠面板 | 基本 / 状态 | 基本 | 4/9 | 差「上下文数据」（Amis 节点名「折叠器」） | 本轮去掉 `插入组件(d)`，余一致 | ✅ `title` 写入（Amis 键名为 `header` 或映射 `title`，Vamis 用 `title` 由运行时消费） |
| `divider` 分割线 | 基本 / 状态 | 基本 | 1/4 | 差「上下文数据」 | 本轮去掉 `插入组件(d)`，余一致 | ✅ `title` 写 schema 且画布文字同步 |
| `crud` 增删改查 | 属性区内嵌「常规 / 接口 / 外观 / 事件 / 其他」子页签 | 常规 / 批量操作 / 接口 / 其他（分组折叠） | 结构不同未算 | Amis 快速构建「增删改查」两边一致；差「上下文数据」 | 插入 / 替换 / 快速构建一致；缺区域级插入入口细节 | ✅ `title` 写入 |
| `table` 表格 | 基本 / 状态（另有列级选中面板） | 基本 / 表格行为 | 2/9 | Amis 节点名「原子表格」、快速构建「原子表格」；Vamis 名「表格」 | 同上命名差异 | ✅ `title` 写入 |
| `button` 按钮 | 基本 / 状态 | 基本 / 点击动作 | 2/11 | 差「上下文数据」 | 本轮去掉 `插入组件(d)`，余一致 | ✅ `label` 写入 |
| `image` 图片 | 基本 / 状态 | 图片地址与文字 / 展示与链接 | 3/13 | 差「上下文数据」 | 本轮去掉 `插入组件(d)`，余一致 | ✅ `title` 写入 |
| `tpl` 文本 | 基本 / 状态 | 基本 | 1/7 | 本轮已补「编辑」按钮（tooltip「编辑」）；仍差「上下文数据」 | 本轮去掉 `插入组件(d)`，余一致 | ✅ `tpl` 写入 |

补充已核工作区事实：

- **左图标轨**：Amis 4 枚（组件 / 全局变量 / 视图结构 / 代码），代码面板在左侧 260px 内嵌 Monaco；Vamis 3 枚（组件、大纲、底部源码），源码打开居中 Modal。
- **大纲**：Amis 标题「视图结构」、tabs「组件大纲 / 弹窗列表」、搜索 placeholder「查询页面元素」、树含 `页面 / 内容区 / 表单 / 表单集合 / 文本框 / 操作区 / 边栏 / 工具栏` 中文与虚拟区域节点；Vamis 标题「页面大纲」，树文本为原始 `type`（`page Simple Form Page form 表单 …`），无 tabs 与搜索框。
- **全局变量**：Amis 面板文本 `全局变量 / 暂无 / 新增全局变量`；Vamis 无此入口。
- **侧栏收缩手柄**：Amis `.left-panel-arrow`（展开 x=308，收起后 x=47）与 `.right-panel-arrow`（展开 x=1305、右栏宽 280，收起右栏宽 0、手柄 x=1585），均 `16×50`；左收起后点展开手柄会把左面板切到「大纲/视图结构」（Amis `LeftPanels.tsx` `handleHidden` 的既有逻辑）。Vamis 手柄同样 `16×50`，左收起保留 48px 图标轨、右收起宽度 0、画布从 946px 扩到 1486px，再点恢复 260/280（Vamis 保留原页签，体验更稳定）。

---

## 3. 已交付（勾选完成项）

以下各项均已通过单测、`pnpm typecheck` 0、真实鼠标/键盘浏览器验证或双站截图核对；证据见 [验证规格 §5–§7](../specs/2026-12-23-editor-panels-events-iframe-verify.md)。

- [x] **ED-D01 组件图标与分组语义**：系统物料图标复用 Amis 插件同源内联 SVG（59/59），按「布局容器 / 数据容器 / 表单项 / 功能 / 展示」分组，`tpl` 文本归「展示」不归「布局」；本轮自定义预设再补 9 枚布局 SVG，14 个预设 `resolveRendererIconSvg` 全部命中 `<svg`。
- [x] **ED-D02 面板使用 Vamis 原生渲染器自驱与样式收口**：右侧属性/外观/事件面板通过 `SchemaControls` + Vamis `SchemaRenderer` 渲染，无另写裸 HTML 表单（`PropertyPanel.vue` 旧表单未在主面板启用）；57 个 `dedicatedPanelTypes` 提供专属面板元数据；`panel.css` 对齐灰底折叠条、横向标签、浅色与 `:root.dark` token。
- [x] **ED-D03 面板选项实时写回 Schema 与画布**：字段经 `ValueHost.setValue` → `pipeOut` / JSON 解析 → `updateField` 写回，`pipeIn`/`pipeOut` 从渲染副本剔除避免二次执行。本轮 21 个组件真实键盘输入或下拉点选 **21/21** 同时更新 `schema` 字段与画布显示（含 `page/form` 标题、`input-text` 字段名与标签、`button` 文案、`divider` 标题、`flex` 主轴方向下拉点选等）。
- [x] **ED-D04 自定义组件页签物料与自定义插件分流**：内置 14 个真实布局预设（`常见布局` 12 项：左右均分、1:2、1:3、上下、三栏均分、1:2:3 三栏、上中下、一拖二、左一右二、二拖一、左二右一、经典布局；`布局容器` 2 项：y 轴滚动容器、x 轴滚动容器），点击「左右均分」实测插入 `type: 'flex'` 且 `items` 为 2 项。宿主 `plugins` 自定义插件按 Amis `store/editor.ts:716-733` 互斥规则进入对应页签（`isBaseComponent` 真值进「系统组件」，假值或未写字段进「自定义组件」），并有单测覆盖。说明：Amis demo 自定义页签里的 `自定义渲染器`（`my-renderer`）是 demo 注册的示例插件，Vamis **有意不在内核硬编码该假插件**；宿主传入自定义插件后同样按 `tags` 展示。
- [x] **ED-D05 左右侧栏可收缩**：左右手柄 `16×50` 垂直居中，收起左内容面板保留 48px 图标轨、收起右属性面板至 0 宽，画布随之变宽，手柄移到边缘且仍可点击展开恢复原宽；点击左轨「组件 / 大纲」也可展开左侧内容面板。
- [x] **ED-D06 Page 全屏画布与默认四区、区域显隐实时联动**：设计态 Page 铺满预览视口（四周 16px），默认显示标题栏、工具栏、边栏与内容区并渲染占位（只注入预览克隆体，不污染业务 Schema）；「区域展示」`joinValues: false` 写数组，取消「内容区」立即隐藏正文且保留 `body` 原数据、可撤销重做。
- [x] **ED-D07 占位浅灰色精确对齐**：实测 `.vamis-editor-region-placeholder` 计算样式与 Amis 一致：`color: rgb(184, 186, 191)`、`background: rgba(10, 19, 37, 0.05)`、`border: 1px dashed rgb(206, 208, 211)`、`font-size: 14px`、`line-height: 21px`、`padding: 0`；工具栏占位高 **23px**、边栏占位撑满 **778px** 且文字居中、无蓝色外阴影；深色主题另有可读覆盖。
- [x] **ED-D08 开关与按钮组最右对齐、Page 标签与条件显隐**：
  - 右面板所有开关与 `左 / 右` 按钮组右缘与表单项右缘差均为 **0px**（误差 ≤2px 标准内）。
  - 标签对齐：`标题提示` 改 `控件提示`，`禁用下拉刷新` 改 `下拉刷新`。
  - `边栏宽度可调节` 关闭时隐藏 `最小宽度`（160）与 `最大宽度`（350），打开显示 160/350，真实键盘改最小宽度为 `210` 后 `schema.asideMinWidth === 210`，再关闭重新隐藏。
  - `下拉刷新` 默认关闭、隐藏 `下拉文案`/`释放文案`；改用 Switch 原生 `trueValue: false` / `falseValue: true`（去掉污染 `panelData` 的 `pipeIn`/`pipeOut`），点击开启写 `schema.pullRefresh.disabled === false` 并显示两个文案框，输入「正在下拉」写入 `pullRefresh.pullingText`，关闭后重新隐藏。
- [x] **ED-D09 Form / Panel 区域与画布空区域占位补齐**：Form 区域为 `表单集合(body)`、`操作区(actions)`；Panel 区域为 `内容区(body)`、`按钮组(actions)`；`Form.vue`、`Panel.vue` 均真实消费 `schema.actions`，空区域在画布显示虚线占位；右键「插入组件」子层保留 `region.label`（不被固定文案覆盖），区域名分别为 `表单集合 / 操作区` 和 `内容区 / 按钮组`。
- [x] **ED-D10 选中工具条 `toolbarPopover` 与前/后插入抽屉**：
  - 24px 蓝色工具条贴合选中节点边缘（上方不足自动下翻），左侧父级可点击跳选。
  - 「向前插入组件 / 向后插入组件」改为打开左侧 500px 选择抽屉，标题 `选中组件插入到 <目标> > <区域>`，支持 `beforeId`（前插用当前节点 id，后插用下一兄弟 `$$id`）。实测对 Form 点「向前插入」选「容器」后 `body` 变为 `['container', 'form']` 且抽屉自动关闭。
  - `tpl` 补齐「编辑」快速配置按钮（tooltip `编辑`，弹层改 `tpl` 内容），`input-text`/`button` 保持无编辑按钮（与 Amis 一致）；「更多」直接打开标准右键菜单，不再夹带非 Amis 的「插入区域」或额外清空后缀。
- [x] **ED-D11 右键「插入组件」与「插入组件面板」抽屉**：多区域右键 `插入组件` 只展开区域名子层（Page 子层顺序对齐 Amis `内容区 / 边栏 / 工具栏`），单区域父项直接开抽屉；抽屉在视口左缘 `x=0`、宽 **417px**、高铺满，标题 `插入组件面板`、小标题 `组件`、线型 tabs `系统组件 / 自定义组件`、搜索 `输入关键字查询组件`、3 列网格卡片。点击抽屉内「文本框」插入目标区域且抽屉保持打开（实测 Form `body` 长度 `3→4` 且抽屉仍开），搜索 `email` 出「文本框」，点 X 正常关闭。与 Amis 本地实测 `x=0, w=417` 及 `3→4` 连续插入完全一致。
- [x] **ED-D12 右键「替换组件」与「更改组件类型」选择抽屉**：右键 `替换组件`（无三级组件子菜单）打开左缘 **500px** 抽屉，标题 `更改组件类型`、搜索 placeholder `输入关键字可过滤组件`、左侧 `全部` 优先的标签栏、右侧单列富卡片（缩略框 + 名称 + 描述）；未选卡片时底部「替换」禁用，单击卡片选中高亮并启用「替换」，双击卡片直接替换，「替换」成功后关闭抽屉并替换目标类型，「取消」仅关闭。实测替换 `input-text` 为 `container` 成功。
- [x] **ED-D13 右键菜单条件、区域占位右键与区域插入闭环**：
  - 叶组件右键菜单不再渲染 `插入组件(d)`（对齐 Amis `childRegions.length` 判断）。
  - `container` 在「插入组件」与「替换组件」之间显示 `清空容器`（空 `body` 禁用）。
  - `粘贴配置` 不因剪贴板为空禁用（对齐 Amis `paste-config` 条件，`manager.paste` 空剪贴板安全空操作）。
  - 右键区域占位显示 Amis 区域分支三项 `插入组件 / 清空 / 粘贴`。
  - 点击「边栏内容」等区域占位会记录目标 `insertRegion`，随后点左侧物料架「按钮」真实写进 `Page.aside`（补回移除「插入区域」菜单后的指定区域插入闭环）。子菜单位置直读锚点 DOM + 120ms 悬停意图沿用并通过回归。
- [x] **ED-D14 关键字关联搜索、iframe 移动隔离与源码/预览底座**：搜索 `email` / `密码` 关联到「文本框」并可点击插入；移动预览使用同源 iframe（手机壳 395×812，内容 375），iframe 内选中工具条与右键菜单坐标换算正确；画布宽/高手柄拖拽与「自适应」重置可用；源码弹窗 YAML/JSON 双 Tab 实时同步，解析失败保留上一份有效 Schema（已有端到端回归脚本全部通过，浏览器错误 0）。

---

## 4. P0 待办（属性编辑主路径与正确性，优先排期）

- [ ] **ED-P0-01 「属性」页通用「状态」分组与 `可见 / 条件` 字段位置对齐**
  - **位置 / 组件**：右侧「属性」页全部组件（本轮 23 个全中招）。
  - **Amis 实测**：22 个已测平铺组件（以及 CRUD 内部）在「属性」页有 `状态` 分组，标签含 `可见`、`条件`（静态/表达式条件下拉）、`隐藏`、`禁用` 等（如 `input-text` 属性分组 `基本 / 状态 / 校验`）。
  - **Vamis 实测**：23 个组件「属性」页均无 `状态` 组，「可见 / 条件」不在属性页标签中；`隐藏`、`禁用`、`显隐表达式` 被放进「外观 → 状态」组。这直接导致 22 组件属性标签同名重合只有 96/360。
  - **落点建议**：`packages/vamis-editor/src/panel-metadata.ts` 的通用分组生成函数，将通用显隐/禁用字段按 Amis `状态` 组放进 `属性` tab body（`name` 用运行时真实字段 `visible` / `visibleOn` / `hidden` / `disabled` 等，保留 `SchemaControls` 已验证的 `visibleOn` / `hiddenOn` 联动），外观页只保留视觉样式字段；先核对 Vamis `NodeWrapper` / 运行时对 `visible` 与 `visibleOn` 的消费方式。
  - **验收标准**：23 个组件属性页均出现 `状态` 组（含 `可见`、`条件`）；真实点击 `可见` 开关或选择 `条件` 后，`schema` 对应字段更新且画布节点显隐同步变化；新增单测与 Playwright 实测通过，`pnpm typecheck` 0。

- [ ] **ED-P0-02 表单项通用「校验」分组与运行时支持的校验配置项**
  - **位置 / 组件**：`input-text`、`input-number`、`select`、`switch`、`checkbox`、`textarea`、`input-date`、`combo`、`input-table`、`input-file` 等全部表单项。
  - **Amis 实测**：12/12 个已核表单项「属性」页都有 `校验` 分组；展开标签含 `必填`、`接口校验`、`校验触发`（另有 `hidden`/`visible` 在状态组、`选项填充` 在基本组等）；`input-text` 基本组还有 `输入类型`、`计数器`、`AddOn` 等。
  - **Vamis 实测**：0/12 个表单项有 `校验` 组；`必填` 在 `基本` 组；无 `接口校验` / `校验触发` 字段；`基本` 组内含部分 Amis 未在该组平铺的字段（`描述说明`、`只读` 等）。
  - **落点建议**：`panel-metadata.ts` 新增 `validationGroup(type)`：只放 Vamis `Form` / `FormItem` 运行时真实消费的校验字段（先 grep 核对 `validateApi` / `validateTrigger` / `rules` / `required` 的运行时支持情况；未接的运行时校验能力先补运行时或列入运行时 TODO，不在面板摆假开关）。同步把 `基本` 组关键标签（如 `描述` vs `描述说明`、`标题提示` / `控件提示`）向 Amis 对齐。
  - **验收标准**：表单项「属性」页分组包含 `校验`；面板暴露的每个校验字段修改后写入 `schema` 对应键，并在表单提交/校验时产生实际运行时行为（有运行时测试佐证）。

- [ ] **ED-P0-03 接口字段使用 API 配置弹层（ApiControl）与 Form「使用场景 / 数据源」选择入口**
  - **位置 / 组件**：Page（`initApi`）、Form（`数据源` 组 `initApi`/`api`/`initAsyncApi`/`asyncApi`）、CRUD（接口字段）。
  - **Amis 实测**：Page 初始化接口输入框右侧有齿轮设置按钮，点开 API 配置弹层；Form 数据源分组首行有 `使用场景`（默认 `新增`）、第二行 `数据源`（默认 `API接口`）及下方接口配置区。
  - **Vamis 实测**：Page `初始化接口` 与 Form `初始化接口 / 保存接口 / …` 全是纯文本输入框（`placeholder="http://"`），右侧无齿轮配置入口，也无 `使用场景` / `数据源` 选择器。website 已将 `dsType`/`feat` 标为 Vamis 不消费的向导状态。
  - **落点建议**：优先复用 Vamis 已有的接口编辑控件（在 `packages/vamis/src/renderers` 查 `input-api` / `APIControl` 类渲染器是否已实现；没有则在编辑器内做一个 Vamis 原生 `Dialog` API 编辑弹层，支持 URL/method/headers/data/qs 编辑与字符串/对象 schema 互转），接入 `pagePanel` 和 `formPanelBody`；`使用场景` / `数据源` 如加，必须映射到真实 `initApi`/`api` 或明确作为面板内部状态并写清不伪造运行时字段。
  - **验收标准**：点击接口右侧配置按钮弹出编辑器弹层（`role="dialog"` 可见且不被面板裁剪），修改 URL 和 method 确认后 `schema` 的 `initApi`（或 `api`）写成合法值，画布组件按新接口配置工作；非法配置有提示且不破坏原值。

- [ ] **ED-P0-04 Page「组件静态数据」由 JSON 文本框升级为键值对编辑器**
  - **位置 / 组件**：Page → 属性 → 数据 → `组件静态数据`（`schema.data`）。
  - **Amis 实测**：右面板「组件静态数据」为键值对编辑区：未配置时显示 `<空>` 灰框与全宽 `+ 新增` 边框按钮，新增后出现 key/value 输入行与删除入口，即时写回 `schema.data`。
  - **Vamis 实测**：当前是 `type: 'json'` 归一成的 `textarea`（placeholder `{ "key": "value" }`），手填 JSON 不方便且非法 JSON 不入库时缺少键级引导。
  - **落点建议**：先查 Vamis 运行时已注册的 `input-kv` / `input-kvs` 渲染器是否可直接用于面板（`SchemaControls` 已支持嵌套 `SchemaRenderer`），用 `pipeIn`/`pipeOut` 在对象 `schema.data` 与控件值格式间转换；若现有 KV 控件不适合面板窄宽，则写编辑器内 `KeyValueMapControl` 风格的原生小组件并注册进面板渲染器表（参照 `event-editor` 注册方式）。
  - **验收标准**：点击 `+ 新增`、键入 key=`a`、value=`1` 后 `schema.data` 立即包含 `a`，画布内 `${a}` 可解析；删除该行后 `schema.data` 同步移除该键；撤销/重做一致。

- [ ] **ED-P0-05 选项 / 标签页 / 列 / 组合子项的可视化列表编辑与「新增」入口**
  - **位置 / 组件**：`select`（`options`）、`tabs`（`tabs`）、`table`/`crud`（`columns`）、`combo`/`input-table` 子表单或列配置、按钮组 `buttons`。
  - **Amis 实测**：`select` 属性页按钮有 `自定义选项`、`添加选项`、`批量添加`、`添加映射`（选项表格直接编辑 label/value）；`tabs` 属性页有 `选项卡` 列表与 `新增` 按钮；点选画布组件后子节点/列可单独点选编辑（Amis `input-table` 工具条会出现 `<名称>列`）。
  - **Vamis 实测**：`select` 属性页按钮只有分组标题（无 `添加选项` 等按钮），选项靠 `静态选项` 字段；`tabs` 无 `选项卡` 列表编辑，只有 `默认激活项` 文本框（实测输入 `a` 写 `defaultKey` 有效，但没法在面板里增删标签页标题）；`tabs`/`select` 画布子项点选编辑链路也需逐项核对。
  - **落点建议**：在 `panel-metadata.ts` 中为 `options` / `tabs` / `columns` 提供基于 Vamis `combo`（`multiple: true, draggable: true`）或 `input-table` 的面板 Schema（字段子表单包含 `label` / `value` / `title` 等简单键，不递归嵌套复杂 `body`），并在 `SchemaControls` 中确认这类控件渲染与 `pipeOut` 写回稳定；保留高级 JSON 编辑为次级入口。
  - **验收标准**：在 `select` 面板点新增并填入新选项，画布下拉框立刻出现该选项；在 `tabs` 面板新增一个标签标题，schema `tabs` 长度 +1 且画布新增可点击的 tab 页；在 `columns` 面板修改列标题后表头文字实时更新。

- [ ] **ED-P0-06 CRUD 属性区内嵌子页签与列级选中面板对齐**
  - **位置 / 组件**：`crud`（以及 `table` 选中列节点）。
  - **Amis 实测**：CRUD 右面板在 `属性` 位置为嵌套子页签 `常规 / 接口 / 外观 / 事件 / 其他`（`plugin/CRUD.tsx:1052+` `panelBodyCreator` 返回 `tabs`）；点击表格区域容易先选中列节点（工具条显示 `原子表格 / <ID>列`，右面板展示列级属性如 `对齐方式`、`固定位置`、`列宽`、`默认展示`），右键为 `选中<ID>列`；CRUD 本身命名/工具条标签为 `增删改查`，`table` 插件名为 `原子表格`。
  - **Vamis 实测**：CRUD 属性页是折叠分组 `常规 / 批量操作 / 接口 / 其他`（外层固定 `属性 / 外观 / 事件`）；`table` 插件名是 `表格`（选中后右键显示 `选中表格` 而非 `选中原子表格`）；`crud`/`table` 的 `columns` 列节点是否有完整独立可编辑列面板尚未对齐。
  - **落点建议**：`crudPanelBody` 返回值改为 `tabs` 结构（先验证 `VamisEditor.vue` 外层 `属性` 页与 `SchemaControls` 渲染嵌套 `tabs` 的布局样式，必要时给嵌套 tabs 加编辑器专用样式），将常规、接口、外观、事件、其他收进子页签；核对 `columns` 子项在插件里的识别与 `panelBody`，保证点击列表头区域能选中列并编辑列字段；`原子表格` 命名差异评估后与 Amis 对齐或在差异表注明。
  - **验收标准**：选中 CRUD 后属性区出现 5 个子页签并可切换，切换后修改字段写回同一节点 Schema；点击某列表头选中列节点且修改列宽/对齐实时更新画布列样式。

- [ ] **ED-P0-07 移动 iframe 内业务弹层（Dialog / Drawer / vamis-ui Sheet）portal 落入 iframe 文档**
  - **位置 / 组件**：移动预览（iframe）模式下，画布内组件 `actionType: 'dialog'` / `'drawer'` 或弹窗/抽屉渲染器弹出的浮层。
  - **Amis 实测**：`IFramePreview.tsx` 用 `react-frame-component` 在 iframe 文档内渲染整棵子树，`env.getModalContainer` 指向 iframe `body`，弹层被约束在手机壳内。
  - **Vamis 实测**：`EditorFrame.vue` 虽设置了 `env.getModalContainer` 指向 iframe body，但 `@maxid-open/vamis-ui` 的 `Dialog` / `Sheet`（reka-ui `DialogPortal`）默认 Teleport 到宿主 `document.body`，导致手机壳内打开弹窗时浮层/遮罩挂到主文档、脱离 375px 手机区域（website 差异表已记录，本轮抽屉也用同机制 Portal 到宿主 body——编辑器自身的抽屉挂宿主 body 是正确的，问题在于**画布内业务弹窗**）。
  - **落点建议**：让 `Dialog`/`Drawer`/`Sheet` 在编辑器 iframe 场景通过注入的 modal container（如 `provide`/`inject` 的 portal target 或 `env.getModalContainer` 统一通道）选择 Teleport 目标，避免改动编辑器壳层自身的弹窗挂载。
  - **验收标准**：移动预览手机壳内触发按钮打开 Dialog 与 Drawer，浮层 `getBoundingClientRect()` 完全落在 iframe 矩形内，遮罩只覆盖手机屏而不覆盖左侧物料/右侧属性面板。

---

## 5. P1 待办（工作区完整性与编辑效率）

- [ ] **ED-P1-01 左侧大纲升级为「视图结构」（组件大纲 / 弹窗列表 / 搜索 / 区域虚拟节点）**
  - **位置 / 组件**：左图标轨「大纲」入口与左侧内容面板。
  - **Amis 实测**：面板标题 `视图结构`，顶部 tabs `组件大纲`、`弹窗列表`，搜索框 placeholder `查询页面元素`；树含中文组件名和虚拟区域节点：`页面 / 内容区 / 表单 / 表单集合 / 文本框 / 操作区 / 边栏 / 工具栏`。
  - **Vamis 实测**：面板标题 `页面大纲`，无子 tabs、无搜索输入框；树文本为原始 `type` 字符串（`page Simple Form Page form 表单 input-text Name`），不显示虚拟区域节点（`SchemaTreeNav.vue` 渲染）。
  - **落点建议**：新建 `EditorOutline.vue`（或扩展左面板分支与 `tree.ts`）：用节点 `info.name`（插件中文名）而非 `schema.type` 作主标签、插入 `info.regions` 对应的虚拟区域节点、加搜索框按名称/type 过滤并保持祖先链、增加 `组件大纲 / 弹窗列表` tabs（弹窗列表先收集 `dialog` / `drawer` / `actionType: 'dialog'` 等节点，空时给空态提示）。
  - **验收标准**：左轨点大纲后标题为 `视图结构`，可切换 `组件大纲 / 弹窗列表`；搜索 `Name` 后树只保留匹配节点及祖先；点击虚拟「边栏」节点可选中父 Page 并高亮边栏区域；树标签显示中文名而非 `input-text`。

- [ ] **ED-P1-02 左图标轨补「全局变量」面板**
  - **位置 / 组件**：左图标轨（第 2 枚位置，位于「组件」与「大纲/视图结构」之间）。
  - **Amis 实测**：左轨有 4 枚图标（`renderersPane`、`global-varPane`、`outlinePane`、`codePane`）；点第 2 枚后左面板文本为 `全局变量 / 暂无 / 新增全局变量`（源码 `renderer/global-var-control/`）。
  - **Vamis 实测**：左轨只有 3 枚按钮（`组件`、`大纲`、底部 `源码`），无全局变量入口。
  - **落点建议**：在 `VamisEditor.vue` 左轨加 `全局变量` 按钮（用现有 SVG 图标库中对应变量/齿轮图标），面板列出全局变量项与 `新增全局变量` 按钮；绑定 Vamis 运行时真实支持的全局变量字段（先查 Vamis 对 Amis `variables` 或根 `data` 的支持方式，绑定真实生效字段）。
  - **验收标准**：左轨第 2 枚按钮可切换全局变量面板；新增变量并命名后写入根 Schema 对应字段，画布内通过 `${变量名}` 能取到值。

- [ ] **ED-P1-03 工具条补「上下文数据」按钮与数据查看弹窗（DataDebug）**
  - **位置 / 组件**：选中任意组件后的 `toolbarPopover` 第一个图标按钮。
  - **Amis 实测**：本轮 23/23 个组件工具条 `data-tooltip` 列表第一个都是 **`上下文数据`**（源码 `amis-editor-core/src/plugin/DataDebug.tsx`，`order: -1000`），点击打开当前节点上下文数据弹窗。
  - **Vamis 实测**：23/23 个组件工具条都没有 `上下文数据` 按钮；工具条首枚图标是「向前插入组件」（叶组件为前插/后插/删除/更多）。
  - **落点建议**：在 `BasicToolbarPlugin.buildEditorToolbar` 以 `order: -100` 加 `{ id: 'context-data', icon: ..., tooltip: '上下文数据' }`（复用 Amis 同源 bug/data SVG），点击打开只读 `Dialog` 展示当前节点数据域 JSON（通过 `manager` 或最近表单数据上下文获取，明确是数据查看而非可写表单）。
  - **验收标准**：选中 Form / 文本框 / 按钮等任意组件，工具条首枚按钮 `title` / tooltip 为 `上下文数据`；点击弹出 JSON 查看框，内容与当前组件上下文数据一致，关闭正常、无浏览器错误。

- [ ] **ED-P1-04 画布上方可点击祖先面包屑**
  - **位置 / 组件**：预览画布（stage）顶部区域。
  - **Amis 实测**：画布上方有一条独立可点击面包屑（截图 `amis-more-dropdown.png` 顶部 `页面 > 表单`，`y≈56`），点击层级项切换选中节点；组件内部 `RegionHLBox` / 工具条也有父级 tip（`HighlightBox.tsx:283-299` 有 `parent` / `current` / `child` 层级）。
  - **Vamis 实测**：画布上方无独立祖先面包屑行，顶部工具栏左侧 `Vamis 可视化编辑器 / 表单` 为纯文本；选中工具条内已有可点击父级按钮（只能跳一级父节点）。
  - **落点建议**：在 stage 顶部（或选中工具条左侧）增加完整祖先链（沿 `node.parent` 上溯生成 `name` 列表，`>` 分隔），点击任意祖先调 `manager.setActiveId(id)`。
  - **验收标准**：在 `Page > Form > input-text` 结构选中 input 时显示 `页面 > 表单 > 文本框`，点击「页面」选中根 Page 且右面板同步显示 Page 属性，点击「表单」选中 Form。

- [ ] **ED-P1-05 区域高亮蓝框与「区域名 + 一键清空」蓝色胶囊（RegionHLBox）**
  - **位置 / 组件**：多区域容器（Page、Form、Panel、Tab 页等）的区域框与区域标签。
  - **Amis 实测**：选中/悬停容器区域时出现 `.ae-Editor-rhlbox` 蓝色高亮框，内部带蓝底胶囊 `.region-tip`（`.region-text` 为 `内容区` / `表单集合` 等，后接 `|` 和 `clear-icon-btn` 按钮，`data-tooltip="点击清空当前区域"`，点击调 `manager.emptyRegion`）。截图 `s6-pair-custom.png`、`s6-amis-insert-drawer.png` 中清晰可见 `内容区` / `表单集合` 蓝标。
  - **Vamis 实测**：画布只有组件选中蓝框，没有区域高亮框、区域名蓝胶囊和胶囊上的一键清空按钮（清空区域只能靠右键菜单）。
  - **落点建议**：在画布叠加层或区域占位包装层按当前选中/悬停节点渲染区域高亮框与 `.vamis-editor-region-tip`（显示 `region.label` + 清空按钮），点击清空调用 `manager.emptyRegion(node.id, region.key)`（阻止事件冒泡以免触发选中切换）。
  - **验收标准**：选中 Page 时内容区/工具栏/边栏出现区域高亮与对应中文蓝标签；点击标签上的清空按钮后目标区域子项清空、Schema 对应数组变空、撤销后恢复。

- [ ] **ED-P1-06 「事件」页默认折叠为「添加事件」下拉与已添加事件条目**
  - **位置 / 组件**：右侧「事件」页（本轮已测得 20 个组件有事件页；`panel`/`flex`/`divider` 在脚本中未测得第三个 tab，需顺带核实这 3 类在 Amis 是否有 `事件` 页签）。
  - **Amis 实测**：事件页初始文本为 `添加事件 快去添加事件，让你的产品动起来吧`，按钮只有一个全宽 `添加事件`（源码 `event-control/index.tsx:1184-1205` 是 `type: 'dropdown-button', level: 'enhance', className: 'block w-full add-event-dropdown'`）；点击展开可添加事件下拉（已添加事件禁用并提示 `您已添加该事件`）；`button` 另有 `配置动作(旧版)` 入口或已添加的 `点击` 项，`image` 事件页已有 `添加事件 点击`。
  - **Vamis 实测**：事件页一进来就是完整平铺的内联编辑卡片（`事件动作 已配置 0 个事件 选择事件…` + 一排事件下拉/参数控件 + `添加事件` 按钮），首屏信息密度远高于 Amis 空态。
  - **落点建议**：`EventEditor.vue` 增加紧凑初始态：默认只渲染全宽 `添加事件` 下拉（`DropdownMenu` / `Select` 样式对齐下拉按钮）与简短引导文案，选中事件后写入 `onEvent` 并生成一条折叠的事件条目，点击条目再展开动作列表；核对 `panel`/`flex`/`divider` 在 Amis 的事件页签有无后统一 `panelBody` tabs。
  - **验收标准**：未配置事件时事件页可见全宽 `添加事件` 下拉与引导文案、无大片空表单；点开下拉选择 `点击` 后新增一条 `click` 事件记录并写进 `schema.onEvent`，已添加的 `click` 在下拉里禁用。

- [ ] **ED-P1-07 动作参数改为单动作弹窗编辑（对齐 action-config-dialog）**
  - **位置 / 组件**：`EventEditor.vue` 内每个动作的参数编辑区。
  - **Amis 实测 / 源码依据**：Amis `renderer/event-control/` 与 `action-config-dialog.tsx` 以弹窗承载动作配置（动作类型、执行目标组件选择器、按动作类型变化的参数表单、数据映射与通用配置），事件列表本身保持紧凑。
  - **Vamis 实测**：动作参数在面板内行内卡片直接堆叠（含 JSON 文本域），窄 280px 面板内长参数编辑体验拥挤（website 差异表已记录为有意增量，但用户要求持续对标，列入迭代）。
  - **落点建议**：事件条目下每个动作显示为摘要行（动作名称 + 目标 + 编辑/删除按钮），点击「添加动作 / 编辑」打开 `@maxid-open/vamis-ui` `Dialog`，复用现有 18 种动作参数 Schema 在弹窗内渲染，「确定」一次性写回 `onEvent`，「取消」丢弃草稿。
  - **验收标准**：点击添加动作弹出对话框，选择 `setValue` / `ajax` 后参数项切换正确，确定后 `schema.onEvent` 写入完整合法 action 且事件列表显示摘要；取消不改 Schema。

- [ ] **ED-P1-08 快速构建向导能真正按配置生成表单项 / 列结构**
  - **位置 / 组件**：Form / CRUD / `input-table` 的 `快速构建`（工具条锤子与右键「快速构建「…」」）。
  - **Amis 实测**：Form 快速构建工具条按钮为 `快速构建「表单」`，配合 `scaffoldForm` 多步/表单向导配置字段与结构后生成或重建 Form `body`（`reScaffold` 走 `ScaffoldModal`）。
  - **Vamis 实测**：`scaffoldFormForType`（`builtins.ts`）Form 表单只有 `标题 / 表单名称 / 提交按钮名称 / 展示模式 / 保存接口` 5 个字段，CRUD 只有 `标题 / 数据接口 / 每页条数`；现有回归确认「确认」只把 `title` 改掉并保留旧 `body`，不能通过向导定义或重建字段/列清单。
  - **落点建议**：扩展 `scaffoldFormForType` 的表单 Schema 加入 `combo`（`multiple: true`）编辑字段清单（表单项：类型/标签/字段名；CRUD 列：名称/标签），在 `pipeOut` 里把字段清单转成新的 `body` / `columns`（当用户未改字段清单时通过 `pipeIn` 从现有 Schema 回填，实现真正的 `canRebuild` 语义）。数据源 DSBuilder 可视化拖拽生成不做假界面，另列未接。
  - **验收标准**：右键「快速构建「表单」」打开弹窗，面板预填现有 3 个表单项；在弹窗里再加 1 项并修改标题确认后，新 Form 的 `title` 与 `body`（4 项）都更新；CRUD 同理能改 `columns`。

- [ ] **ED-P1-09 左侧「源码」由居中 Modal 改为左面板内嵌 Monaco 实时编辑**
  - **位置 / 组件**：左图标轨底部 `源码` 入口与左侧内容面板。
  - **Amis 实测**：点左轨第 4 枚代码图标后，左侧 260px 面板直接内嵌 Monaco（实测 `rect.w = 260, hasMonaco = true`），文本以 `源码` 开头并展示格式化 JSON，无全屏遮罩，改代码时可同时看右侧画布。
  - **Vamis 实测**：点左轨 `源码` 弹出居中 Modal（标题 `Schema 源码`、tabs `YAML / JSON`、按钮 `规范化为 IR / 完成 / 关闭`、宽 `max-w-5xl`、Monaco 存在），Modal 遮罩挡住画布，用户无法在编辑源码时观察画布联动。
  - **落点建议**：把 `sourceOpen` 分支改为左轨第 3/4 个面板模式（`leftPanel = 'source'`），在左内容面板（宽 260 或与面板同宽）内嵌现有 `EditorSourcePanel`（保留 YAML / JSON Tab、错误提示与合法解析后 `setSchema` 同步，「完成」切回「组件」面板，不再用 Modal 遮罩）。
  - **验收标准**：点左轨源码后无全屏遮罩、左侧面板内出现 `.monaco-editor`；键盘修改标题值后画布实时更新，输入非法 YAML/JSON 显示错误且画布保持上一份有效内容；点「组件」或「完成」回到物料面板。

- [ ] **ED-P1-10 系统物料排序与已注册运行时物料上架对齐 Amis 侧栏**
  - **位置 / 组件**：左侧「系统组件」页签各分组、以及「插入组件面板」抽屉（同源列表）。
  - **Amis 实测**：`布局容器` 顺序为 `Flex 布局, 分栏, 容器, 自由容器, 状态容器, 吸附容器, 悬浮容器, 折叠面板, 面板, 选项卡`；`数据容器` 为 `表格2.0, 表单, 服务Service, 增删改查`；`表单项` 前段为 `文本框, 多行文本框, 数字框, 下拉框, 级联选择器, 链式下拉框, 下拉按钮, 复选框, 单选框, 勾选框, 日期…`。
  - **Vamis 实测**：`布局容器` 为 `容器, 面板, 包裹, Flex 布局, 选项卡, 折叠面板`（首项不是 Flex 布局），`数据容器` 只有 `表单, 增删改查`（共 49 个物料）；而 Vamis 运行时源码已有 `Table2.vue`、表格、Service、单选/多选组等渲染器，部分未上架或顺序与 Amis 不一致。
  - **落点建议**：重排 `palette.ts` 的 `paletteGroups` 顺序向 Amis 同名分组看齐；逐个核对 `getRenderers()` 中已注册但未上架的 `type`（如 `table` / `table2` / `service` / `radios` / `checkboxes` / `input-radio` 等，以注册表实测为准），为确实可用的 type 增加 `PalettePlugin` 面板元数据后上架。未在运行时注册的类型一律不上架。
  - **验收标准**：分组内前若干项名称与顺序与 Amis 对应组一致；新上架的每个物料点击后 `schema` 新增的 `type` 在 `getRenderers()` 中有注册且画布成功渲染出对应组件 DOM，无「未知渲染器」或控制台报错。

- [ ] **ED-P1-11 插入抽屉 / 选择抽屉按目标区域过滤或 `preferTag` 优先排序与缩略预览**
  - **位置 / 组件**：`EditorInsertDrawer.vue`（插入组件面板）与 `EditorSubRendererPicker.vue`（选中组件插入到 / 更改组件类型）的候选列表。
  - **Amis 实测 / 源码依据**：`manager.showInsertPanel` 通过 `collectRenderers(region, id)` 收集目标区域可用物料；`InsertSubRendererPanel` 左侧按 `groupedInsertRenderers` 分组，卡片用 `<RendererThumb>` 渲染缩略预览（`item.previewSchema` 或 `scaffold`），并向 `操作区`（`preferTag: '按钮'`）等区域插入时与按钮/表单区域有不同的优先匹配。插入抽屉则复用 `RenderersPanel`（受区域与搜索过滤）。
  - **Vamis 实测**：两个抽屉目前都直接遍历 `manager.state.availableRenderers`（按 `activeNode` 上下文构建），不区分目标 `request.region` 的候选集与 `preferTag`（例如给 Form 的 `操作区` 打开抽屉，表单项组件仍全部排在按钮前面，首屏是 `布局容器` 而非按钮类）；卡片缩略框只放一个小图标而非预览。
  - **落点建议**：在 `manager` 增加按 `(targetId, region)` 计算候选物料的纯函数（先参考 `../amis/packages/amis-editor-core/src/manager.ts` `collectRenderers` 的 `preferTag` / `accept` 逻辑），抽屉用它代替直接使用全局 `availableRenderers`；`preferTag` 匹配 tags 的物料优先展示；缩略预览如需加强可用安全的静态骨架示意（不建议一次渲染上百个真实组件实例以免卡顿）。
  - **验收标准**：从 Form `操作区` 打开插入抽屉时，`按钮` 类物料排在前面（或 `preferTag` 匹配组置顶）；从 `表单集合` 打开时表单项物料靠前；候选集中不出现被区域 `accept` 拒绝的类型。

- [ ] **ED-P1-12 多选（Shift / Cmd 点选）链路与「取消多选」右键菜单实测打通**
  - **位置 / 组件**：画布节点点选与多选右键菜单。
  - **Amis 源码依据**：`BasicToolbar.tsx:305-329` `selections.length` 分支右键提供 `重复一份 / 取消多选 / 删除`，「取消多选」调 `store.setActiveId(id, region)` 收起多选。
  - **Vamis 实测 / 现状**：`builtins.ts` 有 `context.selections.length` 分支（标签已是 `重复一份 / 取消多选 / 删除`），但 `manager.state.selections` 当前如何被用户手势填充、`VamisEditor.vue` 是否支持 Shift/Cmd 多选点选未经验证，本轮所有点选只产生单选。
  - **落点建议**：核查 `VamisEditor.vue` `onCanvasClick` 与 `manager.setActiveId` 对 `selections` 的处理，补齐 Shift（连选同级）或 Cmd/Ctrl（加减选）多选手势并高亮多个选中框；保证右键非多选成员时行为合理。
  - **验收标准**：用真实鼠标 Shift/Cmd 点选两个节点后 `manager.state.selections` 长度为 2 且两个节点有高亮；右键显示「取消多选」，点击后多选清空、只剩单选或取消选中。

- [ ] **ED-P1-13 其余未核物料与容器组件的逐批真实点击审计（持续扩面）**
  - **位置 / 组件**：本轮 23 项之外、Vamis 侧栏或运行时已有的组件。例如：
    - 数据与列表类：`table2`（表格2.0）、`cards`（卡片）、`list`（列表）、`service`（服务）、`crud` 的 `mode: cards` 形态；
    - 其余表单项：`radios` / `input-radio`（单选）、`checkboxes`（复选框组）、`button-group-select`、`transfer` / `transfer-picker`、`tree-select` / `input-tree` / `nested-select`、`input-image` / `input-excel`、`input-rating`、`input-city`、`input-kv` / `input-kvs`、`color`（颜色）、`input-formula` / 公式编辑、`hidden`、`static` / 静态展示、`uuid`；
    - 功能与反馈：`alert`（提示）、`wizard`（向导多步骤切换）、`nav`（导航）、`button-group`（按钮组子按钮点选）、`dropdown-button`（下拉按钮子按钮）、`action`（动作按钮）、`tabs` 的不同 `tabsMode` 子区域、`collapse-group`（折叠面板组）。
  - **Amis 实测 / 现状**：本次只逐个真实点击了 23 个组件（见第 2 节总表），未覆盖上述全部侧栏组件；不能由「Page / Form 已对齐」推断其余组件已对齐。
  - **Vamis 现状**：未核组件的右面板分组、字段命名、工具条按钮、右键区域名、事件页签均无本轮双站实测结论。
  - **落点建议**：直接复用本轮脚本模板（`/tmp/run-amis-audit.mjs` 与 `/tmp/run-vamis-audit.mjs` 的独立 context + 真实鼠标/键盘 + 子菜单/更多菜单/实时编辑采集方式）固化进 `scripts/` 或测试辅助脚本，按「每批 6–8 个组件」跑双站审计；每批结果追加到本文件的「组件对照总表」，发现的通用缺口并入对应 P0/P1 条目，专属缺口单独编号。
  - **验收标准**：上面列出的每一类组件都有 Amis 与 Vamis 的真实点击审计记录（分组、标签、工具条按钮、右键菜单、至少 1 个字段真实回写测试、双站截图）与对应勾选结论；审计脚本本身可在本地一键重跑。

---

## 6. P2 待办（视觉细节、文案丰富度与高级扩展）

- [ ] **ED-P2-01 外观页区域级样式分组与 `themeCss` / 动画 / 自定义样式组**
  - **位置 / 组件**：右侧「外观」页（Page、Form、Panel、Table、Container、Tabs、Image 等）。
  - **Amis 实测**：Page 外观分组为 `基本样式 / 内容区样式 / 动画 / 自定义样式`（标签含 `状态`、`背景`、`进入动画`、`强调动画`、`悬浮动画`、`退出动画`）；Form 外观为 `布局 / Panel样式 / 标题区样式 / 内容区样式 / 表单项样式 / 操作区样式 / 自定义样式 / CSS 类名`；Panel 外观含 `标题区样式 / 内容区样式 / 底部区样式 / 动画 / CSS 类名`。
  - **Vamis 实测**：绝大多数组件外观页统一只有 `基本样式 / 状态`（部分组件多一个自定义组，如 `区域样式`、`分割线颜色`），字段统一为 `CSS 类名 / 宽度 / 高度 / 背景 / 文字颜色 / 隐藏 / 禁用 / 显隐表达式`，没有区域级 `*ClassName` / `themeCss` 分组与 `动画` 分组。
  - **落点建议**：在 `panel-metadata.ts` 的外观 builder 中按组件 `regions` / 已知区域（`titleControlClassName`、`bodyControlClassName`、`headerControlClassName` 等）生成分组，绑定运行时真实消费的 `*ClassName` 或 `themeCss` 子字段；动画项仅在运行时支持对应类名/字段时接入，不放假开关。
  - **验收标准**：Page/Form/Panel 外观分组名与上表 Amis 分组基本一致；在 `标题区样式` 修改背景色后 `themeCss` 或对应 className 字段写入 Schema，画布标题区立即变色。

- [ ] **ED-P2-02 物料 `description` 与 `docLink` 文案丰富度（替代「名称（type）」占位描述）**
  - **位置 / 组件**：左侧物料卡 `title` 提示、「更改组件类型」/「选中组件插入到」抽屉右侧卡片描述文本。
  - **Amis 实测**：卡片描述为完整多句功能说明，例如「文本框」为「文本输入框，支持普通文本、密码、URL、邮箱等多种内容输入」，并带蓝色 `详情` 链接（源码 `InsertSubRendererPanel` 的 `<Html html={item.description}>` 与 `item.docLink` 链接）。
  - **Vamis 实测**：`PalettePlugin` 的 `description` 统一拼成 `` `${item.label}（${item.type}）` ``（截图中显示 `容器（container）`、`面板（panel）`），没有多句说明也没有 `详情` 链接。
  - **落点建议**：把 Amis 各插件 `description` 中文原文整理进 `palette.ts` 的映射表（文本素材属 UI 说明文案，不复制主题/SCSS 代码），`PalettePlugin.description` 与 `PresetScaffoldPlugin` 优先用该文案；面板有 `docLink` 时在抽屉卡片渲染指向 Vamis 文档页的安全链接（新窗口打开，不拼 Amis 外站域名）。
  - **验收标准**：常用物料（至少前 40 个）描述不再是「名称（type）」而是与 Amis 语义一致的功能说明；有对应文档页的卡片出现可点击的 `详情` 链接且 URL 为本站文档路由。

- [ ] **ED-P2-03 插入组件面板（抽屉）内的物料排序与左侧系统面板一致**
  - **位置 / 组件**：右键 `插入组件` 打开的「插入组件面板」抽屉内分组卡片顺序。
  - **Amis 实测**：抽屉直接复用 `AvailableRenderersPanel`（`RenderersPanel`），首组 `布局容器` 顺序与左侧系统面板完全一致（首项 `Flex 布局`）。
  - **Vamis 实测**：`EditorInsertDrawer` 从 `manager.state.availableRenderers` 顺序渲染，首组 `布局容器` 顺序为 `容器 / 面板 / 包裹 / Flex 布局 / 选项卡…`（与 `paletteGroups` 声明顺序绑定），若 ED-P1-10 调整 `paletteGroups` 顺序需同步验证抽屉顺序。
  - **落点建议**：与 ED-P1-10 一并完成（物料注册顺序源自 `paletteGroups` 遍历顺序），或在 `EditorInsertDrawer` 分组内显式按左侧 `paletteGroups` 顺序排序。
  - **验收标准**：同一 schema 下，抽屉内每个分组的物料名称列表与顺序均等于左侧「系统组件」对应分组的名称列表与顺序。

- [ ] **ED-P2-04 Page 面板细节排布：区域展示标签位置、副标题初始行高与最小/最大宽度缩进**
  - **位置 / 组件**：Page「属性」页 `区域展示`、`副标题`、`最小宽度`、`最大宽度`。
  - **Amis 实测**：`区域展示` 标签与第 1 个复选框 `内容区` 在同一水平行（标签在左，复选框单列竖排在右）；`副标题`（`common.tsx:1353` 为 `type: 'textarea'`）初始约单行高（约 32px），非高多行框；`最小宽度 / 最大宽度` 在 `边栏宽度可调节` 下方作为子表单项呈现（Amis 输入框宽约 140px 靠右，子项略内缩）。
  - **Vamis 实测**：`区域展示` 复选框本身已是单列竖排（4 个 label `x` 全为 1400，`y` 依次 220/247/273/300），但 `区域展示` 标签独占一行位于复选框上方（标签与首项 `y` 不同行）；`副标题` 初始高度高于 Amis；`最小宽度` 行虽已是水平排布（label x=1316 w=84、input x=1400 同行），但未像 Amis 子表单项那样内缩。
  - **落点建议**：检查 `Checkboxes` 的 `FormItem` 布局类（为什么 `mode: 'horizontal'` 下 `regions` 标签换行，而普通输入框不换行——给 `regions` 显式 `mode: 'horizontal'` 或调整 `panel.css` 针对该字段的 flex 对齐）；给 `subTitle` 配置合适的行数/编辑器内最小高度覆盖（不改运行时全局 `textarea` 默认皮肤）；为边栏子项加可选缩进类。
  - **验收标准**：实测 `区域展示` 标签 `y` 与「内容区」复选框 `y` 差 ≤ 4px，4 个复选框仍单列；`副标题` 初始高度在 30–38px 之间且聚焦输入时正常编辑；子项视觉层级清晰。

- [ ] **ED-P2-05 多 tags 自定义物料跨组展示与抽屉 / 面板键盘交互细节**
  - **位置 / 组件**：自定义组件页签分组、两个抽屉的键盘/焦点行为。
  - **Amis 实测**：Amis `groupedRenderersByKeyword` 按 `tags` 分组时同一物料可出现在多个标签组下（demo `my-renderer` 同时出现在 `自定义` 组和 `表单项` 组，截图 `s6-pair-custom.png` 左栏可见两个组各有「自定义渲…」）；抽屉关闭按钮在右上（`.cxd-Drawer-close`，实测中心坐标约 `(398, 20)`），抽屉内非输入焦点下 Escape 行为依赖 Dialog 焦点归属。
  - **Vamis 实测**：`EditorInsertDrawer` / 左侧 `palette` 目前倾向按首个 tag 分组（避免重复 key 设计），多 tags 自定义物料只进一个组；抽屉 `SheetContent` 打开动画为 `duration-500`（比 Amis Drawer 默认过渡长，自动化连续点击需等待约 600ms）。
  - **落点建议**：左侧物料与插入抽屉分组统一按 `tags` 数组逐项归组（空 tags 归默认组），列表渲染 key 改为 `${group.title}:${item.id}`；评估将编辑器内两个业务抽屉的打开过渡缩短到 300ms 左右（只改编辑器抽屉 class，不改全局 `vamis-ui` 默认值）。
  - **验收标准**：tags 为 `['自定义', '表单项']` 的宿主插件在两个分组下都展示且各自可点击插入，无重复 key 警告；抽屉打开动画结束后盒模型稳定，键盘 Tab 焦点限制在抽屉内、Escape 在抽屉焦点下可正常关闭。

---

## 7. 有意保留差异（不列入待办，避免误判）

1. **Amis demo 的 `my-renderer` 自定义渲染器**：Amis 本地 8888 端口的「自定义组件」页签里的 `自定义 / 自定义渲染器` 与 `表单项 / 自定义渲染器` 来自 demo 工程注册的示例插件（`scaffold: { type: 'my-renderer', target: '233' }`）。Vamis 内核不硬编码该假组件；Vamis 自定义页签承接真实布局预设（14 项）和宿主通过 `plugins` 或 `registerEditorPlugin` 注册的自定义插件。
2. **编辑器壳层抽屉 Portal 挂载位置**：Vamis 的插入抽屉 / 选择抽屉 / 源码弹窗属于编辑器 UI（非手机画布内业务组件），挂到宿主 `document.body` 与 Amis Drawer 挂外层文档一致（问题只在画布内业务弹窗的挂载，见 ED-P0-07）。
3. **画布宽/高/角拖拽手柄与「自适应」按钮**：Amis 官方编辑器只提供左右面板宽度拖拽，Vamis 额外提供画布尺寸调整是增强功能（见 `website` 差异表），保留。
4. **`dsType` / `feat` 数据源向导状态字段**：Amis Form 插件内部用于驱动 DSBuilder 的临时状态，Vamis 运行时不消费；在 ED-P0-03 落地真实 API 编辑能力时，不为了凑面板标签伪造这两个字段进 Schema。
