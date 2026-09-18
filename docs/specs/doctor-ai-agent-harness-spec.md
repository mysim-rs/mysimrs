# Specification: Doctor AI Agent Harness & SATUSEHAT Natural Language Translator

## Problem Statement

Dokter dan tenaga medis di poliklinik menghadapi beban administratif yang berat karena sistem SatuSehat (Kemenkes RI) dan SIMRS mewajibkan standarisasi data yang sangat kaku (*strict*): kode diagnosis ICD-10, kode observasi tanda vital LOINC, kode obat KFA (Kamus Farmasi dan Alkes), format rujukan, serta status disposisi kepulangan. Sementara itu, dokter berinteraksi dan mencatat temuan medis menggunakan frasa klinis natural, kalimat bebas, atau singkatan sehari-hari (misal: *"tensi 130/85, curiga maag/gastritis, kasih antasida syr dan omeprazole, lalu kirim ke farmasi"*).

Antarmuka lama dokter mengandalkan form dialog modal bertingkat (*multi-step modals* & *dropdowns*) yang kaku dan memperlambat waktu pelayanan pasien. Diperlukan sebuah **Doctor AI Agent Harness** yang bertindak sebagai penerjemah cerdas antara bahasa klinis awam/natural dokter dengan sistem SatuSehat & SIMRS yang kaku, yang mengeksekusi aksi-aksi klinis melalui *tools* penghubung tanpa merombak service backend yang sudah ada.

## Solution

Mengganti antarmuka poliklinik dokter dengan workspace modern terintegrasi (**BYOK Workspace**) dan menambahkan **Doctor AI Assistant** yang bekerja dengan pola *Coding Agent Harness* (Agent Loop + Tool Calling + Direct Execution). 

AI Agent secara proaktif menanyakan temuan asesmen kepada dokter saat pasien diperiksa, menerjemahkan bahasa natural dokter menjadi *tool calls*, mencari kode ICD-10 secara dinamis berdasarkan asesmen, dan mengeksekusi aksi nyata melalui *tools connector* ke service backend SIMRS & SatuSehat yang ada:
1. `tool_query_icd10`: Pencarian dinamis ICD-10 berdasarkan frasa asesmen dokter.
2. `tool_kirim_resep_farmasi`: Pengiriman e-resep ke antrian farmasi SIMRS (`actionType: 'resep_obat'`).
3. `tool_rujukan_internal`: Rujukan konsul antar poliklinik (`actionType: 'rujukan_internal'`).
4. `tool_rujukan_eksternal`: Rujukan faskes rujukan lanjutan (`actionType: 'rujukan_eksternal'`).
5. `tool_kirim_rawat_inap`: Perintah rawat inap/opname (`actionType: 'rawat_inap'`).
6. `tool_selesaikan_pasien`: Penyelesaian kunjungan rawat jalan (`actionType: 'none'`).
7. `tool_revisi_resep`: Penanganan komplain kendala stok obat dari apoteker.
8. `tool_revisi_rujukan`: Revisi rujukan yang ditolak RS tujuan.

Screen dokter lama (`DokterScreen`) di-unroute secara aman dan dipertahankan di codebase tanpa dihapus.

## User Stories

1. As a doctor logging into the SIMRS, I want to be greeted by the comprehensive BYOK clinical workspace instead of the legacy screen, so that I have a modern, tabbed multi-document environment.
2. As a doctor in the outpatient clinic, I want the queue table to display real-time patient encounters from my assigned poliklinik, so that I can see the current live patient flow.
3. As a doctor clicking "Periksa Pasien" on a patient row, I want the AI Assistant to proactively open a focused examination session and ask for the chief complaint or anamnesis, so that I don't have to navigate cumbersome nested dialogs.
4. As a doctor reviewing a patient, I want the patient detail and past medical history tabs to automatically open in the center panel, so that I can cross-reference previous visits while chatting with the AI.
5. As a doctor providing natural language anamnesis (e.g. "pasien mengeluh nyeri ulu hati dan mual sejak 3 hari"), I want the AI to record it into the Subjective record and proactively ask for physical exam and vital signs, so that the consultation progresses smoothly.
6. As a doctor inputting vital signs in colloquial shorthand (e.g. "tensi 120/80, nadi 82, suhu 36.8, rr 18"), I want the AI to automatically map them to LOINC observations (Systolic 8480-6, Diastolic 8462-4, Heart Rate 8867-4, Temp 8310-5, RR 9279-1), so that SATUSEHAT observation standards are satisfied without manual code lookup.
7. As a doctor describing a clinical assessment (e.g. "curiga gastritis akut" or "sakit gigi berlubang"), I want the AI to dynamically query and search the ICD-10 dataset using semantic and synonym matching, so that accurate ICD-10 codes (e.g. `K29.7` or `K02.9`) are selected without hardcoded restrictions.
8. As a doctor reviewing the AI's diagnosis suggestion, I want to see clickable quick-reply chips with top matched ICD-10 codes, so that I can confirm or adjust the code with a single tap.
9. As a doctor prescribing medications in free-text (e.g. "Paracetamol 500mg 3x1 tablet sesudah makan, Amoxicillin 500mg 3x1"), I want the AI to invoke `tool_kirim_resep_farmasi`, so that a SATUSEHAT MedicationRequest and SIMRS pharmacy queue entry are created immediately.
10. As a doctor deciding to refer a patient to another internal clinic (e.g. "rujuk ke poli penyakit dalam besok"), I want the AI to invoke `tool_rujukan_internal` with the appropriate clinic code and schedule, so that an internal ServiceRequest is registered.
11. As a doctor needing to refer a patient to an external hospital (e.g. "rujuk ke RS B spesialis bedah"), I want the AI to invoke `tool_rujukan_eksternal` with target hospital and reason, so that an external SatuSehat referral is submitted.
12. As a doctor admitting a patient to the inpatient ward (e.g. "pasien perlu opname di Ruang Melati"), I want the AI to invoke `tool_kirim_rawat_inap`, so that an inpatient encounter is created in SIMRS and SATUSEHAT.
13. As a doctor concluding a routine consultation without prescriptions or referrals, I want the AI to invoke `tool_selesaikan_pasien`, so that the encounter status is updated to `finished` and synced to SATUSEHAT.
14. As a doctor receiving an alert that pharmacy reported a prescription issue (e.g. "stok amox habis"), I want the AI to explain the issue clearly and offer to revise the prescription using `tool_revisi_resep`, so that I can adjust medications without leaving the workspace.
15. As a doctor receiving an alert that an external referral was rejected (e.g. "kapasitas penuh"), I want the AI to proactively prompt for a revised target hospital or clinic using `tool_revisi_rujukan`, so that patient care is not delayed.
16. As a doctor in the chat pane, I want to see step-by-step thinking cards (`type: 'decision' | 'method' | 'write'`) as the AI invokes tools, so that I can observe the agent's clinical reasoning and execution transparently like a coding agent harness.
17. As a doctor reviewing the generated SOAP and plan, I want a structured interactive clinical summary card with an explicit "Simpan & Sinkronkan ke SATUSEHAT" button, so that I maintain final medical authority before data is committed.
18. As a doctor confirming verbally (e.g. "ya, simpan" or "eksekusi"), I want the AI to execute the tool call directly, so that my hands stay on the keyboard for maximum speed.
19. As a doctor switching between patients, I want each examination to maintain its own isolated chat session with full history, so that patient records are never mixed up.
20. As a system developer, I want the legacy `DokterScreen` to remain preserved in `src/components/screens/doctor/` without deletion, so that existing code references and rollback safety are guaranteed.

## Implementation Decisions

- **Routing Seam**: In `src/routes/index.tsx`, route `role === 'dokter'` to `ByokScreen`. `DokterScreen` is retained untouched in `src/components/screens/doctor/dokter-screen.tsx`.
- **Connector Tool Architecture**: Create an adapter layer (`doctor-agent-tools.ts`) that calls existing services (`submitAssessment`, `revisePrescription`, `reviseReferral`, `updateEncounterStatus`, `broadcastQueueUpdate`) from `#/services/encounter-api.service`. No existing backend API endpoints or services are refactored or broken.
- **Dynamic ICD-10 Search**: Leverage `searchIcd10` from `#/config/icd10-dataset` which performs scoring across Indonesian names, English names, codes, and colloquial synonyms (e.g. *tipes*, *darah tinggi*, *maag*, *kencing manis*, *nyut-nyutan*), backed by LLM semantic reasoning for complex cases. No hardcoded code lists.
- **Agent Harness Loop**: In `useByokChat`, implement a clinical harness state machine for examination sessions:
  - Step 1: `Anamnesis / Subjective`
  - Step 2: `Tanda Vital / Objective`
  - Step 3: `Diagnosis & ICD-10 / Assessment`
  - Step 4: `Terapi & Tindakan / Plan`
  - Step 5: `Review & Execution`
- **Transparent Execution Step Cards**: Tool calls render visible step cards in the chat UI (`decision` for terminology matching, `method` for FHIR structuring, `write` for API mutation), matching the coding agent harness paradigm.
- **Interactive UI Cards**: Add `clinicalCard`, `quickReplies`, `pharmacyReviseCard`, and `referralReviseCard` to the chat message rendering in `ByokChatMessages`.
- **Live Realtime Sync**: In `useByokTabs`, initialize live polling and `subscribeToQueueUpdates` listener so that queue statuses, pharmacy issues, and referrals update automatically across tabs.

## Testing Decisions

- **Test Principles**: Verify external behavior at the highest seam: tool execution returns successful SIMRS/SATUSEHAT results, updates encounter records, and publishes realtime queue events.
- **Tested Modules**:
  1. *Doctor Agent Tools*: Integration tests verifying `tool_query_icd10`, `tool_kirim_resep_farmasi`, `tool_rujukan_internal`, `tool_rujukan_eksternal`, `tool_kirim_rawat_inap`, and `tool_selesaikan_pasien` update database encounters properly.
  2. *Dynamic ICD-10 Search*: Unit tests verifying colloquial queries ("maag akut", "darah tinggi", "karies") correctly resolve to corresponding ICD-10 items (`K29.7`, `I10`, `K02.9`).
  3. *Routing Seam*: Verification that the root route renders the doctor BYOK workspace for doctor sessions.
- **Prior Art**: Existing integration tests in `tests/ai-agent-triage.test.ts` and `tests/satusehat-mirror.test.ts`.

## Out of Scope

- Merombak atau mengganti skema tabel database PostgreSQL (`encounters`, `patients`).
- Mengubah endpoint API backend yang sudah stabil di `src/routes/api/encounters/*`.
- Menghapus komponen `DokterScreen` lama.

## Further Notes

Dokumen ini menjadi acuan kerja untuk implementasi **Doctor AI Agent Harness**. Seluruh perubahan kode harus mematuhi aturan minimalis, perubahan bedah (*surgical changes*), dan prefix perintah `rtk`.
