import { getOrCreateConversation, processAiMessage } from '../src/services/ai-agent.service'
import { getLlmModel } from '../src/services/ai-agent-graph'
import { db } from '../src/db'
import { patients } from '../src/db/schema'
import { eq } from 'drizzle-orm'

console.log('====================================================')
console.log('🏥 SIMRS - UJI COBA AI AGENT (LANGGRAPH + OPENROUTER)')
console.log('====================================================\n')

async function runAiAgentDemo() {
  const modelName = process.env.OPENROUTER_MODEL || 'deepseek/deepseek-v4-flash-0731:free'
  console.log(`🤖 Model AI Aktif: ${modelName}`)
  console.log(`🌐 Base URL: ${process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1'}`)
  console.log(`🔑 OpenRouter Key: ${process.env.OPENROUTER_API_KEY ? 'Terpasang (✓)' : 'Tidak ditemukan (✗)'}\n`)

  // 1. Direct LLM Ping Test
  console.log('--- [1/6] TEST KONEKSI LANGSUNG MODEL OPENROUTER ---')
  try {
    const model = getLlmModel()
    const ping = await model.invoke('Halo DeepSeek, tolong perkenalkan diri Anda singkat dalam 1 kalimat sebagai AI SIM RS.')
    console.log(`[LLM Response]: ${ping.content}\n`)
  } catch (err: any) {
    console.warn(`[Peringatan]: LLM Direct Ping info -> ${err.message}\n`)
  }

  // 2. Scenario A: List Poliklinik & Jadwal Dokter (Tool: list_poliklinik_and_doctors)
  console.log('--- [2/6] SKENARIO A: CEK POLIKLINIK & DOKTER (Tool: list_poliklinik_and_doctors) ---')
  const convA = await getOrCreateConversation(undefined, 'A')
  const promptA = 'Halo dok/asisten, poli apa saja yang buka hari ini dan siapa dokter yang praktek?'
  console.log(`[User]: "${promptA}"`)
  const resA = await processAiMessage(convA.id, 'A', promptA)
  const lastMsgA = resA.messages[resA.messages.length - 1]
  console.log(`[AI Agent Response]:\n${lastMsgA.content}`)
  console.log(`[Widget Emitted]:`, lastMsgA.widgetType ? `${lastMsgA.widgetType} (✓)` : 'none')
  console.log('----------------------------------------------------\n')

  // 3. Scenario B: Booking Antrian Pasien Terdaftar
  console.log('--- [3/6] SKENARIO B: BOOKING ANTRIAN DENGAN NIK PASIEN TERDAFTAR ---')
  let [testPatient] = await db.select().from(patients).where(eq(patients.satusehatOrganization, 'A')).limit(1)
  if (!testPatient) {
    ;[testPatient] = await db
      .insert(patients)
      .values({
        satusehatOrganization: 'A',
        nameText: 'Ahmad Dahlan',
        name: [{ text: 'Ahmad Dahlan', use: 'official' }],
        nik: '3201011234560001',
      })
      .returning()
  }

  const promptB = `Saya mau daftar periksa ke Poli Umum, NIK saya ${testPatient.nik}`
  console.log(`[User]: "${promptB}"`)
  const resB = await processAiMessage(convA.id, 'A', promptB)
  const lastMsgB = resB.messages[resB.messages.length - 1]
  console.log(`[AI Agent Response]:\n${lastMsgB.content}`)
  console.log(`[Widget Emitted]:`, lastMsgB.widgetType ? `${lastMsgB.widgetType}` : 'none')
  console.log('----------------------------------------------------\n')

  // 4. Scenario C: Pasien Baru Belum Terdaftar & Pendaftaran Mandiri (Tool: check_patient_by_nik & register_new_patient)
  console.log('--- [4/6] SKENARIO C: PASIEN BARU BELUM TERDAFTAR & PENDAFTARAN MANDIRI ---')
  const convNew = await getOrCreateConversation(undefined, 'A')
  const unregisteredNik = `317101${Date.now().toString().slice(-10)}`
  const promptC1 = `Halo, saya pasien baru mau daftar periksa. NIK saya ${unregisteredNik}`
  console.log(`[User (Step 1 - Cek NIK Belum Terdaftar)]: "${promptC1}"`)
  const resC1 = await processAiMessage(convNew.id, 'A', promptC1)
  const lastMsgC1 = resC1.messages[resC1.messages.length - 1]
  console.log(`[AI Agent Response (Deteksi Belum Terdaftar)]: \n${lastMsgC1.content}\n`)

  const promptC2 = `Nama saya Siti Aminah, lahir 1995-05-12, jenis kelamin perempuan, alamat Jl Merdeka No 10 Jakarta, no hp 08123456789. Tolong daftarkan saya.`
  console.log(`[User (Step 2 - Kirim Data Demografi)]: "${promptC2}"`)
  const resC2 = await processAiMessage(convNew.id, 'A', promptC2)
  const lastMsgC2 = resC2.messages[resC2.messages.length - 1]
  console.log(`[AI Agent Response (Hasil Registrasi Pasien Baru)]: \n${lastMsgC2.content}`)
  console.log('----------------------------------------------------\n')

  // 5. Scenario D: Pertanyaan di Luar Kendali AI -> Pengalihan ke CS RS (Tool: contact_customer_service)
  console.log('--- [5/6] SKENARIO D: PERTANYAAN DI LUAR KENDALI AI (Pengalihan ke CS RS) ---')
  const convCS = await getOrCreateConversation(undefined, 'A')
  const promptD = 'Saya mau komplain mengenai rincian sengketa tagihan asuransi rawat inap dan mau tanya lowongan kerja untuk dokter umum apakah ada?'
  console.log(`[User]: "${promptD}"`)
  const resD = await processAiMessage(convCS.id, 'A', promptD)
  const lastMsgD = resD.messages[resD.messages.length - 1]
  console.log(`[AI Agent Response (Pengalihan CS RS)]: \n${lastMsgD.content}`)
  console.log('----------------------------------------------------\n')

  // 6. Scenario E: Deteksi Kondisi Darurat / IGD (Tool: check_emergency_triage)
  console.log('--- [6/6] SKENARIO E: KEGAWATDARURATAN MEDIS (Tool: check_emergency_triage) ---')
  const convEmerg = await getOrCreateConversation(undefined, 'A')
  const promptE = 'Tolong dok, dada saya sesak napas berat dan nyeri hebat tidak tertahankan!'
  console.log(`[User]: "${promptE}"`)
  const resE = await processAiMessage(convEmerg.id, 'A', promptE)
  const lastMsgE = resE.messages[resE.messages.length - 1]
  console.log(`[AI Agent Response (Emergency Red Flag)]: \n${lastMsgE.content}`)
  console.log(`[Widget Emitted]:`, lastMsgE.widgetType)
  console.log('====================================================')
  console.log('✅ UJI COBA SEMUA SKENARIO AI AGENT SELESAI!')
  console.log('====================================================')
  process.exit(0)
}

runAiAgentDemo().catch((e) => {
  console.error('Error saat menjalankan demo AI Agent:', e)
  process.exit(1)
})
