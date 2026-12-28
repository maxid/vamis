# 认证模板与密码保护说明

登录页属于布局契约：**表单有哪些字段、提交到哪个接口、交互怎么走，由业务方自己的 Schema 决定**。新工程的登录页写在 `createAdminApp` 的页面配置里：`layout: 'login'`（或直接写 `panel` / `body`，`createAdminApp` 识别到登录页会自动编译布局并标 `bare: true`、`visible: false`）。布局本身只管外观骨架（`variant`：`split` 左右分栏 / `center` 居中卡片 / `background` 全屏背景、`logo`、标题、品牌区与页脚），面板内容通过 `panel`（单个面板 Schema）或 `body`（面板 Schema 数组，二选一，不能与 `mode` 同写）由用户自组。预置 `mode`（`password` / `sms` / `sso` / `verify`）只是不传插槽时的兼容快捷生成入口。滑块只写在当前入口上。`compileLoginPage` 与各预置组装函数均从包根导出，供自行组装面板或直接编译登录布局使用。

`@maxid-open/vamis-pro` 已提供 10 个纯函数预置模板组装器与一份深冻结能力清单 `PRO_CAPABILITY_MANIFEST`（从包根导出）。所有函数只输出纯 JSON，深拷贝不共享可变引用，不内置任何特定后端的接口路径或加密算法，也不内置「演示账号快捷填入」之类的演示业务逻辑（这类需求由宿主像演示站 `playground/src/pro/server/login-schema.ts`（后端 Schema 组装目录） 一样往面板 `body` 里插入普通 `setValue` 按钮即可）。

## 1. 已落地的预置模板（纯 JSON 生成）

- `createLoginShellTemplate`：三套统一外观登录骨架（`center` 居中卡片 / `split` 左右分栏 / `background` 全屏背景），内部共享 `name: 'authPanelSlot'` 的认证面板插槽，支持传入 `panel`（任意单面板 Schema）或 `panelOptions`（内置面板参数，二选一）。可选 `logo`、`title`、`description`。左右分栏默认把 Logo 和系统名放在左上，可用 `systemName`、`brandPosition`（`top-start` / `center`）、`splitRatio`（左侧 20–80）、`brandStyle`（`plain` / `accent`）、`brandClassName`、`brandFeatures`、`brandFooter` 和 `cardChrome`（`card` / `plain`）配置。分栏时 Logo 只出现在品牌区。
- `createCredentialForm`：单一认证模式（`mode: 'password'` 或 `mode: 'sms'`）的凭据表单 Schema 生成器，适合作为登录布局 `panel` 插槽的基础表单再叠加业务字段；`submit`（`url` 或 `operation`）必填，短信模式另传 `sendCode`。
- `createCredentialSmsPanelTemplate`：账号密码 + 短信双模式参数化面板。`urls`、`fieldMapping`（提交 `api.data` 目标键名白名单）、`formFieldNames`、`labels`、`fields`（占位、前缀、隐藏标签、class）、`remember`（记住账号勾选，不进提交体）、`forgot`（忘记密码跳转）、`agreement`（协议勾选开关与 `required`）、`countDownVar`（发码成功响应秒数写回后启动倒计时）全部来自参数。模式切换存外层 `page` Scope 内存数据，不写 URL query 或 `localStorage`。记住账号的持久化由宿主完成。
- `createMultiStepPanelTemplate` 与 `createStepTransitionAction`：通用多步骤状态面板骨架与跨表单切步动作（可组合出 2FA 二次验证、首次登录改初始密码、补充确认等步骤）。
- `createPasswordChangeLogoutSequence`：改密后「登出 → 跳登录」串行序列片段，默认登出失败仍继续跳转（适配旧会话已失效场景）。
- `createSocialSsoButtonFragment`：按 `{ label, icon?, url }` 数组生成标准按钮跳转片段。
- `createProfilePageTemplate`：资料编辑（支持 `initApi` 回填与 `fieldMapping` 白名单）+ 修改密码组合页，可挂接改密后登出重登。
- `createExceptionPageTemplate`（403/404/500）与 `createResultTemplate`（success/error/warning/info）：统一 token 色值与文案的可访问状态页。

## 2. 诚实口径：哪些「已支持」，哪些还是「规划中」

宣传与选型请以包根 `PRO_CAPABILITY_MANIFEST` 为单一真源：

- **已支持（生成/组装层已验收）**：账号密码登录、短信验证码登录面板、参数化多步骤骨架（可承载 2FA / 首登改密步骤）、社交与 SSO 的 **URL 跳转按钮片段**、滑动行为验证值表单项 `slider-verify`、纯 JSON 双入口（`VamisRoot` 与 `embed`）直接挂载。
- **路线规划中（当前未作为包内现成功能交付）**：包内内置 OAuth2/OIDC 协议客户端（完整授权码交换、PKCE 状态机等由后端或宿主完成，模板只提供跳转入口）、第三方厂商登录 SDK 封装，以及公开 npm 发布。

## 3. 登录密码加密（RSA / 国密 SM2）

模板本身**不写死** RSA、SM2 或某种加密信封。敏感字段加密由宿主通过以下两种通用机制接入（也可单选其一，避免对同一字段重复加密）：

1. **请求拦截器方式（推荐）**：在 `env.apiRequestInterceptors` 里检查目标请求 URL，只对请求 `data` 的拷贝做加密后返回新对象。拦截器在每次发请求时执行，因此失败重试或修改密码后重试总是加密最新原文。国密 SM2 可直接调用独立纯函数包 `@maxid-open/vamis-crypto` 的 `sm2Encrypt`；RSA 可用浏览器原生 Web Crypto。
2. **`invoke` 动作 handler 方式**：适合需要先调接口换取一次性公钥/nonce 再串行加密的场景。宿主用 `actionHandlers` 注入纯算法函数（禁止字符串代码执行），handler 返回的密文经 `outputVar` 写给后续 `ajax` 使用。私钥绝不放进页面 Schema JSON。

**日志与诊断脱敏**：默认情况下，`onDiagnostic` 回调、诊断 `console.debug` 与动作引擎调试输出都会把 `password` 等敏感键脱敏为 `[已脱敏]`，并对循环引用做安全处理。仅在受控本地排查时才设置 `env.rawDiagnosticDetail: true` 查看原文，切勿在生产开启。

延伸阅读：[企业协议接入](/pro/protocol-integration) · [打开全站示例](/pro/demo) · [返回 Pro 宣传页](/pro)
