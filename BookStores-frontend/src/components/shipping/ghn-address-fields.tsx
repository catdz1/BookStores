import { useQuery } from '@tanstack/react-query'
import { shippingApi, type GhnLocation } from '../../features/api'

export type GhnAddressValue = { province: string; provinceId: number | null; district: string; districtId: number | null; ward: string; wardCode: string | null }

type Props = { value: GhnAddressValue; onChange: (next: Partial<GhnAddressValue>) => void; errors?: Partial<Record<keyof GhnAddressValue, string>>; idPrefix: string }

function locationLabel(location: GhnLocation, level: 'province' | 'district' | 'ward') {
  const primary = level === 'province' ? location.ProvinceName : level === 'district' ? location.DistrictName : location.WardName
  return primary || location.NameExtension?.[0] || 'Địa danh'
}

function SelectField({ id, label, value, onChange, disabled, loading, children, error }: { id: string; label: string; value: string; onChange: (value: string) => void; disabled?: boolean; loading?: boolean; children: React.ReactNode; error?: string }) {
  return <label htmlFor={id} className="block text-xs font-medium text-[#2c221e]">{label}<select id={id} value={value} disabled={disabled || loading} onChange={(event) => onChange(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-[#d6c7b2] bg-[#faf6f0] px-3 text-sm outline-none transition focus:border-[#9a3412] disabled:cursor-not-allowed disabled:opacity-60"><option value="">{loading ? 'Đang tải danh sách…' : `Chọn ${label.toLocaleLowerCase('vi-VN')}`}</option>{children}</select>{error && <span role="alert" className="mt-1 block text-xs text-red-700">{error}</span>}</label>
}

export function GhnAddressFields({ value, onChange, errors, idPrefix }: Props) {
  const provinces = useQuery({ queryKey: ['ghn-locations', 'provinces'], queryFn: shippingApi.provinces, staleTime: 6 * 60 * 60_000 })
  const districts = useQuery({ queryKey: ['ghn-locations', 'districts', value.provinceId], queryFn: () => shippingApi.districts(value.provinceId!), enabled: Boolean(value.provinceId), staleTime: 6 * 60 * 60_000 })
  const wards = useQuery({ queryKey: ['ghn-locations', 'wards', value.districtId], queryFn: () => shippingApi.wards(value.districtId!), enabled: Boolean(value.districtId), staleTime: 6 * 60 * 60_000 })
  return <div className="grid gap-4 sm:grid-cols-2">
    <SelectField id={`${idPrefix}-province`} label="Tỉnh / Thành phố" value={value.provinceId?.toString() ?? ''} loading={provinces.isLoading} onChange={(raw) => {
      const province = provinces.data?.find((item) => item.ProvinceID === Number(raw))
      onChange({ provinceId: province?.ProvinceID ?? null, province: province ? locationLabel(province, 'province') : '', districtId: null, district: '', wardCode: null, ward: '' })
    }} error={errors?.province}>
      {(provinces.data ?? []).map((item) => <option key={item.ProvinceID} value={item.ProvinceID}>{locationLabel(item, 'province')}</option>)}
    </SelectField>
    <SelectField id={`${idPrefix}-district`} label="Quận / Huyện" value={value.districtId?.toString() ?? ''} disabled={!value.provinceId} loading={districts.isLoading} onChange={(raw) => {
      const district = districts.data?.find((item) => item.DistrictID === Number(raw))
      onChange({ districtId: district?.DistrictID ?? null, district: district ? locationLabel(district, 'district') : '', wardCode: null, ward: '' })
    }} error={errors?.district}>
      {(districts.data ?? []).map((item) => <option key={item.DistrictID} value={item.DistrictID}>{locationLabel(item, 'district')}</option>)}
    </SelectField>
    <SelectField id={`${idPrefix}-ward`} label="Phường / Xã" value={value.wardCode ?? ''} disabled={!value.districtId} loading={wards.isLoading} onChange={(raw) => {
      const ward = wards.data?.find((item) => item.WardCode === raw)
      onChange({ wardCode: ward?.WardCode ?? null, ward: ward ? locationLabel(ward, 'ward') : '' })
    }} error={errors?.ward}>
      {(wards.data ?? []).map((item) => <option key={item.WardCode} value={item.WardCode}>{locationLabel(item, 'ward')}</option>)}
    </SelectField>
    {((provinces.isError && !provinces.data?.length) || (provinces.data?.length === 0)) && <p className="sm:col-span-2 text-xs text-muted">Danh sách địa giới GHN chưa tải được. Hãy kiểm tra cấu hình GHN_API_TOKEN ở Backend.</p>}
  </div>
}
