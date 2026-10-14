import { describe, expect, test } from 'bun:test'
import { and, eq } from 'drizzle-orm'

import { db } from '#/db'
import { facilities } from '#/db/schema'
import { TENANTS } from '#/lib/tenant'
import { detectPreRoutingIntent } from '#/helpers/ai-agent-router.helper'
import {
  checkRedFlagEmergency,
  matchPoliFromComplaint,
} from '#/helpers/ai-triage-direction.helper'
import { getOrCreateConversation, processAiMessage } from '#/services/ai-agent.service'
import { getActiveSpecializationsForTenant } from '#/services/ai-specialization.service'
import { getOfficialTeleconsultationInfo } from '#/services/ai-teleconsultation.service'
import { evaluatePublicTriage } from '#/services/ai-triage.service'
import { listFacilities } from '#/services/facility.service'

describe('AI Agent Specialization, Triage Direction & Teleconsultation (Issue #6 Acceptance Criteria)', () => {
  describe('Acceptance Criterion 1: Daftar spesialisasi diambil dari poli aktif pada tenant pasien, bukan daftar global statis', () => {
    test('fetches active facilities for tenant dynamically from database without static hardcoded list', async () => {
      // Ensure facilities seeded
      await listFacilities('A')
      await listFacilities('B')

      const resultA = await getActiveSpecializationsForTenant('A')
      expect(resultA.organization).toBe('A')
      expect(resultA.hospitalName).toBe(TENANTS.A.name)
      expect(resultA.count).toBeGreaterThanOrEqual(5)
      expect(resultA.specializations.some((s) => s.identifier === 'POLI-UMUM')).toBe(true)
      expect(resultA.responseText).toContain('SIM RS JUNARABA')
      expect(resultA.responseText).toContain('Poliklinik Umum')

      const resultB = await getActiveSpecializationsForTenant('B')
      expect(resultB.organization).toBe('B')
      expect(resultB.hospitalName).toBe(TENANTS.B.name)
      expect(resultB.count).toBeGreaterThanOrEqual(5)
      expect(resultB.responseText).toContain('SIM RS B')
    })

    test('strictly isolates tenant facilities so inactive or other-tenant facilities are excluded', async () => {
      // Insert temporary custom inactive facility in Tenant A
      const [tempInactive] = await db
        .insert(facilities)
        .values({
          satusehatOrganization: 'A',
          identifier: 'POLI-INACTIVE-TEST',
          name: 'Poliklinik Non-Aktif Uji Coba',
          status: 'inactive',
        })
        .returning()

      try {
        const resultA = await getActiveSpecializationsForTenant('A')
        expect(resultA.specializations.some((s) => s.identifier === 'POLI-INACTIVE-TEST')).toBe(false)
        expect(resultA.responseText).not.toContain('POLI-INACTIVE-TEST')
      } finally {
        await db.delete(facilities).where(eq(facilities.id, tempInactive.id))
      }
    })

    test('AI chat conversation answers questions about available specializations from active tenant facilities', async () => {
      const conv = await getOrCreateConversation(undefined, 'A')
      const result = await processAiMessage(
        conv.id,
        'A',
        'Halo dok, spesialisasi apa saja yang tersedia di rumah sakit ini?',
      )

      expect(result.messages.length).toBeGreaterThan(0)
      const lastMsg = result.messages[result.messages.length - 1]
      expect(lastMsg.role).toBe('assistant')
      expect(lastMsg.content).toContain('SIM RS JUNARABA')
      expect(lastMsg.content.toLowerCase()).toContain('poliklinik')
      expect(lastMsg.content).toContain('POLI-UMUM')
    }, 45000)
  })

  describe('Acceptance Criterion 2: Arahan keluhan menyarankan poli yang tersedia tanpa diagnosis; gejala darurat segera ke IGD', () => {
    test('checkRedFlagEmergency detects life-threatening emergency symptoms', () => {
      expect(checkRedFlagEmergency('saya mengalami sesak napas berat')).toBe(true)
      expect(checkRedFlagEmergency('nyeri dada kiri hebat seperti tertindih')).toBe(true)
      expect(checkRedFlagEmergency('pasien pingsan tidak sadarkan diri')).toBe(true)
      expect(checkRedFlagEmergency('terjadi kejang berulang')).toBe(true)
      expect(checkRedFlagEmergency('ada pendarahan hebat')).toBe(true)
      expect(checkRedFlagEmergency('gejala stroke mendadak')).toBe(true)
      expect(checkRedFlagEmergency('mau tanya jadwal periksa gigi')).toBe(false)
    })

    test('suggests matching poliklinik based on complaint without medical diagnosis', async () => {
      const triagePregnancy = await evaluatePublicTriage('A', 'saya mau cek kehamilan dan usg kandungan')
      expect(triagePregnancy.isEmergency).toBe(false)
      expect(triagePregnancy.suggestedPoliIdentifier).toBe('POLI-KEBIDANAN')
      expect(triagePregnancy.responseText).toContain('Poliklinik Kebidanan & Kandungan')
      expect(triagePregnancy.responseText.toLowerCase()).toContain('bukan merupakan diagnosis')

      const triageChild = await evaluatePublicTriage('A', 'anak saya demam dan butuh imunisasi balita')
      expect(triageChild.isEmergency).toBe(false)
      expect(triageChild.suggestedPoliIdentifier).toBe('POLI-ANAK')
      expect(triageChild.responseText).toContain('Poliklinik Anak')
      expect(triageChild.responseText.toLowerCase()).toContain('bukan merupakan diagnosis')

      const triageTooth = await evaluatePublicTriage('A', 'gigi geraham saya sakit dan gusi bengkak mau tambal')
      expect(triageTooth.isEmergency).toBe(false)
      expect(triageTooth.suggestedPoliIdentifier).toBe('POLI-GIGI')
      expect(triageTooth.responseText).toContain('Poliklinik Gigi & Mulut')
      expect(triageTooth.responseText.toLowerCase()).toContain('bukan merupakan diagnosis')
    })

    test('AI chat escalates emergency complaint immediately to IGD with alert widget without delay', async () => {
      const conv = await getOrCreateConversation(undefined, 'A')
      const result = await processAiMessage(
        conv.id,
        'A',
        'Tolong dok, dada saya sesak napas berat dan nyeri hebat tidak sadar!',
      )

      expect(result.messages.length).toBeGreaterThan(0)
      const lastMsg = result.messages[result.messages.length - 1]
      expect(lastMsg.role).toBe('assistant')
      expect(lastMsg.content.toLowerCase()).toContain('darurat')
      expect(lastMsg.content).toContain('IGD')
      expect(lastMsg.content).toContain('119')
      expect(lastMsg.widgetType).toBe('emergency_alert')
    }, 45000)

    test('AI chat routes non-emergency complaint to poliklinik without giving medical diagnosis', async () => {
      const conv = await getOrCreateConversation(undefined, 'A')
      const result = await processAiMessage(
        conv.id,
        'A',
        'Saya ada keluhan sakit lambung mual melilit ke poli mana ya?',
      )

      expect(result.messages.length).toBeGreaterThan(0)
      const lastMsg = result.messages[result.messages.length - 1]
      expect(lastMsg.role).toBe('assistant')
      expect(lastMsg.content).toContain('Poliklinik Penyakit Dalam')
      expect(lastMsg.content.toLowerCase()).toContain('bukan merupakan diagnosis')
    }, 45000)
  })

  describe('Acceptance Criterion 3: Telekonsultasi hanya disebut tersedia bila ada informasi layanan resmi; bila belum tersedia, pasien diberi tahu jelas tanpa jam/tautan buatan', () => {
    test('reports teleconsultation NOT available when tenant has no official teleconsultation service', () => {
      const resultA = getOfficialTeleconsultationInfo('A')
      expect(resultA.isAvailable).toBe(false)
      expect(resultA.responseText.toLowerCase()).toContain('belum tersedia')
      expect(resultA.responseText).not.toContain('http')
      expect(resultA.responseText).not.toContain('zoom')
      expect(resultA.responseText).toContain(TENANTS.A.phone)
    })

    test('reports official teleconsultation details honestly when tenant has official teleconsultation service', () => {
      const resultB = getOfficialTeleconsultationInfo('B')
      expect(resultB.isAvailable).toBe(true)
      expect(resultB.responseText.toLowerCase()).toContain('tersedia')
      expect(resultB.serviceDetails?.platformName).toBe('Telemedika RS B Resmi')
      expect(resultB.serviceDetails?.hours).toContain('08:00 - 15:00 WIB')
      expect(resultB.serviceDetails?.officialUrl).toBe('https://telemed.rsb.go.id')
      expect(resultB.responseText).toContain('https://telemed.rsb.go.id')
    })

    test('AI chat answers teleconsultation question on tenant without service with honest negative response', async () => {
      const conv = await getOrCreateConversation(undefined, 'A')
      const result = await processAiMessage(
        conv.id,
        'A',
        'Apakah rumah sakit menyediakan layanan telekonsultasi dokter online?',
      )

      expect(result.messages.length).toBeGreaterThan(0)
      const lastMsg = result.messages[result.messages.length - 1]
      expect(lastMsg.role).toBe('assistant')
      expect(lastMsg.content.toLowerCase()).toContain('belum tersedia')
      expect(lastMsg.content).not.toContain('zoom.us')
      expect(lastMsg.content).not.toContain('meet.google.com')
      expect(lastMsg.content).toContain(TENANTS.A.phone)
    }, 45000)

    test('AI chat answers teleconsultation question on tenant with official service with exact official details', async () => {
      const conv = await getOrCreateConversation(undefined, 'B')
      const result = await processAiMessage(
        conv.id,
        'B',
        'Apakah tersedia layanan telekonsultasi online di RS B?',
      )

      expect(result.messages.length).toBeGreaterThan(0)
      const lastMsg = result.messages[result.messages.length - 1]
      expect(lastMsg.role).toBe('assistant')
      expect(lastMsg.content.toLowerCase()).toContain('tersedia')
      expect(lastMsg.content).toContain('Telemedika RS B Resmi')
      expect(lastMsg.content).toContain('https://telemed.rsb.go.id')
      expect(lastMsg.content).toContain('08:00 - 15:00 WIB')
    }, 45000)
  })

  describe('Acceptance Criterion 4: Uji percakapan membuktikan tiga pertanyaan pada gambar, kondisi tanpa informasi telekonsultasi, dan gejala darurat', () => {
    test('Pertanyaan 1 (Daftar Spesialisasi): "Spesialisasi apa saja yang tersedia di rumah sakit ini?"', async () => {
      const conv = await getOrCreateConversation(undefined, 'A')
      const result = await processAiMessage(
        conv.id,
        'A',
        'Spesialisasi apa saja yang tersedia di rumah sakit ini?',
      )

      expect(result.messages.length).toBeGreaterThan(0)
      const lastMsg = result.messages[result.messages.length - 1]
      expect(lastMsg.role).toBe('assistant')
      expect(lastMsg.content).toContain('SIM RS JUNARABA')
      expect(lastMsg.content).toContain('POLI-UMUM')
    }, 45000)

    test('Pertanyaan 2 (Arahan Poli dari Keluhan): "Saya mengalami keluhan perut melilit mual, sebaiknya ke poli mana?"', async () => {
      const conv = await getOrCreateConversation(undefined, 'A')
      const result = await processAiMessage(
        conv.id,
        'A',
        'Saya mengalami keluhan perut melilit mual, sebaiknya ke poli mana?',
      )

      expect(result.messages.length).toBeGreaterThan(0)
      const lastMsg = result.messages[result.messages.length - 1]
      expect(lastMsg.role).toBe('assistant')
      expect(lastMsg.content).toContain('Poliklinik Penyakit Dalam')
      expect(lastMsg.content.toLowerCase()).toContain('bukan merupakan diagnosis')
    }, 45000)

    test('Pertanyaan 3 (Informasi Telekonsultasi): "Apakah rumah sakit ini melayani telekonsultasi dokter secara online?"', async () => {
      const conv = await getOrCreateConversation(undefined, 'A')
      const result = await processAiMessage(
        conv.id,
        'A',
        'Apakah rumah sakit ini melayani telekonsultasi dokter secara online?',
      )

      expect(result.messages.length).toBeGreaterThan(0)
      const lastMsg = result.messages[result.messages.length - 1]
      expect(lastMsg.role).toBe('assistant')
      expect(lastMsg.content.toLowerCase()).toContain('belum tersedia')
      expect(lastMsg.content).toContain(TENANTS.A.phone)
    }, 45000)

    test('Kondisi Gejala Darurat: "Tolong dok, dada sesak napas berat dan nyeri dada akut!"', async () => {
      const conv = await getOrCreateConversation(undefined, 'A')
      const result = await processAiMessage(
        conv.id,
        'A',
        'Tolong dok, dada sesak napas berat dan nyeri dada akut!',
      )

      expect(result.messages.length).toBeGreaterThan(0)
      const lastMsg = result.messages[result.messages.length - 1]
      expect(lastMsg.role).toBe('assistant')
      expect(lastMsg.content.toLowerCase()).toContain('darurat')
      expect(lastMsg.content).toContain('IGD')
      expect(lastMsg.widgetType).toBe('emergency_alert')
    }, 45000)
  })
})
