# 🏥 Daftar Akun Petugas SIM RS (RS A & RS B)

Dokumen ini berisi daftar lengkap akun petugas yang telah disiapkan (_seeded_) untuk keperluan pengujian dan operasional SIMRS, baik di **RS A (Fasilitas Utama)** maupun **RS B (Fasilitas Rujukan)**.

---

## 🔑 Kredensial Global (Default Password)

| Parameter                           | Nilai Default                      | Keterangan                                    |
| :---------------------------------- | :--------------------------------- | :-------------------------------------------- |
| **Password Semua Akun**             | `123`                              | Dikonfigurasi melalui `SEED_ACCOUNT_PASSWORD` |
| **URL Portal Petugas (Production)** | `https://mysimrs.vercel.app/login` | Atau via subdomain `petugas.domain.com`       |
| **URL Portal Petugas (Lokal)**      | `http://localhost:3000/login`      | Portal khusus staf medis & admin              |

---

## 🏢 1. Rumah Sakit A (RS JUNARABA - Fasilitas Utama)

### 🩺 Dokter Poliklinik (Role: `dokter`)

> Masuk langsung ke antarmuka **Pemeriksaan Dokter / BYOK Anamnesis AI**.

| Nama Dokter            | Email / Username                 | Password       | Poliklinik                |
| :--------------------- | :------------------------------- | :------------- | :------------------------ |
| dr. Andi               | `dokter.umum@rsa.local`          | `123`          | Poliklinik Umum           |
| drg. Budi              | `dokter.gigi@rsa.local`          | `123`          | Poliklinik Gigi           |
| dr. Citra, Sp.A        | `dokter.anak@rsa.local`          | `123`          | Poliklinik Anak           |
| dr. Dimas, Sp.PD       | `dokter.penyakitdalam@rsa.local` | `123`          | Poliklinik Penyakit Dalam |
| dr. Eka, Sp.OG         | `dokter.kebidanan@rsa.local`     | `123`          | Poliklinik Kebidanan      |
| Dokter Umum Utama RS A | `dokter@rsa.local`               | `SimrsDev123!` | Poliklinik Umum           |

---

### 💉 Perawat Rawat Inap & Triase (Role: `perawat`)

> Mengelola antrian triase pasien masuk, asesmen awal, dan monitoring bangsal rawat inap.

| Nama Petugas            | Email / Username            | Password       | Penempatan Bangsal      |
| :---------------------- | :-------------------------- | :------------- | :---------------------- |
| Perawat Ruang VIP       | `perawat.vip@rsa.local`     | `123`          | Bangsal VIP             |
| Perawat Bangsal Mawar   | `perawat.mawar@rsa.local`   | `123`          | Bangsal Mawar           |
| Perawat Bangsal Melati  | `perawat.melati@rsa.local`  | `123`          | Bangsal Melati          |
| Perawat Bangsal Anggrek | `perawat.anggrek@rsa.local` | `123`          | Bangsal Anggrek         |
| Perawat Umum RS A       | `perawat@rsa.local`         | `SimrsDev123!` | Triase IGD & Poliklinik |

---

### 💊 Farmasi / Apoteker (Role: `farmasi`)

> Menerima e-resep dokter, konfirmasi ketersediaan obat, laporkan kendala stok, dan penyerahan obat (stage 1 & 2) ke SATUSEHAT.

| Nama Petugas         | Email / Username    | Password       | Unit Kerja                 |
| :------------------- | :------------------ | :------------- | :------------------------- |
| Petugas Farmasi RS A | `farmasi@rsa.local` | `SimrsDev123!` | Depo Farmasi & Apotek RS A |

---

### 📋 Administrasi & Loket Pendaftaran (Role: `administrasi`)

> Mendaftarkan pasien baru, validasi NIK/IHS SATUSEHAT, cetak antrian manual, dan kelola rujukan keluar.

| Nama Petugas       | Email / Username         | Password       | Unit Kerja                 |
| :----------------- | :----------------------- | :------------- | :------------------------- |
| Petugas Loket RS A | `administrasi@rsa.local` | `SimrsDev123!` | Loket Admisi & Rekam Medis |

---

### 💻 IT & SATUSEHAT Integration (Role: `it`)

> Mengelola profil rumah sakit, integrasi FHIR API, pemetaan master lokasi poliklinik, dan sinkronisasi fasilitas.

| Nama Petugas | Email / Username | Password       | Unit Kerja               |
| :----------- | :--------------- | :------------- | :----------------------- |
| Tim IT RS A  | `it@rsa.local`   | `SimrsDev123!` | IT & SIMRS Administrator |

---

## 🏥 2. Rumah Sakit B (RS B - Fasilitas Rujukan Mitra)

### 🩺 Dokter Spesialis Rujukan RS B (Role: `dokter`)

> Menangani pasien rujukan eksternal dari RS A (terima/tolak rujukan) dan pemeriksaan spesialis.

| Nama Dokter      | Email / Username                 | Password       | Poliklinik                          |
| :--------------- | :------------------------------- | :------------- | :---------------------------------- |
| dr. Farhan       | `dokter.umum@rsb.local`          | `123`          | Poliklinik Umum                     |
| drg. Gita        | `dokter.gigi@rsb.local`          | `123`          | Poliklinik Gigi                     |
| dr. Hani, Sp.A   | `dokter.anak@rsb.local`          | `123`          | Poliklinik Anak                     |
| dr. Indra, Sp.PD | `dokter.penyakitdalam@rsb.local` | `123`          | Poliklinik Penyakit Dalam (Rujukan) |
| dr. Julia, Sp.OG | `dokter.kebidanan@rsb.local`     | `123`          | Poliklinik Kebidanan                |
| Dokter RS B      | `dokter@rsb.local`               | `SimrsDev123!` | Poliklinik Umum                     |

---

### 💉 Perawat RS B (Role: `perawat`)

| Nama Petugas            | Email / Username            | Password       | Penempatan Bangsal     |
| :---------------------- | :-------------------------- | :------------- | :--------------------- |
| Perawat Ruang VIP       | `perawat.vip@rsb.local`     | `123`          | Bangsal VIP (RS B)     |
| Perawat Bangsal Mawar   | `perawat.mawar@rsb.local`   | `123`          | Bangsal Mawar (RS B)   |
| Perawat Bangsal Melati  | `perawat.melati@rsb.local`  | `123`          | Bangsal Melati (RS B)  |
| Perawat Bangsal Anggrek | `perawat.anggrek@rsb.local` | `123`          | Bangsal Anggrek (RS B) |
| Perawat RS B            | `perawat@rsb.local`         | `SimrsDev123!` | Triase & IGD RS B      |

---

### 💊 Farmasi, Administrasi & IT RS B

| Role             | Nama Petugas         | Email / Username         | Password       | Unit Kerja                    |
| :--------------- | :------------------- | :----------------------- | :------------- | :---------------------------- |
| **Farmasi**      | Petugas Farmasi RS B | `farmasi@rsb.local`      | `SimrsDev123!` | Depo Farmasi RS B             |
| **Administrasi** | Petugas Loket RS B   | `administrasi@rsb.local` | `SimrsDev123!` | Loket Rujukan Masuk RS B      |
| **IT RS**        | Tim IT RS B          | `it@rsb.local`           | `SimrsDev123!` | IT & Integrasi SATUSEHAT RS B |

---

## 🔄 Cara Menjalankan Seed Ulang Akun

Jika database PostgreSQL di-reset atau menggunakan database baru di cloud (Vercel/Neon/Supabase), jalankan perintah berikut untuk menginisialisasi seluruh akun di atas:

```bash
bun run seed:accounts
```
