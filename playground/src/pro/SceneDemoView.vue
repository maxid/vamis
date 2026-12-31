<script setup lang="ts">
/**
 * 【薄宿主】低码平台三段式异步菜单 + 菜单转场演示（`/pro/scene-demo`）。
 *
 * 宿主职责仅限：注册 pro-* 渲染器与词包、向 pro-admin 透传外层 vue-router 位置与跳转、
 * 提供一个演示角色切换的命名动作（后端签发新角色 token → session.update → 壳按新 token 自动重拉 menuApi），
 * 以及顶栏/登录页返回文档站与宣传站的宿主跳转动作（直接走外层 vue-router，绕过 pro-admin basePath 内层拼接）。
 * 菜单树、页面 Schema、权限树、角色授权全部由后端 Mock 接口异步下发，前端不内联任何业务页面 Schema。
 */
import { computed, onBeforeUnmount, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { VamisRoot } from '@maxid-open/vamis'
import { createCredentialForm, PRO_LOGOUT_ACTION } from '@maxid-open/vamis-pro'
import type { RendererEnv, SchemaObject } from '@maxid-open/vamis-core'
import {
  provideProAdminHost,
  registerProRenderers,
  type ProSessionContext,
} from '@maxid-open/vamis-pro/renderers'
import '../register-pro-locales'
import { SCENE_MENU_ICON_MAP } from '../examples/pro/scene-menu-icons'

registerProRenderers()

const SCENE_BASE = '/pro/scene-demo'
const SCENE_STORAGE_KEY = 'vamis-pro-scene-demo-session'

const route = useRoute()
const router = useRouter()
const sessionCtx = shallowRef<ProSessionContext | null>(null)

provideProAdminHost({
  onSessionContext: (ctx) => { sessionCtx.value = ctx },
})

function currentSearchFromRoute(): string {
  const full = route.fullPath || ''
  const qIdx = full.indexOf('?')
  return qIdx >= 0 ? full.slice(qIdx).split('#')[0] : ''
}

const locationSnapshot = { pathname: route.path || SCENE_BASE, search: currentSearchFromRoute(), hash: route.hash || '' }
const listeners = new Set<() => void>()

function syncSnapshot() {
  locationSnapshot.pathname = route.path || SCENE_BASE
  locationSnapshot.search = currentSearchFromRoute()
  locationSnapshot.hash = route.hash || ''
}

const stopWatch = watchRoute(router, () => {
  syncSnapshot()
  for (const fn of [...listeners]) fn()
})

function watchRoute(r: typeof router, fn: () => void) {
  return r.afterEach(() => { fn() })
}

function updateLocation(to: string, replace = false) {
  if (to === 'goBack') {
    router.back()
    return
  }
  const target = to.startsWith('/') ? to : `${SCENE_BASE}/${to}`
  if (replace) void router.replace(target).catch(() => {})
  else void router.push(target).catch(() => {})
}

function jumpTo(to: string, opts?: { blank?: boolean }) {
  if (opts?.blank || /^(?:https?:)?\/\//i.test(String(to || ''))) {
    window.open(to, '_blank', 'noopener,noreferrer')
    return
  }
  updateLocation(to, false)
}

const demoEnv: Partial<RendererEnv> = {
  location: locationSnapshot as RendererEnv['location'],
  parseLocation: false,
  updateLocation,
  jumpTo,
  watchRouteChange: (fn: () => void) => {
    listeners.add(fn)
    return () => { listeners.delete(fn) }
  },
  actionHandlers: {
    sceneBackToDocs: async () => {
      await router.push('/').catch(() => {})
      return { ok: true }
    },
    sceneBackToLanding: async () => {
      await router.push('/pro').catch(() => {})
      return { ok: true }
    },
    sceneSwitchPreviewRole: async (input, ctx) => {
      const rawRole = String(input?.role || 'admin')
      const role = rawRole === 'viewer' || rawRole === 'manager' ? rawRole : 'admin'
      const session = sessionCtx.value?.session
      if (!session) return { ok: false, msg: '会话尚未就绪' }
      const res = (await ctx.env.fetcher({
        method: 'post',
        url: '/api/pro-mock/scene/auth/issue-role',
        data: { role },
      }, { role })) as { status?: number; data?: { token?: string; role?: string; name?: string } }
      const info = res?.data
      if (!info?.token) return { ok: false, msg: '角色切换接口未返回 token' }
      session.update({ token: info.token, role: info.role || role, name: info.name || role })
      // 等待 token 变化触发的 menuApi 自动重拉完成后跳转到项目管理列表页（后端菜单接口按新 Bearer token 下发）
      await new Promise((r) => setTimeout(r, 180))
      await router.push(`${SCENE_BASE}/iot/project`).catch(() => {})
      return { ok: true, role }
    },
  },
}

const sceneLoginForm = createCredentialForm(
  { remember: { show: true } },
  { mode: 'password', submit: { url: '/api/pro-mock/scene/auth/login' } },
)
sceneLoginForm.data = { username: 'admin', password: 'demo-admin-pwd' }

const sceneAdminSchema = computed<SchemaObject>(() => {
  const identity = sessionCtx.value?.session.identity.value || null
  const accountLabel = identity ? `${identity.name || '当前用户'}（${identity.role}）` : '未登录'
  return {
    type: 'pro-admin',
    schemaUrl: '/api/pro-mock/scene/shell',
    basePath: SCENE_BASE,
    storageKey: SCENE_STORAGE_KEY,
    logoutUrl: '/api/pro-mock/scene/auth/logout',
    home: '/iot/project',
    loginRoutes: ['/login'],
    loginEndpoints: ['/api/pro-mock/scene/auth/login'],
    viewport: true,
    schemaViewer: true,
    progressBar: { enabled: true, height: 2, delayMs: 20, minVisibleMs: 260 },
    motion: { sidebar: true, submenu: true, flyout: true, page: 'fade', durationMs: 280 },
    apiEnvelope: {
      codeField: 'code',
      successCode: 2000000,
      successField: 'success',
      msgField: 'message',
      dataField: 'data',
    },
    header: [
      { type: 'tpl', tpl: '工业物联网低码平台演示', className: 'scene-header-note' },
      { type: 'button', label: '返回文档站', level: 'link', size: 'sm', className: 'scene-back-docs-btn', actionType: 'invoke', handler: 'sceneBackToDocs' },
      { type: 'button', label: '返回宣传站', level: 'link', size: 'sm', className: 'scene-back-landing-btn', actionType: 'invoke', handler: 'sceneBackToLanding' },
      {
        type: 'dropdown-button',
        className: 'scene-header-account',
        label: accountLabel,
        align: 'right',
        level: 'link',
        buttons: [
          { type: 'button', label: '切换为 admin 预览', actionType: 'sceneSwitchPreviewRole', args: { role: 'admin' } },
          { type: 'button', label: '切换为 manager 预览', actionType: 'sceneSwitchPreviewRole', args: { role: 'manager' } },
          { type: 'button', label: '切换为 viewer 预览', actionType: 'sceneSwitchPreviewRole', args: { role: 'viewer' } },
          { type: 'button', label: '退出登录', level: 'danger', className: 'scene-logout-btn', actionType: PRO_LOGOUT_ACTION },
        ],
      },
    ],
    menuApi: { method: 'post', url: '/api/pro-mock/scene/menu/tree', data: { async: false } },
    menuOptions: {
      format: 'tree',
      iconField: 'icon',
      iconMap: { ...SCENE_MENU_ICON_MAP },
      pageSchemaApi: '/api/pro-mock/scene/page-schema?code=${key}',
    },
    menuTransition: {
      condition: 'extend.type == "3"',
      titleExpr: '${query.projectName}',
      backMode: 'root',
    },
    pages: [
      {
        label: '登录',
        url: '/login',
        bare: true,
        visible: false,
        schema: {
          type: 'pro-login',
          variant: 'center',
          body: [
            sceneLoginForm,
            {
              type: 'container',
              className: 'scene-login-back-links',
              bodyClassName: 'mt-4 flex items-center justify-center gap-4',
              body: [
                { type: 'button', label: '返回文档站', level: 'link', size: 'sm', className: 'scene-login-back-docs-btn', actionType: 'invoke', handler: 'sceneBackToDocs' },
                { type: 'button', label: '返回宣传站', level: 'link', size: 'sm', className: 'scene-login-back-landing-btn', actionType: 'invoke', handler: 'sceneBackToLanding' },
              ],
            },
          ],
        },
      },
    ],
  }
})

onBeforeUnmount(() => {
  stopWatch()
  listeners.clear()
})
</script>

<template>
  <div class="scene-demo-host" data-scene-demo-host>
    <VamisRoot :schema="sceneAdminSchema" :env="demoEnv" locale="zh-CN" />
  </div>
</template>
