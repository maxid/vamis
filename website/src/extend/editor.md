---
title: 可视化编辑器
---

# 可视化编辑器

::: warning 实现进度 70% · 进行中
插件协议与组件/大纲/画布/属性工作区已可用：物料 113 项 Amis 同源 SVG 与语义分组、`SchemaRenderer` 自驱的属性/外观/事件面板与常用字段元数据、KV 与列表编辑、事件动作设计器、基础「接口配置」齿轮弹层、跟随选中节点的工具条与右键菜单、区域插入/替换抽屉、移动 iframe 隔离与画布/面板拖拽改尺寸均已落地，源码也已改为左侧内嵌 Monaco（非按需弹窗）。但第二轮真实鼠标/键盘双站复核确认：画布设计态占位与选中/区域高亮模型、Page 区域显隐、API「高级设置」与 `remark` 弹窗、四类快速构建向导、拖拽视觉反馈与可视化样式构建器等形态/规则与 Amis 仍有系统差距，进度由 80% 回校准为 **70% 进行中**。明细见下文「与 Amis 的差异」与仓库 `docs/superpowers/plans/2026-12-25-vamis-editor-alignment-todo.md` 第 9 节。
:::

`@maxid-open/vamis-editor` 基于 Vamis 运行时提供可视化编辑器。它沿用 Amis Editor 的插件协议主路径，但实现使用 Vue 响应式状态，不依赖 React、MST 或 `amis-editor-core`。编辑器外壳使用可独立的 `@maxid-open/vamis-ui`，属性面板直接通过 Vamis `SchemaRenderer` 渲染表单项，与业务页面共用组件、数据宿主和校验行为。

本地执行 `pnpm dev`，打开 `/editor`。

## 使用

```bash
pnpm add @maxid-open/vamis-editor
```

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Editor, type SchemaObject } from '@maxid-open/vamis-editor'

const value = ref<SchemaObject>({
  type: 'page',
  title: '编辑示例',
  body: [{ type: 'input-text', name: 'name', label: '名称' }],
})
</script>

<template>
  <Editor :value="value" @change="value = $event" />
</template>
```

也可以使用对象 `v-model`：

```vue
<Editor v-model="value" />
```

为兼容早期 Vamis 骨架，`modelValue` 仍接受 YAML / JSON 字符串。字符串模式保留 IR 信封；对象模式的 `change` 始终返回不带编辑器内部字段的 Schema。

## 属性与事件

| 属性 | 类型 | 说明 |
|------|------|------|
| `value` | `SchemaObject` | 当前 Schema，配合 `@change` 使用 |
| `modelValue` | `SchemaObject \| string` | 对象或 YAML / JSON 字符串，支持 `v-model` |
| `preview` | `boolean` | 预览模式，隐藏编辑面板并关闭点选拖拽（当前预览会卸载顶栏并浮出「退出预览」按钮，退出后画布高度恢复有缺陷，见下文与 `ED-NP0-03` / `ED-NP2-01`），支持 `v-model:preview` |
| `autoFocus` | `boolean` | 默认选中根节点 |
| `isMobile` | `boolean` | 使用 375px 移动画布，支持 `v-model:isMobile` |
| `className` | `string` | 编辑器根节点附加类名 |
| `theme` | `string` | 传给画布的 Vamis 主题 |
| `schemaFilter` | `(schema, isPreview) => schema` | 画布渲染前过滤 Schema，可用于 API 代理 |
| `vamisEnv` | `Partial<RendererEnv>` | 传给 Vamis 画布的 env |
| `plugins` | `PluginRegistration[]` | 当前实例额外启用的插件，可附构造参数 |
| `disableBuiltinPlugin` | `boolean` | 禁用内置插件；保留 Amis 拼写 `disableBultinPlugin` |
| `disablePluginList` | `string[] \| (id, plugin) => boolean` | 按插件 ID 或回调禁用插件 |
| `isHiddenProps` | `(key) => boolean` | 输出和代码面板需要隐藏的属性 |
| `readonly` | `boolean` | 禁止结构、面板和源码修改 |
| `mini` | `boolean` | 只保留编辑画布；也可直接使用 `MiniEditor` |

编辑器操作会触发以下插件事件。`before*` 事件中调用 `event.preventDefault()` 或返回 `false` 可取消操作。

- 生命周期与选择：`onInit`、`onActive`、`onSelectionChange`、`onPreventClick`。
- 插入：`beforeInsert`、`afterInsert`。
- 面板更新：`beforeUpdate`、`afterUpdate`。
- 替换：`beforeReplace`、`afterReplace`。
- 移动：`beforeMove`、`afterMove`。
- 删除：`beforeDelete`、`afterDelete`。
- 节点信息：`beforeResolveEditorInfo`、`afterResolveEditorInfo`。
- 拖拽：`onDndAccept`。
- 构建扩展：`onBuildPanels`、`onBuildToolbars`、`onBuildContextMenus`。
- 快捷键：`onUndo`、`onRedo`、`onSave`、`onPreview` 可由宿主接管。

## 自定义插件

先注册 Vamis 渲染器，再用 `rendererName` 将编辑器插件关联到同一个 `type`。

```ts
import { registerRenderer } from '@maxid-open/vamis-core'
import MyRenderer from './MyRenderer.vue'

registerRenderer({
  type: 'my-renderer',
  name: 'my-renderer',
  component: MyRenderer,
})
```

```ts
import { BasePlugin } from '@maxid-open/vamis-editor'

export class MyRendererPlugin extends BasePlugin {
  rendererName = 'my-renderer'
  name = '自定义渲染器'
  description = '这是一个自定义渲染器'
  tags = ['自定义']
  icon = 'fa fa-user'

  previewSchema = {
    type: 'my-renderer',
    target: 'demo',
  }

  scaffold = {
    type: 'my-renderer',
    target: '233',
  }

  panelTitle = '自定义组件'
  panelBody = [
    {
      type: 'tabs',
      tabs: [
        {
          title: '常规',
          body: [
            {
              name: 'target',
              label: 'Target',
              type: 'input-text',
            },
          ],
        },
        {
          title: '事件',
          body: [{ type: 'event-editor', name: 'onEvent' }],
        },
      ],
    },
  ]
}
```

启用方式与 Amis 相同：全局注册会影响后续创建的所有编辑器，实例 `plugins` 只影响当前编辑器。

```ts
import { registerEditorPlugin } from '@maxid-open/vamis-editor'

registerEditorPlugin(MyRendererPlugin)
```

```vue
<Editor :value="value" :plugins="[MyRendererPlugin]" @change="value = $event" />
```

`registerEditorPlugin` 支持以静态 `id` 覆盖同 ID 插件，静态 `priority` 更大的定义生效；`unRegisterEditorPlugin(id)` 可注销全局插件。

## 节点与 Schema 的关联

编辑器内部为对象节点分配稳定的 `$$id`，画布 DOM 同时带有 `data-editor-id` 和 `data-editor-path`。点选、拖拽、面板更新都通过 `EditorManager` 定位并修改同一棵 Schema。

`$$id` 和 `__editorPath` 只存在于编辑态。`change`、对象 `v-model` 和 YAML / JSON 输出会移除这些内部字段，不会把它们写入业务 Schema。

与 Amis 的 React 实现不同，Vamis 不篡改组件原型或包裹 React VNode。容器区域由插件的 `regions` 声明和 Schema 路径共同定位。

## 容器区域

```ts
import { BasePlugin, type RegionConfig } from '@maxid-open/vamis-editor'

export class ContainerPlugin extends BasePlugin {
  rendererName = 'my-container'
  name = '自定义容器'
  description = '带内容区的容器'
  regions: RegionConfig[] = [
    {
      key: 'body',
      label: '内容区',
      accept: (json) => json.type !== 'my-container',
    },
  ]
}
```

- `key` 对应容器中的 Schema 集合字段，如 `body`、`columns`、`tabs`。
- `label` 用于区域操作名称。
- `accept` 可拒绝指定节点；全局 `onDndAccept` 还能统一拦截。
- 管理器清空区域方法为 `emptyRegion(id, region)`。`container` 类型节点的右键菜单在「插入组件」与「替换组件」之间提供「清空容器」（空 `body` 时禁用）；右键点击画布中的区域占位也会提供「清空」操作。工具条「更多」菜单与普通右键菜单保持一致。

## 组件物料与图标

左侧「系统组件」物料使用 Amis 插件同源内联 SVG（16×16 `currentColor`），按 Amis 同名五组与侧栏顺序排列：「布局容器（11）/ 数据容器（4）/ 表单项（48）/ 功能（17）/ 展示（33）」，共 **113 项**——包含 Amis 基础侧栏除 demo `my-renderer` 外的 **109 个物料类型**（如 `Flex 布局`、`分栏`、`自由容器`、`状态容器`、`吸附容器`、`悬浮容器`、`表格2.0`、`服务Service`、全部已注册表单项等），并在各组内保留 4 个 Vamis 补充物料（`wrapper`、`tree-select`、`breadcrumb`、`remark`）。Amis 前缀顺序与左侧一致，新上架物料的 `type` 均已注册运行时渲染器，点击插入后画布直接渲染组件 DOM，不会出现「未知渲染器」。`tpl` 文本归「展示」不归「布局容器」，`form` / `crud`（增删改查）归「数据容器」。

物料描述不再是「名称（type）」占位：113 项系统物料与自定义预设均带有与 Amis 插件语义一致的中文 `description` 功能说明，并配置了指向本站文档页（`/components/...` 已核对存在的路由）的 `docLink`；「更改组件类型 / 选中组件插入到」抽屉卡片渲染描述文本，并在有 `docLink` 时显示新窗口打开的「详情」链接（指向本站路由，不拼外部 Amis 域名）。注意 `ED-P2-02` 保留勾选仅对应这一窄口径（选择抽屉描述/详情链接），**不代表**左侧物料架帮助提示已对齐：Amis 物料卡 hover 时右侧显示 16×16 `editor-help` 问号，hover 问号弹出可交互富提示（标题/描述/详情链接，部分带实时预览，`RenderersPanel.tsx:215-258`），而 Vamis 物料卡目前只有原生 `title`（`ED-NP1-02`）。

支持分组折叠与搜索自动展开。搜索匹配名称、`description`、`scaffold.type`、Amis 插件 `searchKeywords` 以及节点 `label` 等关联词（补常用中英文同义词），支持空格分词：输入 `email` / `邮箱` / `密码` 会通过 `input-text` 插件的 `input-email` / `邮箱框` 等关键词关联到「文本框」。

「自定义组件」页签与 Amis 使用同一套分流规则：`isBaseComponent` 为真值的插件物料进「系统组件」，而 `isBaseComponent` 为 `false` **或未填写**的宿主插件进「自定义组件」（两边互斥）。该页签内置 14 个布局预设（`常见布局` 12 项：左右均分、1:2 布局、1:3 布局、上下布局、三栏均分、1:2:3 三栏、上中下、一拖二、左一右二、二拖一、左二右一、经典布局；`布局容器` 2 项：y 轴滚动容器、x 轴滚动容器），每个预设都是带真实嵌套子结构的 Schema 草稿，点击即可插入；同时展示宿主通过 `plugins` 或 `registerEditorPlugin` 注册的自定义插件。宿主物料按 `tags` 数组**跨组归组**：例如 `tags: ['自定义', '表单项']` 的插件同时出现在「自定义」和「表单项」两个分组中，两处卡片都可用鼠标点击插入；列表渲染 key 为 `${group.title}:${item.id}`，不会因跨组重复。Amis demo 站点里的 `my-renderer`「自定义渲染器」属于示例工程插件，编辑器内核不硬编码该假插件。物料 id 使用稳定的 `插件 id + 名称 + 类型 + 序号` 生成，重算物料列表不会触发整批重挂载。

### 左轨与左面板形态

- **左轨四图标**：Amis 左轨为四枚 48×48 纯 SVG 图标按钮（组件 `editor-renderer` / 全局变量 `global-var` / 视图结构 / 代码），纵向 pitch 60px、无中文小字，配自定义 tooltip（`data-tooltip`/`editor-tooltip`）。Vamis 当前四枚按钮均为「图标 + 10px 中文小字」并加原生 `title`；第 2 枚「全局变量」错用了链接链条图标 `url-plugin`（且开发态 Vite `import.meta.glob` 缓存未收录运行中新增的 56 个 SVG，重启 dev server 前会渲染空串），底部另用文本 `</>` 钉住「源码」按钮。对应 `ED-NP1-01`；左轨自定义黑色 tooltip 替代原生 `title` 另见 `ED-NP2-07`。
- **悬浮模式图钉**：Amis 左面板标题栏右侧的图钉按钮（`LeftPanels.tsx:34,54-58,122-139`）用于切换「悬浮模式」——点击后左面板变为 `position: fixed` 浮层脱离文档流、画布扩宽，仅保留 48px 占位轨（`_leftPanel.scss:18-53,244-249`）。Vamis 左面板头部目前只有标题文字，没有该图钉与悬浮模式（`ED-NP2-09`）。

## 配置面板

`panelBody` 是静态 Schema，`panelBodyCreator` 可根据当前节点和上下文动态生成面板。

```ts
panelBodyCreator = (context) => [
  {
    type: 'tabs',
    tabs: [
      {
        title: '常规',
        body: [
          { name: 'target', label: 'Target', type: 'input-text' },
          {
            name: 'disabled',
            label: '禁用',
            type: 'switch',
            visibleOn: `type === 'my-renderer'`,
          },
        ],
      },
    ],
  },
]
```

`context` 包含 `node`、`schema`、`info`、`path` / `schemaPath` 和当前 `selections`。面板支持文本、数字、多行、选择、开关、Tabs、分组和 `event-editor`；字段 `name` 可使用 `style.color` 这类路径。`type: 'json'` 字段会按 JSON 解析回写，格式不合法时保留上一个有效值。

插件还可以实现 `buildEditorPanel(context, panels)`，或通过编辑器的 `onBuildPanels` 统一增改面板。

### 面板元数据与 Form / CRUD 专用面板

面板字段来自组件 schema 元数据（`panelBodyForType`）与插件 `panelBody`，全部通过 `SchemaControls` + Vamis `SchemaRenderer` 自驱，没有另写一套原生 HTML 表单控件（`PropertyPanel.vue` 旧表单未在主面板启用）。113 个系统物料与 14 个自定义预设均有专属面板元数据；页面 Schema 中不在物料架上的类型（`input-email` / `input-password` / `input-url` 等）有隐藏物料架插件提供面板，未单列的注册类型走元数据回退并补通用「状态」组，不会落到「暂无配置」。

外层页签由插件 `panelBody` 顶层 `tabs` **动态驱动**（`panelTabTitles` 读取第一个 `type: 'tabs'` 的 `title` 列表，默认 `['属性', '外观', '事件']`）：大多数组件显示「属性 / 外观 / 事件」，**CRUD 直接显示外层五页签「常规 / 接口 / 外观 / 事件 / 其他」**，切换外层页签时若当前节点面板无该页签则回落到第一页。分组为整宽 31px 折叠条，内容使用横向表单标签、右侧对齐开关与原生输入/选择控件，样式集中在编辑器专用 `panel.css`。

- **实时回写**：字段变化经 `ValueHost.setValue` → `pipeOut` / JSON 解析 → `EditorManager.updateField` 立即写入当前节点并刷新画布；空值 / `NaN` 清理对应键，`style.width` 与 `themeCss.*.*` 等点路径经 `setByPathCopy` 写回嵌套对象。渲染副本上的 `pipeIn` / `pipeOut` 会移除避免二次执行（纯函数转换保留在字段 Map 中执行一次）。JSON 字段非法时不回写，空文本删除该字段；撤销 / 重做后面板随当前 schema 重算。
- **通用「状态」组（属性页）**：除 CRUD 外，所有组件「属性」页末尾均有「状态」分组，含 `可见`（`name: 'visible'`，`pipeIn` 将 `undefined` 显示为开启，`pipeOut` 开启写 `undefined` 删键、关闭写 `false`）、`条件`（`visibleOn` 表达式字符串），以及在运行时真实消费 `disabled` 的类型（表单项、`form`、`button`、`dropdown-button`、`collapse` 等）上的 `禁用` 开关。开关关闭「可见」或输入 `visibleOn = false` 立即让画布节点隐藏，清空后恢复。外观页只保留视觉样式字段，不再放旧的 `hidden` / `disabled` 状态组。CRUD 的「状态」组位于「其他」页签（与「数据映射」同页）。
- **表单项「校验」组（属性页）**：表单项类型（`input-text`、`input-number`、`select`、`switch`、`checkbox`、`textarea`、`input-date`、`combo`、`input-table`、`input-file` 等）在「属性」页都有「校验」分组：`必填`（`required`，从「基本」组移入且不重复；`switch` 因布尔值与 required 语义不适用而不放）、`接口校验`（`validateApi` 接口地址文本）、`值变化时校验`（`validateOnChange` 开关）。这些字段全部由 Form 运行时真实消费（开启 `必填` 后空值提交即出现表单校验错误，`validateApi` 与 `validateOnChange` 有运行时测试佐证）。Amis 的 `validateTrigger` 枚举字段 Vamis 运行时不消费，不摆假下拉，相关触发语义由 `validateOnChange` 承担。
- **接口 API 配置弹层（`api-config-control`，窄口径已接、未对齐 Amis）**：接口字段在文本框右侧提供齿轮按钮（`aria-label="配置接口"`），点击弹出 Vamis 原生 `Dialog`「接口配置」（`max-w-xl`，实测约 576px 宽、无页签），支持编辑 URL、原生 select `method`（仅 `get` / `post` / `put` / `delete`，缺运行时支持的 `patch`）与 `data` / `headers` / `qs` JSON 文本域。确认时若 method 为 `get` 且无附加 JSON 配置写回字符串 URL，否则直接写回新构造的 `{ url, method, ... }` 对象；JSON 非法时显示错误提示、弹窗不关闭且不破坏原值。已接入 Page `initApi`、Form `initApi` / `api` / `initAsyncApi` / `asyncApi`、CRUD `api` / `quickSaveApi` / `quickSaveItemApi`（CRUD 中标签为「数据拉取接口」）。

  当前已知缺陷与差距（`ED-P0-03` 因此由 `[x]` 回退 `[ ]`，细化待办 `ED-NP0-04`、`ED-NP0-05`）：
  1. **`qs` 是死键**：弹窗「URL参数 qs」写入 `api.qs`，而 Vamis 运行时只消费 `api.query`（`packages/vamis-core/src/utils/api.ts:471-475`），全文件不读 `api.qs`（Amis 弹窗也无 `qs` 字段）。
  2. **整体覆盖丢键**：确认时新建 `{ url, method, ... }` 整体替换原接口对象，会丢掉原对象中未在弹窗里编辑的 `sendOn`、`dataType`、`cache`、`headers` 扩展键、适配器与 `messages` 等字段（Amis 为合并写回）。
  3. **弹窗形态与字段未对齐 Amis「高级设置」**：Amis（`APIControl.tsx:501-958`）为 800px 宽「高级设置」弹窗，含线型三页签 **「接口设置 / HTTP配置 / 提示信息」**；「接口设置」页有 GET/POST/PUT/PATCH/DELETE 五档按钮组、`url`、`sendOn`（发送条件表达式）、`dataType`（JSON / FormData / Form 三档）、`silent`（静默请求）、`cache`（开关开启写 3000ms、可改毫秒数）、`responseType`（文件下载开关写 `'blob'`）、`replaceData`（数据替换）；「HTTP配置」页含 `headers`（对象映射）、`data`（支持 `"&": "$$"` 数据映射）、`requestAdaptor`、`responseData`、`adaptor`；「提示信息」页含 `messages.success` / `messages.failed`。
  4. **运行时矩阵边界**：`sendOn`、`dataType`、`cache`、`responseType`、`replaceData` 在 Vamis 运行时（含 Page `initApi`）均已消费；`requestAdaptor` / `adaptor` 字符串函数体仅在 `env.trusted === true` 时执行（`api.ts:68,85`）；而 `silent` 与 `messages` 目前只被 ajax / CRUD / Form 等动作消费，**Page `initApi` 尚未消费 `initApi.silent` 与 `initApi.messages`**（`Page.vue:274,297-310`），需在 `ED-NP0-05` 一并补齐 Page 消费，避免做出假开关。Amis 的 `dsType` / `feat` / DSBuilder 数据源向导属于插件临时状态，运行时不消费，不伪造进 Schema。

- **键值对编辑器（`kv-data-editor`）**：Page「属性 → 数据」的「组件静态数据」（`schema.data`）使用键值对编辑器，空时显示 `<空>` 灰框与全宽 `+ 新增` 按钮，每行提供键/值输入与 `×` 删除按钮。值即时写回 `schema.data`；内核 `SchemaRenderer` 对 `schema.data` 键值变化做了增量响应式合并（新增/修改键 merge 进子数据域、删除键置空，**不覆盖用户在表单里已手输的字段值**），所以键入 `key=a, value=1` 后画布 `${a}` 立即渲染 `1`，删除行后该键同步移除，撤销 / 重做一致。内部 `$$id` 等 `$` 开头键会被过滤，不会渲染成伪行或污染业务数据。
- **列表编辑（`list-items-editor`）**：为 `options`（`select`、`transfer`、`tree-select`、`nested-select`、`input-tree`、`button-group-select`、`list-select`）、`tabs`（`tabs` 字段）、`columns`（`table`、`crud`、`input-table`）与 `buttons`（`button-group`、`button-toolbar`、`dropdown-button`）提供面板内的增删、上移/下移与字段行内编辑（不递归嵌套复杂 `body`）。`options` 新增行改好 label/value 后画布下拉立即出现该选项；`tabs` 新增标签后 `schema.tabs` 长度 +1 且画布出现可点击的新 tab 页；修改 `columns` 列标题后画布表头文字实时更新。
- **列点选与列级面板**：点击画布表格/CRUD 表头 `<th>` 会选中对应列节点（`body.N.columns.M`），使用 `__table-column` 专用元数据（`TableColumnPlugin`）渲染列面板：`列名`（`label`）、`字段名`（`name`）、`列宽`（`width`，数字字符串如 `'210'` 自动补 `px`）、`对齐`（`align` 下拉）、`可排序`（`sortable`）、`固定列`（`fixed`）与外观 `className` 均实时写回并更新画布列样式。表格外层 `table` 组件名保持 Vamis「表格」（Amis 叫「原子表格」，功能等价，见差异表）。
- **Form**：属性页分组为「数据源 / 基本 / 提交设置 / 组合校验 / 高级 / 状态」（接口字段带上述窄口径齿轮弹层；Amis Form 面板首行「使用场景」`feat` 与第二行「数据源」选择器驱动的可视化配置未接，见「明确未接」与 `ED-NP1-04`）；外观页分组为「布局 / 基本样式 / Panel样式 / 标题区样式 / 内容区样式 / 表单项样式 / 操作区样式」。`persistData` 开关在面板侧转成非空字符串缓存键并删除关闭态的键，Form 缓存键支持运行时动态开启与关闭。
- **CRUD**：外层五页签为「常规 / 接口 / 外观 / 事件 / 其他」，页内按「常用设置 / 批量操作」「接口配置 / 拉取与分页」「列表 / 工具栏 / 基本样式」「事件动作」「状态 / 数据映射」折叠组组织（Amis CRUD 五页签内部为平铺字段与分隔线，分组组织差异见差异表）。`itemActions` 悬浮行操作在当前 Vamis CRUD 运行时未消费，不放进面板充当假配置。
- **外观 `themeCss` 与区域样式**：运行时保留 Amis 契约（组件有显式 `schema.id` 才注入 `themeCss` / `wrapperCustomStyle`）。编辑器画布在预览克隆体 `previewWidget` 上按节点 `path` 确定性补 `id: "u:ve-*"`（`ensurePreviewNodeIds`，**只改克隆体、不写回业务 Schema**），因此面板直接改 `themeCss` 就能实时生成类名和 `<style>` 并让画布区域变色。`Page.vue` 与 `Form.vue` 已补齐 `useCustomStyle` 映射（与 `Panel`、`Container`、`Tabs` 等一致）：
  - Page 外观：`基本样式`（含 `themeCss.baseControlClassName.background` 整体背景色）/ `标题栏样式`（`headerClassName`、`标题背景色` `themeCss.headerControlClassName.background`、`标题文字色` `themeCss.titleControlClassName.color`）/ `内容区样式`（`bodyClassName` + 内容背景色）/ `工具栏样式` / `边栏样式` / `自定义样式`（`css` JSON 对象字段，要求手写 `{"选择器": {"属性": "值"}}` 形式的 JSON 对象，经 `buildCssBlock` 编译为 `<style>`，非法 JSON 不入库）。注意运行时 `Page.vue:191` 的 `buildCssBlock(props.schema.css)`（`packages/vamis-core/src/style.ts:318`）只接受对象映射，**不接受标准 CSS 字符串**；Amis 自定义样式为内嵌 Monaco 的标准 CSS 代码编辑（`ae-SingleThemeCssCode`），改标准 CSS 编辑并补运行时字符串支持见 `ED-NP1-12`。
  - Form 外观：除 `*ClassName` 外提供 `themeCss.panelClassName.background`（Panel 背景色）、`标题背景色`、`标题文字色`（`themeCss.headerTitleControlClassName.color`）、`内容背景色`（`themeCss.bodyControlClassName.background`）、`表单项样式` 的 `标签文字色`（`themeCss.itemLabelClassName.color`）与 `操作区背景色`（`themeCss.actionsControlClassName.background`），对应默认态背景/文字规则均带必要权重压过皮肤底色。
  - Panel 外观：`基本样式`（整体背景色）、`标题区样式`（标题背景色、标题文字色）、`内容区样式`（内容背景色、内容文字色）、`底部区样式`（底部背景色）、`按钮区样式`；Container 支持 `themeCss.baseControlClassName.background`；Tabs 支持 `标题背景色`、`工具栏背景色`、`内容背景色`（对应 `titleControlClassName` / `toolbarControlClassName` / `contentControlClassName`）。
  - Page 面板的「区域展示」标签与「内容区」复选框同一行（单列竖排 4 项），「副标题」`textarea` 初始单行高约 32px，边栏最小/最大宽度输入框宽 140px 贴右并在「边栏宽度可调节」关闭时隐藏。
  - **与 Amis 可视化样式构建器的具体差距**：当前颜色字段为普通文本输入（已有的 `input-color` 渲染器也主要面向 hex/rgb 色值，不能预览 `var(--colors-brand-5)` 等主题变量、写回非主题变量格式）；Amis 使用色块触发器 `Theme-ColorPicker` 并写回 `themeCss.*["background:default"]`（末段键名含 `:default`），弹层含「主题颜色 / 自定义颜色 / 渐变 / 图片」四页签、主题色搜索与「常用颜色」预设（`ED-NP1-11`、`ED-NP2-10`）。此外外观状态切换及 `:default` / `:hover` / `:active` / `:focused` / `:disabled` 等 `themeCss` 状态后缀联动（`ED-NP1-13`）、标准 CSS Monaco 代码编辑与运行时支持（`ED-NP1-12`）、边框/圆角/边距结构化编辑器（对接现有 `formatStyle` 对象规则，`packages/vamis-core/src/custom-style.ts:190`，`ED-NP1-16`）均未接；`动画` 分组（进入/强调/悬浮/退出动画）也未接，不放假控件（见「明确未接」与验证规格 §9）。

  - **区域级外观组仍未整体对齐**：`ED-P2-01` 只证明区域分组名和默认背景/文字色能写回。Amis `theme:base` 在基本、内容区、标题栏、工具栏、边栏等每组统一提供「状态 / 边框 / 圆角 / 边距 / 背景 / 阴影」，标题栏另有文字扩展，并按 `regions` 显隐；Vamis 目前仍以 CSS 类名、宽高或颜色文本框为主。`ED-NP1-18` 要求用共享构建器复用上述子控件，补齐 `background:<状态>`、`boxShadow:<状态>` 与标题字体写回，并在 Page、Panel、Form 的真实区域上核对计算样式，防止只完成单个控件而整页仍不对标。

### 事件动作设计器

`event-editor` 通过 Vamis `SchemaRenderer` 渲染为 `EventEditor` 紧凑界面（选择器均落在组件自身 DOM 上）：

- 未配置事件时只显示全宽「添加事件」下拉按钮与引导文案「快去添加事件，让你的产品动起来吧」，不再首屏平铺大片空表单。点击展开可添加事件菜单（`click` / `change` / `focus` / `blur` / `mouseenter` / `mouseleave` / `enter`；表单补充 `submit` / `submitSucc` / `submitFail` / `inited` / `initApiFinished` / `asyncApiFinished`；CRUD 补充 `itemClick` / `rowClick` 等）。
- 选择事件后立即写入 `schema.onEvent.<event>`（默认 `{ actions: [] }`）并生成一条事件条目（新添加的事件默认展开，已有条目可折叠/展开）；已添加的事件在下拉中禁用不可重复添加。
- 每个事件条目支持防重（`debounce.wait`）与埋点（`track.id` / `track.name`）以及删除事件。动作列表显示紧凑摘要行（动作名称 + 参数摘要 + 编辑/删除/排序与「添加动作」），不再在窄面板内联堆叠所有参数输入框。
- 点击「添加动作」或「编辑」弹出单动作 `Dialog` 配置框：在弹窗内选择动作类型（如 `setValue`、`ajax`、`toast`、`dialog` 等 18 种运行时支持的动作）时参数表单随之切换，并支持公共执行条件（`expression`）与确认文案（`confirmText`）及 JSON 参数校验。「确定」一次性写回完整合法的 `onEvent` action，「取消」丢弃草稿不修改 Schema。

### 区域占位、区域胶囊与插入区域

本节区分「已落地且实测成立的事实」与「第二轮复核证伪的旧口径」。旧 TODO 中 `ED-D06`（Page 默认四区常显）、`ED-D09`（Form/Panel 空区域占位口径）、`ED-P1-05`（区域胶囊/高亮规则）已回退为未勾 `[ ]`；`ED-D07` 保留勾选但仅证灰占位色值（文字 `#b8babf`、底色 `rgba(10, 19, 37, 0.05)`、`1px dashed #ced0d3`、14px/21px），不证显隐时机、文案与尺寸。

**当前 Vamis 实际行为（与 Amis 有系统差距）**：

- **Page 占位非预览态无条件注入**：`VamisEditor.vue:154-156` 在非预览态无条件调用 `preparePageEditorRegions` 与 `injectRegionPlaceholders`；`preview.ts:74-86` 在 Schema 未声明 `regions` 时强写 `node.regions = ['body','toolbar','aside','header']` 四区，并为空 `toolbar` / `aside` 注入「工具栏」（约 23px 高灰条）与「边栏内容」（160px 宽灰条）占位。这些假占位不看容器是否选中而常驻 DOM，挤压正文宽度（实测默认 Form 页 Form 宽被假 aside 压缩至约 760px），因此旧表述「Page 默认显示标题栏、工具栏、边栏和内容区」不代表 Amis 对齐行为（`ED-NP0-01`）。
- **选中/hover 描边模型不同且有根节点误描边**：Vamis 直接在组件外层 `.vamis-node` wrapper 上叠加 Tailwind `ring`（`SchemaRenderer.vue:447-448`：选中 `ring-2 ring-primary ring-offset-1`，hover `ring-1 ring-primary/40` 为半透明实线，drop 拼接 `ring-2 ring-dashed ring-primary`，其中 `ring-dashed` 不是有效 Tailwind 类，实际渲染 `ring-2` 蓝环）。`dropPath = ref('')`（`VamisEditor.vue:86`）初值等于根节点 path，导致根节点恒为 `editorDrop` 常亮蓝环；未选中任何节点时 `selectedPath` 回退 `''`（`:134-136`）又把根 Page 判为 `editorSelected`。同时占位节点 `__editorPath` 写的是父容器 path（`preview.ts:51`），占位 wrapper 与父容器共享 `data-editor-path`，父容器选中时占位 wrapper 也被画上蓝环（`ED-NP0-02`）。
- **普通空容器与 Form/Panel 操作区**：普通空容器 `body`（container / tab / flex / collapse / panel）未选中时也由 `injectRegionPlaceholders` 常驻注入占位（Amis 这类区域同样因 `:first-child` CSS 未选中显示灰占位，两者方向一致，但 Vamis 文案与尺寸未对齐，例如空 flex 显示英文 `items` 窄条而非中文「子节点集合」，见 `ED-NP2-06`）。Form 当前虽声明 `actions` 区域、运行时 `Form.vue` / `Panel.vue` 也消费 `schema.actions`，但 Vamis 选中 Form 时仍显示默认提交按钮、不出现「操作区」灰占位（`ED-D09` 回退）；Panel 空 `actions` 两站都不显示。Tabs 的 toolbar 激活占位与 tabs 本体/虚拟 tab 点选规则也待核对（`ED-NP1-17`）。
- **区域高亮与胶囊规则相反**：选中多区域容器时 `EditorRegionHighlight.vue` 会为选中节点自身的全部 `regions` 及父容器同 key 区域无条件画出常亮 1px 蓝色外框 + 蓝底胶囊（`.vamis-editor-region-tip`，底色 `#2468f2`，文字为区域名 + `×` 清空按钮）；当区域下找不到对应子项时还会用整个 `ownerRoot` 兜底，导致「操作区」蓝框套住整个 Form（混入父区域/整 owner 大框，`ED-P1-05` 回退）。点击胶囊 `×` 调 `manager.emptyRegion(ownerId, regionKey)` 清空区域（不切换选中节点、可撤销）与叠加层 `pointer-events: none` 不挡子组件点选本身可用。

**Amis 6.13.0 的真实规则（源码依据）**：

- **选中/hover 独立 overlay**：Amis 用独立绝对定位层 `.ae-Editor-hlbox` 绘制高亮，不改组件 DOM 的 border/box-shadow（`Preview.tsx:743-774`、`HighlightBox.tsx:203-270`、`editor.scss:724-779`）：选中为 `2px solid rgb(32,93,217)` 加 `rgba(32,93,217,0.05)` 底色，hover 才是 `1px dashed rgba(32,93,217,0.75)` 虚线。Vamis 对应待办 `ED-NP0-02`。
- **容器激活才注入 dummy**：`ContainerWrapper.tsx:78-122` 仅在容器 `isActive`（或 `dropId` 命中）时给非 optional 的空区域塞入 dummy 节点，使原本不渲染的区域 DOM 临时挂载。Page 的 `toolbar` / `aside` 在未选中 Page 或选中其他组件时 DOM 根本不挂载（`renderers/Page.tsx:913,999,1044-1046` 结合 `regions` 判断），选中 Page 才临时出现，且不应为此篡改克隆体 `regions` 数组（`ED-NP0-01`）。
- **两类空占位的显隐边界**：空 `container.body` / `tab.body` / `flex.items` / `collapse.body` / `panel.body` 的 `<span class="ae-Region-placeholder">` 因 `:first-child` 规则在未选中时也常驻显示（`RegionWrapper.tsx:110-129`、`editor.scss:1335-1393`），Page `aside` / `body` 等 `needFillPlaceholder` 区域绝对定位铺满（`util.ts:1180-1201`）；而 Page `toolbar` / `aside` 与 Form 空 `actions` 依赖激活 dummy 挂载。Form 选中时 dummy 替换默认 submit 显示「操作区」灰块，取消选中恢复提交按钮（`ED-NP0-08`）。
- **区域高亮（rhlbox）命中才显示**：`.ae-Editor-rhlbox` 只在区域命中高亮条件（hoverRegion / activeRegion / dropRegion / insertRegion 或 `isOnlyChildRegion`）时带 `.is-highlight` 显示蓝色内框与区域标签胶囊；容器选中但 `activeRegion === ''` 时区域框与胶囊全部隐藏（`Preview.tsx:759`、`store/editor.ts:332-339,364-417`、`editor.scss:1477-1619`），对应 `ED-NP0-08`。

**插入方式与「区域展示」仍然成立的事实**：点击区域占位会选中父节点并把该区域设为当前插入目标区域；拖入组件到占位上会插入/移动到对应区域。多区域容器往指定区域插入有三种方式：右键「插入组件 → 区域名」在抽屉中选择物料；右键区域占位选「插入组件」；或先点击画布里的区域占位将其设为当前插入目标区域，再点击左侧物料架物料。Page「区域展示」复选框使用 `joinValues: false` 写入区域名数组：取消「内容区」立即隐藏正文且保留原 `body` 数据，重新勾选即恢复，撤销 / 重做同步恢复画布与复选状态；依赖数组的 `hiddenOn` 使用 `ARRAYINCLUDES`。

Page 其他条件联动：「控件提示」（`remark`）目前只是普通文本输入框（`builtins.ts:158-163`），无开关 + 设置弹窗；运行时 `packages/vamis-core/src/utils/remark.ts:103-117` 的 `remarkFilterContents` 只读嵌套 `rec.tooltip ?? rec.content`，注入 Amis 格式对象 `{ title, content }` 时平铺 `remark.title` 会丢失（浮层只剩正文，`icon`/`className`/`placement` 生效），对应 `ED-NP0-06`。表单项（如 `input-text`）面板缺少 `labelRemark`（标题提示）/ `remark`（控件提示）双行配置，且运行时 `FormItem.vue:302-311` 只渲染 `labelRemark`、不渲染 `schema.remark`（`ED-NP0-07`）。「边栏宽度可调节」关闭时隐藏「最小宽度」（160）和「最大宽度」（350），开启后显示并可键盘编辑写回 `asideMinWidth` / `asideMaxWidth`；「移动端」分组使用「下拉刷新」开关（`pullRefresh.disabled` 原生 `trueValue: false` / `falseValue: true` 映射），开启时才显示「下拉文案」（`pullRefresh.pullingText`）与「释放文案」（`pullRefresh.loosingText`）。右面板开关与「左/右」按钮组均右对齐（右缘误差 ≤2px，实测 0px）。

### 移动预览、预览切换与拖拽

- **移动画布与手机壳**：移动画布使用**同源 iframe** 渲染 Vamis（`EditorFrame` 内独立挂载子应用），复制宿主样式与主题类并监听主题变化；`env.mobileUI: true`、`env.getModalContainer` 指向 iframe 文档。iframe 内的点击、右键、拖拽与快捷键会转发回编辑器，画布选中态继续生效。手机壳默认外宽 395、高 812，10px `#222` 边框与 30px 圆角对齐 Amis 样式；但顶栏尺寸标签直接写状态值「395px × 812px」，实测内部 iframe 真实盒模型为 **375×792**（差 20px 壳边距，标签不代表真实视口尺寸），且手机上方缺少 Amis `MobileDevTool` 的机型下拉（如 iPhone SE）、缩放比例下拉与横竖屏切换工具条（`Editor.tsx:676-688`），对应 `ED-NP2-08`。
- **预览切换与退出高度缺陷**：Vamis 初始画布高约 748px；进入预览会卸载编辑外壳顶栏（`v-if="!isPreview"`）并浮出右上角「退出预览」按钮（`VamisEditor.vue:1295`），退出预览后 stage 重新挂载时 `stageViewportHeight` 已置 null 且 `ResizeObserver` 仍观察旧 DOM 未重绑（`VamisEditor.vue:451-466`），实测画布高度从 748px 塌缩到 **365.4px**（`ED-NP0-03`）。Amis 预览前后画布高约 897px，预览时隐藏左右面板与内部 `.ae-Header` 但**保留外层 48px 顶栏**，原「预览」按钮变为「编辑」原地切换（`Editor.tsx:658-715`、`examples/Editor.tsx:778-785`，`ED-NP2-01`）。
- **顶栏构成与面包屑**：Vamis 顶栏左侧把品牌名与当前选中节点名拼在一行，右侧多出撤销/重做、源码按钮与 PC px 尺寸文本，下方再重复一行祖先面包屑；Amis 顶栏左侧仅品牌标题（+ demo 链接），中间是 PC/手机两枚纯图标视图切换，右侧只有快捷键图标按钮与 72×32「预览」按钮（无撤销/重做、无源码按钮、PC 模式无尺寸文本），内部第二行 `.ae-Header` 仅 **23px** 高。Amis 的「快捷键」图标打开「当前可用快捷键」弹窗（`ShortcutKey.tsx:101-177`），Vamis 未接（顶栏减法与快捷键弹窗 `ED-NP2-02`）。Vamis 祖先面包屑本身可点击跳选各级祖先（`data-editor-breadcrumb`），但高度/实例 label 规则与同级兄弟节点下拉切换未对齐（`Breadcrumb.tsx:204-266`，`ED-NP2-03`）。
- **画布与面板改尺寸**：画布右侧 / 底部 / 右下角提供拖拽手柄改宽、高或宽高；工具条可「自适应」重置。左侧组件面板与右侧属性面板提供拖拽分隔条（右侧面板默认 280px、最小 260px、最大 600px），左右边缘各有垂直居中的收缩手柄（16×50）：左收起保留 48px 图标轨、右收起宽度为 0，收起后手柄移到边缘可再次点击展开恢复，点左轨图标也能展开左侧对应面板。
- **拖拽视觉反馈与左栏联动未对齐 Amis**：当前画布有节点拖动排序/插入能力，但缺少 Amis 的 3px 纯蓝插入指示线（`.ae-DragGhost.use-indicator`，`editor.scss:1684-1722`）和被拖原节点的虚框占位（`.ae-is-draging`），落点只有易与选中态混淆的 `ring`；画布内存在常驻自造 `⋮` 拖拽手柄（Amis 无手柄，仅选中节点 DOM `draggable=true`），拖拽过程中工具条未隐藏会遮挡目标（`ED-NP1-09`）。拖拽进行中 Amis 左栏强制切到「视图结构」（`store/editor.ts:493-497` `getLeftPanelKey`）并显示「可拖入以下区域固定拖入容器」与区域投放行、使用自定义 MIME 与 `effectAllowed="copy"`；Vamis 拖拽时左栏保持物料页、MIME/`effectAllowed` 规则不一致（`ED-NP1-10`）。
- **画布内业务弹层落入 iframe 文档**：编辑器通过 `ModalPortalTargetKey` 在 iframe 子应用上 `provide` 门户目标（iframe `body`），`@maxid-open/vamis-ui` 的 `DialogContent` / `DialogScrollContent` / `SheetContent` 的 `DialogPortal` 读取该注入目标（默认仍挂宿主 body，编辑器壳层自身抽屉/弹窗行为不变）。因此手机画布内按钮打开的 `actionType: 'dialog'` 与 `actionType: 'drawer'` 弹窗/抽屉及其遮罩都渲染在 iframe 文档内：实测弹层 `getBoundingClientRect()`（换算到宿主视口）完全落在 iframe 矩形内（宽 375、左缘与右缘贴合手机内容区），遮罩只覆盖 375px 手机屏、不盖住左侧物料架或右侧属性面板，宿主 `document.body` 下业务弹窗泄漏数为 0。
  - 配套的宿主指针豁免：reka 模态的 `useBodyScrollLock` 会把 `pointer-events: none` 写到全局宿主 `body`，导致 `<iframe>` 一并鼠标穿透；`EditorFrame` 通过 `iframe-body-lock` 监听 iframe `body` 的锁定状态，仅在 iframe 内模态锁 body 期间向宿主注入临时 `pointer-events: auto !important` 覆盖样式（iframe 内部 body 锁仍保留，手机屏内仍维持模态拦截），关闭弹层或退出移动预览后立即移除并恢复原内联样式。实测默认弹窗/抽屉点击内部关闭按钮正常关闭且宿主指针恢复，`closeOnEsc: true` 时按 Escape 也能正常关闭（Amis 与 Vamis 的 `closeOnEsc` 默认均为 false）。


## 脚手架

拖入组件时如需先收集配置，定义 `scaffoldForm`：

```ts
scaffoldForm = {
  title: '创建自定义组件',
  canRebuild: true,
  body: [
    { name: 'target', label: 'Target', type: 'input-text' },
  ],
  pipeOut: (value) => ({
    type: 'my-renderer',
    target: String(value.target || 'world'),
  }),
}
```

确认后才会插入节点。`canRebuild: true` 启用选中节点的「快速构建」（工具条锤子按钮 tooltip 为「快速构建「…」」，右键菜单也有「快速构建」项）；`canSkip: true` 表示点左侧物料直接插入、只在「快速构建」时打开该表单；`pipeIn` 在重新构建时把现有 Schema 转成表单值，`pipeOut` 把表单值转回目标 Schema。

内置 Form / CRUD / `input-table` 的快速构建入口与通用字段重建已可用：工具条锤子按钮与右键菜单入口文案与 Amis 一致，`Form` 弹窗含「表单项」列表编辑器（预填现有 `body` 各项的 `label` / `name`），CRUD 与 `input-table` 含「表格列」列表编辑器（预填现有 `columns` 各项）；可以在弹窗里新增一项并改标签/字段名、同时修改表单或列表标题，点「确认」后一次性重建 `body` 或 `columns`（例如 Form `body` 从 3 项变为 4 项且标题同步更新，未改动的项保留原有 `required` 等额外键）。`ED-P1-08` 保留勾选**仅限这一窄口径**（通用字段/列预填重建），不代表 Amis 的四类快速构建向导已对齐（对应待办）：

- Form「表单创建向导」（700px 横向表单，标题不叫「快速构建」，含「使用场景」radios、数据来源 DSBuilder 选择器、`apiControl` 接口控件、带字段类型下拉的「字段」表格与「操作」勾选，底部确认在左取消在右）未对齐，见 `ED-NP1-04`（`plugin/Form/Form.tsx:457-582`）。
- CRUD「增删改查快速开始-CRUD」（`apiControl` + 「格式校验并自动生成列配置」按钮、`__features` 启用功能多选与列配置）未对齐，见 `ED-NP1-05`（`plugin/CRUD.tsx:567-700`）。
- `crud2`（表格2.0）的 `stepsBody` 状态机与两步向导（第一步「数据配置」含 dsSelector/接口/字段/主键、第二步「功能配置」，支持跳过向导/上一步/下一步）未接，且当前 `crud2` 工具条缺快速构建入口，见 `ED-NP1-06`（`plugin/CRUD2/BaseCRUD.tsx:172-270`、`ScaffoldModal.tsx:51-68,141-167`）。
- 普通 `table`（原子表格）的「快速构建表格」入口与弹窗（`columns` 多行 combo，含字段名称/标题/类型三控件）未接，见 `ED-NP1-07`（`plugin/Table.tsx:101-167`）。

Amis 的 DSBuilder 可视化数据源拖拽建表单向导（`feat` / `dsType` 状态机）亦未接，不放假界面。

## 工具栏与右键菜单

```ts
buildEditorToolbar(context, toolbars) {
  toolbars.push({
    id: 'custom-action',
    label: '自定义操作',
    tooltip: '执行自定义操作',
    icon: 'toolbar/more-btn',
    onClick: () => console.log(context.schema),
  })
}

buildEditorContextMenu(context, menus) {
  menus.push({
    id: 'duplicate-custom',
    label: '重复一份',
    onSelect: () => context.node.info?.plugin.manager.duplicate(context.id),
  })
}
```

- **选中 `toolbarPopover`（工具条贴合与按钮序列已接，文案/tooltip/上下文弹窗未全对齐）**：工具条贴合选中节点上缘（上方不足时自动下翻），24px 高蓝色 Amis 同源 SVG 图标。首枚动作按钮为「上下文数据」（`order: -1000` 对齐 Amis `DataDebug`），点击打开标题为「上下文数据」的只读弹窗，关闭正常无报错。其余内置项：「向前插入组件」「向后插入组件」（打开左侧 500px「选中组件插入到」选择抽屉，按 `beforeId` 精确前/后插）、「快速构建」、「编辑」快速配置（有 `popOverBody` 的如 `tpl`，tooltip「编辑」）、「删除」和「更多」。「更多」单击直接打开与右键完全一致的菜单；带 icon 的自定义 `ToolbarItem` 直接显示在主工具条。`ED-D10` 保留勾选仅证明工具条贴合与插入/替换抽屉链路，不证 `tpl` 锚定 PopOver 与 label/child tip（见下与「快速配置」节）。
  - **上下文数据弹窗内容差距**：当前弹窗体是格式化 `<pre data-context-data-json>` 纯文本（512px 宽 Dialog，底部单个「关闭」按钮），首屏充斥 `__super` / `__prev` / `__changeReason` / `__scoped` 与 `[Circular]` 等内部元键噪声，业务字段被挤到后面；无数据链层级切换、无可折叠树。`ED-P1-03` 已因此回退为 `[ ]`，对应待办 `ED-NP1-03`。Amis（`DataDebug.tsx:35-111`）为 800px 弹窗，左侧 60px `.aeDataChain-aside` 列出「当前 / 上层 / 上2层 / 上3层」原型链层级，右侧为 `react-json-view` 语法高亮只读 JSON 树（`collapsed=2`，点击层级真实切换数据域，底部「确认/取消」仅关闭不写回）。
  - **工具条文字与 tooltip 差距**：Vamis 工具条标识/提示使用插件名而非当前节点实例 label（`node.label`），缺少 Amis `HighlightBox.tsx:283-305` 的父级 `parent.label` / 当前 `title` / 子级 `firstChild.label` 三段 tip（child tip 点击可下钻切换选中子节点），工具条位置也会遮挡上方文字（`ED-NP1-14`）；tooltip 用原生 `title`，而非 Amis `data-tooltip` 自定义黑色浮层（`HighlightBox.tsx:313-332`，`ED-NP2-07`）。
- **画布祖先面包屑**：工具横条下方、画布滚动区上方有一条可点击祖先面包屑（`data-editor-breadcrumb`，形如「页面 > 表单 > 文本框」，按钮带 `data-breadcrumb-node-id`），沿当前选中节点的父链展示祖先中文名，点击任意层级直接 `setActiveId` 跳选对应节点（例如点「页面」选中根 Page 并同步显示 Page 属性，点「表单」选中 Form），不是纯文本标签；但非 Amis 23px 实例标签规格，也缺同级兄弟节点下拉（`ED-NP2-03`）。
- **多选（Shift / Cmd）**：画布点选时按住 `Shift`（或 `Ctrl` / `Cmd`）点击多个节点会调 `toggleSelection` 填充 `manager.state.selections`（实测 Shift 点第二个节点后 `selections.length === 2`），多个选中节点同时显示虚线/高亮多选框（`.vamis-editor-multi-selected`）。多选状态下右键菜单切换为多选分支（`重复一份 / 取消多选 / 删除`），点击「取消多选」清空 `selections` 与高亮；普通单选点选会自动清理遗留多选状态。
- **右键菜单与剪贴板**：顺序与 Amis 对齐为「选中当前 / 选中层级 / 取消选中 → 向前、向后移动 → 重复一份 / 复制配置 / 剪切配置 / 粘贴配置 / 删除 → 撤销 / 重做 →（有子区域时）插入组件 /（`container` 时）清空容器 / 替换组件 / 快速构建（适用时）」，带分隔线、边界禁用和 30px 行高。无子区域的叶组件不渲染「插入组件」。右键非激活节点不先抢走选中。
  - **剪贴板核心语义一致**（实测复核通过）：两站都用编辑器内存私有字段 `clipboardData`（不写系统剪贴板）；「粘贴配置」无 region 时执行 `replaceChild` 原地替换目标节点（跨类型复制 input-text 到按钮上会把按钮替换为 input-text），「重复一份」在同数组紧邻原节点后插入副本并重生成 id，均正确。
  - **周边差异（`ED-NP1-15`）**：① 区域「粘贴」（`addChild` 作为子组件插入）与「粘贴配置」（替换节点）执行逻辑虽区分正确，但大纲（视图结构）右键统一传 `region=""` 只弹节点菜单，无法从大纲区域行触发「粘贴」，画布内也只能右键特定灰色区域占位框碰到区域菜单（Amis 大纲节点/区域右键可带 `data-node-region` 出「插入组件 / 清空 / 粘贴」，`Editor.tsx:480-521`、`BasicToolbar.tsx:336-368`）；② 复制/剪切成功后 Vamis 无 toast（Amis 有「配置项已复制 / 配置项已剪切」toast）；③ 空剪贴板时「粘贴配置」在 Vamis 点击后静默 return 无任何提示（Amis 源码有 `alert("剪切板内容为空")`），区域菜单「粘贴」Vamis 反而因空剪贴板置灰不可点（Amis 不禁用）；④ `paste-config` 禁用条件漏了 `!Array.isArray(parent)` 检查（`manager.ts:1633-1671`、`BasicToolbar.tsx:474-496`）。另外 Amis 在 `store.activeElement` 内联编辑焦点态右键不弹自定义菜单，Vamis 未做同款守卫。
  - **「选中层级」差距（`ED-NP2-05`）**：Vamis 当前按祖先链生成子菜单；Amis 用 `getElementsFromPoint`（`elementsFromPoint`）按指针命中点自上而下收集带 `data-editor-id` 的元素并以节点实例 `label` 展示子菜单（`BasicToolbar.tsx:256-278,383-401`）。
- **插入与替换抽屉**：右键「插入组件」在多区域容器下展开**区域名**子层（Page 为「内容区 / 边栏 / 工具栏」，Form 为「表单集合 / 操作区」），单区域容器点父项直接开抽屉；打开左侧宽 **417px** 的「插入组件面板」抽屉（含「系统组件 / 自定义组件」页签、搜索 `输入关键字查询组件`、3 列分组网格），点击物料立即插入目标区域且抽屉保持打开以便连续插入。
  - 候选集通过 `manager.getRenderersForRegion(targetId, regionKey)` 按目标区域 `accept` / `hiddenOn` 过滤（不污染全局 `state.availableRenderers`）并应用 `preferTag`：带 `preferTag` 的区域（如 Form「表单集合」`preferTag: '表单项'`、Form「操作区」`preferTag: '按钮'`）在抽屉顶部优先展示推荐组（「表单集合」首组为「表单项」，「操作区」顶部置顶「按钮」组且首项为「按钮」），其余非推荐组保持左侧分组顺序；**普通区域（如 Page「内容区」）抽屉的分组名、组顺序以及每个分组的物料名称列表和顺序与左侧「系统组件」面板完全一致**。
  - 「更改组件类型 / 选中组件插入到」选择抽屉（`EditorSubRendererPicker`，左缘 **500px**、搜索 `输入关键字可过滤组件`、左侧标签栏、右侧单列富卡片）也按目标区域候选与 `preferTag` 优先排序，卡片展示中文功能说明 `description` 与本站「详情」链接：右键「替换组件」打开时标题为「更改组件类型」，单击卡片选中并启用底部「替换」、双击卡片立即替换、「替换」成功后替换目标并关闭、「取消」仅关闭；工具条前/后插入打开「选中组件插入到 …」抽屉，选定卡片插入后抽屉关闭。
  - 抽屉交互与过渡：两个编辑器业务抽屉过渡时长为 **0.3s**（不再使用 500ms），打开动画结束后盒模型稳定（左缘 `x=0`、宽 417 / 500）；抽屉内连续按 Tab 焦点被限制在抽屉内部，焦点在抽屉输入框/按钮内按 Escape 可正常关闭抽屉；多 tags 物料在抽屉内跨 tag 分组展示且卡片 key 为 `${group.title}:${item.id}` 无重复 key 警告。两个抽屉与右键菜单请求互斥（编辑器壳层抽屉挂宿主 body 属预期，见差异表）。
- **区域占位右键**：右键点击画布中的区域占位（非具体子组件）显示「插入组件 / 清空 / 粘贴」三项，分别打开该区域插入抽屉、清空该区域（`emptyRegion`）和向该区域粘贴剪贴板内容；大纲区域行的「粘贴」入口可达性差异见上文 `ED-NP1-15`。
- **子菜单位置与悬停意图**：子菜单位置每次展开直接从触发项 DOM 矩形计算，不会位移到左上角 `(0, 0)`；支持右缘翻转与上下边界收防，鼠标切换兄弟子菜单带约 120ms 悬停意图延迟，指针进入当前子菜单立即取消待切换定时器。桌面画布与移动 iframe 都能打开菜单，iframe 坐标换算到宿主视口并防溢出。
- **快捷键**：支持 `Cmd/Ctrl+Z`、`Cmd/Ctrl+Shift+Z`、`Cmd/Ctrl+S`、`Cmd/Ctrl+P` 和 `Cmd/Ctrl+↑` / `Cmd/Ctrl+↓` 移动、`Delete` / `Backspace` 删除及 `Escape` 关闭菜单或抽屉；顶栏尚无「当前可用快捷键」查看弹窗（`ED-NP2-02`）。


## 快速配置

定义 `popOverBody` 或 `popOverBodyCreator` 后，选中工具条会出现「快速配置」铅笔图标按钮（`tpl` 已配置，按钮与 input-text 未配置，入口覆盖范围与位置与 Amis `BasicToolbar.tsx:175-186` 一致）。

```ts
popOverBody = [
  { name: 'target', label: 'Target', type: 'input-text' },
]
```

**弹层形态未对齐（`ED-NP1-08`）**：当前点击铅笔打开的是居中模态 `Dialog`（带标题、底部确认/取消按钮），`tpl` 的 `popOverBody` 也只是普通文本域。Amis 通过 `PopOverForm.tsx:27-88` 在选中框旁弹出**锚定非模态 `PopOver`**（`.ae-Editor-popOverForm`，无标题与底部按钮，`submitOnChange: true` 实时写回 `panelChangeValue`），且 `tpl` 的 `popOverBody` 提供富文本 `input-rich-text` 与 `wrapperComponent` 文字格式下拉（`plugin/Tpl.tsx:13-75,292-296`）。

## MiniEditor

`MiniEditor` 只保留画布，不显示左右面板，属性与事件和 `Editor` 相同。

```vue
<script setup lang="ts">
import { MiniEditor } from '@maxid-open/vamis-editor'
</script>

<template>
  <MiniEditor v-model="value" />
</template>
```

## 源码与失败态

点击左图标轨底部「源码」按钮或顶部「源码」入口，会切换到左侧面板模式 `leftPanel = 'source'`：在左侧内容面板内直接**内嵌按需加载的 Monaco 编辑器**（`.vamis-editor-embedded-source` 内 `.monaco-editor`，实测宽约 241px、高约 728px），**不再弹出居中 Modal、没有全屏遮罩**，改代码时可同时看到右侧画布实时变化，也不与右侧属性面板争抢。左侧面板顶部有「← 组件」返回按钮可切回物料面板，另有「规范化为 IR」入口。

源码面板提供 **YAML / JSON 两个 Tab**（Vamis 扩展，Amis 源码面板为纯 JSON Monaco、无页签）并实时同步（YAML 使用 1.2 Core Schema），支持「规范化为 IR」。粘贴或键入合法 JSON/YAML 后实时解析并同步到画布；解析失败时显示具体错误并保留画布与另一格式上一份有效 Schema，不会把半棵错误树交给运行时。对外输出会清理 `$$id`、`__editorPath` 等编辑态内部字段与预览占位节点（`__editorPlaceholder`）。

**作用域与入口差距（`ED-NP2-04`）**：Vamis 源码编辑的是**整棵根 Schema**——解析成功后执行 `manager.setSchema(parsed.root, true)` 整树替换，选中子组件时也不会切换到该节点的 JSON。Amis 源码面板（`plugin/Code.tsx:22-38`、`Panel/CodeEditorPanel.tsx:5-46`、`store/editor.ts:599-614`）的 `valueWithoutHiddenProps` 取 `JSONGetById(schema, activeId)`，只编辑**当前选中节点**并过滤 `isHiddenProps` 隐藏属性，粘贴/修改经 `patchSchema` 重生成 `id` 局部回写；且源码入口是左轨第 4 枚纯 SVG 图标（`代码`），在 `selections` 为多选（`selections.length` 非单节点）等规则下禁用/隐藏，Vamis 多选规则与「底部 `</>` 文本按钮 + 顶栏源码按钮」的双入口均不同。

## 与 Amis 的差异

| 差异 | Vamis | Amis 6.13.0 / 源码依据 |
|------|-------|------------------------|
| 编辑器外壳 | `@maxid-open/vamis-ui` 外壳，保留站点顶栏 / 示例选择器 / 源码入口；左右面板宽度默认 260 / 280，右侧 260–600 可拖 | `amis-editor-core/src/component/base/WidthDraggableBtn.tsx` 最小 260；右栏默认 280 / 最大 600 |
| 系统物料数量 | 系统物料 **113 项**：覆盖 Amis 基础侧栏除 demo `my-renderer` 外的 109 个物料类型并同序排列，另在组内保留 4 个 Vamis 补充物料（`wrapper` / `tree-select` / `breadcrumb` / `remark`）；自定义页签 14 个布局预设 + 宿主插件 | Amis 基础插件列表同五组 109 项；另有 demo 工程注入的 `my-renderer` 示例插件（Vamis 不硬编码） |
| 自定义物料多 tags | 左侧物料架、插入抽屉、选择抽屉均按 `tags` 数组逐项跨组展示，key 为 `组名:id`，各组卡片均可点击插入 | Amis `groupedRenderersByKeyword` 同样按 `tags` 跨组归组（demo 的 `my-renderer` 同现于「自定义」与「表单项」） |
| Form 数据源与 API 弹层 | Form 有「数据源」分组文本/接口字段，接口齿轮弹层为基础「接口配置」Dialog（URL + get/post/put/delete + data/headers/qs），存在 `qs` 死键、缺 `patch`、整体覆盖丢键（`ED-P0-03` 回退，`ED-NP0-04`/`05`）；DSBuilder `feat`/`dsType` 状态机未接 | Amis `plugin/Form/Form.tsx` 首行「使用场景」、第二行「数据源」选择器驱动 DSBuilder 可视化生成表单项与接口；接口弹窗走 `APIControl.tsx` 高级设置（Vamis 运行时不消费 `feat`/`dsType`） |
| CRUD 外层页签与内分组 | 外层页签由插件顶层 `tabs` 动态驱动，CRUD 直接为「常规 / 接口 / 外观 / 事件 / 其他」；页内组织为折叠组；「状态」组在「其他」页签 | `plugin/CRUD.tsx` `panelBodyCreator` 同样输出外层「常规 / 接口 / 外观 / 事件 / 其他」五页签，但页签内部为平铺字段 + `divider` 分隔线（无折叠组） |
| `panel` / `flex` / `divider` 事件页签 | Vamis 这三类保留「属性 / 外观 / 事件」三个外层页签，「事件」页承载真实 `event-editor`（`onEvent`） | Amis 这三类实测外层只有「属性 / 外观」两页签（Vamis 为统一事件入口保留第三页） |
| 表单项校验触发字段 | 提供「校验」组 `必填`（`required`）、`接口校验`（`validateApi`）、`值变化时校验`（`validateOnChange`），均写入真实 schema 键并触发运行时行为 | Amis 校验组另含 `validateTrigger` 下拉枚举；Vamis Form 运行时不消费 `validateTrigger`，以 `validateOnChange` 表达值变化触发 |
| `table` 命名 | 插件与右键显示「表格」 | Amis 表格插件名「原子表格」（选中右键为「选中原子表格」，列节点显示「<字段>列」）；功能等价，未改中文名 |
| 全局变量面板 | 左轨第 2 枚为「全局变量」（空态「暂无」+「新增全局变量」+ 键值行编辑/删除），**绑定到根 `schema.data`**：变量经页面数据域即时被 `${变量名}` 解析、可撤销重做；但左轨图标错用 `url-plugin`（`ED-NP1-01`） | Amis 左轨 `global-varPane` 绑定独立的 `globalVariables` 变量注册表（支持变量级作用域声明），配 `icon-global-var` 纯 SVG 图标；Vamis 映射根 `data` 使模板与表单值直接消费 |
| 外观 `themeCss` 默认态与动画组 | 已接区域 `*ClassName` 与 Page/Form/Panel/Container/Tabs 默认态 `themeCss` 背景/文字颜色字段（画布经预览克隆体补 `id` 即时变色），颜色控件目前是普通文本输入（取色器与多状态差距见下方专行）；`动画` 分组未接 | Amis `plugin/Page.tsx:325` 起等外观页使用 `theme:` 系列可视化构建器与完整 `动画` 分组（进入/强调/悬浮/退出动画） |
| 取色器、主题变量与四页签色板 | 颜色字段为文本输入，不能预览 `var(--colors-brand-5)` 主题变量，不兼容 `background:default` 末段键格式；无主题色搜索与「常用颜色」预设（`ED-NP1-11`、`ED-NP2-10`） | `Theme-ColorPicker` 色块触发器（`report-pin-color` 实测写回 `themeCss.*["background:default"] = "var(--colors-brand-5)"`），PopOver 含主题颜色（43 色板 + 搜索框 + 常用颜色预设）/ 自定义颜色 / 渐变 / 图片四页签（`plugin/Form/InputText.tsx:485-540`、`tpl/style.tsx:1049-1104`） |
| 外观多状态、标准 CSS 与边框/圆角/边距 | 多状态 `:default`/`:hover`/`:active` 等后缀联动未接（`ED-NP1-13`）；Page `css` 要求手写 JSON 对象，`buildCssBlock` 只认对象不吃 CSS 字符串（`ED-NP1-12`）；无边框/圆角/边距结构化构建器（`ED-NP1-16`） | `helper.tsx:122-232` `inputStateTpl` 状态下拉（常规/悬浮/选中/禁用）联动 themeCss；自定义样式为内嵌 Monaco 的 `theme:singleCssCode` 标准 CSS 代码块；边框 `Theme-Border`、边距 `Theme-PaddingAndMargin`、圆角 `Theme-Radius` 组合控件 |
| 区域级外观组、背景/阴影与文字扩展 | Page/Panel/Form 虽有区域分组和默认色字段，但各组仍是 CSS 类名、宽高或颜色文本框，未统一为区域级构建器，也无阴影与标题文字扩展（`ED-P2-01` 仅窄口径成立，`ED-NP1-18`） | `Page.tsx:329-387` 将基本、内容区、标题栏、工具栏、边栏分别绑定对应 `themeCss` control key；`tpl/style.tsx:1131-1285` 的 `theme:base` 每组固定为状态、边框、圆角、边距、背景、阴影，写 `background:<state>` 与 `boxShadow:<state>`，标题栏额外接 `theme:font`；区域按 `regions` 显隐 |
| 选择抽屉缩略图 | 「选中组件插入到 / 更改组件类型」抽屉为带图标的富卡片（描述 + 本站「详情」链接）；插入抽屉为紧凑图标网格卡片 | Amis `InsertSubRendererPanel` 用 `<RendererThumb>` 实时渲染组件缩略预览；Vamis 用静态图标缩略框避免同屏挂载上百个真实组件实例导致卡顿 |
| 上下文数据弹窗内容 | 工具条首枚「上下文数据」弹窗已存在（512px、底部「关闭」），但内容为含 `__super`/`__prev`/`__changeReason`/`__scoped`/`[Circular]` 噪声的 `<pre>`（`ED-P1-03` 回退，`ED-NP1-03`） | `plugin/DataDebug.tsx:35-111`：800px 弹窗，左侧 `.aeDataChain-aside` 列出当前/上层/上 N 层原型链层级，右侧 `react-json-view` 只读语法高亮 JSON 树（`collapsed=2`），两边确认/关闭均不写回数据域 |
| Page 可缺省区域（toolbar/aside）占位显隐 | 非预览态无条件强写四区 `regions` 并注入常驻「工具栏」「边栏内容」假占位，未选中也挂载且压缩正文宽度（`ED-D06` 回退，`ED-NP0-01`） | `ContainerWrapper.tsx:78-122` 仅容器激活/drop 时给空区域注 dummy；`renderers/Page.tsx:913,999,1044-1046` 按 `regions` 判断，Page 未选中或选中其它组件时 toolbar/aside DOM 不挂载 |
| 选中与 hover 高亮框模型 | 直接在 `.vamis-node` 加 Tailwind `ring`（`SchemaRenderer.vue:447-448`）；`dropPath=''` 与空 `selectedPath` 回退致根节点常亮蓝环；占位共享父 `__editorPath` 被同描环（`ED-NP0-02`） | 独立 overlay `.ae-Editor-hlbox`（`Preview.tsx:743-774`、`HighlightBox.tsx:203-270`、`editor.scss:724-779`）：选中 `2px solid rgb(32,93,217)`，hover `1px dashed rgba(32,93,217,0.75)`，不改组件自身 border |
| 区域高亮与区域胶囊规则 | `EditorRegionHighlight.vue` 选中即常亮蓝框+胶囊，混入父容器同 key 区域并在无子项时用整个 `ownerRoot` 兜底（「操作区」套住整个 Form）（`ED-P1-05` 回退，`ED-NP0-08`） | `.ae-Editor-rhlbox` 默认隐藏，`isRegionHighlighted`（hover/active/drop/insert 或 `isOnlyChildRegion`）命中 `.is-highlight` 才显示；`activeRegion=''` 时隐藏（`store/editor.ts:332-339,364-417`、`editor.scss:1477-1619`） |
| Form 操作区与容器空占位时机 | 选中 Form 仍显示提交按钮、无「操作区」占位（`ED-D09` 回退，`ED-NP0-08`）；普通空 body 常驻占位成立但 `ED-D07` 仅证色值；Tabs toolbar 激活占位待核（`ED-NP1-17`）；Panel 空 `actions` 两站均不显示 | `ContainerWrapper` 选中 Form 时 dummy 替换默认 submit 显示「操作区」灰块，取消选中恢复 submit；空 `container/tab/flex/collapse/panel` body 因 `RegionWrapper` `:first-child` 未选中也常驻（`RegionWrapper.tsx:110-129`、`editor.scss:1335-1393`、`util.ts:1180-1201`） |
| flex 等容器占位文案与尺寸 | 空 flex 占位显示英文 `items` 窄条（约 36px），其他容器占位高度/填充规则与 Amis 不完全一致（`ED-NP2-06`） | 占位文案取区域中文 label，flex 显示「子节点集合」（`plugin/Flex` `regions` label、`RegionWrapper.tsx:110-129` 与 `.ae-Region-placeholder.fill-placeholder`） |
| 预览退出画布高度与预览顶栏 | 预览卸载顶栏浮「退出预览」；退出后画布高度从 748px 塌缩到 365.4px（`stageViewportHeight` 置 null 且 ResizeObserver 未重绑新 DOM）（`ED-NP0-03`、`ED-NP2-01`） | 预览保留外层 48px 顶栏，原按钮「预览 ↔ 编辑」原地切换，隐藏左右面板与 `.ae-Header`；预览前后画布高度稳定（实测约 897px）（`Editor.tsx:658-715`、`examples/Editor.tsx:778-785`） |
| API 高级设置弹窗与写回 | 「接口配置」Dialog 约 576px 无页签，method 原生 select 缺 `patch`，`qs` 非运行时键（运行时读 `api.query`），确认整体覆盖丢未编辑键；无 HTTP 配置/提示信息页签（`ED-P0-03` 回退，`ED-NP0-04`、`ED-NP0-05`） | `renderer/APIControl.tsx:501-958` 800px「高级设置」三页签：接口设置（五档 method 按钮组 GET/POST/PUT/PATCH/DELETE、url、sendOn、dataType JSON/FormData/Form、silent、cache 开写 3000ms、responseType blob、replaceData）、HTTP配置（headers/data/requestAdaptor/responseData/adaptor，适配器字符串需 `env.trusted`）、提示信息（messages.success/failed），合并写回；Vamis 另需补 Page `initApi` 对 `silent`/`messages` 的消费 |
| remark 控件提示与表单项双提示 | Page `remark` 为普通文本输入，无开关+设置弹窗；运行时 `remark.ts:103-117` 读嵌套 `tooltip`/`content` 导致平铺 `remark.title` 丢失（`ED-NP0-06`）；表单项面板无 `labelRemark`/`remark` 双行，且 `FormItem.vue:302-311` 只渲染 `labelRemark` 不渲染 `schema.remark`（`ED-NP0-07`） | `tpl/remark.tsx:4-21` `getSchemaTpl('remark')` / `'labelRemark'` 为 `ae-SwitchMore` 开关+「设置」弹窗（`BaseControl.ts:390` `remarkTpl`：title/content/placement 四档/icon/className/trigger hover+click 多选/rootClose，默认对象 `{icon:'fa fa-question-circle',trigger:['hover'],className:'Remark--warning',placement:'top'}`）；`plugin/Form/InputText.tsx:398-399` 表单项同时配置 labelRemark 与 remark |
| 左轨四图标与 SVG 解析 | 左轨四按钮为图标+10px 中文小字+原生 title；全局变量错用 `url-plugin` 且 dev `import.meta.glob` 缓存漏 56 个后加 SVG 致空串；底部钉文本 `</>` 源码按钮（`ED-NP1-01`） | 左轨 48×48 纯 SVG 四图标（组件 `editor-renderer`、全局变量 `global-var`、视图结构、代码），pitch 60px 无中文小字，自定义 tooltip（`LeftPanels.tsx`、左轨 DOM 实测） |
| 物料帮助图标与富提示 | 物料卡只有原生 `title` 与名称/描述，无 hover `editor-help` 问号及富提示浮层（`ED-NP1-02`）；`ED-P2-02` 仅证选择抽屉的描述/详情链接 | `amis-editor-core/src/component/Panel/RenderersPanel.tsx:215-258`：物料卡 hover 右侧出 16×16 `editor-help` 图标，`TooltipWrapper` 浮层展示标题、描述、`docLink` 详情链接与部分实时预览 |
| 左面板「悬浮模式」图钉 | 左面板头部只有标题，无悬浮模式图钉（仅有收起手柄）（`ED-NP2-09`） | `LeftPanels.tsx:34,54-58,122-139,185-187` 图钉切换 `fixed-status`：左面板 `position:fixed` 悬浮、画布扩宽、保留 48px 占位轨（`_leftPanel.scss:18-53,244-249`） |
| 拖拽视觉反馈与左栏联动 | 无 3px 蓝色插入指示线与拖拽原节点虚框；有常驻自造 `⋮` 手柄、拖拽中工具条遮挡；拖拽时左栏不切视图结构（`ED-NP1-09`、`ED-NP1-10`） | `dnd/default.ts:70-108`、`editor.scss:1684-1722` `ae-DragGhost.use-indicator` 3px 蓝线（`rgb(32,93,217)`）与 `editor.scss:1276-1285` `.ae-is-draging` 虚框；仅选中节点 `draggable`（`HighlightBox.tsx:227-243`）无 `⋮` 手柄；`store/editor.ts:493-497` 拖拽时强制左栏切 `outline` 视图结构并显示区域投放行，MIME `dnd-dom/...` 与 `effectAllowed="copy"` |
| `tpl` 编辑快速配置形态 | 工具条铅笔入口位置一致，点开为居中模态 Dialog + 普通文本域、带底部按钮（`ED-D10` 仅证工具条贴合与插入/替换抽屉，`ED-NP1-08`） | `PopOverForm.tsx:27-88`、`manager.ts:2145-2167`：锚定选中框的非模态 `PopOver`，无标题/底部按钮，`submitOnChange` 实时写回；`plugin/Tpl.tsx:13-75` 提供富文本 `input-rich-text` 与 `wrapperComponent` 格式下拉 |
| 四类快速构建向导 | Form/CRUD/input-table 仅有通用字段/列预填重建（`ED-P1-08` 仅证该窄口径）；Form「表单创建向导」、CRUD 快速开始、`crud2` 两步 `stepsBody` 向导、普通 `table` 快速构建均未对齐（`ED-NP1-04`–`ED-NP1-07`） | `plugin/Form/Form.tsx:457-582`（标题「表单创建向导」、使用场景/数据源/字段类型下拉/操作勾选、确认左取消右）、`plugin/CRUD.tsx:567-700`（「增删改查快速开始-CRUD」含 API 校验生成列与 `__features`）、`plugin/CRUD2/BaseCRUD.tsx:172-270` + `ScaffoldModal.tsx:51-167`（`stepsBody` 两步与 `__step` 状态机）、`plugin/Table.tsx:101-167`（「快速构建表格」） |
| 工具条 label、child tip 与 tooltip | 工具条用插件名而非实例 label，缺 child tip（父/当前/子三段下钻），位置遮挡上方文字，tooltip 为原生 `title`（`ED-NP1-14`、`ED-NP2-07`） | `HighlightBox.tsx:283-332` 渲染 parent/current/child tip（`node.label`）并支持 `onSwitch` 切换选中；按钮用 `data-tooltip` 自定义浮层；`editor.scss:483-500` `.ae-Editor-toolbarPopover` `top:-24px` |
| 顶栏构成与快捷键弹窗 | 顶栏左侧拼品牌+选中节点名，多出撤销/重做/源码按钮与 PC 尺寸文本，缺「当前可用快捷键」弹窗（`ED-NP2-02`） | `examples/Editor.tsx:716-788` 顶栏左侧仅标题（+demo 链接），中间 PC/手机纯图标组，右侧仅快捷键按钮与 72×32「预览」按钮；`ShortcutKey.tsx:101-177` 弹「当前可用快捷键」弹窗 |
| 面包屑、源码当前节点与选中层级 | 面包屑非 23px 高且无兄弟下拉（`ED-NP2-03`）；源码面板编辑并替换整棵根 Schema（`ED-NP2-04`）；「选中层级」按祖先链而非命中点堆叠（`ED-NP2-05`） | `Breadcrumb.tsx:204-266` `.ae-Header` 23px 实例 label 面包屑与同级下拉；`store/editor.ts:599-614` `valueWithoutHiddenProps` 取 `activeId` 当前选中节点 JSON 局部 patch（`CodeEditorPanel.tsx:5-46`）；`BasicToolbar.tsx:256-278` 用 `getElementsFromPoint` 过滤 `data-editor-id` 按实例 label 生成子菜单 |
| 大纲区域粘贴与剪贴板周边 | 内部剪贴板、粘贴配置替换目标节点、重复一份紧邻插入均与 Amis 一致；但大纲区域右键无「粘贴」入口、复制/剪切无 toast、区域粘贴空剪贴板禁用、`paste-config` 少 `!Array.isArray(parent)` 禁用条件（`ED-NP1-15`） | `manager.ts:1633-1671` 内部 `clipboardData`、复制/剪切 toast、空剪贴板 alert 分支；`BasicToolbar.tsx:336-368,474-496` 与 `Editor.tsx:480-521` 按 `region` 区分「粘贴」（`addChild`）与「粘贴配置」（`replaceChild`）及入口/禁用条件 |
| 事件 `配置动作（旧版）` 与条件规则构建 | 「事件」页为紧凑「添加事件」下拉 + 事件条目折叠 + 单动作配置弹窗；执行条件 `expression` 用文本表达式字段 | Amis 事件页部分组件另有「配置动作（旧版）」入口和可视化条件构建器；Vamis 用结构化动作弹窗与表达式文本 |
| 移动 iframe 内浮层与抽屉拖拽 | 画布业务 Dialog / Drawer / Sheet 已 portal 进 iframe `body` 并约束在手机屏内；默认弹层关闭按钮与 `closeOnEsc: true` 的 Escape 均已实测通过，宿主指针自动恢复 | `component/IFramePreview.tsx` 用 `react-frame-component` 在 iframe 内整树渲染。Vamis 弹层拖拽位置与 body scroll lock 仍读取宿主 window/document（不影响弹层渲染与关闭） |
| 画布尺寸 | 画布宽/高拖拽手柄与「自适应」重置（Vamis 扩展） | Amis 编辑器只提供左右面板宽度拖拽（`WidthDraggableBtn`），没有画布宽高拖拽 |
| 移动手机壳与移动工具条 | 外框 395×812（10px `#222` 边框、30px 圆角与 Amis 一致），但顶栏标签写 `395×812` 而实测 iframe 为 `375×792`，且无机型/缩放/横竖屏工具条（`ED-NP2-08`） | `scss/editor.scss` `.ae-Preview-body.is-mobile` 为 10px `#222` 边框、30px 圆角、内容宽 375；`Editor.tsx:676-688` `MobileDevTool` 提供机型/缩放/横竖屏控制与真实尺寸标签 |


## 明确未接

以下分两类说明：**完全未接的子系统**，以及**已落地入口/窄口径能力但形态或规则尚未与 Amis 对齐的项**。第二轮真实鼠标/键盘双站复核已证伪 5 项旧勾选（`ED-D06`、`ED-D09`、`ED-P0-03`、`ED-P1-03`、`ED-P1-05` 由 `[x]` 回退为 `[ ]`），另有 4 项保留 `[x]` 但仅限窄口径（`ED-D07` 只证灰占位色值、`ED-P1-08` 只证通用字段/列重建、`ED-P2-02` 只证选择抽屉描述/详情、`ED-D10` 只证工具条贴合与插入/替换抽屉）。KV 键值对编辑器、选项/标签页/列列表编辑、属性「状态」组与表单项「校验」组、CRUD 外层五页签与列点选列面板、移动 iframe 业务弹层入 iframe、全局变量面板（绑定根 `data`）、左侧内嵌 Monaco、多选与抽屉 `preferTag`/多 tags 等已交付事实保持有效，详见验证规格 §8 与 §9。

### 完全未接的子系统

- Amis DSBuilder 数据源可视化状态机（Form「使用场景 / 数据源」`feat` / `dsType`、拖拽建表单项与接口联动；向导入口本身的字段/弹窗差距另见 `ED-NP1-04`、`ED-NP1-05`）。
- 可视化校验规则构建器（`rules` 图形化规则树编辑）与 `validateTrigger` 枚举下拉（当前 `rules` 用 JSON 文本编辑，触发方式用 `validateOnChange` 开关）。
- `动画` 分组（进入/强调/悬浮/退出动画）仍未接；颜色、标准 CSS、多状态与边框/圆角/边距的结构差距已列入 `ED-NP1-11`–`ED-NP1-13`、`ED-NP1-16`、`ED-NP2-10`，区域组统一构建器及背景/阴影/标题文字扩展列入 `ED-NP1-18`。
- 选择抽屉的 `<RendererThumb>` 实时组件缩略图（当前为静态图标卡片 + 描述 + 详情链接）；工具条与右键各组件逐字段的剩余非通用差异（如 `input-text` 的计数器/AddOn 专用面板组、`table` 中文名「原子表格」差异、事件旧版「配置动作」入口）。
- `renderMethod` / VNode `RegionWrapper` 等 React 专用扩展点。
- `beforeResolveJsonSchema` / `afterResolveJsonSchema` 钩子与外部 `$schemaUrl` 提示源（内置组件 type 感知提示已接）。
- 插件市场、多人协作和可视化逻辑编排。

### 已接窄口径但形态/规则未对齐 Amis（TODO 第 9 节 36 项）

完整逐条验收标准见仓库 `docs/superpowers/plans/2026-12-25-vamis-editor-alignment-todo.md` 第 9 节与验证规格 §9。加入本节 36 项细化待办并回退上述 5 项后，TODO 主清单全文当前为 **34 项已勾 `[x]` / 41 项未勾 `[ ]`**（进度口径 **70% 进行中**）。

- **P0（8 项）**：
  - `ED-NP0-01`：Page toolbar/aside 平时隐藏，选中才临时挂载，取消伪造四区 `regions`。
  - `ED-NP0-02`：独立 overlay 选中/hover 高亮；修根节点 dropPath、空 selectedPath 和占位误描边。
  - `ED-NP0-03`：退出预览恢复全屏高度，重绑 ResizeObserver。
  - `ED-NP0-04`：API 高级设置外壳与接口设置页（五档 method、url、sendOn、dataType、cache、responseType、replaceData），修 `qs` 死键。
  - `ED-NP0-05`：HTTP 配置/提示信息、合并写回、trusted 适配器，并补 Page initApi 的 silent/messages 消费。
  - `ED-NP0-06`：Page remark 开关 + 设置弹窗，修平铺 `remark.title`。
  - `ED-NP0-07`：表单项 labelRemark/remark 双行配置，并补 FormItem 对 schema.remark 的并存渲染。
  - `ED-NP0-08`：容器区域高亮规则、去父区域/整 owner 大框，Form 激活时显示操作区占位并正确恢复提交按钮。
- **P1（18 项）**：
  - `ED-NP1-01`：左轨四枚纯 SVG 图标和自定义 tooltip，修图标选型与 glob 缓存遗漏。
  - `ED-NP1-02`：物料帮助图标及可交互富提示浮层。
  - `ED-NP1-03`：上下文数据层级列表 + 可折叠只读 JSON 树。
  - `ED-NP1-04`：Form「表单创建向导」。
  - `ED-NP1-05`：CRUD「增删改查快速开始-CRUD」。
  - `ED-NP1-06`：`stepsBody` 状态机和 crud2 两步向导。
  - `ED-NP1-07`：普通 table「快速构建表格」。
  - `ED-NP1-08`：tpl 编辑改锚定非模态 PopOver。
  - `ED-NP1-09`：拖拽插入指示线、拖拽原节点虚框、隐藏拖拽工具条、移除常驻 `⋮` 手柄。
  - `ED-NP1-10`：拖拽时左栏切视图结构并显示投放区域，MIME/effectAllowed 对齐。
  - `ED-NP1-11`：颜色字段升级色块触发器，支持主题变量与自定义色，兼容 `background:default`。
  - `ED-NP1-12`：自定义样式改标准 CSS 代码编辑，并补运行时标准 CSS 支持。
  - `ED-NP1-13`：外观状态切换及 `:default`、`:hover`、`:active` 等 themeCss 后缀联动。
  - `ED-NP1-14`：工具条实例 label、child tip、避免遮挡上方文字。
  - `ED-NP1-15`：大纲区域右键粘贴入口、复制/剪切 toast 与禁用条件。
  - `ED-NP1-16`：边框/圆角/边距结构化编辑器，对接现有 `formatStyle` 对象规则。
  - `ED-NP1-17`：Tabs toolbar 激活占位及 tabs 本体/虚拟 tab 点选核对。
  - `ED-NP1-18`：区域级外观组统一 Amis `theme:base` 构建器，补齐背景、阴影与区域扩展字段，并逐区域验收控件顺序、状态写回和运行时效果。
- **P2（10 项）**：
  - `ED-NP2-01`：预览保留顶栏，原按钮「预览 ↔ 编辑」切换。
  - `ED-NP2-02`：顶栏减法与「当前可用快捷键」弹窗。
  - `ED-NP2-03`：面包屑 23px 高、实例标签与兄弟节点下拉。
  - `ED-NP2-04`：源码面板绑定当前选中节点，多选按规则禁用/隐藏。
  - `ED-NP2-05`：「选中层级」按 `elementsFromPoint` 和实例 label 展示。
  - `ED-NP2-06`：flex 中文占位文案、宽度塌陷及各容器占位高度。
  - `ED-NP2-07`：工具条/左轨自定义黑色 tooltip 替代原生 title。
  - `ED-NP2-08`：移动预览真实尺寸标签与机型/缩放/横竖屏工具条。
  - `ED-NP2-09`：左面板「悬浮模式」图钉。
  - `ED-NP2-10`：取色器渐变/图片页签、主题色搜索与常用颜色预设。

需要嵌入运行时而不是编辑器时，使用 [快速开始](/start/getting-started) 或 [JS SDK](/start/sdk)。
