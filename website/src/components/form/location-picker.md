---
title: LocationPicker 地理位置
outline: deep
---

# LocationPicker 地理位置

::: warning 实现进度 80% · 进行中
对齐 Amis 6.13.0 `LocationPicker`：单输入框壳 + 按需加载百度地图 JS API v3 弹层（`ak` / 200 高地图 / 地址搜索联想 / 地图选点与逆地理当前位置及周边 POI 列表），桌面弹层锚定输入框（738×242）、375 移动 `VamisPopUp` 460（取消/确认草稿）；`coordinatesType` bd09/gcj02 经 `BMap.Convertor` 双向转换，`autoSelectCurrentLoc` / `onlySelectCurrentLoc` / `hideViewControl` / `getLocationPlaceholder`；`staticSchema.embed` 内嵌静态地图（`showAddress` / `showGeoLoc` / `mapStyle`）；`gaode` 等显示地图控件不支持提示；`change`（地图/搜索/清除/移动确认）、`clear` / `reset` / `setValue`（含对象值）；值保持 `{address,lng,lat,city?,vendor}` 对象 / 旧字符串兼容。桌面 7 示例、深色、375 移动核对，SDK compare 桌面/移动 **7/7**。
:::

`location-picker` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

用于选择地理位置

## 基本用法

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "location-picker",
      "name": "location",
      "ak": "LiZT5dVbGTsPI91tFGcOlSpe5FDehpf7",
      "label": "地址"
    }
  ]
}
```

注意其中的 `ak` 参数只能在 Vamis 官网示例中使用，请前往[百度地图开放平台](http://lbsyun.baidu.com/)申请自己的 `ak`。

## 静态展示

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "location-picker",
      "name": "location",
      "ak": "LiZT5dVbGTsPI91tFGcOlSpe5FDehpf7",
      "label": "默认展示方式",
      "value": {
        "address": "北京市西城区复兴门内大街97号",
        "lat": 39.91404014231763,
        "lng": 116.36857981150743,
        "zoom": 12
      },
      "static": true
    },
    {
      "type": "location-picker",
      "name": "location",
      "ak": "LiZT5dVbGTsPI91tFGcOlSpe5FDehpf7",
      "label": "内嵌地图展示",
      "value": {
        "address": "北京市西城区复兴门内大街97号",
        "lat": 39.91404014231763,
        "lng": 116.36857981150743,
        "zoom": 12
      },
      "static": true,
      "staticSchema": {
        "embed": true,
        "showAddress": true
      }
    }
  ]
}
```

## 高德地图（暂不支持）

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "location-picker",
      "name": "location",
      "vendor": "gaode",
      "ak": "8ae6a7549ce3f37f8e5aab9d445df8ad",
      "label": "地址"
    }
  ]
}
```

高德地图需要设置 `vendor` 为 `gaode`，并且需要设置 `ak`。其中的 ak 参数为随机值， 请替换为自己申请的 `ak` ， 高德地图的 `ak` 申请地址：[高德地图开放平台](https://lbs.amap.com/)

请注意: **_高德地图不支持坐标转换_**

## 属性表

当做选择器表单项使用时，除了支持 [普通表单项属性表](./formitem#%E5%B1%9E%E6%80%A7%E8%A1%A8) 中的配置以外，还支持下面一些配置

| 属性名                   | 类型               | 默认值                               | 说明                                                                             |
| ------------------------ | ------------------ | ------------------------------------ | -------------------------------------------------------------------------------- |
| value                    | `LocationData`     | 参考 [`LocationData`](#LocationData) |                                                                                  |
| vendor                   | 'baidu' \| 'gaode' | 'baidu'                              | 地图厂商，目前只实现了百度地图和高德地图                                         |
| ak                       | `string`           | 无                                   | 百度/高德地图的 ak                                                               |
| clearable                | `boolean`          | false                                | 输入框是否可清空                                                                 |
| placeholder              | `string`           | '请选择位置'                         | 默认提示                                                                         |
| autoSelectCurrentLoc     | `boolean`          | false                                | 是否自动选中当前地理位置                                                         |
| onlySelectCurrentLoc     | `boolean`          | false                                | 是否限制只能选中当前地理位置，设置为 true 后，可用于充当定位组件                 |
| coordinatesType          | 'bd09' \| 'gcj02'  | 'bd09'                               | 坐标系类型，默认百度坐标，使用高德地图时应设置为'gcj02'， 高德地图不支持坐标转换 |
| staticSchema             | `object`           |                                      | 静态展示，内嵌模式`{static: true: embed: true}`时的额外配置                      |
| staticSchema.embed       | `boolean`          | false                                | 是否内嵌地图展示地理位置                                                         |
| staticSchema.showAddress | `boolean`          | true                                 | 内嵌模式是否展示文字地址                                                         |
| staticSchema.showGeoLoc  | `boolean`          | false                                | 内嵌模式是否展示定位当前控件                                                     |
| staticSchema.mapStyle    | `object`           |                                      | 内嵌模式地图的样式，可以传宽高控制大小                                           |

### 坐标系说明

- bd09：百度坐标系，在 GCJ02 坐标系基础上再次加密。
- gcj02：火星坐标系，是由中国国家测绘局制定的地理坐标系统。

### LocationData

| 属性值  | 类型               | 是否必填 | 说明                    |
| ------- | ------------------ | -------- | ----------------------- |
| address | `string`           | 是       | 地址信息                |
| lng     | `number`           | 是       | 经度，范围：[-180, 180] |
| lat     | `number`           | 是       | 维度，范围：[-90, 90]   |
| vendor  | 'baidu' \| 'gaode' | 否       | 地图厂商类型            |

## 事件表

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`或`${event.data.[事件参数名]}`来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

| 事件名称 | 事件参数                        | 说明             |
| -------- | ------------------------------- | ---------------- |
| change   | `[name]: LocationData` 组件的值 | 选中值变化时触发 |

### change

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "location-picker",
      "name": "location",
      "ak": "LiZT5dVbGTsPI91tFGcOlSpe5FDehpf7",
      "label": "地址",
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

| 动作名称 | 动作配置 | 说明                                             |
| -------- | -------- | ------------------------------------------------ |
| clear    | -        | 清空                                             |
| reset    | -        | 将值重置为初始值。否则为`resetValue` |
| setValue | `value`  | 参考 [`LocationData`](#LocationData)             |

### clear

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "location-picker",
      "name": "location",
      "ak": "LiZT5dVbGTsPI91tFGcOlSpe5FDehpf7",
      "label": "地址",
      "value": {
        "address": "北京市西城区府右街131号",
        "lat": 39.916383659908185,
        "lng": 116.38854914523102,
        "city": "北京市",
        "vendor": "baidu"
      },
      "id": "clear_text"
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
      "type": "location-picker",
      "name": "location",
      "ak": "LiZT5dVbGTsPI91tFGcOlSpe5FDehpf7",
      "label": "地址",
      "value": {
        "address": "北京市西城区府右街131号",
        "lat": 39.916383659908185,
        "lng": 116.38854914523102,
        "city": "北京市",
        "vendor": "baidu"
      },
      "id": "reset_text"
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
      "type": "location-picker",
      "name": "location",
      "ak": "LiZT5dVbGTsPI91tFGcOlSpe5FDehpf7",
      "label": "地址",
      "id": "setvalue_text"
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
                "value": {
                  "address": "北京市西城区府右街131号",
                  "lat": 39.916383659908185,
                  "lng": 116.38854914523102,
                  "city": "北京市",
                  "vendor": "baidu"
                }
              }
            }
          ]
        }
      }
    }
  ]
}
```

## 当前实现（80%）

- **输入框壳**：地址值 / placeholder（`onlySelectCurrentLoc` 时使用 `getLocationPlaceholder`）、`clearable`、focus/active/disabled、空格键切换弹层；值仍兼容旧字符串（仅有地址）与 `{address,lng,lat,city?,vendor}` 对象。
- **百度地图弹层**：首次打开按 `ak`（支持 `${}` 表达式，缺省回退 `env.locationPickerAK`）动态加载 `BMap` JS API v3；地图高 200、导航控件可由 `hideViewControl` 关闭；点击地图添加 marker、`BMap.Geocoder.getLocation` 逆地理并列出当前位置 + 周边 POI；输入框 250ms 防抖走 `BMap.Autocomplete` 联想，点击联想后 `BMap.LocalSearch` 定位并选中；`coordinatesType: 'gcj02'` 经 `BMap.Convertor` 在 GCJ02 ↔ BD09 双向转换。
- **定位与模式**：`autoSelectCurrentLoc` 在定位成功后自动写值；`onlySelectCurrentLoc` 隐藏搜索框、禁止地图点击选点，只保留当前位置结果；`showGeoLoc` 显示定位控件（静态嵌入透传）；`vendor` 仅 `baidu` 支持地图，其他值按 Amis 6.13 UI 显示「<code v-pre>{{vendor}}</code> 地图控件不支持」。
- **静态展示**：`static: true` 保留 FormItem 静态地址；`staticSchema.embed: true` 内嵌 200 高地图并支持 `showAddress`（默认 true）、`showGeoLoc`（默认 false）、`mapStyle`（宽高等样式）。
- **移动端**：`env.mobileUI` 或 ≤768px 自动使用 `VamisPopUp` 高 460（取消/确认顶栏），地图选择仅更新草稿，确认时提交 `change` 并写值，取消/遮罩丢弃；无地图搜索时保留定位与结果点选。
- **事件 / 动作**：`change` 在地图选点、搜索结果选择、清除按钮、移动确认时经统一管线派发（payload `{...data, value, [name]}`，对象附带 `vendor`；`preventDefault()` 阻止写表单域）；`clear` / `reset` / `setValue`（兼容对象值）与内置 `setData` 直接写值不派 `change`。

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 地图能力依赖浏览器外网加载 `https://api.map.baidu.com/api?v=3.0` 与可用 `ak`，与 Amis 相同；离线环境只能看到加载失败提示。

## 与 Amis 的差异

- `gaode` / `tenxun` 等非 `baidu` 厂商：与 Amis 6.13 UI `LocationPicker.tsx` 一致只显示「<code v-pre>{{vendor}}</code> 地图控件不支持」提示（源码保留的 `GaodeMapPicker` 未在 LocationPicker 分支启用）。
- 地图脚本加载失败时 Vamis 在地图区域显示「地图加载失败」；Amis 保持空白。空值打开弹层时 Vamis 仅在 `autoSelectCurrentLoc` / `onlySelectCurrentLoc` 调用定位，避免无意义权限弹窗（Amis 初始化会调用 geolocation control，实测其页面出现 `null.longitude` 异常）。
- 桌面弹层通过共享 `VamisOverlay` Teleport 定位，宽高跟随输入框并距 4px；搜索联想展开后若超出视口会自适应翻到上方保持可见（Amis 固定向下）；初始弹层几何 738×242、搜索 42 / 地图 200 与 Amis 对齐。
- 未接 `themeCss` / `wrapperCustomStyle` 自定义样式管道；`popOverContainer` 对象 prop 未接（支持 `popOverContainerSelector`）；`showSug` / `showGeoLoc` 仅静态内嵌消费（与 Amis 属性表一致仅列 `staticSchema.showGeoLoc`）。
- 宿主文档宽差（Vamis 输入框 736 vs Amis 738）、深色主题全局 token 差（Vamis 壳底 `rgb(24,34,48)` / 描边 `rgb(70,83,106)` vs Amis `rgb(7,13,20)` / `rgb(92,96,102)`）、移动宿主页面宽（375 vs 365）导致组件与弹层宽度相差 10px；地图瓦片由百度官方脚本渲染。

## 验证

- 2026-12-29 完整核对：桌面 7 个文档示例（基本用法地图弹层/搜索/选点、静态展示内外嵌、高德不支持、change toast、clear、reset、setValue）+ 深色 + 375 移动（PopUp 460 / 地图流程 确认选中）+ SDK compare 桌面/移动 **7/7**；证据与差异见 [完成验证规格](../../../docs/superpowers/specs/component/form/2026-12-29-location-picker-completion-verify.md)（`.gstack/location-picker-completion-verify-2026-12-29/`）。
