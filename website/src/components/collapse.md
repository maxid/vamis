---
title: Collapse 折叠器
outline: deep
---

# Collapse 折叠器

::: info 实现进度 85% · 进行中
逐章节双站核过：`activeKey` / 手风琴 / 禁用 / `showArrow` / 图标位置 / 自定义图标 / 嵌套 / `change` + `expand` / `collapse` 事件、`expand` / `collapse` 组件动作、`mountOnEnter` / `unmountOnExit`、0.2s 高度过渡、`enableFieldSetStyle`（含表达式）与 Form 内 FieldSet 皮肤。cxd 盒子（header 53 / 16px padding / fill-10、content 16 / 12px / 18、箭头 16×16 内 10×10、圆角 4 / dark 2、组首尾圆角、移动端 hairline 与 `is-mobile`）与 Amis 6.13.0 对齐；桌面 / 375 × 浅 / 深双站截图与计算样式见 [验证规格](../../../docs/superpowers/specs/component/layout/2026-12-23-longtail-collapse-divider-verify.md)。余：`themeCss` 走全局任务；Amis 未文档化的 `size` / `headerPosition` / `collapseHeader` 未接。
:::

一组可展开的面板。对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **布局**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。默认吃满布局槽。

多个面板用 `collapse-group` 包起来，用 `activeKey` 指定初始展开项。单独一个 `collapse` 也能用，默认折叠。

## 基本用法

点「编辑 Schema」可切 JSON。

```schema: scope="body"
type: collapse-group
activeKey:
  - "1"
body:
  - type: collapse
    key: "1"
    header: 标题1
    body: 这里是内容1
  - type: collapse
    key: "2"
    header: 标题2
    body: 这里是内容2
  - type: collapse
    key: "3"
    header: 标题3
    body: 这里是内容3
```

## 手风琴模式

`accordion: true` 时同时只展开一项。

```schema: scope="body"
{
  "type": "collapse-group",
  "activeKey": ["1"],
  "accordion": true,
  "body": [
    {
      "type": "collapse",
      "key": "1",
      "header": "标题1",
      "body": "这里是内容1"
    },
    {
      "type": "collapse",
      "key": "2",
      "header": "标题2",
      "body": "这里是内容2"
    },
    {
      "type": "collapse",
      "key": "3",
      "header": "标题3",
      "body": "这里是内容3"
    }
  ]
}
```

## 自定义图标

`expandIcon` 是任意 SchemaNode（常见是 `type: icon`）。

```schema: scope="body"
{
  "type": "collapse-group",
  "activeKey": ["1"],
  "expandIcon": {
    "type": "icon",
    "icon": "caret-right"
  },
  "body": [
    {
      "type": "collapse",
      "key": "1",
      "header": "标题1",
      "body": "这里是内容1"
    },
    {
      "type": "collapse",
      "key": "2",
      "header": "标题2",
      "body": "这里是内容2"
    },
    {
      "type": "collapse",
      "key": "3",
      "header": "标题3",
      "body": "这里是内容3"
    }
  ]
}
```

## 设置图标位置

`expandIconPosition`：`left`（默认）或 `right`。

```schema: scope="body"
{
  "type": "collapse-group",
  "expandIconPosition": "right",
  "activeKey": ["1"],
  "body": [
    {
      "type": "collapse",
      "key": "1",
      "header": "标题1",
      "body": "这里是内容1"
    },
    {
      "type": "collapse",
      "key": "2",
      "header": "标题2",
      "body": "这里是内容2"
    },
    {
      "type": "collapse",
      "key": "3",
      "header": "标题3",
      "body": "这里是内容3"
    }
  ]
}
```

## 面板嵌套

内容区可以再放一组 `collapse-group`。

```schema: scope="body"
{
  "type": "collapse-group",
  "activeKey": ["1"],
  "body": [
    {
      "type": "collapse",
      "key": "1",
      "header": "标题1",
      "body": {
        "type": "collapse-group",
        "activeKey": ["1"],
        "body": [
          {
            "type": "collapse",
            "key": "1",
            "header": "嵌套面板标题",
            "body": "嵌套面板内容"
          }
        ]
      }
    },
    {
      "type": "collapse",
      "key": "2",
      "header": "标题2",
      "body": "这里是内容2"
    }
  ]
}
```

## 折叠面板禁用

```schema: scope="body"
{
  "type": "collapse-group",
  "activeKey": ["1"],
  "body": [
    {
      "type": "collapse",
      "key": "1",
      "header": "标题1",
      "body": "这里是内容1"
    },
    {
      "type": "collapse",
      "disabled": true,
      "key": "2",
      "header": "标题2",
      "body": "这里是内容2"
    }
  ]
}
```

## 折叠面板图标隐藏

```schema: scope="body"
{
  "type": "collapse-group",
  "body": [
    {
      "type": "collapse",
      "key": "1",
      "header": "标题1",
      "body": "这里是内容1"
    },
    {
      "type": "collapse",
      "showArrow": false,
      "key": "2",
      "header": "标题2",
      "body": "这里是内容2"
    }
  ]
}
```

## 类FieldSet样式

当Collapse组件作为Form组件的子元素时，`enableFieldSetStyle`属性可以控制Collapse组件样式风格，开启后转换为类似[FieldSet组件](./form/fieldset)的样式，默认开启。

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "switch",
      "name": "enableFieldSetStyle",
      "label": "切换展示方式",
      "mode": "horizontal",
      "value": true
    },
    {
      "type": "collapse-group",
      "activeKey": [
        "1"
      ],
      "enableFieldSetStyle": "${enableFieldSetStyle}",
      "body": [
        {
          "type": "collapse",
          "key": "1",
          "header": "标题1",
          "body": "这里是内容1"
        },
        {
          "type": "collapse",
          "key": "2",
          "header": "标题2",
          "body": "这里是内容2"
        },
        {
          "type": "collapse",
          "key": "3",
          "header": "标题3",
          "body": "这里是内容3"
        }
      ]
    }
  ]
}
```

## 挂载与卸载

`mountOnEnter: true` 时首次展开才挂载内容（之后保持挂载）；`unmountOnExit: true` 时每次折叠都销毁内容。默认两者 `false`：折叠但预挂载。展开 / 收起有 0.2s 高度过渡（对齐 Amis `Collapse` 的 Transition 300ms 状态机与 `--animation-duration: 0.2s` 的 CSS 过渡）。Amis 文档没有这两个属性的活示例，以下示例按 Amis 源码 `Collapse.tsx` / `Amis UI Collapse.tsx` 语义补齐：

```schema: scope="body"
{
  "type": "collapse-group",
  "body": [
    {
      "type": "collapse",
      "key": "lazy",
      "header": "mountOnEnter：首次展开才挂载",
      "mountOnEnter": true,
      "body": {
        "type": "tpl",
        "tpl": "首次展开前内容不在 DOM 中"
      }
    },
    {
      "type": "collapse",
      "key": "exit",
      "header": "unmountOnExit：折叠即卸载",
      "unmountOnExit": true,
      "active": true,
      "body": {
        "type": "tpl",
        "tpl": "折叠后内容被销毁，再展开重新挂载"
      }
    }
  ]
}
```

## CollapseGroup 属性表

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `type` | `string` | `"collapse-group"` | 指定为 collapse-group 渲染器 |
| `activeKey` | `string` / `number` / 数组 | | 初始化展开的 key |
| `accordion` | `boolean` | `false` | 手风琴，同时只展开一个 |
| `expandIcon` | SchemaNode | | 自定义切换图标 |
| `expandIconPosition` | `string` | `"left"` | `left` / `right` |
| `enableFieldSetStyle` | `boolean` / 表达式 | `true` | 在 Form 里时是否走 FieldSet 风格 |
| `body` | SchemaNode | | 子折叠器列表 |
| `className` | `string` | | 打在 `SchemaRenderer` 宿主上 |
| `onEvent` | `object` | | 见事件表 |

## CollapseGroup 事件表

当前组件会对外派发以下事件，可以用 `onEvent` 监听。公式可读 `${event.data.字段}`。动作写法见 [事件动作](/concepts/event-action)。

| 事件名称 | 事件参数 | 说明 |
|----------|----------|------|
| `change` | `activeKeys` 当前展开的 key 列表；`collapseId` 本次操作的面板；`collapsed` 该面板是否折叠 | 折叠状态改变时触发 |

### change

```schema: scope="body"
type: collapse-group
activeKey:
  - "1"
body:
  - type: collapse
    key: "1"
    active: true
    header: 标题1
    body:
      - type: tpl
        tpl: 这里是内容1
        wrapperComponent: ""
        inline: false
        id: u:757ad799da08
    id: u:b1b68dfbb08d
  - type: collapse
    key: "2"
    header: 标题2
    body:
      - type: tpl
        tpl: 这里是内容1
        wrapperComponent: ""
        inline: false
        id: u:92caa03f227e
    id: u:621a22c8b18c
id: u:23e4c5ec9c89
onEvent:
  change:
    weight: 0
    actions:
      - actionType: toast
        args:
          msgType: info
          position: top-right
          closeButton: true
          showIcon: true
          title: 折叠状态改变
          msg: "activeKeys: ${event.data.activeKeys | json}, collapseId: ${event.data.collapseId}, collapsed: ${event.data.collapsed}"
          className: theme-toast-action-scope
```

## Collapse 属性表

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `type` | `string` | `"collapse"` | 指定为 collapse 渲染器 |
| `key` | `string` / `number` | | 面板标识，给 group 的 `activeKey` 用 |
| `header` | `string` / SchemaNode | | 标题 |
| `title` / `label` | `string` | | `header` 的后备 |
| `body` | SchemaNode | | 内容 |
| `collapsed` | `boolean` | `true` | 独立使用时是否默认折叠 |
| `active` | `boolean` | | 独立使用时是否展开 |
| `disabled` | `boolean` | `false` | 禁用 |
| `showArrow` | `boolean` | `true` | 是否显示展开图标 |
| `collapsable` | `boolean` | `true` | 是否可折叠 |
| `expandIcon` | SchemaNode | | 覆盖组上的图标 |
| `headingClassName` | `string` | | 标题栏 class |
| `bodyClassName` | `string` | | 内容区 class |
| `mountOnEnter` | `boolean` | `false` | 首次展开才挂载内容 |
| `unmountOnExit` | `boolean` | `false` | 折叠后销毁内容 |
| `enableFieldSetStyle` | `boolean` / 表达式 | `true` | 单独使用时在 Form 内是否走 FieldSet 皮肤（组上同名字段由组传入） |
| `onEvent` | `object` | | 见事件表 |

## Collapse 事件表

| 事件名称 | 事件参数 | 说明 |
|----------|----------|------|
| `change` | `collapsed` 折叠器状态 | 折叠状态改变时触发 |
| `expand` | `collapsed: false` | 面板展开时触发（Amis 源码 `handleCollapseChange` 派发；Amis 文档表未列） |
| `collapse` | `collapsed: true` | 面板折叠时触发（同上） |

> 一次状态变更依次派发 `change` 与 `expand` / `collapse`，各一次；任一事件 `preventDefault()` 都阻止状态改变（对齐 Amis `Collapse.tsx`）。

### change

```schema: scope="body"
type: collapse
header: 标题
body:
  - type: tpl
    tpl: 内容
    wrapperComponent: ""
    inline: false
    id: u:6588c12ee3b0
id: u:62aa2f0c7fd9
onEvent:
  change:
    weight: 0
    actions:
      - actionType: toast
        args:
          msgType: info
          position: top-right
          closeButton: true
          showIcon: true
          title: collapsedChange
          msg: "collapsed: ${event.data.collapsed}"
          className: theme-toast-action-scope
```

## 动作表

| 动作名称 | 动作配置 | 说明 |
|----------|----------|------|
| `expand` | | 展开面板；已展开、`disabled` 或 `collapsable: false` 时无操作 |
| `collapse` | | 折叠面板；已折叠、`disabled` 或 `collapsable: false` 时无操作 |

动作目标用 `componentId` 指向 Collapse 的 `id`（也可用 `target` / `componentName` 指向 `name`）。动作与点击标题共用同一条状态变更路径，只派发一次事件，不会双派。

```schema: scope="body"
{
  "type": "container",
  "body": [
    {
      "type": "button-toolbar",
      "buttons": [
        {
          "type": "button",
          "label": "展开面板",
          "onEvent": {
            "click": {
              "actions": [{ "actionType": "expand", "componentId": "action-panel" }]
            }
          }
        },
        {
          "type": "button",
          "label": "收起面板",
          "onEvent": {
            "click": {
              "actions": [{ "actionType": "collapse", "componentId": "action-panel" }]
            }
          }
        }
      ]
    },
    {
      "type": "collapse",
      "id": "action-panel",
      "header": "受动作控制的面板",
      "body": "这里是内容",
      "active": true,
      "onEvent": {
        "change": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "collapsed: ${event.data.collapsed}"
              }
            }
          ]
        }
      }
    }
  ]
}
```

## 和 Amis 文档的差异
- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 不搬 `.cxd-Collapse` 前缀；盒子用 cxd token 转写：header padding 16、行高 21、bg fill-10、hover fill-9；content padding 16、12px/18px、bg fill-11；箭头 16×16 内 10×10 neutral-text-5；圆角 4px（dark 2px），组首尾 4px；`is-mobile` 规则与 `<=767px` hairline 两套来源分别照抄。
- 结构差异（无可见像素差）：Amis header 是 `div`（`display:block`，箭头 inline-flex），Vamis 用 `<button>` + flex；标题在 Vamis 是 21px 高的 flex item、Amis 是 inline span（内容盒 16px），文本基线 / 位置一致。Arrow 在 Vamis 旋转 svg，Amis 旋转外层 `.Collapse-arrow`，中心位置和 10×10 字形一致（亚像素 x 差 0.5px 来自 Amis inline-flex baseline 取整）；自定义图标同样随展开旋转 90°、继承 header 色、`margin-right:4px`。
- 深色主题：Amis dark header `#151c26` / content `#070d14` / border `#5c6066` / arrow `#d4d6d9`，Vamis 用全局 dark token（`--colors-neutral-fill-10/11` / `--colors-neutral-line-8` / `--colors-neutral-text-5`）→ `#202b3a` / `#182230` / `#46536a` / `#9aa6b4`，属全局深色色阶差；浅色值全等。
- 移动端：Amis 用 `env.mobileUI` 的 `.is-mobile` 类与 `@media (max-width:767px)` 两套（Vamis 同样加 `.is-mobile` 类）；375 下 Vamis 文档壳左右各 16px（内容 311）vs Amis 365（内容 333），组件内部高度 / padding / 字号 / 箭头位置一致，宽度差来自全局文档壳。
- `enableFieldSetStyle`：已在 Form 内按 `.vamis-form` DOM 祖先检测（Teleport 到 body 的 Dialog 内不会误套 FieldSet），支持表达式随切换实时生效；开关关闭恢复基础边框 / fill-10 header / content 16 padding / 基础箭头布局。`themeCss` 走全局任务，本页未接。
- `size` / `headerPosition` / `collapseHeader` 是 Amis 源码里存在但文档属性表未列出的字段，Vamis 未消费（`size` 在 Amis SCSS 无对应皮肤，`headerPosition` 会产生标题置底布局）；已登记差异，不冒称 100%。
- `mountOnEnter` / `unmountOnExit` / 0.2s 展开收起过渡按 Amis `Collapse.tsx` + `Amis UI Collapse.tsx` 源码语义补齐（文档无示例），Vamis 文档补了挂载示例并注明来源；初始 `unmountOnExit` / `mountOnEnter` 的默认挂载语义一致。
- Amis 文档的 Collapse 页没有动作表 / 动作示例；源码 `Collapse.doAction` 支持 `expand` / `collapse`，Vamis 对齐并补了本页动作表与活示例（有 Amis 源码依据）。
- Amis 源码还会派发 `expand` / `collapse` 事件但文档事件表未列；Vamis 按源码一并派发，并在本页事件表注明。
- 示例级对标：Amis 文档 10 个 schema 示例（基本 / 手风琴 / 自定义图标 / 图标位置 / 嵌套 / 禁用 / 隐藏图标 / FieldSet / 两个 change）在 Vamis 均有对应；Vamis 额外补「挂载与卸载」与「动作表」示例，插件性差异已记录。
