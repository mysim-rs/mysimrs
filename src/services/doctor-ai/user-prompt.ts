/**
 * Format & Builder Prompt User untuk AI Dokter
 *
 * Mengompilasi data rekam medis pasien (anamnesis, tanda vital, alergi, alert apotek/rujukan)
 * bersama instruksi naratif dokter menjadi prompt terstruktur.
 */

export interface DoctorUserPromptOptions {
  encounterId: string
  queueNumber: string
  patientName: string
  patientNik?: string
  patientAge?: string | number
  patientGender?: string
  complaint?: string
  locationName?: string
  doctorName?: string
  vitalSigns?: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
  }
  pastMedicalHistory?: string[]
  pharmacyStatus?: string
  pharmacyIssueMessage?: string
  referralStatus?: string
  referralRejectionReason?: string
  referralTargetHospital?: string
  doctorInput: string
}

export const DOCTOR_USER_PROMPT_TEMPLATE = `=== KONTEKS ENCOUNTER PASIEN AKTIF ===
ID Encounter: {{encounterId}}
Nomor Antrean: {{queueNumber}}
Nama Pasien: {{patientName}}
NIK: {{patientNik}}
Usia / Gender: {{patientAge}} / {{patientGender}}
Poliklinik / Lokasi: {{locationName}}
Dokter Pemeriksa: {{doctorName}}
Keluhan Awal Pendaftaran: {{complaint}}

{{#if pastMedicalHistory}}
Riwayat Kunjungan / Penyakit Terdahulu:
{{pastMedicalHistory}}
{{/if}}

{{#if vitalSigns}}
Tanda Vital Tercatat:
- Tekanan Darah: {{vitalSigns.sistole}}/{{vitalSigns.diastole}} mmHg
- Denyut Nadi: {{vitalSigns.heartRate}} x/mnt
- Suhu Tubuh: {{vitalSigns.temperature}} °C
- Laju Pernapasan: {{vitalSigns.respiratoryRate}} x/mnt
{{/if}}

{{#if pharmacyIssueMessage}}
⚠️ ALERT APOTEK (KENDALA STOK/RESEP):
"{{pharmacyIssueMessage}}"
{{/if}}

{{#if referralRejectionReason}}
❌ ALERT RUJUKAN DITOLAK (DARI {{referralTargetHospital}}):
"{{referralRejectionReason}}"
{{/if}}

=== INPUT / INSTRUKSI DARI DOKTER ===
"{{doctorInput}}"

---
Tugas AI:
1. Pahami instruksi dokter di atas. Terjemahkan frasa klinis / awam menjadi parameter terstruktur SATUSEHAT & SIMRS.
2. Lakukan query ICD-10 dinamis jika dokter menyebutkan dugaan diagnosis atau keluhan spesifik (DILARANG hardcode kode ICD).
3. Siapkan rekomendasi SOAP terstruktur dan panggil tool yang sesuai (resep, rujukan internal/eksternal, rawat inap, selesai, atau revisi).`

/**
 * Membangun user prompt terstruktur yang menyertakan data rekam medis pasien aktif
 * dan instruksi bebas dari dokter.
 */
export function buildDoctorUserPrompt(options: DoctorUserPromptOptions): string {
  const parts: string[] = [
    '=== KONTEKS ENCOUNTER PASIEN AKTIF ===',
    `ID Encounter: ${options.encounterId}`,
    `Nomor Antrean: ${options.queueNumber}`,
    `Nama Pasien: ${options.patientName}`,
    `NIK: ${options.patientNik || '-'}`,
    `Usia / Gender: ${options.patientAge || '-'} / ${options.patientGender || '-'}`,
    `Poliklinik / Lokasi: ${options.locationName || 'Poliklinik Umum'}`,
    `Dokter Pemeriksa: ${options.doctorName || 'Dokter Spesialis/Umum'}`,
    `Keluhan Awal Pendaftaran: ${options.complaint || 'Pemeriksaan poliklinik rutin'}`,
  ]

  if (options.pastMedicalHistory && options.pastMedicalHistory.length > 0) {
    parts.push(
      'Riwayat Kunjungan / Penyakit Terdahulu:',
      ...options.pastMedicalHistory.map((item) => `- ${item}`),
    )
  }

  if (options.vitalSigns) {
    const vs = options.vitalSigns
    const vsList: string[] = []
    if (vs.sistole && vs.diastole) vsList.push(`- Tekanan Darah: ${vs.sistole}/${vs.diastole} mmHg`)
    if (vs.heartRate) vsList.push(`- Denyut Nadi: ${vs.heartRate} x/mnt`)
    if (vs.temperature) vsList.push(`- Suhu Tubuh: ${vs.temperature} °C`)
    if (vs.respiratoryRate) vsList.push(`- Laju Pernapasan: ${vs.respiratoryRate} x/mnt`)
    if (vsList.length > 0) {
      parts.push('Tanda Vital Tercatat:', ...vsList)
    }
  }

  if (options.pharmacyStatus === 'issue' || options.pharmacyIssueMessage) {
    parts.push(
      '⚠️ ALERT APOTEK (KENDALA STOK/RESEP):',
      `"${options.pharmacyIssueMessage || 'Stok obat habis atau konfirmasi dosis dibutuhkan dari dokter.'}"`,
    )
  }

  if (options.referralStatus === 'rejected' || options.referralRejectionReason) {
    parts.push(
      `❌ ALERT RUJUKAN DITOLAK (DARI ${options.referralTargetHospital || 'Faskes Tujuan'}):`,
      `"${options.referralRejectionReason || 'Kapasitas penuh atau dokter spesialis berhalangan.'}"`,
    )
  }

  parts.push(
    '',
    '=== INPUT / INSTRUKSI DARI DOKTER ===',
    `"${options.doctorInput.trim()}"`,
    '',
    '---',
    'Tugas AI:',
    '1. Pahami instruksi dokter di atas. Terjemahkan frasa klinis / awam menjadi parameter terstruktur SATUSEHAT & SIMRS.',
    '2. Lakukan query ICD-10 dinamis jika dokter menyebutkan dugaan diagnosis atau keluhan spesifik (DILARANG hardcode kode ICD).',
    '3. Siapkan rekomendasi SOAP terstruktur dan panggil tool yang sesuai (resep, rujukan internal/eksternal, rawat inap, selesai, atau revisi).',
  )

  return parts.join('\n')
}
