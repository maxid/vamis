<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  SchemaRenderer,
  createVamisEvent,
  eventEvalData,
  portletDescription,
  portletDivider,
  portletHideHeader,
  portletMountOnEnter,
  portletTabUnmountOnExit,
  portletTabsMode,
  portletToolbarItems,
  resolveClassName,
  resolveIcon,
  resolveInlineStyle,
  runOnEvent,
  tabBody,
  tabDisabled,
  tabIconPosition,
  tabKey,
  tabScope,
  tabTitle,
  tabsFromSource,
  tabsInitialActive,
  tabsUnmountOnExit,
  tabsVisible,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import IconMark from '../IconMark.vue'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { PORTLET_RUNTIME_LOCALES } from './Portlet.locale'

registerComponentRuntimeLocales(PORTLET_RUNTIME_LOCALES)

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
const formApi = useFormApi()
const scope = useScope()

const hideHeader = computed(() => portletHideHeader(props.schema))
const divider = computed(() => portletDivider(props.schema))
const description = computed(() => portletDescription(props.schema, data.value))
const mountOnEnter = computed(() => portletMountOnEnter(props.schema))
const unmountOnExit = computed(() => tabsUnmountOnExit(props.schema))
const mode = computed(() => portletTabsMode(props.schema, data.value))
const allTabs = computed(() => tabsFromSource(props.schema, data.value))
const tabs = computed(() => tabsVisible(allTabs.value, data.value))
const toolbar = computed(() => portletToolbarItems(props.schema.toolbar))
const tabsClass = computed(() => resolveClassName(props.schema.tabsClassName, data.value))
const linksClass = computed(() => resolveClassName(props.schema.linksClassName, data.value))
const contentClass = computed(() => resolveClassName(props.schema.contentClassName, data.value))
const rootStyle = computed(() => resolveInlineStyle(props.schema.style, data.value))

function scopeOf(tab: (typeof tabs.value)[number]) {
  return tabScope(tab, data.value)
}

function extraOf(tab: (typeof tabs.value)[number]) {
  const item = tab.__item
  if (item && typeof item === 'object' && !Array.isArray(item)) return item as Record<string, unknown>
  return undefined
}

function keyOf(tab: (typeof tabs.value)[number], index: number) {
  return tabKey(tab, index, scopeOf(tab))
}

function defaultTabTitle(index: number): string {
  return translateComponentRuntime(env, 'Portlet.defaultTabTitle', { data: { index }, fallback: 'Tab {{index}}' })
}

function titleOf(tab: (typeof tabs.value)[number]) {
  const raw = tabTitle(tab, scopeOf(tab))
  if (raw == null || raw === false) return ''
  return String(raw)
}

function iconOf(tab: (typeof tabs.value)[number]) {
  return resolveIcon(tab.icon, {})
}

function unmountFor(tab: (typeof tabs.value)[number] | undefined) {
  return portletTabUnmountOnExit(tab, unmountOnExit.value)
}

const active = ref('0')
const visited = ref(new Set<string>())
const inited = ref(false)

const activeTab = computed(
  () => tabs.value.find((tab, index) => keyOf(tab, index) === active.value) || tabs.value[0],
)
const tabToolbar = computed(() => portletToolbarItems(activeTab.value?.toolbar))

function seedVisited(next: string) {
  if (!mountOnEnter.value) {
    visited.value = new Set(tabs.value.map((tab, index) => keyOf(tab, index)))
    return
  }
  visited.value = new Set([next])
}

watch(
  () => tabsInitialActive(props.schema, tabs.value, data.value),
  (next) => {
    if (!inited.value) {
      active.value = next
      seedVisited(next)
      inited.value = true
      return
    }
    if (props.schema.activeKey != null && props.schema.activeKey !== '') {
      active.value = next
      seedVisited(next)
    }
  },
  { immediate: true },
)

function showContent(key: string) {
  return visited.value.has(key)
}

async function onSelect(tab: (typeof tabs.value)[number], index: number) {
  const key = keyOf(tab, index)
  if (tabDisabled(tab, scopeOf(tab)) || key === active.value) return
  const payload = { ...data.value, value: key }
  const event = createVamisEvent('change', payload)
  await runOnEvent(props.schema, 'change', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  if (event.prevented) return
  const previous = activeTab.value
  const next = new Set(visited.value)
  if (previous && unmountFor(previous)) {
    next.delete(keyOf(previous, tabs.value.indexOf(previous)))
  }
  if (unmountOnExit.value) next.clear()
  next.add(key)
  active.value = key
  visited.value = next
}
</script>

<template>
  <div
    data-vamis-portlet
    :data-mode="mode"
    :data-header="hideHeader ? 'hidden' : undefined"
    :data-divider="divider ? undefined : 'none'"
    :data-solo="tabs.length <= 1 ? 'true' : undefined"
    :style="rootStyle"
  >
    <div
      class="vamis-tabs"
      :class="[
        `vamis-tabs--${mode}`,
        tabsClass,
        {
          'vamis-portlet__tabs--unactive': tabs.length <= 1,
          'vamis-portlet__tabs--no-divider': !divider,
        },
      ]"
      data-vamis-tabs
    >
      <div
        v-if="!hideHeader"
        class="vamis-tabs__nav"
        :class="{ 'is-toolbar': toolbar.length || tabToolbar.length }"
      >
        <div class="vamis-tabs__links-wrap">
          <div class="vamis-tabs__links" :class="linksClass">
            <div
              v-for="(tab, i) in tabs"
              :key="keyOf(tab, i)"
              class="vamis-tabs__link"
              :class="{
                'is-active': active === keyOf(tab, i),
                'is-disabled': tabDisabled(tab, scopeOf(tab)),
                'is-last': i === tabs.length - 1,
              }"
              @click="onSelect(tab, i)"
            >
              <button
                type="button"
                :data-active="active === keyOf(tab, i) ? 'true' : undefined"
                :disabled="tabDisabled(tab, scopeOf(tab))"
              >
                <IconMark
                  v-if="iconOf(tab).kind !== 'empty' && tabIconPosition(tab) === 'left'"
                  :icon="iconOf(tab)"
                  img-class="vamis-tabs__icon"
                />
                <span class="vamis-tabs__text">
                  <SchemaRenderer
                    v-if="tab.title && typeof tab.title === 'object'"
                    :schema="tab.title"
                    :extra-data="extraOf(tab)"
                  />
                  <template v-else>{{ titleOf(tab) || defaultTabTitle(i + 1) }}</template>
                </span>
                <IconMark
                  v-if="iconOf(tab).kind !== 'empty' && tabIconPosition(tab) === 'right'"
                  :icon="iconOf(tab)"
                  img-class="vamis-tabs__icon"
                />
              </button>
            </div>
            <span v-if="description" data-vamis-portlet-desc class="vamis-portlet__desc">
              {{ description }}
            </span>
            <div
              v-if="toolbar.length || tabToolbar.length"
              data-vamis-portlet-toolbar
              class="vamis-portlet__toolbar"
            >
              <SchemaRenderer v-for="(node, i) in toolbar" :key="'g' + i" :schema="node" />
              <SchemaRenderer v-for="(node, i) in tabToolbar" :key="'t' + i" :schema="node" />
            </div>
          </div>
        </div>
      </div>
      <div class="vamis-tabs__content" :class="contentClass">
        <template v-for="(tab, i) in tabs" :key="keyOf(tab, i)">
          <div
            v-if="showContent(keyOf(tab, i))"
            v-show="active === keyOf(tab, i)"
            class="vamis-tabs__pane"
            :class="{ 'is-active': active === keyOf(tab, i) }"
          >
            <SchemaRenderer
              v-for="(node, j) in tabBody(tab)"
              :key="j"
              :schema="node"
              :extra-data="extraOf(tab)"
            />
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
