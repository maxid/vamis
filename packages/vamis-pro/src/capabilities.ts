export type ProCapabilityStatus = 'supported' | 'planned'

/** 面向文档站宣传页与使用者的能力项；status 必须与真实交付状态一致（由契约测试双向锁定）。 */
export interface ProCapabilityItem {
  id: string
  group: 'architecture' | 'preset' | 'flow' | 'security' | 'delivery'
  label: string
  status: ProCapabilityStatus
  note: string
  /** 若该项直接对应本包根导出的组装函数，列出函数名供契约测试实际调用验证（信息字段）。 */
  presetExports?: readonly string[]
}

/**
 * 「已支持 / 规划中」能力清单单一真源。
 * 消费方（如文档站 PRO 宣传页）应按此数组渲染能力标签，并在能力交付进度变化时同步更新对应 status。
 */
export const PRO_CAPABILITY_MANIFEST: readonly ProCapabilityItem[] = Object.freeze(
  ([
  {
    "id": "pro-source-boundary",
    "group": "architecture",
    "label": "vamis-pro 通用模板层收敛",
    "status": "supported",
    "note": "保留通用布局与资源模式编译器；订单配方与 Mock 已移至文档站示例和测试夹具，包根不导出 Mock",
    "presetExports": [
      "createAdminApp",
      "compileResourcePage"
    ]
  },
  {
    "id": "schema-api-app-routing",
    "group": "architecture",
    "label": "App 多页路由与按需 schemaApi 加载",
    "status": "supported",
    "note": "支持参数与查询分域、远程 Schema 分键缓存与迟到丢弃及 bare 无壳页，路由与离开守卫由 App 单一持有"
  },
  {
    "id": "runtime-only-mount",
    "group": "architecture",
    "label": "VamisRoot / vamis.embed 统一 Schema 挂载",
    "status": "supported",
    "note": "全部预置模板经 JSON 序列化后均为纯 Schema，可在两种入口直接挂载运行；业务 Schema 统一经 Vamis 渲染链解析"
  },
  {
    "id": "pro-schema-types",
    "group": "architecture",
    "label": "Pro Schema Type 渲染器与扩展 API",
    "status": "supported",
    "note": "registerProRenderers 注册 pro-admin / pro-login / pro-page / pro-resource 四个 type，schemaUrl 直接下发纯 JSON，会话与路由守卫内聚在 pro-admin；支持 override / wrap / types、hooks、wrapFetcher、provideProExtensions、useProSession 与 provideProAdminHost"
  },
  {
    "id": "pro-account-policies",
    "group": "security",
    "label": "登录与路由内置策略（改密/记住账号/子路径）",
    "status": "supported",
    "note": "pro-admin / pro-login 内聚 basePath 内外路径换算、mustChangePassword 首登强制改密守卫与 rememberAccount 记住账号（只存账号字段不存密码、不查 DOM），并提供 hooks.mustChangePassword、rememberAccount 存储适配器与 onSessionContext 等 JS 扩展点"
  },
  {
    "id": "sdk-pro-renderers-bundle",
    "group": "delivery",
    "label": "SDK pro.css 与 pro-renderers.js 纯 HTML 接入",
    "status": "supported",
    "note": "纯 HTML 引入 pro.css + sdk.js + pro-renderers.js 即可挂载 pro-admin 拉取接口 Schema，共享 sdk.js 同源 Vue 与运行时注册表，无需打包器或 import map"
  },
  {
    "id": "login-shell-variants",
    "group": "preset",
    "label": "三外观统一登录骨架",
    "status": "supported",
    "note": "居中卡片、左右分栏、全屏背景仅外层容器与 token 样式类不同，共享认证面板插槽子树",
    "presetExports": [
      "createLoginShellTemplate"
    ]
  },
  {
    "id": "credential-sms-panel",
    "group": "preset",
    "label": "参数化账号密码与短信登录面板",
    "status": "supported",
    "note": "接口 URL、字段映射、内部字段名、词包、协议勾选开关、发码 URL 与动态倒计时变量全部来自参数",
    "presetExports": [
      "createCredentialSmsPanelTemplate"
    ]
  },
  {
    "id": "multistep-state-panel",
    "group": "preset",
    "label": "多步骤内存状态面板骨架与跨层切步",
    "status": "supported",
    "note": "状态键名、宿主名、初始步骤参数化，visibleOn 组合子面板插槽，可承载二次验证、首登改密与补充确认",
    "presetExports": [
      "createMultiStepPanelTemplate",
      "createStepTransitionAction"
    ]
  },
  {
    "id": "pwd-change-relogin-seq",
    "group": "preset",
    "label": "改密成功登出重登动作序列片段",
    "status": "supported",
    "note": "串行调用登出接口后跳转登录 URL，登出失败容错开关可配，URL 经安全校验",
    "presetExports": [
      "createPasswordChangeLogoutSequence"
    ]
  },
  {
    "id": "social-sso-buttons",
    "group": "preset",
    "label": "社交与 SSO 跳转按钮片段",
    "status": "supported",
    "note": "按 label、icon、url 参数生成标准按钮跳转动作节点，不硬编码厂商域名、不内嵌外部授权页",
    "presetExports": [
      "createSocialSsoButtonFragment"
    ]
  },
  {
    "id": "profile-password-template",
    "group": "preset",
    "label": "个人中心资料与修改密码模板",
    "status": "supported",
    "note": "资料回显与保存字段白名单映射、词包参数化，改密可挂接登出重登序列",
    "presetExports": [
      "createProfilePageTemplate"
    ]
  },
  {
    "id": "exception-result-templates",
    "group": "preset",
    "label": "403/404/500 异常页与结果页模板",
    "status": "supported",
    "note": "三种异常状态码与四种结果状态齐全，文案可覆写，全 token 语义色类配明确文字标题",
    "presetExports": [
      "createExceptionPageTemplate",
      "createResultTemplate"
    ]
  },
  {
    "id": "action-flow-primitives",
    "group": "flow",
    "label": "动作流编排原语 sequence / invoke / outputVar",
    "status": "supported",
    "note": "串行与条件分支组合、三态结局与单次失败收口、实例级命名 handler 调用且不做字符串代码编译"
  },
  {
    "id": "api-interceptors",
    "group": "flow",
    "label": "实例与全局请求响应拦截器",
    "status": "supported",
    "note": "在请求拷贝与声明阶段执行，支持 URL 规范化与注销函数，供宿主实现字段保护或协议适配"
  },
  {
    "id": "protocol-fetcher-api-01",
    "group": "flow",
    "label": "企业协议请求适配 API-01",
    "status": "supported",
    "note": "createProtocolFetcher 支持自定义成功码类型与字段路径、请求头、单飞续期与 HTTP 和内容类型错误分类"
  },
  {
    "id": "identity-cache-isolation-acl-01",
    "group": "flow",
    "label": "身份缓存分区与失效隔离 ACL-01",
    "status": "supported",
    "note": "按应用实例与身份维度分区缓存，切角色或租户时清理缓存与页面数据，迟到响应不覆盖新身份"
  },
  {
    "id": "permission-projection-approve",
    "group": "flow",
    "label": "权限投影与订单审核写 Order.approve",
    "status": "supported",
    "note": "菜单与按钮显隐投影配合后端鉴权、版本乐观锁与失败保留输入；通用增删改写未开放"
  },
  {
    "id": "slider-verify-item",
    "group": "security",
    "label": "通用滑块行为验证值表单项",
    "status": "supported",
    "note": "自研 slider-verify 挑战与验证走标准请求管线、键盘可达与值字段提取；不含第三方厂商滑块脚本"
  },
  {
    "id": "gm-crypto-primitives",
    "group": "security",
    "label": "SM2 / SM3 / SM4 与随机数算法积木",
    "status": "supported",
    "note": "独立纯函数包提供国密算法积木与标准向量对拍，不进入核心包运行时依赖"
  },
  {
    "id": "password-protection-integration",
    "group": "security",
    "label": "密码保护宿主接入与防二次加密",
    "status": "supported",
    "note": "通过请求拦截器或 invoke 命名 handler 组合非对称与国密加密，重试加密最新原文且不二次加密"
  },
  {
    "id": "diagnostic-default-sanitize",
    "group": "security",
    "label": "诊断与调试日志默认脱敏",
    "status": "supported",
    "note": "诊断回调、报告通道与动作调试控制台输出默认脱敏密码、密钥与常见 PII，支持动态注册敏感键"
  },
  {
    "id": "oauth2-vendor-sdk-builtins",
    "group": "security",
    "label": "包内内置 OAuth2/OIDC 协议客户端与第三方厂商 SDK",
    "status": "planned",
    "note": "当前提供跳转按钮片段、多 API 动作链与自研滑块；未内置授权码换证专用客户端或第三方厂商脚本"
  },
  {
    "id": "docs-pro-landing-demo",
    "group": "delivery",
    "label": "文档站 PRO 宣传页与全站示例",
    "status": "supported",
    "note": "文档站已交付 /pro 宣传页、/pro/demo 全站示例与 /api/pro-mock/ 双通道 Mock 分发，并通过 dev 与生产纯静态双模式 Chromium 全旅程验收"
  },
  {
    "id": "npm-public-publish",
    "group": "delivery",
    "label": "公开 npm 发布与仓库外独立安装",
    "status": "planned",
    "note": "相关包当前为私有工作区包，公开发布与外部工程离线安装验收属 Pro-04 范围"
  },
  {
    "id": "pro-02-03-04-roadmap",
    "group": "delivery",
    "label": "Pro-02 模式扩展、Pro-03 多页签协同与 Pro-04 AI 发布评估",
    "status": "planned",
    "note": "包含通用资源增删改写、多业务资源契约、多页签保活与协同编辑、AI 生成交接，均未立项未启动"
  },
  {
    "id": "admin-app-config-entry",
    "group": "architecture",
    "label": "createAdminApp 单一配置入口",
    "status": "supported",
    "note": "createAdminApp 接收一份配置对象；页面用 mode 选择登录方式或资源页。旧两参数调用仍可用，但不启用整屏壳"
  },
  {
    "id": "admin-viewport-shell",
    "group": "architecture",
    "label": "铺满视口的默认后台壳",
    "status": "supported",
    "note": "对象入口输出 logo、顶栏、分组菜单、可折叠侧栏、无壳登录页与 404，并铺满视口。旧两参数调用不启用这套壳"
  },
  {
    "id": "login-route-modes",
    "group": "preset",
    "label": "分路登录入口",
    "status": "supported",
    "note": "密码、短信、SSO、二次验证各走独立路由。variant 只决定外观，滑块只挡当前入口"
  },
  {
    "id": "sdk-operation-models",
    "group": "flow",
    "label": "SDK 操作名与模型绑定",
    "status": "supported",
    "note": "页面写 operation，由 env.operations 分发。同一次请求不能同时带 url。列名仍由页面声明，模型驱动字段属后续资源契约"
  },
  {
    "id": "http-vite-proxy",
    "group": "flow",
    "label": "HTTP 相对路径与开发代理",
    "status": "supported",
    "note": "手写接口继续用相对路径。接入文档给出与 schema 同前缀的 Vite server.proxy。运行时不引入 Vite"
  },
  {
    "id": "admin-session-bootstrap",
    "group": "delivery",
    "label": "会话闭环与可复制起步工程",
    "status": "supported",
    "note": "createAppSession 负责登录写会话、未登录回跳、401 只回登录一次和退出清缓存。起步说明含 Pinia、样式与 mount"
  },
  {
    "id": "enterprise-style-designer",
    "group": "delivery",
    "label": "企业样式设计器",
    "status": "supported",
    "note": "演示站从顶栏打开右侧抽屉，编辑主题包、品牌色、深浅色、密度、圆角、壳布局、品牌落点、页脚显隐和侧栏下部区显隐，写回白名单配置并持久化。组件级 themeCss 仍走编辑器"
  },
  {
    "id": "common-layout-presets",
    "group": "architecture",
    "label": "常用布局封装",
    "status": "supported",
    "note": "应用 layout 支持 side、top、mix；页面 layout 支持列表、表单、详情、工作台、登录等外框。编译结果仍是普通 Schema"
  }
] as ProCapabilityItem[]).map((item) =>
    Object.freeze({
      ...item,
      ...(item.presetExports ? { presetExports: Object.freeze([...item.presetExports]) } : {}),
    }),
  ),
)
