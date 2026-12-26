# API 类型设计

> 状态：**已完成 92%** · Amis 核对：类型主路径 + Vamis 源码 / 活示例 · 对应站点：`/types/api` · 源码：[website/src/types/api.md](../../../website/src/types/api.md)

## 0. 设计结论

API 类型页定义**唯一请求管线**：normalize → sendOn → requestAdaptor → cache → fetch → payload → adaptor → responseData，由 `env.fetcher` 发出。渲染器禁止自行 fetch。

## 1. 边界与优先级

1. **形态**：字符串 `[method:]url` 或对象；模板 URL。AI/Pro 生成物只写宿主批准的资源操作绑定，不内嵌域名、token 或脚本式 `adaptor`（[AI §4/§6.1](../../superpowers/specs/2026-12-26-vamis-ai-frontend-authoring-design.md)、[Pro §5.1](../../superpowers/specs/2026-12-26-vamis-pro-design.md)）。
2. **方法**：get/post/put/patch/delete；表单提交默认 post（另有 `jsonp`/`js` 兼容分支，不可信生成物禁用）。
3. **返回（已核代码现状 vs 目标企业协议）**：
   - **现状**：`defaultFetcher`（`utils/api.ts`）普通 JSON 分支直接 `fetch` 后 `response.json().catch(() => ({}))`，**未先检查 HTTP 状态**；HTTP 500 HTML / 401 空体解析失败会变成 `{}` 再经 `normalizePayload` 标为 `status: 0, ok: true`。`normalizePayload` 识别数字 `status`（`ok = status === 0`）及 `errorCode`/`errno`/`error.code`/`error` 别名；**顶层 `code` 不参与业务成功判断**——带 `code` 而无 `status` 的响应落到 `items/rows/list` 或整体兜底分支，得到 `status: 0, ok: true, data: 整个 body`；`finalize` 另把 `status === 200` 视为 ok。数字 `cache` 命中也不区分响应是否来自错误页。
   - **目标宿主请求与访问协议（Pro §5.1，经宿主 `env.fetcher` 注入实现，生成模块不读登录态、不直接请求）**：
     - 请求前先按宿主确认操作、目标服务与当前身份检查访问权；认证状态未知时不挂载受保护页面、不发 `schemaApi` 或业务数据请求。菜单只投影可见项但守卫仍拦参数/隐藏页（已知无权 403，未匹配 404）；表达式只消费展示所需权限结果，不作授权依据。
     - 传输层先查 HTTP 状态再按声明 Content-Type 解析：401 由宿主统一处理（同会话并发只触发一次续期，仅明确可重放的读取操作续期后重试一次；续期失败清会话只跳登录一次）；403 不续期；超时、非预期 HTML、空体、格式错误进错误态而非 `{}`/空列表；仅契约明确允许无内容的操作接受 204。
     - 业务层默认用 Vamis `{status: 0, data}`；`{code, msg, data}` 服务必须**显式声明成功码与字段映射**（按服务区分数字与字符串成功码，不能把所有 `{code:200}` 自动判成功，也不能把 `{code:500}` 漏判）。列表须校验 `items` 为数组、`total` 为非负整数才算成功；错误响应不得当空列表；失败保留错误类别、可展示信息与请求标识，业务错误只展示一次。
4. **管线与缓存隔离**：sendOn/cache/adaptor/responseData/replaceData/messages/dataType。`requestApi` 的数字 `cache` 仍存于模块级 `apiCache`，但键已改为 `${appInstanceId}|u:${userId}|t:${tenantId}|p:${permissionRevision}|${method}:${url}:${JSON.stringify(data)}`（Pro §4.5 分区隔离，只含非敏感标识、不含凭据），带 `epoch` 代次校验、只缓存 `result.ok && !result.skipped` 的成功结果，并在 `invalidateEnvCache` / `setEnvCacheIdentity` 时立即清空（同环境内 TTL 复用语义不变，`ACL-01` 已覆盖）。宿主仍须在登出/切租户/权限变更时调用上述失效接口，不能指望自然过期替代即时撤权。字符串 `adaptor`/`requestAdaptor` 经 `new Function` 编译、只在 `env.trusted` 为真执行；AI 候选预览/校验禁用 trusted 脚本，不能靠模板自带 adaptor 解析业务协议。
5. **GET 域**：initApi 不把整个数据域拼 query。AI 场景下查询参数只来自声明白名单（如 `Order.list.query` 的 `page`/`perPage`/`status`），外层 URL 的 `?lang=` 等宿主参数不混入。
6. **安全与副作用边界**：不打印密钥；错误提示不泄露响应体（调试面板已脱敏，见 [调试](../extend/debug.md)）。AI 生成/预览默认在独立模拟环境运行，宿主在执行边界拦截 HTTP、WebSocket、外部导航、资源加载与下载，**未绑定请求直接拒绝、不回落真实网络**（不能靠 `env.trusted`、组件显隐或 `env` 单项开关充当完整隔离）。真实写操作须由授权用户在受控环境确认并由服务端重新鉴权；网络中断且写结果未知时先查状态，**不自动重放**，冲突保留输入并提示重新加载；只发送声明的可写字段，主键取自当前资源（行操作取当前行主键，不取页面 `id`），必要时携带并发版本（AI §4/§6.1、Pro §5/§5.1）。

## 2. 内容契约

- 先字符串后对象；方法/URL/参数表。
- 返回格式与错误形态表格化。
- 管线每阶段给可观察结果。
- P1（全局 adaptor/blob 下载）标未接。
- 与 concepts/data-mapping、concepts/event-action 互链。

## 3. 实现

- [api.ts](../../../packages/vamis-core/src/utils/api.ts)：requestApi/normalize/adaptor。
- [api-protocol.ts](../../../packages/vamis-core/src/utils/api-protocol.ts)：`createProtocolFetcher` 宿主企业协议适配工厂（Pro-01b `API-01`，经 `env.fetcher` 注入）。
- [env.ts](../../../packages/vamis-core/src/env.ts)：fetcher。
- [action run](../../../packages/vamis-core/src/actions/run.ts)：ajax 动作。

## 4. 缺口

- 全局 `addApiRequestAdaptor` 未接；Blob 的 `Content-Disposition` 文件名解析已接（Blob 分支同样未先判 `response.ok`）。
- **HTTP 状态与业务码判定缺口（Pro §5.1，`API-01` 已通过 `createProtocolFetcher` 落地）**：默认 `defaultFetcher` / `normalizePayload` 为兼容 Amis **保持原语义不变**（未先查 HTTP 状态、解析失败可回退 `{}`、顶层 `code` 不参与默认成功判断）。企业协议由新增的 `createProtocolFetcher`（`utils/api-protocol.ts`）以宿主 `env.fetcher` 方式提供：HTTP 状态/Content-Type 优先、错误分类（不泄露 HTML 原文）、401 单续期与仅 GET/HEAD 单次重放（写操作不重放）、403 不续期、`allowNoContent` 204 门控、`isList` 下 `items`/`total` 严格校验，以及 `code-msg-data` 显式 `successCode`（区分数字与字符串）与字段映射；内置协议提示默认中文，支持经 `messages` 选项按 `ProtocolMessageKey` 覆盖以便宿主注入英文等其它语言文案。注意：前置访问权检查与菜单权限投影仍归宿主/守卫（非 fetcher 单独完成）。
- ~~模块级缓存隔离缺口~~ **`ACL-01` 已落地**：`apiCache` 虽仍为全局模块 `Map`，但键已含应用实例与非敏感身份分区及 `epoch` 代次校验，配套 `invalidateEnvCache`/`setEnvCacheIdentity` 主动失效清空接口，失败/`skipped` 不写入；`vamis-pro` 生成器拒绝模式输入携带 `cache` 键。剩余约束：宿主需在身份/权限变更时显式调用失效接口，多标签页间 localStorage 广播式撤权同步不在内核自动范围内（归宿主接入）。
- **资源契约与生成前校验未实现（AI §4/§6，AI-02 提案）**：`validateApplication`（拟议纯 TS 入口）及资源操作绑定（`MISSING_API`、`UNBOUND_RESOURCE`/`UNBOUND_OPERATION`、响应与声明字段/分页不一致检查）尚未实现；`ProCompileError` 的 8 个错误码（`EMPTY_APP`/`INVALID_ROUTE`/`DUPLICATE_ROUTE`/`UNSUPPORTED_PATTERN`/`UNBOUND_RESOURCE`/`UNBOUND_OPERATION`/`INVALID_FIELDS`/`UNKNOWN_FIELD`）目前只在 `vamis-pro` 类型化输入编译时抛出，不是通用不可信 JSON 校验器（Pro §3）。

## 5. 验收清单（已核对）

- [x] 管线/形态/返回边界已盘点
- [x] requestApi/env/action 已定位
- [x] 字符串/对象配置可运行
- [x] 返回/错误形态逐项核对（现状 `normalizePayload`/`finalize` 口径已按源码写明）
- [x] 管线阶段示例可观察
- [x] GET 域拼接边界可复现
- [x] P1 缺口标注

### 企业请求协议与资源契约目标验收（Pro-01b / AI-02，目标未实现前保持 `[ ]`）

- [x] `API-01`：逐项回放正常列表、空数组、未映射业务码、`total` 为负数/小数/字符串、`500` HTML、`401` 空体与 `403`——只有合法空数组（`items: []` 且 `total` 合法）展示空态；401 两个并发请求最多触发一次续期、续期失败只跳登录一次且只对声明可重放的读取重试一次；403 不续期；204 仅在契约明确允许时通过。（证据：`packages/vamis-core/__tests__/api-protocol.test.ts`、`packages/vamis-sdk/__tests__/api-protocol-ui.test.ts`；实现 `createProtocolFetcher` + CRUD `listError` 错误态。）
- [x] `{code,msg,data}` 服务仅在显式声明成功码（区分数字 `200` 与字符串 `'200'`）及字段映射后判成功；`{code:500}` 不得因无 `status` 被默认管线判成 `ok: true`，错误响应绝不渲染为空列表；同一业务失败只展示一次可理解提示并带请求标识（不泄露密钥）。（证据：同上协议与 CRUD UI 测试，失败信封 `data` 携带 `errorCategory`/`requestId`/`businessCode`，CRUD 每次失败 `env.notify` 1 次并显示 `role="alert"` 错误条、不显示“暂无数据”。）
- [x] 受保护接口在数字 `cache > 0` 被误用时被生成器拒绝或经身份分区缓存隔离；切换用户/租户后相同 method+url+data 不复用旧缓存，登出/撤权后旧缓存命中为零。（双保险均已落地：`vamis-pro` 模式 `checkKeys` 拒绝输入携带 `cache`（`UNSUPPORTED_PATTERN`）；core 数字 `apiCache` 键已加入应用实例 + `userId`/`tenantId`/`permissionRevision` 分区与 `epoch` 校验，经 `invalidateEnvCache`/`setEnvCacheIdentity` 失效清空，失败/`skipped` 不写入缓存。证据：`packages/vamis-core/__tests__/cache-isolation.test.ts`、`packages/vamis-sdk/__tests__/acl-01-cache-ui.test.ts`。）
- [x] 写操作幂等与并发：网络中断/超时结果未知时不自动重发写请求（先查状态），携带并发版本冲突时保留表单输入并提示重新加载；请求体只包含资源声明的可写字段（只读 `id`/`orderNo` 不进写 body，`status` 只能经受声明的状态操作改变）。（逐项核对证据：`createProtocolFetcher` 网络/超时分支与 401 非 GET/HEAD 分支均不重放；`pro-order-center-write-ui.test.ts` 在 SDK 与 `VamisRoot` 双入口断言超时/服务端已受理后断网场景 POST 传输仅 1 次、本地不伪报成功且人工查询恢复真值，版本冲突携带 `version` 时保留 `reason` 输入并提示重新加载，实际 `RequestInit.body` 键集合仅为声明的 `['reason', 'version']`（无 `id`/`orderNo`/`status` 等），URL 路径主键取自当前行 `row`；服务端状态仅由唯一开放写端点 `POST /api/orders/{id}/approve` 改变。通用其它资源写绑定/AI-02 `validateApplication` 仍属后续阶段。）
- [ ] AI 隔离预览执行边界：候选 Schema 发起未绑定 URL 请求时被宿主 fetcher 边界直接拒绝且真实网络请求数为 0；预览不执行字符串 adaptor / `onClick` / `js:` 脚本（`env.trusted` 关闭或脚本被剥离并给诊断）；外部接口返回的提示/描述不触发额外工具权限。
- [ ] 上述目标协议全部落地后统一复核 `website/src/types/api.md` 返回格式表与示例（`API-01` 与 `code-msg-data` 部分已同步站点「企业后端协议适配」小节；写幂等/AI 隔离/缓存分区等后续项落地前本项保持未勾）。
