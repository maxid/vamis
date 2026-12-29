---
title: InputCity 城市选择器
outline: deep
---

# InputCity 城市选择器

::: warning 实现进度 80% · 进行中
移植 Amis 6.13.0 Amis UI 的 `CityDB.ts` 全国省市区数据（3950 行，省/市/区/街道编码）；桌面省/市/区三级 Select（`searchable` 过滤 + 清空、`itemClassName` 落根节点且弹层对齐触发器宽度 min 120px）、移动端 `CityArea`（结果框 + 280px 底部 PopUp + 三列 40×5 滚轮、默认 110101、省级联默认市/区、取消丢弃/确认写值）、`allowCity` / `allowDistrict` / `allowStreet`、`extractValue` / `joinValues` / `delimiter` 字符串编码或完整对象值、change 事件、clear/reset/setValue（内置 setValue 经 setData）、静态展示省市区街道名称。文档 8 个示例桌面逐章双站核过、375 移动同流程与 SDK compare 桌面/移动 **8/8**；余移动表单宿主宽度、滚轮无惯性、弹层 300 vs 302、搜索不高亮拆字、移动街道可编辑、深色 token 等可数差异。
:::

`input-city` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

城市选择器，方便输入城市，可以理解为自动配置了国内城市选项的 Select，支持到县级别。

## 基本用法

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "name": "city",
      "type": "input-city",
      "label": "城市",
      "searchable": true
    }
  ]
}
```

观察数据域中表单项的值，存储的是位置邮编。

## 配置选择级别

可以通过设置 `allowDistrict` 和 `allowCity` 设置用户选择级别，例如只选择省份：

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "name": "city",
      "type": "input-city",
      "label": "城市",
      "allowDistrict": false,
      "allowCity": false
    }
  ]
}
```

## 获取更多选项信息

表单项值默认格式是编码（即 `code`），如果你想要详细点的信息，可以把 `extractValue` 设置成 `false`。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "name": "city",
      "type": "input-city",
      "label": "城市",
      "extractValue": false
    }
  ]
}
```

## 配置下拉框样式

可以通过 `itemClassName` 指定下拉框样式，如配置最小宽度

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "name": "city",
      "type": "input-city",
      "label": "城市",
      "itemClassName": "min-w-xs",
      "searchable": true
    }
  ]
}
```

## 属性表

当做选择器表单项使用时，除了支持 [普通表单项属性表](./formitem#%E5%B1%9E%E6%80%A7%E8%A1%A8) 中的配置以外，还支持下面一些配置

| 属性名        | 类型      | 默认值  | 说明                                                                                                                  |
| ------------- | --------- | ------- | --------------------------------------------------------------------------------------------------------------------- |
| allowCity     | `boolean` | `true`  | 允许选择城市                                                                                                          |
| allowDistrict | `boolean` | `true`  | 允许选择区域                                                                                                          |
| searchable    | `boolean` | `false` | 是否出搜索框                                                                                                          |
| extractValue  | `boolean` | `true`  | 默认 `true` 是否抽取值，如果设置成 `false` 值格式会变成对象，包含 `code`、`province`、`city` 和 `district` 文字信息。 |

## 事件表

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`或`${event.data.[事件参数名]}`来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

> `[name]`表示当前组件绑定的名称，即`name`属性，如果没有配置`name`属性，则通过`value`取值。

| 事件名称 | 事件参数                            | 说明             |
| -------- | ----------------------------------- | ---------------- |
| change   | `[name]: number \| string` 组件的值 | 选中值变化时触发 |

### change

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "name": "city",
      "type": "input-city",
      "label": "城市",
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

| 动作名称 | 动作配置                           | 说明                                             |
| -------- | ---------------------------------- | ------------------------------------------------ |
| clear    | -                                  | 清空                                             |
| reset    | -                                  | 将值重置为初始值。否则为`resetValue` |
| setValue | `value: string \| number` 更新的值 | 更新数据                                         |

### clear

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "name": "city",
      "type": "input-city",
      "label": "城市",
      "id": "clear_text",
      "value": "110000"
    },
    {
      "type": "button",
      "label": "清空",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "clear",
              "componentId": "clear_text"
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
  "body": [
    {
      "name": "city",
      "type": "input-city",
      "label": "城市",
      "id": "reset_text",
      "value": "110000"
    },
    {
      "type": "button",
      "label": "重置",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "reset",
              "componentId": "reset_text"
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
      "name": "city",
      "type": "input-city",
      "label": "城市",
      "id": "setvalue_text",
      "value": "110000"
    },
    {
      "type": "button",
      "label": "赋值",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "setValue",
              "componentId": "setvalue_text",
              "args": {
                "value": "110100"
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
- 当前实现覆盖文档全部章节：基本用法（searchable 过滤/清空）、配置选择级别（allowCity / allowDistrict）、`extractValue:false` 完整对象、`itemClassName`（如 `min-w-xs` 拉开触发器与弹层）、`allowStreet` 街道、change 事件、clear/reset/setValue 动作与静态展示。

## 与 Amis 的差异

- 双站实测：广东省→广州市→广州市市辖区输出 `440101`；初始 `110105` 显示 `北京市 / 北京市市辖区 / 朝阳区`；`extractValue:false` 返回 Amis 同结构对象（code/provinceCode/province/cityCode/city/districtCode/district/street）；`itemClassName: "min-w-xs"` 两站触发器与弹层均 320px、搜索框 280px；clear/reset/setValue 两站表单值一致；change toast 值一致。
- 移动端：`env.mobileUI` / 窄屏走 `CityArea`，底部 PopUp 375×280、三列滚轮 124.3×200、居中框 341×40 与 Amis 一致；空值打开默认定位 110101、确认写 `110101`，选省自动带出默认市/区，取消不改值；`extractValue:false`、allowCity/allowDistrict 列数与 allowStreet 均有回归。
- 可数差异：① 移动端 CityArea 触发器宽度跟随 Vamis 移动表单值区（223.9 vs Amis 180.7，宿主布局差）；② 滚轮支持触摸拖动吸附、无 Amis 惯性动量；③ 桌面弹层高度 300 vs Amis 302；④ 搜索过滤不高亮拆分关键词；⑤ 移动端街道输入保持可编辑（Amis CityArea 传 readOnly）；⑥ 深色弹层背景 token 随 Vamis 主题。`provinceField`/`cityField` 在 Amis 6.13.0 `InputCity.tsx` 无此字段，不实现。
- 验证规格：[2026-12-29 InputCity 完成验证](../../../docs/superpowers/specs/component/form/2026-12-29-input-city-completion-verify.md)。
