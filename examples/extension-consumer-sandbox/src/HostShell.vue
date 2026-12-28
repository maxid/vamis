<script setup lang="ts">
import { computed, ref, type PropType } from 'vue'
import { VamisRoot, type LocalRendererEntry, type PlainObject, type RendererEnv, type SchemaObject } from '@maxid-open/vamis-core'

const props = defineProps({
  env: { type: Object as PropType<RendererEnv>, required: true },
  pageSchema: { type: Object as PropType<SchemaObject>, required: true },
  renderers: { type: Object as PropType<Record<string, LocalRendererEntry>>, default: undefined },
})

const activeMenu = ref('monitor')
const hostContext = ref<PlainObject>({ role: 'operator', zone: 'A' })

const visiblePageSchema = computed<SchemaObject>(() => {
  const extraButtons: SchemaObject[] = [
    {
      type: 'button',
      label: '仅编辑权限可见',
      className: 'gh-perm-edit-btn',
      visibleOn: "${role === 'operator'}",
    },
    {
      type: 'button',
      label: '仅管理员可见',
      className: 'gh-perm-admin-btn',
      visibleOn: "${role === 'admin'}",
    },
  ]
  return { ...props.pageSchema, body: [...(Array.isArray(props.pageSchema.body) ? props.pageSchema.body : []), ...extraButtons] }
})
</script>

<template>
  <div class="gh-host-shell min-h-screen flex flex-col" data-gh-host-shell>
    <header class="gh-shell-header border-b px-4 py-2" data-gh-shell-header>
      <strong>绿源温室控制台（宿主自有外壳）</strong>
      <span data-gh-shell-tenant>租户：示范一号园</span>
    </header>
    <div class="gh-shell-body flex flex-1">
      <nav class="gh-shell-nav border-r p-3" data-gh-shell-nav>
        <button type="button" :class="{ active: activeMenu === 'monitor' }" data-gh-nav-monitor @click="activeMenu = 'monitor'">环境监测</button>
        <button type="button" :class="{ active: activeMenu === 'assets' }" data-gh-nav-assets @click="activeMenu = 'assets'">设备台账</button>
      </nav>
      <main class="gh-shell-main flex-1 p-3" data-gh-shell-main>
        <p v-if="activeMenu === 'assets'" data-gh-native-view>宿主原生 Vue 设备台账页（不经过 Vamis）</p>
        <VamisRoot
          v-else
          :schema="visiblePageSchema"
          :data="hostContext"
          :env="env"
          :renderers="renderers"
          appearance-scope="local"
        />
      </main>
    </div>
  </div>
</template>
