---
title: FormItem 表单项通用
---

# FormItem 表单项通用

::: info 实现进度 95% · 进行中
路径值、`requiredOn`、`validateOnChange`、`clearValueOnHidden`、`static` / `staticOn` / `staticSchema`（含选择器 `limit`，脱离 Form 也读当前数据链）、`staticClassName` / `staticLabelClassName` / `staticInputClassName`、事件动作 `static` / `nonstatic`、`submitOnChange`、`validateApi`、提交接口 `errors` 与 Combo / Table 路径级报错、`autoFill`（映射 / `api` + `fillMapping` / 参照录入 `showSuggestion` 族 / `silent`）、`validations` / `validationErrors`（含默认 `validate.*` key）、表单项 `validate`（函数 / 受信任字符串，可 Promise；对齐 wrapControl，只有字符串 / 字符串数组才报错）。未写 `label` 仍占标签列（`label: false` 才去掉）。窄屏 ≤767 默认 `normal` 也改成标签 28% 与控件同行（对齐 Amis Form-item）。`themeCss` 由全局管道任务负责。
:::

> 所有派生自 FormItem 的组件，都具有 FormItem 的特性。FormItem 不是独立 `type`，字段仍然用各自的 `type`（`input-text`、`select`…）。

Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀。

## 基本用法

- `name`：必填，标识表单数据域中当前表单项值的 key，可以是深层结构，比如 `aa.bb`
- `type`：必填，标识表单项类型
- `label`：表单项标签

所有表单项都只可以配置在 `form` 的 `body` 里。

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "input-text",
      "label": "文本框",
      "name": "text"
    },
    {
      "type": "input-password",
      "label": "<a href='./password'>密码</a>",
      "name": "password"
    }
  ]
}
```

## 表单项展示

### 内联模式

通过配置 `"mode": "inline"`，标识当前表单项使用内联模式。未写 `mode` 的项跟随表单默认 `normal`：标签在上、控件在下。`mode: inline` 的项并排，项内标签在左、控件在右。

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "input-text",
      "label": "常规",
      "name": "text1"
    },
    {
      "type": "input-text",
      "label": "内联",
      "name": "text2",
      "mode": "inline"
    },
    {
      "type": "input-text",
      "label": "内联2",
      "name": "text2",
      "mode": "inline"
    },
    {
      "type": "group",
      "mode": "inline",
      "body": [
        {
          "type": "input-text",
          "label": "内联3",
          "name": "text2"
        },
        {
          "type": "input-text",
          "label": "内联4",
          "name": "text2"
        }
      ]
    }
  ]
}
```

### 表单项尺寸

`size` 支持 `xs` / `sm` / `md` / `lg` / `full`。默认不写 `size`：控件铺满值列。`xs`–`lg` 对应 80 / 160 / 240 / 320px，只在 ≥576px 钉死。`full` 与默认铺满同效果。

```schema: scope="body"
type: form
body:
  - type: input-text
    label: 极小
    name: text-xs
    size: xs
  - type: input-text
    label: 小
    name: text-sm
    size: sm
  - type: input-text
    label: 中
    name: text-md
    size: md
  - type: input-text
    label: 大
    name: text-lg
    size: lg
  - type: input-text
    label: 占满
    name: text-lg
    size: full
```

### 表单项标签

水平布局时，左边即便不设置 `label` 为了保持对齐也会留空；想去掉空白，请设置成 `false`。

```schema: scope="body"
type: form
mode: horizontal
body:
  - type: input-text
    label: 常规
    name: text1
    placeholder: 常规标签
  - type: input-text
    label: ""
    name: text1
    placeholder: 不显示标签
  - type: input-text
    label: false
    name: text1
    placeholder: 不显示标签且清除空间
```

### 表单项标签提示

配置 `labelRemark` 可以实现标签描述提示。

```schema: scope="body"
type: form
mode: horizontal
body:
  - type: input-text
    label: 无标签提示
    name: text1
  - type: input-text
    label: 有标签提示
    labelRemark: 这是一段提示
    name: text2
  - type: input-text
    label: 更复杂的标签提示
    labelRemark:
      type: remark
      title: 提示
      content: "<pre>first \nsecond\n${text1}</pre>"
    name: text3
```

### 配置禁用

##### 静态配置

通过配置 `"disabled": true` 来禁用表单项。

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "input-text",
      "label": "常规",
      "name": "text1"
    },
    {
      "type": "input-text",
      "label": "禁用",
      "name": "text2",
      "disabled": true
    },
    {
      "type": "grid",
      "columns": [
        {
          "body": [
            {
              "type": "input-text",
              "label": "姓名",
              "name": "name",
              "value": "vamis",
              "disabled": true
            }
          ]
        },
        {
          "body": [
            {
              "type": "input-email",
              "label": "邮箱",
              "name": "email",
              "disabled": true
            }
          ]
        }
      ]
    }
  ]
}
```

##### 通过条件配置是否禁用

也可以用表达式 `disabledOn`，在某个条件下禁用当前表单项。

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "input-number",
      "label": "数量",
      "name": "number",
      "value": 0,
      "description": "调整数量大小查看效果吧！"
    },
    {
      "type": "input-text",
      "label": "文本",
      "name": "text",
      "disabledOn": "this.number > 1",
      "description": "当数量大于1的时候，该文本框会被禁用"
    }
  ]
}
```

### 配置显隐

`"hidden": true` 或 `"visible": false` 静态隐藏；也可用 `hiddenOn` / `visibleOn`。判断逻辑相反，没有别的区别。

```schema: scope="body"
type: form
body:
  - type: input-text
    label: 常规
    name: text1
  - type: input-text
    label: 隐藏
    name: text2
    hidden: true
```

#### 通过条件配置显隐

```schema: scope="body"
type: form
body:
  - type: input-number
    label: 数量
    name: number
    value: 0
    description: 调整数量大小查看效果吧！
  - type: input-text
    label: 文本
    name: text
    hiddenOn: this.number > 1
    description: 当数量大于1的时候，该文本框会隐藏
```

### 配置静态展示

`"static": true` 把表单项改成只读展示；`staticOn` 用表达式切换。空值默认显示 `-`，可用 `staticPlaceholder` 覆盖。`staticSchema` 可自定义展示（字符串、tpl 或数组）。

展示方式见本节活示例。哪些 type 支持静态展示，见[支持静态展示的表单项](#支持静态展示的表单项)。

```schema: scope="body"
type: form
mode: horizontal
labelWidth: 220
body:
  - type: input-text
    label: 静态
    name: text1
    value: text1的值
    static: true
  - type: input-text
    label: 输入态
    name: text2
    value: text2的值
```

```schema: scope="body"
type: form
mode: horizontal
labelWidth: 220
body:
  - type: input-number
    label: 数量
    name: number
    value: 0
    description: 调整数量大小查看效果吧！
  - type: input-text
    label: 文本
    name: text
    staticOn: this.number > 1
    value: text value
    description: 当数量大于1的时候，该文本框会变成静态
```

```schema: scope="body"
type: form
mode: horizontal
labelWidth: 220
body:
  - type: input-text
    name: var3
    label: 自定义展示态schema
    value: 表单项value
    static: true
    staticSchema:
      - "自定义前缀 | "
      - type: tpl
        tpl: "${var3}"
      - " | 自定义后缀"
```

##### 静态展示类名

`staticClassName` 在静态展示时替换表单项根节点的 `className`；`staticLabelClassName` / `staticInputClassName` 分别替换静态展示时 label / value 的类名。输入态仍使用原来的 `className` / `labelClassName` / `inputClassName`。可用 [ClassName](/types/classname) 对象表达式按数据切换。

```schema: scope="body"
type: form
mode: horizontal
labelWidth: 220
body:
  - type: input-text
    label: 静态类名
    name: staticClass
    value: 静态展示
    static: true
    staticClassName: text-danger
    staticLabelClassName: font-bold
  - type: input-text
    label: 输入态类名
    name: inputClass
    value: 输入展示
    className: text-danger
```

##### 限制选择器类组件的展示数量

下拉选择器、多选框等组件，当选项过多静态展示时，若全部展示会占用页面很多空间，所以默认进行了限制（10 个）。可以通过配置 `staticSchema.limit`，自定义静态展示时的数量。

```schema: scope="body"
{
  "type": "form",
  "mode": "horizontal",
  "labelWidth": 220,
  "body": [
    {
      "type": "input-tag",
      "name": "tags",
      "label": "自定义展示数量",
      "value": "1,2,3,4,5,6,7,8",
      "options": [
        {"label": "选项1", "value": "选项1"},
        {"label": "选项2", "value": "选项2"},
        {"label": "选项3", "value": "选项3"},
        {"label": "选项4", "value": "选项4"},
        {"label": "选项5", "value": "选项5"},
        {"label": "选项6", "value": "选项6"},
        {"label": "选项7", "value": "选项7"},
        {"label": "选项8", "value": "选项8"}
      ],
      "static": true,
      "staticSchema": {
        "limit": 3
      }
    }
  ]
}
```

##### 通过事件动作切换表单项状态

`actionType: static` / `nonstatic`，用 `componentId` 点到表单项或整个表单。动作覆盖优先级最高，无视 schema 里的 `static`。

```schema: scope="body"
type: form
title: 单个表单项状态切换
mode: horizontal
labelWidth: 220
body:
  - type: input-text
    id: formItemSwitch
    name: var1
    label: 使用事件动作状态切换
    value: text
  - type: button-toolbar
    name: button-toolbar
    buttons:
      - type: button
        label: 输入态
        level: primary
        onEvent:
          click:
            actions:
              - actionType: nonstatic
                componentId: formItemSwitch
      - type: button
        label: 展示态
        level: primary
        onEvent:
          click:
            actions:
              - actionType: static
                componentId: formItemSwitch
    className: show
actions: []
```

##### 表单项静态展示优先级

1. 表单项 `static: true` 始终静态；`static: false` 或不配则跟随父表单。事件动作覆盖最高。

```schema: scope="body"
type: form
title: "父表单 static: true"
static: true
mode: horizontal
labelWidth: 220
body:
  - type: input-text
    label: "text1为静态 static: true"
    static: true
    value: value
    name: text1
    description: "配置了static: true, 所以是静态"
  - type: input-text
    value: value
    name: text2
    label: text2
    description: 其他表单项是 输入态
```

```schema: scope="body"
type: form
static: true
title: "父表单为静态 static: true"
mode: horizontal
labelWidth: 220
body:
  - type: input-text
    label: "text1为静态 static: true"
    static: true
    value: value
    name: text1
  - type: input-text
    label: "text2为输入态 static: false"
    static: false
    value: value
    name: text2
    description: "虽然配置了static: false, 但是仍然和父表单保持一致"
  - type: input-text
    label: text3 未配置 static 属性
    value: value
    name: text3
    description: 未配置static时，和父表单保持一致
```

```schema: scope="body"
type: form
static: true
title: "父表单为静态 static: true"
mode: horizontal
id: myForm
labelWidth: 220
body:
  - type: input-text
    label: text1
    static: true
    value: value
    name: text1
    id: text1
    description: "初始配置了static: true, 但是后续可以使用动作切换状态"
  - type: button-toolbar
    name: button-toolbar1
    label: text1 切换状态
    buttons:
      - type: button
        label: 静态
        level: primary
        onEvent:
          click:
            actions:
              - actionType: static
                componentId: text1
      - type: button
        label: 输入态
        level: primary
        onEvent:
          click:
            actions:
              - actionType: nonstatic
                componentId: text1
  - type: input-text
    label: text2
    static: false
    value: value
    name: text2
    id: text2
    description: "初始配置了static: false, 但是后续可以使用动作切换状态"
  - type: button-toolbar
    name: button-toolbar2
    label: text2 切换状态
    buttons:
      - type: button
        label: 静态
        level: primary
        onEvent:
          click:
            actions:
              - actionType: static
                componentId: text2
      - type: button
        label: 输入态
        level: primary
        onEvent:
          click:
            actions:
              - actionType: nonstatic
                componentId: text2
  - type: input-text
    label: text3
    value: value
    name: text3
    description: 无配置，跟随父表单变化
  - type: divider
  - type: button-toolbar
    name: button-toolbar0
    label: 父表单 切换状态
    buttons:
      - type: button
        label: 静态
        level: primary
        onEvent:
          click:
            actions:
              - actionType: static
                componentId: myForm
      - type: button
        label: 输入态
        level: primary
        onEvent:
          click:
            actions:
              - actionType: nonstatic
                componentId: myForm
```

## 表单项值

更改表单项值，会更新表单数据域中同 `name` 的变量。也支持链式 `name`，例如 `person.name`。

```schema: scope="body"
type: form
debug: true
body:
  - type: input-text
    label: 姓名
    name: name
```

```schema: scope="body"
type: form
debug: true
body:
  - type: input-text
    label: 姓名
    name: person.name
```

## 配置默认值

通过 `value` 设置默认值。`value` 支持表达式 `${xxx}`；与 `name` 同时存在时，表达式优先，普通字符串则优先用 `name` 映射数据域。

```schema: scope="body"
type: form
body:
  - type: input-text
    label: text
    name: text
    value: hello world!
    description: 拥有默认值的 text
```

```schema: scope="body"
type: form
debug: true
data:
  name1: hello world!
body:
  - type: input-text
    label: text
    name: test1
    value: ${name1}
    description: "默认值支持表达式: ${name1}"
```

```schema: scope="body"
type: form
body:
  - type: input-number
    label: num1
    name: num1
    value: "123"
  - type: input-text
    label: text
    name: test1
    value: ${num1 + 2}
    description: "默认值支持表达式运算: ${num1 + 2}"
```

```schema: scope="body"
type: form
body:
  - type: input-text
    label: text
    name: test1
    value: ${window:document.title}
    description: "默认值表达式支持namespace: ${window:document.title}"
```

```schema: scope="body"
type: form
debug: true
data:
  text1: hello world!
body:
  - type: input-text
    label: text
    name: text1
    description: 关联数据域中的text1
```

```schema: scope="body"
type: form
debug: true
data:
  item1: hello world!
  item2: hello vamis!
  item3: hello vamis-editor!
body:
  - type: input-text
    label: test1
    name: test1
    value: "123"
    description: 普通value默认值
  - type: input-text
    label: test2
    name: item1
    description: 关联数据域中的item1
  - type: input-text
    label: test3
    name: item2
    value: "345"
    description: 非value表达式（\${xxx}），则优先使用name映射
  - type: input-text
    label: test4
    name: item3
    value: ${test1}
    description: value表达式（\${xxx}）优先级最高
```

```schema: scope="body"
type: form
body:
  - type: input-text
    label: test1
    name: test1
    value: \${name}
    description: 显示输出纯文本
  - type: input-text
    label: test2
    name: test2
    value: my name is \${name}
    description: 显示输出纯文本
```

## 隐藏时删除表单项值

默认 `hiddenOn` / `visibleOn` 隐藏后仍保留值。配置 `clearValueOnHidden: true` 才从数据域删除。

```schema: scope="body"
type: form
debug: "true"
body:
  - type: input-number
    label: 数量
    name: number
    value: 0
    description: 调整数量大小查看效果吧！
  - type: input-text
    label: 文本
    value: 这是一段文本
    name: text
    hiddenOn: this.number > 1
    description: 当数量大于1的时候，该文本框会隐藏
```

```schema: scope="body"
type: form
debug: "true"
body:
  - type: input-number
    label: 数量
    name: number
    value: 0
    description: 调整数量大小查看效果吧！
  - type: input-text
    label: 文本
    value: 这是一段文本
    name: text
    hiddenOn: this.number > 1
    description: 当数量大于1的时候，该文本框会隐藏
    clearValueOnHidden: true
```

## 表单项必填

静态 `"required": true`，或用表达式 `requiredOn`。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: input-number
    label: 数量
    name: number
    value: 0
    description: 调整数量大小查看效果吧！
  - type: input-text
    label: 文本
    name: text
    requiredOn: this.number > 1
    description: 当数量大于1的时候，该文本框为必填
```

### 静态配置

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: input-text
    label: 常规
    name: text
    required: true
```

## 格式校验

可以配置`validations`属性，指定校验当前表单项值的格式

可以通过对象形式配置

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-text",
      "label": "文本",
      "name": "text",
      "validations": {
        "isNumeric": true
      },
      "description": "请输入数字类型文本"
    }
  ]
}
```

同样也可以配置多个格式校验，按顺序进行校验，中途校验不通过就会终止

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-text",
      "label": "文本",
      "name": "text",
      "validations": {
        "isNumeric": true,
        "minimum": 10
      },
      "validateOnChange": true,
      "description": "请输入数字类型文本"
    }
  ]
}
```

### 字符串形式（不推荐）

也可以配置字符串形式来指定，如下例，输入不合法的值，点击提交会报错并显示报错信息。（注意日期时间类的校验规则不支持字符串形式）

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-text",
      "label": "文本",
      "name": "text",
      "validations": "isNumeric",
      "description": "请输入数字类型文本"
    }
  ]
}
```

也可以指定多个格式校验，中间用`逗号`分隔。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-text",
      "label": "文本",
      "name": "text",
      "validations": "isNumeric,minimum:10",
      "description": "请输入数字类型文本"
    }
  ]
}
```

如果需要配置参数，例如显示最大值或最小值，则在格式标识符后`:`和参数

### 自定义校验信息

默认会有报错信息，如果你想自定义校验信息，配置`validationErrors`属性

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-text",
      "label": "文本",
      "name": "text",
      "validations": {
        "isNumeric": true
      },
      "validationErrors": {
        "isNumeric": "同学，请输入数字哈"
      },
      "description": "请输入数字类型文本"
    }
  ]
}
```

如果需要获取当前格式校验配置的参数，可以使用`$1`

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-text",
      "label": "文本",
      "name": "text",
      "validations": {
        "isNumeric": true,
        "minimum": 10
      },
      "validationErrors": {
        "minimum": "同学，最少输入$1以上的数字哈"
      },
      "description": "请输入数字类型文本"
    }
  ]
}
```

#### 校验提示不撑开表单、错误态 focus 保持红色

Vamis 中校验错误文字与 `description` **共用同一个底部文字容器**（同一套 `--form-description-gap` / `--form-description-font-size` 排版度量）：

- 配了 `description` 的字段：报错时直接在该容器位置把说明切换为红色错误文案，说明与错误不叠放，单行场景高度不变；清除错误后原容器恢复 `description`。
- 没配 `description` 的常规（`normal`）/ 水平（`horizontal`）字段：**每个表单项只占一份一行文字预算，绝不把文字行与底距叠成两行间距**。非末项本身有 `--form-item-gap`（默认 24px）底距，空态不额外占位（输入框底到下一标签顶保持 24px，不会多出「22px 空槽 + 24px 底距 = 46px」的大空隙）；出现 `description` 或 `error` 时，文字块直接在这份间距带内呈现（`margin-bottom` 吸收等量行高），后续字段位置与表单总高不变。
- **表单最后一项 / 多列末行同样预算文字高度**：末项 `margin-bottom` 为 `0`、无外侧底距可借，因此在项内预留一行文字槽位把验证/描述高度计入末项自身高度；末项报错原地填入该槽位，末项高度、表单总高、底部提交按钮栏位置全部零变化，错误文字也不会贴到面板底边或叠压按钮。
- 紧凑嵌入场景（表格单元格、`input-group` 子项、`tabs.toolbar`、CRUD 筛选栏、Combo 子项、设计器属性面板等）不预占空槽位，保持原有紧凑高度。
- 校验失败的红框字段在 focus / 下拉展开时仍保持红色边框与红光晕（`--form-item-on-error-focus-glow`），不会变回蓝色焦点环。`input-text` / `input-number` 的光晕与非错误态一样落在外层整组壳上（addOn / 单位同步红边），不会内外叠两层光晕；日期范围红框画在外盒上，内部输入段不会出现多余内框。

下面示例点击底部「提交」触发必填 / 长度校验（最后一项「有效期」是表单真正的末项，走项内预留文字槽位；前两项走非末项底距吸收），可对比非末项间距恒定为一份、末项与底部按钮栏位置均不变；直接点击报错的输入框或日期范围可看到红色 focus 态：

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-text",
      "label": "无描述字段",
      "name": "plainName",
      "required": true,
      "validationErrors": {
        "isRequired": "请填写姓名"
      }
    },
    {
      "type": "input-text",
      "label": "有描述字段",
      "name": "account",
      "required": true,
      "validations": {
        "minLength": 4
      },
      "validationErrors": {
        "minLength": "账号至少 4 位字符"
      },
      "description": "4 位以上的字母或数字，用于登录"
    },
    {
      "type": "input-date-range",
      "label": "有效期（末项无描述）",
      "name": "validRange",
      "required": true
    }
  ]
}
```

默认的校验信息如下，可以直接配置文字，也可用多语言中的 key。key 对应的 zh-CN 文案在 `@maxid-open/vamis-core` 的 `validateLocaleZh`。

```json
{
  "isEmail": "validate.isEmail",
  "isRequired": "validate.isRequired",
  "isUrl": "validate.isUrl",
  "isInt": "validate.isInt",
  "isAlpha": "validate.isAlpha",
  "isNumeric": "validate.isNumeric",
  "isAlphanumeric": "validate.isAlphanumeric",
  "isFloat": "validate.isFloat",
  "isWords": "validate.isWords",
  "isUrlPath": "validate.isUrlPath",
  "matchRegexp": "validate.matchRegexp",
  "minLength": "validate.minLength",
  "maxLength": "validate.maxLength",
  "maximum": "validate.maximum",
  "lt": "validate.lt",
  "minimum": "validate.minimum",
  "gt": "validate.gt",
  "isJson": "validate.isJson",
  "isLength": "validate.isLength",
  "notEmptyString": "validate.notEmptyString",
  "equalsField": "validate.equalsField",
  "equals": "validate.equals",
  "isPhoneNumber": "validate.isPhoneNumber",
  "isTelNumber": "validate.isTelNumber",
  "isZipcode": "validate.isZipcode",
  "isId": "validate.isId",
  "isDateTimeSame": "validate.isDateTimeSame",
  "isDateTimeBefore": "validate.isDateTimeBefore",
  "isDateTimeAfter": "validate.isDateTimeAfter",
  "isDateTimeSameOrBefore": "validate.isDateTimeSameOrBefore",
  "isDateTimeSameOrAfter": "validate.isDateTimeSameOrAfter",
  "isDateTimeBetween": "validate.isDateTimeBetween",
  "isTimeSame": "validate.isTimeSame",
  "isTimeBefore": "validate.isTimeBefore",
  "isTimeAfter": "validate.isTimeAfter",
  "isTimeSameOrBefore": "validate.isTimeSameOrBefore",
  "isTimeSameOrAfter": "validate.isTimeSameOrAfter",
  "isTimeBetween": "validate.isTimeBetween",
  "isVariableName": "validate.isVariableName"
}
```

### 表单项值发生变化即校验

默认校验是当进行行为操作时，对表单项进行校验，如果你想每次表单项的值发生变化的时候就校验，请配置`"validateOnChange": true`

### 支持的格式校验

| 规则名称                 | 说明                                                                                                                                     | 定义                                                                                                            |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `isEmail`                | 必须是 Email。                                                                                                                           | `(value: any) => boolean`                                                                                       |
| `isUrl`                  | 必须是 Url。                                                                                                                             | `(value: any) => boolean`                                                                                       |
| `isNumeric`              | 必须是 数值。                                                                                                                            | `(value: any) => boolean`                                                                                       |
| `isAlpha`                | 必须是 字母。                                                                                                                            | `(value: any) => boolean`                                                                                       |
| `isAlphanumeric`         | 必须是 字母或者数字。                                                                                                                    | `(value: any) => boolean`                                                                                       |
| `isInt`                  | 必须是 整形。                                                                                                                            | `(value: any) => boolean`                                                                                       |
| `isFloat`                | 必须是 浮点形。                                                                                                                          | `(value: any) => boolean`                                                                                       |
| `isLength:length`        | 是否长度正好等于设定值。                                                                                                                 | `(value: any) => boolean`                                                                                       |
| `minLength:length`       | 最小长度。                                                                                                                               | `(value: any, length: number) => boolean`                                                                       |
| `maxLength:length`       | 最大长度。                                                                                                                               | `(value: any, length: number) => boolean`                                                                       |
| `maximum:number`         | 最大值。                                                                                                                                 | `(value: any, maximum: number) => boolean`                                                                      |
| `minimum:number`         | 最小值。                                                                                                                                 | `(value: any, minimum:number) => boolean`                                                                       |
| `equals:xxx`             | 当前值必须完全等于 xxx。                                                                                                                 | `(value: any, targetValue: any) => boolean`                                                                     |
| `equalsField:xxx`        | 当前值必须与 xxx 变量值一致。                                                                                                            | `(value: any, field: string) => boolean`                                                                        |
| `isJson`                 | 是否是合法的 Json 字符串。                                                                                                               | `(value: any) => boolean`                                                                                       |
| `isUrlPath`              | 是 url 路径。                                                                                                                            | `(value: any) => boolean`                                                                                       |
| `isPhoneNumber`          | 是否为合法的手机号码                                                                                                                     | `(value: any) => boolean`                                                                                       |
| `isTelNumber`            | 是否为合法的电话号码                                                                                                                     | `(value: any) => boolean`                                                                                       |
| `isZipcode`              | 是否为邮编号码                                                                                                                           | `(value: any) => boolean`                                                                                       |
| `isId`                   | 是否为身份证号码，支持 18 位和 15 位验证，单个验证请使用 `isId18` / `isId15`                                                             | `(value: any) => boolean`                                                                                       |
| `matchRegexp:/foo/`      | 必须命中某个正则。                                                                                                                       | `(value: any, regexp: string \| RegExp) => boolean`                                                             |
| `matchRegexp${n}:/foo/`  | 必须命中某个正则。 设置正则表达式时属性名需以 `matchRegexp` 开头，`n`支持`1-9`，且 `validations` 及 `validationsErrors` 中属性名需匹配。 | `(value: any, regexp: string \| RegExp) => boolean`                                                             |
| `isDateTimeSame`         | 日期和目标日期相同，支持指定粒度，默认到毫秒 `millisecond`                                                                               | `(value: any, targetDate: any, granularity?: string) => boolean`                                                |
| `isDateTimeBefore`       | 日期早于目标日期，支持指定粒度，默认到毫秒 `millisecond`                                                                                 | `(value: any, targetDate: any, granularity?: string) => boolean`                                                |
| `isDateTimeAfter`        | 日期晚于目标日期，支持指定粒度，默认到毫秒 `millisecond`                                                                                 | `(value: any, targetDate: any, granularity?: string) => boolean`                                                |
| `isDateTimeSameOrBefore` | 日期早于目标日期或和目标日期相同，支持指定粒度，默认到毫秒 `millisecond`                                                                 | `(value: any, targetDate: any, granularity?: string) => boolean`                                                |
| `isDateTimeSameOrAfter`  | 日期晚于目标日期或和目标日期相同，支持指定粒度，默认到毫秒 `millisecond`                                                                 | `(value: any, targetDate: any, granularity?: string) => boolean`                                                |
| `isDateTimeBetween`      | 日期处于目标日期范围，支持指定粒度和区间的开闭形式，默认到毫秒 `millisecond`，左右开区间`'()'`                                           | `(value: any, lhs: any, rhs: any, granularity?: string, inclusivity?: '()' \| '[)' \| '(]' \| '[]') => boolean` |
| `isTimeSame`             | 时间和目标时间相同，支持指定粒度，默认到毫秒 `millisecond`                                                                               | `(value: any, targetTime: any, granularity?: string) => boolean`                                                |
| `isTimeBefore`           | 时间早于目标时间，支持指定粒度，默认到毫秒 `millisecond`                                                                                 | `(value: any, targetTime: any, granularity?: string) => boolean`                                                |
| `isTimeAfter`            | 时间晚于目标时间，支持指定粒度，默认到毫秒 `millisecond`                                                                                 | `(value: any, targetTime: any, granularity?: string) => boolean`                                                |
| `isTimeSameOrBefore`     | 时间早于目标时间或和目标时间相同，支持指定粒度，默认到毫秒 `millisecond`                                                                 | `(value: any, targetTime: any, granularity?: string) => boolean`                                                |
| `isTimeSameOrAfter`      | 时间晚于目标时间或和目标时间相同，支持指定粒度，默认到毫秒 `millisecond`                                                                 | `(value: any, targetTime: any, granularity?: string) => boolean`                                                |
| `isTimeBetween`          | 时间处于目标时间范围，支持指定粒度和区间的开闭形式，默认到毫秒 `millisecond`，左右开区间`'()'`                                           | `(value: any, lhs: any, rhs: any, granularity?: string, inclusivity?: '()' \| '[)' \| '(]' \| '[]') => boolean` |
| `isVariableName`         | 是否为合法的变量名，默认规则为 `/^[a-zA-Z_]+[a-zA-Z0-9]*$/` 可以自己指定如 `{isVariableName: /^a.*$/}`                                   | `(value: any) => boolean`                                                                                       |

#### 验证只允许 http 协议的 url 地址

isUrl 可以配置如下参数

- schemes 协议，默认是为： `['http', 'https', 'ftp', 'sftp']`
- allowLocal 是否允许填写本地地址
- allowDataUrl 是否允许 dataUrl

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
        "name": "url",
        "type": "input-text",
        "label": "只允许 https 打头的 url",
        "validations": {
          "isUrl": {
            "schemes": ["https"]
          }
        }
    }
  ]
}
```

### 自定义校验函数

可以自己写代码扩展表单验证，请参考 [这里](/extend/custom#扩展表单验证)（`addRule`）。

表单项还可以写 `validate`：函数或字符串函数体，参数是 `values, value, name`。对齐 Amis wrapControl：只有返回 **字符串 / 字符串数组** 才当错误；`true` / `false` / 空都不写错误。可以 `return` 一个 Promise。字符串函数体只在 `env.trusted` 时编译（文档预览 / 对照已打开）。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-text",
      "name": "city",
      "label": "城市",
      "validate": "if (value === '北京') return true; return '只能填北京'"
    }
  ]
}
```

## 服务端校验

### 通过表单提交接口

提交接口返回非 0 `status` 时，可在 `errors` 里按表单项 `name` 带报文案。

```schema: scope="body"
type: form
api: /api/mock2/form/saveFormFailed?waitSeconds=1
body:
  - name: test2
    type: input-text
    label: 服务端验证
```

接口返回示例：

```json
{
  "status": 422,
  "msg": "",
  "errors": {
    "test2": "服务器端说，这个有错误。"
  },
  "data": null
}
```

表单配 `debug: true` 会在表单下显示当前数据域 JSON。服务端 `errors` 除 `name` 外也支持路径 key，对齐 Amis `FormStore.setFormItemErrors`：`a[0].b` 定位到 combo / table 第一项中的 `b`，`combo.table[0].b` 定位到 Combo 内 Table 的第一项中的 `b`。

#### Combo 校验

Combo 类型的表单项，要实现服务端校验，可以使用 `路径key` 来定位要显示报错信息的表单项，例如 `a[0].b` 定位到 a combo 的第一项中 b 表单项；也支持 `combo1.1.a` 点号写法。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "mode": "horizontal",
  "api": "/api/mock2/form/saveFormFailedCombo?waitSeconds=1",
  "body": [
    {
      "type": "combo",
      "name": "combo1",
      "label": "组合多条单行",
      "multiple": true,
      "value": [
        {
          "a": "a1",
          "b": "a"
        },
        {
          "a": "a2",
          "b": "c"
        }
      ],
      "items": [
        {
          "name": "a",
          "type": "input-text"
        },
        {
          "name": "b",
          "type": "select",
          "options": ["a", "b", "c"]
        }
      ]
    },
    {
      "type": "combo",
      "name": "combo2",
      "label": "组合单条单行",
      "value": {
        "a": "a",
        "b": "b"
      },
      "items": [
        {
          "name": "a",
          "type": "input-text"
        },
        {
          "name": "b",
          "type": "select",
          "options": ["a", "b", "c"]
        }
      ]
    }
  ]
}
```

接口返回如下：

```json
{
  "status": 422,
  "msg": "",
  "errors": {
    "combo1": "服务器端说，这个combo1有问题",
    "combo1[1].a": "服务器端说，这个combo1的第二项中的a有问题",
    "combo2": "服务器端说，这个combo2有问题",
    "combo2.b": "服务器端说，这个combo2中的b有问题"
  },
  "data": null
}
```

#### Table 校验

Table 类型的表单项，要实现服务端校验，可以使用 `路径key` 来定位要显示报错信息的表单项，例如 `a[0].b` 定位到 a table 的第一项中 b 表单项。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "mode": "horizontal",
  "api": "/api/mock2/form/saveFormFailedTable?waitSeconds=1",
  "body": [
    {
      "label": "Table 服务端校验",
      "type": "input-table",
      "name": "table",
      "multiple": true,
      "value": [
        {
          "a": "a1",
          "b": "b1"
        },
        {
          "a": "a2",
          "b": "b2"
        }
      ],
      "columns": [
        {
          "name": "a",
          "type": "text",
          "label": "A",
          "quickEdit": {
            "mode": "inline"
          }
        },
        {
          "name": "b",
          "type": "text",
          "label": "B",
          "quickEdit": {
            "mode": "inline"
          }
        }
      ]
    },
    {
      "label": "Combo 内 Table 服务端校验",
      "type": "combo",
      "name": "combo",
      "items": [
        {
          "name": "a",
          "type": "text",
          "label": "A"
        },
        {
          "label": "Table",
          "type": "input-table",
          "name": "table",
          "multiple": true,
          "value": [
            {
              "a": "a1",
              "b": "b1"
            },
            {
              "a": "a2",
              "b": "b2"
            }
          ],
          "columns": [
            {
              "name": "a",
              "type": "text",
              "label": "A",
              "quickEdit": {
                "mode": "inline"
              }
            },
            {
              "name": "b",
              "type": "text",
              "label": "B",
              "quickEdit": {
                "mode": "inline"
              }
            }
          ]
        }
      ]
    }
  ]
}
```

接口返回如下：

```json
{
  "status": 422,
  "msg": "",
  "errors": {
    "table": "表格有问题",
    "table[0].a": "表格的第一项中的 a 有问题",
    "table[1].b": "表格的第二项中的 b 有问题",
    "combo.table[0].b": "Combo中表格的第一项中的 b 有问题",
    "combo.table[1].a": "Combo中表格的第二项中的 a 有问题"
  },
  "data": null
}
```

### 通过表单项校验接口

表单项上配 `validateApi`。提交时（以及 `validateOnChange: true` 改值时）会请求；`status: 0` 通过，`422` 时 `errors` 字符串作为该项报错。

```schema: scope="body"
type: form
mode: horizontal
api: /api/mock2/form/saveForm
body:
  - label: name
    type: input-text
    name: name
    required: true
    validateApi: /api/mock2/form/formitemFailed
  - label: email
    type: input-text
    name: email
    validateApi: /api/mock2/form/formitemSuccess
    required: true
```

## 配置自动填充

`autoFill.api` 拉数据，`fillMapping` 写到其他字段。只处理返回 `rows` / `items` **恰好一项**，或直接是对象。`autoFill.silent: true`（或 `autoFill.api.silent: true`）静默返回格式错误提示；显式 `false` 时提示 `FormItem.autoFillLoadFailed`。

```schema: scope="body"
type: form
body:
  - type: input-text
    label: 浏览器
    name: browser
    autoFill:
      showSuggestion: false
      fillMapping:
        browser: "${browser}"
        version: "${version}"
        platform: "${platform1}"
      api:
        url: /api/mock2/form/autoUpdate?browser=${browser}
        responseData:
          browser: "${browser}"
          version: "${version}"
          platform1: "${platform}"
        silent: false
  - type: input-text
    label: 版本
    name: version
  - type: input-text
    label: 平台
    name: platform
```

也可以直接写映射（无 `api`），用当前表单数据域做 `${}`：

```schema: scope="body"
type: form
body:
  - type: input-text
    label: 姓名
    name: name
    autoFill:
      greet: "你好，${name}"
  - type: input-text
    label: 问候
    name: greet
```

### 配置参照录入

设置 `autoFill.showSuggestion: true`；同时在 `autoFill` 中配置参数，可以在表单项聚焦或者值变化时弹出 `dialog` / `drawer` / `popOver` 参照录入，确认后按 `fillMapping` 映射写回（`items` 为选中的 1 至 N 条数据）。

`autoFill.defaultSelection` 可配置默认选中；`trigger` 为 `change` / `focus` / `blur`；`mode` 为 `popOver` / `dialog` / `drawer`；`labelField` / `valueField` 映射 picker 字段；`columns` / `filter` 透传给内置 CRUD；`size` / `position` / `placement` / `offset` 控制弹层尺寸与位置。

```schema:scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "input-text",
      "label": "浏览器",
      "name": "browser",
      "autoFill": {
        "showSuggestion": true,
        "api": "/api/mock2/form/autoUpdate?items=1",
        "defaultSelection": "${combo}",
        "multiple": true,
        "fillMapping": {
          "combo": "${UNIQ(CONCAT(combo, ARRAYMAP(items, item => {platform: item.platform, version: item.version})))}",
          "version": "${items[0].version}"
        },
        "labelField": "name",
        "valueField": "platform",
        "position": "left-bottom-left-top",
        "trigger": "focus",
        "mode": "popOver",
        "size": "md",
        "filter": {
          "body": [
            { "type": "input-text", "name": "platfrom", "label": "平台" },
            { "type": "input-text", "name": "version", "label": "版本" },
            { "type": "button-toolbar", "buttons": [{ "type": "submit", "label": "搜索", "level": "primary" }] }
          ],
          "wrapWithPanel": false,
          "mode": "horizontal"
        },
        "columns": [
          { "name": "platform", "label": "平台", "sortable": true },
          { "name": "version", "label": "版本", "sortable": true }
        ]
      }
    },
    {
      "type": "input-text",
      "name": "version",
      "label": "版本"
    },
    {
      "type": "combo",
      "name": "combo",
      "strictMode": false,
      "addable": true,
      "multiple": true,
      "label": "版本明细",
      "items": [
        {
          "name": "platform",
          "label": "平台",
          "type": "input-text"
        },
        {
          "name": "version",
          "label": "版本",
          "type": "input-text"
        }
      ]
    }
  ]
}
```

## 及时获取其他表单项的值

Amis 默认给表单项的数据不是最新，要配 `strictMode: false` 才能在 description 里读到其他字段。Vamis 表单项直接吃表单数据域，改其他字段会立刻反映到 `${}`。

```schema: scope="body"
type: form
body:
  - type: select
    label: 类型
    options: A,B,C
    name: type
  - type: textarea
    name: version
    strictMode: false
    disabled: true
    description: Type is ${type}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| type | `string` | | 指定表单项类型 |
| className | [ClassName](/types/classname) | | 表单项最外层类名 |
| inputClassName | [ClassName](/types/classname) | | 表单控制器类名 |
| labelClassName | [ClassName](/types/classname) | | label 的类名 |
| descriptionClassName | [ClassName](/types/classname) | | 说明文字类名 |
| name | `string` | | 字段名，指定该表单项提交时的 key，支持 `a.b` / `a.b[0].c` |
| value | `any` | | 表单默认值；含 `${}` 时优先于 name 映射 |
| label | [模板](/concepts/template) 或 `false` | | 表单项标签。`false` 去掉占位；未写仍占水平表单标签列 |
| labelAlign | `"right" \| "left"` | `"right"` | 标签对齐，仅 `mode` 为 `horizontal` 时生效。优先级：表单项 > 表单 |
| labelRemark | [Remark](/components/remark) | | 表单项标签描述 |
| description | [模板](/concepts/template) | | 表单项描述。也认 `desc`。字符串按 HTML 渲染（可含 `text-danger` 等 helper），对象当 SchemaNode |
| placeholder | `string` | | 占位符 |
| mode | `"normal" \| "horizontal" \| "inline"` | | 该项布局。不写跟随表单，默认 `normal` |
| inline | `boolean` | | `true` 时该项为内联模式（等同 `mode: inline`） |
| size | `"xs" \| "sm" \| "md" \| "lg" \| "full"` | | 控件档位。不写则铺满 |
| strictMode | `boolean` | | Amis 配 `false` 才能及时读其他字段。Vamis 默认及时读，无需设 false |
| submitOnChange | `boolean` | | 该表单项值变化时提交当前表单 |
| disabled | `boolean` | | 当前表单项是否禁用 |
| disabledOn | [表达式](/concepts/expression) | | 当前表单项是否禁用的条件 |
| visible | `boolean` | | 当前表单项是否显示 |
| visibleOn | [表达式](/concepts/expression) | | 当前表单项是否显示的条件 |
| hidden | `boolean` | | 当前表单项是否隐藏 |
| hiddenOn | [表达式](/concepts/expression) | | 当前表单项是否隐藏的条件 |
| required | `boolean` | | 是否为必填 |
| requiredOn | [表达式](/concepts/expression) | | 当前表单项是否为必填的条件 |
| validations | `object` \| `string` | | 表单项值格式验证，支持设置多个，多个规则用英文逗号隔开 |
| validate | `string` \| `Function` | | 自定义校验 `(values, value, name)`。返回字符串 / 字符串数组才报错，可 Promise。字符串函数体需 `env.trusted` |
| validationErrors | `object` | | 自定义校验文案，可用 `$1` 或 `validate.*` key |
| validateOnChange | `boolean` | | 改值即校验；表单级也可开 |
| validateApi | [API](/types/api) | | 表单项校验接口 |
| pipeIn | `Function` \| `string` | | 控件读值适配 `(value, store, data)`：把存储值转成控件工作值，不写回存储。字符串先查 `registerValuePipe` 注册名，否则需 `env.trusted` 才按函数体编译 |
| pipeOut | `Function` \| `string` | | 控件写值适配 `(value, oldValue, data)`：写回存储前转换；`oldValue` 是转换前存储值。字符串解析同 `pipeIn` |
| autoFill | `object` | | 数据录入配置，自动填充或者参照录入 |
| autoFill.showSuggestion | `boolean` | | `true` 为参照录入，`false` 自动填充 |
| autoFill.api | [API](/types/api) | | 自动填充接口 / 参照录入筛选 CRUD 请求配置 |
| autoFill.silent | `boolean` | | 是否静默数据格式错误提示；`true` 或 `autoFill.api.silent: true` 不起 toast |
| autoFill.fillMapping | `object` | | 自动填充数据映射，键值对，值支持变量与表达式 |
| autoFill.trigger | `string` | `change` | 参照录入触发方式：`change` / `focus` / `blur` |
| autoFill.mode | `string` | `popOver` | 参照弹出方式 `dialog` / `drawer` / `popOver` |
| autoFill.labelField | `string` | | 参照录入 picker 的 `labelField` |
| autoFill.position | `string` | | 参照录入 `mode` 为 `popOver` 时的弹出位置 |
| autoFill.size | `string` | | 参照录入弹层尺寸（dialog / drawer） |
| autoFill.columns | `Array` | | 参照录入数据展示列 |
| autoFill.filter | [SchemaNode](/types/schemanode) | | 参照录入查询过滤条件 |
| static | `boolean` | | 当前表单项是否静态展示，见[支持静态展示的表单项](#支持静态展示的表单项)。动作 `static` / `nonstatic` 优先级更高 |
| staticOn | [表达式](/concepts/expression) | | 当前表单项是否静态展示的条件 |
| staticClassName | [ClassName](/types/classname) | | 静态展示时替换根节点 `className` |
| staticLabelClassName | [ClassName](/types/classname) | | 静态展示时替换 label 的类名 |
| staticInputClassName | [ClassName](/types/classname) | | 静态展示时替换 value 的类名 |
| staticSchema | [SchemaNode](/types/schemanode) | | 自定义静态展示方式。无 `type` 的对象（如 `{ limit }`）不当自定义节点 |
| staticSchema.limit | `number` | `10` | 选择器类组件多选时展示态展示的数量 |
| staticPlaceholder | `string` | `"-"` | 静态展示空值占位 |
| clearValueOnHidden | `boolean` | | 隐藏时从数据域删除该字段 |
| id | `string` | | 给事件动作 `static` / `nonstatic` 按 id 定位 |

## 支持静态展示的表单项

展示方式见上文[配置静态展示](#配置静态展示)。

- form 表单
- button-group-select 按钮点选
- chained-select 链式下拉框
- chart-radios 图表单选框
- checkbox 勾选框
- checkboxes 复选框
- combo 组合
- input-kv 键值对
- input-array 数组输入框
- input-city 城市选择器
- input-color 颜色选择器
- input-date 日期选择器
- input-date-range 日期范围选择器
- input-datetime-range 日期时间范围选择器
- input-time-range 时间范围选择器
- input-group 输入框组合
- input-month-range 月份范围
- input-number 数字输入
- input-quarter-range 季度范围
- input-range 滑块
- input-rating 评分
- input-tag 标签选择器
- input-text 输入框
- input-password 密码输入框
- input-email 邮箱输入框
- input-url url 输入框
- native-date native 日期选择器
- native-time native 时间选择器
- native-number native 数字输入
- input-tree 树形选择器
- input-year-range 年份范围
- list-select 列表选择器
- location-picker 地理位置
- matrix-checkboxes 矩阵勾选
- nested-select 级联选择器
- radios 单选框
- select 下拉框
- multi-select 多选下拉框
- switch 开关
- tabs-transfer 组合穿梭器
- tabs-transfer-picker 组合穿梭选择器
- textarea 多行输入框
- transfer 穿梭器
- transfer-picker 穿梭选择器
- tree-select 树形选择器

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 已接路径值、`requiredOn`、`validateOnChange`、`submitOnChange`、`clearValueOnHidden`、`static` / `staticOn` / `staticSchema`（选择器 `limit` → `tags` / `words`）、`staticClassName` / `staticLabelClassName` / `staticInputClassName`、事件动作 `static` / `nonstatic`、`disabled` / `hidden`、`validateApi`、提交 `errors` 与 Combo / Table 路径级报错、`autoFill`（映射 / `api` + `fillMapping` / `showSuggestion` 参照录入 / `silent`）、`debug`、`validations` / `validationErrors`（对象与逗号字符串、`$1`、默认 `validate.*` key、中文文案、`isUrl.schemes`）、表单项 `validate`（函数 / 受信任字符串，可 Promise）。未写 `label` 仍占水平表单标签列；`button-toolbar` 是表单项，`button` / `action` 不是。默认 `mode: normal` 标签在上；`mode: inline` 项并排且项内左右；`type: group` 把 `mode` 传给子项。链接走 `--link-color` `#2468f2`、无下划线。属性表四列对齐 Amis（类型链到 `/types/`、`/concepts/`），并保留 Vamis 字段（`mode` / `size` / `staticOn` / `hidden` / `validationErrors` 等）。没有 Amis 版本列，也不链到 Amis 示例页。
- 与 Amis 的差异：`themeCss` / `wrapperCustomStyle` 走全局主题管道；作者 `className` 按全仓约定落 `.vamis-node` 包装层，静态态 `staticClassName` 落 `.vamis-form-item` 根并替换包装层 `className`；`autoFill.showSuggestion` 弹层复用 Vamis Picker / CRUD，不搬 Amis React schema；`autoFill.silent` 为对齐文档新增的静默开关（Amis 6.13.0 `Item.tsx` 只读 `autoFill.api.silent`），两者任一为 true 静默。
- 校验提示与错误态 focus 为 Vamis 体验增强：Amis 6.13.0 同时叠放 `Form-feedback` 与 `Form-description` 且报错把后续字段外推 22px、focus 无错误光晕；Vamis 让错误提示与 `description` 共用同一容器节点与 `--form-description-*` 排版度量，并把每个表单项的文字预算统一为一份（非末项从 `--form-item-gap` 底距吸收文字行高、不与底距叠成两行间距；末项/多列末行在项内预留一行文字高度计入项高），常规场景报错时后续字段、末项与底部按钮栏、表单总高均不外推，错误态 focus 保留 Vamis 红光晕 token `--form-item-on-error-focus-glow`（非错误态的蓝色 `--control-focus-glow` 在 `is-error` 下不再出现）。
