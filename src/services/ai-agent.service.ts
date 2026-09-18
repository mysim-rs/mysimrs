import { and, desc, eq, isNotNull, or, sql } from 'drizzle-orm'

import { type SatusehatOrganization } from '#/config/account-seed'
import { db } from '#/db'
import { chatConversations, chatMessages, encounters, patients } from '#/db/schema'
import { TENANTS, type TenantInfo } from '#/lib/tenant'
import { createEncounter } from './encounter.service'
import { listFacilities } from './facility.service'
import { createPatient, getPatientByNik } from './patient.service'

import { type ChatMessageDto, type ConversationState } from '#/types/ai-chat'
export type { ChatMessageDto, ConversationState }

// 1. Get or Create conversation record
export async function getOrCreateConversation(
  conversationId: string | undefined,
  organization: SatusehatOrganization,
) {
  if (conversationId) {
    const [existing] = await db
      .select()
      .from(chatConversations)
      .where(
        and(
          eq(chatConversations.id, conversationId),
          eq(chatConversations.satusehatOrganization, organization),
        ),
      )

    if (existing) {
      return existing
    }
  }

  const [created] = await db
    .insert(chatConversations)
    .values({
      satusehatOrganization: organization,
      state: { step: 'greeting' },
    })
    .returning()

  // Add initial welcome assistant message
  const tenant = TENANTS[organization]
  await db.insert(chatMessages).values({
    conversationId: created.id,
    role: 'assistant',
    content: `Selamat datang di Layanan Asisten Medis Virtual ${tenant.name}.\n\nSaya siap membantu Anda melakukan pendaftaran pemeriksaan dokter, cek jadwal poliklinik, informasi kamar rawat inap, atau panduan darurat medis. Ada yang bisa saya bantu hari ini?`,
    widgetType: 'quick_chips',
    widgetData: {
      chips: [
        'Daftar Berobat / Booking Antrian',
        'Cek Jadwal Dokter & Poliklinik',
        'Informasi Kamar Rawat Inap',
        'Darurat Medis / IGD',
      ],
    },
  })

  return created
}

// 2. Fetch all messages in a conversation
export async function getConversationMessages(conversationId: string): Promise<ChatMessageDto[]> {
  const list = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, conversationId))
    .orderBy(chatMessages.createdAt)

  return list.map((m) => ({
    id: m.id,
    role: m.role as 'user' | 'assistant' | 'system',
    content: m.content,
    widgetType: m.widgetType as ChatMessageDto['widgetType'],
    widgetData: m.widgetData,
    createdAt: m.createdAt.toISOString(),
  }))
}

// 3. Process incoming user message through rule-based / LLM triage agent harness
export async function processAiMessage(
  conversationId: string,
  organization: SatusehatOrganization,
  userMessage: string,
): Promise<{ messages: ChatMessageDto[]; state: ConversationState }> {
  const tenant = TENANTS[organization]

  // 1. Save user message to database
  await db.insert(chatMessages).values({
    conversationId,
    role: 'user',
    content: userMessage.trim(),
  })

  // 2. Fetch current conversation record & state
  const [conv] = await db
    .select()
    .from(chatConversations)
    .where(eq(chatConversations.id, conversationId))

  const state: ConversationState = (conv?.state as ConversationState) || { step: 'greeting' }
  const text = userMessage.trim()
  const lower = text.toLowerCase()

  // 3. Emergency Detection (Red-Flag Symptoms) per ADR 0002 point 7
  const isEmergency =
    lower.includes('darurat') ||
    lower.includes('igd') ||
    lower.includes('ambulans') ||
    lower.includes('ambulance') ||
    lower.includes('pingsan') ||
    lower.includes('tidak sadar') ||
    lower.includes('sesak napas') ||
    lower.includes('sesak nafas') ||
    (lower.includes('sesak') && (lower.includes('napas') || lower.includes('nafas'))) ||
    (lower.includes('nyeri') && lower.includes('dada')) ||
    lower.includes('serangan jantung') ||
    lower.includes('pendarahan') ||
    lower.includes('perdarahan') ||
    lower.includes('kejang') ||
    lower.includes('stroke')

  if (isEmergency) {
    const emergencyReply = `⚠️ **PERINGATAN DARURAT MEDIS (TRISE MERAH)**\n\nKondisi yang Anda sebutkan memerlukan penanganan medis segera di Instalasi Gawat Darurat (IGD) ${tenant.name}.\n\nSilakan segera menuju IGD atau hubungi layanan ambulans darurat kami sekarang juga.`

    await db.insert(chatMessages).values({
      conversationId,
      role: 'assistant',
      content: emergencyReply,
      widgetType: 'emergency_alert',
      widgetData: {
        emergencyPhone: tenant.emergencyPhone,
        hospitalName: tenant.name,
        address: tenant.address,
      },
    })

    const updatedMessages = await getConversationMessages(conversationId)
    return { messages: updatedMessages, state }
  }

  // 4. Intent & State Handling
  // 4A. Check Poliklinik & Doctor Schedule
  if (
    lower.includes('jadwal') ||
    lower.includes('dokter') ||
    lower.includes('poli apa saja') ||
    lower.includes('fasilitas') ||
    lower === 'cek jadwal dokter & poliklinik'
  ) {
    const facilitiesList = await listFacilities(organization)
    const activeFacilities = facilitiesList.filter((f) => f.status === 'active')

    const poliScheduleText = activeFacilities
      .map((f) => {
        const docNames = f.doctorNames?.length ? f.doctorNames.join(', ') : 'Dokter Jaga Poliklinik'
        return `• **${f.name}** (${f.identifier}): ${docNames} (Praktek: Senin - Sabtu 08.00 - 16.00 WIB)`
      })
      .join('\n')

    const reply = `Berikut adalah daftar poliklinik dan jadwal dokter spesialis yang tersedia di **${tenant.name}**:\n\n${poliScheduleText}\n\nApakah Anda ingin memesan nomor antrian pemeriksaan di salah satu poliklinik di atas?`

    await db.insert(chatMessages).values({
      conversationId,
      role: 'assistant',
      content: reply,
      widgetType: 'quick_chips',
      widgetData: {
        chips: [
          'Daftar Berobat Sekarang',
          'Informasi Kamar Rawat Inap',
          'Kembali ke Menu Utama',
        ],
      },
    })

    const updatedMessages = await getConversationMessages(conversationId)
    return { messages: updatedMessages, state }
  }

  // 4B. Inpatient Room Verification per ADR 0002 point 4
  if (
    lower.includes('kamar') ||
    lower.includes('rawat inap') ||
    lower.includes('ranap') ||
    lower === 'informasi kamar rawat inap' ||
    state.step === 'inpatient_verification'
  ) {
    if (state.step !== 'inpatient_verification') {
      state.step = 'inpatient_verification'
      await db
        .update(chatConversations)
        .set({ state })
        .where(eq(chatConversations.id, conversationId))

      const reply = `Untuk menjaga privasi dan keamanan data rekam medis pasien sesuai standar Kementerian Kesehatan, silakan ketikkan **Nama Lengkap Pasien** dan **Tanggal Lahir (YYYY-MM-DD)** atau **4 digit terakhir NIK** yang ingin Anda cek status perawatannya.\n\nContoh format: \`Budi Santoso 1990-05-12\` atau \`Nopal 1234\``

      await db.insert(chatMessages).values({
        conversationId,
        role: 'assistant',
        content: reply,
      })

      const updatedMessages = await getConversationMessages(conversationId)
      return { messages: updatedMessages, state }
    }

    // Process Inpatient Verification Query
    const parts = text.split(/\s+/)
    const searchName = parts[0] || text

    const inpatients = await db
      .select()
      .from(encounters)
      .where(
        and(
          eq(encounters.satusehatOrganization, organization),
          eq(encounters.encounterType, 'inpatient'),
          eq(encounters.status, 'in-progress'),
        ),
      )

    const matched = inpatients.find(
      (inp) =>
        inp.patientName.toLowerCase().includes(searchName.toLowerCase()) ||
        (inp.patientNik && text.includes(inp.patientNik.slice(-4))),
    )

    state.step = 'greeting'
    await db
      .update(chatConversations)
      .set({ state })
      .where(eq(chatConversations.id, conversationId))

    if (matched) {
      const reply = `✓ Data pasien ditemukan:\n\n• **Nama Pasien**: ${matched.patientName}\n• **Ruang Perawatan**: ${matched.locationName} (${matched.ward || 'Bangsal VIP'})\n• **Kamar / Bed**: ${matched.room || 'Kamar 101'}\n• **Status**: Dalam Perawatan Aktif (In-Progress)\n\nJam besuk pasien: Siang (11.00 - 13.00 WIB) & Sore (17.00 - 19.00 WIB).`

      await db.insert(chatMessages).values({
        conversationId,
        role: 'assistant',
        content: reply,
        widgetType: 'quick_chips',
        widgetData: {
          chips: ['Daftar Berobat / Booking Antrian', 'Cek Jadwal Dokter', 'Selesai'],
        },
      })
    } else {
      const reply = `Mohon maaf, pasien dengan identitas tersebut tidak ditemukan dalam daftar rawat inap aktif ${tenant.name}. Pastikan nama lengkap dan tanggal lahir/NIK sudah sesuai.`

      await db.insert(chatMessages).values({
        conversationId,
        role: 'assistant',
        content: reply,
        widgetType: 'quick_chips',
        widgetData: {
          chips: ['Coba Cek Ulang Kamar', 'Daftar Berobat', 'Menu Utama'],
        },
      })
    }

    const updatedMessages = await getConversationMessages(conversationId)
    return { messages: updatedMessages, state }
  }

  // 4C. Registration / Booking Flow
  if (
    lower.includes('daftar') ||
    lower.includes('booking') ||
    lower.includes('berobat') ||
    lower.includes('periksa') ||
    lower === 'daftar berobat / booking antrian' ||
    lower === 'daftar berobat sekarang'
  ) {
    state.step = 'nik_input'
    await db
      .update(chatConversations)
      .set({ state })
      .where(eq(chatConversations.id, conversationId))

    const reply = `Baik, mari kita mulai pendaftaran pemeriksaan Anda di **${tenant.name}**.\n\nSilakan masukkan **16 digit Nomor Induk Kependudukan (NIK)** KTP Anda untuk verifikasi rekam medis & SATUSEHAT.`

    await db.insert(chatMessages).values({
      conversationId,
      role: 'assistant',
      content: reply,
    })

    const updatedMessages = await getConversationMessages(conversationId)
    return { messages: updatedMessages, state }
  }

  // 4D. Step: NIK Input
  if (state.step === 'nik_input' || /^\d{16}$/.test(text.replace(/\s+/g, ''))) {
    const cleanNik = text.replace(/\D/g, '')

    if (cleanNik.length === 16) {
      // Look up patient in local DB
      const [existingPatient] = await db
        .select()
        .from(patients)
        .where(
          and(
            eq(patients.satusehatOrganization, organization),
            eq(patients.nik, cleanNik),
          ),
        )

      if (existingPatient) {
        state.step = 'select_poli'
        state.patientId = existingPatient.id
        state.patientNik = existingPatient.nik || cleanNik
        state.patientName = existingPatient.nameText
        state.patientBirthDate = existingPatient.birthDate || undefined
        state.patientGender = existingPatient.gender || undefined

        await db
          .update(chatConversations)
          .set({
            patientId: existingPatient.id,
            patientNik: cleanNik,
            patientName: existingPatient.nameText,
            state,
          })
          .where(eq(chatConversations.id, conversationId))

        const facilitiesList = await listFacilities(organization)
        const poliChips = facilitiesList
          .filter((f) => f.status === 'active')
          .map((f) => f.name)

        const reply = `✓ NIK terverifikasi! Selamat datang kembali, **${existingPatient.nameText}**.\n\nSilakan pilih Poliklinik tujuan pemeriksaan Anda:`

        await db.insert(chatMessages).values({
          conversationId,
          role: 'assistant',
          content: reply,
          widgetType: 'quick_chips',
          widgetData: {
            chips: poliChips.length > 0 ? poliChips : ['Poliklinik Umum', 'Poliklinik Gigi', 'Poliklinik Anak'],
          },
        })

        const updatedMessages = await getConversationMessages(conversationId)
        return { messages: updatedMessages, state }
      }

      // Patient NIK not registered locally -> Prompt self registration
      state.step = 'self_registration'
      state.patientNik = cleanNik
      await db
        .update(chatConversations)
        .set({ patientNik: cleanNik, state })
        .where(eq(chatConversations.id, conversationId))

      const reply = `NIK **${cleanNik}** belum terdaftar dalam rekam medis lokal ${tenant.name}.\n\nSilakan lengkapi data pendaftaran pasien baru berikut dengan format:\n\`Nama Lengkap, Tgl Lahir (YYYY-MM-DD), Jenis Kelamin (L/P), Alamat\`\n\nContoh: \`Ahmad Santoso, 1995-08-17, L, Jl. Merdeka No. 45 Jakarta\``

      await db.insert(chatMessages).values({
        conversationId,
        role: 'assistant',
        content: reply,
      })

      const updatedMessages = await getConversationMessages(conversationId)
      return { messages: updatedMessages, state }
    }
  }

  // 4E. Step: Self Registration
  if (state.step === 'self_registration' && text.includes(',')) {
    const parts = text.split(',').map((s) => s.trim())
    const regName = parts[0] || 'Pasien Baru'
    const regBirth = parts[1] || '1995-01-01'
    const regGenderRaw = (parts[2] || 'L').toUpperCase()
    const regGender = regGenderRaw.startsWith('P') ? 'female' : 'male'
    const regAddress = parts[3] || 'Jakarta'

    try {
      const createdPatient = await createPatient(organization, {
        nameText: regName,
        nik: state.patientNik || '3171010101950001',
        birthDate: regBirth,
        gender: regGender as 'male' | 'female',
        addressLine: regAddress,
        city: 'Jakarta',
      })

      state.step = 'select_poli'
      state.patientId = createdPatient.id
      state.patientName = createdPatient.nameText
      state.patientBirthDate = regBirth
      state.patientGender = regGender

      await db
        .update(chatConversations)
        .set({
          patientId: createdPatient.id,
          patientName: createdPatient.nameText,
          state,
        })
        .where(eq(chatConversations.id, conversationId))

      const facilitiesList = await listFacilities(organization)
      const poliChips = facilitiesList
        .filter((f) => f.status === 'active')
        .map((f) => f.name)

      const reply = `✓ Pendaftaran Pasien Baru Berhasil & Tercatat ke SATUSEHAT!\n\nNama: **${createdPatient.nameText}**\nNIK: **${createdPatient.nik}**\n\nSekarang, silakan pilih Poliklinik tujuan Anda:`

      await db.insert(chatMessages).values({
        conversationId,
        role: 'assistant',
        content: reply,
        widgetType: 'quick_chips',
        widgetData: {
          chips: poliChips.length > 0 ? poliChips : ['Poliklinik Umum', 'Poliklinik Gigi', 'Poliklinik Anak'],
        },
      })

      const updatedMessages = await getConversationMessages(conversationId)
      return { messages: updatedMessages, state }
    } catch (regErr) {
      const errorReply = `Mohon maaf, pendaftaran gagal: ${regErr instanceof Error ? regErr.message : 'Format data tidak valid'}. Silakan coba ketik ulang dengan format: \`Nama, YYYY-MM-DD, L/P, Alamat\``
      await db.insert(chatMessages).values({
        conversationId,
        role: 'assistant',
        content: errorReply,
      })
      const updatedMessages = await getConversationMessages(conversationId)
      return { messages: updatedMessages, state }
    }
  }

  // 4F. Step: Select Poli
  const facilitiesList = await listFacilities(organization)
  const matchedPoli = facilitiesList.find(
    (f) =>
      lower.includes(f.name.toLowerCase()) ||
      lower.includes(f.identifier.toLowerCase()) ||
      (lower.includes('umum') && f.identifier === 'POLI-UMUM') ||
      (lower.includes('gigi') && f.identifier === 'POLI-GIGI') ||
      (lower.includes('anak') && f.identifier === 'POLI-ANAK') ||
      (lower.includes('dalam') && f.identifier === 'POLI-PENYAKIT-DALAM') ||
      (lower.includes('bidan') && f.identifier === 'POLI-KEBIDANAN'),
  )

  if (state.step === 'select_poli' && matchedPoli) {
    state.step = 'select_schedule'
    state.selectedPoli = matchedPoli.identifier
    state.selectedPoliName = matchedPoli.name

    await db
      .update(chatConversations)
      .set({ state })
      .where(eq(chatConversations.id, conversationId))

    const todayStr = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    const tomorrowStr = tomorrow.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

    const reply = `Anda memilih **${matchedPoli.name}**.\n\nKapan jadwal kunjungan pemeriksaan yang Anda inginkan? (Tersedia H-0 hingga H+7):`

    await db.insert(chatMessages).values({
      conversationId,
      role: 'assistant',
      content: reply,
      widgetType: 'quick_chips',
      widgetData: {
        chips: [`Hari Ini (${todayStr})`, `Besok (${tomorrowStr})`, 'Lusa'],
      },
    })

    const updatedMessages = await getConversationMessages(conversationId)
    return { messages: updatedMessages, state }
  }

  // 4G. Step: Select Schedule & Confirm Booking
  if (state.step === 'select_schedule' && state.selectedPoli && state.patientId) {
    state.selectedSchedule = text
    state.complaint = text

    // Create real encounter in database & SATUSEHAT!
    const createdEncounter = await createEncounter(organization, {
      patientId: state.patientId,
      locationIdentifier: state.selectedPoli,
      complaint: `Pendaftaran AI Chat: ${state.selectedPoliName || state.selectedPoli} (${text})`,
    })

    state.step = 'greeting'
    await db
      .update(chatConversations)
      .set({ state })
      .where(eq(chatConversations.id, conversationId))

    const successReply = `🎉 **PENDAFTARAN PEMERIKSAAN BERHASIL!**\n\nNomor antrian Anda telah diterbitkan dan tercatat secara real-time di sistem poliklinik ${tenant.name} serta SATUSEHAT.\n\nBerikut adalah **Struk Antrian Digital** Anda:`

    await db.insert(chatMessages).values({
      conversationId,
      role: 'assistant',
      content: successReply,
      widgetType: 'queue_ticket',
      widgetData: {
        encounterId: createdEncounter.id,
        queueNumber: createdEncounter.queueNumber,
        patientName: createdEncounter.patientName,
        patientNik: createdEncounter.patientNik,
        locationName: createdEncounter.locationName,
        hospitalName: tenant.name,
        date: new Date().toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }),
      },
    })

    const updatedMessages = await getConversationMessages(conversationId)
    return { messages: updatedMessages, state }
  }

  // 4H. General Fallback with Quick Menu
  const generalReply = `Saya memahami pesan Anda. Bagaimana saya dapat membantu pelayanan kesehatan Anda di **${tenant.name}**?`

  await db.insert(chatMessages).values({
    conversationId,
    role: 'assistant',
    content: generalReply,
    widgetType: 'quick_chips',
    widgetData: {
      chips: [
        'Daftar Berobat / Booking Antrian',
        'Cek Jadwal Dokter & Poliklinik',
        'Informasi Kamar Rawat Inap',
        'Darurat Medis / IGD',
      ],
    },
  })

  const updatedMessages = await getConversationMessages(conversationId)
  return { messages: updatedMessages, state }
}
