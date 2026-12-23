---
title: DropDownButton 下拉按钮
outline: deep
---

# DropDownButton 下拉按钮

::: info 实现进度 90% · 进行中
文档主路径已对齐：`buttons` / `body`、分组 `children`、`closeOnClick` / `closeOnOutside`、`trigger: hover`、`hideCaret` / `iconOnly`、`defaultIsOpened`、`align`、`tooltip` / `placement` / `disabledTip`。菜单是 `ul>li` 列表项（`isMenuItem`），贴触发器走 `VamisOverlay`（窄屏也是）；`tooltip` 走同一套浮层（不要原生 `title`）。双站 4 配置 9 示例实测（菜单盒 160×106、按钮 100×32、32 行、caret 8px 间隙）见 [批 2 验证规格](../../../docs/superpowers/specs/component/layout/2026-12-23-longtail-batch2-verify.md)。

**「菜单进出动画」核对结论（2026-12-23）**：Amis 6.13.0 `DropDownButton.tsx` 的 `renderOuter` 直接渲染 `ul.DropDown-menu-root`；带容器时才用 `<Overlay>` 且不传 `transition`；`_dropdown.scss` 只有 caret 的 `transition: transform var(--animation-duration) ease`，菜单本体没有 transition/animation。真实浏览器打开两站菜单实测 `animationName: none`、`transition: all 0s`。因此 Vamis 不新增菜单动画（保持与 Amis 同可见行为，仅保留相同的 caret 旋转过渡）；差异表已登记，原 TODO 的「缺菜单进出动画」按源码/实测更正。
:::

点击（或悬停）展开更多按钮。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **功能**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。按钮保持内容宽度。

`className` / `style` 打在宿主 `div.vamis-node`。

## 基本用法

对照时菜单默认收起（Amis 弹出层不在根节点里，打开会对不齐树结点）。对照不跑 dialog。三角用图标，不进按钮文本，这样对照能按 `label` 定位。

```schema
{
    "type": "page",
    "body": {
        "type": "dropdown-button",
        "label": "下拉菜单",
        "buttons": [
            {
                "type": "button",
                "label": "按钮1",
                "disabled": true
            },
            {
                "type": "button",
                "label": "按钮2"
            },
            {
                "type": "button",
                "label": "按钮3"
            }
        ]
    }
}
```

## 分组展示模式

`buttons[].children` 做分组。`visible: false` 的项不出现。

```schema: scope="body"
{
    "type": "dropdown-button",
    "label": "下拉菜单",
    "buttons": [
        {
            "label": "RD",
            "icon": "fa fa-user",
            "children": [
                {
                    "type": "button",
                    "label": "前端FE"
                },
                {
                    "type": "button",
                    "label": "后端RD"
                }
            ]
        },
        {
            "label": "QA",
            "icon": "fa fa-user",
            "children": [
                {
                    "type": "button",
                    "label": "测试QA",
                },
                {
                    "type": "button",
                    "label": "交付测试DQA",
                    "disabled": true
                },
                {
                    "type": "divider"
                }
            ]
        },
        {
            "label": "Manager",
            "icon": "fa fa-user",
            "children": [
                {
                    "type": "button",
                    "label": "项目经理PM"
                },
                {
                    "type": "button",
                    "label": "项目管理中心PMO",
                    "visible": false
                }
            ]
        }
    ]
}
```

## 关闭下拉菜单

`closeOnClick: true` 点菜单项后收起。`closeOnOutside` 默认 true。

```schema
{
    "type": "page",
    "body": {
        "type": "dropdown-button",
        "label": "下拉菜单",
        "closeOnClick": true,
        "closeOnOutside": true,
        "buttons": [
            {
                "type": "button",
                "label": "按钮1",
                "disabled": true
            },
            {
                "type": "button",
                "label": "按钮2"
            },
            {
                "type": "button",
                "label": "按钮3"
            }
        ]
    }
}
```

## 触发方式

默认 click。`trigger: hover` 悬停展开。对照不跑 toast：

```schema
{
    "type": "page",
    "body": {
        "type": "dropdown-button",
        "label": "下拉菜单",
        "trigger": "hover",
        "buttons": [
            {
                "type": "button",
                "label": "按钮1",
                "disabled": true
            },
            {
                "type": "button",
                "label": "按钮2"
            },
            {
                "type": "button",
                "label": "按钮3"
            }
        ]
    }
}
```

## 只显示图标

`hideCaret` 藏三角。`icon` 含 `/` 当图片。`tooltip` 走 `VamisOverlay` 文字提示（默认 hover / focus，`placement` 默认 top；主轴放不下翻对面，箭头跟着走）。

```schema
{
    "type": "page",
    "body": {
        "type": "dropdown-button",
        "level": "link",
        "icon": "fa fa-ellipsis-h",
        "hideCaret": true,
        "tooltip": "提示",
        "buttons": [
            {
                "type": "button",
                "label": "按钮1",
                "disabled": true
            },
            {
                "type": "button",
                "label": "按钮2"
            },
            {
                "type": "button",
                "label": "按钮3"
            }
        ]
    }
}
```

## 设置图标

通过 `icon` 可以设置左侧图标

```schema
{
    "type": "page",
    "body": {
        "type": "dropdown-button",
        "label": "下拉菜单",
        "trigger": "hover",
        "icon": "fa fa-home",
        "buttons": [
            {
                "type": "button",
                "label": "按钮1",
                "disabled": true
            },
            {
                "type": "button",
                "label": "按钮2"
            },
            {
                "type": "button",
                "label": "按钮3"
            }
        ]
    }
}
```

## 设置右侧图标

通过 `rightIcon` 设置右侧图标，同时通过 `hideCaret` 隐藏右侧下拉图标

```schema
{
    "type": "page",
    "body": {
        "type": "dropdown-button",
        "label": "下拉菜单",
        "trigger": "hover",
        "rightIcon": "fa fa-ellipsis-v",
        "hideCaret": true,
        "buttons": [
            {
                "type": "button",
                "label": "按钮1",
                "disabled": true
            },
            {
                "type": "button",
                "label": "按钮2"
            },
            {
                "type": "button",
                "label": "按钮3"
            }
        ]
    }
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| type | `string` | `dropdown-button` | 类型 |
| label | `string` | | 按钮文本 |
| buttons | `Array` | | 下拉项；可含 `children` 分组 |
| block | `boolean` | | 块状 |
| size | `string` | | xs / sm / md / lg |
| align | `left` / `right` | `left` | 菜单对齐 |
| defaultIsOpened | `boolean` | | 默认展开 |
| closeOnOutside | `boolean` | `true` | 点外侧收起 |
| closeOnClick | `boolean` | `false` | 点项收起 |
| trigger | `click` / `hover` | `click` | 触发方式 |
| hideCaret | `boolean` | `false` | 隐藏下拉三角 |
| iconOnly | `boolean` | | 只显示 icon |
| icon / rightIcon | `string` | | 含 `/` 当图片 |
| tooltip | `string` / `TooltipObject` | | 按钮提示。禁用时只认 `disabledTip` |
| disabledTip | `string` / `TooltipObject` | | 禁用时的提示 |
| placement | `top` / `right` / `bottom` / `left` | `top` | 提示位置；主轴放不下翻对面，箭头 class 跟实际边 |
| tooltipTrigger | `hover` / `focus` / `click` | `hover` + `focus` | 提示触发 |
| tooltipRootClose | `boolean` | `false` | 点外侧关提示 |

## 事件表

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`或`${event.data.[事件参数名]}`来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

| 事件名称   | 事件参数                     | 说明                                    |
| ---------- | ---------------------------- | --------------------------------------- |
| mouseenter | items: Array<DropdownButton> | 触发方式为 hover 模式下，鼠标移入时触发 |
| mouseleave | items: Array<DropdownButton> | 触发方式为 hover 模式下，鼠标移出时触发 |

### mouseenter

```schema: scope="body"
{
    "type": "dropdown-button",
    "label": "下拉按钮",
    "trigger": "hover",
    "onEvent": {
        "mouseenter": {
            "actions": [
                {
                    "actionType": "toast",
                    "args": {
                    "msgType": "info",
                    "msg": "mouseenter ${event.data.items.length}"
                    }
                }
            ]
        }
    },
    "buttons": [
        {
            "type": "button",
            "label": "按钮1"
        },
        {
            "type": "button",
            "label": "按钮2"
        }
    ]
}
```

### mouseleave

```schema: scope="body"
{
    "type": "dropdown-button",
    "label": "下拉按钮",
    "trigger": "hover",
    "onEvent": {
        "mouseleave": {
            "actions": [
                {
                    "actionType": "toast",
                    "args": {
                    "msgType": "info",
                    "msg": "mouseleave ${event.data.items.length}"
                    }
                }
            ]
        }
    },
    "buttons": [
        {
            "type": "button",
            "label": "按钮1"
        },
        {
            "type": "button",
            "label": "按钮2"
        }
    ]
}
```

## 动作表

暂无

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- **菜单进出动画**：Amis 6.13.0 源码 `DropDownButton.tsx`（`renderOuter` 无 `Transition` / `Overlay transition`）与 `_dropdown.scss`（仅 `.DropDown-caret svg` transform transition）均无菜单进入/退出动画；实测菜单 computed `animation-name: none`。Vamis 同为瞬时显示/关闭，只保留 caret `rotate(90deg→270deg)` 的 `--animation-duration` 过渡与 Amis 对齐。原 TODO 的「缺菜单进出动画」按 Amis 源码更正为「Amis 无此能力，无需新增」，不靠新增非 Amis 动画伪造完成。
- 菜单项是 `ul > li` 列表项（Action `isMenuItem` → `<a>`，不是完整 Button）；位置贴触发器走 `VamisOverlay`（Teleport；窄屏同样，不接底部 PopUp）；tooltip 走共享 `VamisTooltipLayer`，不用原生 `title`。
- 按钮外部几何：Vamis `Button` 自带 4px column-gap；在 dropdown-button 根内把 caret `margin-left` 调为 4px（合计 8px，同 Amis `--DropDown-caret-marginLeft`）并补上下 4px padding，使 32×100 按钮与 Amis 对齐。菜单 160 宽 / 32 行 / 10px 左右内边距 / 4px 圆角（dark 2px）/ `0 1px 3px` + `0 1px 2px` 阴影 / 1px 边框逐项一致；菜单 `animationName: none` 两站一致。
- 深色：Vamis 菜单背景 `--select-menu-bg` = fill-11（dark `#182230` vs Amis `#070d14`）、边框 line-8（`#46536a` vs `#5c6066`）、禁用项 `neutral-text-6`（`#788595` vs `#b4b6ba`）、移动字号 14 vs 16 属全局 dark / mobile 字号差；结构与交互一致。
- 文档示例（基本用法 / 分组展示模式 / 关闭下拉菜单 / 触发方式 / 设置图标 / 只显示图标 / 设置右侧图标 / mouseenter / mouseleave）已与 Amis 6.13.0 逐字段对齐（含 page 包裹、`type: button`、默认收起、`level: link` + `fa fa-ellipsis-h` + `tooltip`、完整分组含 `visible: false` 与 divider）。（Vamis 文档用 YAML/JSON 等价表示；字段、结构、默认值、事件/动作一致。）
- 文档额外保留动作表（暂无）与 `和 Amis 文档的差异` 节；`themeCss` 走全局任务，未重复实现。
