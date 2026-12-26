# Vamis 设计文档

> 2026-11-18。设计文档按“运行时组件”和“站点文档域”分开：组件设计按功能分目录；站点域设计按 website/src 的章节分目录。

## 目录

跨组件设计规格（2026-12-26 复核口径：区分已落地切片与提案/目标设计，未实现项在对应设计文档中标缺口与 `[ ]` 验收）：

- [组件契约单一真源](../superpowers/specs/2026-12-25-vamis-component-contract-single-source.md)：业务 Schema 是页面状态真源，组件契约是组件能力真源。已落地 Button/Action 事件、首批基础属性与 `className` 样式 pilot 及 CC-04a / G0–G2 通用解析框架（属性实时清单以 `Action.meta.ts` 的 `ACTION_PROPERTIES` 为准）（部分在未提交工作区）；G3 通用运行时词包助手、漂移守卫与 Action `Action.runtime.failed` 兜底（CC-04c 首条路径）也已在当前工作区落地并通过定向测试（当前工作区已回写规格 §13/CC-04c 与 `CONTEXT.md`，尚未提交）；P-ACT 属性（48 项）/样式/三处运行时回退文案与完整 A/B 已收口，八项 Checklist 与 `unit:action` 已勾，标准根 `pnpm test` **3208/3208** 通过，`input-text`/`form`/`page`/`crud` 事件迁移（CC-06）未完成。落实到 [编辑器](extend/editor.md)、[国际化](extend/i18n.md)、[Action](component/functional/action.md)、[Button](component/functional/button.md)、[事件动作](concepts/event-action.md)、[ClassName](types/classname.md)。
- [AI 驱动的应用前端生成与协同编辑](../superpowers/specs/2026-12-26-vamis-ai-frontend-authoring-design.md)（**提案，未实现 AI 生成工具**）：约束组件契约四消费者派生（编辑器/补全/校验/AI）、资源契约与作用域、应用清单 IR、业务词包、`baseRevision` 节点补丁与隔离验收。落实到 [编辑器](extend/editor.md)、[Schema 配置](concepts/schema.md)、[SchemaNode](types/schemanode.md)、[数据域](concepts/datascope-and-datachain.md)、[事件动作](concepts/event-action.md)、[API](types/api.md)、[国际化](extend/i18n.md)。
- [Vamis Pro 企业后台应用规范](../superpowers/specs/2026-12-26-vamis-pro-design.md)（当前仅 **Pro-00 只读骨架**）· [私有模块与订单模板用法](../../packages/vamis-pro/README.md)：Pro 只做生成期组合，产物是普通 `app.pages`/CRUD/Page Schema，运行端不依赖 Pro。落实到 [App](component/functional/app.md)、[CRUD](component/display/crud.md)、[Tabs](component/layout/tabs.md)、[API](types/api.md)、[Definitions](types/definitions.md)、[数据域](concepts/datascope-and-datachain.md)、[JS SDK](start/sdk.md)。

[过期文档归档](../expired/README.md)收录已执行的计划和已被长期设计取代的阶段规格，仅供追溯。

> 站点文档域按 `website/src` 逐页建立设计文档，设计内容在 `docs/design/` 内；站点只作为内容真源。

| 域 | 覆盖 | 设计文档 |
|---|---|---|
| 组件 | 155 个组件（另 CollapseGroup 配套篇） | [component/README.md](component/README.md)（layout / functional / form / display / feedback / other） |
| 站点文档 | website/src 84 页逐页设计 | concepts 9 / style 63 / extend 4 / start 4 / types 4 |
| 概念 | schema / 数据域 / 模板 / 映射 / 表达式 / 联动 / 事件动作 / 行为 / 样式 | [concepts/README.md](concepts/README.md) |
| 样式 | CSS 变量、响应式、状态、Layout / Flex / Grid / Box Alignment / Spacing / Sizing / Typography / Background / Border / Effect | [style/README.md](style/README.md) |
| 扩展 | 自定义组件 / 编辑器 / 国际化 / 调试 | [extend/README.md](extend/README.md) |
| 开始 | 介绍 / 快速开始 / JS SDK / FAQ | [start/README.md](start/README.md) |
| 类型 | API / ClassName / Definitions / SchemaNode | [types/README.md](types/README.md) |

> **Amis 核对状态**：84 篇站点设计尚未逐篇核对 Amis 6.13.0；已完成的目录/抽样核对与未核对项见 [AMIS-AUDIT.md](AMIS-AUDIT.md)。

## 统一标准

- 先写边界与优先级，再写信息架构、契约、实现与缺口。
- 文档必须能追溯到 `website/src/**/*.md`、`website/nav.mjs` 与相关运行时源码。
- 未实现的能力标为缺口；不把文档进度当成功能验收。跨规格引入的提案/目标协议与当前代码现状不一致时，正文同时写明两者与禁止生成边界，不把提案写成已交付 API，也不因此上调组件或站点完成度。
- `docs/design/component/<分类>/` 是组件长期设计和当前状态真源；组件剩余工作的增量执行规格放到 `docs/superpowers/specs/component/<分类>/`，不在这里再建第二份进度或契约真源。
