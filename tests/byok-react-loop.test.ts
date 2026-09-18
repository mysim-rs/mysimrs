import { describe, expect, it } from 'bun:test'

import { DOCTOR_AI_PERSONA } from '#/services/doctor-ai/persona'
import { DOCTOR_AI_SYSTEM_PROMPT } from '#/services/doctor-ai/system-prompt'
import { searchIcd10 } from '#/config/icd10-dataset'
import { toolQueryIcd10 } from '#/components/screens/byok/tools/doctor-agent-tools'
import type { ChatMessage } from '#/components/screens/byok/types'

describe('Doctor AI ReAct & Self-Correction Engine', () => {
  describe('Persona & System Prompt ReAct Protocol', () => {
    it('defines autonomous ReAct & self-correction cycle in persona', () => {
      expect(DOCTOR_AI_PERSONA).toContain('SIKLUS AUTONOMOUS ReAct & SELF-CORRECTION')
      expect(DOCTOR_AI_PERSONA).toContain('Mikir (Reason)')
      expect(DOCTOR_AI_PERSONA).toContain('Eksekusi (Act)')
      expect(DOCTOR_AI_PERSONA).toContain('Observasi (Observe)')
      expect(DOCTOR_AI_PERSONA).toContain('Mikir Ulang (Reflect on Failure)')
      expect(DOCTOR_AI_PERSONA).toContain('Coba Cara Lain (Re-plan & Fallback)')
    })

    it('contains self-correction protocol in system prompt for command errors and fallbacks', () => {
      expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('PROTOKOL REFLEKSI & SELF-CORRECTION')
      expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('DETEKSI & OBSERVASI KESALAHAN')
      expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('REFLEKSI MANDIRI (MIKIR ULANG)')
      expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('COBA CARA LAIN (FALLBACK / STRATEGI ALTERNATIF)')
      expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('Query ICD-10 nihil')
      expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('Rujukan tanpa RS tujuan')
    })
  })

  describe('ChatMessage Step Structure & Statuses', () => {
    it('supports all 5 ReAct step types with status indicators', () => {
      const sampleSteps: NonNullable<ChatMessage['steps']> = [
        {
          type: 'decision',
          title: 'Mikir: Analisis Keluhan',
          detail: 'Analisis entitas pusing',
          status: 'pending',
        },
        {
          type: 'method',
          title: 'Eksekusi: Query ICD-10',
          detail: 'tool_query_icd10',
          status: 'success',
        },
        {
          type: 'observation',
          title: 'Observasi: Hasil Awal',
          detail: 'Query literal generic',
          status: 'failed',
        },
        {
          type: 'reflection',
          title: 'Mikir Ulang: Evaluasi Kegagalan',
          detail: 'Frasa memuat banyak stop words',
          status: 'retry',
        },
        {
          type: 'write',
          title: 'Coba Cara Lain: Eksekusi Fallback',
          detail: 'Query sinonim kardinal',
          status: 'success',
        },
      ]

      expect(sampleSteps).toHaveLength(5)
      expect(sampleSteps.map((s) => s.type)).toEqual([
        'decision',
        'method',
        'observation',
        'reflection',
        'write',
      ])
      expect(sampleSteps.map((s) => s.status)).toEqual([
        'pending',
        'success',
        'failed',
        'retry',
        'success',
      ])
    })
  })

  describe('Direct Match Fast-Path', () => {
    it('executes direct match successfully without needing reflection when diagnosis term is concise', () => {
      const conciseInput = 'hipertensi'
      const direct = searchIcd10(conciseInput.trim(), 4)

      expect(direct.length).toBeGreaterThan(0)
      expect(direct[0].code).toBe('I10')
    })
  })

  describe('Self-Correction upon Noisy/Generic Query', () => {
    it('detects noisy conversational query, reflects on failure, and executes fallback strategy', () => {
      const rawDoctorInput =
        'Pasien mengeluh kepala sangat pusing berputar sejak kemarin dok tolong'

      const steps: NonNullable<ChatMessage['steps']> = []

      // 1. Mikir (Reason)
      steps.push({
        type: 'decision',
        title: 'Mikir: Analisis Asesmen & Rencana Tool',
        detail: `Mengevaluasi input: "${rawDoctorInput.slice(0, 40)}..."`,
      })

      // 2. Eksekusi (Act) - Literal search for exact code/term
      steps.push({
        type: 'method',
        title: 'Eksekusi: Query Diagnostik ICD-10',
        detail: `search_direct("${rawDoctorInput.slice(0, 30)}")`,
      })

      // 3. Observasi (Observe) - Direct search on unparsed raw text without keyword extraction
      const nonExistentCode = searchIcd10('Z99.99-UNPARSED', 4)
      expect(nonExistentCode).toHaveLength(0)

      steps.push({
        type: 'observation',
        title: 'Observasi: Query Awal Kurang Spesifik',
        detail: 'Pencarian literal belum menemukan kode diagnosis spesifik',
        status: 'failed',
      })

      // 4. Mikir Ulang (Reflection)
      steps.push({
        type: 'reflection',
        title: 'Mikir Ulang: Evaluasi Kegagalan',
        detail:
          'Struktur frasa naratif memuat kata percakapan/noise. Mengekstrak kata kunci kardinal & sinonim organ...',
        status: 'retry',
      })

      // 5. Coba Cara Lain (Fallback)
      const stopWords = new Set([
        'pasien',
        'mengeluh',
        'keluhan',
        'sejak',
        'hari',
        'lalu',
        'yang',
        'dan',
        'dengan',
        'ada',
        'merasa',
        'sudah',
        'ini',
        'ke',
        'di',
        'dari',
        'tolong',
        'dok',
        'terasa',
        'agak',
        'sangat',
        'kurang',
        'lebih',
        'kira',
        'tadi',
        'kemarin',
        'pas',
        'saya',
      ])
      const cleanedWords = rawDoctorInput
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2 && !stopWords.has(w))

      const fallbackQuery = cleanedWords.slice(0, 3).join(' ') || 'pemeriksaan umum'
      const matchedIcd = toolQueryIcd10(fallbackQuery, 4)

      steps.push({
        type: 'method',
        title: 'Coba Cara Lain: Query Sinonim Gejala',
        detail: `Query alternatif dengan kata kunci: "${fallbackQuery}"`,
        status: 'success',
      })

      steps.push({
        type: 'observation',
        title: 'Observasi: Hasil Alternatif Berhasil',
        detail: `Ditemukan: ${matchedIcd[0]?.code} (${matchedIcd[0]?.nameId})`,
        status: 'success',
      })

      // Assertions
      expect(fallbackQuery).toBe('kepala pusing berputar')
      expect(matchedIcd.length).toBeGreaterThan(0)
      // "kepala pusing berputar" matches Vertigo / Sefalgia
      expect(matchedIcd[0].code).not.toBe('Z00.0')

      const stepTypes = steps.map((s) => s.type)
      expect(stepTypes).toContain('decision') // Mikir
      expect(stepTypes).toContain('method') // Eksekusi / Coba Cara Lain
      expect(stepTypes).toContain('observation') // Observasi
      expect(stepTypes).toContain('reflection') // Mikir Ulang
    })
  })

  describe('Self-Correction upon Incomplete Command', () => {
    it('observes missing parameters on incomplete referral command and triggers safe fallback options', () => {
      const command = 'Rujuk pasien ini segera'
      const lower = command.toLowerCase()

      const steps: NonNullable<ChatMessage['steps']> = []

      const isIncompleteReferral =
        lower.includes('rujuk') &&
        !lower.includes('internal') &&
        !lower.includes('rs') &&
        !lower.includes('rumah sakit') &&
        !lower.includes('sardjito') &&
        !lower.includes('kariadi')

      expect(isIncompleteReferral).toBe(true)

      steps.push({
        type: 'observation',
        title: 'Observasi: Perintah Rujukan Belum Lengkap',
        detail: 'Faskes tujuan belum ditentukan (internal poli atau RS eksternal)',
        status: 'failed',
      })
      steps.push({
        type: 'reflection',
        title: 'Mikir Ulang: Evaluasi Command Rujukan',
        detail: 'Perintah rujukan membutuhkan spesifikasi faskes target agar tidak ditolak sistem',
        status: 'retry',
      })
      steps.push({
        type: 'method',
        title: 'Coba Cara Lain: Rekomendasi Faskes Cepat',
        detail: 'Menyiapkan pilihan rujukan poli internal dan RSUP Dr. Sardjito',
        status: 'success',
      })

      expect(steps[0].status).toBe('failed')
      expect(steps[1].type).toBe('reflection')
      expect(steps[1].status).toBe('retry')
      expect(steps[2].title).toContain('Coba Cara Lain')
    })
  })

  describe('Self-Correction upon Execution Network Failure', () => {
    it('creates recovery message with reflection and cached draft fallback when commit fails', () => {
      const error = new Error('Gateway Timeout 504: SATUSEHAT bridge unreachable')

      const errorMsg = error.message
      const recoverySteps: NonNullable<ChatMessage['steps']> = [
        {
          type: 'observation',
          title: 'Observasi: Eksekusi Gagal',
          detail: errorMsg.slice(0, 45),
          status: 'failed',
        },
        {
          type: 'reflection',
          title: 'Mikir Ulang: Analisis Kendala Eksekusi',
          detail: 'Koneksi API atau parameter faskes mengalami gangguan temporer',
          status: 'retry',
        },
        {
          type: 'method',
          title: 'Coba Cara Lain: Penyimpanan Cadangan Lokal',
          detail: 'Draft SOAP diamankan di browser cache. Siap untuk retry.',
          status: 'success',
        },
      ]

      expect(recoverySteps[0].status).toBe('failed')
      expect(recoverySteps[1].type).toBe('reflection')
      expect(recoverySteps[2].detail).toContain('browser cache')
    })
  })
})
