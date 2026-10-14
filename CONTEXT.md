# Patient Context

Istilah inti untuk data pasien SIMRS dan representasinya di SATUSEHAT.

## Language

**Patient**:
Orang yang menerima pelayanan kesehatan dan memiliki data demografi serta identitas layanan.
_Avoid_: Customer, User

**SATUSEHAT Patient**:
Representasi FHIR R4 dari seorang Patient yang dikirim atau diterima melalui SATUSEHAT.
_Avoid_: Patient account

**IHS Number**:
Identitas pasien yang diterbitkan SATUSEHAT dan digunakan untuk merujuk pasien di layanan tersebut.
_Avoid_: NIK

**NIK**:
Nomor induk kependudukan pasien yang digunakan sebagai identifier resmi Dukcapil.
_Avoid_: IHS Number

**NIK Ibu**:
Nomor induk kependudukan ibu yang digunakan sebagai identifier untuk pendaftaran pasien bayi baru lahir.
_Avoid_: Parent ID

## AI Chat & Public Triage Context

**AI Agent Chat**:
Antarmuka percakapan cerdas publik yang memandu calon pasien untuk pendaftaran rawat jalan, pengecekan jadwal dokter, dan informasi ruangan rawat inap.
_Avoid_: Bot, Chatbot statis

**Public Triage**:
Proses awal identifikasi kebutuhan pengunjung (apakah periksa, tanya jadwal, atau cek kamar) sebelum masuk ke antrian layanan medis.
_Avoid_: FAQ

**Encounter Queue**:
Nomor urut antrian rawat jalan yang dibuatkan untuk pasien setelah jadwal dokter dan keluhan dikonfirmasi.
_Avoid_: Ticket, Token antrian

**Tenant Organization**:
Identitas organisasi/rumah sakit yang di-resolve dari subdomain untuk membatasi akses data pasien, fasilitas, dan dokter hanya ke rumah sakit bersangkutan.
_Avoid_: Branch, Clinic ID

**Emergency Escalation**:
Protokol pengalihan langsung ke IGD saat pasien mengeluhkan gejala darurat / red flag, memutus alur antrian reguler.
_Avoid_: Error handler

**Advance Booking Window**:
Rentang waktu pendaftaran antrian rawat jalan yang diizinkan untuk tanggal mendatang (H-0 hingga H+7).
_Avoid_: Pre-order

**Agent Tool Harness**:
Mekanisme pemanggilan fungsi internal SIMRS secara langsung oleh AI Agent tanpa menduplikasi logika backend.
_Avoid_: External webhook

**Chat Retention**:
Kebijakan penyimpanan riwayat chat publik selama 30 hari sebelum dibersihkan demi privasi medis.
_Avoid_: Permanent chat log

**Rich Interactive Card**:
Komponen UI interaktif (Quick reply, form input, struk antrian) yang di-render di dalam bubble chat untuk mempermudah aksi pasien.
_Avoid_: Raw JSON dump

**Hospitality Tone**:
Gaya komunikasi AI yang ramah, sopan, empatik, dan menjunjung standar pelayanan rumah sakit.
_Avoid_: Robotik, slang

## Scheduling & Outpatient Queue Context

**Practitioner Schedule**:
Master jadwal berulang mingguan dokter yang memetakan dokter ke fasilitas/poliklinik, hari praktik (Senin-Minggu), rentang jam sesi, dan kuota maksimum pasien.
_Avoid_: Roster manual harian, shift bebas

**Schedule Override**:
Pengecualian spesifik tanggal terhadap jadwal mingguan (misal dokter cuti, dinas luar, atau perubahan jam sesi temporer).
_Avoid_: Hapus jadwal master

**Practice Session**:
Blok waktu operasional poliklinik berkuota (misal Sesi Pagi 08:00 - 12:00) yang menerbitkan nomor urut antrian berurutan bagi pasien.
_Avoid_: Slot menit kaku, jam janji ketat

**Appointment Reschedule**:
Mekanisme pemindahan jadwal kunjungan pasien ke tanggal atau sesi praktik lain yang hanya diizinkan untuk encounter berstatus `planned` paling lambat H-3 jam sebelum jam mulai sesi.
_Avoid_: Cancel & daftar ulang manual, reschedule post-arrival

**Doctor Active Queue**:
Daftar antrian pasien pada portal dokter yang otomatis terfilter berdasarkan organisasi tenant, dokter yang login, poliklinik aktif, tanggal hari ini, dan sesi praktik berjalan.
_Avoid_: Raw patient list, global encounter dump

**Session Queue Code**:
Format nomor urut antrian terstruktur berbasis sesi (contoh: `INT-P-01` untuk Poli Penyakit Dalam Sesi Pagi) guna mencegah bentrok fisik nomor antrian antar sesi.
_Avoid_: Nomor urut global tanpa penanda sesi

**Reschedule Audit Trail**:
Pencatatan pemindahan jadwal dengan membatalkan encounter lama (`cancelled`, alasan reschedule) dan menerbitkan encounter baru dengan tautan `rescheduled_from_id` serta nomor antrian baru tanpa mengubah antrian pasien lain.
_Avoid_: Overwrite record encounter langsung tanpa jejak audit

**Multi-Session Daily Roster**:
Kemampuan dokter memiliki lebih dari satu blok sesi praktik dalam sehari, baik di poliklinik yang sama maupun poliklinik berbeda.
_Avoid_: Single-session constraint per day

**Attendance Gated Queue**:
Aturan ruang periksa dokter di mana hanya pasien dengan status kehadiran terverifikasi (`arrived` atau `triaged`) yang dapat dipanggil masuk antrian pemeriksaan aktif. Pasien `planned` dikelompokkan terpisah sebagai calon pasien belum hadir.
_Avoid_: Memanggil pasien yang belum check-in fisik di RS

**Hard Quota Cap**:
Batas maksimal kuota pasien per sesi praktik yang secara mutlak menolak pendaftaran baru ketika batas tercapai dan mengarahkan ke sesi atau hari berikutnya.
_Avoid_: Overbooking tak terbatas tanpa batas antrian

**Custom Practice Session**:
Sesi jadwal yang memiliki label sesi (contoh: "Pagi", "Sore", "Eksekutif") beserta rentang jam spesifik (`startTime` dan `endTime`, misal 08:30 - 11:30) yang dapat dikonfigurasi per dokter.
_Avoid_: Preset jam kaku global

**Schedule Bound Encounter**:
Kunjungan rawat jalan yang terikat langsung pada referensi `scheduleId`, tanggal periksa, dan sesi praktik guna menjaga integritas kuota serta relasi dokter pengganti.
_Avoid_: Kunjungan mengambang tanpa referensi sesi

**Reschedule Tri-Verification**:
Mekanisme verifikasi identitas pasien mandiri saat meminta pemindahan jadwal melalui pencocokan tiga kunci data: NIK, Tanggal Lahir, dan Nomor Antrian/Kode Booking.
_Avoid_: Verifikasi satu faktor rentan pembajakan

**No-Show Expiration**:
Penutupan otomatis status pendaftaran berstatus `planned` menjadi `cancelled` (alasan: "Tidak Hadir / No Show") ketika jam sesi praktik dokter telah berakhir.
_Avoid_: Status antrian menggantung tanpa kepastian




