---
title: 可视化编辑器
---

# 可视化编辑器

::: warning 实现进度 80% · 进行中
插件协议、组件物料 / 大纲 / 画布 / 属性工作区，以及设计态区域占位、选中与区域高亮、API 与 remark 弹窗、事件与外观构建器、四类快速构建向导、拖拽反馈、锚定快速配置和当前节点源码等主路径均已落地。第二轮对标 TODO 的 P0/P1/P2 细化项与 5 项旧回退项（合计 41 项未勾待办）已全部完成，收口证据见仓库 [对标 TODO 第 10 节](../../../docs/superpowers/plans/2026-12-25-vamis-editor-alignment-todo.md)。动画引擎、完整 DSBuilder 拖拽、校验规则构建器等高级子系统仍未接，进度保持 **80% 进行中**，不宣称完整复刻 Amis Editor。
:::

`@maxid-open/vamis-editor` 基于 Vamis 运行时提供可视化编辑器。它沿用 Amis Editor 的插件协议主路径，使用 Vue 响应式状态，不依赖 React、MST 或 `amis-editor-core`。

编辑器界面优先使用 Vamis `SchemaRenderer` / 渲染器与 `@maxid-open/vamis-ui` 原语：属性、外观、事件和构建向导表单由 `SchemaRenderer` 自驱；专用复合控件通过 `registerRenderer` 注册（`panelCustomControl: true`）并经 `useValueHost().setValue` 写回数据域，不再用临时裸 HTML 文本框、下拉框或开关拼装表单。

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

为兼容早期 Vamis 骨架，`modelValue` 仍接受 YAML / JSON 字符串。字符串模式保留 IR 信封；对象模式的 `change` 始终返回不带 `$$id`、`__editorPath` 等编辑器内部字段的 Schema。

## 属性与事件

| 属性 | 类型 | 说明 |
|------|------|------|
| `value` | `SchemaObject` | 当前 Schema，配合 `@change` 使用 |
| `modelValue` | `SchemaObject \| string` | 对象或 YAML / JSON 字符串，支持 `v-model` |
| `preview` | `boolean` | 预览模式：隐藏左右面板与设计态选中/拖拽，保留 48px 顶栏并将按钮切换为「编辑」，退出预览后画布高度恢复稳定，支持 `v-model:preview` |
| `autoFocus` | `boolean` | 默认选中根节点 |
| `isMobile` | `boolean` | 使用移动画布（同源 iframe 隔离，附机型 / 尺寸 / 缩放工具条），支持 `v-model:isMobile` |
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

与 Amis 的 React 实现不同，Vamis 不篡改组件原型或包裹 React VNode。容器区域由插件的 `regions` 声明和 Schema 路径共同定位；设计态占位与预览样式 id 只写入画布预览克隆体（`previewWidget`），不写回业务 Schema。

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
- `label` 用于区域操作名称与占位文案。
- `accept` 可拒绝指定节点；全局 `onDndAccept` 还能统一拦截。
- 管理器清空区域方法为 `emptyRegion(id, region)`。`container` 类型节点的右键菜单提供「清空容器」（空 `body` 时禁用）；右键区域占位提供「插入组件 / 清空 / 粘贴」；区域高亮胶囊上的 `×` 同样调用 `emptyRegion`，可撤销且不切换选中节点。

## 组件物料与图标

左侧「系统组件」物料使用 Amis 插件同源内联 SVG（16×16 `currentColor`），按五组与侧栏顺序排列：「布局容器（11）/ 数据容器（4）/ 表单项（48）/ 功能（17）/ 展示（33）」，共 **113 项**——包含 Amis 基础侧栏除 demo `my-renderer` 外的 **109 个物料类型**，并保留 4 个 Vamis 补充物料（`wrapper`、`tree-select`、`breadcrumb`、`remark`）。这些 `type` 均已注册运行时渲染器。`tpl` 归「展示」，`form` / `crud` 归「数据容器」。

物料均带中文 `description` 与指向本站文档路由（`/components/...`）的 `docLink`。物料卡 hover 时右侧显示 16×16 `editor-help` 问号，悬停打开 vamis-ui `HoverCard` 富提示，展示标题、描述、「详情」链接；配置了 `previewSchema` 的物料还会在提示内渲染静态实时预览。支持分组折叠、搜索自动展开、`searchKeywords` 与中英文同义词分词搜索（如输入 `email` / `邮箱` 命中「文本框」）。

「自定义组件」页签与系统组件互斥：`isBaseComponent` 为真值的进「系统组件」，`false` 或未填写的宿主插件进「自定义组件」。该页签内置 **14 个布局预设**（常见布局 12 项 + y/x 轴滚动容器 2 项），点击即插入真实嵌套 Schema；宿主物料按 `tags` 数组跨组归组，列表 key 为 `${group.title}:${item.id}`。

### 左轨与左面板形态

- **左轨四枚纯 SVG 按钮**：48×48 图标按钮，无 10px 中文小字，依次为组件（`editor-renderer`）、全局变量（`global-var`）、视图结构（`editor-outline`）、代码（`editor-code`），纵向排布并配自定义黑色浮层 tooltip（`data-tooltip`），不再使用原生 `title` 或底部文本 `</>` 按钮。
- **悬浮模式图钉**：左面板标题栏右侧图钉（`editor-no-fixed` / `editor-fixed`）切换悬浮模式；开启后左面板以 `position: fixed` 脱离文档流，画布扩宽并保留 48px 图标轨，图钉与「更多」菜单层级在模态弹窗打开时自动降到遮罩之下。
- **全局变量面板**：左轨第 2 枚打开全局变量键值编辑，绑定根 `schema.data`，修改后画布 `${变量名}` 即时解析并支持撤销重做（与 Amis 独立 `globalVariables` 注册表的差异见下表）。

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

`context` 包含 `node`、`schema`、`info`、`path` / `schemaPath` 和当前 `selections`。面板由 `SchemaControls` 通过 Vamis `SchemaRenderer` 渲染：既支持文本、数字、多行、选择、开关、Tabs、折叠分组、`event-editor` 等内置渲染器，也支持通过 `registerRenderer` 注册的专用面板控件；字段 `name` 支持 `style.width`、`themeCss.baseControlClassName.background` 这类点路径。`type: 'json'` 字段解析合法后才回写，非法 JSON 保留上一份有效值并在控件内提示。

插件还可以实现 `buildEditorPanel(context, panels)`，或通过编辑器的 `onBuildPanels` 统一增改面板。

### 面板元数据、接口与提示控件

113 个系统物料、14 个布局预设与常用非物料类型均有面板元数据（`panelBodyForType`），未单列的注册类型由隐藏兜底插件（`fallback-plugin.ts`）提供通用字段与「状态」组。外层页签由面板顶层 `tabs` 动态驱动：多数组件为「属性 / 外观 / 事件」，CRUD 为「常规 / 接口 / 外观 / 事件 / 其他」，切换节点时若当前页签不存在则回落到第一个页签。

- **实时回写**：字段变化经 `ValueHost.setValue` → `pipeOut` / JSON 解析 → `EditorManager.updateField` 写回当前节点并刷新画布；空值 / `NaN` 清理对应键，点路径经 `setByPathCopy` 写回嵌套对象。`pipeIn` / `pipeOut` 只在字段映射层执行一次，避免重复转换；撤销 / 重做后面板随 Schema 重算。分组为 31px 折叠条，开关与按钮组右对齐。
- **通用「状态」组与表单项「校验」组**：属性页状态组提供 `可见`（`visible`）、`条件`（`visibleOn`）与运行时会消费 `disabled` 类型的 `禁用` 开关。表单项「校验」组提供 `必填`（`required`）、`接口校验`（`validateApi`）、`值变化时校验`（`validateOnChange`），均由 Form 运行时消费；`rules` 用 JSON 字段编辑，不摆放运行时不消费的 `validateTrigger` 假下拉。
- **接口「高级设置」弹窗（`api-config-control`）**：接口字段右侧齿轮打开 800px 宽「高级设置」`Dialog`（线型三页签）：
  - **接口设置**：GET / POST / PUT / PATCH / DELETE 五档按钮组（`button-group-select`）、`url`（必填）、`sendOn` 发送条件、`dataType`（JSON / FormData / Form）、`silent` 静默请求、`cache`（开启默认写 `3000`，可编辑毫秒数）、`responseType`（文件下载写 `'blob'`）、`replaceData`。
  - **HTTP配置**：`headers` / `data` / `responseData` / `query` 查询参数支持键值行与 JSON 两种编辑方式及数据映射开关（`{"&": "$$"}`），另有 `requestAdaptor` 请求适配器与 `adaptor` 返回适配器。查询参数写入运行时真实消费的 `api.query`（旧 `api.qs` 数据读入时自动迁移并删除 `qs` 键）。适配器字符串代码体仅在 `env.trusted === true` 时执行，弹窗内显示安全提示。
  - **提示信息**：`messages.success`（请求成功）与 `messages.failed`（请求失败）文案。

  确认时基于原接口对象克隆后合并补丁（`buildConfirmedApi`），保留未编辑的扩展键、适配器和其它配置；URL 为空、缓存毫秒数非法或映射 JSON 非法时不关闭弹窗并自动定位到出错页签。接口控件内部同样使用 vamis-ui `Input` / `Button` / `VamisSwitch` 与 `Tabs` 组合，不混用裸 HTML 下拉框。Page 运行时已消费 `initApi.silent` 与 `initApi.messages`（`packages/vamis/src/renderers/Page.vue`），静默请求不显示 loading 遮罩与非静默提示，配置成功/失败文案按规则提示。
- **键值对、列表与列编辑**：`kv-data-editor` 编辑 `schema.data`（过滤 `$` 开头内部键），经内核数据域增量合并让 `${key}` 实时解析而不覆盖用户已输入的其它字段；`list-items-editor` 支持 `options` / `tabs` / `columns` / `buttons` 的增删、排序与行内字段编辑。点击表格或 CRUD 表头 `<th>` 可选中对应列节点（`columns.M`），列面板提供 `label`、`name`、`width`（数字补 `px`）、`align`、`sortable`、`fixed` 与 `className`。
- **Form / CRUD 面板**：Form 属性页为「数据源 / 基本 / 提交设置 / 组合校验 / 高级 / 状态」，外观含布局（`normal` / `horizontal` / `inline` 三档 `mode`）、列数与区域外观；`persistData` 开关转换为非空缓存键并在关闭时删除。CRUD 外层为五页签，页内用折叠组组织「常用设置 / 接口配置 / 基本样式 / 事件动作 / 状态与数据映射」；`itemActions` 悬浮行操作在 Vamis CRUD 运行时不消费，未放进面板充当假配置。Form 面板的 `mode: 'flex'` 与 `colSize` 编辑未接（普通表单项宽度 `size` 已接，见「明确未接」）。

### 外观与主题样式构建器

运行时遵循 Amis `themeCss` / `wrapperCustomStyle` 契约：组件有显式 `schema.id` 时注入对应样式。编辑器画布只在预览克隆体 `previewWidget` 上按节点路径补确定性 `id: "u:ve-*"`，使改色、改边框或改间距能即时在画布生成类名与 `<style>` 生效，而不把预览 id 写入业务 Schema。

外观字段不再使用颜色文本框或 JSON 手写样式，而是复用一组经 `registerRenderer` 注册的专用构建器（`panel-special-controls.ts`），内部优先使用 `SchemaRenderer` 字段 Schema 与 vamis-ui 原语：

- **颜色（`theme-color-control`）**：色块触发器 + 弹层，支持「主题颜色 / 自定义颜色 / 渐变 / 图片」四页签（边框、阴影等小色块按场景显示「主题颜色 / 自定义颜色」两页签），主题颜色带色板搜索与常用颜色预设，支持 `var(--colors-*)` 主题变量预览与写回，兼容 `background:default` 等含状态后缀的键格式。
- **状态联动（`theme-base-fields`）**：`needState` 区域提供状态切换（如「常规 / 悬浮 / 点击」或输入框的「常规 / 悬浮 / 选中 / 禁用」），写入 `themeCss.*.<prop>:<default|hover|active|focused|disabled>` 后缀键，不留 `__editorState` 临时键；Panel 基本样式与 Form 区域等 `needState: false` 区域直接写不带 `:default` 后缀的键。
- **边框 / 圆角 / 边距（`theme-border-control` / `theme-radius-control` / `theme-padding-control`）**：结构化盒模型控件——四向边框十字定位与宽度、线型、颜色编辑；统一 / 四角圆角切换；外边距 / 内边距并列或四向分别配置。写回的 `top-border-width`、`top-left-border-radius`、`marginTop` / `paddingTop` 等对象键由 `custom-style.ts` 直接消费。
- **阴影（`theme-shadow-control`）**：默认只显示棋盘预览块与阴影预设下拉；通过齿轮或自定义值展开多层阴影编辑，支持外阴影 / 内阴影（`inset`）增删与参数修改，写回标准 CSS `box-shadow` 字符串。
- **字体（`theme-font-control`）**：编辑字号、字重、字色、行高倍数（写无单位字符串如 `'1.5'`）等属性，写入 `themeCss.*.font:<state>` 对象。
- **区域外观组与自定义 CSS（`css-code-editor`）**：Page、Panel、Form、`input-text`、Button 的区域分组名称、顺序、默认展开态与 `hide*` 裁剪按 `theme:base` 结构组织，并按 `schema.regions` 显隐区域组（`description` / 文本 `addOn` 存在时再显示「描述样式」「AddOn样式」）。自定义样式使用内嵌 Monaco CSS 编辑器（防抖写回、Textarea 回退），编辑声明后写回 `wrapperCustomStyle[选择器]` 对象，或由 `buildCssBlock` 编译安全 CSS 字符串（`page.css` 同时支持 CSS 字符串与对象映射，拦截 `@import` / `expression` 等危险内容）。
- **运行时消费补齐**：`Page` / `Form` / `Panel` / `Container` / `Tabs` 等接入共享 `useCustomStyle` 管道；表单项 `descriptionClassName`（`FormItem.vue`）、文本框 `addOnClassName`（`form/InputText.vue`）、按钮图标 `iconClassName` 与 `iconSize`（`Action.vue` + `custom-style.ts`）均已挂载消费并可在画布实测计算样式。

`动画` 完整动画引擎未接入，外观面板不展示无运行时支撑的进入/强调/悬浮/退出动画假开关（组件自身已有的真实 `animate` 字段不在此列）。

### 事件动作设计器

`event-editor` 由 `EventEditor.vue` 渲染，外层不再包多余的「事件动作」折叠条；面板、事件设置弹窗与动作配置弹窗使用 `SchemaRenderer` 和 vamis-ui 组件：

- **添加事件与事件列表**：空态显示云朵插画与「快去添加事件，让你的产品动起来吧」。全宽 256×32 蓝框「添加事件」按钮无右侧箭头，下拉按当前组件类型列出 Vamis 实际派发的事件（剔除旧版所有类型共用的假事件），已添加事件在下拉中禁用并提示「您已添加该事件」。`button` 在 `onEvent === undefined` 时本地预置「点击」条目，未修改前不污染 Schema。每个 32px `#f2f2f4` 事件头右侧有添加动作、删除事件、事件配置、展开/收起四枚图标。
- **事件配置弹窗（防重 / 埋点）**：点击事件头 `event-setting` 打开 500px 独立弹窗「`<事件名>`-事件配置」（无右上角关闭 X，底部「取消 / 确认」）。支持 `事件防重`（`debounce.wait`，0–10000 数字毫秒）与 `事件埋点`（`track.id` / `track.name` 必填），确认一次性写入并保留 `actions`，关闭开关时删除对应键。
- **动作卡片**：展开且存在动作时显示 `#f7f7f9` 动作卡（拖拽手柄、动作名、参数摘要、设置 / 复制 / 删除图标），支持 HTML5 拖拽在同一事件内重排，空动作展开时不显示多余底部大按钮。
- **动作配置弹窗（`EventActionDialog.vue`）**：800px 宽、标题「动作配置」、无页签，内面板 750×420 左树右栏：
  - 左侧「执行动作」提供搜索框与可搜索的 **5 组分组树**（`页面 / 弹窗消息 / 服务 / 组件 / 其他`），收录经核对运行时真实支持的 **18 种动作**（含 `download`）。提交过的动作按使用次数在标题行显示「常用动作」标签（`localStorage` 前 5）。
  - 右侧包含「动作说明」（带 `?` 提示）、「动作描述」（`description`，`maxLength: 512` 计数）、「基础设置」（当前动作参数表单）与「高级设置」（`ignoreError` 忽略/不忽略/预设三档、`stopPropagation` 阻断条件、`expression` 执行条件，以及运行时也支持的 `confirmText`）。未选动作显示「请选择执行动作」，无参数动作显示「无配置内容」。
  - 动作参数由 `EventSchemaForm` 用 `SchemaRenderer` 渲染；JSON 类参数使用 `event-json-field` 自定义渲染器（`registerRenderer` + `useValueHost`）写回。底部「确认」校验必填项（如 toast 的 `msg`）后一次性写回 `onEvent`，「取消」丢弃草稿。参数写入运行时真实读取的路径（如 `confirmDialog` 的 `args.msg` / `args.title`），导出 Schema 不混入 `$$id` 或 `__*` 编辑器私有字段。

## 区域占位、选中高亮与预览

- **激活才注入的可缺省占位**：Page 的 `toolbar` / `aside` 仅在 Page 自身选中或拖入命中时向画布克隆体临时注入占位，未选中或选中其它组件时不挂载对应占位 DOM，也不强写业务 `regions`。显式声明了 `regions` 的 Page 只显示已启用区域；「区域展示」复选框以 `joinValues: false` 写入区域名数组，取消「内容区」隐藏正文并保留原 `body` 数据，重选即恢复。
- **Form 操作区、Tabs 与容器占位**：选中 Form 且 `actions` 为空（且未关闭 Panel 包裹、保留提交文案）时注入「操作区」占位替换默认提交按钮，取消选中恢复提交按钮；Panel 空 `actions` 不显示占位。`Tabs` 仅在自身激活或拖入命中且 `toolbar` 为空时注入 34px「工具栏」占位。普通空 `body` / `items` 使用中文区域名（如 flex 显示「子节点集合」而非英文 `items`）与对应区域高度，占位可点选父节点并接收拖入。
- **独立选中 / hover overlay**：`EditorSelectionOverlay` 用独立于组件 DOM 的固定定位层绘制高亮——选中为 `2px solid rgb(32, 93, 217)` 加 `rgba(32, 93, 217, 0.05)` 底色，hover（非已选中节点）为 `1px dashed rgba(32, 93, 217, 0.75)` 虚线，多选另有虚线框。查找节点时跳过共享父 path 的占位 wrapper，移动 iframe 内坐标按缩放换算回宿主视口；不再给组件 wrapper 叠加 Tailwind `ring`，也不会因空路径造成根节点常亮蓝环。
- **区域高亮（rhlbox）命中才显示**：`EditorRegionHighlight.vue` / `region-highlight.ts` 仅在 `activeRegion`、`hoverRegion` 或 `dropRegion` 命中对应区域时绘制该区域的高亮框与标签胶囊，不再因容器选中常亮全部区域，也不混入父容器同 key 区域或用整个容器根节点兜底。
- **预览切换与顶栏**：顶栏左侧为品牌名，中间是 PC / 手机两枚纯图标切换，右侧为快捷键图标按钮与 72×32「预览 / 编辑」按钮。进入预览隐藏左右面板和画布编辑外壳，保留顶栏原地切换，退出后画布视口高度稳定恢复（`stage-viewport.ts` 跟踪当前舞台 DOM）。点击快捷键图标打开「当前可用快捷键」弹窗。画布下方保留 23px 祖先面包屑，节点显示当前组件标签并支持点击跳选祖先与同级兄弟下拉切换。
- **选中工具条与面包屑文案分工**：工具条默认只显示当前组件名（如「文本框」「表单」），完整祖先路径由 23px 面包屑展示。工具条贴合选中节点上缘（上方空间不足自动下翻），按钮统一使用 `data-tooltip` 黑色浮层提示；「更多」菜单与右键菜单一致。
- **上下文数据**：工具条首枚「上下文数据」打开 800px `ContextDataDialog`：左侧列出「当前 / 上层 / 上 N 层」数据链层级，点击切换右侧数据域；右侧为可折叠只读 JSON 树（`ContextJsonTree`，默认折叠到 2 层），过滤 `__super` / `__prev` / `__changeReason` 等内部元键，只读查看不写回数据域。

### 拖拽、层级与剪贴板

- **拖拽反馈与左栏联动**：拖动画布节点时显示 3px 蓝色插入指示线（`data-drag-indicator`）与目标位置反馈，拖拽过程中隐藏选中工具条并收起常驻干扰；仅选中节点可拖，无额外常驻 `⋮` 手柄。拖拽开始时左侧面板强制切到「视图结构」投放视图（`EditorOutlineDrop` 显示「可拖入以下区域固定拖入容器」与区域投放行），结束后恢复原面板；新物料拖出使用自定义 MIME 与 `effectAllowed="copy"`，内部移动使用 `move`。
- **重叠层级「选中层级」**：右键「选中层级」子菜单通过 `document.elementsFromPoint` 收集指针处自上而下命中的节点（含非祖先的重叠兄弟并去重），以组件标签展示，点击即可选中重叠在下方的节点；「选中当前 / 选中层级」等菜单项边界禁用正确。
- **剪贴板与大纲区域菜单**：继续使用编辑器内部 `clipboardData`。复制 / 剪切成功弹出「配置项已复制 / 配置项已剪切」toast，空剪贴板粘贴提示「剪切板内容为空」；「粘贴」向区域 `addChild` 插入子组件，「粘贴配置」用 `replaceChild` 替换目标节点，禁用条件包含父级非数组检查。大纲区域行右键也传 `region` 参数，可触发「插入组件 / 清空 / 粘贴」。子菜单位置按锚点 DOM 实时计算，支持边缘翻转与 120ms 悬停意图。

## 脚手架与快速构建向导

拖入组件时如需先收集配置，可定义 `scaffoldForm`：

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

确认后才会插入节点。`canRebuild: true` 启用选中节点的「快速构建」（工具条锤子按钮与右键菜单）；`canSkip: true` 表示点左侧物料直接插入、只在「快速构建」时打开向导；`pipeIn` 在重建时把现有 Schema 转为表单值，`pipeOut` 把表单值转回目标 Schema。

内置四类快速构建向导由 `EditorScaffoldDialog.vue`（`SchemaRenderer` + vamis-ui）渲染，支持 `stepsBody` 分步状态机、逐步必填校验与底部「跳过向导 / 上一步 / 下一步 / 确认 / 取消」按钮组：

- **Form「表单创建向导」**：使用场景单选（新增 / 编辑 / 查看 / API接口）、数据来源选择（API接口 / 静态数据）、`api-config-control` 接口控件、带字段类型下拉（文本框 / 数字框 / 下拉框 / 日期 / 多行文本框 / 开关）的字段列表与字段增删，以及操作按钮勾选（重置 / 提交 / 取消）。确认一次性重建 `title`、`body` 与 `actions` 并保留未改项的额外键。
- **CRUD「增删改查快速开始-CRUD」**：`apiControl` 接口配置 +「格式校验并自动生成列配置」按钮（`scaffold-fetch-columns` 自定义控件，校验接口格式后拉取并生成列草稿）+ 启用功能多选（新增、查询、批量删除、批量修改、编辑、查看详情、删除）与列配置。
- **`crud2`（表格2.0）两步向导**：`stepsBody: true` 状态机分「数据配置」（数据源、接口、字段与主键）与「功能配置」（工具栏、筛选与行操作）两步，支持 `canSkip` 跳过向导与上一步 / 下一步切换。工具条已提供快速构建入口。
- **普通 `table`「快速构建表格」**：`columns` 多行列配置（字段名称 / 标题 / 类型三控件，类型含纯文本、模板、图片、日期、进度、状态、映射），确认生成表格 `columns`。

所有向导的临时草稿键（`__step`、`__features`、`feat`、`dsType`、`dsTypeDraft` 等）在 `pipeOut` 中清除，不写入导出的业务 Schema。向导提供结构化字段/接口配置，但完整的 DSBuilder 拖拽建表可视化状态机仍未接（见「明确未接」）。`input-table` 也保留独立的「快速构建「表格编辑框」」入口。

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

- **内置工具条按钮**：上下文数据（`order: -1000`）、向前插入组件、向后插入组件、快速构建（有 `scaffoldForm` 的组件）、快速配置铅笔（有 `popOverBody` 的如 `tpl`）、删除、更多。带 icon 的自定义 `ToolbarItem` 直接显示在主工具条；「更多」单击打开与右键一致的菜单。
- **多选（Shift / Ctrl / Cmd）**：按住修饰键点选多个节点进入多选，多个节点显示独立虚线多选框；右键切换为「重复一份 / 取消多选 / 删除」分支，普通单选自动清理多选状态。多选时左轨「代码」源码入口禁用；若已在源码面板发生多选，会自动切回组件面板。
- **右键菜单与区域菜单**：顺序为「选中当前 / 选中层级 / 取消选中 → 向前、向后移动 → 重复一份 / 复制配置 / 剪切配置 / 粘贴配置 / 删除 → 撤销 / 重做 →（有子区域时）插入组件 /（`container` 时）清空容器 / 替换组件 / 快速构建（适用时）」。无子区域的叶组件不显示「插入组件」。区域占位右键提供「插入组件 / 清空 / 粘贴」。桌面画布与移动 iframe 均可打开菜单，iframe 坐标换算到宿主视口并防溢出。
- **插入与替换抽屉**：
  - 「插入组件」抽屉宽 417px，含「系统组件 / 自定义组件」页签与搜索，点击物料立即插入目标区域且抽屉保持打开以便连续插入。
  - 「更改组件类型 / 选中组件插入到」抽屉宽 500px，左侧标签栏 + 右侧单列富卡片（图标、中文描述、本站「详情」链接），支持单击选中后点「替换」或双击立即替换，工具条前/后插入精确按 `beforeId` 插入。
  - 候选集经 `manager.getRenderersForRegion` 按目标区域 `accept` / `hiddenOn` 过滤并应用 `preferTag`（如 Form「表单集合」优先「表单项」、「操作区」置顶「按钮」）；普通区域的分组与顺序与左侧系统物料一致。多 tags 跨组展示且无重复 key。抽屉过渡为 0.3s，焦点限制在抽屉内、Escape 可关闭；与右键菜单互斥。
  - **抽屉遮罩与浮层层级**：当模态 Dialog / Drawer 打开时，`EditorOverlayLayerController` 给宿主 `body` 切换 `.vamis-editor-modal-open`，把选中工具条、右键/更多菜单、快速配置 PopOver、悬浮左面板等编辑器浮层统一压到遮罩层级（`--z-fixed`）之下，避免工具条或浮层穿到抽屉遮罩上方。
- **快捷键**：支持 `Cmd/Ctrl+Z` 撤销、`Cmd/Ctrl+Shift+Z` 重做、`Cmd/Ctrl+S` 保存、`Cmd/Ctrl+P` 预览、`Cmd/Ctrl+↑` / `Cmd/Ctrl+↓` 移动、`Delete` / `Backspace` 删除、`Escape` 关闭菜单或弹窗；顶栏快捷键图标可打开完整快捷键列表弹窗。

## 快速配置

定义 `popOverBody` 或 `popOverBodyCreator` 后，选中工具条出现「快速配置」铅笔按钮（`tpl` 已配置）。

```ts
popOverBody = [
  { name: 'target', label: 'Target', type: 'input-text' },
]
```

点击铅笔通过 `EditorQuickEditPopover.vue` 在选中框旁弹出**锚定非模态浮层**（`role="dialog"`、`aria-modal="false"`，无模态遮罩、无标题栏与底部确认/取消按钮），按选中元素位置定位并跟随滚动/尺寸变化（支持移动 iframe 内坐标换算）。字段修改实时写回 Schema。`tpl` 的快速配置包含文字内容输入、`wrapperComponent` 文字格式下拉（普通文字、段落、h1–h6、富文本等）与富文本模式下的加粗 / 斜体 / 段落包裹按钮。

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

点击左轨第 4 枚「代码」SVG 图标切换到左侧源码模式，在左侧面板内嵌 Monaco（无居中 Modal 遮罩），通过 Vamis 的 `yaml-editor` / `json-editor` 渲染器挂载（`EditorSourcePanel.vue`），改代码时右侧画布实时变化。

- **YAML 默认 + JSON 双格式同步**：每次进入源码面板默认使用 **YAML**（YAML 1.2 Core），顶部提供「YAML / JSON」两个 Tab；切换 Tab 会先提交当前草稿并同步另一格式的文本（Vamis 扩展，Amis 源码面板只有 JSON）。
- **编辑当前选中节点**：源码绑定 `selected` 当前选中节点（根节点被选中时为根 Schema），不再整树替换业务 Schema。合法修改经 `parseNodeSourcePatch` 后调用 `manager.panelChangeValue(value, undefined, identity)` 只回写该节点，保留内部节点标识、支持撤销 / 重做，切换选中节点时自动重载对应源码。多选时源码入口禁用、已打开面板自动切回组件。
- **失败态与字段清理**：非对象（如数组）、缺少 `type` 字段或语法错误的 YAML / JSON 会在面板顶部显示错误条并保留画布与上一份有效 Schema。显示与导出的文本会剔除 `$$id`、`__editorPath`、`__editorPlaceholder` 等编辑态内部字段。

## 移动画布与 iframe 内业务弹层

- **同源 iframe 与设备工具条**：移动模式使用同源 iframe 渲染 Vamis（`EditorFrame` 独立挂载子应用），复制宿主样式与主题类并监听变化，注入 `env.mobileUI: true` 与 `env.getModalContainer`，把 iframe 内点击、右键、拖拽、快捷键转发回编辑器。画布上方提供 `MobileDeviceToolbar`（`data-mobile-dev-tool`）：机型下拉（iPhone SE / XR / 12 Pro / 14 Pro Max / 自定义等预设）、真实宽高标签与自定义宽高输入、缩放比例下拉与自适应缩放按钮；尺寸标签显示内容视口宽高而非手机壳外框尺寸。
- **业务弹层入手机壳**：通过 `ModalPortalTargetKey` 将画布内 Dialog / Drawer / Sheet 的 portal 指向 iframe `body`，弹窗与遮罩只覆盖手机内容区、不盖住物料与属性面板。针对 reka 模态 `useBodyScrollLock` 误锁宿主 `body` 导致 iframe 鼠标穿透的问题，`iframe-body-lock.ts` 在 iframe 模态锁定期间临时注入宿主 `pointer-events: auto !important` 豁免并在关闭后清理。

## 与 Amis 的差异

以下只保留当前仍成立的差异；第二轮复核中已修复的画布选中与占位、接口与提示配置、事件与外观面板、快速构建、拖拽与源码作用域等差距不再列为差异。完整收口记录见 [对标 TODO 第 10 节](../../../docs/superpowers/plans/2026-12-25-vamis-editor-alignment-todo.md)。

| 差异 | Vamis | Amis 6.13.0 |
|------|-------|-------------|
| 技术栈与渲染底座 | Vue 3 + Pinia/响应式状态 + vamis-ui；面板与弹窗表单经 `SchemaRenderer` 渲染 | React + MobX-State-Tree（`amis-editor-core`），不依赖的宿主无需引入 |
| 外壳与画布尺寸 | 左轨 48px + 左栏默认 260 / 右栏默认 280（260–600）可拖拽并带 16×50 收缩手柄；额外提供画布宽/高/宽高拖拽手柄与「自适应」重置 | `WidthDraggableBtn` 仅拖拽左右面板宽度，无画布尺寸拖拽手柄 |
| 系统物料范围 | 113 项（Amis 基础 109 项 + `wrapper` / `tree-select` / `breadcrumb` / `remark` 4 个 Vamis 补充）+ 14 个布局预设；不内置 demo `my-renderer` | 基础侧栏 109 项；demo 站点额外注入示例插件 `my-renderer` |
| 全局变量数据模型 | 左轨全局变量面板绑定根 `schema.data`，变量直接进入页面数据域供 `${name}` 解析 | 绑定独立的 `globalVariables` 变量注册表，支持变量级作用域声明 |
| 选择抽屉缩略图 | 使用静态同源图标卡片 + 描述 + 本站「详情」链接，避免同屏挂载上百个真实组件实例 | `InsertSubRendererPanel` 使用 `<RendererThumb>` 实时渲染组件缩略预览 |
| CRUD 页内布局与命名细节 | CRUD 外层五页签一致，页内为折叠分组（「状态」在「其他」页签）；`table` 插件中文名为「表格」；`panel` / `flex` / `divider` 保留第三「事件」页签 | CRUD 五页签内部为平铺字段 + `divider`；`table` 名「原子表格」；`panel` / `flex` / `divider` 只有「属性 / 外观」两页签 |
| 事件动作数量与卡片操作 | 目录为运行时真实支持的 **18 种**动作；动作卡保留设置 / 复制 / 删除 3 枚图标（保留用户要求的复制能力），HTML5 拖拽在当前事件内排序 | `actionTree` 5 组约 26 个动作；动作卡右侧 2 枚图标（设置、删除），SortableJS 支持跨事件组拖动 |
| 事件参数 Schema 契约 | 落库为干净运行时字段（如 toast 顶层 `level`/`msg` + `args` 位置参数，不写 `__title` 等私有键）；运行时同时兼容 Amis `args.msgType` / `args.msg` | 参数统一装 `args`（如 `msgType`）并混入 `__title` / `__actionDesc` / `__statusType` 等编辑器字段，导出时剥离 |
| 事件下拉与通用字段控件 | 只列 Vamis 实际派发的事件（`input-text` 不列由 Form 派发的校验成功/失败，CRUD 不含未派发的 `fetchInited` 等，不含 demo 全局 A/B）；`componentId` 为文本输入，表达式为文本输入 | 含插件声明的完整事件与 demo 全局事件，`form.submit` 有「不再触发默认提交」`strongDesc` 提示；`componentId` 为跨组件 `tree-select`，执行/阻断条件带公式弹窗编辑器 |
| 校验触发与规则编辑 | `rules` 用 JSON 编辑，触发方式用 `validateOnChange` 开关 | 另有可视化 `rules` 条件规则构建器与 `validateTrigger` 下拉枚举（Vamis Form 运行时不消费后者） |
| Form 布局与数据源面板 | 布局 `mode` 下拉提供 `normal` / `horizontal` / `inline`；普通表单项宽度 `size` 已接，但未提供 `mode: 'flex'` 与 `colSize` 编辑；数据源选择走快速构建向导中的 API / 静态数据选项 | 另有 `flex` 布局模式与 `colSize` 栅格列宽配置，以及完整的 DSBuilder 拖拽可视化数据源状态机 |
| `tpl` 快速配置富文本载体 | 锚定非模态 PopOver 已对齐；富文本模式使用 Textarea + 加粗/斜体/段落包裹按钮与 `wrapperComponent` 下拉 | `plugin/Tpl.tsx` 使用 `input-rich-text` 富文本编辑器与 `wrapperComponent` 下拉 |
| 外观少量非主路径差异 | 自定义 CSS 选择器键使用 `.vamis-*` 真实类名、内嵌 Monaco（无 Amis Ace 的 `{ }` 页脚与 expand 弹层）；字体下拉占位为通用文案，未接 `editorValueToken` 默认 token 提示；Panel 内容区只保留单一 `subFormMode` 编辑模型，未照搬同名 `subFormHorizontal` 双控件 | Panel 内容区在 Amis `styleStateFunc` 下会强显一对同名 `subFormHorizontal` 控件；字体下拉提示带 token 名；demo 宿主默认注入 `ctx.regions = ['body']` 过滤区域外观组 |
| 移动 iframe 实现机制 | 同源 iframe 子应用 + `ModalPortalTargetKey` 注入弹层挂点 + 宿主指针豁免；部分弹层拖拽坐标计算仍读取宿主 window/document | `IFramePreview` 使用 `react-frame-component` 在 iframe 内整树渲染 |

事件与外观的逐像素对照细节另有本地审计记录（不入库，此处仅作补充索引）：`/tmp/event-audit/event-panel-diff-report.md`、`/tmp/theme-panel-audit/REPORT.md`。

## 明确未接

以下高级能力当前未接入，编辑器不为它们摆放假开关或伪造 Schema：

- **完整 `animations` 动画引擎**：进入 / 强调 / 悬浮 / 退出动画的状态机、预览与运行时绑定未接；外观面板不提供无消费者的动画假开关组。
- **Form `mode: 'flex'` 与 `colSize` 面板编辑**：表单项普通宽度 `size`（占满 / 极小 / 小 / 中 / 大）已接；表单 `flex` 布局选项与栅格 `colSize` 控件未接。
- **完整 DSBuilder 拖拽**：可视化拖拽建表、拖拽生成表单项字段与接口结构联动的 DSBuilder 工作台（`feat` / `dsType` 拖拽状态机）未接；快速构建向导只使用结构化数据源选择与字段列表。
- **可视化校验规则构建器与 `validateTrigger`**：`rules` 图形规则树编辑器未接（当前 JSON 编辑），`validateTrigger` 枚举下拉未接（Vamis Form 运行时不消费，触发由 `validateOnChange` 表达）。
- **动作面板的组件树 / 公式构建器与更多动作**：跨组件目标 `componentId` `tree-select`、执行/阻断条件的公式弹窗构建器未接；Amis 动作目录中 Vamis 运行时未支持的动作（如部分组件特性动作、清空/校验表单专用项、刷新/回退页面等）未放进列表假支持；跨事件 Sortable 拖动动作未接。
- **`<RendererThumb>` 实时缩略图**：选择抽屉仍用静态图标卡片 + 描述与详情链接。
- **React 专用扩展与 JSON Schema 钩子**：`renderMethod` / React VNode `RegionWrapper` / React 插件渲染扩展点不适用；`beforeResolveJsonSchema` / `afterResolveJsonSchema` 钩子与外部 `$schemaUrl` 远程提示源加载未接（内置组件 type 感知提示已接）。
- **插件市场与多人协作**：云端插件市场、远程组件动态下发、多人实时协同编辑未接；也不提供 DSBuilder 之外的云端逻辑编排。

需要嵌入运行时而不是编辑器时，使用 [快速开始](/start/getting-started) 或 [JS SDK](/start/sdk)。
