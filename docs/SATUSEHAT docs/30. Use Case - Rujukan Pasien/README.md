# SATUSEHAT FHIR Collection: 30. Use Case - Rujukan Pasien

Dokumentasi teknis ringkas dan ramah konteks LLM/AI untuk Postman Collection **"30. Use Case - Rujukan Pasien"** (Standar Kemenkes SATUSEHAT FHIR R4).

---

## 1. Ringkasan & Arsitektur Alur Rujukan

Koleksi ini merepresentasikan interoperabilitas rujukan antar-Faskes (Fasilitas Pelayanan Kesehatan) terintegrasi dengan SATUSEHAT dan bridging BPJS Kesehatan (PCare/VClaim).

```
[Faskes Perujuk]                     [SATUSEHAT Platform]                  [Faskes Rujukan]
       │                                       │                                   │
       ├─ (1) Task: Pra Permintaan ───────────►│                                   │
       ├─ (2) Task: Pencarian Kandidat ───────►│                                   │
       │                                       │                                   │
       │   [Rawat Inap / Rawat Darurat]        │                                   │
       ├─ (3a) Bundle Task Approval ──────────►│                                   │
       │                                       ├─────── Notification / Polling ───►│
       │                                       │◄────── (3b) Task: Accept/Reject ──┤
       │◄── (3c) Get Status Task ──────────────┤                                   │
       │                                       │                                   │
       │   [Eksekusi Pengiriman Rujukan]       │                                   │
       ├─ (4) ServiceRequest (+CarePlan) ─────►│                                   │
       │                                       │◄────── (5) Get ServiceRequest ────┤
       │                                       │◄────── (6) Encounter (Kunjungan) ─┤
```

### Klasifikasi Skenario Rujukan
1. **Rawat Jalan (Rajal)**: Langsung kirim Bundle `ServiceRequest` + `CarePlan` (berisi referensi data pendukung). Faskes rujukan melakukan pencarian via nomor rujukan SATUSEHAT / PCare dan membuat `Encounter`.
2. **Rawat Inap (Ranap)**: Faskes perujuk mengajukan kandidat via `Task` approval bundle ke beberapa kandidat faskes rujukan. Faskes rujukan merespons dengan status `accepted` atau `rejected`. Setelah ada persetujuan, perujuk membuat `ServiceRequest` resmi.
3. **Rawat Darurat (IGD/Emergency)**: Mirip Ranap dengan alur fast-track / konfirmasi cepat sebelum transfer pasien darurat.

---

## 2. Struktur Modul Koleksi

| Modul | Jml Request | Deskripsi Singkat |
|---|:---:|---|
| **O-Auth2** | 1 | Autentikasi OAuth2 client_credentials Kemenkes |
| **BPJS FHIR** | 22 | Bridging query identitas (Patient, Practitioner, Org, RME, Encounter, Nomor Rujukan) |
| **Data Pendukung Rujukan** | 107 | Setup Master Data Faskes, Pelayanan, Encounter IGD, Triage, Vital Signs, Lab, Radiologi, EKG, Terapi |
| **Contoh Rujukan: Rawat Jalan** | 10 | Workflow pra-kandidat, pencarian kandidat, pengiriman rujukan Bundle Rajal & registrasi di rujukan |
| **Contoh Rujukan: Rawat Inap** | 16 | Workflow multi-faskes approval Task (Accept/Reject), ServiceRequest Ranap, & registrasi |
| **Contoh Rujukan: Rawat Darurat** | 15 | Workflow approval cepat transfer darurat, ServiceRequest IGD, & registrasi |
| **Total** | **171** | |

---

## 3. Parameter & Environment Variables Penting

| Variable | Fungsi | Contoh Nilai |
|---|---|---|
| `{{auth_url}}` | Endpoint token SATUSEHAT | `https://api-satusehat.kemkes.go.id/oauth2/v1` |
| `{{base_url}}` | Base URL FHIR API | `https://api-satusehat.kemkes.go.id/fhir-r4/v1` |
| `{{token}}` | Bearer Access Token | Auto-generated via OAuth2 |
| `{{Org_Id_Perujuk}}` | SATUSEHAT Org ID Faskes Pengirim | `100025616` |
| `{{Org_Id_Rujukan_1}}` | SATUSEHAT Org ID Faskes Penerima | `100025617` |
| `{{Patient_Id}}` | SATUSEHAT Patient ID | `P02428473601` |
| `{{ReferralNumberPCare}}` | Nomor Rujukan PCare/BPJS | `0114U0010124P000001` |
| `{{ReferralNumberSATUSEHAT}}` | Nomor Rujukan SATUSEHAT | `REF-2024-XXXXX` |

---

## 4. Tabel Endpoint Koleksi

### A. Autentikasi (OAuth2)
| Modul / Request | Method | Endpoint Path | Keterangan |
|---|:---:|---|---|
| O-Auth2 / Generate Token | `POST` | `/accesstoken?grant_type=client_credentials` | Mendapatkan access token |

---

### B. BPJS FHIR (Query Bridging & Verifikasi)
| Modul / Sub-folder | Method | Endpoint Path & Query Filter | Keterangan |
|---|:---:|---|---|
| Patient | `GET` | `/Patient/{id}` | Query profil pasien by SATUSEHAT ID |
| Patient | `GET` | `/Patient?identifier=https://fhir.kemkes.go.id/id/nik|{nik}` | Cari ID pasien by NIK |
| Patient | `GET` | `/Patient?identifier=...&name={name}&birthdate={yyyy-mm-dd}` | Verifikasi NIK, nama, tgl lahir |
| Patient | `GET` | `/Patient?name={name}&birthdate={yyyy-mm-dd}&gender={gender}` | Verifikasi nama, tgl lahir, gender |
| Practitioner | `GET` | `/Practitioner/{id}` | Detail dokter/nakes by ID |
| Practitioner | `GET` | `/Practitioner?identifier=https://fhir.kemkes.go.id/id/nik|{nik}` | Cari dokter by NIK |
| Practitioner | `GET` | `/Practitioner?identifier=...&name={name}&birthdate={dob}` | Verifikasi dokter by NIK & nama |
| PractitionerRole | `GET` | `/PractitionerRole/{id}` | Detail hak & peran spesialis dokter |
| PractitionerRole | `GET` | `/PractitionerRole?identifier=https://fhir.kemkes.go.id/id/nik|{nik}` | Peran dokter by NIK |
| Organization | `GET` | `/Organization/{id}` | Profil Faskes by SATUSEHAT ID |
| Organization | `GET` | `/Organization?name={name}` | Pencarian Faskes by Nama |
| Organization | `GET` | `/Organization?type={code}` | Pencarian Faskes by Tipe Faskes |
| RME | `GET` | `/Encounter?service-provider={orgId}&date={date}` | Riwayat encounter Faskes by tanggal |
| RME | `GET` | `/Encounter?service-provider={orgId}&date=ge{d1}&date=le{d2}` | Riwayat encounter rentang waktu |
| RME | `GET` | `/Encounter/{id}/` | Ekstraksi seluruh bundle data satu encounter |
| RME | `GET` | `/Patient/{id}/` | Ekstraksi seluruh riwayat klinis pasien |
| Encounter | `GET` | `/Encounter?subject={patientId}` | Riwayat kunjungan pasien |
| Rujukan | `GET` | `/ServiceRequest?identifier=http://sys-ids.kemkes.go.id/referral-number|{no}` | Cek rujukan by Nomor Rujukan Nasional |
| Rujukan | `GET` | `/ServiceRequest?_id={id}&subject={pid}&_include=ServiceRequest:supportingInfo` | Ambil data rujukan beserta dokumen pendukung |

---

### C. Data Pendukung Rujukan (Master & Clinical Records)
Modul ini digunakan faskes perujuk untuk mencatat rekam medis awal yang nantinya direferensikan ke dalam rujukan.

| Kategori / Sub-modul | Method | Resource FHIR | Deskripsi & Parameter Kunci |
|---|:---:|---|---|
| **00. Struktur Organisasi & Lokasi** | `POST` | `/Organization` | Buat hierarki Divisi Pelayanan & IGD Faskes |
| | `POST` | `/Location` | Buat master lokasi Ruang Tindakan, Ruang Tunggu, IGD |
| **01. Master Pasien & Nakes** | `GET` | `/Patient`, `/Practitioner` | Verifikasi IHS Number pasien & dokter penanggung jawab |
| **02. Registrasi Encounter** | `POST` | `/Encounter` | Registrasi awal kedatangan pasien di IGD perujuk (`class: EMER`) |
| **03. Data Triase IGD** | `POST` | `/Observation` | Status triage (Emergency Priority, Category triage) |
| | `POST` | `/Condition` | Diagnosis triase / keluhan darurat |
| **04. Anamnesis & Fisik** | `POST` | `/Observation` | Keluhan utama, skala nyeri (NRS/VAS), GCS, TTV (TD, HR, RR, Suhu), Antropometri (TB, BB, IMT) |
| | `POST` | `/Condition` | Riwayat penyakit terdahulu |
| | `POST` | `/AllergyIntolerance` | Riwayat alergi (obat/makanan) |
| | `POST` | `/Observation` | Pemeriksaan Fisik Head to Toe (Mata, THT, Thoraks, Abdomen, Ekstremitas, dll.) |
| **04. Penunjang Lab** | `POST` | `/ServiceRequest` | Permintaan tes lab (GDS, GDP, G2PP, HbA1c) |
| | `POST` | `/Specimen` | Pencatatan sampel spesimen darah |
| | `POST` | `/Observation` | Hasil nilai parameter laboratorium |
| | `POST` | `/DiagnosticReport` | Laporan hasil interpretasi laboratorium |
| **04. Penunjang Radiologi** | `POST` | `/Procedure` | Status persiapan pasien / puasa radiologi |
| | `POST` | `/ServiceRequest` | Order pemeriksaan radiologi / USG (SATUSEHAT & MWL DICOM) |
| | `GET` | `/ImagingStudy` | Ambil data studi radiologi by Accession Number (`acsn`) |
| | `POST` | `/DiagnosticReport` | Laporan hasil imaging USG |
| **04. EKG, Farmasi & Diagnosis** | `POST` | `/Procedure`, `/Observation` | Tindakan rekam EKG & observasi gelombang |
| | `POST` | `/MedicationRequest` | Resep obat rujukan/jalan |
| | `POST` | `/MedicationDispense` | Pengeluaran obat dari farmasi |
| | `POST` | `/MedicationAdministration` | Pemberian obat ke pasien |
| | `POST` | `/Condition` | Diagnosis utama/masuk (`encounter-diagnosis`) |

---

### D. Workflow Rujukan: Rawat Jalan (Rajal)
Alur rujukan elektif rawat jalan antar-faskes tingkat 1 ke tingkat lanjut atau antar-RS.

| Tahap | Aktor | Method | Endpoint Path | Deskripsi Transaksi |
|---|---|:---:|---|---|
| **01. Pra Permintaan** | Faskes Perujuk | `POST` | `/Task` | Task inisiasi kebutuhan rujukan |
| **02. Permintaan Kandidat** | Faskes Perujuk | `POST` | `/Task` | Task pencarian Faskes Rujukan kandidat |
| | Faskes Perujuk | `GET` | `/Task?_id={id}` | Ambil list kandidat Faskes hasil komputasi |
| **03. Pengiriman Rujukan** | Faskes Perujuk | `POST` | `/` *(Batch/Transaction)* | **Bundle FHIR**: Membuat `ServiceRequest` rujukan + `CarePlan` rujukan sekaligus |
| | Faskes Perujuk | `GET` | `/ServiceRequest/{id}` | Verifikasi ServiceRequest rujukan yang terbentuk |
| **03. Penerimaan Rujukan** | Faskes Rujukan | `GET` | `/ServiceRequest?identifier=...referral-number-satusehat|{no}` | Cari data rujukan by nomor SATUSEHAT |
| | Faskes Rujukan | `GET` | `/ServiceRequest?identifier=...referral-number-pcare|{no}` | Cari data rujukan by nomor PCare |
| | Faskes Rujukan | `GET` | `/ServiceRequest?_id={id}&subject={pid}&_include=ServiceRequest:supportingInfo` | Tarik berkas & dokumen rekam medis pendukung |
| | Faskes Rujukan | `GET` | `/CarePlan?_id={id}&subject={pid}&_include=CarePlan:condition&_include=CarePlan:supportingInfo` | Tarik rencana asuhan & data klinis pasien |
| | Faskes Rujukan | `POST` | `/Encounter` | Registrasi `Encounter` rujukan masuk (`class: AMB`) |

---

### E. Workflow Rujukan: Rawat Inap (Ranap)
Alur rujukan alih rawat inap dengan mekanisme konfirmasi slot & kesiapan faskes rujukan.

| Tahap | Aktor | Method | Endpoint Path | Deskripsi Transaksi |
|---|---|:---:|---|---|
| **01-02. Kandidat** | Faskes Perujuk | `POST`/`GET` | `/Task` | Pra-permintaan dan pencarian faskes rujukan kandidat |
| **03. Pengiriman Tugas** | Faskes Perujuk | `POST` | `/` *(Bundle)* | Kirim Bundle `Task` Approval, `CarePlan`, dan Task Rekomendasi ke Faskes tujuan |
| | Faskes Perujuk | `PATCH` | `/Task/{id}` | Batalkan Task (`status: cancelled`) jika dialihkan |
| **03. Respon Rujukan** | Faskes Rujukan | `GET` | `/Task?owner={orgId}&code=referral-approval-request&_include=Task:based-on` | Faskes rujukan memeriksa daftar permintaan rujukan masuk |
| | Faskes Rujukan 1 | `PATCH` | `/Task/{id}` | Menyetujui rujukan (`output: accepted`) |
| | Faskes Rujukan 2/3 | `PATCH`/`PUT` | `/Task/{id}` | Menolak rujukan (`output: rejected`, alasan penuh/fasilitas tidak memadai) |
| | Faskes Perujuk | `GET` | `/Task?code=referral-approval-request&requester={orgId}` | Perujuk memantau status persetujuan faskes |
| **04. Finalisasi Rujukan** | Faskes Perujuk | `POST` | `/ServiceRequest` | Terbitkan `ServiceRequest` resmi ke faskes yang menerima |
| | Faskes Perujuk | `GET` | `/ServiceRequest/{id}` | Cek status ServiceRequest |
| **04. Penerimaan Pasien** | Faskes Rujukan | `GET` | `/ServiceRequest?_id={id}&subject={pid}&_include=ServiceRequest:supportingInfo` | Download dokumen rujukan & clinical summary |
| | Faskes Rujukan | `GET` | `/CarePlan?_id={id}&...` | Sinkronisasi CarePlan rawat inap |
| | Faskes Rujukan | `POST` | `/Encounter` | Registrasi kunjungan rawat inap (`class: IMP`) |

---

### F. Workflow Rujukan: Rawat Darurat (IGD)
Alur darurat medik/emergency transfer antar-UGD/IGD RS.

| Tahap | Aktor | Method | Endpoint Path | Deskripsi Transaksi |
|---|---|:---:|---|---|
| **01-02. Kandidat** | Faskes Perujuk | `POST`/`GET` | `/Task` | Pra-permintaan & pencarian IGD terdekat berfasilitas cukup |
| **03. Pengiriman Tugas** | Faskes Perujuk | `POST` | `/` *(Bundle)* | Kirim Bundle `Task` kegawatdaruratan & `CarePlan` stabilisasi |
| | Faskes Perujuk | `PATCH` | `/Task/{id}` | Batalkan tugas bila kondisi pasien berubah |
| **03. Konfirmasi IGD** | Faskes Rujukan | `GET` | `/Task?owner={orgId}&code=referral-approval-request&_include=Task:based-on` | Pantau notifikasi pasien gawat darurat masuk |
| | Faskes Rujukan | `PATCH` | `/Task/{id}` | Konfirmasi penerimaan (`output: accepted`) |
| | Faskes Perujuk | `GET` | `/Task?code=referral-approval-request&requester={orgId}` | Perujuk memastikan kesiapan tim resusitasi penerima |
| **04. Pembuatan Rujukan** | Faskes Perujuk | `POST` | `/ServiceRequest` | Buat order rujukan darurat |
| **04. Penerimaan IGD** | Faskes Rujukan | `GET` | `/ServiceRequest?identifier=...` | Verifikasi no rujukan PCare/SATUSEHAT |
| | Faskes Rujukan | `GET` | `/ServiceRequest?...&_include=ServiceRequest:supportingInfo` | Tarik resume triase & hasil TTV darurat perujuk |
| | Faskes Rujukan | `POST` | `/Encounter` | Registrasi IGD rujukan masuk (`class: EMER`) |

---

## 5. Panduan Singkat untuk AI / Developer

1. **Format Identifikasi**:
   - NIK Pasien / Nakes: `https://fhir.kemkes.go.id/id/nik`
   - Nomor Rujukan SATUSEHAT: `http://sys-ids.kemkes.go.id/referral-number-satusehat`
   - Nomor Rujukan PCare: `http://sys-ids.kemkes.go.id/referral-number-pcare`
2. **Keterkaitan Resource (FHIR References)**:
   - `CarePlan` mengikat `supportingInfo` (Observation fisik, TTV, DiagnosticReport Lab/Radiologi) dan `condition` (Diagnosis awal).
   - `ServiceRequest` merujuk `subject` (Patient), `requester` (Organization perujuk), `performer` (Organization tujuan), dan `basedOn` (CarePlan/Task).
   - `Task` approval menggunakan code `referral-approval-request` dengan output value coding `accepted` atau `rejected`.
3. **Payload Bundle**:
   - Pengiriman rujukan menggunakan FHIR Transaction Bundle (`type: "transaction"`), memastikan atomisitas create `ServiceRequest` dan `CarePlan`.
