---
title: App 多页应用
outline: deep
---

# App 多页应用

::: info 实现进度 85% · 进行中
已补齐并自验（2026-12-23）：`pages` 分组 / 相对 `url` 拼父级 / 无 url 生成 `/page-N`；`schema` 内嵌、`schemaApi` 单页远程（默认 `post` + `_replace=1`、envOverwrite / replaceText、加载 / 失败态）、`api` 拉 `pages`（`data.pages`，加载后可路由）、`:id` 参数路由（`${params.id}`，菜单自动隐藏）、`redirect` / `rewrite`、hash 路由 `#/path`（`hashchange` / `popstate`）与无 hash 回退首页 / 未知 hash 或宿主未知 path 404 / `isDefaultPage`、`showBreadcrumb` / `showFullBreadcrumbPath` / `showBreadcrumbHomePath`、`brandName` / `logo` / 六个槽位（含侧栏品牌区与功能区）、`brandPlacement`、`init` 事件、`reload` / `setValue`（scope 注册 + defineExpose）。新增 core 3 + SDK 7 条。余：Amis Layout/AsideNav 像素皮肤（当前仍是既有 shadcn 壳，差异表）、`keepPageHistory`（Amis 6.13 App 无此字段，未接）、`themeCss`（全局）。
:::

用于实现多页应用，适合全屏模式；只做局部渲染请用 [Page](/components/page)。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **功能**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。默认吃满布局槽宽度。组装壳是 `div`，不用 `header` / `aside` / `section`。

`className` / `style` 打在宿主 `div.vamis-node`。

## 基本用法

类型定义为 `app`，通过 `pages` 定义页面，支持层级，支持内嵌 `schema`。数组第一层通常是分组（只配 `label` + `children`），真正的页面从第二层开始。带 `icon` 或可进入页面的父级会作为可展开子菜单；侧栏折叠后悬停该父级会在右侧弹出浮动子菜单。

点「编辑 Schema」可切 JSON。

```schema
type: app
brandName: 应用名称
pages:
  - label: 分组1
    children:
      - label: 页面A
        url: /pageA
        schema:
          type: page
          body: Page A
      - label: 页面B
        url: /pageB
        schema:
          type: page
          body: Page B
```

相对路径会拼父级：父级 `url` 为 `/parent`、子级为 `pageA` 时，命中路径是 `/parent/pageA`。以 `/` 打头则不拼接。

## 外链与隐藏页

`link` 配外部链接菜单。`visible: false` 的页面不出现在菜单里。`isDefaultPage` 只当 404，不是首页；首页取第一个带 `schema` 的叶子。

```yaml
type: app
brandName: 外链示例
pages:
  - label: 文档
    link: https://github.com/maxid/vamis
  - label: 隐藏页
    visible: false
    schema:
      type: page
      body: 不在菜单里
  - label: 404
    isDefaultPage: true
    schema:
      type: page
      body: 页面不存在
```

## 顶栏与页脚

`header` / `asideHeader` / `asideBefore` / `asideAfter` / `asideFooter` / `footer` 是普通 schema 槽。`asideHeader` 是侧栏菜单上方的功能区，与品牌区分开。`asideFooter` 是侧栏菜单下方的功能区。

| 分区 | 落点 |
| --- | --- |
| 顶栏 | 默认品牌（Logo / 系统名）和 `header`：搜索、通知、主题、账号。 |
| 侧栏品牌区 | 仅 `brandPlacement: aside` 时出现，只放 Logo / 系统名。桌面侧栏铺满壳高度，顶栏、主区和页脚在右侧。 |
| 侧栏功能区（上） | `asideHeader`：工作区切换等，排在菜单上方，不进品牌区。 |
| 侧栏菜单区 | `pages`，以及夹在菜单前后的 `asideBefore` / `asideAfter`。 |
| 侧栏功能区（下） | `asideFooter`。Pro 默认不输出这一槽，`showAsideFooter: true` 才写入。 |
| 页头与面包屑 | `showBreadcrumb` 与当前页标题、页面操作。`breadcrumbPlacement: header` 时面包屑进顶栏。 |
| 主内容区 | 当前页 Schema。 |
| 页脚 | `footer`。默认左右居中。 |
| 折叠与抽屉 | `collapsibleSidebar`。默认折叠钮在侧栏边缘；面包屑进顶栏时，折叠钮改挂顶栏。 |

```schema
{
  "type": "app",
  "brandName": "带页脚",
  "footer": {
    "type": "tpl",
    "tpl": "页脚文案"
  },
  "pages": [
    {
      "label": "首页",
      "schema": {
        "type": "page",
        "body": "主内容"
      }
    }
  ]
}
```

远程 `api` 拉 `pages`、`schemaApi` 拉单页、`redirect` / `rewrite` 对照不跑：

```yaml
type: app
api: /api/pages
pages:
  - label: 远程页
    schemaApi: /api/pageA
  - label: 跳转
    url: /old
    redirect: /pageA
```

## 路由与远程页面

- **hash 路由**：点击菜单（或 `link` 之外的页面）走 `env.updateLocation('#/pageB')`，浏览器地址栏变 `#/pageB`；监听 `hashchange` / `popstate`，刷新 / 直接打开带 hash 的地址会进入对应页面。无 hash 且未接宿主路由时优先按当前 pathname 匹配，否则回到首个页面；显式 hash 或宿主 history path 未匹配且无 `isDefaultPage` 显示「页面不存在」，有 `isDefaultPage` 时显示自定义 404。
- **参数路由**：`url: '/user/:id'`（含嵌套相对路径）匹配后向页面 schema 注入 `params: { id }`，可在页面 / 子组件中用 `${params.id}`；参数路由自动不出现在菜单（同 Amis `AppStore.navigations` 对含 `:` path 隐藏）。
- **redirect / rewrite**：`redirect: '/new'` 命中后更新地址到目标（保持 hash 路由；外链走 `env.jumpTo`）；`rewrite: '/real'` 命中后渲染目标页面，但地址保持不变（菜单高亮仍按原地址）。
- **远程页面**：`api` 响应 `json>data>pages`（兼容直接返回 `pages` 数组）替换页面树；`pages[].schemaApi` 拉单页 schema（默认 `post`，追加 `_replace=1`，对返回 schema 做 locale / 移动端 envOverwrite 与 replaceText），加载中显示占位，失败通知并显示错误。SDK / 自托管需在 `env.fetcher` 提供接口。
- **面包屑**：默认显示（`showBreadcrumb: false` 关闭），高度 30 / 行高 30 / 字号 12 / 底边 1px，按页面树生成祖先 + 当前页，`showBreadcrumbHomePath` 默认注入首页，`showFullBreadcrumbPath` 显示完整祖先路径；点击祖先 / 首页按路由跳转。
- **示例**（远程 / 参数 / 重定向用非活 YAML 表示，SDK 单测覆盖实际请求）：

```yaml
type: app
api: /api/pages
pages:
  - label: 用户
    children:
      - label: 用户详情
        url: user/:id
        visible: false
        schema:
          type: page
          body: 当前用户 ${params.id}
  - label: 旧地址
    url: /old
    redirect: /new
  - label: 新地址
    url: /new
    schemaApi:
      method: post
      url: /api/schema/page-new
  - label: 别名
    url: /alias
    rewrite: /new
```

## 属性说明

- `type` 请配置成 `app`
- `api` 页面配置接口，如果你想远程拉取页面配置请配置。返回配置路径 `json>data>pages`，具体格式请参考 `pages` 属性。
- `brandName` 应用名称。
- `logo` 支持图片地址，或者 svg。
- `className` css 类名。
- `header` 顶部区域。
- `asideHeader` 侧栏菜单上方的功能区，与品牌区分开。Vamis 扩展。
- `asideBefore` 页面菜单上前面区域。
- `asideAfter` 页面菜单下前面区域。
- `asideFooter` 侧栏功能区，排在菜单下方。Vamis 扩展。
- `brandPlacement` 品牌落点，`header`（默认）或 `aside`。`aside` 且布局不是 `top` 时，Logo 与系统名画在侧栏；桌面侧栏铺满壳高度，顶栏只占右侧列。窄屏仍是抽屉。Vamis 扩展。
- `breadcrumbPlacement` 面包屑落点，`main`（默认，内容区）或 `header`（顶栏）。写成 `header` 时，桌面侧栏折叠钮移到顶栏，用传统菜单折叠图标分隔品牌区和面包屑。窄屏仍用顶栏抽屉按钮。Vamis 扩展。
- `asideDark` 侧栏单独深色。默认 `false`。打开后只改侧栏底色和文字，不切换整页深色。Vamis 扩展。
- `footer` 页面。
- `pages` `Array<页面配置>`具体的页面配置。
  通常为数组，数组第一层为分组，一般只需要配置 label 集合，如果你不想分组，直接不配置，真正的页面请在第二层开始配置，即第一层的 children 中。带 `icon` 或页面内容的父级渲染为可展开子菜单；桌面侧栏折叠后，子菜单以浮动层打开。

  具体的页面配置也支持属性结构，每层有以下配置。

  - `label` 菜单名称。
  - `icon` 菜单图标，比如：fa fa-file.
  - `url` 页面路由路径，当路由命中该路径时，启用当前页面。当路径不是 `/` 打头时，会连接父级路径。比如：父级的路径为 `folder`，而此时配置 `pageA`, 那么当页面地址为 `/folder/pageA` 时才会命中此页面。当路径是 `/` 开头如： `/crud/list` 时，则不会拼接父级路径。另外还支持 `/crud/view/:id` 这类带参数的路由，页面中可以通过 `${params.id}` 取到此值。
  - `schema` 页面的配置，具体配置请前往 [Page 页面说明](./page)
  - `schemaApi` 如果想通过接口拉取，请配置。返回路径为 `json>data`。schema 和 schemaApi 只能二选一。
  - `link` 如果想配置个外部链接菜单，只需要配置 link 即可。
  - `redirect` 跳转，当命中当前页面时，跳转到目标页面。
  - `rewrite` 改成渲染其他路径的页面，这个方式页面地址不会发生修改。
  - `isDefaultPage` 当你需要自定义 404 页面的时候有用，不要出现多个这样的页面，因为只有第一个才会有用。
  - `visible` 有些页面可能不想出现在菜单中，可以配置成 `false`，另外带参数的路由无需配置，直接就是不可见的。
  - `bare` 设为 `true` 时该页面以**无壳方式**渲染：只输出当前页的 `schema` 内容，不显示侧栏菜单、`brandName`/`logo`/`header` 顶栏、面包屑和 `footer` 页脚。适合登录页、回调页、全屏详情等不需要后台外框的路由（Vamis 扩展能力，默认 `false` 时外壳与原来完全一致）。无壳页通常同时配置 `visible: false` 避免出现在菜单里；路由地址、`params`/`query` 参数以及表单未保存离开确认仍由 App 统一管理，切换回普通页面后外壳自动恢复。 内部 `@maxid-open/vamis-pro` 已提供 `createLoginShellTemplate`（居中卡片/左右分栏/全屏背景三种外观）`createCredentialSmsPanelTemplate`（参数化账号密码+短信面板）与 `createMultiStepPanelTemplate`（多步骤内存状态骨架）纯 JSON 模板组装函数，生成结果经序列化后可直接放入 `bare` 页的 `schema` 使用，运行页本身不需要依赖 Pro 包；`createProfilePageTemplate`、`createExceptionPageTemplate`（403/404/500）与 `createResultTemplate`（结果页）也可用于普通或 `bare` 路由页。
  - `className` 菜单类名。

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| type | `string` | `"app"` | 指定为 app 渲染器 |
| pages | `Array` | | 页面树。第一层多为分组 |
| pages[].label | `string` | | 菜单名称 |
| pages[].icon | `string` | | 菜单图标（IconMark / Font Awesome） |
| pages[].url | `string` | | 路由路径（hash `#/path` / pathname）；非 `/` 打头拼父级；支持 `/user/:id` 参数 |
| pages[].schema | Schema | | 内嵌页面，通常是 `type: page` |
| pages[].schemaApi | Api | | 远程拉页面（默认 `post` + `_replace=1`），与 schema 二选一；已接入 |
| pages[].link | `string` | | 外链菜单 |
| pages[].redirect | `string` | | 命中后跳转目标（hash 路由 / 外链 env.jumpTo）；已接入 |
| pages[].rewrite | `string` | | 渲染指定 path 的页面，地址不变；已接入 |
| pages[].isDefaultPage | `boolean` | | 自定义 404，只认第一个 |
| pages[].visible | `boolean` | | `false` 不出现在菜单 |
| pages[].bare | `boolean` | `false` | `true` 时只渲染该页 Schema、不渲染侧栏/顶栏/面包屑/页脚壳（路由位置与离开守卫仍由 App 持有） |
| brandName | `string` | | 应用名称 |
| logo | `string` | | 图片地址 |
| header | Schema | | 顶栏 |
| asideHeader | Schema | | 侧栏菜单上方的功能区，与品牌区分开。Vamis 扩展 |
| asideBefore | Schema | | 菜单上方 |
| asideAfter | Schema | | 菜单下方 |
| asideFooter | Schema | | 侧栏功能区，菜单下方。Vamis 扩展 |
| brandPlacement | `header` \| `aside` | `header` | 品牌落点；`aside` 且非 `top` 布局时放侧栏，桌面侧栏铺满壳高度。Vamis 扩展 |
| breadcrumbPlacement | `main` \| `header` | `main` | 面包屑落点。`header` 时进顶栏，桌面折叠钮也改挂顶栏。Vamis 扩展 |
| asideDark | `boolean` | `false` | 侧栏单独深色，不切换整页深色。Vamis 扩展 |
| footer | Schema | | 页脚。默认左右居中 |
| api | Api | | 远程拉 pages（`data.pages`），加载后替换页面树；已接入 |
| showBreadcrumb | `boolean` | `true` | 显示面包屑（AppBcn） |
| showFullBreadcrumbPath | `boolean` | `false` | 显示祖先完整路径 |
| showBreadcrumbHomePath | `boolean` | `true` | 面包屑首部注入首页 `/` |
| name / id | `string` | | 注册到 scope，供动作 reload / setValue 按目标查找 |
| className | `string` | | 打在宿主 `div.vamis-node` |

## 事件表

| 事件名称 | 事件参数 | 说明 |
|----------|----------|------|
| init | - | 组件实例插入 DOM 时派发；`prevented` 时跳过 api 初始化拉取 |

## 动作表

| 动作名称 | 动作配置 | 说明 |
|----------|----------|------|
| reload | - | 重新拉 api / schemaApi，可带额外数据 |
| setValue | `value: object` | 合并（replace 由内部参数决定）到 App 数据域，并刷新远程页面 |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 生成壳是 `div`，不用 landmark 标签；当前是既有 shadcn 壳（白底卡片 + 左侧 13rem 栏 + 顶部品牌行），与 Amis `Layout` / `AsideNav`（整页固定 header/aside、深色侧栏、折叠钮）不是像素克隆，已在验证规格差异表登记（本次聚焦路由 / api / schemaApi / redirect / rewrite 功能对齐）。
- **路由**：Amis App 依赖宿主 `env.isCurrentUrl` 的 pathname 匹配（hash 模式下由宿主转换）；本仓为可独立嵌入 / 文档预览，默认**读 hash `#/path`** 并优先于 pathname 匹配，同时兼容 pathname。无 hash、未接宿主路由且 pathname 不匹配时回退首个页面（Amis 会 NotFound）；显式未知 hash，或宿主 `env.location` / `watchRouteChange` 给出的未知 path，无 `isDefaultPage` 时显示「页面不存在」。文档 / Playground 预览宿主里多个 App 示例共用全局 hash，未匹配的示例回退自身首页，避免相互干扰。
- **`api` / `schemaApi`**：Amis `api` 走 `fetchInitData`（返回 `json.data.pages`），`schemaApi` 走 `fetchSchema` 默认 `post` + `_replace=1`；Vamis 复用 `requestApi`（同样默认 `post` + `_replace=1` 追加、应用 `replaceText` / envOverwrite），错误通知 + 本地占位；未写 `schema` 且无 `schemaApi` 的页面渲染空 / 404。`api` 初次加载期间若已有本地 `pages` 先保留本地，远程返回后替换。
- **`redirect` / `rewrite`**：Amis `env.jumpTo(redirect)` 整页跳转；Vamis hash 模式下用 `env.updateLocation('#目标', true)` 替换（外链仍 `env.jumpTo`）；rewrite 按 Amis `item.path === to` 精确找目标，渲染目标页面但地址不变、菜单按原命中路径高亮，目标不存在时显示页面不存在（Amis 保留上一个 schema 的边界行为更保守，Vamis 明确 404，记录差异）。重定向链最多 12 跳并防环。
- **`:param` / 面包屑**：Amis `env.isCurrentUrl` 不解析 `:id`（由宿主路由）；Vamis 内建 `appMatchPath` 匹配并注入 `{ params }`，页面 schema 可 `${params.id}`；参数路由自动隐藏菜单。面包屑 Embeds 默认 `showBreadcrumb: true`，高度 / 行高 30、字号 12、斜杠分隔符 `/`，API 同 Amis `showFullBreadcrumbPath` / `showBreadcrumbHomePath`（默认 true，首项 `首页`）；父级分组无 path 时跳过（同 Amis 只收集有 path 的祖先）。
- **图标**：Amis App 菜单 `icon` 用 `Icon`（Font Awesome / 内置）；Vamis 用 `IconMark` + `resolveIcon` 渲染（fa class / URL / SVG），无图标时不占位；`logo` 支持 URL / 路径，SVG 字符串暂未渲染（保留为文档差）。
- **事件 / 动作**：`init` 在挂载后派发，可由 `preventDefault` 跳过初始化拉取；`reload` / `setValue` 通过 scope 注册 + `defineExpose`，主路径可用；`keepPageHistory` Amis 6.13 App 源码无此字段（文档提到的历史栈未在 6.13 实现），不新增非 Amis 行为。
