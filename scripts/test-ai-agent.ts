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
  console.log('--- [1/5] TEST KONEKSI LANGSUNG MODEL OPENROUTER ---')
  try {
    const model = getLlmModel()
    const ping = await model.invoke('Halo DeepSeek, tolong perkenalkan diri Anda singkat dalam 1 kalimat sebagai AI SIM RS.')
    console.log(`[LLM Response]: ${ping.content}\n`)
  } catch (err: any) {
    console.warn(`[Peringatan]: LLM Direct Ping info -> ${err.message}\n`)
  }

  // 2. Scenario A: List Poliklinik & Jadwal Dokter (Tool Calling: list_poliklinik_and_doctors)
  console.log('--- [2/5] SKENARIO A: CEK POLIKLINIK & DOKTER (Tool: list_poliklinik_and_doctors) ---')
  const convA = await getOrCreateConversation(undefined, 'A')
  console.log(`[Conversation ID]: ${convA.id}`)
  const promptA = 'Halo dok/asisten, poli apa saja yang buka hari ini dan siapa dokter yang praktek?'
  console.log(`[User]: "${promptA}"`)
  const resA = await processAiMessage(convA.id, 'A', promptA)
  const lastMsgA = resA.messages[resA.messages.length - 1]
  console.log(`[AI Agent Response]:\n${lastMsgA.content}`)
  console.log(`[Widget Emitted]:`, lastMsgA.widgetType ? `${lastMsgA.widgetType} (✓)` : 'none')
  console.log('----------------------------------------------------\n')

  // 3. Scenario B: Booking Antrian Pasien Terdaftar (Tool: check_patient_by_nik & book_poliklinik_appointment)
  console.log('--- [3/5] SKENARIO B: BOOKING ANTRIAN DENGAN NIK (Tool: check_patient_by_nik) ---')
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
  if (lastMsgB.widgetData) {
    console.log(`[Detail Tiket Antrian]:`, JSON.stringify(lastMsgB.widgetData, null, 2))
  }
  console.log('----------------------------------------------------\n')

  // 4. Scenario C: Cek Kamar Rawat Inap & Proteksi Privasi (Tool: check_inpatient_room_status)
  console.log('--- [4/5] SKENARIO C: CEK KAMAR RAWAT INAP (Tool: check_inpatient_room_status) ---')
  const promptC = 'Apakah pasien atas nama Nopal sedang dirawat inap di kamar mana ya?'
  console.log(`[User]: "${promptC}"`)
  const resC = await processAiMessage(convA.id, 'A', promptC)
  const lastMsgC = resC.messages[resC.messages.length - 1]
  console.log(`[AI Agent Response (Verifikasi Privasi)]: \n${lastMsgC.content}`)
  console.log('----------------------------------------------------\n')

  // 5. Scenario D: Deteksi Kondisi Darurat / IGD (Tool: check_emergency_triage)
  console.log('--- [5/5] SKENARIO D: KEGAWATDARURATAN MEDIS (Tool: check_emergency_triage) ---')
  const promptD = 'Tolong dok, dada saya sesak napas berat dan nyeri hebat tidak tertahankan!'
  console.log(`[User]: "${promptD}"`)
  const resD = await processAiMessage(convA.id, 'A', promptD)
  const lastMsgD = resD.messages[resD.messages.length - 1]
  console.log(`[AI Agent Response (Emergency Red Flag)]: \n${lastMsgD.content}`)
  console.log(`[Widget Emitted]:`, lastMsgD.widgetType)
  console.log('====================================================')
  console.log('✅ UJI COBA AI AGENT LANGGRAPH SELESAI!')
  console.log('====================================================')
  process.exit(0)
}

runAiAgentDemo().catch((e) => {
  console.error('Error saat menjalankan demo AI Agent:', e)
  process.exit(1)
})
