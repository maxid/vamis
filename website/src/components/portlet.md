---
title: Portlet 门户栏目
outline: deep
---

# Portlet 门户栏目

::: info 实现进度 85% · 进行中
主路径已逐章双站核（2026-12-23，桌面 / 375 × 浅 / 深）：`tabs[].body` / `tab`、`source`、`description`、`hideHeader`、默认分隔线 / `divider: false`、全局与 tab 级 `toolbar`、`mountOnEnter` 默认 false、逐 tab `unmountOnExit` / `reload`（`reload` 布尔优先于 `unmountOnExit`）、按 Amis 源码补齐 `tabsMode`（line / card / radio / vertical / tiled，复用共享 Tabs 皮肤）与 tab 图标（Font Awesome / URL，左右 `iconPosition`）。`style` 落 Portlet 根（不再落 `.vamis-node`）。余：`themeCss`（全局）、多 tab 溢出折叠箭头（Amis Tabs 的自动溢出，本组件未接）、全局深色 / 移动字号色阶差、`className` 仍落宿主（差异表）。
:::

门户栏目：带边框的 Tabs。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

结构对齐 Amis：Portlet 内部是 Tabs（`.vamis-tabs--<mode>`），line 默认皮肤、全局 / tab 级工具栏 / 描述与 Tabs 共享样式；内容 pane 不留 Tabs 默认 12px 内边距（由 Portlet 根统一 12px）。

属于侧栏分类 **布局**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。默认吃满布局槽宽度。

## 基本用法

点「编辑 Schema」可切 JSON。

```schema
type: page
data:
  text: 这是一段描述信息
body:
  type: portlet
  description: ${text}
  tabs:
    - title: 标题
      tab: Content 1
    - title: 标题2
      tab: Content 2
```

## 隐藏头部

`hideHeader: true` 去掉标题栏，只展示第一项内容。

```schema: scope="body"
{
    "type": "portlet",
    "hideHeader": true,
    "tabs": [
        {
            "title": "Tab 1",
            "tab": "Content 1"
        }
    ]
}
```

## 设置 style

`style` 打在 Portlet 根（同 Amis `.Portlet`，支持对象 / 字符串表达式）。只有一项时标题没有选中态（无激活下划线）。对照示例 `borderColor: "#333"` 生效。

```schema: scope="body"
{
    "type": "portlet",
    "style": {
        "borderColor": "#333"
    },
    "tabs": [
        {
            "title": "Tab 1",
            "tab": "Content 1 style"
        }
    ]
}
```

## 去掉分隔线

默认头部有底部分隔线。`"divider": false` 去掉导航底线与激活下划线（按 Amis 文档与 `.Portlet-tab.no-divider` 的意图；Amis 6.13.0 运行时因选择器仍是旧 `.Tabs-links` 未能生效，见差异表）。

```schema: scope="body"
{
    "type": "portlet",
    "divider": false,
    "tabs": [
        {
            "title": "标题",
            "tab": "Content 1 nodiv"
        }
    ]
}
```

## 配置工具栏

`toolbar` 在 Tabs-links 内紧邻 tab 之后（Amis 6.13.0 实际布局；源码 `float: right` 在 flex 容器下不生效），不随 tab 切换。每个 tab 也可以写自己的 `toolbar`，只渲染当前 tab 的。缺 `type` 时按 `button`，`level` 默认 `link`，`size` 默认 `sm`。对照第一段不跑带 ajax / dialog 的活示例（API 换成本机 mock，字段与结构同 Amis 文档）：

```schema: scope="body"
{
    "type": "portlet",
    "toolbar": [
        {
            "label": "固定操作",
            "type": "button",
            "actionType": "ajax",
            "api": "/api/mock2/form/saveForm"
        }
    ],
    "tabs": [
        {
            "title": "Tab 1",
            "tab": "Content 1",
            "toolbar": [
                {
                    "label": "ajax请求",
                    "type": "button",
                    "actionType": "ajax",
                    "api": "/api/mock2/form/saveForm"
                },
                {
                    "type": "dropdown-button",
                    "level": "link",
                    "icon": "fa fa-ellipsis-h",
                    "hideCaret": true,
                    "buttons": [
                        {
                            "type": "button",
                            "label": "编辑",
                            "actionType": "dialog",
                            "dialog": {
                            "title": "编辑",
                            "body": "你正在编辑该卡片"
                            }
                        },
                        {
                            "type": "button",
                            "label": "删除",
                            "actionType": "dialog",
                            "dialog": {
                            "title": "提示",
                            "body": "你删掉了该卡片"
                            }
                        }
                    ]
                }
            ]
        },
        {
            "title": "Tab 2",
            "tab": "Content 2",
            "toolbar": [
                {
                    "type": "button",
                    "level": "link",
                    "url": "https://www.baidu.com",
                    "actionType": "url",
                    "size": "sm",
                    "label": "跳转2"
                }
            ]
        }
    ]
}
```

无远程动作的工具栏可以活跑：

```schema: scope="body"
{
    "type": "portlet",
    "toolbar": [
        {
            "label": "固定操作"
        }
    ],
    "tabs": [
        {
            "title": "Tab 1",
            "tab": "Content 1 tool",
            "toolbar": [
                {
                    "label": "本页操作"
                }
            ]
        },
        {
            "title": "Tab 2",
            "tab": "Content 2 tool"
        }
    ]
}
```

## source 动态数据

配置 `source`，按数组重复 tabs 模板，用法与 [Tabs](/components/tabs) 相同。

```schema
{
    "type": "page",
    "data": {
        "arr": [
            { "a": "收入", "b": 199 },
            { "a": "支出", "b": 299 }
        ]
    },
    "body": {
        "type": "portlet",
        "source": "${arr}",
        "tabs": [
            {
                "title": "${a}",
                "body": "金额：${b}元"
            }
        ]
    }
}
```

## 图标

通过 `icon` 可以设置 tab 的图标，可以是 fontawesome / SVG class 图标或 URL 地址；`iconPosition: "right"` 放文字右侧。图标盒 14×14（移动 16×16）、与文字间距 12px（8 + 4），对齐 Amis Tabs。

```schema: scope="body"
{
  "type": "portlet",
  "tabs": [
    {
      "title": "Tab 1",
      "tab": "Content 1",
      "icon": "https://suda.cdn.bcebos.com/images%2F2021-01%2Fdiamond.svg"
    },
    {
      "title": "Tab 2",
      "tab": "Content 2"
    }
  ]
}
```

## mountOnEnter

只有在点击卡片的时候才会渲染（默认 false，即初始全量挂载，`change` 事件照常先派发、阻止后不切换），在内容较多的时候可以提升性能，但第一次点击的时候会有卡顿。

## unmountOnExit

切换 tab 时销毁离开的 pane，请配置全局 `"unmountOnExit": true`。单个 tab 可写 `tabs[x].unmountOnExit`；`tabs[x].reload` 为布尔值时优先决定该 tab 是否每次离开销毁（同 Amis Portlet → Tab 透传）。

## tabsMode（Amis 源码字段）

Amis Portlet 源码 `tabsMode?: '' | 'line' | 'card' | 'radio' | 'vertical' | 'tiled'`（未列入其文档属性表）由 Portlet 透传给 Tabs。Vamis 按源码接 `tabsMode`，并以 `mode` 兜底（空串 / 未知值退回 line）；复用共享 Tabs 皮肤，内容 / 工具栏 / description 布局一致。示例：

```schema: scope="body"
{
  "type": "portlet",
  "tabsMode": "card",
  "tabs": [
    { "title": "Tab 1", "tab": "Content 1" },
    { "title": "Tab 2", "tab": "Content 2" }
  ]
}
```

## 属性表补充

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| tabsMode | `string` | `line` | Tabs 展示形式：`line` / `card` / `radio` / `vertical` / `tiled`（Amis 源码字段，未入其文档表；Vamis 已接） |
| tabs[x].icon | `icon` | | Font Awesome / class / URL / SVG 图标 |
| tabs[x].iconPosition | `'left' \| 'right'` | `left` | 图标在文字左 / 右 |
| tabs[x].unmountOnExit | `boolean` | | 该 tab 离开时卸载（优先于全局） |
| tabs[x].reload | `boolean` | | 布尔值时优先于 `unmountOnExit`，每次离开卸载重挂 |
| tabs[x].visible / disabled | `boolean` | | 表达式 / 布尔隐藏、禁用（继承 Tabs 语义） |
| tabs[x].title | `string \| Schema` | | 支持对象 schema 标题 |

## 监听切换事件

```schema: scope="body"
{
  "type": "portlet",
  "activeKey": 1,
  "onSelect": "alert(key)",
  "tabs": [
    {
      "title": "Tab 1",
      "tab": "Content 1"
    },
    {
      "title": "Tab 2",
      "tab": "Content 2"
    }
  ]
}
```

会传递 key 参数和 props

## 事件表

| 事件名称 | 事件参数 | 说明 |
| --- | --- | --- |
| change | `value: number \| string` 栏目 hash 或索引 | 切换栏目时触发 |

对照不跑带 toast 的 `change` 活示例：

```yaml
type: portlet
onEvent:
  change:
    actions:
      - actionType: toast
        args:
          msgType: info
          msg: 切到了 ${event.data.value}
tabs:
  - title: Tab 1
    tab: Content 1
  - title: Tab 2
    tab: Content 2
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| type | `string` | `"portlet"` | 指定为 Portlet 渲染器 |
| className | `string` | | 外层 class，打在 `div.vamis-node` |
| tabsClassName | `string` | | Tabs 区域 class |
| contentClassName | `string` | | 内容区 class |
| tabs | `Array` | | 栏目列表 |
| source | `string` | | 关联数据后重复生成栏目 |
| toolbar | SchemaNode | | 右侧工具栏，不随 tab 切换 |
| style | `string` \| `Object` | | 自定义样式 |
| description | 模板 | | 标题右侧信息 |
| hideHeader | `boolean` | false | 隐藏头部 |
| divider | `boolean` | true | 头部分隔线 |
| tabs[x].title | `string` | | Tab 标题 |
| tabs[x].tab / body | SchemaNode | | 内容区，`body` 优先 |
| tabs[x].toolbar | SchemaNode | | 随 tab 切换的工具栏 |
| mountOnEnter | `boolean` | false | 点中才挂载 |
| unmountOnExit | `boolean` | false | 切走卸载 |

## 和 Amis 文档的差异
- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- **scrollable**：Amis 6.13.0 `Tabs.tsx` 只保留 `scrollable?: boolean; // 属性废弃，为了兼容暂且保留` 声明，组件内部无任何读取；Portlet 透传给 Tabs 后无可见行为。Vamis 不造额外滚动逻辑，保留全部 tab 渲染；Amis Tabs 自动溢出折叠在 Vamis Portlet 暂未接（共享 Tabs 组件已有，仅未套到此静态布局）。
- **tabsMode**：Amis 源码有、其 6.13.0 文档属性表未列；Vamis 已接五种模式并复用共享 Tabs 皮肤（无 Amis 文档示例可逐图对比，以 Tabs 组件已验证皮肤 + 单测为据）。
- **icon**：Amis Tabs `img/Icon` 14×14、margin-right 8px，另 flex 内多 4px 合计 12px；移动断点 16×16。Vamis 通过图标 margin 4 + Button gap 8 = 12、移动媒体 16×16 对齐；`fa fa-*` 字形宽随字体（Amis 相同）。`tabs[x].title` 对象 schema 同接。
- **工具栏位置**：Amis 6.13.0 实测 `.Portlet-toolbar` 为 `ul.Tabs-links` 的 flex 子项，`float:right` 不生效，按钮紧邻 tabs 左侧依次排开（root 与 toolbar y/高 31 一致，toolbar x rel 118.97）；Vamis 同位置，每按钮 4px 左间距。文档「在右侧」与 Amis CSS 原意（float:right）按实测注明。
- **style / className**：Amis `style` 在 `.Portlet` 根；Vamis 已通过 `styleToComponent` 把 `schema.style` 从宿主移到 Portlet 根（对照 `borderColor` 双站均为 `rgb(51,51,51)`）。`className` 仍落 `.vamis-node` 宿主（Amis 在根），无可见示例依赖，记录为差。
- **divider:false**：Amis `.Portlet-tab.no-divider .Tabs-links { border-bottom:none }` 仍指向旧 DOM；其 Tabs line 底线在 wrapper `::before`，实测 Amis 6.13 的「去掉分隔线」示例底线仍在。Vamis 按文档 / 源码意图隐藏底线与激活下划线（root 高 76 同 Amis 单 tab 高度 76；仅底线可见性差）。
- **activeKey**：Amis 源码 `Portlet.tsx` 初始化 `const activeKey = props.activeKey || 0` 并传 Tabs；其文档「监听切换事件」`activeKey: 1` 实测初始仍高亮 Tab 1（Amis 6.13.0 运行时）。Vamis 按源码 / 文档意图 `activeKey: 1` 高亮第二个 tab；点击切换与 change 一致。
- **change 阻止**：Vamis 派发 `change` 后 `prevented` 不切换；Amis docs 事件表只记 `change` 参数。
- **主题**：`themeCss` 走全局任务，不重复实现；深色下 Portlet 导航底线 / 边框用全局 `--border`（dark rgb(70,83,106) vs Amis rgb(92,96,102)）、文字用全局色阶；移动断点 Amis 正文 16/24 vs Vamis 14/21（全局移动字阶），故移动 描述 / 内容 / root 高差 3px 属全局差。浅色桌面核心几何（root 762×78 vs 764×78、tab 47×31、a 28×31、desc 112×21、toolbar 181×31、icon 14×14、pane 736×21）均对齐。
- **tabs[x].className** 默认值 `bg-white b-l b-r b-b wrapper-md` 未套到 pane；`iconPosition`、`reload`、`unmountOnExit` 已接。`source` 与文档一致。
