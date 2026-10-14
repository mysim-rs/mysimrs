# Catatan Perubahan: Schedule Override & Dokter Pengganti (Issue #3)

## Ringkasan Perubahan

Implementasi Schedule Override (pengecualian tanggal) dan penunjukan dokter pengganti pada jadwal dokter sesuai spesifikasi Issue #3. Fitur ini memungkinkan staf menutup sesi, mengubah jam sesi praktik, atau menunjuk dokter pengganti pada tanggal tertentu tanpa mengubah master jadwal mingguan.

## Komponen yang Ditambahkan / Diubah

1. **Database Schema (`src/db/schema.ts`)**:
   - Menambahkan tabel `schedule_overrides`:
     - `id`: UUID primary key
     - `satusehatOrganization`: 'A' | 'B' (isolasi multi-tenant)
     - `scheduleId`: referensi foreign key ke `practitioner_schedules.id` (`onDelete: cascade`)
     - `overrideDate`: tanggal override format YYYY-MM-DD
     - `isClosed`: boolean (default `false`), menandakan penutupan sesi pada tanggal tersebut
     - `startTime` & `endTime`: jam mulai dan berakhir pengganti (HH:mm, opsional)
     - `replacementDoctorId` & `replacementDoctorName`: identitas dokter pengganti (opsional)
     - `reason`: alasan penutupan atau override (opsional)
     - `createdAt` & `updatedAt`: timestamp
   - Relasi Drizzle `practitionerScheduleRelations` (overrides many) dan `scheduleOverrideRelations` (schedule one).
   - Indeks pada `satusehatOrganization`, `scheduleId`, `overrideDate`, serta unique index gabungan `(scheduleId, overrideDate)`.

2. **Types (`src/types/schedule.ts`)**:
   - `ScheduleOverride`: representasi entity override jadwal.
   - `CreateScheduleOverridePayload` & `UpdateScheduleOverridePayload`: payload input untuk operasi create/upsert dan update.
   - Penambahan properti `isOverridden`, `isReplacement`, dan `originalDoctor` pada `PublicScheduleSearchResult`.

3. **Service Layer (`src/services/schedule.service.ts`)**:
   - `createScheduleOverride`: Pembuatan atau upsert override oleh staf berwenang (`administrasi`, `it`). Validasi keberadaan master schedule pada tenant yang sama, validasi dokter pengganti wajib terdaftar pada tenant yang sama dengan peran `'dokter'`.
   - `updateScheduleOverride`: Pembaruan data override tanggal dengan otorisasi staf berwenang dan validasi dokter pengganti.
   - `deleteScheduleOverride`: Penghapusan override sehingga sesi pada tanggal tersebut kembali sepenuhnya mengikuti jadwal master.
   - `listScheduleOverrides`: Pengambilan daftar override per tenant dengan filter `scheduleId` dan `overrideDate`.
   - Integrasi `searchPublicSchedules`:
     - Sesi yang ditutup (`isClosed: true`) secara otomatis dikeluarkan dari hasil pencarian (tidak ditawarkan).
     - Perubahan jam dan dokter pengganti tampil pada tanggal override.
     - Tanggal lain tetap memakai jadwal master.
     - Filter pencarian publik mendukung pencarian nama dokter utama maupun dokter pengganti.
   - Structured JSON logging pada setiap event level (`debug`, `info`, `warn`, `error`, `success`).

4. **API Routes (`src/routes/api/schedules/overrides/`)**:
   - `GET /api/schedules/overrides/`: Mengambil daftar override jadwal per tenant dengan filter opsional.
   - `POST /api/schedules/overrides/`: Membuat atau upsert override jadwal oleh staf berwenang.
   - `PUT /api/schedules/overrides/update`: Memperbarui override jadwal.
   - `POST /api/schedules/overrides/delete`: Menghapus override jadwal.

5. **Pengujian Integrasi & API (`tests/`)**:
   - `tests/schedule-override.test.ts`: Uji penutupan sesi, perubahan jam, penunjukan dokter pengganti, isolasi tenant, penolakan dokter pengganti lintas tenant, penolakan staf tidak berwenang, dan retensi jadwal master pada tanggal lain.
   - `tests/schedule-override-api.test.ts`: Uji endpoint HTTP API override dan penolakan akses tanpa autentikasi/otorisasi.
