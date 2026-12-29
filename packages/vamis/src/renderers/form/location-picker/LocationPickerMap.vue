<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { VamisIcon } from '@maxid-open/vamis-ui'
import { useEnv } from '@maxid-open/vamis-core'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../../component-runtime-locale'
import { LOCATION_PICKER_RUNTIME_LOCALES } from '../LocationPicker.locale'
import { loadBMap } from './bmap'

export interface LocationPoint {
  address?: string
  lng?: number | string
  lat?: number | string
  city?: string
  zoom?: number
  vendor?: string
}

interface PoiItem {
  title: string
  address: string
  city?: string
  lat: number
  lng: number
}

const props = withDefaults(
  defineProps<{
    ak: string
    value?: LocationPoint | null
    coordinatesType?: string
    onlySelectCurrentLoc?: boolean
    autoSelectCurrentLoc?: boolean
    hideViewControl?: boolean
    showSug?: boolean
    showGeoLoc?: boolean
    mapStyle?: Record<string, string | number>
  }>(),
  { coordinatesType: 'bd09', showSug: true },
)
const emit = defineEmits<{ change: [value: Omit<PoiItem, 'title'>] }>()
const env = useEnv()
registerComponentRuntimeLocales(LOCATION_PICKER_RUNTIME_LOCALES)

function runtimeText(suffix: string, fallback: string): string {
  return translateComponentRuntime(env, `LocationPicker.runtime.${suffix}`, { fallback })
}

const mapEl = ref<HTMLElement | null>(null)
const mapReady = ref(false)
const loading = ref(true)
const errorText = ref('')
const inputValue = ref('')
const suggestions = ref<string[]>([])
const locs = ref<PoiItem[]>([])
const locIndex = ref(-1)

const COORDINATES_GCJ02 = 3
const COORDINATES_BD09 = 5

let disposed = false
let BMapRef: any = null
let map: any = null
let convertor: any = null
let localSearch: any = null
let autocomplete: any = null
let hiddenInput: HTMLInputElement | null = null
let searchTimer: ReturnType<typeof setTimeout> | undefined
let valueSeq = 0

const searchPlaceholder = computed(() => env.translate('MapPicker.searchPlaceholder'))
const mapStyleCss = computed(() => {
  const raw = props.mapStyle || {}
  const out: Record<string, string> = {}
  for (const key of ['width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight']) {
    const value = raw[key]
    if (value !== undefined && value !== null && value !== '') {
      out[key] = typeof value === 'number' ? `${value}px` : String(value)
    }
  }
  return out
})
const displayLocs = computed(() =>
  props.onlySelectCurrentLoc ? locs.value.slice(0, 1) : locs.value,
)

function numericCoord(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === '') return null
  const num = Number(raw)
  return Number.isFinite(num) ? num : null
}

function pointOfValue(value: LocationPoint | null | undefined): any | null {
  if (!value || !BMapRef) return null
  const lng = numericCoord(value.lng)
  const lat = numericCoord(value.lat)
  if (lng == null || lat == null) return null
  return new BMapRef.Point(lng, lat)
}

function convertPoint(point: any, from: number, to: number): Promise<any> {
  return new Promise((resolve, reject) => {
    if (!convertor) {
      reject(new Error('BMap.Convertor unavailable'))
      return
    }
    convertor.translate([point], from, to, (res: any) => {
      if (res?.status === 0 && res.points?.length) {
        resolve(new BMapRef.Point(res.points[0].lng, res.points[0].lat))
      } else {
        reject(new Error('convert failed'))
      }
    })
  })
}

async function displayPointOf(value: LocationPoint | null | undefined): Promise<any | null> {
  const point = pointOfValue(value)
  if (!point) return null
  if (props.coordinatesType === 'gcj02' && convertor) {
    try {
      return await convertPoint(point, COORDINATES_GCJ02, COORDINATES_BD09)
    } catch {
      return point
    }
  }
  return point
}

function clearMarker() {
  if (map) map.clearOverlays()
}

function placeMarker(point: any) {
  if (!map || !BMapRef) return
  clearMarker()
  const marker = new BMapRef.Marker(point)
  map.addOverlay(marker)
}

function emitLocation(loc: PoiItem) {
  if (!BMapRef || disposed) return
  const point = new BMapRef.Point(loc.lng, loc.lat)
  const address = `${loc.address || ''}`.trim() || loc.title || ''
  const finish = (lat: number, lng: number) => {
    if (disposed) return
    emit('change', {
      address,
      lat,
      lng,
      ...(loc.city ? { city: loc.city } : {}),
    })
  }
  if (props.coordinatesType === 'gcj02' && convertor) {
    convertPoint(point, COORDINATES_BD09, COORDINATES_GCJ02).then(
      (converted: any) => finish(converted.lat, converted.lng),
      () => finish(loc.lat, loc.lng),
    )
    return
  }
  finish(loc.lat, loc.lng)
}

function getLocations(point: any, selectCurrentLoc = false) {
  if (!map || !BMapRef) return
  placeMarker(point)
  map.panTo(point)
  const geocoder = new BMapRef.Geocoder()
  geocoder.getLocation(point, (rs: any) => {
    if (disposed || !map) return
    const out: PoiItem[] = [
      {
        title: runtimeText('currentLocation', '当前位置'),
        address: rs?.address || '',
        city: rs?.addressComponents?.city || '',
        lat: rs?.point?.lat ?? point.lat,
        lng: rs?.point?.lng ?? point.lng,
      },
    ]
    if (Array.isArray(rs?.surroundingPois)) {
      for (const item of rs.surroundingPois) {
        if (!item?.point) continue
        out.push({
          title: String(item.title || ''),
          address: String(item.address || ''),
          city: String(item.city || rs?.addressComponents?.city || ''),
          lat: item.point.lat,
          lng: item.point.lng,
        })
      }
    }
    locs.value = out
    locIndex.value = 0
    if (selectCurrentLoc && out[0]) emitLocation(out[0])
  })
}

function onSearchInput(event: Event) {
  inputValue.value = (event.target as HTMLInputElement).value
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    searchTimer = undefined
    runSearch()
  }, 250)
}

function runSearch() {
  if (!autocomplete) return
  const keyword = inputValue.value
  if (!keyword) {
    suggestions.value = []
    return
  }
  try {
    autocomplete.search(keyword)
  } catch {
    suggestions.value = []
  }
}

function onAutocompleteComplete(result: any) {
  if (disposed || !map) return
  const sugs: string[] = []
  const count = result?.getNumPois?.() || 0
  for (let i = 0; i < count; i += 1) {
    const poi = result?.getPoi?.(i)
    if (!poi) continue
    const label = [poi.province, poi.city, poi.district, poi.street, poi.business]
      .filter((part) => part != null && part !== '')
      .join(' ')
    if (label) sugs.push(label)
  }
  suggestions.value = sugs
}

function chooseSuggestion(value: string) {
  inputValue.value = value
  suggestions.value = []
  if (!map || !BMapRef) return
  const currentMap = map
  const search = new BMapRef.LocalSearch(currentMap, {
    onSearchComplete: () => {
      if (disposed) return
      const results = search.getResults?.()
      const poi = results?.getPoi?.(0)
      if (poi?.title) inputValue.value = String(poi.title)
      suggestions.value = []
      if (poi?.point) getLocations(poi.point, true)
    },
  })
  localSearch = search
  try {
    search.search(value)
  } catch {
    // ignore search failures; keep map interactive
  }
}

function chooseLoc(index: number) {
  const loc = locs.value[index]
  if (!loc) return
  locIndex.value = index
  emitLocation(loc)
}

function requestGeolocation(geoControl: any) {
  if (geoControl) {
    try {
      geoControl.location()
      return
    } catch {
      // fall through to browser geolocation
    }
  }
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!BMapRef || disposed) return
        const point = new BMapRef.Point(pos.coords.longitude, pos.coords.latitude)
        getLocations(point, props.autoSelectCurrentLoc === true || props.onlySelectCurrentLoc === true)
      },
      () => {
        // permission denied / unavailable: keep default Beijing center
      },
    )
  }
}

function setupAutocomplete() {
  if (!BMapRef || typeof BMapRef.Autocomplete !== 'function') return
  if (typeof document === 'undefined' || !document.body) return
  hiddenInput = document.createElement('input')
  hiddenInput.className = 'invisible'
  hiddenInput.style.display = 'none'
  document.body.appendChild(hiddenInput)
  try {
    autocomplete = new BMapRef.Autocomplete({
      input: hiddenInput,
      location: map,
      onSearchComplete: onAutocompleteComplete,
    })
  } catch {
    autocomplete = null
  }
}

async function init() {
  try {
    const BMap = await loadBMap(props.ak)
    if (disposed || !mapEl.value) return
    BMapRef = BMap
    map = new BMap.Map(mapEl.value, { enableMapClick: false })
    convertor = typeof BMap.Convertor === 'function' ? new BMap.Convertor() : null
    mapReady.value = true

    let initialDisplay: any | null = null
    if (props.value) {
      initialDisplay = await displayPointOf(props.value)
    }
    const initialPoint = initialDisplay || new BMapRef.Point(116.404, 39.915)
    const zoom = props.value?.zoom || 15
    map.centerAndZoom(initialPoint, zoom)

    if (!props.hideViewControl && typeof BMap.NavigationControl === 'function') {
      try {
        map.addControl(
          new BMap.NavigationControl(
            BMap.BMAP_NAVIGATION_CONTROL_SMALL != null
              ? { type: BMap.BMAP_NAVIGATION_CONTROL_SMALL }
              : undefined,
          ),
        )
      } catch {
        try {
          map.addControl(new BMap.NavigationControl())
        } catch {
          // ignore
        }
      }
    }

    let geoControl: any = null
    if (typeof BMap.GeolocationControl === 'function') {
      try {
        geoControl = new BMap.GeolocationControl()
        geoControl.addEventListener('locationSuccess', (event: any) => {
          if (event?.point) getLocations(event.point, props.autoSelectCurrentLoc === true)
        })
        if (props.showGeoLoc) map.addControl(geoControl)
      } catch {
        geoControl = null
      }
    }

    map.addEventListener('click', (event: any) => {
      if (props.onlySelectCurrentLoc || !event?.point) return
      getLocations(event.point, true)
    })

    if (!props.onlySelectCurrentLoc) setupAutocomplete()

    loading.value = false
    if (props.value && initialDisplay) {
      getLocations(initialDisplay, false)
    } else if (props.onlySelectCurrentLoc || props.autoSelectCurrentLoc) {
      requestGeolocation(geoControl)
    }
  } catch (error) {
    if (disposed) return
    loading.value = false
    mapReady.value = false
    errorText.value = error instanceof Error ? error.message : String(error)
  }
}

watch(
  () => props.value,
  async (next) => {
    if (!map || !mapReady.value) return
    const seq = ++valueSeq
    const display = await displayPointOf(next)
    if (disposed || seq !== valueSeq || !map) return
    if (!display) return
    const zoom = next?.zoom || 15
    map.centerAndZoom(display, zoom)
    placeMarker(display)
  },
  { deep: true },
)

onMounted(() => {
  void init()
})

onBeforeUnmount(() => {
  disposed = true
  if (searchTimer) clearTimeout(searchTimer)
  try {
    localSearch?.clearResults?.()
  } catch {
    // ignore
  }
  try {
    autocomplete?.dispose?.()
  } catch {
    // ignore
  }
  if (hiddenInput?.parentNode) hiddenInput.parentNode.removeChild(hiddenInput)
  hiddenInput = null
  autocomplete = null
  localSearch = null
  try {
    map?.clearOverlays?.()
  } catch {
    // ignore
  }
  map = null
})
</script>

<template>
  <div class="vamis-location-map-picker">
    <div v-if="!onlySelectCurrentLoc && showSug" class="vamis-location-map-picker__search">
      <div class="vamis-location-map-picker__search-box">
        <input
          class="vamis-location-map-picker__search-input"
          :value="inputValue"
          :placeholder="searchPlaceholder"
          @input="onSearchInput"
        />
      </div>
    </div>
    <div
      v-show="!suggestions.length"
      class="vamis-location-map-picker__stage"
    >
      <div
        ref="mapEl"
        class="vamis-location-map-picker__map"
        :style="mapStyleCss"
      />
      <div v-if="loading" class="vamis-location-map-picker__status">
        {{ runtimeText('loading', '地图加载中...') }}
      </div>
      <div v-else-if="errorText" class="vamis-location-map-picker__status is-error">
        {{ runtimeText('loadFailed', '地图加载失败') }}
      </div>
    </div>
    <div v-if="suggestions.length" class="vamis-location-map-picker__sugs">
      <div
        v-for="(item, index) in suggestions"
        :key="`${index}-${item}`"
        class="vamis-location-map-picker__sug"
        role="button"
        tabindex="0"
        @mousedown.prevent="chooseSuggestion(item)"
        @keydown.enter.prevent="chooseSuggestion(item)"
      >{{ item }}</div>
    </div>
    <div
      v-if="showSug && !suggestions.length && displayLocs.length"
      class="vamis-location-map-picker__result"
    >
      <div
        v-for="(item, index) in displayLocs"
        :key="`${index}-${item.lat}-${item.lng}`"
        class="vamis-location-map-picker__item"
        :class="{ 'is-active': locIndex === index }"
        role="button"
        tabindex="0"
        @click="chooseLoc(index)"
        @keydown.enter.prevent="chooseLoc(index)"
      >
        <div class="vamis-location-map-picker__item-title">{{ item.title }}</div>
        <div class="vamis-location-map-picker__item-desc">{{ item.address }}</div>
        <VamisIcon
          v-if="locIndex === index"
          name="success"
          class="vamis-location-map-picker__item-check"
        />
      </div>
    </div>
  </div>
</template>
