# App 多页应用 · `app` 设计

> 状态：**进行中 85%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/app) · Amis：`/zh-CN/components/app`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

App 已补齐：`pages`/分组、schema/schemaApi/link、api 拉 pages、相对 url / 生成路径、`:param` 参数路由、hash 路由（`#/path` + hashchange/popstate）、redirect/rewrite、404/isDefaultPage、面包屑、brand/logo/slots、init/reload/setValue；2026-12-23 新增 core 3 + SDK 7 条测试与 Vamis 文档活示例 / Amis 注入运行时对照。余：Amis Layout/AsideNav 像素皮肤（自定义 shadcn 壳，差异表）、SVG logo、`themeCss` 全局、`keepPageHistory`（Amis 6.13 无字段）。

## 1. 边界与优先级（先读）

1. **路由**：`appRoutes`/`appMatchRoute` 匹配 hash `#/path` 与 pathname；`:param` 提取 params；无 hash 回退首页；显式未知 hash → isDefaultPage 或「页面不存在」。
2. **页面**：schema 内嵌 / schemaApi（post `_replace=1`，请求态 / 错态）/ rewrite（地址不变）/ redirect（更新 hash，外链 jumpTo）；link 外链 blank。
3. **远程 pages**：`api` 拉 `data.pages`，成功替换页面树；加载中保留本地；支持 replaceText/envOverwrite。
4. **导航**：appNav/appFlat 展平 pages，group 只作标题；visible false / 参数路由隐藏；icon IconMark；当前 active 按 matchedPath。
5. **面包屑 / 槽位**：AppBcn 默认显示；brand/logo/header/asideBefore/asideAfter/footer。
6. **事件 / 动作**：init、reload、setValue；scope 注册 + defineExpose。
7. **包边界**：无 `<style>`、无组件内 fetch（统一 requestApi）；app token。

### 边界用例

- 空 pages/分组/多页/缺 schema/link/visible false
- 默认页/404/当前 key 失效
- brand/logo/slots/窄屏/深色
- hash 路由/api/redirect/rewrite（未接）

### 优先级

1. 导航/页面；2. 默认/404；3. slots/brand；4. 路由/API。

## 2. 复杂度

- 等级：**L 重**（Amis 582 行；Vamis 95 行）；依赖 page/nav/service。
- 风险：页面切换/默认页/路由缺口。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| pages/分组 | 导航 | 已接（生成 /page-N；visible / 参数路由隐藏） |
| schema/schemaApi/link | 页面 | 已接；schemaApi 远程 + envOverwrite/replaceText |
| api 拉 pages | 远程页面树 | 已接（data.pages；加载 / 错误） |
| hash 路由 / :param | 路由 | 已接 #/path、hashchange/popstate、params 注入；文档预览多 App 隔离 |
| redirect / rewrite | 路由 | 已接；链防环；rewrite 地址不变 |
| isDefaultPage/404 | 默认 | 已接；无 hash 回退首页（差异表） |
| breadcrumb | 导航 | 已接 showBreadcrumb / showFullBreadcrumbPath / showBreadcrumbHomePath |
| icon / logo / slots | 外观 | icon IconMark；logo URL；slots 已接；SVG logo 未接 |
| init / reload / setValue | 事件动作 | 已接；scope 注册 + defineExpose |

## 4. 架构

- [`layout/App.vue`](../../../../packages/vamis/src/renderers/layout/App.vue)：nav/flat/current/slots。
- [`app.ts`](../../../../packages/vamis-core/src/utils/app.ts)：nav/flat/default/notfound/slots。
- [`SchemaRenderer`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：页面 schema。

## 5. 样式

- app 边框/侧栏/品牌/内容；token；无 `<style>`；窄屏/深色单独核。

## 6. 缺口

Amis Layout/AsideNav 像素皮肤（当前自定义 shadcn 壳）、SVG logo、`themeCss` 全局、深色 / 窄屏皮肤差；功能路由 / API 已收口。

## 7. 验收

- 路由 / 参数 / schemaApi / api / redirect / rewrite / 404 / 面包屑 / slots；SDK + 浏览器 Vamis 活示例与 Amis 注入运行时对照；未接 Layout 像素 / SVG logo 不误标。

### 验收清单（文档核对 + 实测：15 / 15）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page <type>` 桌面
- [x] `pnpm compare --page <type> --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

路由/API 单独立项；当前保持静态页面。

---

返回 [组件设计索引](../README.md)
