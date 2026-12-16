import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../lib/api'

export type GhnAdminAddress = { province: string; provinceId: number; district: string; districtId: number; ward: string; wardCode: string }
type GhnAdminLocation = { ProvinceID?: number; DistrictID?: number; WardCode?: string; ProvinceName?: string; DistrictName?: string; WardName?: string; NameExtension?: string[] }
function label(item: GhnAdminLocation, type: 'province' | 'district' | 'ward') { return (type === 'province' ? item.ProvinceName : type === 'district' ? item.DistrictName : item.WardName) || item.NameExtension?.[0] || 'Địa danh' }

export function GhnAddressFields({ value, onChange }: { value: GhnAdminAddress; onChange: (value: Partial<GhnAdminAddress>) => void }) {
  const provinces = useQuery({ queryKey: ['ghn-locations', 'provinces'], queryFn: adminApi.provinces, staleTime: 21_600_000 })
  const districts = useQuery({ queryKey: ['ghn-locations', 'districts', value.provinceId], queryFn: () => adminApi.districts(value.provinceId), enabled: value.provinceId > 0, staleTime: 21_600_000 })
  const wards = useQuery({ queryKey: ['ghn-locations', 'wards', value.districtId], queryFn: () => adminApi.wards(value.districtId), enabled: value.districtId > 0, staleTime: 21_600_000 })
  const fieldClass = 'mt-1 block h-10 w-full rounded-xl border border-border bg-white px-2.5 text-xs font-normal outline-none focus:border-amber disabled:opacity-50'
  return <div className="grid grid-cols-2 gap-3">{provinces.data?.source === 'fallback' && <p className="col-span-2 text-[10px] text-amber">GHN address data is using fallback mode; carrier codes are unavailable.</p>}
    <label className="text-[10px] font-semibold">Tỉnh / Thành phố<select value={value.provinceId || ''} disabled={provinces.isLoading} onChange={(event) => { const item = provinces.data?.items.find((location) => location.ProvinceID === Number(event.target.value)); onChange({ provinceId: item?.ProvinceID ?? 0, province: item ? label(item, 'province') : '', districtId: 0, district: '', wardCode: '', ward: '' }) }} className={fieldClass}><option value="">Chọn Tỉnh / Thành phố</option>{(provinces.data?.items ?? []).map((item) => <option key={item.ProvinceID} value={item.ProvinceID}>{label(item, 'province')}</option>)}</select></label>
    <label className="text-[10px] font-semibold">Quận / Huyện<select value={value.districtId || ''} disabled={!value.provinceId || districts.isLoading} onChange={(event) => { const item = districts.data?.items.find((location) => location.DistrictID === Number(event.target.value)); onChange({ districtId: item?.DistrictID ?? 0, district: item ? label(item, 'district') : '', wardCode: '', ward: '' }) }} className={fieldClass}><option value="">Chọn Quận / Huyện</option>{(districts.data?.items ?? []).map((item) => <option key={item.DistrictID} value={item.DistrictID}>{label(item, 'district')}</option>)}</select></label>
    <label className="text-[10px] font-semibold">Phường / Xã<select value={value.wardCode} disabled={!value.districtId || wards.isLoading} onChange={(event) => { const item = wards.data?.items.find((location) => location.WardCode === event.target.value); onChange({ wardCode: item?.WardCode ?? '', ward: item ? label(item, 'ward') : '' }) }} className={fieldClass}><option value="">Chọn Phường / Xã</option>{(wards.data?.items ?? []).map((item) => <option key={item.WardCode} value={item.WardCode}>{label(item, 'ward')}</option>)}</select></label>
    {provinces.data?.items.length === 0 && <p className="col-span-2 text-[10px] text-muted">Cấu hình GHN_API_TOKEN để tải địa giới.</p>}
  </div>
}
