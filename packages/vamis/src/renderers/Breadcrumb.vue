<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  actionIconClass,
  actionIconSrc,
  breadcrumbDisplayLabel,
  breadcrumbItems,
  breadcrumbLabelMaxLength,
  breadcrumbSeparator,
  resolveClassName,
  useData,
  useEnv,
  type SchemaObject,
} from '@vamis/core'
import VamisOverlay from '../overlay/VamisOverlay.vue'

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const env = useEnv()
const items = computed(() => breadcrumbItems(props.schema, data.value))
const separator = computed(() => breadcrumbSeparator(props.schema))
const maxLength = computed(() => breadcrumbLabelMaxLength(props.schema))
const separatorClass = computed(() => resolveClassName(props.schema.separatorClassName, data.value))
const itemClass = computed(() => resolveClassName(props.schema.itemClassName, data.value))
const openIndex = ref<number | null>(null)
const dropdownTargets = new Map<number, HTMLElement>()

function setDropdownTarget(index: number, el: unknown) {
  if (el instanceof HTMLElement) dropdownTargets.set(index, el)
  else dropdownTargets.delete(index)
}

function toggleDropdown(index: number) {
  openIndex.value = openIndex.value === index ? null : index
}

function display(item: SchemaObject, i: number) {
  return breadcrumbDisplayLabel(item, i, items.value.length, maxLength.value)
}

function iconSrc(item: SchemaObject) {
  return actionIconSrc(item)
}

function iconClass(item: SchemaObject) {
  return actionIconClass(item)
}

function go(item: SchemaObject) {
  openIndex.value = null
  const href = typeof item.href === 'string' ? item.href : ''
  if (href) env.jumpTo(href)
}
</script>

<template>
  <div data-vamis-breadcrumb class="flex flex-wrap items-center gap-1">
    <template v-for="(item, i) in items" :key="i">
      <span v-if="i" class="px-0.5" :class="separatorClass">{{ separator }}</span>
      <span
        v-if="Array.isArray(item.dropdown) && item.dropdown.length"
        :ref="(el) => setDropdownTarget(i, el)"
        class="relative inline-flex"
      >
        <button
          type="button"
          class="vamis-breadcrumb__item cursor-pointer list-none"
          :class="[itemClass, i === items.length - 1 ? 'is-last' : '']"
          data-vamis-breadcrumb-dropdown
          @click.stop="toggleDropdown(i)"
        >
          <img v-if="iconSrc(item)" :src="iconSrc(item)" alt="" class="mr-1 inline-block h-3.5 w-3.5" />
          <i v-else-if="iconClass(item)" :class="iconClass(item)" class="mr-1" />
          <span :title="display(item, i).title">
            {{ display(item, i).text }}
          </span>
        </button>
        <VamisOverlay
          :show="openIndex === i"
          :target="dropdownTargets.get(i) || null"
          :gap="4"
          layer-class="vamis-overlay--popover"
          @outside="openIndex = null"
        >
          <div class="vamis-breadcrumb__menu min-w-[8rem] rounded-md border p-1 shadow-md">
            <button
              v-for="(drop, di) in item.dropdown"
              :key="di"
              type="button"
              class="vamis-breadcrumb__option block w-full rounded px-2 py-1 text-left"
              @click="go(drop)"
            >
              {{ drop.label }}
            </button>
          </div>
        </VamisOverlay>
      </span>
      <button
        v-else-if="item.href && i !== items.length - 1"
        type="button"
        class="vamis-breadcrumb__item"
        :class="itemClass"
        :title="display(item, i).title"
        @click="go(item)"
      >
        <img v-if="iconSrc(item)" :src="iconSrc(item)" alt="" class="mr-1 inline-block h-3.5 w-3.5" />
        <i v-else-if="iconClass(item)" :class="iconClass(item)" class="mr-1" />
        {{ display(item, i).text }}
      </button>
      <span
        v-else
        :class="[itemClass, 'vamis-breadcrumb__item', i === items.length - 1 ? 'is-last' : '']"
        :title="display(item, i).title"
      >
        <img v-if="iconSrc(item)" :src="iconSrc(item)" alt="" class="mr-1 inline-block h-3.5 w-3.5" />
        <i v-else-if="iconClass(item)" :class="iconClass(item)" class="mr-1" />
        {{ display(item, i).text }}
      </span>
    </template>
  </div>
</template>
