import { describe, expect, test } from 'bun:test'
import {
  toolQueryIcd10,
  LOINC_VITAL_SIGNS,
} from '#/components/screens/byok/tools/doctor-agent-tools'
import { searchIcd10 } from '#/config/icd10-dataset'

describe('Doctor AI Agent Harness & SATUSEHAT Translator (ADR 0002 / Spec)', () => {
  describe('Dynamic ICD-10 Terminology Query (No Hardcoded Codes)', () => {
    test('queries common cold and respiratory symptoms dynamically', () => {
      const results = toolQueryIcd10('batuk pilek flu demam')
      expect(results.length).toBeGreaterThan(0)
      const codes = results.map((r) => r.code)
      // J00, J06.9, or J02.9
      expect(codes.some((c) => c.startsWith('J'))).toBe(true)
    })

    test('queries gastrointestinal symptoms dynamically from colloquial Indonesian', () => {
      const results = toolQueryIcd10('nyeri perut perih mual ulu hati maag')
      expect(results.length).toBeGreaterThan(0)
      const codes = results.map((r) => r.code)
      expect(codes.some((c) => c.startsWith('K') || c.startsWith('A'))).toBe(true)
    })

    test('queries hypertension from layman words like "darah tinggi" or "tensi tinggi"', () => {
      const results = searchIcd10('darah tinggi', 3)
      expect(results.length).toBeGreaterThan(0)
      expect(results[0].code).toBe('I10')
      expect(results[0].nameId.toLowerCase()).toContain('hipertensi')
    })

    test('queries typhoid fever from colloquial word "tipes"', () => {
      const results = searchIcd10('tipes', 3)
      expect(results.length).toBeGreaterThan(0)
      expect(results[0].code).toBe('A01.0')
      expect(results[0].nameId.toLowerCase()).toContain('tifoid')
    })

    test('queries dental complaints like "gigi berlubang"', () => {
      const results = searchIcd10('gigi berlubang', 3)
      expect(results.length).toBeGreaterThan(0)
      expect(results.some((r) => r.code.startsWith('K02'))).toBe(true)
    })
  })

  describe('LOINC Vital Signs Mapping to SATUSEHAT Standards', () => {
    test('maps systolic, diastolic, heart rate, temperature, and respiration rate to valid LOINC codes', () => {
      expect(LOINC_VITAL_SIGNS.systolic.code).toBe('8480-6')
      expect(LOINC_VITAL_SIGNS.diastolic.code).toBe('8462-4')
      expect(LOINC_VITAL_SIGNS.heartRate.code).toBe('8867-4')
      expect(LOINC_VITAL_SIGNS.temperature.code).toBe('8310-5')
      expect(LOINC_VITAL_SIGNS.respiratoryRate.code).toBe('9279-1')
    })
  })
})
