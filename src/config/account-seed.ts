export type AccountRole =
  'dokter' | 'perawat' | 'it' | 'farmasi' | 'administrasi'
export type SatusehatOrganization = 'A' | 'B'

type SatusehatCredentials = {
  organizationId: string
  clientId: string
  clientSecret: string
  authUrl: string
  fhirUrl: string
}

const satusehatEndpoints = {
  sandbox: {
    authUrl: 'https://api-satusehat-stg.dto.kemkes.go.id/oauth2/v1',
    fhirUrl: 'https://api-satusehat-stg.dto.kemkes.go.id/fhir-r4/v1',
  },
  production: {
    authUrl: 'https://api-satusehat.kemkes.go.id/oauth2/v1',
    fhirUrl: 'https://api-satusehat.kemkes.go.id/fhir-r4/v1',
  },
} as const

const requiredEnv = (name: string) => {
  const value = process.env[name]

  if (!value) {
    throw new Error(`${name} is required to seed accounts`)
  }

  return value
}

function getSatusehatEndpoints() {
  const environment = process.env.SSP_ENV ?? 'sandbox'
  const endpoints =
    environment === 'sandbox'
      ? satusehatEndpoints.sandbox
      : environment === 'production'
        ? satusehatEndpoints.production
        : (() => {
            throw new Error(`Unsupported SSP_ENV: ${environment}`)
          })()

  return {
    authUrl: process.env.SSP_AUTH_URL ?? endpoints.authUrl,
    fhirUrl: process.env.SSP_FHIR_URL ?? endpoints.fhirUrl,
  }
}

export function getSatusehatCredentials(
  organization: SatusehatOrganization,
): SatusehatCredentials {
  const prefix = `SSP_ORG_${organization}`
  const endpoints = getSatusehatEndpoints()

  return {
    organizationId: requiredEnv(`${prefix}_ID`),
    clientId: requiredEnv(`${prefix}_CLIENT_ID`),
    clientSecret: requiredEnv(`${prefix}_CLIENT_SECRET`),
    ...endpoints,
  }
}

export const seedAccounts = [
  // RS A - Dokter per Poliklinik
  {
    email: 'dokter.umum@rsa.local',
    name: 'dr. Andi (Poli Umum)',
    role: 'dokter',
    satusehatOrganization: 'A',
  },
  {
    email: 'dokter.gigi@rsa.local',
    name: 'drg. Budi (Poli Gigi)',
    role: 'dokter',
    satusehatOrganization: 'A',
  },
  {
    email: 'dokter.anak@rsa.local',
    name: 'dr. Citra, Sp.A (Poli Anak)',
    role: 'dokter',
    satusehatOrganization: 'A',
  },
  {
    email: 'dokter.penyakitdalam@rsa.local',
    name: 'dr. Dimas, Sp.PD (Poli Penyakit Dalam)',
    role: 'dokter',
    satusehatOrganization: 'A',
  },
  {
    email: 'dokter.kebidanan@rsa.local',
    name: 'dr. Eka, Sp.OG (Poli Kebidanan)',
    role: 'dokter',
    satusehatOrganization: 'A',
  },
  {
    email: 'dokter@rsa.local',
    name: 'Dokter RS A',
    role: 'dokter',
    satusehatOrganization: 'A',
  },
  // RS A - Perawat per Bangsal
  {
    email: 'perawat.vip@rsa.local',
    name: 'Perawat Ruang VIP (RS A)',
    role: 'perawat',
    satusehatOrganization: 'A',
  },
  {
    email: 'perawat.mawar@rsa.local',
    name: 'Perawat Bangsal Mawar (RS A)',
    role: 'perawat',
    satusehatOrganization: 'A',
  },
  {
    email: 'perawat.melati@rsa.local',
    name: 'Perawat Bangsal Melati (RS A)',
    role: 'perawat',
    satusehatOrganization: 'A',
  },
  {
    email: 'perawat.anggrek@rsa.local',
    name: 'Perawat Bangsal Anggrek (RS A)',
    role: 'perawat',
    satusehatOrganization: 'A',
  },
  {
    email: 'perawat@rsa.local',
    name: 'Perawat RS A',
    role: 'perawat',
    satusehatOrganization: 'A',
  },
  {
    email: 'it@rsa.local',
    name: 'Tim IT RS A',
    role: 'it',
    satusehatOrganization: 'A',
  },
  {
    email: 'farmasi@rsa.local',
    name: 'Petugas Farmasi RS A',
    role: 'farmasi',
    satusehatOrganization: 'A',
  },
  {
    email: 'administrasi@rsa.local',
    name: 'Petugas Loket Pendaftaran RS A',
    role: 'administrasi',
    satusehatOrganization: 'A',
  },

  // RS B - Dokter per Poliklinik
  {
    email: 'dokter.umum@rsb.local',
    name: 'dr. Farhan (Poli Umum)',
    role: 'dokter',
    satusehatOrganization: 'B',
  },
  {
    email: 'dokter.gigi@rsb.local',
    name: 'drg. Gita (Poli Gigi)',
    role: 'dokter',
    satusehatOrganization: 'B',
  },
  {
    email: 'dokter.anak@rsb.local',
    name: 'dr. Hani, Sp.A (Poli Anak)',
    role: 'dokter',
    satusehatOrganization: 'B',
  },
  {
    email: 'dokter.penyakitdalam@rsb.local',
    name: 'dr. Indra, Sp.PD (Poli Penyakit Dalam)',
    role: 'dokter',
    satusehatOrganization: 'B',
  },
  {
    email: 'dokter.kebidanan@rsb.local',
    name: 'dr. Julia, Sp.OG (Poli Kebidanan)',
    role: 'dokter',
    satusehatOrganization: 'B',
  },
  {
    email: 'dokter@rsb.local',
    name: 'Dokter RS B',
    role: 'dokter',
    satusehatOrganization: 'B',
  },

  // RS B - Perawat per Bangsal
  {
    email: 'perawat.vip@rsb.local',
    name: 'Perawat Ruang VIP (RS B)',
    role: 'perawat',
    satusehatOrganization: 'B',
  },
  {
    email: 'perawat.mawar@rsb.local',
    name: 'Perawat Bangsal Mawar (RS B)',
    role: 'perawat',
    satusehatOrganization: 'B',
  },
  {
    email: 'perawat.melati@rsb.local',
    name: 'Perawat Bangsal Melati (RS B)',
    role: 'perawat',
    satusehatOrganization: 'B',
  },
  {
    email: 'perawat.anggrek@rsb.local',
    name: 'Perawat Bangsal Anggrek (RS B)',
    role: 'perawat',
    satusehatOrganization: 'B',
  },
  {
    email: 'perawat@rsb.local',
    name: 'Perawat RS B',
    role: 'perawat',
    satusehatOrganization: 'B',
  },
  {
    email: 'it@rsb.local',
    name: 'Tim IT RS B',
    role: 'it',
    satusehatOrganization: 'B',
  },
  {
    email: 'farmasi@rsb.local',
    name: 'Petugas Farmasi RS B',
    role: 'farmasi',
    satusehatOrganization: 'B',
  },
  {
    email: 'administrasi@rsb.local',
    name: 'Petugas Loket Pendaftaran RS B',
    role: 'administrasi',
    satusehatOrganization: 'B',
  },
] as const satisfies ReadonlyArray<{
  email: string
  name: string
  role: AccountRole
  satusehatOrganization: SatusehatOrganization
}>
