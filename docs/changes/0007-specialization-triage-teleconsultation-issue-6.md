# Catatan Perubahan: Jawab Spesialisasi, Arahan Poli, dan Telekonsultasi lewat AI Agent Chat (Issue #6)

## Ringkasan Perubahan

Implementasi penjawab daftar spesialisasi aktif, arahan poliklinik berbasis keluhan publik (*public triage*), dan pengecekan informasi resmi telekonsultasi pada antarmuka percakapan AI Agent Chat publik sesuai spesifikasi Issue #6. Calon pasien dapat menanyakan daftar poliklinik/spesialisasi yang tersedia di rumah sakitnya (diambil secara dinamis dari tabel poliklinik aktif per tenant, bukan daftar statis global), meminta arahan layanan berdasarkan keluhan tanpa menerima diagnosis medis buatan, serta memperoleh informasi telekonsultasi resmi secara transparan tanpa mengarang jam operasional atau tautan fiktif bila layanan belum tersedia. Gejala darurat medis (red-flag symptoms) otomatis memicu *Emergency Escalation* menuju IGD/119.

## Komponen yang Ditambahkan / Diubah

1. **Konfigurasi Tenant (`src/lib/tenant.ts`)**:
   - Menambahkan tipe dan field opsional `teleconsultation?: TeleconsultationConfig` pada `TenantInfo` yang memuat `available`, `platformName`, `hours`, `officialUrl`, dan `instructions`.
   - Mengonfigurasi data telekonsultasi resmi pada tenant sesuai status riil rumah sakit (Tenant B memiliki telekonsultasi resmi terdaftar, Tenant A belum aktif).

2. **Layanan Spesialisasi AI (`src/services/ai-specialization.service.ts`)**:
   - `getActiveSpecializationsForTenant`: Mengambil daftar poliklinik aktif secara dinamis dari database (`facilities`) dengan filter ketat `satusehatOrganization` dan `status = 'active'`, menyertakan dokter terkait, serta menyusun respons yang ramah tanpa mengandalkan daftar global statis.
   - Logging terstruktur JSON pada setiap event (`info`, `success`).

3. **Helper & Layanan Triase Keluhan Pasien (`src/helpers/ai-triage-direction.helper.ts`, `src/services/ai-triage.service.ts`)**:
   - `checkRedFlagEmergency`: Deteksi cepat kegawatdaruratan medis (nyeri dada akut, sesak napas berat, tidak sadarkan diri, kejang, perdarahan hebat, stroke).
   - `matchPoliFromComplaint`: Memetakan keluhan awam pasien ke unit poliklinik yang relevan (misal: kehamilan/usg -> Poliklinik Kebidanan, demam anak/imunisasi -> Poliklinik Anak, sakit gigi/gusi -> Poliklinik Gigi, sakit lambung/diabetes/hipertensi -> Poliklinik Penyakit Dalam, batuk pilek umum -> Poliklinik Umum).
   - `evaluatePublicTriage`: Mengevaluasi keluhan pasien, memprioritaskan triase merah IGD/119, memvalidasi ketersediaan poliklinik pada tenant bersangkutan, dan menegaskan disclaimer bahwa arahan ini merupakan panduan triase administratif dan bukan diagnosis medis.
   - Menerbitkan widget interaktif opsi cepat (`quick_chips` atau `emergency_alert`) secara dinamis.

4. **Layanan Telekonsultasi AI (`src/services/ai-teleconsultation.service.ts`)**:
   - `getOfficialTeleconsultationInfo`: Memeriksa informasi resmi telekonsultasi rumah sakit.
   - Bila belum tersedia, memberi tahu pasien secara jujur dan transparan tanpa mengarang tautan (Zoom/Google Meet) atau jam praktik fiktif, serta mengarahkan ke layanan tatap muka atau nomor telepon resmi.
   - Bila tersedia, menyampaikan rincian resmi (nama platform, jam layanan, portal URL, dan panduan pendaftaran).

5. **Helper Pre-Routing AI Agent (`src/helpers/ai-agent-router.helper.ts`)**:
   - `detectPreRoutingIntent`: Mengklasifikasikan intensitas pesan pengguna secara deterministik (emergency, telekonsultasi, daftar spesialisasi, arahan triase keluhan, jadwal dokter, status rawat inap, NIK) guna memastikan respons akurat dan data-grounded tanpa halusinasi model.

6. **Integrasi LangGraph Agent (`src/services/ai-agent-graph.ts`)**:
   - Mendaftarkan tiga alat baru: `list_active_specializations`, `evaluate_triage_guidance`, dan `check_teleconsultation_info`.
   - Mengintegrasikan pre-routing deterministik sebelum LLM reasoner dipanggil.
   - Menyelaraskan node `synthesizer` dan deterministic fallback handling untuk ketiga tool baru.
   - Membersihkan import tidak terpakai dan mempertahankan kepatuhan TypeScript.

7. **Pengujian Komprehensif (TDD & Skenario Percakapan)**:
   - `tests/ai-specialization-triage-teleconsultation.test.ts`: 15 uji otomatis komprehensif yang membuktikan seluruh kriteria penerimaan Issue #6:
     * Kriteria 1: Spesialisasi diambil dari poli aktif tenant pasien (termasuk bukti eksklusi poli non-aktif dan isolasi tenant).
     * Kriteria 2: Arahan keluhan menyarankan poli yang tersedia tanpa diagnosis serta memicu eskalasi darurat IGD/119.
     * Kriteria 3: Telekonsultasi hanya disebut tersedia bila ada data resmi rumah sakit; tanpa data resmi dijawab jujur tanpa jam/tautan fiktif.
     * Kriteria 4: Uji percakapan menyeluruh membuktikan tiga pertanyaan (daftar spesialisasi, arahan keluhan perut melilit, telekonsultasi), kondisi tanpa informasi telekonsultasi, dan gejala darurat.
