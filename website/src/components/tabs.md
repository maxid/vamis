---
title: Tabs 选项卡
outline: deep
---

# Tabs 选项卡

::: info 实现进度 100% · 已完成
文档主路径已对齐：`tabs[].body` / `tab`、`source`、`activeKey` / `defaultKey`、`disabled`、`tabsMode` 九种、工具栏、图标、`showTip`、表单 `name`、增删改拖（Sortable 250ms）、折叠「更多」/`collapseBtnLabel`、默认按容器溢出（不用写字段）、地址栏 `#hash` 来回同步、`change` / `delete`、`changeActiveKey` / `deleteTab`。2026-12-23 补齐 `swipeable` 移动端手势切换、chrome 两侧耳朵 SVG（hover / active 底色与 8px 圆角）、单项 `tabs[x].unmountOnExit` / `tabs[x].reload` 与 `onSelect` 字符串，并完成桌面 / 375px × 浅 / 深双站实测（差异见下）。line 切页下划线滑动（优化，不同于 Amis）。`themeCss` / `wrapperCustomStyle` 已接共享 CustomStyle 管道（2026-12-20；tab 的 `panelControlClassName` 同时挂链接与 pane）。
:::

选项卡容器。Vamis 用 YAML 或 JSON 书写，字段名不改写。

属于侧栏分类 **布局**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。默认吃满布局槽宽度。

## 基本用法

```schema: scope="body"
{
    "type": "tabs",
    "swipeable": true,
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

默认按 `tabs` 成员数生成选项卡。根据数据动态生成时再配 `source`：模板会按数组重复，`${a}` / `${b}` 取当前项。

```schema
{
    "type": "page",
    "data": {
        "arr": [
            {
                "a": "收入",
                "b": 199
            },
            {
                "a": "支出",
                "b": 299
            }
        ]
    },
    "body": [
        {
            "type": "tabs",
            "source": "${arr}",
            "tabs": [
                {
                    "title": "${a}",
                    "body": {
                        "type": "tpl",
                        "tpl": "金额：${b|number}元"
                    }
                }
            ]
        }
    ]
}
```

## 拖拽排序

```schema: scope="body"
{
    "type": "tabs",
    "draggable": true,
    "tabs": [
        {
            "title": "Tab 1",
            "tab": "Content 1"
        },
        {
            "title": "Tab 2",
            "tab": "Content 2"
        },
        {
            "title": "Tab 3",
            "tab": "Content 3"
        }
    ]
}
```

## 可增加、删除

单个 tab 的 `closable` 优先级高于整体。`addBtnText` 改新增按钮文案。

```schema: scope="body"
{
    "type": "tabs",
    "closable": true,
    "addable": true,
    "addBtnText": "新增Tab",
    "tabs": [
        {
            "title": "Tab 1",
            "tab": "Content 1",
            "closable": false
        },
        {
            "title": "Tab 2",
            "tab": "Content 2"
        }
    ]
}
```

## 可编辑标签名

双击标签名进入编辑。`title` 为 SchemaNode 时不支持双击改名。

```schema: scope="body"
{
    "type": "tabs",
    "editable": true,
    "tabs": [
        {
            "title": "Tab 1",
            "tab": "Content 1"
        },
        {
            "title": "Tab 2",
            "tab": "Content 2"
        },
        {
            "title": "双击编辑",
            "tab": "Content 2"
        }
    ]
}
```

## 可禁用

```schema: scope="body"
{
    "type": "tabs",
    "tabs": [
        {
            "title": "Tab 1",
            "tab": "Content 1"
        },
        {
            "title": "Tab 2",
            "tab": "Content 2",
            "disabled": true
        }
    ]
}
```

## 显示提示

```schema: scope="body"
{
    "type": "tabs",
    "showTip": true,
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

## 作为表单项的值

表单里给 tabs 配了 `name`，它会作为提交项。默认取 `title`。

```schema: scope="body"
{
    "type": "form",
    "debug": true,
    "body": [
        {
            "type": "tabs",
            "name": "tab",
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
    ]
}
```

不想用 title 时，给每个 tab 设 `value`：

```schema: scope="body"
{
    "type": "form",
    "debug": true,
    "body": [
        {
            "type": "tabs",
            "name": "tab",
            "tabs": [
                {
                    "title": "Tab 1",
                    "tab": "Content 1",
                    "value": 0
                },
                {
                    "title": "Tab 2",
                    "tab": "Content 2",
                    "value": 1
                }
            ]
        }
    ]
}
```

不在表单里时，`name` 读写当前数据域；已有值会选中对应标签：

```schema: scope="body"
type: page
data:
  current: b
body:
  - type: tabs
    name: current
    tabs:
      - title: Tab 1
        value: a
        tab: Content 1
      - title: Tab 2
        value: b
        tab: Content 2
  - type: tpl
    tpl: 当前值：${current}
```

## 展示模式

`tabsMode` 默认 `line`。也可写 `mode`（动作示例里常见）。

### 简约

```schema: scope="body"
{
    "type": "tabs",
    "tabsMode": "simple",
    "tabs": [
        {
            "title": "简约(10)",
            "body": "选项卡内容1",
            "icon": "fa fa-home"
        },
        {
            "title": "选项卡2",
            "body": "选项卡内容2"
        },
        {
            "title": "选项卡3",
            "body": "选项卡内容3"
        }
    ]
}
```

### 加强

```schema: scope="body"
{
    "type": "tabs",
    "tabsMode": "strong",
    "tabs": [
        {
            "title": "选项卡1",
            "body": "选项卡内容1"
        },
        {
            "title": "选项卡2",
            "body": "选项卡内容2"
        },
        {
            "title": "选项卡3",
            "body": "选项卡内容3"
        }
    ]
}
```

### 线型

```schema: scope="body"
{
    "type": "tabs",
    "tabsMode": "line",
    "tabs": [
        {
            "title": "选项卡1",
            "body": "选项卡内容1"
        },
        {
            "title": "选项卡2",
            "body": "选项卡内容2"
        },
        {
            "title": "选项卡3",
            "body": "选项卡内容3"
        }
    ]
}
```

### 卡片

```schema: scope="body"
{
    "type": "tabs",
    "tabsMode": "card",
    "tabs": [
        {
            "title": "选项卡1",
            "body": "选项卡内容1"
        },
        {
            "title": "选项卡2",
            "body": "选项卡内容2"
        },
        {
            "title": "选项卡3",
            "body": "选项卡内容3"
        }
    ]
}
```

### 仿 Chrome

仿 Chrome tab 样式，两侧耳朵 SVG 与 Amis 同款（`chrome-tab-background`）。

```schema: scope="body"
{
    "type": "tabs",
    "tabsMode": "chrome",
    "tabs": [
        {
            "title": "选项卡1",
            "body": "选项卡内容1"
        },
        {
            "title": "选项卡2",
            "body": "选项卡内容2"
        },
        {
            "title": "选项卡3",
            "body": "选项卡内容3"
        }
    ]
}
```

### 水平铺满

```schema: scope="body"
{
    "type": "tabs",
    "tabsMode": "tiled",
    "tabs": [
        {
            "title": "选项卡1",
            "body": "选项卡内容1"
        },
        {
            "title": "选项卡2",
            "body": "选项卡内容2"
        },
        {
            "title": "选项卡3",
            "body": "选项卡内容3"
        },
        {
            "title": "选项卡4",
            "body": "选项卡内容4"
        }
    ]
}
```

### 选择器型

```schema: scope="body"
{
    "type": "tabs",
    "tabsMode": "radio",
    "tabs": [
        {
            "title": "选项卡1",
            "body": "选项卡内容1"
        },
        {
            "title": "选项卡2",
            "body": "选项卡内容2"
        },
        {
            "title": "选项卡3",
            "body": "选项卡内容3"
        }
    ]
}
```

### 垂直

```schema: scope="body"
{
    "type": "tabs",
    "tabsMode": "vertical",
    "tabs": [
        {
            "title": "选项卡1",
            "body": "选项卡内容1"
        },
        {
            "title": "选项卡2",
            "body": "选项卡内容2"
        },
        {
            "title": "选项卡3",
            "body": "选项卡内容3"
        }
    ]
}
```

### 侧边栏模式

`sidePosition` 设标签栏位置。

```schema: scope="body"
{
    "type": "tabs",
    "tabsMode": "sidebar",
    "sidePosition": "right",
    "tabs": [
        {
            "title": "按钮",
            "body": "选项卡内容1",
            "icon": "fa fa-square"
        },
        {
            "title": "动作",
            "body": "选项卡内容2",
            "icon": "fa fa-gavel"
        }
    ]
}
```

## 配置顶部工具栏

配置 `toolbar` 实现顶部工具栏。

```schema: scope="body"
{
    "type": "tabs",
    "toolbar": [
        {
            "type": "button",
            "label": "按钮",
            "size": "sm",
            "actionType": "dialog",
            "dialog": {
                "title": "弹窗标题",
                "body": "你点击了"
            }
        }
    ],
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

## 配置 hash

单个 tab 可写 `hash`。来回切换都会同步地址栏 `#hash`，浏览器前进后退也会切回对应项。

```schema: scope="body"
{
    "type": "tabs",
    "tabs": [
        {
            "title": "Tab 1",
            "hash": "tab1",
            "tab": "Content 1"
        },
        {
            "title": "Tab 2",
            "hash": "tab2",
            "tab": "Content 2"
        }
    ]
}
```

## 默认显示某个选项卡

配 `activeKey`，hash 或索引（`0` 是第一项）。

#### 配置 hash 值

支持变量，如 `"tab${id}"`。

```schema: scope="body"
{
    "type": "tabs",
    "activeKey": "tab2",
    "tabs": [
        {
            "title": "Tab 1",
            "hash": "tab1",
            "tab": "Content 1"
        },
        {
            "title": "Tab 2",
            "hash": "tab2",
            "tab": "Content 2"
        }
    ]
}
```

内容来源于 source：

```schema: scope="body"
{
    "type": "page",
    "data": {
        "arr": [
            {
                "a": "收入",
                "b": 199,
                "key": "a"
            },
            {
                "a": "支出",
                "b": 299,
                "key": "b"
            }
        ]
    },
    "body": [
        {
            "type": "tabs",
            "activeKey": "b",
            "source": "${arr}",
            "tabs": [
                {
                    "title": "${a}",
                    "hash": "${key}",
                    "body": {
                        "type": "tpl",
                        "tpl": "金额：${b|number}元"
                    }
                }
            ]
        }
    ]
}
```

#### 配置索引值

单个 tab 不要配 `hash`，`0` 代表第一个。支持变量，如 `"${id}"`。

```schema: scope="body"
{
    "type": "tabs",
    "activeKey": 1,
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

### 动态设置选项卡

```schema
{
  "type": "page",
    "data": {
    "key": 2
  },
  "body": [
    {
      "type": "radios",
      "name": "key",
      "mode": "inline",
      "label": "激活的选项卡",
      "options": [
        {
          "label": "Tab 1",
          "value": 0
        },
        {
          "label": "Tab 2",
          "value": 1
        },
        {
          "label": "Tab 3",
          "value": 2
        }
      ]
    },
    {
      "type": "tabs",
      "activeKey": "${key|toInt}",
      "tabs": [
        {
          "title": "Tab 1",
          "tab": "Content 1"
        },
        {
          "title": "Tab 2",
          "tab": "Content 2"
        },
        {
          "title": "Tab 3",
          "tab": "Content 3"
        }
      ]
    }
  ]
}
```

### 初始化设置默认选项卡

```schema
{
  "type": "page",
  "data": {
    "defaultKey": 1,
    "key": 2
  },
  "body": [
    {
      "type": "radios",
      "name": "key",
      "mode": "inline",
      "label": "激活的选项卡",
      "options": [
        {
          "label": "Tab 1",
          "value": 0
        },
        {
          "label": "Tab 2",
          "value": 1
        },
        {
          "label": "Tab 3",
          "value": 2
        }
      ]
    },
    {
      "type": "tabs",
      "activeKey": "${activeKey|toInt}",
      "defaultKey": "${defaultKey|toInt}",
      "tabs": [
        {
          "title": "Tab 1",
          "tab": "Content 1"
        },
        {
          "title": "Tab 2",
          "tab": "Content 2"
        },
        {
          "title": "Tab 3",
          "tab": "Content 3"
        }
      ]
    }
  ]
}
```

初始化时若 `activeKey` 求空，会落到 `defaultKey`。`defaultKey` 只在挂载时用一次，不跟上下文变。

## 图标

`icon` 可以是 Font Awesome class 或带 `.` 的 URL。

```schema: scope="body"
{
    "type": "tabs",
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

## title 自定义

`title` 可以是 SchemaNode。此时 `editable` 双击改名无效。

```schema: scope="body"
{
    "type": "tabs",
    "addBtnText": "新增Tab",
    "showTip": true,
    "tabs": [
        {
            "title": {
                "type": "container",
                "body": [
                    {
                        "type": "tpl",
                        "tpl": "这里是容器内容区"
                    },
                    {
                        "type": "icon",
                        "icon": "cloud"
                    }
                ]
            },
            "closable": true,
            "tab": "Content 1",
            "tip": "容器内容区提示"
        },
        {
            "title": "Tab 2",
            "tab": "Content 2"
        }
    ]
}
```

## 配置超出折叠

`collapseOnExceed` 超出后折进「更多」；`collapseBtnLabel` 改按钮文案（未写时 zh-CN 为「更多」）。

```schema: scope="body"
{
    "type": "tabs",
    "tabsMode": "tiled",
    "collapseOnExceed": 3,
    "collapseBtnLabel": "展开",
    "tabs": [
        {
            "title": "Tab 1",
            "tab": "Content 1"
        },
        {
            "title": "Tab 2",
            "tab": "Content 2"
        },
        {
            "title": "Tab 3",
            "tab": "Content 3"
        },
        {
            "title": "Tab 4",
            "tab": "Content 4"
        },
        {
            "title": "Tab 5",
            "tab": "Content 5"
        }
    ]
}
```

## 超出容器

**默认就这样，tabs 上不用写溢出字段。** 项比容器宽（或 `vertical` / `sidebar` 时比容器高）就会滚，并在右侧或底部出「更多」。仍可写 `collapseBtnLabel` 改按钮文案、写 `collapseOnExceed` 改成按个数折叠。下面横向/纵向只是换外观，外壳限高是为了让纵向看得见裁切，不是开关。

```schema: scope="body"
{
    "type": "form",
    "wrapWithPanel": false,
    "actions": [],
    "body": [
        {
            "type": "button-group-select",
            "name": "dir",
            "label": false,
            "value": "line",
            "options": [
                { "label": "横向", "value": "line" },
                { "label": "纵向", "value": "vertical" }
            ]
        },
        {
            "type": "tabs",
            "tabsMode": "${dir}",
            "collapseBtnLabel": "展开",
            "style": { "height": "240px" },
            "tabs": [
                { "title": "Tab 0", "tab": "Content of tab 0" },
                { "title": "Tab 1", "tab": "Content of tab 1" },
                { "title": "Tab 2", "tab": "Content of tab 2" },
                { "title": "Tab 3", "tab": "Content of tab 3" },
                { "title": "Tab 4", "tab": "Content of tab 4" },
                { "title": "Tab 5", "tab": "Content of tab 5" },
                { "title": "Tab 6", "tab": "Content of tab 6" },
                { "title": "Tab 7", "tab": "Content of tab 7" },
                { "title": "Tab 8", "tab": "Content of tab 8" },
                { "title": "Tab 9", "tab": "Content of tab 9" },
                { "title": "Tab 10", "tab": "Content of tab 10" },
                { "title": "Tab 11", "tab": "Content of tab 11" },
                { "title": "Tab 12", "tab": "Content of tab 12" },
                { "title": "Tab 13", "tab": "Content of tab 13" },
                { "title": "Tab 14", "tab": "Content of tab 14" },
                { "title": "Tab 15", "tab": "Content of tab 15" },
                { "title": "Tab 16", "tab": "Content of tab 16" },
                { "title": "Tab 17", "tab": "Content of tab 17" },
                { "title": "Tab 18", "tab": "Content of tab 18" },
                { "title": "Tab 19", "tab": "Content of tab 19" }
            ]
        }
    ]
}
```

## mountOnEnter

默认 `mountOnEnter: true`：只有点中的 tab 才挂载内容。内容多时能提升性能，第一次点击会有一点停顿。

## unmountOnExit

切走时销毁隐藏项，配 `"unmountOnExit": true`。单个 tab 还能用 `tabs[x].unmountOnExit` / `tabs[x].reload` 覆盖：生效优先级为 `tabs[x].reload` 布尔值 > `tabs[x].unmountOnExit` 布尔值 > 组件级 `unmountOnExit`。`reload: true` 每次进入都重新渲染（对 CRUD 重新拉取有用）；`reload: false` 可在组件级 `unmountOnExit: true` 时保留该项。

## 监听切换事件

切换走 `onEvent.change`，也可以用 `onSelect` 直接拿 key：支持函数或函数体字符串（参数 `key`、`props`），字符串与 Amis 同签名 `str2AsyncFunction(key, props)`，但 Vamis 只在 `env.trusted === true` 时编译（文档预览默认开启）。点当前激活项也会触发（对齐 Amis）。

```schema: scope="body"
{
    "type": "tabs",
    "activeKey": "tab2",
    "onSelect": "alert(key)",
    "tabs": [
      {
        "title": "Tab 1",
        "hash": "tab1",
        "tab": "Content 1"
      },
      {
        "title": "Tab 2",
        "hash": "tab2",
        "tab": "Content 2"
      }
    ]
  }
```

会传递 key 参数和 props（含 schema 字段、`data`、`env`）。

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| type | `string` | `"tabs"` | 指定为 Tabs 渲染器 |
| defaultKey | `string` / `number` | | 初始化激活项，hash 或索引，支持表达式 |
| activeKey | `string` / `number` | | 激活项，hash 或索引，支持表达式，可跟数据变化 |
| className | [`ClassName`](/types/classname) | | 外层 class，打在 `div.vamis-node` |
| linksClassName | [`ClassName`](/types/classname) | | 标题区 class |
| contentClassName | [`ClassName`](/types/classname) | | 内容区 class |
| tabsMode | `string` | `"line"` | `line` / `card` / `radio` / `vertical` / `chrome` / `simple` / `strong` / `tiled` / `sidebar`。也可写 `mode` |
| tabs | `Array` | | 选项卡列表 |
| source | `string` | | 关联数据后重复生成选项卡 |
| toolbar | [`SchemaNode`](/types/schemanode) | | 顶部工具栏 |
| toolbarClassName | [`ClassName`](/types/classname) | | 工具栏 class |
| tabs[x].title | `string` \| [`SchemaNode`](/types/schemanode) | | 标题；为 SchemaNode 时不支持 `editable` 双击改名 |
| tabs[x].icon | `icon` | | 图标 |
| tabs[x].iconPosition | `left` / `right` | `left` | 图标位置 |
| tabs[x].tab / body | [`SchemaNode`](/types/schemanode) | | 内容区，`body` 优先 |
| tabs[x].hash | `string` | | 激活 key；与 `activeKey` 对应 |
| tabs[x].reload | `boolean` | | 每次进入重新渲染（切走卸载）；优先于 `tabs[x].unmountOnExit` 与组件级 `unmountOnExit` |
| tabs[x].unmountOnExit | `boolean` | | 单项切走卸载，覆盖组件级 `unmountOnExit` |
| tabs[x].className | [`ClassName`](/types/classname) | | Tab 内容区 class |
| tabs[x].tip | `string` | | 开启 `showTip` 后 hover 提示；不写则用 title |
| tabs[x].closable | `boolean` | false | 是否可删，优先于组件 `closable` |
| tabs[x].disabled | `boolean` | false | 是否禁用 |
| tabs[x].value | `any` | | 作为表单项时写入的值，默认 title |
| mountOnEnter | `boolean` | true | 点中才挂载 |
| unmountOnExit | `boolean` | false | 切走卸载隐藏项（单个 tab 可覆盖） |
| addable | `boolean` | false | 是否支持新增 |
| addBtnText | `string` | `新增` | 新增按钮文案 |
| closable | `boolean` | false | 是否支持删除 |
| draggable | `boolean` | false | 是否支持拖拽 |
| showTip | `boolean` | false | 是否支持提示 |
| showTipClassName | `string` | | 提示的 class |
| editable | `boolean` | false | 是否可编辑标签名 |
| scrollable | `boolean` | true | 属性废弃，未接 |
| sidePosition | `left` / `right` | `left` | `sidebar` 模式下标签栏位置 |
| collapseOnExceed | `number` | | 可选。写了才按个数折叠。默认不写，按容器宽高滚动 +「更多」 |
| collapseBtnLabel | `string` | `more` | 可选。默认溢出和 `collapseOnExceed` 的「更多」按钮文案。未写时 zh-CN 显示「更多」 |
| swipeable | `boolean` | false | 开启移动端手势滑动切换（`env.mobileUI === true` 时生效） |
| onSelect | `string` / 函数 | | 切换后执行，参数 `key`、`props`；函数体字符串仅在 `env.trusted` 下编译 |

## 事件表

当前组件会对外派发以下事件，可以通过 `onEvent` 来监听，`actions` 里用 `${event.data.[参数名]}` 取数据，详见 [事件动作](/concepts/event-action)。

| 事件名称 | 事件参数 | 说明 |
| --- | --- | --- |
| change | `value: number \| string` 选项卡 hash 或索引 | 切换选项卡时触发 |
| delete | `value: number \| string` 选项卡 hash 或索引 | 删除选项卡时触发 |

### change

```schema: scope="body"
{
    "type": "tabs",
    "mode": "line",
    "tabs": [
    {
        "title": "选项卡1",
        "body": "选项卡内容1"
    },
    {
        "title": "选项卡2",
        "body": "选项卡内容2"
    },
    {
        "title": "选项卡3",
        "body": "选项卡内容3"
    }
    ],
    "onEvent": {
        "change": {
            "actions": [
                {
                    "actionType": "toast",
                    "args": {
                    "msgType": "info",
                    "msg": "切换至选项卡${event.data.value}"
                    }
                }
            ]
        }
    }
}
```

### delete

```schema: scope="body"
{
    "type": "tabs",
    "closable": true,
    "mode": "line",
    "tabs": [
    {
        "title": "选项卡1",
        "body": "选项卡内容1"
    },
    {
        "title": "选项卡2",
        "body": "选项卡内容2"
    },
    {
        "title": "选项卡3",
        "body": "选项卡内容3"
    }
    ],
    "onEvent": {
        "delete": {
            "actions": [
                {
                    "actionType": "toast",
                    "args": {
                        "msgType": "info",
                        "msg": "删除选项卡${event.data.value}"
                    }
                }
            ]
        }
    }
}
```

## 动作表

其他组件可以通过 `actionType` + `componentId` 触发。详见 [事件动作](/concepts/event-action)。

| 动作名称 | 动作配置 | 说明 |
| --- | --- | --- |
| changeActiveKey | `activeKey: number \| string` | 激活指定选项卡。数字按 **从 1 起** 的序号 |
| deleteTab | `deleteHash: string` | 按 hash 删除指定选项卡 |

### changeActiveKey

```schema: scope="body"
[
    {
      "type": "action",
      "label": "激活选项卡1",
      "className": "mr-3 mb-3",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "changeActiveKey",
              "componentId": "tabs-change-receiver",
              "args": {
                "activeKey": 1
              }
            }
          ]
        }
      }
    },
    {
      "type": "action",
      "label": "激活选项卡2",
      "className": "mr-3 mb-3",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "changeActiveKey",
              "componentId": "tabs-change-receiver",
              "args": {
                "activeKey": 2
              }
            }
          ]
        }
      }
    },
    {
      "type": "action",
      "label": "激活选项卡3",
      "className": "mr-3 mb-3",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "changeActiveKey",
              "componentId": "tabs-change-receiver",
              "args": {
                "activeKey": 3
              }
            }
          ]
        }
      }
    },
    {
      "id": "tabs-change-receiver",
      "type": "tabs",
      "mode": "line",
      "tabs": [
        {
          "title": "选项卡1",
          "body": "选项卡内容1"
        },
        {
          "title": "选项卡2",
          "body": "选项卡内容2"
        },
        {
          "title": "选项卡3",
          "body": "选项卡内容3"
        }
      ]
    }
]
```

### deleteTab

```schema: scope="body"
[
    {
      "type": "action",
      "label": "删除选项卡1",
      "className": "mr-3 mb-3",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "deleteTab",
              "componentId": "tabs-delete-receiver",
              "args": {
                "deleteHash": "tab1"
              }
            }
          ]
        }
      }
    },
    {
      "type": "action",
      "label": "删除选项卡2",
      "className": "mr-3 mb-3",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "deleteTab",
              "componentId": "tabs-delete-receiver",
              "args": {
                "deleteHash": "tab2"
              }
            }
          ]
        }
      }
    },
    {
      "type": "action",
      "label": "删除选项卡3",
      "className": "mr-3 mb-3",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "deleteTab",
              "componentId": "tabs-delete-receiver",
              "args": {
                "deleteHash": "tab3"
              }
            }
          ]
        }
      }
    },
    {
      "id": "tabs-delete-receiver",
      "type": "tabs",
      "mode": "line",
      "tabs": [
        {
          "title": "选项卡1",
          "hash": "tab1",
          "body": "选项卡内容1"
        },
        {
          "title": "选项卡2",
          "hash": "tab2",
          "body": "选项卡内容2"
        },
        {
          "title": "选项卡3",
          "hash": "tab3",
          "body": "选项卡内容3"
        }
      ]
    }
]
```

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- `swipeable`（移动端手势切换）、chrome 耳朵 SVG、单项 `tabs[x].unmountOnExit` / `tabs[x].reload`、`onSelect` 字符串已对齐 Amis 6.13.0（2026-12-23 双站核验，见仓库 spec `docs/superpowers/specs/component/layout/2026-12-23-tabs-dual-site-verify.md`）。
- `onSelect` 字符串函数体在 Vamis 只在 `env.trusted === true` 时编译执行；Amis 6.13.0 的 `str2AsyncFunction` 无条件执行。文档预览 / Playground 默认开启，SDK 默认关闭。
- `swipeable` 的手势只在 `env.mobileUI === true` 时挂载（文档移动预览 / SDK 显式传 `mobileUI`）；Amis 渲染器用 `env.isMobile()`（`matchMedia(max-width: 768px)`）自动判定。
- `themeCss` / `wrapperCustomStyle` 已接共享 CustomStyle 管道（2026-12-20）。
- 示例：Vamis 文档用严格 JSON（Amis 文档「可编辑标签名」「配置超出折叠」两例带尾随逗号）；多一组「作为表单项的值」YAML（`name` 回显）与「超出容器」纵 / 横联动活示例；`deleteTab` 示例接收方 id 用 `tabs-delete-receiver`（Amis 为 `tabs-change-receiver`，语义相同）。其余 Amis 33 个主路径示例与 Vamis 对应示例字段 / 结构 / 取值一致。
- **优化（不同于 Amis）**：`tabsMode: line` 的激活下划线切页时滑动到目标项（0.3s、`cubic-bezier(0.215, 0.61, 0.355, 1)` 先快后慢，对齐 Ant Design Tabs ink-bar）。Amis 是立刻换色。`prefers-reduced-motion: reduce` 时不动画。
- **优化（不同于 Amis）**：溢出是默认行为，不用写字段。标签超出容器宽（横向）或高（`vertical` / `sidebar`）后可滚动且无滚动条，右侧或底部出「更多」。Amis 要写 `collapseOnExceed` 才折叠，默认不按容器裁切。
