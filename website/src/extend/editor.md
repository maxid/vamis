---
title: 可视化编辑器
---

# 可视化编辑器

::: warning 实现进度 70% · 进行中
已接插件协议与组件/大纲/画布/属性工作区，Amis 同源物料 SVG 图标与语义分组、常用组件 schema 元数据面板、事件动作设计器、跟随选中节点的 toolbarPopover、Amis 顺序右键菜单、区域占位、iframe 移动预览与画布 / 面板拖拽改尺寸可用；源码为按需弹窗。完整内置面板库、API / 校验规则专用配置弹层、插件市场与逐项 Amis Editor 复刻未接。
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
| `preview` | `boolean` | 预览模式，隐藏编辑面板并关闭点选拖拽，支持 `v-model:preview` |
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

物料描述不再是「名称（type）」占位：113 项系统物料与自定义预设均带有与 Amis 插件语义一致的中文 `description` 功能说明，并配置了指向本站文档页（`/components/...` 已核对存在的路由）的 `docLink`；「更改组件类型 / 选中组件插入到」抽屉卡片渲染描述文本，并在有 `docLink` 时显示新窗口打开的「详情」链接（指向本站路由，不拼外部 Amis 域名）。

支持分组折叠与搜索自动展开。搜索匹配名称、`description`、`scaffold.type`、Amis 插件 `searchKeywords` 以及节点 `label` 等关联词（补常用中英文同义词），支持空格分词：输入 `email` / `邮箱` / `密码` 会通过 `input-text` 插件的 `input-email` / `邮箱框` 等关键词关联到「文本框」。

「自定义组件」页签与 Amis 使用同一套分流规则：`isBaseComponent` 为真值的插件物料进「系统组件」，`isBaseComponent` 为 `false` **或未填写**的宿主插件进「自定义组件」（两边互斥）。该页签内置 14 个布局预设（`常见布局` 12 项：左右均分、1:2 布局、1:3 布局、上下布局、三栏均分、1:2:3 三栏、上中下、一拖二、左一右二、二拖一、左二右一、经典布局；`布局容器` 2 项：y 轴滚动容器、x 轴滚动容器），每个预设都是带真实嵌套子结构的 Schema 草稿，点击即可插入；同时展示宿主通过 `plugins` 或 `registerEditorPlugin` 注册的自定义插件。宿主物料按 `tags` 数组**跨组归组**：例如 `tags: ['自定义', '表单项']` 的插件同时出现在「自定义」和「表单项」两个分组中，两处卡片都可用鼠标点击插入；列表渲染 key 为 `${group.title}:${item.id}`，不会因跨组重复。Amis demo 站点里的 `my-renderer`「自定义渲染器」属于示例工程插件，编辑器内核不硬编码该假插件。物料 id 使用稳定的 `插件 id + 名称 + 类型 + 序号` 生成，重算物料列表不会触发整批重挂载。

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
- **接口 API 配置弹层（`api-config-control`）**：接口字段在文本框右侧提供齿轮按钮（`aria-label="配置接口"`），点击弹出 Vamis 原生 `Dialog`「接口配置」（不被窄面板裁剪，`role="dialog"` 可见），支持编辑 URL、`method`（`get`/`post`/`put`/`delete`）与 `data` / `headers` / `qs` JSON 文本域。确认时若 method 为 `get` 且无附加 JSON 配置写回字符串 URL，否则写回 `{ url, method, ... }` 合法对象；JSON 非法时显示错误提示、弹窗不关闭且不破坏原值。已接入 Page `initApi`、Form `initApi` / `api` / `initAsyncApi` / `asyncApi`、CRUD `api` / `quickSaveApi` / `quickSaveItemApi`（CRUD 中标签为「数据拉取接口」）。Amis 的 `dsType` / `feat` / DSBuilder 数据源向导属于插件临时状态，运行时不消费，不伪造进 Schema。
- **键值对编辑器（`kv-data-editor`）**：Page「属性 → 数据」的「组件静态数据」（`schema.data`）使用键值对编辑器，空时显示 `<空>` 灰框与全宽 `+ 新增` 按钮，每行提供键/值输入与 `×` 删除按钮。值即时写回 `schema.data`；内核 `SchemaRenderer` 对 `schema.data` 键值变化做了增量响应式合并（新增/修改键 merge 进子数据域、删除键置空，**不覆盖用户在表单里已手输的字段值**），所以键入 `key=a, value=1` 后画布 `${a}` 立即渲染 `1`，删除行后该键同步移除，撤销 / 重做一致。内部 `$$id` 等 `$` 开头键会被过滤，不会渲染成伪行或污染业务数据。
- **列表编辑（`list-items-editor`）**：为 `options`（`select`、`transfer`、`tree-select`、`nested-select`、`input-tree`、`button-group-select`、`list-select`）、`tabs`（`tabs` 字段）、`columns`（`table`、`crud`、`input-table`）与 `buttons`（`button-group`、`button-toolbar`、`dropdown-button`）提供面板内的增删、上移/下移与字段行内编辑（不递归嵌套复杂 `body`）。`options` 新增行改好 label/value 后画布下拉立即出现该选项；`tabs` 新增标签后 `schema.tabs` 长度 +1 且画布出现可点击的新 tab 页；修改 `columns` 列标题后画布表头文字实时更新。
- **列点选与列级面板**：点击画布表格/CRUD 表头 `<th>` 会选中对应列节点（`body.N.columns.M`），使用 `__table-column` 专用元数据（`TableColumnPlugin`）渲染列面板：`列名`（`label`）、`字段名`（`name`）、`列宽`（`width`，数字字符串如 `'210'` 自动补 `px`）、`对齐`（`align` 下拉）、`可排序`（`sortable`）、`固定列`（`fixed`）与外观 `className` 均实时写回并更新画布列样式。表格外层 `table` 组件名保持 Vamis「表格」（Amis 叫「原子表格」，功能等价，见差异表）。
- **Form**：属性页分组为「数据源 / 基本 / 提交设置 / 组合校验 / 高级 / 状态」（接口字段带齿轮弹层）；外观页分组为「布局 / 基本样式 / Panel样式 / 标题区样式 / 内容区样式 / 表单项样式 / 操作区样式」。`persistData` 开关在面板侧转成非空字符串缓存键并删除关闭态的键，Form 缓存键支持运行时动态开启与关闭。
- **CRUD**：外层五页签为「常规 / 接口 / 外观 / 事件 / 其他」，页内按「常用设置 / 批量操作」「接口配置 / 拉取与分页」「列表 / 工具栏 / 基本样式」「事件动作」「状态 / 数据映射」折叠组组织（Amis CRUD 五页签内部为平铺字段与分隔线，分组组织差异见差异表）。`itemActions` 悬浮行操作在当前 Vamis CRUD 运行时未消费，不放进面板充当假配置。
- **外观 `themeCss` 与区域样式**：运行时保留 Amis 契约（组件有显式 `schema.id` 才注入 `themeCss` / `wrapperCustomStyle`）。编辑器画布在预览克隆体 `previewWidget` 上按节点 `path` 确定性补 `id: "u:ve-*"`（`ensurePreviewNodeIds`，**只改克隆体、不写回业务 Schema**），因此面板直接改 `themeCss` 就能实时生成类名和 `<style>` 并让画布区域变色。`Page.vue` 与 `Form.vue` 本轮补齐了 `useCustomStyle` 映射（此前仅 `Panel`、`Container`、`Tabs` 等接入）：
  - Page 外观：`基本样式`（含 `themeCss.baseControlClassName.background` 整体背景色）/ `标题栏样式`（`headerClassName`、`标题背景色` `themeCss.headerControlClassName.background`、`标题文字色` `themeCss.titleControlClassName.color`）/ `内容区样式`（`bodyClassName` + 内容背景色）/ `工具栏样式` / `边栏样式` / `自定义样式`（`css` JSON 对象，经 `buildCssBlock` 编译为 `<style>`，非法 JSON 不入库）。
  - Form 外观：除 `*ClassName` 外提供 `themeCss.panelClassName.background`（Panel 背景色）、`标题背景色`、`标题文字色`（`themeCss.headerTitleControlClassName.color`）、`内容背景色`（`themeCss.bodyControlClassName.background`）、`表单项样式` 的 `标签文字色`（`themeCss.itemLabelClassName.color`）与 `操作区背景色`（`themeCss.actionsControlClassName.background`），对应默认态背景/文字规则均带必要权重压过皮肤底色。
  - Panel 外观：`基本样式`（整体背景色）、`标题区样式`（标题背景色、标题文字色）、`内容区样式`（内容背景色、内容文字色）、`底部区样式`（底部背景色）、`按钮区样式`；Container 支持 `themeCss.baseControlClassName.background`；Tabs 支持 `标题背景色`、`工具栏背景色`、`内容背景色`（对应 `titleControlClassName` / `toolbarControlClassName` / `contentControlClassName`）。
  - Page 面板的「区域展示」标签与「内容区」复选框同一行（单列竖排 4 项），「副标题」`textarea` 初始单行高约 32px，边栏最小/最大宽度输入框宽 140px 贴右并在「边栏宽度可调节」关闭时隐藏。
  - 多状态（`hover` / `active` / `focused` / `disabled`）`themeCss` 样式面板、`动画` 分组（进入/强调/悬浮/退出动画）与可视化校验规则构建器未接，不放假控件（见「明确未接」）。

### 事件动作设计器

`event-editor` 通过 Vamis `SchemaRenderer` 渲染为 `EventEditor` 紧凑界面（选择器均落在组件自身 DOM 上）：

- 未配置事件时只显示全宽「添加事件」下拉按钮与引导文案「快去添加事件，让你的产品动起来吧」，不再首屏平铺大片空表单。点击展开可添加事件菜单（`click` / `change` / `focus` / `blur` / `mouseenter` / `mouseleave` / `enter`；表单补充 `submit` / `submitSucc` / `submitFail` / `inited` / `initApiFinished` / `asyncApiFinished`；CRUD 补充 `itemClick` / `rowClick` 等）。
- 选择事件后立即写入 `schema.onEvent.<event>`（默认 `{ actions: [] }`）并生成一条事件条目（新添加的事件默认展开，已有条目可折叠/展开）；已添加的事件在下拉中禁用不可重复添加。
- 每个事件条目支持防重（`debounce.wait`）与埋点（`track.id` / `track.name`）以及删除事件。动作列表显示紧凑摘要行（动作名称 + 参数摘要 + 编辑/删除/排序与「添加动作」），不再在窄面板内联堆叠所有参数输入框。
- 点击「添加动作」或「编辑」弹出单动作 `Dialog` 配置框：在弹窗内选择动作类型（如 `setValue`、`ajax`、`toast`、`dialog` 等 18 种运行时支持的动作）时参数表单随之切换，并支持公共执行条件（`expression`）与确认文案（`confirmText`）及 JSON 参数校验。「确定」一次性写回完整合法的 `onEvent` action，「取消」丢弃草稿不修改 Schema。

### 区域占位、区域胶囊与插入区域

空的内容区会渲染浅灰虚线占位（占位样式对齐 Amis：文字 `#b8babf`、底色 `rgba(10, 19, 37, 0.05)`、`1px dashed #ced0d3`、14px/21px）。点击占位会选中父节点并把该区域设为当前插入目标区域；把组件或树节点拖到占位上会插入/移动到对应区域。多区域容器往指定区域插入有三种方式：右键「插入组件 → 区域名」在抽屉中选择物料；右键区域占位选「插入组件」；或先点击画布里的区域占位将其设为当前插入目标区域，再点击左侧物料架物料。

选中多区域容器（Page / Form / Panel 等）时，画布叠加层（`EditorRegionHighlight`）会渲染各区域的**蓝色高亮框**与蓝底胶囊（`.vamis-editor-region-tip`，底色 `#2468f2`），胶囊内为中文区域名（如 `表单集合` / `操作区` / `内容区` / `工具栏` / `边栏`）+ `|` + `×` 清空按钮（`title="点击清空当前区域"`）。点击清空按钮调 `manager.emptyRegion(ownerId, regionKey)` 清空该区域（Schema 数组变空），不切换当前选中节点，且清空操作可撤销恢复；叠加层外框本身 `pointer-events: none`，不挡内部子组件的正常点选（移动 iframe 模式下不挂该叠加层）。

Form 的区域标签为「表单集合」（`body`）、操作区为「操作区」（`actions`）；Panel 为「内容区」（`body`）与「按钮组」（`actions`），`Form.vue`、`Panel.vue` 均真实消费 `schema.actions`，空区域渲染占位。

Page 在设计模式下默认铺满预览视口（四周留 16px），并默认显示标题栏、工具栏、边栏和内容区；空的工具栏 / 边栏只在预览克隆体里显示「工具栏」/「边栏内容」占位（浅灰文字、灰色字色，不抢视觉焦点），不会写进 `EditorManager` 的业务 Schema。「区域展示」复选框使用 `joinValues: false` 写入区域名数组：取消「内容区」立即隐藏正文且保留原 `body` 数据，重新勾选即恢复，撤销 / 重做同步恢复画布与复选状态；依赖数组的 `hiddenOn` 使用 `ARRAYINCLUDES`。

Page 其他条件联动：「控件提示」（`remark`）在填写了页面标题且标题栏区域开启时显示；「边栏宽度可调节」关闭时隐藏「最小宽度」（160）和「最大宽度」（350），开启后显示并可键盘编辑写回 `asideMinWidth` / `asideMaxWidth`；「移动端」分组使用「下拉刷新」开关（`pullRefresh.disabled` 原生 `trueValue: false` / `falseValue: true` 映射），开启时才显示「下拉文案」（`pullRefresh.pullingText`）与「释放文案」（`pullRefresh.loosingText`）。右面板开关与「左/右」按钮组均右对齐（右缘误差 ≤2px，实测 0px）。

### 移动预览与拖拽改尺寸

- 移动画布使用**同源 iframe** 渲染 Vamis（`EditorFrame` 内独立挂载子应用），复制宿主样式与主题类并监听主题变化；`env.mobileUI: true`、`env.getModalContainer` 指向 iframe 文档。iframe 内的点击、右键、拖拽与快捷键会转发回编辑器，画布选中态继续生效。手机壳默认外宽 395（内容 375）、高 812，对齐 Amis 移动预览的 10px `#222` 边框与 30px 圆角。
- 画布右侧 / 底部 / 右下角提供拖拽手柄改宽、高或宽高；工具条可「自适应」重置。左侧组件面板与右侧属性面板提供拖拽分隔条（右侧面板默认 280px、最小 260px、最大 600px），左右边缘各有垂直居中的收缩手柄（16×50）：左收起保留 48px 图标轨、右收起宽度为 0，收起后手柄移到边缘可再次点击展开恢复，点左轨图标也能展开左侧对应面板。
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

内置 Form / CRUD / `input-table` 的快速构建不只是改标题：`Form` 弹窗含「表单项」列表编辑器（预填现有 `body` 各项的 `label` / `name`），CRUD 与 `input-table` 含「表格列」列表编辑器（预填现有 `columns` 各项）；可以在弹窗里新增一项并改标签/字段名、同时修改表单或列表标题，点「确认」后一次性重建 `body` 或 `columns`（例如 Form `body` 从 3 项变为 4 项且标题同步更新，未改动的项保留原有 `required` 等额外键）。Amis 的 DSBuilder 可视化数据源拖拽建表单向导未接，不放假界面。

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

- **选中 `toolbarPopover`**：贴合选中节点上缘（上方不足时自动下翻），24px 高蓝色 Amis 同源 SVG 图标工具条。首枚动作按钮为「上下文数据」（`order: -1000` 对齐 Amis `DataDebug`），点击打开只读「上下文数据」弹窗，以格式化 JSON 展示当前选中节点的**运行时数据域**（读取画布上该节点渲染器实例的 `data` props，过滤 `$$` 内部键、函数并处理循环引用；无独立数据上下文时回退显示节点 Schema JSON），关闭正常无报错。其余内置项：「向前插入组件」「向后插入组件」（打开左侧 500px「选中组件插入到」选择抽屉，按 `beforeId` 精确前/后插）、「快速构建」、「编辑」快速配置（有 `popOverBody` 的如 `tpl`，tooltip「编辑」）、「删除」和「更多」。「更多」单击直接打开与右键完全一致的菜单（菜单项逐项相等，无额外「插入区域」项）；带 icon 的自定义 `ToolbarItem` 直接显示在主工具条。
- **画布祖先面包屑**：工具横条下方、画布滚动区上方有一条可点击祖先面包屑（`data-editor-breadcrumb`，形如「页面 > 表单 > 文本框」，按钮带 `data-breadcrumb-node-id`），沿当前选中节点的父链展示完整祖先中文名，点击任意层级直接 `setActiveId` 跳选对应节点（例如点「页面」选中根 Page 并同步显示 Page 属性，点「表单」选中 Form），不是纯文本标签。
- **多选（Shift / Cmd）**：画布点选时按住 `Shift`（或 `Ctrl` / `Cmd`）点击多个节点会调 `toggleSelection` 填充 `manager.state.selections`（实测 Shift 点第二个节点后 `selections.length === 2`），多个选中节点同时显示虚线/高亮多选框（`.vamis-editor-multi-selected`）。多选状态下右键菜单切换为多选分支（`重复一份 / 取消多选 / 删除`），点击「取消多选」清空 `selections` 与高亮；普通单选点选会自动清理遗留多选状态。
- **右键菜单**：顺序与 Amis 对齐为「选中当前 / 选中层级 / 取消选中 → 向前、向后移动 → 重复一份 / 复制配置 / 剪切配置 / 粘贴配置 / 删除 → 撤销 / 重做 →（有子区域时）插入组件 /（`container` 时）清空容器 / 替换组件 / 快速构建（适用时）」，带分隔线、边界禁用和 30px 行高。无子区域的叶组件不渲染「插入组件」；「粘贴配置」不因剪贴板为空而禁用（空剪贴板为安全空操作）。右键非激活节点不先抢走选中；「选中层级」按指针命中的节点到祖先链生成子菜单。
- **插入与替换抽屉**：右键「插入组件」在多区域容器下展开**区域名**子层（Page 为「内容区 / 边栏 / 工具栏」，Form 为「表单集合 / 操作区」），单区域容器点父项直接开抽屉；打开左侧宽 **417px** 的「插入组件面板」抽屉（含「系统组件 / 自定义组件」页签、搜索 `输入关键字查询组件`、3 列分组网格），点击物料立即插入目标区域且抽屉保持打开以便连续插入。
  - 候选集通过 `manager.getRenderersForRegion(targetId, regionKey)` 按目标区域 `accept` / `hiddenOn` 过滤（不污染全局 `state.availableRenderers`）并应用 `preferTag`：带 `preferTag` 的区域（如 Form「表单集合」`preferTag: '表单项'`、Form「操作区」`preferTag: '按钮'`）在抽屉顶部优先展示推荐组（「表单集合」首组为「表单项」，「操作区」顶部置顶「按钮」组且首项为「按钮」），其余非推荐组保持左侧分组顺序；**普通区域（如 Page「内容区」）抽屉的分组名、组顺序以及每个分组的物料名称列表和顺序与左侧「系统组件」面板完全一致**。
  - 「更改组件类型 / 选中组件插入到」选择抽屉（`EditorSubRendererPicker`，左缘 **500px**、搜索 `输入关键字可过滤组件`、左侧标签栏、右侧单列富卡片）也按目标区域候选与 `preferTag` 优先排序，卡片展示中文功能说明 `description` 与本站「详情」链接：右键「替换组件」打开时标题为「更改组件类型」，单击卡片选中并启用底部「替换」、双击卡片立即替换、「替换」成功后替换目标并关闭、「取消」仅关闭；工具条前/后插入打开「选中组件插入到 …」抽屉，选定卡片插入后抽屉关闭。
  - 抽屉交互与过渡：两个编辑器业务抽屉过渡时长为 **0.3s**（不再使用 500ms），打开动画结束后盒模型稳定（左缘 `x=0`、宽 417 / 500）；抽屉内连续按 Tab 焦点被限制在抽屉内部，焦点在抽屉输入框/按钮内按 Escape 可正常关闭抽屉；多 tags 物料在抽屉内跨 tag 分组展示且卡片 key 为 `${group.title}:${item.id}` 无重复 key 警告。两个抽屉与右键菜单请求互斥（编辑器壳层抽屉挂宿主 body 属预期，见差异表）。
- **区域占位右键**：右键点击画布中的区域占位（非具体子组件）显示「插入组件 / 清空 / 粘贴」三项，分别打开该区域插入抽屉、清空该区域（`emptyRegion`）和向该区域粘贴剪贴板内容。
- **子菜单位置与悬停意图**：子菜单位置每次展开直接从触发项 DOM 矩形计算，不会位移到左上角 `(0, 0)`；支持右缘翻转与上下边界收防，鼠标切换兄弟子菜单带约 120ms 悬停意图延迟，指针进入当前子菜单立即取消待切换定时器。桌面画布与移动 iframe 都能打开菜单，iframe 坐标换算到宿主视口并防溢出。
- **快捷键**：支持 `Cmd/Ctrl+Z`、`Cmd/Ctrl+Shift+Z`、`Cmd/Ctrl+S`、`Cmd/Ctrl+P` 和 `Cmd/Ctrl+↑` / `Cmd/Ctrl+↓` 移动、`Delete` / `Backspace` 删除及 `Escape` 关闭菜单或抽屉。


## 快速配置

定义 `popOverBody` 或 `popOverBodyCreator` 后，选中工具条会出现「快速配置」铅笔图标按钮，用于只保留高频字段的配置弹窗。

```ts
popOverBody = [
  { name: 'target', label: 'Target', type: 'input-text' },
]
```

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

点击左图标轨底部「源码」按钮或顶部「源码」入口，会切换到左侧面板模式 `leftPanel = 'source'`：在左侧内容面板内直接**内嵌按需加载的 Monaco 编辑器**（`.vamis-editor-embedded-source` 内 `.monaco-editor`，实测宽约 241px、高约 728px），**不再弹出居中 Modal、没有全屏遮罩**，改代码时可同时看到右侧画布实时变化，也不与右侧属性面板争抢。左侧面板标题显示「源码」，顶部有「← 组件」返回按钮可一键切回物料面板。

源码面板提供 **YAML / JSON 两个 Tab** 并实时同步（YAML 使用 1.2 Core Schema），支持「规范化为 IR」。粘贴或键入合法 JSON/YAML 后实时解析并同步到画布（实测修改 `title` 后画布标题立即更新）；解析失败时显示具体错误并保留画布与另一格式上一份有效 Schema，不会把半棵错误树交给运行时。对外输出会清理 `$$id`、`__editorPath` 等编辑态内部字段与预览占位节点（`__editorPlaceholder`）。左侧源码面板同样支持 `Ctrl/Cmd+V` 真实剪贴板粘贴整段 JSON。

## 与 Amis 的差异

| 差异 | Vamis | Amis 6.13.0 / 源码依据 |
|------|-------|------------------------|
| 编辑器外壳 | `@maxid-open/vamis-ui` 外壳，保留站点顶栏 / 示例选择器 / 源码入口；左右面板宽度默认 260 / 280，右侧 260–600 可拖 | `amis-editor-core/src/component/base/WidthDraggableBtn.tsx` 最小 260；右栏默认 280 / 最大 600 |
| 系统物料数量 | 系统物料 **113 项**：覆盖 Amis 基础侧栏除 demo `my-renderer` 外的 109 个物料类型并同序排列，另在组内保留 4 个 Vamis 补充物料（`wrapper` / `tree-select` / `breadcrumb` / `remark`）；自定义页签 14 个布局预设 + 宿主插件 | Amis 基础插件列表同五组 109 项；另有 demo 工程注入的 `my-renderer` 示例插件（Vamis 不硬编码） |
| 自定义物料多 tags | 左侧物料架、插入抽屉、选择抽屉均按 `tags` 数组逐项跨组展示，key 为 `组名:id`，各组卡片均可点击插入 | Amis `groupedRenderersByKeyword` 同样按 `tags` 跨组归组（demo 的 `my-renderer` 同现于「自定义」与「表单项」） |
| Form 数据源向导 | 接口字段用 `api-config-control` 齿轮弹层编辑 URL / method / data / headers / qs（写回字符串或对象），不暴露 `feat` / `dsType` | Amis `plugin/Form/Form.tsx` 首行「使用场景」、第二行「数据源」选择器驱动 DSBuilder 可视化生成表单项与接口；Vamis 运行时不消费 `feat`/`dsType` |
| CRUD 外层页签与内分组 | 外层页签由插件顶层 `tabs` 动态驱动，CRUD 直接为「常规 / 接口 / 外观 / 事件 / 其他」；页内组织为折叠组；「状态」组在「其他」页签 | `plugin/CRUD.tsx` `panelBodyCreator` 同样输出外层「常规 / 接口 / 外观 / 事件 / 其他」五页签，但页签内部为平铺字段 + `divider` 分隔线（无折叠组） |
| `panel` / `flex` / `divider` 事件页签 | Vamis 这三类保留「属性 / 外观 / 事件」三个外层页签，「事件」页承载真实 `event-editor`（`onEvent`） | Amis 这三类实测外层只有「属性 / 外观」两页签（Vamis 为统一事件入口保留第三页） |
| 表单项校验触发字段 | 提供「校验」组 `必填`（`required`）、`接口校验`（`validateApi`）、`值变化时校验`（`validateOnChange`），均写入真实 schema 键并触发运行时行为 | Amis 校验组另含 `validateTrigger` 下拉枚举；Vamis Form 运行时不消费 `validateTrigger`，以 `validateOnChange` 表达值变化触发 |
| `table` 命名 | 插件与右键显示「表格」 | Amis 表格插件名「原子表格」（选中右键为「选中原子表格」，列节点显示「<字段>列」）；功能等价，未改中文名 |
| 全局变量面板 | 左轨第 2 枚为「全局变量」（空态「暂无」+「新增全局变量」+ 键值行编辑/删除），**绑定到根 `schema.data`**：变量经页面数据域即时被 `${变量名}` 解析、可撤销重做 | Amis 左轨 `global-varPane` 绑定独立的 `globalVariables` 变量注册表（支持变量级作用域声明）；Vamis 映射根 `data` 使模板与表单值直接消费 |
| 外观 `themeCss` 与动画组 | 已接区域 `*ClassName`、Page/Form/Panel/Container/Tabs 的默认态 `themeCss` 背景/文字颜色字段（画布经预览克隆体补 `id` 即时变色）以及 Page `css` 自定义样式 JSON | Amis 有完整可视化样式构建器（多状态 `:hover`/`:active`/`:focused`/`:disabled`、圆角/边框/阴影组合控件）、`动画` 分组（进入/强调/悬浮/退出动画）；Vamis 未接多状态与动画面板，不放假开关 |
| 选择抽屉缩略图 | 「选中组件插入到 / 更改组件类型」抽屉为带图标的富卡片（描述 + 本站「详情」链接）；插入抽屉为紧凑图标网格卡片 | Amis `InsertSubRendererPanel` 用 `<RendererThumb>` 实时渲染组件缩略预览；Vamis 用静态图标缩略框避免同屏挂载上百个真实组件实例导致卡顿 |
| 上下文数据弹窗内容 | 工具条首枚「上下文数据」打开只读 JSON 弹窗展示当前节点运行时数据域 JSON（渲染器 `props.data`，含数据域元键），支持关闭；无独立数据域时回退节点 Schema JSON | Amis `amis-editor-core/src/plugin/DataDebug.tsx`（`order: -1000`）打开数据查看表单展示 `comp.props.data`（可编辑回写部分上下文） |
| 事件 `配置动作（旧版）` 与条件规则构建 | 「事件」页为紧凑「添加事件」下拉 + 事件条目折叠 + 单动作配置弹窗；执行条件 `expression` 用文本表达式字段 | Amis 事件页部分组件另有「配置动作（旧版）」入口和可视化条件构建器；Vamis 用结构化动作弹窗与表达式文本 |
| 移动 iframe 内浮层与抽屉拖拽 | 画布业务 Dialog / Drawer / Sheet 已 portal 进 iframe `body` 并约束在手机屏内；默认弹层关闭按钮与 `closeOnEsc: true` 的 Escape 均已实测通过，宿主指针自动恢复 | `component/IFramePreview.tsx` 用 `react-frame-component` 在 iframe 内整树渲染。Vamis 弹层拖拽位置与 body scroll lock 仍读取宿主 window/document（不影响弹层渲染与关闭） |
| 画布尺寸 | 画布宽/高拖拽手柄与「自适应」重置（Vamis 扩展） | Amis 编辑器只提供左右面板宽度拖拽（`WidthDraggableBtn`），没有画布宽高拖拽 |
| 移动手机壳 | 395×812 外框（内容 375），10px `#222` 边框、30px 圆角 | `scss/editor.scss` `.ae-Preview-body.is-mobile` 为 10px `#222` 边框、30px 圆角、内容宽度 375 |


## 明确未接

以下为本轮 P0–P2 执行后**仍未接**的真实缺口（其余曾列未接项——API 齿轮弹层、KV 键值对编辑器、选项/标签页/列列表编辑、属性「状态」组与表单项「校验」组、CRUD 外层五页签与列点选列面板、区域 `themeCss` 默认态颜色、移动 iframe 业务弹层入 iframe、视图结构大纲/弹窗列表/搜索、全局变量面板、左侧内嵌源码、上下文数据入口、区域胶囊、祖先面包屑、多选、快速构建字段重建、113 项物料与描述/详情链接、抽屉 `preferTag` 与多 tags 等——均已交付并在上文与验证规格 §8 实测）：

- Amis DSBuilder 数据源可视化向导（Form「使用场景 / 数据源」`feat` / `dsType` 状态机、拖拽建表单项与接口联动）。
- 可视化校验规则构建器（`rules` 图形化规则树编辑）与 `validateTrigger` 枚举下拉（当前 `rules` 用 JSON 文本编辑，触发方式用 `validateOnChange` 开关）。
- `themeCss` 可视化样式构建器高阶项：多状态（`hover` / `active` / `focused` / `disabled`）编辑、边框/圆角/阴影组合控件、`themeCss` 代码编辑面板（当前默认态颜色字段用颜色文本输入，支持 hex / rgb / CSS 变量）以及 `动画` 分组（进入/强调/悬浮/退出动画）。
- 选择抽屉的 `<RendererThumb>` 实时组件缩略图（当前为静态图标卡片 + 描述 + 详情链接）；工具条与右键各组件逐字段的剩余非通用差异（如 `input-text` 的计数器/AddOn 专用面板组、`table` 中文名「原子表格」差异、事件旧版「配置动作」入口）。
- `renderMethod` / VNode `RegionWrapper` 等 React 专用扩展点。
- `beforeResolveJsonSchema` / `afterResolveJsonSchema` 钩子与外部 `$schemaUrl` 提示源（内置组件 type 感知提示已接）。
- 插件市场、多人协作和可视化逻辑编排。

更细颗粒度的逐组件对标条目、优先级（P0 / P1 / P2）与验收标准持续维护在仓库 `docs/superpowers/plans/2026-12-25-vamis-editor-alignment-todo.md`。

需要嵌入运行时而不是编辑器时，使用 [快速开始](/start/getting-started) 或 [JS SDK](/start/sdk)。
