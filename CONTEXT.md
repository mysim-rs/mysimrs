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




