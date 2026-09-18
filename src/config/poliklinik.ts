import type { SatusehatOrganization } from './account-seed'

export type PoliklinikInfo = {
  identifier: string
  name: string
  locationId: string
}

export const POLIKLINIK_LIST: Record<SatusehatOrganization, PoliklinikInfo[]> = {
  A: [
    {
      identifier: 'POLI-UMUM',
      name: 'Poliklinik Umum',
      locationId: '520d87ac-e836-4da8-86dc-5172a335177e',
    },
    {
      identifier: 'POLI-GIGI',
      name: 'Poliklinik Gigi',
      locationId: '18956b47-0b4f-4d1e-aa66-a5c792ab8dc1',
    },
    {
      identifier: 'POLI-ANAK',
      name: 'Poliklinik Anak',
      locationId: '56bfe05f-75de-4cb0-afc5-8207d52df1dd',
    },
    {
      identifier: 'POLI-PENYAKIT-DALAM',
      name: 'Poliklinik Penyakit Dalam',
      locationId: '2a1a32ba-2152-4c42-b7ef-80b3060a7138',
    },
    {
      identifier: 'POLI-KEBIDANAN',
      name: 'Poliklinik Kebidanan',
      locationId: 'e02c545c-f4a8-4ecf-a604-77378fdd6415',
    },
  ],
  B: [
    {
      identifier: 'POLI-UMUM',
      name: 'Poliklinik Umum',
      locationId: 'c3496663-e48a-4a94-945d-10a76c1a614d',
    },
    {
      identifier: 'POLI-GIGI',
      name: 'Poliklinik Gigi',
      locationId: 'b8ea42e0-6184-4374-8160-3d25c582896a',
    },
    {
      identifier: 'POLI-ANAK',
      name: 'Poliklinik Anak',
      locationId: '0d529bde-bef7-458b-a2e8-a46d221e69fd',
    },
    {
      identifier: 'POLI-PENYAKIT-DALAM',
      name: 'Poliklinik Penyakit Dalam',
      locationId: '06a84d90-ce20-4314-bf86-94cfd50b5735',
    },
    {
      identifier: 'POLI-KEBIDANAN',
      name: 'Poliklinik Kebidanan',
      locationId: '60c897c1-9063-476d-ad99-60b0cfd05429',
    },
  ],
}

export const POLI_OPTIONS = [
  { value: 'POLI-UMUM', label: 'Poliklinik Umum' },
  { value: 'POLI-GIGI', label: 'Poliklinik Gigi' },
  { value: 'POLI-ANAK', label: 'Poliklinik Anak' },
  { value: 'POLI-PENYAKIT-DALAM', label: 'Poliklinik Penyakit Dalam' },
  { value: 'POLI-KEBIDANAN', label: 'Poliklinik Kebidanan' },
]

export function getPoliklinikList(organization: SatusehatOrganization): PoliklinikInfo[] {
  return POLIKLINIK_LIST[organization] ?? POLIKLINIK_LIST.A
}

export function getPoliklinikByIdentifier(
  identifier: string,
): PoliklinikInfo | undefined
export function getPoliklinikByIdentifier(
  organization: SatusehatOrganization,
  identifier: string,
): PoliklinikInfo | undefined
export function getPoliklinikByIdentifier(
  orgOrIdentifier: SatusehatOrganization | string,
  maybeIdentifier?: string,
): PoliklinikInfo | undefined {
  if (maybeIdentifier !== undefined) {
    const org = orgOrIdentifier as SatusehatOrganization
    return getPoliklinikList(org).find((p) => p.identifier === maybeIdentifier)
  }
  const identifier = orgOrIdentifier
  return (
    getPoliklinikList('A').find((p) => p.identifier === identifier) ??
    getPoliklinikList('B').find((p) => p.identifier === identifier)
  )
}

export function getDoctorPoliIdentifier(email?: string | null): string | null {
  if (!email) return null
  const lower = email.toLowerCase()
  if (lower.includes('dokter.umum')) return 'POLI-UMUM'
  if (lower.includes('dokter.gigi')) return 'POLI-GIGI'
  if (lower.includes('dokter.anak')) return 'POLI-ANAK'
  if (lower.includes('dokter.penyakitdalam')) return 'POLI-PENYAKIT-DALAM'
  if (lower.includes('dokter.kebidanan')) return 'POLI-KEBIDANAN'
  return null
}

