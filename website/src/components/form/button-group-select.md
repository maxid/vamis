---
title: ButtonGroupSelect 按钮点选
outline: deep
---

# ButtonGroupSelect 按钮点选

::: warning 实现进度 85% · 进行中
已接 `options` / `source`、单选 / 多选与 `joinValues` / `extractValue` / `delimiter`、`autoFill`、`change` 事件与 `clear` / `reset` / `reload` / `setValue` 动作；`vertical` / `tiled` / `block`、`btnLevel` / `btnActiveLevel`、`size`、`option.badge` 已对齐。余 `buttons` 动作组与 `btnClassName` / `btnActiveClassName`。
:::

`button-group-select` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

按钮集合当 select 点选用。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "button-group-select",
      "label": "选项",
      "name": "type",
      "options": [
        {
          "label": "Option A",
          "value": "a"
        },
        {
          "label": "Option B",
          "value": "b"
        },
        {
          "label": "Option C",
          "value": "c"
        }
      ]
    }
  ]
}
```

## 垂直模式

配置`"vertical": true`，实现垂直模式

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "button-group-select",
      "label": "选项",
      "name": "type",
      "vertical": true,
      "options": [
        {
          "label": "Option A",
          "value": "a"
        },
        {
          "label": "Option B",
          "value": "b"
        },
        {
          "label": "Option C",
          "value": "c"
        }
      ]
    }
  ]
}
```

## 平铺模式

配置 `"tiled": true` 实现平铺模式

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "button-group-select",
      "label": "选项",
      "name": "type",
      "tiled": true,
      "options": [
        {
          "label": "Option A",
          "value": "a"
        },
        {
          "label": "Option B",
          "value": "b"
        },
        {
          "label": "Option C",
          "value": "c"
        }
      ]
    }
  ]
}
```

## 按钮主题样式

配置 `btnLevel` 统一设置按钮主题样式，注意 `buttons ` 或 `options` 中的`level`属性优先级高于`btnLevel`。配置 `btnActiveLevel` 为按钮设置激活态时的主题样式。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "button-group-select",
      "label": "选项",
      "name": "type",
      "btnLevel": "light",
      "btnActiveLevel": "warning",
      "options": [
        {
          "label": "Option A",
          "value": "a"
        },
        {
          "label": "Option B",
          "value": "b"
        },
        {
          "label": "Option C",
          "value": "c",
          "level": "primary"
        }
      ]
    }
  ]
}
```

## 分开排布与文字点选按钮组

默认按钮之间按连体按钮组叠边排列。Vamis 新增 `appearance` 枚举属性扩展按钮组外观（不改动按钮原有 `level` / `ghost` 样式）：

- `default`（默认）：连体按钮组，保持原有样式。
- `separated`：分开独立排布的边框按钮组（间距 4px、无 `-1px` 叠边、保留各自完整圆角），按钮样式仍由 `btnLevel` / `btnActiveLevel` 控制；两端档位保持相同边框宽度（如 `default` 与 `primary`）时切换不会位移。
- `text`：文字点选按钮组，选项为无边框、无底色块的文字按钮，选中项只把文字变为 `var(--primary)` 主题色（hover 也仅变文字色）。选中前后边框（恒 0）、背景（恒透明）、字重和内边距完全一致，**切换选中态只改变文字颜色，选项自身与相邻文字位置零位移**，适合「今日 / 本周 / 本月 / 本年」等快捷区间切换。
- `segmented`：分段选择器滑块风格（浅灰轨道 + 白色滑块平滑滑到选中项），详见下方「分段选择器（滑动选中框）」。

```schema: scope="body"
type: form
wrapWithPanel: false
actions: []
body:
  - type: button-group-select
    label: "文字点选按钮组（appearance: text）"
    name: preset
    appearance: text
    value: week
    options:
      - { label: 今日, value: today }
      - { label: 本周, value: week }
      - { label: 本月, value: month }
      - { label: 本年, value: year }
  - type: button-group-select
    label: "分开排布的边框按钮（appearance: separated）"
    name: period
    appearance: separated
    btnLevel: default
    btnActiveLevel: primary
    value: month
    options:
      - { label: 日视图, value: day }
      - { label: 月视图, value: month }
      - { label: 年视图, value: year }
```

## 分段选择器（滑动选中框）

配置 `appearance: segmented` 呈现 Ant Design Pro 看板常见的分段选择器风格：浅灰轨道（`--bgs-segmented-track-bg`）内嵌白色浮起选中块（`--bgs-segmented-thumb-bg` 浅色取 `--card`，深色自动切换为更亮的填充色），按钮本体无边框透明底，选中文字 `--text-color`、未选中文字 `--text-secondary`。**分段选择器外框总高与日期选择器/输入框一致**：轨道内边距固定 `2px`，内部按钮与滑块高度为 `calc(var(--control-h) - 4px)`（默认 `28px`），轨道自适应总高即为 `var(--control-h)`（默认 `32px`，随控件高度 token 缩放），因此直接放进 `tabs.toolbar` 与日期范围选择器并排时二者严格等高，也不会把标签栏撑高。

切换选项时白色选中块会**平滑滑动**到新选项位置（宽度也同步过渡），滑动阻尼直接复用 Tabs 下划线的 `--tabs-ink-duration`（`0.3s`）与 `--tabs-ink-ease`（`cubic-bezier(0.215, 0.61, 0.355, 1)`）：首次挂载直接就位不滑动，鼠标点击与外部 `setValue` / 数据变更都会驱动滑块滑动；`prefers-reduced-motion: reduce` 时自动关闭滑动动画，容器尺寸变化由 `ResizeObserver` 自动重定位，按钮本身位置不移动。

```schema: scope="body"
type: form
wrapWithPanel: false
actions: []
body:
  - type: button-group-select
    label: 渠道
    name: channel
    appearance: segmented
    value: all
    options:
      - { label: 全部渠道, value: all }
      - { label: 线上, value: online }
      - { label: 门店, value: store }
  - type: tpl
    tpl: "当前选中渠道值：${channel}"
```

## 支持角标

按钮可支持角标，在 options 中配置

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "button-group-select",
      "label": "选项",
      "name": "type",
      "options": [
        {
          "label": "Option A",
          "value": "a"
        },
        {
          "label": "Option B",
          "value": "b",
          "badge": {
            "mode": "text",
            "text": 15
          }
        },
        {
          "label": "Option C",
          "value": "c",
          "badge": {
            "mode": "ribbon",
            "text": "HOT"
          }
        }
      ]
    }
  ]
}
```

## 属性表

当做选择器表单项使用时，除了支持 [普通表单项属性表](./formitem#%E5%B1%9E%E6%80%A7%E8%A1%A8) 中的配置以外，还支持下面一些配置

| 属性名 | 类型 | 默认值 | 说明 |
| -------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------- |
| type | `string` | `"button-group-select"` | 指定为 button-group-select 渲染器 |
| vertical | `boolean` | `false` | 是否使用垂直模式 |
| tiled | `boolean` | `false` | 是否使用平铺模式 |
| appearance | `'default' \| 'separated' \| 'text' \| 'segmented'` | `"default"` | Vamis 扩展的按钮组外观：`default` 连体按钮组；`separated` 分开独立排布的边框按钮组；`text` 文字点选按钮组（选中仅变主题色文字，零位移）；`segmented` 分段选择器（滑动选中块，阻尼同 Tabs 下划线） |
| btnLevel | `'link' \| 'primary' \| 'secondary' \| 'info'\|'success' \| 'warning' \| 'danger' \| 'light'\| 'dark' \| 'default'` | `"default"` | 按钮样式 |
| btnActiveLevel | `'link' \| 'primary' \| 'secondary' \| 'info'\|'success' \| 'warning' \| 'danger' \| 'light'\| 'dark' \| 'default'` | `"primary"` | 选中按钮样式 |
| options | `Array<object>`或`Array<string>` |  | [选项组](./options#%E9%9D%99%E6%80%81%E9%80%89%E9%A1%B9%E7%BB%84-options) |
| option.badge | `object` |  | [角标](../badge#属性表) |
| source | `string`或 [API](/types/api) |  | [动态选项组](./options#%E5%8A%A8%E6%80%81%E9%80%89%E9%A1%B9%E7%BB%84-source) |
| multiple | `boolean` | `false` | [多选](./options#%E5%A4%9A%E9%80%89-multiple) |
| labelField | `boolean` | `"label"` | [选项标签字段](./options#%E9%80%89%E9%A1%B9%E6%A0%87%E7%AD%BE%E5%AD%97%E6%AE%B5-labelfield) |
| valueField | `boolean` | `"value"` | [选项值字段](./options#%E9%80%89%E9%A1%B9%E5%80%BC%E5%AD%97%E6%AE%B5-valuefield) |
| joinValues | `boolean` | `true` | [拼接值](./options#%E6%8B%BC%E6%8E%A5%E5%80%BC-joinvalues) |
| extractValue | `boolean` | `false` | [提取值](./options#%E6%8F%90%E5%8F%96%E5%A4%9A%E9%80%89%E5%80%BC-extractvalue) |
| autoFill | `object` |  | [自动填充](./options#%E8%87%AA%E5%8A%A8%E5%A1%AB%E5%85%85-autofill) |

## 事件表

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`或`${event.data.[事件参数名]}`来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

> `[name]`表示当前组件绑定的名称，即`name`属性，如果没有配置`name`属性，则通过`value`取值。

| 事件名称 | 事件参数                  | 说明             |
| -------- | ------------------------- | ---------------- |
| change   | `[name]: string` 组件的值 | 选中值变化时触发 |

### change

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "button-group-select",
      "label": "选项",
      "name": "type",
      "options": [
        {
          "label": "Option A",
          "value": "a"
        },
        {
          "label": "Option B",
          "value": "b"
        },
        {
          "label": "Option C",
          "value": "c"
        }
      ],
      "onEvent": {
        "change": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msg": "${event.data.value|json}"
              }
            }
          ]
        }
      }
    }
  ]
}
```

## 动作表

当前组件对外暴露以下特性动作，其他组件可以通过指定`actionType: 动作名称`、`componentId: 该组件id`来触发这些动作，动作配置可以通过`args: {动作配置项名称: xxx}`来配置具体的参数，详细请查看[事件动作](/concepts/event-action#触发其他组件的动作)。

| 动作名称 | 动作配置                 | 说明                                                    |
| -------- | ------------------------ | ------------------------------------------------------- |
| clear    | -                        | 清空                                                    |
| reset    | -                        | 将值重置为初始值。否则为`resetValue`        |
| reload   | -                        | 重新加载，调用 `source`，刷新数据域数据刷新（重新加载） |
| setValue | `value: string` 更新的值 | 更新数据                                                |

### clear

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "button-group-select",
      "label": "选项",
      "name": "type",
      "id": "clear_type",
      "options": [
        {
          "label": "Option A",
          "value": "a"
        },
        {
          "label": "Option B",
          "value": "b"
        },
        {
          "label": "Option C",
          "value": "c"
        }
      ],
      "value": "b"
    },
    {
      "type": "button",
      "label": "清空",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "clear",
              "componentId": "clear_type"
            }
          ]
        }
      }
    }
  ]
}
```

### reset

如果配置了`resetValue`，则重置时使用`resetValue`的值，否则使用初始值。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "data": {
    "abc": {
      "type": "c"
    }
  },
  "body": [
    {
      "type": "button-group-select",
      "label": "选项",
      "name": "type",
      "id": "reset_type",
      "options": [
        {
          "label": "Option A",
          "value": "a"
        },
        {
          "label": "Option B",
          "value": "b"
        },
        {
          "label": "Option C",
          "value": "c"
        }
      ],
      "value": "b"
    },
    {
      "type": "button",
      "label": "重置",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "reset",
              "componentId": "reset_type"
            }
          ]
        }
      }
    }
  ]
}
```

### reload

只有选择器模式支持，即配置`source`，用于重新加载选择器的数据源。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "button-group-select",
      "label": "选项",
      "name": "type",
      "id": "reload_type",
      "source": "/api/mock2/form/getOptions?waitSeconds=1"
    },
    {
      "type": "button",
      "label": "重新加载",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "reload",
              "componentId": "reload_type"
            }
          ]
        }
      }
    }
  ]
}
```

### setValue

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "button-group-select",
      "label": "选项",
      "name": "type",
      "id": "setvalue_type",
      "options": [
        {
          "label": "Option A",
          "value": "a"
        },
        {
          "label": "Option B",
          "value": "b"
        },
        {
          "label": "Option C",
          "value": "c"
        }
      ],
      "value": "b"
    },
    {
      "type": "button",
      "label": "赋值",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "setValue",
              "componentId": "setvalue_type",
              "args": {
                "value": "c"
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
- Amis 文档属性表把 `btnActiveLevel` 默认写成 `default`，源码 `defaultProps` 是 `primary`；Vamis 按源码。
- 已接 `options` / `source`、单选 / 多选、`joinValues` / `extractValue` / `delimiter`、`autoFill`、`change` 事件与 `clear` / `reset` / `reload` / `setValue` 动作；`vertical` / `tiled` / `block`、`btnLevel` / `btnActiveLevel`、`size`、`option.badge` 与 Amis 连体按钮盒模型一致（basic/vertical/tiled/levels 根与按钮 243.3×32 / 81.77×63 / 764×32 等）。
- 补齐 `buttons` 动作组（按 Button schema 渲染并合并 `className` / Badge）；`btnClassName` / `btnActiveClassName` 按 Amis `getLevelFromClassName` 从 `btn-*` / `text-*` 推导 level 并加 `ButtonGroup-button--active` 类（不再把 `btnActiveClassName` 当 class）；option 支持 `icon`（FontAwesome / URL / SVG）与模板 `label`（`${...}` 过滤）。
- **扩展（不同于 Amis）**：新增 `appearance` 枚举属性（`default` / `separated` / `text` / `segmented`，默认 `default` 保持连体）。`segmented` 为分段选择器风格（浅灰轨道 + 滑动选中块，滑动时长与缓动复用 `--tabs-ink-duration` / `--tabs-ink-ease`，支持外部数据驱动、`prefers-reduced-motion` 降级与深色 token 覆盖）。`separated` 让按钮分开独立排布（间距 4px、无 `-1px` 叠边、保留各自圆角）；`text` 提供文字点选按钮组外观（未选中 `--text-color`、选中 `var(--primary)`，背景恒透明、边框恒 0、字重恒定，切换仅改文字颜色、零盒模型位移）。扩展不新增或修改按钮 `level` 档位、不修改 `levelToVariant` 与 `ghost` 样式。按钮组内角标层级对齐 Amis（`.ButtonGroup .Badge-* { z-index: 2 }`），避免文字/圆点角标跨在按钮交界时被后渲染的相邻按钮背景遮挡。该页已登记 `gen-component-pages.mjs` `HANDWRITTEN`，手写扩展内容不被生成器覆盖。
- 余 `themeCss`（全局皮肤任务）；option icon 按钮宽度 145.67 vs Amis 143.67（Button 原语 icon 16 vs 14 的既有差）。
