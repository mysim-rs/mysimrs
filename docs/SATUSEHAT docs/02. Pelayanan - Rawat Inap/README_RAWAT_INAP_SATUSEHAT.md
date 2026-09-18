# Panduan Postman Collection: Pelayanan Rawat Inap (SatuSehat FHIR R4)

Dokumen referensi ringkas untuk AI dan pengembang integrasi SATUSEHAT Kementerian Kesehatan RI pada modul **02. Pelayanan - Rawat Inap**. Berisi pemetaan tahapan klinis, FHIR resource, terminologi medis (ICD-10, SNOMED CT, LOINC, KFA), dan skenario khusus rawat inap.

---

## 1. Metadata Koleksi
- **Nama Koleksi:** `02. Pelayanan - Rawat Inap`
- **Format Payload:** HL7 FHIR Release 4 (JSON)
- **Total Request:** 208 endpoint (RESTful CRUD + Batch/Transaction Bundle)
- **Protokol Auth:** OAuth 2.0 Client Credentials (`/oauth2/v1/accesstoken`)
- **Base URL:** `{{base_url}}` (cth: `https://api-satusehat-stg.kemkes.go.id/fhir-r4/v1`)

---

## 2. Peta Alur Pasien Rawat Inap & FHIR Resources

| No | Tahapan Rawat Inap | FHIR Resource | Kode / Sistem Terminologi Utama | Keterangan / Event |
|:---|:-------------------|:--------------|:--------------------------------|:-------------------|
| **00** | Master Faskes | `Organization`, `Location` | ID Faskes Kemkes, Location Hierarchy | Registrasi bangsal, ruang, kamar, bed (status: `unoccupied`/`occupied`) |
| **01** | Lookup Pasien & DPJP | `Patient`, `Practitioner` | NIK Pasien, NIK / SIP DPJP | Query data master dari registri nasional SatuSehat |
| **02** | Admisi Rawat Inap | `Encounter` (class: `IMP`), `Location` | `v3-ActEncounterCode`: `IMP` (Inpatient) | Check-in bed (`PATCH Location`), status Encounter `in-progress` |
| **03** | Anamnesis | `Condition`, `FamilyMemberHistory`, `AllergyIntolerance`, `MedicationStatement` | SNOMED CT, ICD-10 | Keluhan utama, riwayat penyakit dahulu/keluarga, riwayat alergi, riwayat konsumsi obat |
| **04** | Pemeriksaan Fisik & TTV | `Observation` | LOINC, SNOMED CT | Tekanan darah, nadi, respirasi, suhu, SpO2, GCS, antropometri (BB, TB, IMT) |
| **05** | Pemeriksaan Fungsional | `Observation` | LOINC, SNOMED CT | Status psikologis, Barthel Index / Skor ADL (Activities of Daily Living) |
| **06** | Riwayat Penyakit | `ClinicalImpression` | SNOMED CT | Ringkasan riwayat perjalanan penyakit dari awal masuk |
| **07** | Target Perawatan | `Goal` | SNOMED CT | Target klinis harian pasien selama opname (create & update progress) |
| **08-09** | Perencanaan & Instruksi | `CarePlan` | SNOMED CT | Intervensi dokter & instruksi asuhan keperawatan / CPPT harian |
| **10** | Pemeriksaan Penunjang | `ServiceRequest`, `Specimen`, `DiagnosticReport`, `Observation` | LOINC, SNOMED CT | Permintaan, spesimen lab, hasil radiologi, hasil laboratorium |
| **11** | Rasional Klinis | `ClinicalImpression` | SNOMED CT | Penalaran klinis dokter sebelum penegakan diagnosis final |
| **12** | Diagnosis | `Condition`, `ClinicalImpression` | ICD-10 (Kemenkes) | Diagnosis primer & sekunder, verifikasi klinis |
| **13** | Penilaian Risiko | `RiskAssessment`, `ClinicalImpression` | SNOMED CT | Skrining risiko jatuh, dekubitus, atau komplikasi penyakit |
| **14** | Tindakan Medis | `Procedure` | ICD-9-CM | Prosedur diagnostik (misal EKG, USG) & terapeutik (misal hemodialisa, operasi) |
| **15** | Tata Laksana (Obat, Diet, Edukasi) | `Medication`, `MedicationRequest`, `MedicationDispense`, `MedicationAdministration`, `QuestionnaireResponse`, `NutritionOrder`, `Procedure` | KFA (Kamus Farmasi & Alkes), SNOMED CT | Siklus farmasi harian (resep → telaah farmasi → dispense → pemberian obat), diet gizi, edukasi pasien |
| **16** | Discharge Planning | `Observation`, `CarePlan` | SNOMED CT | Kriteria pemulangan pasien (Discharge Planning Criteria) |
| **17** | Prognosis | `ClinicalImpression` | SNOMED CT | Prognosis penyakit (misal: ad bonam, dubia, ad malam) |
| **18** | Rencana Tindak Lanjut | `ServiceRequest` | SNOMED CT | Rujukan antar faskes atau instruksi kontrol rawat jalan 1 minggu |
| **19** | Kondisi Saat Pulang | `Condition` | SNOMED CT | Status klinis saat meninggalkan faskes (sembuh, membaik, stabil) |
| **20** | Kepulangan (Discharge) | `Encounter` (status: `finished`), `Location` | `hospitalization.dischargeDisposition` | Waktu keluar RS, status pulang (pulang izin dokter, rujuk, APS), bed dikosongkan (`unoccupied`) |
| **21** | Resume Medis (Discharge Summary) | `Composition` | LOINC (`18842-5`), SNOMED CT | Dokumen terstruktur penyatuan seluruh berkas ringkasan rawat inap |
| **Bulk** | Bundle Rawat Inap | `Bundle` (type: `transaction`) | - | Kirim seluruh bundle rekam medis rawat inap dalam 1 request HTTP POST |

---

## 3. Siklus Farmasi Rawat Inap (Medication Workflow)

Koleksi mendukung 2 arsitektur Medication:
1. **Medication Terpisah:** `Medication` di-POST terlebih dahulu untuk mendapatkan ID UUID, lalu diacu pada `MedicationRequest` & `MedicationDispense` melalui `itemReference`.
2. **Medication Contained:** Payload `Medication` dibungkus langsung di dalam array `contained[]` pada `MedicationRequest` / `MedicationDispense` / `MedicationAdministration`.

### Tahapan Harian (Day 1, Day 2, Day 3):
```
[Dokter] MedicationRequest (Peresepan)
           │
           ▼
[Farmasi] QuestionnaireResponse (Pengkajian / Telaah Resep 7 Benar)
           │
           ▼
[Farmasi] MedicationDispense (Penyiapan / Pengeluaran Obat)
           │
           ▼
[Perawat] MedicationAdministration (Pemberian Obat kepada Pasien)
```

---

## 4. Pola Variasi Kasus Rawat Inap

Koleksi menyediakan 8 variasi alur nyata di rumah sakit:

1. **Kasus A: Menunggu Ruangan (Admission Waitlist)**
   - `Encounter` pertama dibuat dengan status menunggu / transit.
   - `PUT Encounter` diperbarui saat fisik pasien resmi menempati kamar rawat inap.
2. **Kasus B: Titip Rawat (Titip di Bangsal Lain karena Kamar Penuh)**
   - `Encounter` masuk ruang titip rawat.
   - `PATCH Location` bed asal → `PATCH Location` bed tujuan.
   - `PUT Encounter` update lokasi saat dipindahkan ke ruang perawatan semestinya.
3. **Kasus C: Perubahan Kelas Perawatan (Naik / Turun Kelas)**
   - Update `Encounter.serviceType` dan riwayat perpindahan `Location` antar-kelas.
4. **Kasus D: Pasien Rawat Inap Menjalani Operasi**
   - Rangkaian: Ruang Rawat → `Procedure` (Kamar Operasi) → Pindah kembali ke Rawat Inap / ICU.
5. **Kasus E: Asesmen Harian / SOAP Harian CPPT**
   - Penggunaan `Condition` status aktif harian (misal keluhan mual `Nausea`), diikuti evaluasi `PUT Condition` (resolved / ongoing).
6. **Kasus F: Pergantian DPJP (Alih Rawat)**
   - `PUT Encounter.participant`: mengubah DPJP utama (`type: ATND` / `PPRF`) dengan periode waktu tanggal pergantian.
7. **Kasus G: Rawat Bersama (Konsul Antar Spesialis)**
   - Menambahkan dokter konsulen ke array `Encounter.participant` tanpa menghentikan DPJP utama.
8. **Kasus H: Transfer Internal (Misal Bangsal ke ICU)**
   - `PATCH Location` bed bangsal dikosongkan.
   - `PATCH Location` bed ICU diisi.
   - `PUT Encounter.location`: tambahkan entri lokasi baru dengan `period.start`.

---

## 5. Ringkasan Parameter Konfigurasi (Postman Environment)

| Variabel Postman | Deskripsi |
|:-----------------|:----------|
| `{{base_url}}` | Host API SATUSEHAT Sandbox / Production |
| `{{token}}` | Bearer Token dari OAuth2 |
| `{{org_id}}` | ID Organization Rumah Sakit induk |
| `{{patient_id}}` | IHS Patient ID (IHSNumber) |
| `{{encounter_id}}` | ID Encounter Rawat Inap aktif |
| `{{practitioner_id}}` | ID Dokter Penanggung Jawab Pelayanan (DPJP) |
| `{{location_bed_id}}` | ID Location tempat tidur fisik pasien |

---

## 6. Tips Implementasi & Optimalisasi Token AI
- **Gunakan Format Ringkas:** Saat mendiskusikan payload FHIR dengan LLM, fokuskan hanya pada blok `resourceType`, `subject`, `encounter`, `code`, dan `status`.
- **Gunakan ID Relasional Konsisten:** Pastikan setiap resource anak (`Observation`, `Condition`, `Procedure`, `MedicationRequest`) selalu menyertakan `encounter.reference = "Encounter/{encounter_id}"`.
- **Mode Bundle:** Gunakan endpoint `POST Bundle` (`type: "transaction"`) untuk mengirimkan seluruh rekam medis sekaligus guna menghemat network overhead dan menjamin integritas data (ACID).
