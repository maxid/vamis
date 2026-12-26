# 数据域与数据链设计

> 状态：**进行中 90%** · Amis 核对：主路径 + Vamis 源码 / 活示例；D1 容器余项未齐 · 对应站点：`/concepts/datascope-and-datachain` · 源码：[website/src/concepts/datascope-and-datachain.md](../../../website/src/concepts/datascope-and-datachain.md)

## 0. 设计结论

本页定义**值从哪里来、写到哪里去**。核心边界是 Page/Form/Row 域的分层、`name` 路径读写、父子优先级与隔离；不是讲 Pinia 实现。

## 1. 边界与优先级

1. **域层级**：Page → Form → Row；每层独立 scope，子域读父域，父域不自动读子域。
2. **路径**：`a.b[0]` 统一按 path 读写；空 name 不写。
3. **优先级**：当前域优先，再向上；同层冲突按表单字段定义。
4. **隔离**：`isolateScope` 会截断父域查找；普通 `scope: self` 仍可读父域，但子域写值不反冒泡。
5. **响应**：值变化驱动模板/表达式/联动重算；避免循环写值。
6. **组件边界**：组件不得直接改父域；通过 fieldApi/scope。
7. **作用域解析与行操作主键（AI §4，AI-02 目标）**：生成/校验表达式前先建立页面、列表、行、表单、弹窗、事件 payload、动作输出与可引用目标（`componentId`/名称）的作用域链，再用现有公式 AST 解析路径（不用正则猜路径、不执行未知脚本）。**行操作的主键（如订单审核 `id`）必须来自当前行记录，不得误用同名页面参数**（如页面级 `id`）；`params`（路由参数）与 `query`（查询筛选）分域，`query` 不能覆盖主键、身份或权限。能静态证明缺失或类型不符时报错；依赖动态服务返回值不能静态证明时要求样本与场景验证（AI §4）。
8. **多页面实例与页签缓存下的 Scope/注册表隔离（Pro §4.5–4.6，Pro-03 目标，未验收）**：`ScopedContext` 的子上下文共享注册表，同一业务的多个并行页签可能包含相同 `componentId`。因此多页签保活不能只靠 `v-show` 隐藏页面：动作必须先定位页签实例再查页内组件，隐藏页不能响应当前页的 `reload`、轮询、键盘响应或非必要监听；跨页通知按资源标记失效、待激活再刷新。关页必须释放 Scope、Pinia 节点、注册项、浮层与事件订阅；批量关闭先收集全部脏页一次确认、取消则一个也不关；参考上限驻留实例（Pro 参考应用为 10 个）只淘汰非活动干净实例，禁止静默丢弃脏页。**未通过隔离测试不得开启页签保活**。另外缓存键与身份分区（应用+租户+用户+权限修订）的约束见 [App 设计](../component/functional/app.md)。

## 2. 内容契约

- 三层域图必须配一个可运行表单，展示“父值可见、子值不冒泡”。
- `name` 路径示例覆盖数组/对象/点路径。
- `data` / `value` / 默认值优先级要表格化。
- 明确 `setValue` / `getValue` / `reload` 属于 scoped API，不是全局变量。
- 反例：直接改 props.data、跨域写值、无限 watch。

## 3. 实现

- [formContext.ts](../../../packages/vamis/src/formContext.ts)：useData/useFieldValue/scope。
- [SchemaRenderer](../../../packages/vamis-core/src/SchemaRenderer.vue)：域创建/透传。
- [解析工具](../../../packages/vamis-core/src/utils)：路径读写。

## 4. 边界余项

- 子域写值不冒泡到 Page / Service；只有行宿主显式允许时才回写行记录。
- Combo 行 NestedFormScope / 子项 api / 跨页拖拽 / `lazyLoad` / Tabs 全量挂载 / unique 远程已接；不影响本页概念主路径完成状态。
- **AI 静态作用域检查未实现（AI §4，AI-02 提案）**：`validateApplication` 拟议的作用域链类型推导（行域主键 vs 页面参数、事件 payload 与动作输出引用、跨组件目标存在性）尚未实现；当前运行时按 Scope 链动态求值，写错作用域不一定会静态报错。
- **多页签实例隔离未验收（Pro §4.6，Pro-03）**：同一业务模板多页签共用 `componentId` 时的实例级寻址、后台页暂停轮询/键盘监听、跨页动作不串实例与关页资源回收尚未做多页签专项验收；在此之前 Pro 只支持单页切换与列表状态恢复（默认不启用多页签保活）。

## 5. 验收清单（文档核对：7 / 7）

- [x] 域层级/路径/优先级已盘点
- [x] formContext 与 SchemaRenderer 已定位
- [x] 三层域示例可复现
- [x] 路径读写/数组/点路径示例可复现
- [x] 隔离/不冒泡反例可复现
- [x] 与 linkage/event-action 的边界链接
- [x] 桌面/移动/深色可读

### 生成作用域与多实例隔离目标验收（AI-02 / Pro-03，未实现前保持 `[ ]`）

- [ ] 行作用域主键优先（AI §9.1 场景）：页面级数据另设不同 `id`，在订单 `B-02` 行点击「审核」时，`Order.approve` 的路径参数 `id` 解析为 `B-02`（只发一次 `POST /orders/B-02/approve`），绝不取页面 `id`；静态检查能指出把事件目标/字段路径写错作用域或类型不符的引用并给作者态 JSON Pointer 诊断。
- [ ] 多页签 `componentId` 重名隔离（Pro §7.2 门槛）：同一模板（含相同 `componentId`）开两个不同主键页签，对其中一个执行 `reload`/`setValue`/表单动作只影响目标页签实例，隐藏页不发起该动作请求也不响应键盘快捷键与当前页轮询。
- [ ] 多页签生命周期与资源基线：循环打开/关闭 50 次（含切换、批量取消关闭、超限淘汰、撤权、卸载）后，Scope 数、ScopedContext 注册项、Pinia 节点、全局事件监听与定时轮询数量回到同一起始页基线，迟到请求（含迟到错误通知）不回写已关闭或新激活页面。
