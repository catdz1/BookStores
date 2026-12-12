export function normalizeVietnamesePhone(value: string) {
  const normalized = value.trim().replace(/\s+/g, '').replace(/^\+84/, '0')
  return normalized
}

export const VIETNAMESE_PHONE_REGEX = /^0(?:3[2-9]|5[25689]|7[06-9]|8[1-9]|9\d)\d{7}$/

export function isVietnamesePhone(value: string) {
  return VIETNAMESE_PHONE_REGEX.test(normalizeVietnamesePhone(value))
}
