# 🏥 SIMRS Junaraba — Sistem Informasi Manajemen Rumah Sakit

> **Modern, AI-Agentic Hospital Management Information System (SIMRS) fully integrated with Kemenkes SATUSEHAT (FHIR R4) & Multi-Facility Interoperability.**

[![Deploy with Vercel](https://vercel.com/button)](https://mysimrs.vercel.app)
[![Tests Status](https://img.shields.io/badge/Tests-97%20Passed%20%7C%200%20Failed-emerald)](https://github.com/mysim-rs/mysimrs)
[![Framework](https://img.shields.io/badge/Framework-TanStack%20Start%20(React%2019)-blue)](https://tanstack.com/start)
[![SATUSEHAT](https://img.shields.io/badge/SATUSEHAT-FHIR%20R4%20Compliant-teal)](https://satusehat.kemkes.go.id/)
[![AI Engine](https://img.shields.io/badge/AI%20Engine-LangGraph%20%2B%20GPT--5.6-purple)](https://langchain-ai.github.io/langgraphjs/)

---

## 🌟 Live Demo & Akses Sistem

- **🌐 Portal Publik / Pasien (AI Triase & Pendaftaran Antrian)**: [https://mysimrs.vercel.app](https://mysimrs.vercel.app)
- **🔐 Portal Petugas Medis & Staf RS**: [https://mysimrs.vercel.app/login](https://mysimrs.vercel.app/login) (atau via subdomain `petugas.mysimrs.vercel.app`)
- **📋 Kredensial Akun Staf (Dokter, Perawat, Farmasi, Admin, IT)**: Lihat [`AKUN_PETUGAS_SIMRS.md`](./AKUN_PETUGAS_SIMRS.md) (Password default: `123`).

---

## ✨ Fitur Unggulan

### 1. 🤖 Agentic AI Doctor Assistant & Public Triage
- **Public Triase & Booking Antrian**: Pasien dapat berkonsultasi keluhan secara mandiri, menerima rekomendasi poliklinik, mengecek jadwal dokter, mengecek kuota kamar rawat inap dengan proteksi privasi ganda, serta mendapatkan struk tiket antrian digital resmi.
- **BYOK (Bring Your Own Key) Doctor Examination**: Dokter dapat melakukan anamnesis cerdas didampingi asisten AI dengan multi-step reasoning.
- **Dynamic Terminology Engine**: Pencarian kode diagnosa ICD-10 (contoh: batuk pilek $\rightarrow$ `J00`, darah tinggi $\rightarrow$ `I10`) dan standar vital signs LOINC (Tekanan Darah, Nadi, Suhu, Pernapasan) secara dinamis tanpa hardcoded code list.

### 2. 🏥 Integrasi SATUSEHAT Kemenkes RI (FHIR R4)
- Sinkronisasi dua arah (*two-way sync*) otomatis untuk seluruh siklus pelayanan:
  - **Encounter** (`arrived` $\rightarrow$ `in-progress` $\rightarrow$ `finished`)
  - **Condition & Observation** (Diagnosa primer/sekunder & Tanda-tanda Vital)
  - **ServiceRequest** (Rujukan internal antar poli & rujukan eksternal antar RS)
  - **MedicationDispense** (Validasi dan penyerahan obat depo farmasi 2-tahap)
  - **Location & Organization** (Master fasilitas rumah sakit & sinkronisasi profil)

### 3. 🚑 Interoperabilitas Rujukan Multi-Fasilitas (RS A ↔ RS B)
- Dukungan alur transfer pasien antar rumah sakit secara *real-time*:
  - **RS A (Fasilitas Pengirim)** membuat permintaan rujukan eksternal.
  - **RS B (Fasilitas Rujukan Mitra)** menerima notifikasi rujukan masuk dan dapat menerima (*Accept*) atau menolak (*Reject*) dengan alasan klinis.
  - Dokter RS A dapat melakukan revisi jadwal/poli rujukan secara instan.
  - Penerimaan rujukan otomatis menerbitkan antrian baru di RS tujuan.

### 4. 💊 Depo Farmasi & Siklus Revisi E-Resep
- **2-Stage Dispensing**: Penyiapan obat (*Prepared*) dan Penyerahan obat kepada pasien (*Dispensed*).
- **Farmasi Issue Reporting**: Apoteker dapat melaporkan kendala stok kosong secara *real-time*; notifikasi interaktif langsung muncul di layar dokter untuk revisi e-resep satu-klik.

### 5. 🌐 Arsitektur Dual-Portal Domain & Subdomain
- **Domain Utama / Biasa** (`rumahsakit.com`): Khusus antarmuka publik pasien (AI Chat triase & pendaftaran antrian).
- **Subdomain Petugas** (`petugas.rumahsakit.com`): Terisolasi khusus staf medis dan administrasi rumah sakit dengan login terproteksi.

---

## 🏗️ Tech Stack

| Layer | Teknologi |
| :--- | :--- |
| **Framework Fullstack** | [TanStack Start](https://tanstack.com/start) (SSR + Server Functions) + [Nitro 3](https://nitro.build/) |
| **Frontend UI** | [React 19](https://react.dev/), [Tailwind CSS v4](https://tailwindcss.com/), [Shadcn UI Message Primitives](https://ui.shadcn.com/) |
| **AI & LLM Orchestration**| [LangGraph JS](https://langchain-ai.github.io/langgraphjs/), [LangChain Core](https://js.langchain.com/), OpenRouter API |
| **Database & ORM** | PostgreSQL, [Drizzle ORM](https://orm.drizzle.team/), [Drizzle Kit](https://orm.drizzle.team/kit-docs/overview) |
| **Authentication** | [Better Auth](https://www.better-auth.com/) (Role-based access control) |
| **State Management** | [Redux Toolkit](https://redux-toolkit.js.org/), [TanStack Router](https://tanstack.com/router) |
| **Runtime & Tooling** | [Bun](https://bun.sh/) (Package manager, runner, and test runner) |

---

## ⚡ Quick Start (< 5 Menit)

### 1. Prasyarat
- [Bun](https://bun.sh) (v1.2+)
- Database PostgreSQL (Lokal atau cloud seperti Neon/Supabase)

### 2. Kloning Repository & Install Dependensi
```bash
git clone https://github.com/mysim-rs/mysimrs.git
cd mysimrs
bun install
```

### 3. Konfigurasi Environment Variables
Salin file `.env.example` ke `.env.local`:
```bash
cp .env.example .env.local
```

Isi variabel utama pada `.env.local`:
```env
# Database Connection
DATABASE_URL="postgres://user:password@localhost:5432/mysimrs"

# Authentication Secret
BETTER_AUTH_SECRET="your-generated-secret-key-here"
BETTER_AUTH_URL="http://localhost:3000"

# AI Agent Engine (OpenRouter / Anthropic / OpenAI)
OPENROUTER_API_KEY="sk-or-v1-..."
OPENROUTER_MODEL="openai/gpt-5.6-luna"

# SATUSEHAT Staging Credentials (RS A & RS B)
SSP_ENV="sandbox"
SSP_ORG_A_ID="9fc9a46e-eee7-4081-a8ea-ac125554c278"
SSP_ORG_A_CLIENT_ID="your_client_id_rsa"
SSP_ORG_A_CLIENT_SECRET="your_client_secret_rsa"
SSP_ORG_B_ID="00fb83f8-e2b9-46ef-907d-d6c907915381"
SSP_ORG_B_CLIENT_ID="your_client_id_rsb"
SSP_ORG_B_CLIENT_SECRET="your_client_secret_rsb"
```

### 4. Setup Database & Inisialisasi Akun Staf
```bash
# Push schema tabel ke database
bun run db:push

# Inisialisasi seluruh akun dokter, perawat, farmasi, administrasi, dan IT
bun run seed:accounts
```

### 5. Jalankan Development Server
```bash
bun run dev
```
Buka [http://localhost:3000](http://localhost:3000) di browser Anda.

---

## 🧪 Pengujian & Verifikasi (Automated Test Suite)

Proyek ini dilengkapi dengan **97 automated end-to-end and integration tests** yang menguji seluruh alur klinis dan integrasi SATUSEHAT:

```bash
# Menjalankan seluruh test suite (97 passed / 0 failed)
bun test

# Menjalankan pengujian spesifik
bun test ./tests/ai-agent-triage.test.ts
bun test ./tests/doctor-ai-agent-e2e.test.ts
bun test ./tests/referral-workflow.test.ts
bun test ./tests/pharmacy-prescription-flow.test.ts
```

---

## 🚀 Deployment ke Vercel

SIMRS Junaraba telah dioptimasi untuk deployment instan di platform serverless **Vercel**:

```bash
# Login & deploy ke production
vercel --prod
```

### Panduan Domain Mapping di Vercel:
1. **Domain Publik**: Arahkan `rumahsakit.com` (atau `mysimrs.vercel.app`) ke project Vercel.
2. **Subdomain Petugas**: Tambahkan `petugas.rumahsakit.com` pada menu **Settings $\rightarrow$ Domains** di project yang sama.
3. Router aplikasi akan secara otomatis mengarahkan akses berdasarkan subdomain yang digunakan.

---

## 👥 Struktur Akun Demo Petugas

| Role | Akun Contoh | Password | Akses Halaman |
| :--- | :--- | :--- | :--- |
| **Dokter Umum** | `dokter.umum@rsa.local` | `123` | `/byok` (Poli Umum) |
| **Dokter Gigi** | `dokter.gigi@rsa.local` | `123` | `/byok` (Poli Gigi) |
| **Dokter Spesialis RS B** | `dokter.penyakitdalam@rsb.local` | `123` | `/byok` (Poli Penyakit Dalam RS B) |
| **Perawat Bangsal** | `perawat.mawar@rsa.local` | `123` | `/perawat` (Bangsal Mawar) |
| **Petugas Farmasi** | `farmasi@rsa.local` | `123` | `/farmasi` (Depo Obat & E-Resep) |
| **Petugas Loket** | `administrasi@rsa.local` | `123` | `/administrasi` (Admisi & Rujukan) |
| **Admin IT** | `it@rsa.local` | `123` | `/it` (Master SATUSEHAT Locations) |

> 📖 Untuk daftar lengkap seluruh 28 akun staf RS A dan RS B, silakan baca dokumentasi [`AKUN_PETUGAS_SIMRS.md`](./AKUN_PETUGAS_SIMRS.md).

---

## 📄 Lisensi
Hak Cipta © 2026 SIMRS Junaraba. Dikembangkan di bawah lisensi MIT.
