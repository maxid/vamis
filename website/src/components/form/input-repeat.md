---
title: InputRepeat 重复频率
outline: deep
---

# InputRepeat 重复频率

::: warning 实现进度 80% · 进行中
频率选项、八档范围映射、freq:count 写值与占位皮肤
:::

`input-repeat` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-repeat",
      "name": "repeat",
      "label": "重复频率"
    }
  ]
}
```

## 属性表

当做选择器表单项使用时，除了支持 [普通表单项属性表](./formitem#%E5%B1%9E%E6%80%A7%E8%A1%A8) 中的配置以外，还支持下面一些配置

| 属性名      | 类型     | 默认值                        | 说明                                                                     |
| ----------- | -------- | ----------------------------- | ------------------------------------------------------------------------ |
| options     | `string` | `hourly,daily,weekly,monthly` | 可用配置 `secondly,minutely,hourly,daily,weekdays,weekly,monthly,yearly` |
| placeholder | `string` | `不重复`                      | 当不指定值时的说明。                                                     |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现（80%）：options 频率串（默认 hourly,daily,weekly,monthly）/ placeholder、频率到范围映射（secondly/minutely 1..60 step5、hourly 1..24、daily 1..30、weekly/monthly 1..12、yearly 1..20）、写值 `freq:count`、change、clear/reset/setValue；select 占位样式与 caret。
- 与 Amis 6.13.0 的差异：下拉用原生 select + 样式化 caret，选项菜单为浏览器原生（Amis 是 Amis UI Select ListMenu / 搜索）；宽度/高度/字体实测对齐 Amis。
- 与 Amis 6.13.0 的差异：移动端未切 Amis PopUp；周期单位、「不支持」与默认占位已接 `Repeat.unit.*`/`Repeat.unsupported`/`Repeat.placeholder` 运行时双语词包（Amis 源码 LANG 为硬编码中文），业务 `placeholder` 原文不翻译。
- 双站实测：组件盒模型相对 FormItem 在桌面/375px、浅/深色下主要项与 Amis 6.13.0 一致（文档宿主宽度差 2px、FormItem 标签容器全局 gap 差、Amis Debug JSON 空白排版差异不属于组件皮肤），截图与计算样式证据见 `.gstack/combo-input-verify-2026-12-23/` 与验证规格。
