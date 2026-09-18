export type WardInfo = {
  id: string
  name: string
  class: string
  code: string
  capacity: number
}

export const WARDS_LIST: WardInfo[] = [
  {
    id: 'VIP 1',
    name: 'Ruang VIP 1',
    class: 'VIP',
    code: 'VIP-01',
    capacity: 1,
  },
  {
    id: 'Bangsal Mawar',
    name: 'Bangsal Mawar (Kelas 1)',
    class: 'Kelas 1',
    code: 'MWR-01',
    capacity: 4,
  },
  {
    id: 'Bangsal Melati',
    name: 'Bangsal Melati (Kelas 2)',
    class: 'Kelas 2',
    code: 'MLT-01',
    capacity: 6,
  },
  {
    id: 'Bangsal Anggrek',
    name: 'Bangsal Anggrek (Kelas 3)',
    class: 'Kelas 3',
    code: 'AGR-01',
    capacity: 8,
  },
]

export function getNurseWard(email?: string | null): string | null {
  if (!email) return null
  const lower = email.toLowerCase()
  if (lower.includes('perawat.vip')) return 'VIP 1'
  if (lower.includes('perawat.mawar')) return 'Bangsal Mawar'
  if (lower.includes('perawat.melati')) return 'Bangsal Melati'
  if (lower.includes('perawat.anggrek')) return 'Bangsal Anggrek'
  return null
}

export function getWardById(id: string): WardInfo | undefined {
  return WARDS_LIST.find((w) => w.id === id || w.name === id)
}
