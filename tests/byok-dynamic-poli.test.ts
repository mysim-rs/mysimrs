import { describe, expect, it } from 'bun:test'

import {
  POLI_OPTIONS,
  getDoctorPoliIdentifier,
  getPoliDisplayName,
  normalizePoliIdentifier,
} from '#/config/poliklinik'
import { Route as ByokDynamicRoute } from '#/routes/byok.$poliId'
import { Route as ByokRootRoute } from '#/routes/byok'
import { Route as DoctorDynamicRoute } from '#/routes/doctor.$poliId'
import { Route as DokterDynamicRoute } from '#/routes/dokter.$poliId'

describe('BYOK Workspace Dynamic Poliklinik & Multi-Poli Routing', () => {
  it('contains all required hospital poliklinik in POLI_OPTIONS', () => {
    const values = POLI_OPTIONS.map((p) => p.value)
    expect(values).toContain('POLI-UMUM')
    expect(values).toContain('POLI-GIGI')
    expect(values).toContain('POLI-ANAK')
    expect(values).toContain('POLI-PENYAKIT-DALAM')
    expect(values).toContain('POLI-KEBIDANAN')
  })

  it('normalizes various casing, aliases, and formats of poliklinik identifiers', () => {
    // Exact match
    expect(normalizePoliIdentifier('POLI-GIGI')).toBe('POLI-GIGI')
    expect(normalizePoliIdentifier('POLI-ANAK')).toBe('POLI-ANAK')
    expect(normalizePoliIdentifier('POLI-PENYAKIT-DALAM')).toBe('POLI-PENYAKIT-DALAM')
    expect(normalizePoliIdentifier('POLI-KEBIDANAN')).toBe('POLI-KEBIDANAN')
    expect(normalizePoliIdentifier('POLI-UMUM')).toBe('POLI-UMUM')

    // Lowercase with prefix
    expect(normalizePoliIdentifier('poli-gigi')).toBe('POLI-GIGI')
    expect(normalizePoliIdentifier('poli-anak')).toBe('POLI-ANAK')
    expect(normalizePoliIdentifier('poli-penyakit-dalam')).toBe('POLI-PENYAKIT-DALAM')
    expect(normalizePoliIdentifier('poli-kebidanan')).toBe('POLI-KEBIDANAN')
    expect(normalizePoliIdentifier('poli-umum')).toBe('POLI-UMUM')

    // Shorthand slug without prefix
    expect(normalizePoliIdentifier('gigi')).toBe('POLI-GIGI')
    expect(normalizePoliIdentifier('anak')).toBe('POLI-ANAK')
    expect(normalizePoliIdentifier('penyakit-dalam')).toBe('POLI-PENYAKIT-DALAM')
    expect(normalizePoliIdentifier('penyakitdalam')).toBe('POLI-PENYAKIT-DALAM')
    expect(normalizePoliIdentifier('kebidanan')).toBe('POLI-KEBIDANAN')
    expect(normalizePoliIdentifier('umum')).toBe('POLI-UMUM')

    // Custom IT Admin facilities
    expect(normalizePoliIdentifier('POLI-MATA-777')).toBe('POLI-MATA-777')
    expect(normalizePoliIdentifier('poli-bedah-01')).toBe('POLI-BEDAH-01')

    // Fallbacks on empty / null
    expect(normalizePoliIdentifier(null)).toBe('POLI-UMUM')
    expect(normalizePoliIdentifier(undefined)).toBe('POLI-UMUM')
    expect(normalizePoliIdentifier('')).toBe('POLI-UMUM')
  })

  it('returns human-friendly display names for poliklinik', () => {
    expect(getPoliDisplayName('POLI-UMUM')).toBe('Poliklinik Umum')
    expect(getPoliDisplayName('POLI-GIGI')).toBe('Poliklinik Gigi')
    expect(getPoliDisplayName('POLI-ANAK')).toBe('Poliklinik Anak')
    expect(getPoliDisplayName('POLI-PENYAKIT-DALAM')).toBe('Poliklinik Penyakit Dalam')
    expect(getPoliDisplayName('POLI-KEBIDANAN')).toBe('Poliklinik Kebidanan')
    expect(getPoliDisplayName('POLI-MATA')).toBe('Poliklinik MATA')
  })

  it('resolves doctor assigned poliklinik from email accounts', () => {
    expect(getDoctorPoliIdentifier('dokter.gigi@rumahsakit.com')).toBe('POLI-GIGI')
    expect(getDoctorPoliIdentifier('dokter.anak@rumahsakit.com')).toBe('POLI-ANAK')
    expect(getDoctorPoliIdentifier('dokter.penyakitdalam@rumahsakit.com')).toBe('POLI-PENYAKIT-DALAM')
    expect(getDoctorPoliIdentifier('dokter.kebidanan@rumahsakit.com')).toBe('POLI-KEBIDANAN')
    expect(getDoctorPoliIdentifier('dokter.umum@rumahsakit.com')).toBe('POLI-UMUM')
    expect(getDoctorPoliIdentifier('admin@rumahsakit.com')).toBeNull()
  })

  it('verifies dynamic route definitions for all poli endpoints', () => {
    // /byok/$poliId
    expect(ByokDynamicRoute).toBeDefined()
    expect(typeof ByokDynamicRoute.options.component).toBe('function')

    // /byok (search param support)
    expect(ByokRootRoute).toBeDefined()
    expect(typeof ByokRootRoute.options.validateSearch).toBe('function')

    // /dokter/$poliId and /doctor/$poliId
    expect(DokterDynamicRoute).toBeDefined()
    expect(typeof DokterDynamicRoute.options.component).toBe('function')
    expect(DoctorDynamicRoute).toBeDefined()
    expect(typeof DoctorDynamicRoute.options.component).toBe('function')
  })
})
