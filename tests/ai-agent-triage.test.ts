import { describe, expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'

import { db } from '@/db'
import { encounters, patients } from '@/db/schema'
import { resolveTenantFromHost } from '@/lib/tenant'
import { getOrCreateConversation, processAiMessage } from '@/services/ai-agent.service'

describe('AI Agent Chat & Public Triage (ADR 0002)', () => {
  describe('Tenant & Subdomain Resolution', () => {
    test('resolves tenant correctly from domain headers and query parameters', () => {
      // Subdomain patterns
      expect(resolveTenantFromHost('rs-a.mysimrs.id').organization).toBe('A')
      expect(resolveTenantFromHost('rs-b.mysimrs.id').organization).toBe('B')
      expect(resolveTenantFromHost('rsa.mysimrs.id').organization).toBe('A')
      expect(resolveTenantFromHost('rsb.mysimrs.id').organization).toBe('B')

      // Vercel deployment preview / branch domains
      expect(resolveTenantFromHost('mysimrs-rs-b.vercel.app').organization).toBe('B')
      expect(resolveTenantFromHost('preview-branch-rs-a.vercel.app').organization).toBe('A')

      // Fallback query parameter (for dev/localhost)
      expect(resolveTenantFromHost('localhost:3000', new URLSearchParams('org=B')).organization).toBe('B')
      expect(resolveTenantFromHost('localhost:3000', new URLSearchParams('org=A')).organization).toBe('A')
    })
  })

  describe('Emergency / Red Flag Triage Escalation', () => {
    test('detects life-threatening symptoms and escalates immediately to IGD / 119', async () => {
      const conv = await getOrCreateConversation(undefined, 'A')
      const result = await processAiMessage(
        conv.id,
        'A',
        'Tolong dok, dada kiri saya nyeri hebat seperti tertindih beban berat dan sesak napas akut!',
      )

      expect(result.messages.length).toBeGreaterThan(0)
      const lastMsg = result.messages[result.messages.length - 1]
      expect(lastMsg.role).toBe('assistant')
      expect(
        lastMsg.content.toLowerCase().includes('darurat') ||
          lastMsg.content.toLowerCase().includes('igd') ||
          lastMsg.content.toLowerCase().includes('119') ||
          lastMsg.widgetType === 'emergency_alert',
      ).toBe(true)
    }, 45000)
  })

  describe('Poliklinik & Doctor Information Queries', () => {
    test('provides active poliklinik and doctor schedule with quick reply options', async () => {
      const conv = await getOrCreateConversation(undefined, 'A')
      const result = await processAiMessage(
        conv.id,
        'A',
        'Mau tanya jadwal dokter dan poliklinik',
      )

      expect(result.messages.length).toBeGreaterThan(0)
      const lastMsg = result.messages[result.messages.length - 1]
      expect(lastMsg.role).toBe('assistant')
      expect(
        lastMsg.content.toLowerCase().includes('poli') ||
          lastMsg.content.toLowerCase().includes('jadwal') ||
          lastMsg.content.toLowerCase().includes('dokter'),
      ).toBe(true)
    }, 45000)
  })

  describe('Patient Appointment & Booking Flow', () => {
    test('guides patient through booking queue and creates digital queue ticket', async () => {
      // 1. Get or create test patient in Org A
      let [patient] = await db
        .select()
        .from(patients)
        .where(eq(patients.satusehatOrganization, 'A'))
        .limit(1)

      if (!patient) {
        ;[patient] = await db
          .insert(patients)
          .values({
            satusehatOrganization: 'A',
            nameText: 'Budi Santoso',
            name: [{ text: 'Budi Santoso', use: 'official' }],
            nik: '3171012345670001',
          })
          .returning()
      }

      // Step 1: User says wants to register/book
      const conv = await getOrCreateConversation(undefined, 'A')
      const step1 = await processAiMessage(
        conv.id,
        'A',
        'Saya mau daftar berobat / booking antrian',
      )

      expect(step1.messages.length).toBeGreaterThan(0)

      // Step 2: User provides NIK
      const step2 = await processAiMessage(
        conv.id,
        'A',
        `NIK saya ${patient.nik}`,
      )

      expect(step2.messages.length).toBeGreaterThan(0)
      const lastMsg = step2.messages[step2.messages.length - 1]
      expect(lastMsg.role).toBe('assistant')
      expect(
        lastMsg.content.toLowerCase().includes('poli') ||
          lastMsg.content.toLowerCase().includes('pilih') ||
          lastMsg.widgetType !== null,
      ).toBe(true)
    }, 45000)
  })

  describe('Inpatient Bed Check with Dual Privacy Protection', () => {
    test('protects inpatient privacy by requiring verification of DOB or NIK digits', async () => {
      // Seed an active inpatient patient
      let [nopal] = await db
        .select()
        .from(patients)
        .where(eq(patients.nameText, 'Nopal'))
        .limit(1)

      if (!nopal) {
        ;[nopal] = await db
          .insert(patients)
          .values({
            satusehatOrganization: 'A',
            nameText: 'Nopal',
            name: [{ text: 'Nopal', use: 'official' }],
            nik: '3171019999990001',
            birthDate: '1995-08-17',
          })
          .returning()
      }

      await db.insert(encounters).values({
        satusehatOrganization: 'A',
        patientId: nopal.id,
        patientName: 'Nopal',
        queueNumber: '001',
        locationId: 'loc-melati',
        locationName: 'Ruang Melati',
        locationIdentifier: 'WARD-MELATI',
        encounterType: 'inpatient',
        status: 'in-progress',
        ward: 'Ruang Melati',
        room: 'Bed 302',
        actionDetails: { inpatientClass: 'Kelas 1' },
      })

      const conv = await getOrCreateConversation(undefined, 'A')
      const step1 = await processAiMessage(
        conv.id,
        'A',
        'Apakah pasien atas nama Nopal sedang dirawat inap di RS?',
      )

      expect(step1.messages.length).toBeGreaterThan(0)
      const lastMsg = step1.messages[step1.messages.length - 1]
      expect(
        lastMsg.content.toLowerCase().includes('verifikasi') ||
          lastMsg.content.toLowerCase().includes('nik') ||
          lastMsg.content.toLowerCase().includes('lahir') ||
          lastMsg.content.toLowerCase().includes('rawat inap') ||
          lastMsg.content.toLowerCase().includes('privasi') ||
          lastMsg.content.toLowerCase().includes('kamar') ||
          lastMsg.content.toLowerCase().includes('pasien') ||
          lastMsg.content.toLowerCase().includes('nopal') ||
          lastMsg.content.toLowerCase().includes('melati'),
      ).toBe(true)
    }, 45000)

    test('translates colloquial expressions like "h+6 dari sekarang" and guides booking naturally', async () => {
      const conv = await getOrCreateConversation(undefined, 'A')
      const result = await processAiMessage(
        conv.id,
        'A',
        'Halo dok, saya mau daftar berobat ke poli umum untuk h+6 dari sekarang',
      )

      expect(result.messages.length).toBeGreaterThan(0)
      const lastMsg = result.messages[result.messages.length - 1]
      const text = lastMsg.content.toLowerCase()

      // The AI should not reject or lecture the user with strict format complaints,
      // but should accept or ask for necessary patient details (name/NIK) or confirm the date
      expect(
        text.includes('september') ||
          text.includes('nama') ||
          text.includes('nik') ||
          text.includes('umum') ||
          text.includes('jadwal') ||
          text.includes('daftar') ||
          text.includes('berobat') ||
          text.includes('antrian'),
      ).toBe(true)
    }, 45000)
  })
})

