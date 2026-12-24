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
- 工具条「更多」菜单提供非空区域的「清空容器 / 清空区域」操作，管理器方法为 `emptyRegion(id, region)`。

## 组件物料与图标

左侧系统组件物料使用 Amis 插件同源 SVG（内联为 16×16 `currentColor` 图标），分组按 Amis 语义排列为「布局容器 / 数据容器 / 表单项 / 功能 / 展示」，支持分组折叠与搜索自动展开。`tpl` 文本属于「展示」，不在「布局容器」中；`form` / `crud`（增删改查）属于「数据容器」。分组项保留编辑器原有的 49 个可插入物料类型，没有为了凑名称扩出未接入物料。搜索同时匹配名称、`description`、`scaffold.type` 和 Amis 插件 `searchKeywords`（并补常用中英文同义词），支持空格分词：例如输入 `email` 或 `邮箱` 会通过 `input-text` 插件的 `input-email` / `邮箱框` 关键词关联到「文本框」，输入 `密码` 也会找到「文本框」。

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

面板字段来自组件 schema 元数据（`panelBodyForType`），全部使用 Vamis 渲染器和 `SchemaRenderer` 自驱，没有另写一套原生表单控件。左侧 49 个物料类型均有专属面板；页面 Schema 中不在物料架上的 `input-email` / `input-password` / `input-url` / `action` / `table` / `collapse` 等也有对应的只读物料架隐藏插件，选中后能正常显示属性面板，不会落到「暂无属性配置」。另有 `table` 等扩展元数据通过同一路径提供面板。

面板按外层「属性 / 外观 / 事件」三页组织，分组为整宽折叠条，内容使用横向表单标签和原生输入、选择、开关等控件；样式集中在编辑器专用 `panel.css`，不影响运行时默认皮肤。字段名保持真实 Amis schema 字段，只暴露 Vamis 运行时实际消费的配置；中文标签与选项与 Amis 插件语义对齐。

- **实时回写**：字段变化经 `ValueHost` 调用 `EditorManager.updateField` 立即写入当前节点并刷新画布；空值 / 非法数值清理对应键，`style.width` 等嵌套路径同样生效。`pipeIn` / `pipeOut` 在面板层执行一次后从子控件副本移除，避免二次转换。JSON 字段非法时不回写，空文本删除该字段；`false` / `0` / 数组不会被默认值覆盖，撤销 / 重做后面板随当前 schema 重算。
- **Form**：属性页按「数据源 / 基本 / 提交设置 / 组合校验 / 高级」分组，覆盖 `initApi` / `api` / `initAsyncApi` / `asyncApi`、`autoFocus`、`persistData` / `persistDataKeys`、`canAccessSuperData`、`submitText`、`submitOnChange` / `submitOnInit`、`resetAfterSubmit`、`preventEnterSubmit`、`closeDialogOnSubmit`、`redirect` / `reload`、`rules`、`debug` 等运行时已消费字段；外观页提供 `mode`、`labelAlign`、`labelWidth`、`columnCount`、`wrapWithPanel`、`affixFooter` 与通用样式 / 状态。`persistData` 开关会在面板侧转成非空字符串缓存键并删除关闭态的键，Form 的缓存键同时支持运行时动态开启与关闭。
- **CRUD**：属性页按「常规 / 批量操作 / 接口 / 其他」分组提供查询条件（`filter` 的 `pipeIn` / `pipeOut` 保留默认查询表单往返）、选择、主键、`bulkActions` / `itemAction`、数据接口、`loadDataOnce`、快速保存接口、分页和值/标签字段；外观页提供展示模式、分页、列显隐、工具栏与样式 / 状态。`itemActions` 悬浮行操作在当前 Vamis CRUD 运行时未消费，因此不放进面板充当假配置。
- **快速构建**：Form / CRUD / `input-table` 的 `scaffoldForm` 支持 `canRebuild` 且物料点选时 `canSkip`；通过工具条锤子或右键「快速构建」打开配置对话框时保留原有 `body` / `columns` 等子树。
- 仅覆盖 Vamis 原生控件可直接表达的字段；Amis 的 API 配置弹层、规则构建器和 `themeCss` 可视化面板尚未复刻。Amis Form 插件里的 `feat` / `dsType` 属于编辑器数据源向导状态，Vamis 运行时并不消费，因此不在面板中伪造这两项。

### 事件动作设计器

`event-editor` 通过 Vamis `SchemaRenderer` 渲染，读取当前组件的 `type` 后给出可用事件：

- 事件列表支持 `click` / `change` / `focus` / `blur` / `mouseenter` / `mouseleave` / `enter`，表单补充 `submit` / `submitSucc` / `submitFail` / `inited` / `initApiFinished` / `asyncApiFinished`，CRUD 补充 `itemClick` / `rowClick` / `rowDbClick` / `columnToggled` / `quickSave*` 等。
- 每个事件可配置防重（`debounce.wait`）与埋点（`track.id` / `track.name`），对应运行时 `runOnEvent` 已消费字段。
- 动作支持轻提示、发送请求、对话框、抽屉、设置值、刷新组件、复制内容、跳转链接、页面跳转、确认弹窗、提交/重置表单、关闭对话框/抽屉/弹层、广播事件与自定义脚本（需 `env.trusted`）。动作参数按 `actionType` 切换，JSON 字段实时校验；可增删、复制与上下排序。
- 每个动作都可设置公共的执行条件（`expression`）与确认文案（`confirmText`）。

### 区域占位与插入区域

空的内容区会渲染虚线占位（例如「内容区」）。点击占位会选中父节点；把组件或树节点拖到占位上会插入/移动到对应区域。新增组件优先进入 `body` / `items` / `buttons` 等内容区，而不是 Page 的工具栏或边栏；多区域容器可在选中工具条「更多」菜单的「插入区域」子菜单显式选择工具栏、边栏或内容区。

Page 在设计模式下默认铺满预览视口（四周留 16px），并默认显示标题栏、工具栏、边栏和内容区；空的工具栏 / 边栏只在预览克隆体里显示「工具栏」/「边栏内容」占位，不会写进 `EditorManager` 的业务 Schema。「区域展示」复选框使用 `joinValues: false` 写入区域名数组，显式数组下 `Page` 按 `regions` 实时显示/隐藏对应区域：取消「内容区」立即隐藏正文且保留原 `body` 数据，重新勾选即恢复，撤销 / 重做也会同时恢复画布与复选状态。面板里依赖数组的 `hiddenOn` 使用 `ARRAYINCLUDES`（例如取消边栏时同时隐藏边栏宽度、最小/最大宽度、固定和位置设置）。

### 移动预览与拖拽改尺寸

- 移动画布使用**同源 iframe** 渲染 Vamis，复制宿主样式与主题类并监听主题变化；`env.mobileUI: true`、`env.getModalContainer` 指向 iframe 文档。iframe 内的点击、右键、拖拽与快捷键会转发回编辑器，画布选中态继续生效。手机壳默认外宽 395（内容 375）、高 812，对齐 Amis 移动预览的 10px `#222` 边框与 30px 圆角。
- 画布右侧 / 底部 / 右下角提供拖拽手柄，可改宽度、高度或同时改宽高；工具条显示当前尺寸并可「自适应」重置。
- 左侧组件面板与右侧属性面板提供拖拽分隔条；右侧面板默认 280px、最小 260px、最大 600px，与 Amis `WidthDraggableBtn` 的约束一致。
- 移动预览的 iframe 使用同源文档复制样式，不是独立构建入口；`@maxid-open/vamis-ui` 的 `Dialog` / `Sheet` 仍经 Vue Teleport 挂到宿主文档，因此移动预览中打开对话框/抽屉时不会裁在手机壳内。挂载到 `env.getModalContainer` 的 Vamis 浮层会进入 iframe。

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

确认后才会插入节点。`canRebuild: true` 同时启用选中节点的“快速构建”；`canSkip: true` 表示点左侧物料直接插入、只在「快速构建」时打开该表单（内置 Form / CRUD / `input-table` 使用此模式）；`pipeIn` 可在重新构建时把现有 Schema 转成表单值。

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

- **选中 `toolbarPopover`**：不再占用画布顶部固定横条，而是贴合选中节点上缘（上方空间不足或贴近预览边界时按可用区域下翻），左侧显示可点击父级和当前组件名，右侧为 24px 高的 Amis 图标工具条。内置项有「向前插入组件」「向后插入组件」（弹出可搜索组件选择层，按 before/after 插入）、「快速构建」（有 `scaffoldForm` 时）、「删除」和「更多」。「更多」单击直接打开完整右键菜单，并附带多区域「插入区域」、非空区域清空和插件自定义文本工具项；带 icon 的自定义 `ToolbarItem` 直接显示在主工具条。
- **右键菜单**：顺序与 Amis 对齐为「选中当前 / 选中层级 / 取消选中 → 向前、向后移动 → 重复一份 / 复制配置 / 剪切配置 / 粘贴配置 / 删除 → 撤销 / 重做 → 插入组件 / 替换组件 / 快速构建（适用时）」，带分隔线、边界禁用、剪贴板状态判断和 30px 行高。右键非激活节点不会先抢走当前选中；「选中层级」按指针命中的节点到祖先链生成子菜单。「插入组件」按区域展开组件子菜单并直接插入，「替换组件」展开组件子菜单直接替换。子菜单位置每次展开直接从触发项 DOM 矩形计算，支持右缘翻转与上下边界收防；鼠标切换兄弟子菜单带约 120ms 悬停意图延迟，指针进入当前子菜单立即取消待切换定时器，斜线移向深层子项时不会误切到相邻菜单项。桌面画布与移动 iframe 都能打开菜单，iframe 坐标会换算到宿主视口并做边缘防溢出。
- **快捷键**：支持 `Cmd/Ctrl+Z`、`Cmd/Ctrl+Shift+Z`、`Cmd/Ctrl+S`、`Cmd/Ctrl+P` 和 `Cmd/Ctrl+↑` / `Cmd/Ctrl+↓` 移动、`Delete` / `Backspace` 删除及 `Escape` 关闭菜单或插入选择层。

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

顶部「源码」或左侧源码入口打开按需加载的 Monaco 弹窗，提供 **YAML / JSON 两个 Tab** 并实时同步，不与右侧属性面板争夺常驻空间。YAML 使用 1.2 Core Schema。

解析失败时显示具体错误，画布和另一格式保留上一份有效内容，不会把半棵错误树交给运行时。对象输出会经过 `isHiddenProps` 和内部字段清理。

## 与 Amis 的差异

| 差异 | Vamis | Amis 6.13.0 / 源码依据 |
|------|-------|------------------------|
| 编辑器外壳 | `@maxid-open/vamis-ui` 外壳，保留站点顶栏 / 示例选择器 / 源码入口；左右面板宽度默认 260 / 280，右侧 260–600 可拖 | `amis-editor-core/src/component/base/WidthDraggableBtn.tsx` 最小 260；`_rightPanel.scss` 280 / 最大 600；`_leftPanel.scss` 308（48 图标栏 + 260 内容） |
| 物料数量 | 保留原有 49 个可插入物料，按 Amis 五类名称分组；另有非物料类型的隐藏插件补属性面板 | Amis 内置物料库还含表格2.0、服务、更多布局与表单项（`plugin.ts` / `plugin/*.tsx` `tags`）；本轮不扩物料范围 |
| Form 数据源向导 | 直接编辑 `initApi` / `api` / `initAsyncApi` / `asyncApi`，不暴露 `feat` / `dsType` | Amis `plugin/Form/Form.tsx` 数据源面板使用 `feat` / `dsType` 驱动 DSBuilder 生成表单项和接口；Vamis Form 运行时不消费这两个插件向导状态 |
| CRUD 面板层级 | 编辑器固定外层「属性 / 外观 / 事件」，把 Amis 的常规、批量操作、接口、其他收进属性页分组 | `plugin/CRUD.tsx` `panelBodyCreator` 为「常规 / 接口 / 外观 / 事件 / 其他」；Vamis 外层三页是现有工作区架构 |
| 专用配置弹层与字段 | `api` / `rules` / `options` 等用 URL / 文本或 JSON 编辑，字段集限 Vamis 运行时消费项 | Amis 使用 `ApiControl`、规则构建器、条件/联动和 `themeCss` 面板；本轮只对齐字段名、分组与可用选项的实时回写 |
| 插入与替换 | 右键或工具条插入在子菜单 / 轻量组件选择层直接插入；替换在组件子菜单直接替换 | `BasicToolbar.tsx` 先展示区域（必要时），再通过 `showInsertRendererPanel` / 替换面板打开抽屉式物料选择；交互结果相同，载体不同 |
| 上下文数据图标 | 未在工具条放 Amis 的 `fa fa-bug` 入口 | Amis 由独立 `amis-editor-core/src/plugin/DataDebug.tsx`（`order: -1000`）加入「上下文数据」数据查看弹窗，Vamis 尚无对应编辑器面板 |
| 事件动作编辑 | 行内卡片直接编辑事件、动作与公共字段 | `renderer/event-control/index.tsx` 使用事件/动作弹窗与 `action-config-dialog.tsx`；Vamis 按现有 `SchemaRenderer` 面板架构增量实现，未做逐项弹窗复刻 |
| 移动 iframe 浮层 | iframe 内主内容隔离；`@maxid-open/vamis-ui` Dialog/Sheet 仍 Teleport 到宿主文档 | `component/IFramePreview.tsx` 用 `react-frame-component` 在 iframe 文档内挂载；`env.getModalContainer` 指向 iframe body |
| 画布尺寸 | 新增画布宽/高拖拽手柄与「自适应」重置（Vamis 扩展） | Amis 编辑器只提供左右面板宽度拖拽（`WidthDraggableBtn`），没有画布宽高拖拽 |
| 移动手机壳 | 395×812 外框（内容 375），10px `#222` 边框、30px 圆角 | `scss/editor.scss` `.ae-Preview-body.is-mobile` 为 10px `#222` 边框、30px 圆角、内容宽度 375；Amis 高度随预览区伸缩 |

## 明确未接

- Amis 全量内置物料扩充、API 配置弹层、校验规则构建器、`themeCss` / 联动样式控件与事件动作弹窗的逐项复刻。
- 工具条「上下文数据」数据查看弹窗（`DataDebug`）与编辑器内 VNode 上下文链重建。
- `renderMethod` / VNode `RegionWrapper` 等 React 专用扩展点。
- 移动 iframe 内 `@maxid-open/vamis-ui` Dialog / Sheet 的 portal 容器透传；当前仍挂到宿主文档。
- `beforeResolveJsonSchema` / `afterResolveJsonSchema` 与外部 `$schemaUrl` 提示源。
- 插件市场、多人协作和可视化逻辑编排。

需要嵌入运行时而不是编辑器时，使用 [快速开始](/start/getting-started) 或 [JS SDK](/start/sdk)。
