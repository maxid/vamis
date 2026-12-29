import cityDb, { city as cityIndex, district as districtIndex, province as provinceCodes } from '../../../data/cityData'

export interface CityValueState {
  code: number
  province: string
  provinceCode: number
  city: string
  cityCode: number
  district: string
  districtCode: number
  street: string
}

/** Amis CityArea 空值打开弹层时的默认定位（北京东城），只参与初始选中，不写表单值。 */
export const CITY_AREA_DEFAULT_CODE = 110101

export function emptyCityState(): CityValueState {
  return {
    code: 0,
    province: '',
    provinceCode: 0,
    city: '',
    cityCode: 0,
    district: '',
    districtCode: 0,
    street: '',
  }
}

export function cityNameOf(code: number | string): string {
  return (cityDb as Record<string, string>)[String(code)] || ''
}

export function cityProvinceOptions(): Array<{ label: string; value: number }> {
  return provinceCodes.map((code) => ({ label: cityNameOf(code), value: code }))
}

export function cityChildren(provinceCode: number): number[] {
  return provinceCode ? cityIndex[provinceCode] || [] : []
}

export function districtChildren(provinceCode: number, cityCode: number): number[] {
  if (!provinceCode || !cityCode) return []
  const byProvince = districtIndex[provinceCode]
  if (!byProvince || Array.isArray(byProvince)) return []
  return byProvince[cityCode] || []
}

/** 对齐 Amis `InputCity.tsx` 的 `getCityFromCode`：编码 / 对象 / `code,street` 字符串 → 省市区街道。 */
export function getCityFromCode(raw: unknown, delimiter = ','): CityValueState {
  const result = emptyCityState()
  if (!raw) return result
  let code: number | string | undefined
  if (raw && typeof raw === 'object') {
    code = (raw as Record<string, unknown>).code as number | string | undefined
  } else if (typeof raw === 'number') {
    code = raw
  } else if (typeof raw === 'string') {
    const match = raw.match(/(\d{6})/)
    if (match) code = match[1]
  }
  if (code && cityNameOf(code)) {
    const numeric = parseInt(String(code), 10)
    if (Number.isFinite(numeric)) {
      result.code = numeric
      const provinceCode = numeric - (numeric % 10000)
      if (cityNameOf(provinceCode)) {
        result.provinceCode = provinceCode
        result.province = cityNameOf(provinceCode)
      }
      const cityCode = numeric - (numeric % 100)
      if (cityCode !== provinceCode && cityNameOf(cityCode)) {
        result.cityCode = cityCode
        result.city = cityNameOf(cityCode)
      } else if ((cityIndex[provinceCode] || []).includes(numeric)) {
        result.cityCode = numeric
        result.city = cityNameOf(numeric)
      }
      if (numeric % 100) {
        result.district = cityNameOf(numeric)
        result.districtCode = numeric
      }
    }
  }
  if (raw && typeof raw === 'object' && (raw as Record<string, unknown>).street != null) {
    result.street = String((raw as Record<string, unknown>).street)
  } else if (typeof raw === 'string' && raw.includes(delimiter)) {
    result.street = raw.slice(raw.indexOf(delimiter) + delimiter.length)
  }
  return result
}

/** Amis `renderStatic`：省市区街道非空文字按 delimiter 拼接。 */
export function formatCityDisplay(raw: unknown, delimiter = ','): string {
  const state = getCityFromCode(raw, delimiter)
  return [state.province, state.city, state.district, state.street].filter(Boolean).join(delimiter)
}
