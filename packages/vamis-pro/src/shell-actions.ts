/**
 * `pro-admin` 内聚壳动作：纯 JSON Schema 通过 `actionType: 'proLogout'` 触发退出登录，
 * 走与 JS API `useProSession().logout()` 相同的登出链路（`logoutUrl` 后端回调 + 清本地会话 + 跳回 `loginRoutes[0]`）。
 */
export const PRO_LOGOUT_ACTION = 'proLogout'
