# Catatan Perubahan: Practitioner Schedule Mingguan & Pencarian Publik (Issue #2)

## Ringkasan Perubahan
Implementasi master jadwal berulang mingguan dokter (Practitioner Schedule) dan fitur pencarian publik pasien sesuai spesifikasi Issue #2.

## Komponen yang Ditambahkan / Diubah

1. **Database Schema (`src/db/schema.ts`)**:
   - Menambahkan tabel `practitioner_schedules`:
     - `id`: UUID primary key
     - `satusehatOrganization`: 'A' | 'B' (isolasi multi-tenant)
     - `doctorId` & `doctorName`: identitas dokter
     - `facilityId`, `facilityName`, `facilityIdentifier`: referensi poliklinik/ruang
     - `dayOfWeek`: integer 1–7 (1 = Senin, 7 = Minggu)
     - `sessionLabel` & `sessionCode`: label dan kode sesi praktik (contoh: "Sesi Pagi", "PAGI")
     - `startTime` & `endTime`: rentang jam sesi (HH:mm)
     - `quota`: kuota maksimum pasien per sesi
     - `status`: 'active' | 'inactive'
     - `createdAt` & `updatedAt`: timestamp
   - Relasi ke tabel `facilities`
   - Indeks pada `satusehatOrganization`, `doctorId`, `facilityId`, dan `dayOfWeek`

2. **Types, Constants, & Helpers**:
   - `src/types/schedule.ts`: Definisi type payload CRUD, search query, dan search result.
   - `src/constants/schedule.ts`: Pemetaan nama hari Indonesia, daftar role berwenang (`administrasi`, `it`), dan preset sesi default.
   - `src/helpers/schedule-date.helper.ts`: Konversi tanggal ke hari ke-1..7, formatting tanggal, dan resolusi nama hari.

3. **Service Layer (`src/services/schedule.service.ts`)**:
   - `createSchedule`: Pembuatan jadwal dengan otorisasi staf berwenang, validasi hari 1–7, kuota minimal 1, dan dukungan sesi ganda harian (multi-session daily roster).
   - `updateSchedule`: Modifikasi data jadwal (dokter, poli, hari, sesi, jam, kuota).
   - `deleteSchedule`: Penghapusan sesi jadwal.
   - `listSchedules`: Pengambilan daftar jadwal per tenant dengan filter dokter, poli, hari, status.
   - `searchPublicSchedules`: Pencarian publik oleh pasien berdasarkan tanggal dan nama poli / spesialisasi tanpa perlu tahu kode internal; hasil memuat dokter, poli, dan jam sesi.
   - Isolasi tenant ketat: data jadwal Tenant B tidak tampil di Tenant A, mutasi lintas tenant ditolak.
   - Penolakan akses staf tidak berwenang (`dokter`, `perawat`, `farmasi`) dengan error 403.
   - Structured JSON logging pada setiap event level (`debug`, `info`, `warn`, `error`, `success`).

4. **API Routes (`src/routes/api/schedules/`)**:
   - `GET /api/schedules/`: Mengambil daftar jadwal dokter per tenant.
   - `POST /api/schedules/`: Membuat jadwal baru oleh staf berwenang.
   - `PUT /api/schedules/update`: Memperbarui data jadwal dokter.
   - `POST /api/schedules/delete`: Menghapus jadwal dokter.
   - `GET /api/schedules/search`: Endpoint pencarian publik pasien dengan resolusi otomatis tenant.

5. **Pengujian Perilaku (`tests/`)**:
   - `tests/practitioner-schedule.test.ts`: Uji perilaku multi-session daily roster, update detail jadwal, penolakan staf tidak berwenang, pencarian publik awam, dan isolasi ketat antar tenant.
   - `tests/practitioner-schedule-api.test.ts`: Uji integrasi endpoint HTTP API dan otorisasi.
