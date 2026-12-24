---
title: 从右到左（RTL）
---

# 从右到左（RTL）

::: info 单独立项 · Vamis 扩展
Vamis 的全局 RTL 方向支持（`direction`）已实现：根方向、CSS 逻辑属性、浮层 Teleport 方向与主要组件方向逻辑均已接入。Amis 6.13.0 没有全局 RTL 开关，本页为 Vamis 扩展能力；默认 LTR 行为与 Amis 保持一致。
:::

Vamis 用 `direction` 控制整套 UI 的书写方向。支持三档：`ltr`、`rtl` 与缺省 `auto`。

| 入口 | 用法 |
| --- | --- |
| Vue | `<VamisRoot :schema="schema" direction="rtl" />`（`VamisApp` 同样支持） |
| JS SDK | `vamis.embed('#root', schema, { direction: 'rtl' })`；`scoped.updateProps({ direction: 'ltr' })` 可动态切换 |
| 根 schema | 在根节点写 `"direction": "rtl"`（适合文档活示例与按页面固定的方向） |
| 自动 | `auto`（缺省）：先按 `locale` 的语言判断阿拉伯语 / 希伯来语 / 波斯语 / 乌尔都语等 RTL 语种；其它语言继承宿主 DOM 的 `dir`（例如 `<html dir="rtl">`） |

显式 `direction` 优先于根 schema 的 `direction`，再优先于 `locale` 与宿主 `dir`。`VamisRoot` 会把最终方向写到宿主根节点与所有 Teleport 浮层上，子组件通过 `env.direction` 读取已解析的 `ltr` / `rtl`。

## 基础示例

下面这个页面在根 schema 里写了 `"direction": "rtl"`，表单标签在右、控件从右向左排；表格列序、切换开关、日期图标与分页箭头都会镜像。

```schema
{
  "type": "page",
  "direction": "rtl",
  "title": "RTL 示例",
  "data": {
    "rows": [
      { "id": 1, "name": "苹果", "price": 12, "status": "已支付" },
      { "id": 2, "name": "香蕉", "price": 8, "status": "待支付" }
    ]
  },
  "body": [
    {
      "type": "flex",
      "items": [
        { "type": "panel", "title": "面板一", "body": "从右侧开始排版" },
        { "type": "panel", "title": "面板二", "body": "面板顺序按书写方向镜像" }
      ]
    },
    {
      "type": "form",
      "mode": "horizontal",
      "title": "基本信息",
      "api": "/api/mock2/form/saveForm",
      "body": [
        { "type": "input-text", "name": "name", "label": "姓名", "value": "张三" },
        {
          "type": "select",
          "name": "role",
          "label": "角色",
          "value": "admin",
          "options": [
            { "label": "管理员", "value": "admin" },
            { "label": "成员", "value": "user" }
          ]
        },
        { "type": "input-number", "name": "age", "label": "年龄", "value": 28 },
        { "type": "input-date", "name": "date", "label": "日期", "value": 1717200000000, "format": "YYYY-MM-DD" },
        { "type": "switch", "name": "enabled", "label": "启用", "value": true }
      ]
    },
    {
      "type": "table",
      "title": "订单列表",
      "source": "$rows",
      "columns": [
        { "name": "id", "label": "ID", "width": 70 },
        { "name": "name", "label": "商品" },
        { "name": "price", "label": "价格" },
        { "name": "status", "label": "状态" }
      ]
    },
    { "type": "pagination", "activePage": 2, "total": 100, "perPage": 10 }
  ]
}
```

## 浮层与交互

Select 下拉、日期面板、Tooltip / PopOver、Dialog / Drawer 与 Toast 都是 Teleport 到 body 的浮层。Vamis 会给每个浮层根节点设置与根一致的方向，因此它们不会因为宿主页面方向不同而变成 LTR。横向定位（`left` / `right` 与 `auto`、`top` / `bottom` 保持不变）在 RTL 下镜像；空间不足时的翻边仍按实际视口计算。

```schema
{
  "type": "page",
  "direction": "rtl",
  "title": "RTL 浮层",
  "body": [
    {
      "type": "flex",
      "justify": "center",
      "items": [
        {
          "type": "button",
          "label": "打开对话框",
          "actionType": "dialog",
          "dialog": {
            "title": "对话框",
            "body": "标题在右，关闭钮在左。",
            "actions": [
              { "type": "button", "label": "取消", "actionType": "cancel" },
              { "type": "button", "label": "确认", "level": "primary", "actionType": "confirm" }
            ]
          }
        },
        {
          "type": "dropdown-button",
          "label": "更多操作",
          "buttons": [
            { "type": "button", "label": "选项一" },
            { "type": "button", "label": "选项二" }
          ]
        },
        {
          "type": "button",
          "label": "悬停提示",
          "tooltip": { "content": "提示内容", "placement": "left" }
        }
      ]
    },
    {
      "type": "form",
      "mode": "horizontal",
      "body": [
        {
          "type": "select",
          "name": "role",
          "label": "角色",
          "value": "admin",
          "options": [
            { "label": "管理员", "value": "admin" },
            { "label": "成员", "value": "user" }
          ]
        },
        { "type": "input-date", "name": "date", "label": "日期", "value": 1717200000000, "format": "YYYY-MM-DD" }
      ]
    }
  ]
}
```

## 方向语义

- **布局与对齐**：组件内部的 `margin` / `padding` / 边框 / 圆角 / 定位、`text-align`、弹性顺序均按书写方向镜像；schema 里的 `align`、`fixed`、`placement`、`position` 等 `left` / `right` 值在 RTL 下按**逻辑方向**解释（`left` = 行内起点，`right` = 行内终点），LTR 下仍是物理左右。
- **日期与滚动**：日历周首与周序沿用 dayjs 区域数据（如 zh-CN 周一起始），仅把整个网格按方向排列；日期翻页、分页、树折叠、Transfer、ImageGallery 等方向性图标在 RTL 下镜像；表格横向滚动与固定列的滚动阴影按 `scrollLeft` 的 RTL 负值模型归一。
- **范围拖动**：`input-range` 的轨道、步进点与拖动 / 键盘方向按方向反转：RTL 下最小值在右、`ArrowLeft` 增大。
- **不镜像的内容**：ECharts 画布、Monaco / CodeMirror 编辑器、图片 / 视频画面、第三方 iframe 与 Office 预览保持自身规则；它们不属于布局镜像范围。`themeCss` / 作者行内 `style.left` 等显式物理样式也不会被改写。

## Vue 与 SDK 动态切换

```javascript
const scoped = vamis.embed('#root', schema, {}, {
  direction: 'rtl',
})

// 不重挂应用即可切换
scoped.updateProps({ direction: 'ltr' })

// 仅在 RTL 语种自动切换时，保持跟随 locale：
scoped.updateProps({ locale: 'he-IL', direction: 'auto' })
```

`locale` 为 `ar`、`he`、`fa`、`ur`、`ps`、`ug`、`yi` 等 RTL 语种且 `direction` 为缺省 / `auto` 时，会自动进入 RTL；其它语言且未显式设置方向时，根节点不写 `dir`，继承宿主的 `dir`。宿主页面本来就有 `dir="rtl"` 时无需额外配置，`env.direction` 会在挂载后读取实际计算方向，并随宿主 `dir` 变化更新。

## 与 Amis 6.13.0 的差异

| 项 | Amis 6.13.0 | Vamis |
| --- | --- | --- |
| 全局 RTL 开关 | 无：Amis core 源码不写根节点 `dir`，`locale` 也不推导方向；唯一相关字段是 Amis UI 菜单源码 `components/menu/index.tsx:98` 的 `direction?: 'rtl' \| 'ltr'`（默认 `'ltr'`，只影响菜单箭头边距与子菜单弹出侧，见 `MenuItem.tsx:228`） | `VamisRoot` / `VamisApp` / SDK `EmbedProps` 的 `direction`，并支持根 schema `direction`；`env.direction` 贯穿 Teleport 与 JS 计算 |
| 物理方向样式 | 组件 SCSS 使用物理 `margin-left/right`、`left/right`、`text-align:left/right` 等 | 默认 LTR 计算值不变；RTL 下按逻辑方向镜像（约 900 处声明迁移 + 55 条 `:dir(rtl)` 对齐覆盖） |
| 浮层与弹层 | 没有向 Teleport 内容传方向；即使宿主 `dir="rtl"`，弹层仍可能按 LTR 定位 | `VamisOverlay` / Dialog / Drawer / Toast / Spinner / Popup / 日期 sheet 等浮层继承根方向；横向 `placement` 在 RTL 镜像 |
| 数据表格滚动 | 固定列与滚动阴影按 LTR `scrollLeft` 判定 | RTL 下用 `scrollEdges` 归一负值 `scrollLeft`，固定列偏移走逻辑 inset |

## 已知边界

- 复杂第三方内容（图表画布、代码编辑器、媒体画面、iframe）内部不跟随方向。
- 横向跑马灯（`carousel` 多图 `multipleCount`）与拖拽排序的横向坐标尚未逐组件全量适配，按组件逐一回归后再宣称完整；`carousel` 的基本翻页与方向图标已镜像。
- 作者自写物理 CSS（`style.left`、`margin-left`）不会被 Vamis 改写；请用逻辑属性或使用 Vamis 的 helper。
- 扩展点不改变 `locale` 与 `direction` 的独立关系：RTL 语种可显式 `direction: 'ltr'`，非 RTL 语种也可显式 `direction: 'rtl'`。
