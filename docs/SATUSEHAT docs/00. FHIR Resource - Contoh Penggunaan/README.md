# SATUSEHAT FHIR R4 — Postman Collection Reference Guide
> **File Sumber**: `00. FHIR Resource - Contoh Penggunaan.postman_collection.json` (7.28 MB)  
> **Standar**: HL7 FHIR Release 4 (R4) v4.0.1 | **Kementerian Kesehatan Republik Indonesia (Kemenkes RI)**  
> **Karakteristik Dokumen**: Padat, terstruktur, ramah token LLM/AI (menggantikan parsing file JSON mentah 7MB+ menjadi referensi semantik cepat).

---

## 1. Ringkasan Eksekutif & Statistik Koleksi

| Metrik | Nilai | Catatan |
|---|---|---|
| **Total Request** | 193 requests | 33 FHIR Resources + OAuth2 + Error Examples |
| **Distribusi HTTP Method** | GET (89), POST (57), PUT (24), PATCH (23) | Mendukung siklus CRUD + JSON Patch RFC 6902 |
| **Autentikasi** | OAuth 2.0 Client Credentials | Bearer Token (`/accesstoken`) |
| **Format Payload** | `application/json` & `application/json-patch+json` | Sesuai profil interoperabilitas Satu Sehat |
| **Kategori Fungsional** | 6 Klaster Bisnis | Master Data, Pelayanan Klinis, Farmasi, Penunjang, Imunisasi, Finansial/Klaim |

---

## 2. Autentikasi & Variabel Lingkungan

### 2.1 Alur Autentikasi OAuth 2.0
- **Endpoint**: `POST {{auth_url}}/accesstoken?grant_type=client_credentials`
- **Header**: `Content-Type: application/x-www-form-urlencoded`
- **Body**:
  - `client_id`: `{{client_id}}`
  - `client_secret`: `{{client_secret}}`
- **Postman Test Script (Token Handler)**:
  ```javascript
  var data = pm.response.json();
  pm.environment.set("token", data.access_token);
  ```
- **Header Standar Semua Request FHIR**:
  ```http
  Authorization: Bearer {{token}}
  Content-Type: application/json
  ```
  *(Khusus method `PATCH`: `Content-Type: application/json-patch+json`)*

### 2.2 Variabel Kunci Postman (Environment Variables)
```
# Konfigurasi Koneksi
{{auth_url}}                 : URL endpoint auth (Dev/Staging/Prod)
{{base_url}}                 : URL FHIR API (e.g., https://api-satusehat-stg.dto.kemkes.go.id/fhir-r4/v1)
{{client_id}}                : OAuth Client ID dari Portal Satu Sehat
{{client_secret}}            : OAuth Client Secret
{{token}}                    : Bearer access token (disimpan dinamis)

# Identitas Faskes & Master Data
{{Org_id}}                   : Organization ID Faskes (Kemenkes IHS)
{{Org_BPJS}}                 : ID Organisasi BPJS Kesehatan
{{Org_Asuransi}}             : ID Organisasi Asuransi Swasta
{{Practitioner_id}}          : IHS ID Tenaga Medis (Dokter/Perawat)
{{Patient_id}}               : IHS ID Pasien (format: P...)
{{Location_id}}              : ID Ruangan/Poli di Faskes

# Konteks Kunjungan & Klinis
{{Encounter_uuid}} / {{Encounter_id}} : ID Kunjungan/Rawat
{{Condition_id}}             : ID Diagnosis
{{Observation_id}}           : ID Pemeriksaan/Tanda Vital
{{ServiceRequest_id}}        : ID Order Lab/Rad/Rujukan
{{DiagnosticReport_id}}      : ID Hasil Pemeriksaan Penunjang

# Keuangan & Asuransi
{{Coverage_id}}              : ID Kepesertaan Asuransi
{{CoverageEligibilityRequest_id}} : ID Permintaan SEP
{{Claim_id}}                 : ID Klaim BPJS/Asuransi
{{Account_id}}               : ID Billing Pasien
{{Invoice_id}}               : ID Faktur
```

---

## 3. Konvensi & Standar Data Satu Sehat

### 3.1 Namespace & Identifier Systems
| Tipe Entitas | URL System Identifier | Contoh Nilai |
|---|---|---|
| **NIK Pasien** | `https://fhir.kemkes.go.id/id/nik` | `3171010101900001` |
| **NIK Ibu (Bayi)** | `https://fhir.kemkes.go.id/id/nik-ibu` | `3271010101850002` |
| **IHS Number (Pasien/Nakes)** | `https://fhir.kemkes.go.id/id/ihs-number` | `100000030009` / `P02280547535` |
| **Internal Faskes Resource** | `http://sys-ids.kemkes.go.id/<resource>/{{Org_id}}` | ID lokal rekam medis/registrasi faskes |
| **Accession Number (Lab/Rad)** | `http://sys-ids.kemkes.go.id/acsn/{{Org_id}}` | `LAB-2024-00123` |
| **No. Rujukan Nasional** | `http://sys-ids.kemkes.go.id/referral-number` | `1000000005` |
| **No. Peserta Asuransi/BPJS**| `https://sys-ids.kemkes.go.id/insurance-subscriber/{{Org_BPJS}}` | `0001234567890` |
| **No. Klaim / SEP** | `http://sys-ids.kemkes.go.id/claim-number/{{Org_BPJS}}` | `SEP-0123R001...` |

### 3.2 Sistem Terminologi & Koding Medis
- **Diagnosis**: ICD-10 (`http://hl7.org/fhir/sid/icd-10`)
- **Tindakan / Prosedur**: ICD-9-CM (`http://hl7.org/fhir/sid/icd-9-cm`)
- **Observasi & TTV**: LOINC (`http://loinc.org`) & SNOMED CT (`http://snomed.info/sct`)
- **Obat & Bahan Medis**: Kamus Farmasi dan Alat Kesehatan (KFA) (`http://sys-ids.kemkes.go.id/kfa`) & ATC (`http://www.whocc.no/atc`)
- **Satuan Ukur**: UCUM (`http://unitsofmeasure.org`)
- **Radiologi / DICOM**: DICOM Ontology (`http://dicom.nema.org/resources/ontology/DCM`, `urn:dicom:uid`)
- **Klaim / Tarif**: INA-CBG v5 (`http://terminology.kemkes.go.id/CodeSystem/inacbg-v5`), KPTL, SAC, Tarif Kelas.

### 3.3 Spesifikasi JSON-Patch (RFC 6902)
Digunakan untuk operasi `PATCH` pada resource (misal update status kunjungan atau menambahkan item array):
```json
[
  {
    "op": "replace",
    "path": "/status",
    "value": "finished"
  },
  {
    "op": "add",
    "path": "/period/end",
    "value": "2024-01-31T15:30:00+07:00"
  }
]
```

---

## 4. Alur Integrasi Klinis & Dependensi Resource

```
[Autentikasi] -> POST /accesstoken -> {{token}}
       |
[Master Data Setup]
  ├── Organization (Faskes/Sub-unit)
  ├── Location (Gedung, Ruang Poli, Rawat Inap)
  ├── Practitioner (Lookup Dokter/Perawat by NIK)
  └── Patient (Lookup by NIK / NIK Ibu atau Create)
       |
[Kunjungan / Encounter]
  ├── POST Encounter (status: arrived / in-progress)
  └── [Pelayanan Medis Saat Encounter]:
        ├── Condition (Diagnosis Masuk / Utama / Sekunder)
        ├── Observation - TTV (Suhu, TD, Nadi, Respirasi, SpO2)
        ├── Procedure (Tindakan Medis ICD-9-CM)
        ├── Composition (Edukasi, Diet, Resume Medis)
        ├── ClinicalImpression & CarePlan (Rencana Perawatan)
        ├── ServiceRequest (Order Lab/Rad/Rujukan)
        │     └── Specimen -> DiagnosticReport / ImagingStudy
        ├── MedicationRequest (Resep Elektronik KFA)
        │     └── MedicationDispense (Penyerahan Obat)
        └── Immunization (Imunisasi Rutin/Dasar/Khusus + KIPI)
       |
[Kepulangan & Billing]
  ├── PUT/PATCH Encounter (status: finished, dischargeDisposition)
  └── [Klaim & Finansial]:
        ├── Coverage (Cek Hak Kepesertaan BPJS / Asuransi)
        ├── CoverageEligibilityRequest/Response (Penerbitan SEP)
        ├── Account & ChargeItem (Rincian Biaya Tindakan & Obat)
        ├── Invoice & Claim (Pengajuan Klaim INA-CBG / Tagihan)
        └── ClaimResponse, PaymentReconciliation, PaymentNotice
```

---

## 5. Direktori Lengkap FHIR Resource (33 Resources)

### 5.1 Klaster Master Data & Demografi

#### 1. Patient
*Menangani data demografi pasien yang terhubung ke Dukcapil via IHS.*
- `GET /Patient?identifier=https://fhir.kemkes.go.id/id/nik|{nik}` : Cari IHS pasien via NIK.
- `GET /Patient?name={nama}&birthdate={yyyy-mm-dd}&gender={male|female}` : Cari via nama, tanggal lahir, jenis kelamin.
- `GET /Patient?identifier=https://fhir.kemkes.go.id/id/nik-ibu|{nik_ibu}` : Cari bayi via NIK ibu.
- `POST /Patient` : Daftarkan/validasi IHS pasien baru via NIK.
- `POST /Patient` (Newborn) : Daftarkan bayi baru lahir via NIK ibu.
- `PATCH /Patient/{id}` : Perbarui data kontak/telepon/alamat pasien.

#### 2. Practitioner
*Pencarian data tenaga kesehatan resmi (Dokter, Perawat, Bidan) terdaftar Kemenkes.*
- `GET /Practitioner?identifier=https://fhir.kemkes.go.id/id/nik|{nik}` : Dapatkan IHS Nakes berdasarkan NIK.
- `GET /Practitioner?name={nama}&identifier=...` : Cari by kombinasi nama & NIK.
- `GET /Practitioner?name={nama}&gender={gender}&birthdate={tgl}` : Cari by biodata lengkap.

#### 3. Organization
*Hierarki organisasi: dari Dinkes/Korporasi, Rumah Sakit/Klinik, hingga Departemen/Instalasi.*
- `POST /Organization` : Buat subunit/instalasi (misal: Instalasi Rawat Jalan, Radiologi).
- `GET /Organization/{id}` : Detail organisasi via IHS ID.
- `GET /Organization?partof={id_induk}` : Daftar unit bawahan (hierarki faskes).
- `GET /Organization?name={nama}` : Cari via nama organisasi.
- `PUT /Organization/{id}` : Update informasi kontak/alamat/nama organisasi.
- `PATCH /Organization/{id}` : Patch spesifik atribut organisasi.

#### 4. Location
*Lokasi fisik layanan: Gedung, Lantai, Ruang Periksa, Tempat Tidur.*
- `POST /Location` : Tambah ruang/lokasi layanan dengan relasi ke `managingOrganization`.
- `GET /Location?identifier={sys}|{id}` : Cari lokasi via kode internal SIMRS.
- `GET /Location?organization={{Org_id}}` : Daftar seluruh ruang milik faskes.
- `GET /Location/{id}` : Detail lokasi fisik.
- `PUT /Location/{id}` / `PATCH /Location/{id}` : Update kapasitas/status operasional lokasi.

#### 5. RelatedPerson
*Pihak terkait pasien: orang tua bayi, wali, penanggung jawab.*
- `POST /RelatedPerson` : Hubungkan relasi bayi dan NIK Ibu (relationship: `MTH` - Mother).
- `GET /RelatedPerson?identifier=https://fhir.kemkes.go.id/id/nik|{nik}` : Cari data wali via NIK.
- `PUT /RelatedPerson/{id}` / `PATCH /RelatedPerson/{id}` : Update data relasi keluarga.

---

### 5.2 Klaster Kunjungan & Rekam Medis Klinis

#### 6. Encounter
*Inti episode kunjungan pasien (Rawat Jalan, IGD, Rawat Inap).*
- `POST /Encounter` : Buka kunjungan baru (`status: arrived` atau `in-progress`).
- `GET /Encounter/{id}` : Ambil data kunjungan spesifik.
- `GET /Encounter?subject={patient_id}` : Riwayat kunjungan pasien.
- `PUT /Encounter/{id}` (Update In-progress) : Pasien sedang dilayani dokter/di poli.
- `PUT /Encounter/{id}` (Update Finished) : Tutup kunjungan (`status: finished`, waktu keluar).
- `PUT /Encounter/{id}` (dischargeDisposition) : Cara keluar (pulang sembuh, rujuk, meninggal).
- `PATCH /Encounter/{id}` : Patch status, array diagnosis, atau relasi `Account`.

#### 7. Condition
*Mencatat keluhan, diagnosis kerja, diagnosis akhir (ICD-10).*
- `POST /Condition` (Diagnosis) : Catat diagnosis ICD-10 (category: `encounter-diagnosis`).
- `POST /Condition` (Meninggalkan Faskes) : Kondisi saat keluar faskes (sembuh/perbaikan/meninggal).
- `GET /Condition?subject={patient_id}` / `GET /Condition?encounter={enc_id}` : Riwayat diagnosis pasien/kunjungan.
- `PUT /Condition/{id}` / `PATCH /Condition/{id}` : Koreksi/update status klinis (`active`/`resolved`).

#### 8. Observation - TTV
*Tanda-tanda vital (Tekanan Darah, Nadi, Pernapasan, Suhu, SpO2, Antropometri).*
- `POST /Observation` : Submit tanda vital berbasis kode LOINC (e.g. `8480-6` Systolic, `8310-5` Body temp).
- `GET /Observation?subject={patient_id}` / `?encounter={enc_id}` : Riwayat observasi TTV.
- `GET /Observation?based-on={service_request_id}` : Hasil observasi berbasis permintaan pemeriksaan.
- `PUT /Observation/{id}` / `PATCH /Observation/{id}` : Perbarui data hasil observasi.

#### 9. Procedure
*Tindakan medis operatif dan non-operatif berbasis ICD-9-CM.*
- `POST /Procedure` : Catat tindakan medis (kode ICD-9-CM, performer: dokter, waktu tindakan).
- `GET /Procedure?subject={patient_id}` / `?encounter={enc_id}` : Daftar tindakan pasien.
- `PUT /Procedure/{id}` / `PATCH /Procedure/{id}` : Update deskripsi/status tindakan (`completed`).

#### 10. Composition
*Dokumen klinis terstruktur (Resume Medis, Edukasi Diet, Discharge Summary).*
- `POST /Composition` : Submit dokumen ringkasan (tipe dokumen LOINC, section text & reference).
- `GET /Composition?subject={patient_id}` / `?encounter={enc_id}` : Cari resume medis kunjungan.
- `PUT /Composition/{id}` / `PATCH /Composition/{id}` : Revisi dokumen resume.

#### 11. ClinicalImpression
*Penilaian klinis holistik / evaluasi berkala oleh dokter penanggung jawab.*
- `POST /ClinicalImpression` : Catat asesmen dokter terhadap progres pasien.
- `GET /ClinicalImpression?subject={patient_id}&encounter={enc_id}` : Ambil histori evaluasi klinis.
- `PUT /ClinicalImpression/{id}` / `PATCH /ClinicalImpression/{id}` : Update progres asesmen.

#### 12. CarePlan
*Rencana asuhan perawatan pasien jangka pendek maupun panjang.*
- `POST /CarePlan` : Rencana intervensi dokter/perawat/gizi (target luaran, instruksi aktivitas).
- `GET /CarePlan?subject={patient_id}` : Cari rencana rawat aktif pasien.
- `PUT /CarePlan/{id}` / `PATCH /CarePlan/{id}` : Update milestone/target care plan.

#### 13. EpisodeOfCare
*Pengelolaan kesinambungan perawatan penyakit kronis (e.g., TB, DM, Kehamilan).*
- `POST /EpisodeOfCare` : Inisiasi episode perawatan multi-kunjungan.
- `GET /EpisodeOfCare?subject={patient_id}&care-manager={practitioner_id}` : Cari episode by DPJP.
- `PUT /EpisodeOfCare/{id}` / `PATCH /EpisodeOfCare/{id}` : Tutup/perpanjang periode episode.

#### 14. QuestionnaireResponse
*Jawaban skrining medis terstruktur (Skrining TB, Depresi, MTBS, Triase).*
- `POST /QuestionnaireResponse` : Simpan hasil kuesioner skrining klinis.
- `GET /QuestionnaireResponse?encounter={enc_id}&patient={patient_id}` : Ambil hasil kuesioner.
- `PUT /QuestionnaireResponse/{id}` : Update revisi jawaban skrining.

---

### 5.3 Klaster Farmasi (Medication Management)

#### 15. Medication
*Master/katalog sediaan obat yang diberikan faskes (terhubung kode KFA Kemenkes).*
- `POST /Medication` : Registrasi sediaan obat berbasis kode KFA (`http://sys-ids.kemkes.go.id/kfa`).
- `GET /Medication/{id}` : Detail spesifikasi obat (kandungan zat aktif, bentuk sediaan).
- `PUT /Medication/{id}` / `PATCH /Medication/{id}` : Update status aktif obat.

#### 16. MedicationRequest
*Resep obat elektronik (E-Prescription) yang dibuat oleh DPJP.*
- `POST /MedicationRequest` : Order resep obat (dosis, rute, frekuensi, kuantitas, masa konsumsi).
- `GET /MedicationRequest?encounter={enc_id}&subject={patient_id}` : Riwayat peresepan kunjungan.
- `PUT /MedicationRequest/{id}` / `PATCH /MedicationRequest/{id}` : Batalkan / ubah status resep.

#### 17. MedicationDispense
*Pencatatan penyerahan obat fisik oleh instalasi farmasi/apotek kepada pasien.*
- `POST /MedicationDispense` : Penyerahan obat (referensi ke `MedicationRequest`, batch number, exp date).
- `GET /MedicationDispense?subject={patient_id}&medication-request={med_req_id}` : Status telaah & dispensing.
- `PUT /MedicationDispense/{id}` / `PATCH /MedicationDispense/{id}` : Selesaikan (`status: completed`).

---

### 5.4 Klaster Penunjang Medis (Laboratorium & Radiologi)

#### 18. ServiceRequest
*Surat permintaan / order pemeriksaan laboratorium, radiologi, atau rujukan internal/eksternal.*
- `POST /ServiceRequest` (Lab Non-Rujukan) : Order tes hematologi, kimia darah internal.
- `POST /ServiceRequest` (Rujukan Internal) : Konsul antar poli dalam faskes sama.
- `POST /ServiceRequest` (Rujukan Radiologi) : Permintaan Rontgen, USG, CT-Scan, MRI.
- `GET /ServiceRequest?identifier=http://sys-ids.kemkes.go.id/referral-number|{no}` : Cari via nomor rujukan nasional.
- `GET /ServiceRequest?encounter={enc_id}` : Semua permintaan penunjang dalam satu kunjungan.
- `PUT /ServiceRequest/{id}` / `PATCH /ServiceRequest/{id}` : Update status order (`active` -> `completed`).

#### 19. Specimen
*Pengelolaan sampel lab (darah, urine, dahak, biopsi).*
- `POST /Specimen` : Registrasi spesimen baru (metode koleksi, tipe sampel, waktu ambil).
- `PUT /Specimen/{id}` (Rujukan Sampel) : Update waktu diterima lab eksternal & faskes penerima.
- `GET /Specimen?request={service_request_id}` : Lacak sampel berdasarkan ID permohonan lab.
- `GET /Specimen?identifier=http://sys-ids.kemkes.go.id/specimen-acsn|{no}` : Cari via nomor sampel.
- `PATCH /Specimen/{id}` : Update kondisi kualitas spesimen.

#### 20. DiagnosticReport
*Laporan hasil pemeriksaan penunjang (Laboratorium & Radiologi).*
- `POST /DiagnosticReport` : Terbitkan hasil lab/rad (koleksi referensi ke `Observation` hasil tes).
- `GET /DiagnosticReport?subject={patient_id}&encounter={enc_id}` : Ambil laporan hasil pemeriksaan.
- `GET /DiagnosticReport?specimen={specimen_id}` : Cari hasil tes berdasarkan sampel lab.
- `PUT /DiagnosticReport/{id}` / `PATCH /DiagnosticReport/{id}` : Finalisasi laporan (`status: final`).

#### 21. ImagingStudy
*Metadata citra medis radiologi (DICOM) untuk PACS faskes.*
- `POST /ImagingStudy` (Single Image) : Metadata citra rontgen/USG (SOP Instance UID, Series).
- `GET /ImagingStudy?identifier=http://sys-ids.kemkes.go.id/acsn/{org_id}|{no}` : Cari via accession no.
- `PUT /ImagingStudy/{id}` (Multiple Image) : Update seri citra multi-slice (CT-Scan/MRI).

---

### 5.5 Klaster Imunisasi & Alergi

#### 22. Immunization
*Pemberian vaksinasi dan pelaporan variasi kejadian ikutan (KIPI).*
- **Variasi Pelaporan**:
  - `POST /Immunization` : Imunisasi dilakukan oleh Nakes di Faskes.
  - `POST /Immunization` (#01) : Imunisasi ditolak/tidak disetujui pasien (status: `not-done`).
  - `POST /Observation` (#02a) : Catatan pemantauan KIPI oleh nakes.
  - `POST /Immunization` (#02a/#02b) : Pelaporan reaksi KIPI oleh nakes vs pasien.
  - `POST /Immunization` (#03/#04) : Riwayat vaksinasi dilaporkan kader posyandu / self-report.
- **Variasi Jenis Vaksin**:
  - `POST /Immunization` : Imunisasi Dasar Lengkap (BCG, Polio, DPT-HB-Hib).
  - `POST /Immunization` : Imunisasi Baduta, Pilihan, & Khusus (misal rabies, meningitis umroh).
- `GET /Immunization?patient={id}&date={yyyy-mm-dd}` : Riwayat vaksinasi pasien.
- `PUT /Immunization/{id}` / `PATCH /Immunization/{id}` : Koreksi nomor batch vaksin.

#### 23. AllergyIntolerance
*Pencatatan riwayat alergi obat, makanan, lingkungan pasien.*
- `POST /AllergyIntolerance` : Catat agen pencetus alergi (substansi SNOMED CT/KFA, derajat keparahan).
- `GET /AllergyIntolerance?subject={patient_id}` : Daftar alergi aktif pasien.
- `PUT /AllergyIntolerance/{id}` / `PATCH /AllergyIntolerance/{id}` : Verifikasi/inaktivasi status alergi.

---

### 5.6 Klaster Pembiayaan, Asuransi & Klaim (Financial Flow)

#### 24. Coverage
*Data kepesertaan jaminan kesehatan pasien (BPJS Kesehatan & Asuransi Swasta).*
- `GET /Coverage?patient={{Patient_id}}&identifier=https://sys-ids.kemkes.go.id/insurance-subscriber/{{Org_BPJS}}|{no}` : Validasi kepesertaan aktif.
- `POST /Coverage` (BPJS-K) : Registrasi polis BPJS (beneficiary: pasien, payor: BPJS).
- `POST /Coverage` (Asuransi Swasta) : Registrasi polis asuransi komersial.

#### 25. CoverageEligibilityRequest
*Pengajuan permintaan Surat Eligibilitas Peserta (SEP).*
- `POST /CoverageEligibilityRequest` : Request verifikasi SEP ke asuransi/BPJS.
- `GET /CoverageEligibilityRequest?identifier=...&patient={{Patient_id}}` : Lacak status SEP.
- `GET /CoverageEligibilityRequest/{id}/$everything` : Ambil seluruh bundel data eligibilitas.

#### 26. CoverageEligibilityResponse
*Respon penerbitan SEP resmi dari penjamin.*
- `POST /CoverageEligibilityResponse` : Terbitkan status eligibilitas peserta (SEP disetujui/ditolak).
- `GET /CoverageEligibilityResponse/?request={req_id}` : Cari respon SEP berdasarkan ID permohonan.

#### 27. Account
*Rekening tagihan/billing pasien untuk agregasi biaya perawatan.*
- `POST /Account` : Buat akun billing pasien (kategori asuransi atau mandiri/out-of-pocket).
- `PATCH /Account/{id}` : Tambahkan jaminan sekunder (Coordination of Benefits / COB).

#### 28. ChargeItem
*Rincian biaya satuan item tindakan medis, obat, atau alat habis pakai.*
- `POST /ChargeItem` : Catat biaya tindakan/obat (e.g. Paratiroidektomi, infus, syringe pump).
- `GET /ChargeItem?account={{Account_id}}&subject={{Patient_id}}` : Rincian tagihan per akun billing.
- `GET /ChargeItem/{id}` : Detail satuan biaya.

#### 29. Invoice
*Faktur penagihan resmi yang ditujukan kepada penjamin atau pasien.*
- `POST /Invoice` : Rekapitulasi seluruh `ChargeItem` menjadi faktur pembayaran resmi.

#### 30. Claim
*Pengajuan klaim tagihan pelayanan kesehatan (Klaim BPJS / Asuransi Swasta).*
- `POST /Claim` (BPJS-K / Swasta) : Submit berkas klaim (diagnosa INA-CBG, prosedur, total klaim).
- `GET /Claim/?identifier=http://sys-ids.kemkes.go.id/claim-number/{org}|{no_sep}` : Lacak status klaim via No SEP.

#### 31. ClaimResponse
*Keputusan adjudikasi klaim dari pihak penjamin.*
- `POST /ClaimResponse` : Hasil telaah/verifikasi klaim (Disetujui, Ditolak, Purifikasi BPJS).

#### 32. PaymentReconciliation
*Rekonsiliasi transaksi pembayaran kolektif klaim antara penjamin dan RS.*
- `POST /PaymentReconciliation` : Pembukuan rekonsiliasi transfer dana klaim.
- `GET /PaymentReconciliation?detail-request={{Claim_id}}` : Riwayat pelunasan klaim.

#### 33. PaymentNotice
*Notifikasi tanda bukti bayar transaksi pasien.*
- `POST /PaymentNotice` : Notifikasi pembayaran sukses (Asuransi / Pembayaran Mandiri).
- `GET /PaymentNotice?request={{Claim_id}}` : Lacak bukti bayar per ID klaim.

---

## 6. Penanganan Error & Kode Respons (OperationOutcome)

Koleksi Postman menyediakan contoh respons kesalahan resmi Kemenkes:

| Status Code | Tipe Error / Fault | Penjelasan Penyebab | Tindakan Perbaikan |
|---|---|---|---|
| **200 OK** | `OperationOutcome: suppressed` | **Consent Error**: Pasien belum memberikan izin akses Satu Sehat di SatuSehat Mobile. | Pasien harus mengaktifkan persetujuan berbagi data di aplikasi SatuSehat Mobile. |
| **400 Bad Request** | `resource_mismatch` | ID pada URL path tidak sama dengan ID pada body payload. | Samakan `:id` di URL dengan `id` di dalam JSON resource. |
| **400 Bad Request** | `forbidden` (Belum OPTIN) | Faskes belum menyelesaikan tahap Opt-In/Integrasi di portal DTO. | Selesaikan proses Opt-In dan verifikasi di portal SATUSEHAT. |
| **400 Bad Request** | `unparseable_resource` | Payload JSON malformed atau ada field tipe data tidak valid. | Validasi skema FHIR, pastikan format tanggal ISO 8601 (`YYYY-MM-DDThh:mm:ss+07:00`). |
| **401 Unauthorized** | `no apiproduct match found` | Client ID faskes tidak memiliki izin mengakses endpoint/environment tersebut. | Periksa apakah credentials yang digunakan adalah Dev/Staging vs Production. |
| **401 Unauthorized** | `invalid_client` | Nilai `client_id` atau `client_secret` salah. | Periksa environment variable `{{client_id}}` & `{{client_secret}}`. |
| **401 Unauthorized** | `Invalid access token` | Token JWT kedaluwarsa (expired) atau format header salah. | Jalankan ulang request `Generate Token` di folder OAuth2. |
| **403 Forbidden** | Access Denied | IP faskes terblokir firewall Kemenkes atau kuota API habis. | Periksa whitelist IP / registrasi domain faskes. |
| **404 Not Found** | `Wrong URL` | Format path endpoint salah atau versi API salah. | Pastikan format URL mengikuti `{{base_url}}/<ResourceName>`. |
| **503 Service Unavailable** | `no healthy upstream` | Gateway / Server Satu Sehat sedang dalam masa pemeliharaan atau load tinggi. | Terapkan exponential backoff retry di sistem SIMRS. |

---

## 7. Rekomendasi Prompting untuk AI Agent / Code Generator

Saat menginstruksikan LLM untuk mengintegrasikan modul SIMRS dengan koleksi ini:
1. **Gunakan Resource Ringkas**: Cukup sebutkan nama resource dari daftar 33 di atas (e.g., `"Gunakan profil FHIR Encounter dan Condition sesuai standar Satu Sehat"`).
2. **Format Referensi ID**: Selalu gunakan format referensi relasional standar:  
   `"subject": {"reference": "Patient/" + patient_id}`  
   `"encounter": {"reference": "Encounter/" + encounter_id}`
3. **Format PATCH**: Ingatkan model untuk selalu mengeluarkan array RFC 6902:  
   `[{"op": "replace", "path": "/status", "value": "finished"}]`
4. **Validasi Waktu**: Format zona waktu Indonesia Barat: `+07:00` (e.g. `2024-01-31T09:30:00+07:00`).
