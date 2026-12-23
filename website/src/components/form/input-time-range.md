---
title: InputTimeRange 时间范围
outline: deep
---

# InputTimeRange 时间范围

::: info 实现进度 96% · 进行中
与 `input-date-range` 共用渲染器：桌面双时间列、窄屏 fallback 时间轮播、`timeConstraints`、confirm 校验（结束早于开始禁用）、`animation` 游标、`popOverContainerSelector` 已接。
:::

`input-time-range` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-time-range",
      "name": "times",
      "label": "时间范围"
    }
  ]
}
```

## 内嵌模式

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "input-time-range",
      "name": "times",
      "label": "时间范围",
      "embed": true
    }
  ]
}
```

## 显示秒

默认显示的是时和分，请参考以下配置，其中若`valueFormat`非时间戳格式时需与`displayFormat`精确度相同

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "input-time-range",
      "name": "times",
      "label": "时间范围",
      "valueFormat": "HH:mm:ss",
      "displayFormat": "HH:mm:ss"
    }
  ]
}
```

## 存成两个字段

默认季度范围存储一个字段，用 `delimiter` 分割，如果配置 `extraName` 则会存两个字段。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-time-range",
      "name": "begin",
      "extraName": "end",
      "label": "时间范围"
    }
  ]
}
```

## 属性表

除了支持 [普通表单项属性表](./formitem#%E5%B1%9E%E6%80%A7%E8%A1%A8) 中的配置以外，还支持下面一些配置

| 属性名 | 类型 | 默认值 | 说明 |
| ------------------------ | --------- | ------------------ | --------------------------------------------------------------------- |
| valueFormat | `string` | `HH:mm` | [时间范围选择器值格式](./date#%E5%80%BC%E6%A0%BC%E5%BC%8F) |
| displayFormat | `string` | `HH:mm` | [时间范围选择器显示格式](./date#%E6%98%BE%E7%A4%BA%E6%A0%BC%E5%BC%8F) |
| placeholder | `string` | `"请选择时间范围"` | 占位文本 |
| clearable | `boolean` | `true` | 是否可清除 |
| embed | `boolean` | `false` | 是否内联模式 |
| animation | `boolean` | `true` | 是否启用游标动画 |
| extraName | `string` |  | 是否存成两个字段 |
| popOverContainerSelector | `string` |  | 弹层挂载位置选择器，会通过`querySelector`获取 |

## 事件表

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`或`${event.data.[事件参数名]}`来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

> `[name]`表示当前组件绑定的名称，即`name`属性，如果没有配置`name`属性，则通过`value`取值。

| 事件名称 | 事件参数                  | 说明                             |
| -------- | ------------------------- | -------------------------------- |
| change   | `[name]: string` 组件的值 | 时间值变化时触发                 |
| focus    | `[name]: string` 组件的值 | 输入框获取焦点(非内嵌模式)时触发 |
| blur     | `[name]: string` 组件的值 | 输入框失去焦点(非内嵌模式)时触发 |

## 动作表

当前组件对外暴露以下特性动作，其他组件可以通过指定`actionType: 动作名称`、`componentId: 该组件id`来触发这些动作，动作配置可以通过`args: {动作配置项名称: xxx}`来配置具体的参数，详细请查看[事件动作](/concepts/event-action#触发其他组件的动作)。

| 动作名称 | 动作配置                                    | 说明                                                     |
| -------- | ------------------------------------------- | -------------------------------------------------------- |
| clear    | -                                           | 清空                                                     |
| reset    | -                                           | 将值重置为初始值。否则为`resetValue`         |
| setValue | `value: string` 更新的时间区间值，用`,`隔开 | 更新数据，依赖格式`format`，例如 '1617206400,1743436800' |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 与 `input-date-range` 同一实现：桌面双时间列 194×337、窄屏 fallback 双时间面板、确认时校验结束早于开始禁用、`timeConstraints`、`animation` 游标与 `popOverContainerSelector` 已核；存储默认 `HH:mm` 字符串。
- 深色走 Vamis token；Escape 关闭为 Vamis 无障碍扩展；双站桌面 / 375 × 浅 / 深证据见 `/tmp/vamis-date-family-verify/`。
