import { describe, expect, it } from 'bun:test'

import {
  DOCTOR_AI_PERSONA,
  DOCTOR_AI_SYSTEM_PROMPT,
  DOCTOR_USER_PROMPT_TEMPLATE,
  buildDoctorSystemPrompt,
  buildDoctorUserPrompt,
} from '#/services/doctor-ai/system-prompt'

describe('Doctor AI Agent - System & User Prompt Specifications', () => {
  it('places DOCTOR_AI_PERSONA at the very top of DOCTOR_AI_SYSTEM_PROMPT', () => {
    expect(DOCTOR_AI_SYSTEM_PROMPT.startsWith(DOCTOR_AI_PERSONA)).toBe(true)
  })

  it('verifies clinical persona rules: strictly no lecturing/tutoring doctor and proactive guidance', () => {
    // 1. Prohibits tutoring/lecturing the doctor
    expect(DOCTOR_AI_PERSONA).toContain('DILARANG KERAS MENGGURUI ATAU MENGAJARI DOKTER')
    expect(DOCTOR_AI_PERSONA).toContain('pemegang otoritas klinis tertinggi')
    expect(DOCTOR_AI_PERSONA).toContain('BUKAN dosen kedokteran')

    // 2. Proactive clinical guidance
    expect(DOCTOR_AI_PERSONA).toContain('PROAKTIF MENUNTUN ALUR KONSULTASI')
    expect(DOCTOR_AI_PERSONA).toContain('Tahap 1: Anamnesis / Subjective')
    expect(DOCTOR_AI_PERSONA).toContain('Tahap 2: Pemeriksaan Fisik & Tanda Vital / Objective')
    expect(DOCTOR_AI_PERSONA).toContain('Tahap 3: Asesmen Klinis & Diagnosis / Assessment')
    expect(DOCTOR_AI_PERSONA).toContain('Tahap 4: Terapi & Tindakan / Plan')
    expect(DOCTOR_AI_PERSONA).toContain('Tahap 5: Konfirmasi Eksekusi Terstruktur')

    // 3. Coding agent harness execution paradigm
    expect(DOCTOR_AI_PERSONA).toContain('CODING AGENT HARNESS')
    expect(DOCTOR_AI_PERSONA).toContain('HUMAN-IN-THE-LOOP')
  })

  it('includes SATUSEHAT translation guidelines and dynamic ICD-10 query rule', () => {
    expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('STANDAR TRANSLASI SATUSEHAT (FHIR R4)')
    expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('LOINC "8480-6"') // Systolic
    expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('LOINC "8462-4"') // Diastolic
    expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('LOINC "8867-4"') // Heart rate
    expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('LOINC "8310-5"') // Temperature
    expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('LOINC "9279-1"') // Respiratory rate

    // Strict rule against hardcoding ICD-10
    expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('DILARANG KERAS MENGGUNAKAN KODE ICD-10 HARDCODE')
    expect(DOCTOR_AI_SYSTEM_PROMPT).toContain('tool_query_icd10')
  })

  it('documents all connector tools in system prompt', () => {
    const requiredTools = [
      'tool_query_icd10',
      'tool_kirim_resep_farmasi',
      'tool_rujukan_internal',
      'tool_rujukan_eksternal',
      'tool_kirim_rawat_inap',
      'tool_selesaikan_pasien',
      'tool_revisi_resep',
      'tool_revisi_rujukan',
    ]

    for (const tool of requiredTools) {
      expect(DOCTOR_AI_SYSTEM_PROMPT).toContain(tool)
    }
  })

  it('builds dynamic system prompt with hospital, doctor, and clinic context', () => {
    const prompt = buildDoctorSystemPrompt({
      hospitalName: 'RS Medika Utama',
      doctorName: 'Budi Santoso, Sp.PD',
      poliName: 'Poli Penyakit Dalam',
      currentDate: 'Senin, 19 September 2026',
    })

    expect(prompt.startsWith(DOCTOR_AI_PERSONA)).toBe(true)
    expect(prompt).toContain('RS Medika Utama')
    expect(prompt).toContain('dr. Budi Santoso, Sp.PD')
    expect(prompt).toContain('Poli Penyakit Dalam')
    expect(prompt).toContain('Senin, 19 September 2026')
  })

  it('builds structured user prompt containing encounter data and doctor input', () => {
    const userPrompt = buildDoctorUserPrompt({
      encounterId: 'enc-12345',
      queueNumber: '042',
      patientName: 'Ny. Fatimah',
      patientNik: '3374012345678901',
      patientAge: '45 tahun',
      patientGender: 'Perempuan',
      complaint: 'Nyeri perut ulu hati perih melilit',
      locationName: 'Poli Penyakit Dalam',
      doctorName: 'dr. Budi Santoso, Sp.PD',
      vitalSigns: {
        sistole: 130,
        diastole: 85,
        heartRate: 82,
        temperature: 36.8,
        respiratoryRate: 18,
      },
      pastMedicalHistory: ['Riwayat Gastritis Kronis (2024)', 'Dispepsia'],
      doctorInput: 'Pasien kambuh maag setelah makan pedas, kasih omeprazole dan antasida',
    })

    expect(userPrompt).toContain('ID Encounter: enc-12345')
    expect(userPrompt).toContain('Nomor Antrean: 042')
    expect(userPrompt).toContain('Nama Pasien: Ny. Fatimah')
    expect(userPrompt).toContain('3374012345678901')
    expect(userPrompt).toContain('Tekanan Darah: 130/85 mmHg')
    expect(userPrompt).toContain('Denyut Nadi: 82 x/mnt')
    expect(userPrompt).toContain('Riwayat Gastritis Kronis (2024)')
    expect(userPrompt).toContain('Pasien kambuh maag setelah makan pedas, kasih omeprazole dan antasida')
    expect(userPrompt).toContain('DILARANG hardcode kode ICD')
  })

  it('includes pharmacy issue alert in user prompt when pharmacy reports issue', () => {
    const userPrompt = buildDoctorUserPrompt({
      encounterId: 'enc-pharm-01',
      queueNumber: '015',
      patientName: 'Tn. Hendra',
      pharmacyStatus: 'issue',
      pharmacyIssueMessage: 'Stok Amoxicillin 500mg habis di depo farmasi',
      doctorInput: 'Ganti dengan Cefixime 100mg 2x1',
    })

    expect(userPrompt).toContain('⚠️ ALERT APOTEK (KENDALA STOK/RESEP):')
    expect(userPrompt).toContain('Stok Amoxicillin 500mg habis di depo farmasi')
    expect(userPrompt).toContain('Ganti dengan Cefixime 100mg 2x1')
  })

  it('includes referral rejection alert in user prompt when external hospital rejects', () => {
    const userPrompt = buildDoctorUserPrompt({
      encounterId: 'enc-ref-01',
      queueNumber: '020',
      patientName: 'Ny. Maria',
      referralStatus: 'rejected',
      referralTargetHospital: 'RS B',
      referralRejectionReason: 'Kapasitas bed bedah penuh',
      doctorInput: 'Alihkan rujukan ke RSUP Dr. Sardjito',
    })

    expect(userPrompt).toContain('❌ ALERT RUJUKAN DITOLAK (DARI RS B):')
    expect(userPrompt).toContain('Kapasitas bed bedah penuh')
    expect(userPrompt).toContain('Alihkan rujukan ke RSUP Dr. Sardjito')
  })

  it('supports direct imports from separated function files and barrel index', async () => {
    // 1. Direct persona import
    const { DOCTOR_AI_PERSONA: personaFromDirect } = await import('#/services/doctor-ai/persona')
    expect(personaFromDirect).toBe(DOCTOR_AI_PERSONA)

    // 2. Direct user-prompt import
    const {
      DOCTOR_USER_PROMPT_TEMPLATE: templateFromDirect,
      buildDoctorUserPrompt: builderFromDirect,
    } = await import('#/services/doctor-ai/user-prompt')
    expect(templateFromDirect).toBe(DOCTOR_USER_PROMPT_TEMPLATE)
    expect(typeof builderFromDirect).toBe('function')

    // 3. Barrel export from index
    const barrel = await import('#/services/doctor-ai/index')
    expect(barrel.DOCTOR_AI_PERSONA).toBe(DOCTOR_AI_PERSONA)
    expect(barrel.DOCTOR_AI_SYSTEM_PROMPT).toBe(DOCTOR_AI_SYSTEM_PROMPT)
    expect(barrel.DOCTOR_USER_PROMPT_TEMPLATE).toBe(DOCTOR_USER_PROMPT_TEMPLATE)
    expect(typeof barrel.buildDoctorSystemPrompt).toBe('function')
    expect(typeof barrel.buildDoctorUserPrompt).toBe('function')
  })
})
