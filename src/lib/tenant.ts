import type { SatusehatOrganization } from '#/config/account-seed'

export type TeleconsultationConfig = {
  available: boolean
  platformName?: string
  hours?: string
  officialUrl?: string
  instructions?: string
}

export type TenantInfo = {
  organization: SatusehatOrganization
  name: string
  shortName: string
  subdomain: string
  description: string
  phone: string
  emergencyPhone: string
  address: string
  timeZone: string
  teleconsultation?: TeleconsultationConfig
}

export const TENANTS: Record<SatusehatOrganization, TenantInfo> = {
  A: {
    organization: 'A',
    name: 'SIM RS JUNARABA',
    shortName: 'RS JUNARABA',
    subdomain: 'rs-a',
    description:
      'Rumah Sakit Umum Tipe B dengan Layanan Poliklinik & Rawat Inap Lengkap',
    phone: '+62 812-2710-7395',
    emergencyPhone: '119 / +62 812-9999-119',
    address: 'Jl. Kesehatan Raya No. 1, Jakarta Pusat',
    timeZone: 'Asia/Jakarta',
  },
  B: {
    organization: 'B',
    name: 'SIM RS B',
    shortName: 'RS B Rujukan',
    subdomain: 'rs-b',
    description: 'Rumah Sakit Rujukan Spesialis & Subspesialis',
    phone: '+62 812-2710-7396',
    emergencyPhone: '119 / +62 812-9999-120',
    address: 'Jl. Rujukan Medis No. 2, Jakarta Selatan',
    timeZone: 'Asia/Jakarta',
    teleconsultation: {
      available: true,
      platformName: 'Telemedika RS B Resmi',
      hours: 'Senin - Jumat 08:00 - 15:00 WIB',
      officialUrl: 'https://telemed.rsb.go.id',
      instructions:
        'Pendaftaran telekonsultasi wajib dilakukan via portal resmi paling lambat H-1.',
    },
  },
}

/**
 * Resolves the tenant organization ('A' | 'B') from request host, headers, or query parameters.
 * Designed for full compatibility with Vercel subdomains (e.g. rs-a.vercel.app, rs-b.domain.com, localhost).
 */
export function resolveTenantFromHost(
  hostnameOrUrl?: string | null,
  searchParams?: URLSearchParams | null,
): TenantInfo {
  // 1. Explicit query parameter override (e.g. ?org=A, ?org=B, ?tenant=rs-b)
  if (searchParams) {
    const orgParam =
      searchParams.get('org')?.toUpperCase() ||
      searchParams.get('tenant')?.toUpperCase()
    if (orgParam === 'B' || orgParam === 'RS-B' || orgParam === 'RSB') {
      return TENANTS.B
    }
    if (orgParam === 'A' || orgParam === 'RS-A' || orgParam === 'RSA') {
      return TENANTS.A
    }
  }

  // 2. Parse hostname / host header
  if (hostnameOrUrl) {
    try {
      const cleanHost = hostnameOrUrl.includes('://')
        ? new URL(hostnameOrUrl).hostname.toLowerCase()
        : hostnameOrUrl.split(':')[0].toLowerCase()

      if (
        cleanHost.includes('rs-b') ||
        cleanHost.includes('rsb') ||
        cleanHost.startsWith('b.') ||
        cleanHost.startsWith('rs-b.')
      ) {
        return TENANTS.B
      }

      if (
        cleanHost.includes('rs-a') ||
        cleanHost.includes('rsa') ||
        cleanHost.startsWith('a.') ||
        cleanHost.startsWith('rs-a.')
      ) {
        return TENANTS.A
      }
    } catch {
      // ignore
    }
  }

  // 3. Client-side browser window detection
  if (typeof window !== 'undefined') {
    const browserHost = window.location.hostname.toLowerCase()
    const browserParams = new URLSearchParams(window.location.search)

    const orgParam =
      browserParams.get('org')?.toUpperCase() ||
      browserParams.get('tenant')?.toUpperCase()
    if (orgParam === 'B' || orgParam === 'RS-B') return TENANTS.B
    if (orgParam === 'A' || orgParam === 'RS-A') return TENANTS.A

    if (
      browserHost.includes('rs-b') ||
      browserHost.includes('rsb') ||
      browserHost.startsWith('b.')
    ) {
      return TENANTS.B
    }
    if (
      browserHost.includes('rs-a') ||
      browserHost.includes('rsa') ||
      browserHost.startsWith('a.')
    ) {
      return TENANTS.A
    }
  }

  // Default fallback to RS A
  return TENANTS.A
}
