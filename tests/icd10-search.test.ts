import { describe, expect, test } from 'bun:test'
import { searchIcd10 } from '@/config/icd10-dataset'

describe('Offline ICD-10 Dataset & Search', () => {
  test('finds ICD-10 item by colloquial Indonesian terms', () => {
    // Search "maag" -> should return Gastritis K29.7
    const maagResults = searchIcd10('maag')
    expect(maagResults.length).toBeGreaterThan(0)
    expect(maagResults[0].code).toBe('K29.7')
    expect(maagResults[0].nameId).toContain('Gastritis')

    // Search "tipes" -> should return Typhoid fever A01.0
    const tipesResults = searchIcd10('tipes')
    expect(tipesResults.length).toBeGreaterThan(0)
    expect(tipesResults[0].code).toBe('A01.0')

    // Search "darah tinggi" -> should return Hipertensi I10
    const tensiResults = searchIcd10('darah tinggi')
    expect(tensiResults.length).toBeGreaterThan(0)
    expect(tensiResults[0].code).toBe('I10')

    // Search "dbd" -> should return A91
    const dbdResults = searchIcd10('dbd')
    expect(dbdResults.length).toBeGreaterThan(0)
    expect(dbdResults[0].code).toBe('A91')

    // Search "kencing manis" -> should return E11.9
    const dmResults = searchIcd10('kencing manis')
    expect(dmResults.length).toBeGreaterThan(0)
    expect(dmResults[0].code).toBe('E11.9')

    // Search "ispa" -> should return J06.9
    const ispaResults = searchIcd10('ispa')
    expect(ispaResults.length).toBeGreaterThan(0)
    expect(ispaResults[0].code).toBe('J06.9')
  })

  test('finds ICD-10 item by exact or partial code', () => {
    const codeResults = searchIcd10('A01')
    expect(codeResults.length).toBeGreaterThan(0)
    expect(codeResults[0].code).toBe('A01.0')

    const k29Results = searchIcd10('K29.7')
    expect(k29Results.length).toBeGreaterThan(0)
    expect(k29Results[0].code).toBe('K29.7')
  })
})

import { calculateAge } from '@/lib/utils'

describe('Patient Age Calculation', () => {
  test('calculates patient age correctly in years', () => {
    const today = new Date()
    const currentYear = today.getFullYear()

    // 25 years ago
    const birth25 = `${currentYear - 25}-01-01`
    expect(calculateAge(birth25)).toContain('Tahun')
    expect(calculateAge(birth25)).toBe('25 Tahun')

    // Invalid or null birth date
    expect(calculateAge(null)).toBe('- Tahun')
    expect(calculateAge(undefined)).toBe('- Tahun')
    expect(calculateAge('invalid-date')).toBe('- Tahun')
  })
})
