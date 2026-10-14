# Catatan Perubahan: Booking Schedule Bound Encounter dengan Hard Quota Cap (Issue #4)

## Ringkasan Perubahan

Implementasi pengikatan kunjungan rawat jalan (Schedule Bound Encounter) ke jadwal dokter mingguan, tanggal periksa (H-0 s/d H+7), sesi praktik, dan dokter efektif pengganti, serta penegakan Hard Quota Cap secara aman terhadap konkurensi sesuai spesifikasi Issue #4. Seluruh nomor antrian rawat jalan diterbitkan berformat `[KODE_POLI]-[KODE_SESI]-[NOMOR]` yang unik per tenant, poliklinik, tanggal, dan sesi, serta nomor urut yang pernah diterbitkan tidak pernah dipakai ulang walau status dibatalkan.

## Komponen yang Ditambahkan / Diubah

1. **Database Schema (`src/db/schema.ts`)**:
   - Menambahkan kolom pada tabel `encounters`:
     - `scheduleId`: UUID foreign key ke `practitioner_schedules.id` (`onDelete: set null`)
     - `bookingDate`: Tanggal kunjungan booking (format `YYYY-MM-DD`)
     - `sessionCode`: Kode sesi praktik (misal `PAGI`, `SORE`, `EKSEKUTIF`)
     - `sessionLabel`: Label sesi praktik (misal `Sesi Pagi`)
   - Indeks:
     - `encounters_schedule_booking_idx` pada `(scheduleId, bookingDate)`
     - `encounters_booking_date_idx` pada `(satusehatOrganization, bookingDate)`
     - `encounters_org_poli_date_session_queue_idx` (unique partial index) pada `(satusehatOrganization, locationIdentifier, bookingDate, sessionCode, queueNumber)`
   - Relasi Drizzle `practitionerScheduleRelations` (`encounters: many`) dan `encounterRelations` (`schedule: one`).

2. **Types & Constants (`src/types/booking.ts`, `src/constants/booking.ts`)**:
   - Error classes terstruktur:
     - `BookingValidationError` (HTTP 400)
     - `BookingDateOutOfRangeError` (HTTP 400, validasi rentang H-0 s/d H+7)
     - `PracticeSessionClosedError` (HTTP 400, penolakan sesi tutup)
     - `HardQuotaExceededError` (HTTP 409, penolakan kuota penuh)
     - `CrossTenantBookingError` (HTTP 403, isolasi multi-tenant)
     - `ScheduleMismatchError` (HTTP 400, validasi kesesuaian hari praktik)
   - Mapping kode antrian poliklinik (`POLI_QUEUE_CODE_MAP`: `POLI-PENYAKIT-DALAM -> INT`, `POLI-UMUM -> UMU`, `POLI-GIGI -> GIG`, `POLI-ANAK -> ANA`, `POLI-KEBIDANAN -> OBG`).
   - Mapping kode antrian sesi (`SESSION_QUEUE_CODE_MAP`: `PAGI -> P`, `SORE -> S`, `SIANG -> SI`, `MALAM -> M`, `EKSEKUTIF -> E`).
   - Batas maksimal booking di muka: `MAX_ADVANCE_BOOKING_DAYS = 7`.

3. **Helpers (`src/helpers/queue-number.helper.ts`, `src/helpers/booking-date.helper.ts`)**:
   - `validateBookingDateRange`: Memeriksa kalender tanggal booking berada pada rentang tepat H-0 sampai H+7.
   - `extractPoliCode`, `extractSessionCode`, dan `formatSessionQueueCode`: Menghasilkan nomor antrian sesi `[KODE_POLI]-[KODE_SESI]-[NOMOR]` (contoh: `INT-P-01`, `UMU-P-02`).

4. **Service Layer (`src/services/encounter.service.ts`)**:
   - Seluruh jalur pendaftaran rawat jalan (`encounterType === 'ambulatory'`) wajib melalui validasi booking jadwal.
   - Pengecekan isolasi tenant (jadwal dokter wajib milik tenant yang sama).
   - Pengecekan hari praktik jadwal dokter terhadap hari tanggal booking.
   - Pengecekan status override tanggal: sesi yang ditutup (`isClosed: true`) ditolak sebelum membuat record encounter.
   - Penentuan dokter efektif secara dinamis (dokter pengganti jika ada override, atau dokter utama).
   - Penegakan Hard Quota Cap dan nomor antrian menggunakan transaksi database dengan PostgreSQL Advisory Lock (`pg_advisory_xact_lock` pada hash key tenant, jadwal, dan tanggal booking) guna mencegah race condition pada booking serentak.
   - Penomoran antrian membaca nomor tertinggi historis yang pernah diterbitkan pada sesi tersebut sehingga nomor urut tidak pernah dipakai ulang meskipun encounter sebelumnya berstatus `cancelled`.
   - Default status encounter hasil booking adalah `planned`.
   - Kunjungan non-rawat-jalan (`inpatient`, `emergency`) tetap berjalan normal tanpa mewajibkan jadwal praktik dokter.
   - Logging terstruktur JSON di setiap tahapan event (`debug`, `info`, `warn`, `error`, `success`).

5. **AI Chat & Public Triage Alignment (`src/services/ai-agent-graph.ts`)**:
   - Penyelarasan skema alat `book_poliklinik_appointment` dengan kontrak service layer (`patientId`, `scheduleId`, `locationIdentifier`, `bookingDate`, `scheduledDate`, `complaint`).
   - Penanganan error terstruktur yang ramah pasien.

6. **API Route (`src/routes/api/encounters/index.ts`)**:
   - Handler POST `/api/encounters/` mengembalikan kode status HTTP sesuai error (`400` untuk invalid date/closed, `403` untuk cross-tenant, `409` untuk quota exceeded).

7. **Pengujian (`tests/schedule-bound-booking.test.ts`)**:
   - Uji komprehensif 8 skenario: pengikatan jadwal dan dokter efektif, format dan sequence nomor antrian yang tidak terulang setelah pembatalan, penolakan sesi tutup, penolakan tanggal di luar rentang H-0 s/d H+7, penolakan booking lintas tenant, uji konkurensi 2 request simultan pada 1 kuota tersisa (menghasilkan tepat 1 sukses dan 1 gagal 409), serta jaminan kunjungan non-rawat-jalan tidak terganggu.
