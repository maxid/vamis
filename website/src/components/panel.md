---
title: Panel 面板
outline: deep
---

# Panel 面板

::: warning 实现进度 80% · 进行中
全部章节已双站核对：`title` / `header` / `body` / `footer` / `actions`、`affixFooter`、区域 `*ClassName` 与 Amis 控制区类名、`subFormMode` / `subFormHorizontal`、`Panel--*` 色档、`collapsible`。`themeCss` / `wrapperCustomStyle` 走共享 CustomStyle 管道；桌面 / 375px × 浅 / 深色均与 Amis 6.13.0 对照过，剩余差异见文末「与 Amis 的差异」。
:::

可以把相关信息以面板的形式展示到一块。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **布局**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。默认吃满布局槽宽度。

## 基本用法

点「编辑 Schema」可切 JSON。

```schema: scope="body"
type: panel
title: 面板标题
body: 面板内容
```

## 底部配置按钮

可以通过配置 `actions` 数组，渲染底部按钮栏。缺 `type` 时按 `button`；按钮可写 `actionType: dialog`，与 Amis 文档同构。

```schema: scope="body"
{
  "type": "panel",
  "title": "面板标题",
  "body": "面板内容",
  "actions": [
    {
      "type": "button",
      "label": "按钮 1",
      "actionType": "dialog",
      "dialog": {
        "title": "提示",
        "body": "对，你刚点击了！"
      }
    },
    {
      "type": "button",
      "label": "按钮 2",
      "actionType": "dialog",
      "dialog": {
        "title": "提示",
        "body": "对，你刚点击了！"
      }
    }
  ]
}
```

## 固定底部

内容过长时，`"affixFooter": true` 把底部操作贴在容器底部（`position: sticky`）。

```schema: scope="body"
{
  "type": "panel",
  "title": "面板标题",
  "body": "面板内容",
  "affixFooter": true,
  "actions": [
    {
      "type": "button",
      "label": "按钮 1",
      "actionType": "dialog",
      "dialog": {
        "title": "提示",
        "body": "对，你刚点击了！"
      }
    },
    {
      "type": "button",
      "label": "按钮 2",
      "actionType": "dialog",
      "dialog": {
        "title": "提示",
        "body": "对，你刚点击了！"
      }
    }
  ]
}
```

## 色档

Amis 编辑器把主题 class 写在 `className`（`Panel--primary` / `success` / `info` / `warning` / `danger`）。作者 `className` 打在外层 `div.vamis-node`，Vamis 会把色档拷到内层 `[data-vamis-panel]`：边框与标题栏改成对应语义色，标题文字走 `neutral-text-11` 反色（浅色为白字，深色为深字，同 Amis `--white` 的语义）。这是 Vamis 文档补充的活示例，Amis 文档站没有对应章节。

```schema: scope="body"
{
  "type": "flex",
  "direction": "column",
  "items": [
    {
      "type": "panel",
      "className": "Panel--primary",
      "title": "主色",
      "body": "className: Panel--primary"
    },
    {
      "type": "panel",
      "className": "Panel--success",
      "title": "成功",
      "body": "className: Panel--success"
    },
    {
      "type": "panel",
      "className": "Panel--info",
      "title": "提示",
      "body": "className: Panel--info"
    },
    {
      "type": "panel",
      "className": "Panel--warning",
      "title": "警告",
      "body": "className: Panel--warning"
    },
    {
      "type": "panel",
      "className": "Panel--danger",
      "title": "危险",
      "body": "className: Panel--danger"
    }
  ]
}
```

## 区域类名与控制区类名

`headerClassName` / `bodyClassName` / `footerClassName` / `actionsClassName` 会**替换**对应区域的默认皮肤类（对齐 Amis `headerClassName || 'Panel-heading'`），所以给了自定义类名后，该区域的默认 padding / 背景 / 描边不再生效，由作者类名接管。`footerWrapClassName` 追加在最外层底栏容器上。`headerControlClassName`、`headerTitleControlClassName`、`bodyControlClassName`、`actionsControlClassName` 是控制区挂点：追加到对应区域，供 CSS / `themeCss` 定位，不改变默认布局。这些字段在 Amis `Panel.tsx` 源码里有、属性表未列，Vamis 按源码补全。下面示例只演示挂点位置，页面未定义额外 CSS，所以外观保持默认皮肤。

```schema: scope="body"
{
  "type": "panel",
  "title": "控制区类名",
  "body": "区域类名替换默认皮肤类；控制区类名追加到对应区域。",
  "footer": "页脚内容",
  "actions": [{ "type": "button", "label": "确定" }],
  "footerWrapClassName": "my-footer-wrap",
  "headerControlClassName": "my-header-control",
  "headerTitleControlClassName": "my-title-control",
  "bodyControlClassName": "my-body-control",
  "actionsControlClassName": "my-actions-control"
}
```

## 子表单模式

`subFormMode` / `subFormHorizontal` 只作用于当前 Panel 内（没有祖先 Form 也生效）：`subFormMode` 取 `normal` / `inline` / `horizontal`，水平排版可用 `subFormHorizontal` 的 `left` / `right` 调整 12 栏占比。Amis 源码在 `Panel.tsx` 里把它作为 `formMode` / `formHorizontal` 传给 Panel 的内容；文档属性表未列。下面示例包在无外壳的 `form` 里以带出控件值，独立 Panel 也生效；Amis 文档站没有对应示例，Vamis 文档补充此活示例。

```schema: scope="body"
{
  "type": "form",
  "wrapWithPanel": false,
  "actions": [],
  "body": {
    "type": "panel",
    "title": "子表单模式",
    "subFormMode": "horizontal",
    "subFormHorizontal": { "left": 4, "right": 8 },
    "body": [
      {
        "type": "input-text",
        "name": "name",
        "label": "名称",
        "value": "Vamis"
      },
      {
        "type": "select",
        "name": "status",
        "label": "状态",
        "value": "on",
        "options": [
          { "label": "启用", "value": "on" },
          { "label": "停用", "value": "off" }
        ]
      }
    ]
  }
}
```

## 折叠面板

`collapsible: true` 时标题栏右侧出现折叠箭头；折叠只隐藏 body 与底栏，标题栏保留。移动端（`mobileUI`）下可折叠面板初始为收起，与 Amis `Panel` 构造函数一致。`collapsible` 在 Amis 源码里有、文档表未列，Vamis 按源码补全。

```schema: scope="body"
{
  "type": "panel",
  "title": "折叠标题",
  "collapsible": true,
  "body": "折叠正文"
}
```

## 自定义皮肤

`themeCss` 按区域 key 生成样式：根 `baseControlClassName`、头部 `headerControlClassName`、标题 `titleControlClassName`、正文 `bodyControlClassName`、底栏容器 `footerControlClassName`；`wrapperCustomStyle.root` 生成外层自定义样式（后注入，同权重可覆盖 `themeCss`；CSS 属性名按 Amis 原样输出，如 `border-radius`）。区域皮肤类都追加样式管道，不搬 cxd 前缀。需要唯一 `id` 才会注入。

```schema: scope="body"
{
  "type": "panel",
  "id": "panel-theme-css-demo",
  "title": "自定义皮肤",
  "body": "themeCss 定制根、头部、标题、正文与底栏容器；wrapperCustomStyle 写外层圆角。",
  "actions": [{ "type": "button", "label": "按钮 1" }],
  "themeCss": {
    "baseControlClassName": {
      "background:default": "#f7fbff",
      "border:default": "1px solid #8fb8f0"
    },
    "headerControlClassName": {
      "background:default": "#e8f1ff"
    },
    "titleControlClassName": {
      "font:default": { "color": "#1d4f91", "fontSize": "16px" }
    },
    "bodyControlClassName": {
      "padding-and-margin:default": { "paddingTop": "16px" }
    },
    "footerControlClassName": {
      "background:default": "#eef5ff"
    }
  },
  "wrapperCustomStyle": {
    "root": { "border-radius": "8px" }
  }
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| type | `string` | `"panel"` | 指定为 Panel 渲染器 |
| className | `string` | | 外层 class，打在 `div.vamis-node`。可含 `Panel--default` / `primary` / `info` / `success` / `warning` / `danger` 色档，会拷到内层 chrome |
| headerClassName | `string` | | header 区域 class；为空时用默认皮肤类，写了则替换 |
| footerClassName | `string` | | footer 区域 class；为空时用默认皮肤类，写了则替换 |
| actionsClassName | `string` | | actions 区域 class；为空时用默认皮肤类，写了则替换 |
| bodyClassName | `string` | | body 区域 class；为空时用默认皮肤类，写了则替换 |
| footerWrapClassName | `string` | | footer 与 actions 外层容器 class |
| headerControlClassName | `string` | | 头部控制区附加 class |
| headerTitleControlClassName | `string` | | 标题控制区附加 class |
| bodyControlClassName | `string` | | 内容控制区附加 class |
| actionsControlClassName | `string` | | actions 与 footer 控制区附加 class |
| title | SchemaNode | | 标题。`false` / 空串隐藏；有 `header` 时不渲染 |
| header | SchemaNode | | 头部容器，优先于 `title` |
| body | SchemaNode | | 内容容器 |
| footer | SchemaNode | | 底部容器 |
| affixFooter | `boolean` \| `'always'` | | 按 truthy 判定；是否固定底部容器（sticky） |
| collapsible | `boolean` | | 标题栏右侧折叠箭头；折叠只藏 body / footer |
| actions | Array\<Action\> | | 按钮区域；缺 `type` 时按 `button` |
| subFormMode | `"normal"` \| `"inline"` \| `"horizontal"` | | Panel 子表单项默认展示方式 |
| subFormHorizontal | `object` | | Panel 子表单项水平布局配置（`left` / `right`） |
| themeCss | `object` | | 按区域 key（base / header / title / body / footerControlClassName）注入自定义样式 |
| wrapperCustomStyle | `object` | | 外层自定义样式对象（如 `root`），后于 `themeCss` 注入 |

## 和 Amis 的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 不搬 `.cxd-Panel` 前缀；默认区域皮肤类是 `.vamis-panel-heading` / `.vamis-panel-body` / `.vamis-panel-footer`，`data-vamis-panel*` 只做定位。区域默认类与 Amis `Panel-heading` 等一一对应；作者传 `*ClassName` 时同样替换默认类，`themeCss` 的 `headerControlClassName` 权重后缀跟随默认类（`.vamis-panel-heading` 对应 Amis `.cxd-Panel-heading`）。
- 作者 `className` 落在 `.vamis-node`（SchemaRenderer 统一包装层），`Panel--*` 色档另拷到内层根；Amis 直接落在 Panel 根。普通工具类在 Vamis 写在外层，视觉间距仍围绕面板。
- 深色色档：Vamis 深色 `--primary` 保持品牌色 `rgb(36, 104, 242)`，Amis 深色主题为 `rgb(22, 119, 255)`；标题文字两边都用 `neutral-text-11` 反色，但各自深色 token 值不同（Vamis `#182230` / Amis `#070d14`）。面板底色、边线、标题底色也同样走各自的深色 token（Vamis 画布 / 升高面整体比 Amis 浅，属既有全局主题差异）。
- 动作按钮皮肤由 `button` / `action` 组件提供（圆角、边框、padding、transition 等与 Amis 6.13 cxd Button 存在既有差异），本页只负责 Panel 的槽位与间距；footer 第二按钮起 8px 间距、actions 全部按钮 8px 间距与 Amis 对齐。
- 尾随零宽边框的 computed `border-*-color` / `border-*-style` 会受 Tailwind preflight 默认值影响（border-width 为 0，不绘制，无可见差异）。
- 子表单：`subFormMode` / `subFormHorizontal` 在 Amis 源码里经 render props 传给 body；Vamis 用局部表单上下文传给整个 Panel 子树（含 header / footer 里的表单项）。本任务使无祖先 Form 的独立 Panel 也生效，并让 Panel 内最后一个表单项去掉下边距（对齐 Amis `.Form-item:last-child`）。
- 独立 Panel 里的水平表单项用 CSS grid 实现，Amis 用 flex；`align-items` 计算值不同（Vamis `flex-start` / Amis `normal`），单行可见布局一致。
- `themeCss` / `wrapperCustomStyle` 已接共享 CustomStyle 管道（2026-12-20；根 + header / title / body / footer 区域）。`Panel--primary` 等色档已接（写在 `className`，落到内层 chrome）。移动端表单面板走 Form chrome，不是 Panel 渲染器再长一套。
- 与 Amis 文档站同页对比的完整差异表、截图与计算样式证据见仓库 spec `docs/superpowers/specs/component/layout/2026-12-22-panel-dual-site-verify.md`。
