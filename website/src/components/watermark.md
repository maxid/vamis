---
title: Watermark 水印
outline: deep
---

# Watermark 水印

::: tip 实现进度 100% · 已完成
Vamis 扩展组件（Amis 无同名 type）：文本/图片平铺、`${}` 模板变量、多行文字、`body` 插槽包裹、点击穿透、`--watermark-color` 主题令牌色、全页模式、`click` / `mouseenter` / `mouseleave` 事件与 `updateWatermark` / `refreshWatermark` 组件动作均已实现，并通过契约校验、单元测试与浏览器实测。
:::

`watermark` 是 Vamis 轨道 B 生产级扩展组件，通过标准组件注册机制（`registerRenderer` + `ComponentContract` 契约注册）登记到 Vamis 组件目录。它在普通组件子树上方叠加一层平铺水印，水印层本身不拦截任何鼠标事件（`pointer-events: none`），下层按钮、表单、链接照常交互。

`watermark` 在 Vue 组件入口（`<VamisRoot>`）、JS SDK（`vamis.embed`）与可视化设计器（`/editor`）中同源可用：在设计器「自定义组件 → 展示组件 / Display」分组里直接点选或拖入画布，右侧自动生成契约属性面板；`body` 插槽里的子组件拥有真实 Schema 路径，可以在画布或大纲中直接点选、修改属性与替换。

作者态 YAML 与 JSON 同等有效。属于侧栏分类 **数据展示**。

## 基本用法

`body` 里可以放任意原生组件或其他已注册积木。水印覆盖在内容上方，但不影响内部输入框聚焦和按钮点击。

点「编辑 Schema」可切换到 JSON 视图修改参数。

```schema: scope="body"
type: watermark
content: Vamis 内部水印
rotate: -22
opacity: 0.14
tileWidth: 220
tileHeight: 120
body:
  - type: panel
    title: 工单详情
    body:
      - type: form
        mode: horizontal
        body:
          - type: input-text
            name: ticketTitle
            label: 工单标题
            value: Vamis 高码平台组件扩充验收
          - type: select
            name: priority
            label: 优先级
            value: high
            options:
              - label: 高
                value: high
              - label: 普通
                value: normal
        actions:
          - type: button
            label: 保存工单
            level: primary
            actionType: toast
            msg: 内部表单按钮正常点击（水印未拦截事件）
```

## 模板变量与多行文字

`content` 支持 `${变量}` 数据域模板和 `\n` 换行（最多绘制前 8 个非空行，行距为字号的 1.4 倍）。表单值变化时水印文字实时重绘。

留空 `content` 且不设置 `image` 时，自动使用本地化默认水印文案（中文环境为「Vamis 内部水印」）。

```schema
type: page
title: 坐席水印演示
data:
  operator: 坐席一号
  workId: V-1024
body:
  - type: watermark
    content: "${operator}\n工号 ${workId}"
    fontSize: 15
    color: "#475569"
    body:
      - type: form
        mode: inline
        body:
          - type: input-text
            name: operator
            label: 坐席姓名
          - type: input-text
            name: workId
            label: 工号
        actions: []
```

## 图片水印

设置 `image` 后优先绘制图片水印；如果同时设置了 `content`，文字会绘制在图片下方。图片地址支持模板变量，尺寸由 `imageWidth` / `imageHeight` 控制。

图片加载失败或浏览器环境不支持离屏 Canvas（如 SSR）时会安全降级：图片缺失时回退绘制文字，无法生成底图时不渲染背景图且不抛错。建议使用同源图片或允许跨域的图片地址。

```schema: scope="body"
type: watermark
image: /examples/static/word-alt.png
content: Vamis 版权所有
imageWidth: 56
imageHeight: 40
fontSize: 12
tileWidth: 240
tileHeight: 120
opacity: 0.2
body:
  - type: alert
    level: info
    body: 图片与文字叠加平铺，内部内容照常可读与点击。
```

## 运行时动态更新（组件动作）

通过标准组件动作 `actionType` + `componentId` + `args` 调用（与 Amis / Vamis 标准组件动作约定一致），不需要修改 Schema。`componentId` 填水印节点的 `id`（支持 `${}` 模板表达式求值），沿全树组件注册表跨数据域查找，按钮放在外层或不同容器里都能定位到目标水印；`args` 值支持 `${}` 表达式。在设计器里选中按钮，于「事件」页签添加动作即可直接选择「动态更新水印」/「重绘水印」，并在弹窗中填写目标组件 `componentId` 与水印参数，无需手写 JSON。

- `updateWatermark`：运行时覆盖 `content`、`opacity`、`rotate`；当 Schema 上的 `content`、`rotate`、`opacity` 字段本身被修改时，对应覆盖项会自动清除并回到 Schema 值。
- `refreshWatermark`：重新读取当前元素计算样式中的 `--watermark-color` 主题令牌并重绘底图（例如切换暗色主题后刷新水印颜色）。

下面的示例中，依次点击「切换为机密水印」「调整透明度」「重绘水印底图」，可直接观察同一组 `body` 内容上方水印效果的实时变化。

```schema
type: page
body:
  - type: button-toolbar
    className: mb-3
    buttons:
      - type: button
        label: 切换为机密水印
        level: primary
        size: sm
        actionType: updateWatermark
        componentId: mainWatermark
        args:
          content: Vamis 机密文件
          opacity: 0.24
          rotate: -30
      - type: button
        label: 调整透明度
        size: sm
        actionType: updateWatermark
        componentId: mainWatermark
        args:
          opacity: 0.06
      - type: button
        label: 重绘水印底图
        size: sm
        actionType: refreshWatermark
        componentId: mainWatermark
  - type: watermark
    id: mainWatermark
    content: 默认水印文案
    rotate: -20
    opacity: 0.14
    body:
      - type: panel
        title: 受保护内容
        body:
          - type: tpl
            tpl: 点击上方按钮即可动态改变本区域水印，不需要重新编译或下发 Schema。
```

## 鼠标事件

`watermark` 声明 `click`、`mouseenter`、`mouseleave` 三个标准鼠标事件（由 Vamis `SchemaRenderer` 外层容器统一派发，与 `Icon`、`Steps` 等组件同源），在设计器「事件」页签中可直接配置。事件动作公式可读当前数据域字段、`event.data` 以及 `event.context.nativeEvent`（原生鼠标事件的 `type`、`target.className`），并支持事件动作的 `preventDefault` / `stopPropagation`。

下面示例点击内部按钮时：内部按钮自身动作执行一次，冒泡到水印容器后水印容器的 `click` 事件也只执行一次（各弹一次 `toast`，不重复触发）。

```schema: scope="body"
type: watermark
content: 事件演示水印
onEvent:
  click:
    actions:
      - actionType: toast
        msg: 水印容器收到 click 事件
body:
  - type: panel
    title: 可点击区域
    body:
      - type: button
        label: 内部按钮（弹出提示）
        level: primary
        actionType: toast
        msg: 内部按钮动作已执行
```

## 属性表

| 属性名      | 类型      | 默认值                  | 说明                                                                 |
| ----------- | --------- | ----------------------- | -------------------------------------------------------------------- |
| type        | `string`  | `"watermark"`           | 指定为 watermark 渲染器                                              |
| content     | `string`  | 本地化默认文案          | 水印文字，支持 `${}` 模板与 `\n` 多行（最多 8 行）；与 `image` 同设时绘制在图片下方 |
| image       | `string`  |                         | 图片水印地址，支持模板变量；设置后优先绘制图片                       |
| rotate      | `number`  | `-22`                   | 平铺旋转角度（限制在 `-180` 到 `180`）                               |
| fontSize    | `number`  | `14`                    | 字号（像素，限制在 `8` 到 `96`）                                     |
| color       | `string`  |                         | 水印颜色（任意 CSS 颜色值）；留空自动读取计算样式 `--watermark-color` 或当前文字颜色 |
| opacity     | `number`  | `0.15`                  | 透明度（限制在 `0.01` 到 `1`）                                       |
| tileWidth   | `number`  | `200`                   | 单个平铺瓦片宽度（像素，限制在 `60` 到 `1200`）                      |
| tileHeight  | `number`  | `120`                   | 单个平铺瓦片高度（像素，限制在 `40` 到 `1200`）                      |
| imageWidth  | `number`  | `120`                   | 图片绘制宽度（像素，不超过 `tileWidth`）                             |
| imageHeight | `number`  | `60`                    | 图片绘制高度（像素，不超过 `tileHeight`）                            |
| zIndex      | `number`  | `10`                    | 水印覆盖层的 `z-index`                                               |
| fullPage    | `boolean` | `false`                 | 开启后水印层以 `fixed` 定位铺满整个浏览器视口；默认仅覆盖当前容器区域 |
| body        | `Schema`  |                         | 被水印包裹的子组件插槽（对象或数组），组件树原样渲染、不被改写       |
| className   | `string`  |                         | 外层 `div.vamis-node` 附加 CSS 类名（由 SchemaRenderer 统一处理，支持模板表达式） |
| style       | `object`  |                         | 外层容器内联样式（经统一 `style` 字段校验与解析）                    |

注意：`fullPage: true` 的水印层会固定覆盖整个浏览器视口（仍然不拦截鼠标事件）。文档页内嵌示例不单独放 `fullPage: true` 活围栏，避免遮挡整篇文档阅读；在独立应用页面中按需开启即可。

## 事件表

| 事件名       | 说明                 | 事件数据（`event.data` / 数据域可读）                                                                 |
| ------------ | -------------------- | ----------------------------------------------------------------------------------------------------- |
| `click`      | 点击水印容器时触发（每次点击仅触发一次）   | 当前数据域字段（`${字段}` / `${event.data.字段}`）与 `event.context.nativeEvent`（`type`、`target.className`） |
| `mouseenter` | 鼠标移入容器时触发   | 当前数据域字段与 `event.context.nativeEvent`（`type`、`target.className`）                            |
| `mouseleave` | 鼠标移出容器时触发   | 当前数据域字段与 `event.context.nativeEvent`（`type`、`target.className`）                            |

## 动作表

通过外层按钮或其他组件的 `actionType` + `componentId` + `args` 调用，`componentId` 为水印节点的 `id`（兼容 `componentName` / `target` 字段，推荐统一使用 `componentId`）。

| 动作 `actionType`    | 参数（`args`）                                       | 说明                                                                                     |
| -------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `updateWatermark`    | `content?: string`、`opacity?: number`、`rotate?: number` | 运行时覆盖文字/透明度/旋转角度并立即重绘底图，不改写 Schema；字符串参数支持 `${}` 表达式 |
| `refreshWatermark`   | 无                                                   | 重新读取 `--watermark-color` 令牌计算值并重绘底图                                        |

## 和 Amis 文档的差异

- `watermark` 是 Vamis 的扩展组件，Amis 6.13.0 没有同名 `type`；Amis 侧常见的 `watermark` 业务需求在 Vamis 中直接用原生 `watermark` 组件包裹子树即可，无需自行拼 CSS 伪元素。
- 组件结构透明：`watermark` 就是一个普通容器积木，`body` 保持原始 Schema 子树，运行端不编译成另一棵隐藏树；设计器画布、Schema 树与大纲树一一对应。
- 接入与扩充走 Vamis 标准注册机制（`registerRenderer` 与 `ComponentContract` 契约注册），同一套注册信息同时驱动运行时渲染、Schema 校验、代码补全、事件/动作候选与设计器物料/面板，不依赖专用编辑器插件桥。扩展写法参见 [自定义组件](/extend/custom)，设计器集成说明参见 [配置说明 §9](/pro/configuration)。
