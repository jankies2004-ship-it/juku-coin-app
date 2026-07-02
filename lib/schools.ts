export const SCHOOLS = [
  { value: 'みずほ台', label: 'みずほ台校舎' },
  { value: '水谷', label: '水谷校舎' },
  { value: 'トナリエ', label: 'トナリエ校舎' },
  { value: 'うれし野', label: 'うれし野校舎' },
] as const

export type SchoolValue = (typeof SCHOOLS)[number]['value']

export function getSchoolLabel(value: string): string {
  return SCHOOLS.find(s => s.value === value)?.label ?? `${value}校舎`
}
