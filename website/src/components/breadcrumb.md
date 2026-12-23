---
title: Breadcrumb 面包屑
outline: deep
---

# Breadcrumb 面包屑

::: info 实现进度 85% · 进行中
逐章双站核（2026-12-23，桌面 / 375 × 浅 / 深）：`items` / `source`、默认分隔符 `>` + `separatorClassName`、`itemClassName`、`dropdown`（仅 caret 展开，`<ul><li>` 菜单项 / href / icon / class 透传）、中间项 `labelMaxLength`（默认 16）+ **真实 Tooltip 浮层**（`tooltipPosition` top/bottom/left/right，hover / focus，300ms 延迟，先 `removeHTMLTag` 再截断）、Font Awesome / URL / SVG 图标（`<i>` / `<img>` / `<svg>`，Icon 高 14px，间距 2px）。`style` 落根。
:::

展示当前位置路径。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **功能**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

```schema: scope="body"
{
  "type": "breadcrumb",
  "items": [
    {
      "label": "首页",
      "href": "https://baidu.gitee.com/",
      "icon": "fa fa-home"
    },

    {
      "label": "上级页面"
    },

    {
      "label": "当前页面"
    }
  ]
}
```

## 动态数据

可以配置 source 来获取上下文中的动态数据，结合 [service](service) 来实现动态生成。

```schema
{
  "type": "page",
  "data": {
    "breadcrumb": [
      {
        "label": "首页",
        "href": "https://baidu.gitee.com/"
      },

      {
        "label": "上级页面"
      },

      {
        "label": "当前页面"
      }
    ]
  },
  "body": {
    "type": "breadcrumb",
    "source": "${breadcrumb}"
  }
}
```

## 分隔符

```schema: scope="body"
{
  "type": "breadcrumb",
  "separator": ">",
  "separatorClassName": "text-black",
  "items": [
    {
      "href": "https://baidu.gitee.com/",
      "icon": "fa fa-home"
    },

    {
      "label": "上级页面"
    },

    {
      "label": "当前页面"
    }
  ]
}
```

## 下拉菜单

```schema: scope="body"
{
  "type": "breadcrumb",
  "separator": ">",
  "separatorClassName": "text-black",
  "items": [
    {
      "label": "首页",
      "href": "https://baidu.gitee.com/",
      "icon": "fa fa-home"
    },

    {
      "label": "上级页面",
      "dropdown": [
        {
          "label": "选项一",
          "href": "https://baidu.gitee.com/"
        },
        {
          "label": "选项二"
        }
      ]
    },
    {
      "label": "当前页面"
    }
  ]
}
```

## 最大展示长度

```schema: scope="body"
{
  "type": "breadcrumb",
  "separator": ">",
  "separatorClassName": "text-black",
  "labelMaxLength": 16,
  "tooltipPosition": "top",
  "items": [
    {
      "href": "https://baidu.gitee.com/",
      "icon": "fa fa-home"
    },

    {
      "label": "上级页面上级页面上级页面上级页面上级页面"
    },

    {
      "label": "当前页面"
    }
  ]
}
```

## 属性表

| 属性名              | 类型                             | 默认值         | 说明                                                  |
| ------------------ | -------------------------------- | ------------- | ---------------------------------------------------- |
| className          | `string`                         |               | 外层类名                                              |
| itemClassName      | `string`                         |               | 导航项类名                                             |
| separatorClassName | `string`                         |               | 分割符类名                                             |
| dropdownClassName  | `string`                         |               | 下拉菜单类名                                           |
| dropdownItemClassName | `string`                      |               | 下拉菜单项类名                                         |
| separator          | `string`                         |               | 分隔符                                                |
| labelMaxLength     | `number`                         | 16            | 最大展示长度                                           |
| tooltipPosition    | `top \| bottom \| left \| right` | `top`         | 浮窗提示位置                                           |
| source             | `string`                         |               | 动态数据                                              |
| items[].label      | `string`                         |               | 文本                                                  |
| items[].href       | `string`                         |               | 链接                                                  |
| items[].icon       | `string`                         |               | [图标](icon)                                          |
| items[].dropdown   | `dropdown[]`                     |               | 下拉菜单，dropdown[]的每个对象都包含label、href、icon属性  |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- **tooltip**：真实浮层（Vamis `VamisTooltipLayer` + Teleport），文本为 `removeHTMLTag(label)` 后的完整文案；只有中间项超 `labelMaxLength` 才启用（同 Amis UI `BreadcrumbItem` 条件），端点不截断；hover / focus 触发，默认 300ms 进入 / 离开 delay；`tooltipPosition` 默认 top，支持 bottom/left/right；不再写原生 `title`。下拉菜单项同样按 `'right'` 位置截断 / 提示（Amis `renderBreadcrumbNode(menuItem, 'right', 'middle', 'dropdown')`）。SDK `breadcrumb-gaps-ui.test.ts` 覆盖（桌面 / 移动双站实测）。
- **Font Awesome / 图标**：`items[].icon` 与 `items[].dropdown[].icon` 都支持 Font Awesome class（`<i class="fa fa-* vamis-breadcrumb__icon">`，字形宽随字体）、URL（`<img>`）、SVG / symbol；盒高 `var(--fontSizeBase)` 14px、`margin-right:2px`、`min-width:4px`，对齐 Amis `Breadcrumb-icon` + `.Icon`。SDK 测试 fa-home / URL 两种 + dropdown。
- **dropdown**：结构 `span.item > base(a/span) + span.caret(svg down) + ul.dropdown > li > a/span`；只有 caret 点击展开（点 label 不展开），`dropdownClassName` / `dropdownItemClassName` 分别落 `ul` / 项内 `a|span`；菜单项有 `href` 时渲染 `<a href>`，否则 `<span>`；菜单项 click 关闭全部并跳转（`env.jumpTo`）。Vamis 菜单经 `VamisOverlay` Teleport 到 overlay 容器避免预览裁剪（Amis 是 item 内 `position:absolute`）；定位 `left-bottom-left-top` gap 1、宽高 / 颜色 / 边框 / 圆角 / 阴影 / 内边距 / 字号按 Amis `_breadcrumb.scss` token 转写。菜单宽 / 位置对齐 Amis：`minWidth` 取触发 item 宽（70px）、`left-bottom-left-top` gap 1 → 相对 item `[0, 22, 70, 81]`；菜单项 `li` 高 37（`a`，14/21）/ 34（`span`，继承 12/18），padding `8px 10px 8px 12px`；浅色底色 / 1px 边 / 圆角 / 阴影全等，深色为全局 token 差。
- **根样式**：`style` 通过 `styleToComponent` 落根（同 Amis `.Breadcrumb`）；`className` 仍落 `.vamis-node` 宿主（Amis 在根）——既有架构差，无可见示例依赖。
- **主题 / 窄屏**：深色下文字 / hover / 下拉底色走 Vamis 全局 dark token（`--colors-neutral-text-*`、`--select-menu-bg` 等），与 Amis dark 色阶数值差为全局任务（下拉底 Vamis `rgb(24,34,48)` vs Amis `rgb(7,13,20)`、边 `rgb(70,83,106)` vs `rgb(92,96,102)`）；移动断点沿用 Vamis 全局字号（tooltip 66 高 16/24 vs Vamis 60 高 14/21；页面 root / 正文盒模型双站一致，仅图标移动高度已补 16px 对齐）。`themeCss` 走全局任务，不重复。
- **移动 tooltip 位置**：Amis 手机示例 `cxd-Tooltip--top` 落在 iframe 负坐标（顶部被裁），Vamis 按视口翻转到 `--bottom` 保持可见；桌面顶部位置 / 宽高一致。
- **href**：Amis 渲染真实 `<a href>`（非末项），点击走浏览器；Vamis 同渲染 `<a href>`，但 click `preventDefault` 后走 `env.jumpTo(href)`（Vamis 宿主路由 / 嵌入语义，同 Action link）。末项即使带 href 也渲染 `<span>` 不可点（同 Amis `itemPlace === 'end'`）。
- `labelMaxLength` 小于 2 时下限为 1（同 Amis `maxLength = n > 1 ? n : 1`）；`tooltipPosition` 非法值退回 top（Amis 直接透传 TooltipWrapper，类型限四值）。
