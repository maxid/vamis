---
title: InputFormula 公式编辑器
outline: deep
---

# InputFormula 公式编辑器

::: warning 实现进度 80% · 进行中
独立 `InputFormula` 渲染器对齐 Amis FormulaPicker 三栏编辑弹层：弹层 1100×604（左函数列表内置全量函数文档 8 组折叠/搜索/自定义合并/悬停文档、中编辑区 528 带源码模式/运行开关与上下文运行面板、右变量面板 330 `variableMode` list/tree/tabs + 搜索过滤）、`inputMode` button/input-button/input-group、`header`/`title`/`btnLabel`/`btnSize`/`level`/`icon`/`borderMode`/`variableClassName`/`functionClassName`、`evalMode`/`mixedMode`、语法校验/`validateControl`、移动 `env.mobileUI` PopUp 580。
:::

`input-formula` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

用来输入公式。还是 beta 版本，整体待优化。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-formula",
      "name": "formula",
      "label": "公式",
      "evalMode": true,
      "value": "SUM(1 , user.id)",
      "variables": [
        {
          "label": "表单字段",
          "children": [
            {
              "label": "文章名",
              "value": "name",
              "tag": "文本"
            },
            {
              "label": "作者",
              "value": "author",
              "tag": "文本"
            },
            {
              "label": "售价",
              "value": "price",
              "tag": "数字"
            },
            {
              "label": "出版时间",
              "value": "time",
              "tag": "时间"
            },
            {
              "label": "版本号",
              "value": "version",
              "tag": "数字"
            },
            {
              "label": "出版社",
              "value": "publisher",
              "tag": "文本"
            }
          ]
        },
        {
          "label": "流程字段",
          "children": [
            {
              "label": "联系电话",
              "value": "telphone"
            },
            {
              "label": "地址",
              "value": "addr"
            }
          ]
        },
        {
          "label": "人员对象",
          "value": "user",
          "children": [
            {
              "label": "ID",
              "value": "user.id"
            },
            {
              "label": "用户名",
              "value": "user.name"
            }
          ]
        },
        {
          "label": "长文本测试分类长文本测试分类长文本测试分类长文本测试分类",
          "children": [
            {
              "label": "这是一段测试长文本这是一段测试长文本这是一段测试长文本",
              "value": "longtext",
              "tag": "文本"
            }
          ]
        }
      ]
    }
  ]
}
```

## 展示模式

设置`"inputMode": "button"`可以切换编辑器的展示模式为按钮模式。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-formula",
      "name": "formula",
      "label": "公式",
      "variableMode": "tree",
      "evalMode": true,
      "value": "SUM(1 , 2)",
      "inputMode": "button",
      "variables": [
        {
          "label": "表单字段",
          "children": [
            {
              "label": "文章名",
              "value": "name",
              "tag": "文本"
            },
            {
              "label": "作者",
              "value": "author",
              "tag": "文本"
            },
            {
              "label": "售价",
              "value": "price",
              "tag": "数字"
            },
            {
              "label": "出版时间",
              "value": "time",
              "tag": "时间"
            },
            {
              "label": "版本号",
              "value": "version",
              "tag": "数字"
            },
            {
              "label": "出版社",
              "value": "publisher",
              "tag": "文本"
            }
          ]
        },
        {
          "label": "流程字段",
          "children": [
            {
              "label": "联系电话",
              "value": "telphone"
            },
            {
              "label": "地址",
              "value": "addr"
            }
          ]
        }
      ]
    }
  ]
}
```

设置`"inputMode": "input-group"`可以切换编辑器的展示模式为输入框组合模式，。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-formula",
      "name": "formula",
      "label": "公式",
      "variableMode": "tree",
      "evalMode": true,
      "value": "SUM(1 , 2)",
      "inputMode": "input-group",
      "variables": [
        {
          "label": "表单字段",
          "children": [
            {
              "label": "文章名",
              "value": "name",
              "tag": "文本"
            },
            {
              "label": "作者",
              "value": "author",
              "tag": "文本"
            },
            {
              "label": "售价",
              "value": "price",
              "tag": "数字"
            },
            {
              "label": "出版时间",
              "value": "time",
              "tag": "时间"
            },
            {
              "label": "版本号",
              "value": "version",
              "tag": "数字"
            },
            {
              "label": "出版社",
              "value": "publisher",
              "tag": "文本"
            }
          ]
        },
        {
          "label": "流程字段",
          "children": [
            {
              "label": "联系电话",
              "value": "telphone"
            },
            {
              "label": "地址",
              "value": "addr"
            }
          ]
        }
      ]
    }
  ]
}
```

## 变量展示模式

设置不同`variableMode`字段切换变量展示模式，树形结构：

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-formula",
      "name": "formula",
      "label": "公式",
      "variableMode": "tree",
      "evalMode": true,
      "variables": [
        {
          "label": "表单字段",
          "children": [
            {
              "label": "文章名",
              "value": "name",
              "tag": "文本"
            },
            {
              "label": "作者",
              "value": "author",
              "tag": "文本"
            },
            {
              "label": "售价",
              "value": "price",
              "tag": "数字"
            },
            {
              "label": "出版时间",
              "value": "time",
              "tag": "时间"
            },
            {
              "label": "版本号",
              "value": "version",
              "tag": "数字"
            },
            {
              "label": "出版社",
              "value": "publisher",
              "tag": "文本"
            }
          ]
        },
        {
          "label": "流程字段",
          "children": [
            {
              "label": "联系电话",
              "value": "telphone"
            },
            {
              "label": "地址",
              "value": "addr"
            }
          ]
        }
      ]
    }
  ]
}
```

Tab 结构：

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-formula",
      "name": "formula",
      "label": "公式",
      "variableMode": "tabs",
      "evalMode": false,
      "variables": [
        {
          "label": "表单字段",
          "children": [
            {
              "label": "文章名",
              "value": "name",
              "tag": "文本"
            },
            {
              "label": "作者",
              "value": "author",
              "tag": "文本"
            },
            {
              "label": "售价",
              "value": "price",
              "tag": "数字"
            },
            {
              "label": "出版时间",
              "value": "time",
              "tag": "时间"
            },
            {
              "label": "版本号",
              "value": "version",
              "tag": "数字"
            },
            {
              "label": "出版社",
              "value": "publisher",
              "tag": "文本"
            }
          ]
        },
        {
          "label": "流程字段",
          "children": [
            {
              "label": "联系电话",
              "value": "telphone"
            },
            {
              "label": "地址",
              "value": "addr"
            }
          ]
        }
      ]
    }
  ]
}
```

## 模板模式

当配置 `evalMode` 为 false 时则为模板模式，意思是说默认不当做表达式，只有 `${`和`}`包裹的部分才是表达式。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-formula",
      "name": "formula",
      "label": "公式",
      "evalMode": false,
      "value": "my name is \\${name}",
      "variables": [
        {
          "label": "表单字段",
          "children": [
            {
              "label": "文章名",
              "value": "name",
              "tag": "文本"
            },
            {
              "label": "作者",
              "value": "author",
              "tag": "文本"
            },
            {
              "label": "售价",
              "value": "price",
              "tag": "数字"
            },
            {
              "label": "出版时间",
              "value": "time",
              "tag": "时间"
            },
            {
              "label": "版本号",
              "value": "version",
              "tag": "数字"
            },
            {
              "label": "出版社",
              "value": "publisher",
              "tag": "文本"
            }
          ]
        },
        {
          "label": "流程字段",
          "children": [
            {
              "label": "联系电话",
              "value": "telphone"
            },
            {
              "label": "地址",
              "value": "addr"
            }
          ]
        }
      ]
    }
  ]
}
```

## 混合模式

混合模式的意思是支持输入文本和输入公式两种格式的值，当输入公式时值会自动用 `${` 和 `}` 包裹，如果不是这种格式则认为是输入普通的字符串。通过 `mixedMode` 为 true 启用这种模式

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-formula",
      "name": "value",
      "label": "混合模式",
      "mixedMode": true,
      "value": "\\${SUM(1, 2)}",
      "variables": [
        {
          "label": "表单字段",
          "children": [
            {
              "label": "文章名",
              "value": "name",
              "tag": "文本"
            },
            {
              "label": "作者",
              "value": "author",
              "tag": "文本"
            },
            {
              "label": "售价",
              "value": "price",
              "tag": "数字"
            },
            {
              "label": "出版时间",
              "value": "time",
              "tag": "时间"
            },
            {
              "label": "版本号",
              "value": "version",
              "tag": "数字"
            },
            {
              "label": "出版社",
              "value": "publisher",
              "tag": "文本"
            }
          ]
        },
        {
          "label": "流程字段",
          "children": [
            {
              "label": "联系电话",
              "value": "telphone"
            },
            {
              "label": "地址",
              "value": "addr"
            }
          ]
        }
      ]
    }
  ]
}
```

## 属性表

| 属性名            | 类型                                                                                       | 默认值         | 说明                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------ | -------------- | ------------------------------------------------------------------------------ |
| title             | `string`                                                                                   | `'公式编辑器'` | 弹框标题                                                                       |
| header            | `string`                                                                                   | -              | 编辑器 header 标题，如果不设置，默认使用表单项`label`字段                      |
| evalMode          | `boolean`                                                                                  | `true`         | 表达式模式 或者 模板模式，模板模式则需要将表达式写在 `${` 和 `}` 中间。        |
| variables         | `{label: string; value: string; children?: any[]; tag?: string}[]`                         | `[]`           | 可用变量                                                                       |
| variableMode      | `string`                                                                                   | `list`         | 可配置成 `tabs` 或者 `tree` 默认为列表，支持分组。                             |
| functions         | `Object[]`                                                                                 | -              | 可以不设置，默认就是 amis-formula 里面定义的函数，如果扩充了新的函数则需要指定 |
| inputMode         | `'button' \| 'input-button' \| 'input-group'`                                              | -              | 控件的展示模式                                                                 |
| icon              | `string`                                                                                   | -              | 按钮图标，例如`fa fa-list`                                                     |
| btnLabel          | `string`                                                                                   | `'公示编辑'`   | 按钮文本，`inputMode`为`button`时生效                                          |
| level             | `'info' \| 'success' \| 'warning' \| 'danger' \| 'link' \| 'primary' \| 'dark' \| 'light'` | `default`      | 按钮样式                                                                       |
| allowInput        | `boolean`                                                                                  | -              | 输入框是否可输入                                                               |
| btnSize           | `'xs' \| 'sm' \| 'md' \| 'lg'`                                                             | -              | 按钮大小                                                                       |
| borderMode        | `'full' \| 'half' \| 'none'`                                                               | -              | 输入框边框模式                                                                 |
| placeholder       | `string`                                                                                   | `'暂无数据'`   | 输入框占位符                                                                   |
| className         | `string`                                                                                   | -              | 控件外层 CSS 样式类名                                                          |
| variableClassName | `string`                                                                                   | -              | 变量面板 CSS 样式类名                                                          |
| functionClassName | `string`                                                                                   | -              | 函数面板 CSS 样式类名                                                          |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现（80%）：独立 `InputFormula.vue` + `input-formula/FormulaEditor.vue` / `FormulaVariableList.vue` / `FormulaFunctionList.vue` 对齐 Amis 6.13.0 `InputFormula.tsx` / FormulaPicker/Editor：桌面弹层 1100×604（设置区 450，左函数面板 190 / 中编辑区 528 / 右变量面板 332），函数列表使用 `getFunctionsDoc` 内置 8 组（逻辑/数学/文本/日期/数组/编码/其他/对象操作）折叠、搜索过滤、自定义 `functions` 同组合并去重与悬停文档面板（标题/示例/说明），变量面板支持 `variableMode` list（分组标签+32 行+tag）/tree（默认折叠、展开全部开关、逐节点箭头与缩进）/tabs（页签+搜索+内容列表）与搜索过滤，变量/函数插入按 Amis 语义（模板模式变量自动 `${}` 包裹、函数插入 `name()` 光标入参内），`header`/`title`/`label` 优先级、`btnSize`/`level`/`icon`/`borderMode`/`variableClassName`/`functionClassName`、`inputMode` button（仅配置 icon 时显示图标 + active 品牌色）/input-button/input-group、`placeholder` 默认 `请输入`、`allowInput`、运行开关面板（上下文 JSON 编辑 + 运行结果/错误）与源码模式开关、语法校验导致错误文案与 preventDefault 语义、移动 `env.mobileUI` `VamisPopUp` 580（取消/确认顶栏，编辑区 341×450，三栏 1050 横向滚动工作区，草稿确认/取消/校验错误）。
- 桌面 7 个文档示例（基本列表 `SUM(1 , user.id)`、button `variableMode:tree`、input-group `tree`、tree 折叠/展开全部、tabs 页签切换、模板 `evalMode:false`、混合 `mixedMode`）双站逐章一致：弹层/三栏/tag/搜索/页签/函数分组/文档 hover 几何一致（1100×604、190/528/332×452、函数文档 188×225 y359），示例 3 展开全部后点击「文章名」确认写 `name`，示例 4 切「流程字段」点击「联系电话」确认写 `${telphone}`；模板/混合示例确认保持值 `my name is ${name}` / `${SUM(1, 2)}`。
- 深色：两站弹层/编辑区几何一致、0 error，文字 `rgb(247,248,250)`；背景走 Vamis 深色 token（`rgb(24,34,48)` vs Amis `rgb(7,13,20)`，头部 `rgb(32,43,58)` vs `rgb(21,28,38)`）。
- 移动：两站 PopUp **375×580 @ y232**、工具栏 60px、编辑器 341×450；Vamis 编辑区保持桌面三栏宽度（scrollWidth 1082）横向滚动可编辑，Amis 6.13.0 移动端把左右面板压至 178px、中栏宽 0。
- 与 Amis 6.13.0 的差异：① 编辑器/触发器为原生 textarea/input，非 CodeMirror：无语法高亮、行号与变量标签自动映射（触发器显示原始表达式 `user.id`/`name`，Amis 显示 `人员对象.ID`/`文章名`；底层值与校验/计算一致）；② 移动 PopUp 编辑区保持桌面宽度横向滚动（Amis 移动将编辑区压为 0 宽）；③ 函数文档面板示例/说明已对齐，未做参数表 hover 表格；④ 源码模式开关只切换状态/样式（无 autoMark 可关）；⑤ 移动 PopUp 内编辑器 y 偏 2px（301 vs 303）；⑥ 深色 token；⑦ `themeCss`/`wrapperCustomStyle` 归全局 CustomStyle 管道未接；`selfVariableName` / `inputSettings` / `clearable` 未接（meta 说明）。
- 验证规格：[2026-12-29 InputFormula 完成验证](../../../docs/superpowers/specs/component/form/2026-12-29-input-formula-completion-verify.md)；前置批次证据 `.gstack/heavy-input-verify-2026-12-23/`。
