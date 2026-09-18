# SATUSEHAT FHIR R4: Pelayanan IGD (Instalasi Gawat Darurat)

Dokumentasi ringkas, terstruktur, dan ramah token AI untuk Postman Collection **03. Pelayanan - IGD** (SATUSEHAT Kemenkes RI).

---

## 1. Ringkasan Koleksi

- **Standar**: HL7 FHIR Release 4 (R4)
- **Cakupan**: Layanan IGD lengkap (Triase, Anamnesis, TTV & Fisik, Skrining, Penunjang, Terapi Obat, hingga Discharge/Resume)
- **Total Request**: 156 endpoint (138 POST, 9 GET, 7 PUT, 2 PATCH)
- **Otentikasi**: OAuth2 Client Credentials (`POST /oauth2/v1/accesstoken`)
- **Pola Pengiriman**: Mendukung per-resource granular dan pengiriman sekaligus (`Bundle Pelayanan IGD` type transaction).

---

## 2. Peta Resource FHIR Terkait

| Resource FHIR | Jumlah | Penggunaan Utama dalam Alur IGD |
|---|---|---|
| `Encounter` | 8 | Siklus kunjungan IGD (registrasi, triase, bed, alih DPJP, observasi, discharge/ranap) |
| `Observation` | 70 | Triase, TTV, head-to-toe, antropometri, skala nyeri, risiko jatuh, decubitus, hasil lab/rad |
| `Condition` | 9 | Keluhan utama/penyerta, riwayat sakit terdahulu/sekarang, diagnosis (awal, kerja, banding), kondisi keluar |
| `ServiceRequest` | 8 | Permintaan lab, radiologi (SATUSEHAT & MWL DICOM), EKG, Echo, order ranap, rujukan luar |
| `CarePlan` | 3 | Rencana rawat umum, instruksi medik/keperawatan, perencanaan pemulangan (*discharge planning*) |
| `QuestionnaireResponse`| 6 | Skrining batuk, skrining malnutrisi (anak, dewasa, bumil), pengkajian/telaah resep farmasi |
| `Procedure` | 6 | Status puasa lab/rad, tindakan diagnostik (EKG/Echo), tindakan emergensi/kebidanan |
| `ClinicalImpression` | 4 | Riwayat perjalanan penyakit, rasional klinis / penalaran diagnosis (*clinical reasoning*) |
| `Medication`* | 2 | Master obat (standalone atau terkandung dalam bundle) |
| `MedicationRequest` | 2 | Peresepan obat IGD |
| `MedicationDispense` | 3 | Penyiapan dan dispensing obat oleh farmasi |
| `MedicationAdministration` | 1 | Pemberian obat/injeksi langsung kepada pasien di IGD |
| `DiagnosticReport` | 2 | Resume laporan resmi hasil Lab & Radiologi (USG) |
| `RiskAssessment` | 1 | Penilaian risiko klinis/komplikasi |
| `Goal` | 2 | Target luaran klinis terukur pasien |
| `Composition` | 1 | Dokumen Resume Medis IGD (elektronik legal) |
| `Specimen` | 1 | Spesimen darah/cairan tubuh untuk uji laboratorium |
| `ImagingStudy` | 1 | Metadata citra radiologi DICOM / PACS |
| `Organization` / `Location` | 7 | Master struktur divisi & faskes, serta lokasi fisik IGD (triase, bed tindakan, VK) |
| `Patient` / `Practitioner` | 9 | Pencarian NIK/IHS pasien dan NIK/IHS dokter / perawat |

---

## 3. Alur Kerja Klinis (Step-by-Step Sequence)

```
[00-01. Setup & Auth]
   │
   ▼
[02. Pendaftaran Kunjungan IGD] ──► Encounter (status: in-progress, class: EMER)
   │
   ▼
[03. Triase & Kedatangan] ───────► Sarana Transportasi, Kondisi Tiba, Ruang Triase
   │
   ▼
[04. Anamnesis] ────────────────► Condition (Keluhan Utama/Penyerta, Riwayat Sakit), AllergyIntolerance
   │
   ▼
[05-07. Asesmen Awal & Fisik] ──► Observation (TTV, Nyeri, Risiko Jatuh, Head-to-Toe, Antropometri)
                                   QuestionnaireResponse (Skrining Batuk, Gizi) & Decubitus
   │
   ▼
[08-11. Penalaran & Rencana] ───► ClinicalImpression, Goal, CarePlan (Rencana Rawat & Instruksi Medik)
   │
   ▼
[12-16. Penunjang & Diagnosis] ─► Lab: Procedure ➔ ServiceRequest ➔ Specimen ➔ Observation ➔ DiagnosticReport
                                   Rad: Procedure ➔ ServiceRequest ➔ ImagingStudy ➔ DiagnosticReport
                                   Diagnosis: Condition (Diagnosis Masuk, Kerja, Banding) + RiskAssessment
                                   Tindakan: Procedure & ServiceRequest (EKG, Echo, Cesar)
   │
   ▼
[17. Pelayanan Farmasi] ────────► Opsi A (Terpisah): Medication ➔ MedicationRequest ➔ Telaah Resep ➔ Dispense
                                   Opsi B (Contained): MedicationRequest/Dispense/Administration (embed Medication)
   │
   ▼
[18-21. Discharge & RTL] ───────► CarePlan (Discharge Planning) ➔ ServiceRequest (RTL Ranap / Rujukan)
                                   Condition (Kondisi Saat Keluar) ➔ Encounter (status: finished, dischargeDisposition)
   │
   ▼
[22. Resume Medis] ─────────────► Composition (Resume Medis IGD)
```

### Rincian Tahapan Kunci:
1. **00 - 01. Inisialisasi**: Setup Organisasi & Lokasi Bed/Ruang IGD $\rightarrow$ Generate OAuth2 Token $\rightarrow$ Lookup IHS Pasien & Nakes.
2. **02 - 03. Pendaftaran & Triase**: Buat `Encounter` IGD primer $\rightarrow$ Catat sarana kedatangan, surat pengantar, kondisi tiba, dan pergerakan ke Ruang Triase.
3. **04 - 07. Anamnesis, Fisik & Skrining**: Pencatatan keluhan, riwayat penyakit keluarga/pribadi, alergi, TTV (tekanan darah, nadi, suhu, RR), GCS, asesmen nyeri (NRS/FLACC), risiko jatuh, skrining decubitus (Norton), skrining batuk, skrining gizi, dan status psikologis.
4. **08 - 11. Care Planning**: Penyusunan `ClinicalImpression` riwayat sakit, target luaran (`Goal`), dan rencana asuhan (`CarePlan`).
5. **12. Penunjang Medis**:
   - **Laboratorium**: Status puasa (`Procedure`) $\rightarrow$ Order lab (`ServiceRequest`) $\rightarrow$ Ambil sampel (`Specimen`) $\rightarrow$ Hasil parameter (`Observation`) $\rightarrow$ Kesimpulan (`DiagnosticReport`).
   - **Radiologi**: Skrining hamil & alergi kontras $\rightarrow$ Order radiologi (`ServiceRequest`) $\rightarrow$ Metadata citra (`ImagingStudy`) $\rightarrow$ Hasil & kesimpulan (`DiagnosticReport`).
6. **13 - 16. Penegakan Diagnosis & Prosedur**: Input diagnosis awal, diagnosis kerja, diagnosis banding (ICD-10) $\rightarrow$ Penilaian risiko komplikasi (`RiskAssessment`) $\rightarrow$ Tindakan diagnostik (EKG, Echo) / emergensi bedah (`Procedure`).
7. **17. Farmasi IGD**:
   - Skema Standalone: Master `Medication` dibuat terpisah sebelum `MedicationRequest` & `MedicationDispense`.
   - Skema Contained: Objek obat dimasukkan langsung dalam atribut `contained` resource transaksi.
   - Telaah Resep: Menggunakan `QuestionnaireResponse`.
8. **18 - 21. Terminasi Pelayanan IGD**: Penilaian kriteria pulang $\rightarrow$ Instruksi rujukan rawat inap/eksternal (`ServiceRequest`) $\rightarrow$ Pencatatan kondisi saat keluar (`Condition`) $\rightarrow$ Update penutupan `Encounter` menjadi `finished` beserta tanggal akhir dan disposisi keluar.
9. **22. Resume Medis**: `POST Composition` merangkum referensi seluruh aktivitas klinis yang telah dikirimkan.

---

## 4. Variasi Alur Kasus IGD

- **Kasus Pergantian DPJP**: Mengakomodasi operan jaga IGD ke dokter spesialis via pembaruan `Encounter` (peserta / participant DPJP baru) dan pemindahan ruangan.
- **Observasi dalam IGD**: Pasien diobservasi beberapa jam di ruang observasi IGD sebelum diputuskan pulang atau rawat inap (`Encounter.location`).
- **Variasi Rencana Tindak Lanjut (RTL)**:
  - Rujukan keluar faskes (antar-RS).
  - Kontrol poliklinik rawat jalan.
  - Rawat inap internal faskes.
- **Bundle Pelayanan IGD**: Transaksi batch `Bundle` type `transaction` untuk mengirimkan seluruh data IGD secara atomik.

---

## 5. Parameter & Variabel Lingkungan Penting

Koleksi ini mengandalkan auto-chaining variabel Postman (diambil dari response test script):

| Kategori | Variabel Kunci |
|---|---|
| **Koneksi & Auth** | `base_url`, `auth_url`, `client_id`, `client_secret`, `token` |
| **Organisasi & Lokasi** | `Org_id`, `Divisi_id`, `Location_IGD`, `Location_Triase`, `Location_Bed` |
| **Identitas** | `Patient_id`, `Practitioner_id` |
| **Kunjungan Induk** | `Encounter_id` *(wajib direferensikan di hampir semua resource anak)* |
| **Penunjang** | `ServiceRequest_Lab`, `Specimen_id`, `DiagnosticReport_Lab`, `ACSN`, `ImagingStudy_Rad` |
| **Farmasi** | `Medication_id`, `MedicationRequest_id`, `MedicationDispense_id` |
| **Diagnosis** | `Condition_DiagnosisAwal`, `Condition_DiagnosisKerja`, `Condition_DiagnosisBanding` |

---

## 6. Standar Terminologi Kemenkes RI

- **Diagnosis**: ICD-10 (`http://hl7.org/fhir/sid/icd-10`)
- **Tindakan/Prosedur**: ICD-9-CM (`http://hl7.org/fhir/sid/icd-9-cm`)
- **Observasi & Lab**: LOINC (`http://loinc.org`)
- **Obat**: KFA / SNOMED CT (`http://sys-ids.kemkes.go.id/kfa`)
- **Konsep Klinis Tambahan**: SNOMED CT (`http://snomed.info/sct`)
