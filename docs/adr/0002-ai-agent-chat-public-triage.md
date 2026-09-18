# 0002: AI Agent Chat untuk Triase dan Pendaftaran Publik Multi-Tenant

## Konteks
Calon pasien/pengunjung umum mengakses SIMRS melalui subdomain rumah sakit masing-masing (misal: `rs-a.domain.com`) dan membutuhkan akses cepat untuk booking pemeriksaan, cek jadwal praktek dokter, dan informasi kamar rawat inap tanpa harus melalui proses login akun.

## Keputusan
1. **Public AI-First Landing**: Halaman root (`/`) untuk pengunjung non-autentikasi otomatis membuka antarmuka AI Agent Chat yang di-scope ke tenant RS bersangkutan via subdomain header. Staf internal RS tetap dapat mengakses aplikasi administratif melalui `/login`.
2. **State & Session Persistence**: Riwayat percakapan dan status state machine (NIK verification -> poli & doctor selection -> encounter queue creation) disimpan di database/Redis per `conversation_id`, memastikan kompatibilitas penuh dengan runtime serverless Vercel.
3. **Pendaftaran Pasien Mandiri (Self-Registration)**: Jika NIK pasien belum terdaftar di SIMRS atau SATUSEHAT, AI memandu input data demografi lengkap (nama, tanggal lahir, jenis kelamin, alamat, no telp) lalu mendaftarkannya ke master `patients` lokal dan SATUSEHAT FHIR.
4. **Verifikasi Privasi Rawat Inap**: Pencarian ruangan rawat inap mewajibkan parameter verifikasi ganda (Nama Lengkap + Tanggal Lahir / 4 digit NIK) untuk mencegah kebocoran data dan kerancuan identitas.
5. **Penjamin Layanan**: Fase 1 difokuskan pada antrian pasien Umum/Mandiri (non-BPJS).
6. **Rentang Booking Rawat Jalan**: Pasien dapat mendaftar antrian hari yang sama (H-0) maupun pendaftaran di muka (advance booking) hingga 7 hari ke depan (H+7).
7. **Protokol Kegawatdaruratan (Emergency Escalation)**: Jika keluhan pasien mengindikasikan kondisi red flag / darurat medis, AI wajib memprioritaskan peringatan segera menuju IGD serta menampilkan tombol darurat/nomor ambulans & WhatsApp RS.
8. **Proteksi Token & Rate Limiting**: Endpoint publik diproteksi rate limiting (maksimal 15 interaksi/menit per IP/sesi) untuk mencegah abuse kuota OpenRouter.
9. **Agent Tooling Harness**: AI Agent bertindak sebagai agent harness yang langsung memanggil internal service layer SIMRS (`patient.service.ts`, `encounter.service.ts`, `facility.service.ts`), sehingga nomor antrian, penjamin, dan sinkronisasi SATUSEHAT terpusat di backend SIMRS tanpa duplikasi logika.
10. **Retensi Percakapan (30 Hari)**: Riwayat chat publik otomatis dibersihkan/di-purge setelah 30 hari demi kepatuhan UU PDP dan privasi data medis.
11. **Strategi Model AI**: Menggunakan satu model utama (single primary model) via OpenRouter dengan prompt terstruktur dan fail-fast error handling.
12. **Komponen UI Interaktif (Rich Widgets)**: Respon chat mendukung komponen visual interaktif (Quick Reply Chips, Doctor Schedule Selector, Mini Registration Form, dan Struk Antrian Digital yang dapat diunduh/dicetak).
13. **Tone of Voice (Hospitality Medis)**: AI Agent berkomunikasi menggunakan Bahasa Indonesia formal yang ramah, sopan, empatik, dan terstruktur jelas.
14. **Sesi Klien (LocalStorage Persistence)**: Sesi percakapan diidentifikasi menggunakan UUID yang disimpan di `localStorage` browser agar percakapan tetap tersambung saat refresh.



