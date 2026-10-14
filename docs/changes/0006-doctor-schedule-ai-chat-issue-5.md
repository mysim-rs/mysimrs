# Catatan Perubahan: Jawab Jadwal Dokter lewat AI Agent Chat (Issue #5)

## Ringkasan Perubahan

Implementasi pencarian dan penjawab jadwal dokter efektif serta sisa kuota secara terintegrasi dengan data SIMRS melalui antarmuka percakapan AI Agent Chat publik sesuai spesifikasi Issue #5. Calon pasien yang menanyakan jadwal dokter (terutama spesialis obgyn/kandungan dan anak/pediatri) dalam bahasa awam, poliklinik, dan tanggal memperoleh informasi akurat dari basis data SIMRS—termasuk nama dokter efektif, poliklinik, jam operasional, sisa kuota, serta informasi dokter pengganti bila berlaku—tanpa mengarang jam atau nama fiktif. Sesi yang ditutup atau kuotanya telah penuh dijawab jujur dan tidak diklaim tersedia. Opsi sesi dan jawaban terisolasi ketat per tenant organisasi.

## Komponen yang Ditambahkan / Diubah

1. **Tipe Data (`src/types/schedule.ts`)**:
   - Menambahkan field `bookedQuota`, `remainingQuota`, dan `isFull` pada `session` di `PublicScheduleSearchResult`.
   - Menambahkan opsi filter `availableOnly?: boolean` pada `PublicScheduleSearchQuery` untuk memfilter sesi yang kuotanya masih tersedia.

2. **Pencarian Jadwal Publik & Kuota SIMRS (`src/services/schedule-public-search.service.ts`)**:
   - Mengekstrak fungsi `searchPublicSchedules` ke dalam modul mandiri (< 300 baris) guna mematuhi batas ukuran file dan prinsip Single Responsibility.
   - Mengkalkulasi `bookedQuota` dan `remainingQuota` secara real-time dari tabel `encounters` untuk tanggal dan sesi bersangkutan (menghitung encounter aktif non-cancelled).
   - Menegakkan filter sesi tutup (`isClosed`) dan opsi filter sesi penuh (`availableOnly`).

3. **Helper Pencarian Bahasa Awam (`src/helpers/schedule-search.helper.ts`)**:
   - Memetakan istilah awam pasien untuk obgyn (`obgyn`, `kandungan`, `kebidanan`, `hamil`, `usg`, `spog`, `sp.og`) dan anak (`anak`, `pediatri`, `bayi`, `balita`, `imunisasi`, `spa`, `sp.a`) ke identifier dan istilah pencarian SIMRS yang tepat.
   - Mempertahankan kompatibilitas cabang spesialisasi lain yang sudah ada sebelumnya.

4. **Helper Ekstraksi Tanggal & Query AI (`src/helpers/ai-schedule.helper.ts`)**:
   - `extractScheduleDate`: Menerjemahkan istilah tanggal percakapan bahasa Indonesia (`hari ini`, `besok`, `lusa`, `h+N`, format ISO YYYY-MM-DD) menjadi tanggal kalender standar.
   - `extractScheduleQuery`: Mendeteksi kebutuhan poliklinik/spesialisasi dokter dari bahasa santai pasien.

5. **Layanan Jadwal AI Agent (`src/services/ai-agent-schedule.service.ts`)**:
   - `lookupDoctorSchedulesForAi`: Melakukan pencarian jadwal SIMRS, memformat respons percakapan yang jujur dan ramah per tenant, serta menerbitkan widget opsi sesi interaktif (`quick_chips`) yang terikat pada data jadwal efektif.
   - Menangani kasus ketiadaan jadwal dan kuota penuh (`[KUOTA PENUH]`) secara transparan tanpa mengarang data.
   - Logging terstruktur JSON pada setiap tahapan event (`debug`, `info`, `warn`, `success`).

6. **Integrasi LangGraph Agent (`src/services/ai-agent-graph.ts`)**:
   - Mengganti tool `list_poliklinik_and_doctors` dari data dummy statis menjadi pemanggilan dinamis `lookupDoctorSchedulesForAi` yang grounded 100% pada SIMRS.
   - Menambahkan pre-routing deterministik untuk intensitas pertanyaan jadwal/dokter sebelum pemanggilan model guna menjamin ketiadaan halusinasi.
   - Mengarahkan alur graph `tools -> synthesizer -> END` agar hasil tool diformat secara deterministik dan konsisten.
   - Membersihkan import tidak terpakai dan memastikan type-safety tanpa `any`.

7. **Re-export Service (`src/services/schedule.service.ts`)**:
   - Me-reexport `searchPublicSchedules` dari `schedule-public-search.service.ts` guna menjaga kebersihan modul dan ukuran file.

8. **Pengujian Komprehensif (TDD & Scenario Tests)**:
   - `tests/schedule-public-search-quota.test.ts`: Uji unit kalkulasi kuota terpakai, sisa kuota, status penuh, filter `availableOnly`, dan pemetaan query awam obgyn/anak.
   - `tests/ai-agent-schedule-service.test.ts`: Uji unit layanan jadwal AI terhadap ekstraksi tanggal/query, grounding SIMRS, sesi penuh, dokter pengganti, dan isolasi tenant.
   - `tests/ai-schedule-scenarios.test.ts`: Uji skenario AI membuktikan pertanyaan jadwal obgyn dan anak dengan variasi bahasa awam tanpa ketergantungan pada prompt persis, penolakan klaim ketersediaan pada sesi penuh/tutup, kejujuran ketiadaan jadwal, serta jaminan isolasi tenant.
