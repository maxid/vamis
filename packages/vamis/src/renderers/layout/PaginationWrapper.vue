<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  SchemaRenderer,
  asArray,
  paginationWrapperInputName,
  paginationWrapperItems,
  paginationWrapperLastPage,
  paginationWrapperLocals,
  paginationWrapperOutputName,
  paginationWrapperPagerSchema,
  paginationWrapperPerPage,
  paginationWrapperPosition,
  paginationWrapperSlice,
  useData,
  useEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import Pagination from '../Pagination.vue'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { PAGINATION_WRAPPER_RUNTIME_LOCALES } from './PaginationWrapper.locale'

registerComponentRuntimeLocales(PAGINATION_WRAPPER_RUNTIME_LOCALES)

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const env = useEnv()
const emptyText = computed(() => translateComponentRuntime(env, 'PaginationWrapper.placeholder', { fallback: '请配置内容' }))
const page = ref(1)
const perPage = ref(paginationWrapperPerPage(props.schema))

watch(
  () => paginationWrapperPerPage(props.schema),
  (value) => {
    perPage.value = value
  },
)

const inputName = computed(() => paginationWrapperInputName(props.schema))
const outputName = computed(() => paginationWrapperOutputName(props.schema))
const position = computed(() => paginationWrapperPosition(props.schema))
const body = computed(() => asArray(props.schema.body))
const source = computed(() => paginationWrapperItems(data.value, inputName.value))
const lastPage = computed(() => paginationWrapperLastPage(source.value.length, perPage.value))
const sliced = computed(() => paginationWrapperSlice(source.value, page.value, perPage.value))
const extraData = computed(() =>
  paginationWrapperLocals({
    page: page.value,
    lastPage: lastPage.value,
    outputName: outputName.value,
    items: sliced.value,
  }),
)
const pagerSchema = computed(() =>
  paginationWrapperPagerSchema(props.schema, {
    page: page.value,
    lastPage: lastPage.value,
    perPage: perPage.value,
  }),
)

function onPageChange(next: number, nextPerPage?: number) {
  page.value = next
  if (typeof nextPerPage === 'number' && nextPerPage > 0) perPage.value = nextPerPage
}
</script>

<template>
  <div data-vamis-pagination-wrapper>
    <div v-if="position === 'top'" data-vamis-pagination-wrapper-pager>
      <Pagination :schema="pagerSchema" @page-change="onPageChange" />
    </div>
    <template v-if="body.length">
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" :extra-data="extraData" />
    </template>
    <span v-else>{{ emptyText }}</span>
    <div v-if="position === 'bottom'" data-vamis-pagination-wrapper-pager>
      <Pagination :schema="pagerSchema" @page-change="onPageChange" />
    </div>
  </div>
</template>
