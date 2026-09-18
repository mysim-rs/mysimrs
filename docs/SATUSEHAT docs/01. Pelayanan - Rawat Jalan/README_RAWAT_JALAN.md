# SatuSehat FHIR: Koleksi Pelayanan Rawat Jalan

Panduan ringkas dan terstruktur (*token-efficient*) mengenai alur integrasi FHIR HL7 Kementerian Kesehatan RI untuk modul **Pelayanan Rawat Jalan**.

---

## 1. Ringkasan & Arsitektur Alur

Siklus rawat jalan:
`Autentikasi` ➔ `Master Data (Org/Loc)` ➔ `Lookup Pasien/Nakes` ➔ `Pendaftaran Encounter` ➔ `Pemeriksaan Klinis (Anamnesis, Fisik, Penunjang)` ➔ `Diagnosis & Rencana` ➔ `Tatalaksana (Obat/Diet)` ➔ `Penyelesaian (Discharge/RTL)` ➔ `Resume Medis (Composition/Bundle)`.

```
[00. Org & Loc] ──┐
[01. Patient/Nakes] ─┼─> [02. Encounter (arrived/in-progress)]
                    │          │
                    │          ├─> [03-09. Anamnesis, Fisik, Rencana]
                    │          ├─> [10. Penunjang (Lab, Rad, EKG)]
                    │          ├─> [11-14. Diagnosis, Risiko, Prosedur]
                    │          └─> [15. Tatalaksana: Farmasi & Diet]
                    │                  │
                    └──────────> [16-19. Kondisi, RTL, Encounter (finished)]
                                       │
                                 [20. Composition / Bundle Transaction]
```

---

## 2. Tahapan & Pemetaan Resource FHIR

| # | Tahap / Modul | Method | Resource FHIR | Deskripsi Singkat |
|---|---|---|---|---|
| **Auth** | O-Auth2 | `POST` | `/accesstoken` | Bearer Token via Client Credentials |
| **00** | Struktur & Lokasi | `POST` | `Organization`, `Location` | Hirarki faskes: RS/Klinik ➔ Poli/Instalasi ➔ Ruangan & Farmasi |
| **01** | Identitas | `GET` | `Patient`, `Practitioner` | Lookup by NIK / IHS ID / Nama + Tgl Lahir |
| **02** | Registrasi Encounter | `POST`<br>`PUT` | `Encounter` | 1. Status `arrived` (kunjungan baru)<br>2. Status `in-progress` (masuk poli) |
| **03** | Anamnesis | `POST`<br>`GET` | `Condition`<br>`FamilyMemberHistory`<br>`AllergyIntolerance`<br>`MedicationStatement`<br>`MedicationDispense` | • Keluhan utama & penyerta (`Condition`)<br>• Riw. penyakit saat ini & dahulu (`Condition`)<br>• Riw. keluarga (`FamilyMemberHistory`)<br>• Alergi lingkungan, makanan, obat (`AllergyIntolerance`)<br>• Riw. pengobatan internal faskes & faskes luar |
| **04** | Pemeriksaan Fisik | `POST` | `Observation` | • TTV (Sistolik, Diastolik, Suhu, Heart Rate, Resp Rate)<br>• Kesadaran (GCS / AVPU)<br>• Head-to-Toe (Kepala, Mata, Gigi, Leher, Thorax, Abdomen, dll) |
| **05** | Pemeriksaan Fungsional | `POST` | `Observation` | Status fungsional/kemandirian (Barthel Index / Kategori) |
| **06** | Riwayat Penyakit | `POST` | `Observation` | Kronologis / catatan perkembangan penyakit |
| **07** | Tujuan Perawatan | `POST` | `Goal` | Target luaran terapi klinis |
| **08** | Rencana Rawat Pasien | `POST` | `CarePlan` | Intervensi tim medis komprehensif |
| **09** | Instruksi Medik & Kep. | `POST` | `CarePlan` | Rencana asuhan perawat & instruksi dokter |
| **10** | Pemeriksaan Penunjang | `POST`<br>`GET` | `ServiceRequest`<br>`Specimen`<br>`Observation`<br>`DiagnosticReport`<br>`ImagingStudy` | • **Lab**: Order (`ServiceRequest`) ➔ Sampel (`Specimen`) ➔ Hasil uji (`Observation`) ➔ Laporan (`DiagnosticReport`)<br>• **Radiologi**: Order ➔ Citra (`ImagingStudy`) ➔ Laporan (`DiagnosticReport`) |
| **11** | Rasional Klinis | `POST`<br>`PATCH` | `ClinicalImpression` | Pertimbangan / penalaran klinis dokter penanggung jawab |
| **12** | Diagnosis | `POST` | `Condition` | Diagnosis primer, sekunder, dan banding (ICD-10) |
| **13** | Penilaian Risiko | `POST` | `RiskAssessment` | Skrining risiko klinis (jatuh, dekubitus, kardiovaskular) |
| **14** | Prosedur Medis | `POST` | `ServiceRequest`<br>`Procedure`<br>`Observation` | Tindakan diagnostik (EKG, Echo), terapetik (Nebulisasi), edukasi/konseling |
| **15** | Tatalaksana (Farmasi & Diet) | `POST` | `Medication`<br>`MedicationRequest`<br>`QuestionnaireResponse`<br>`MedicationDispense`<br>`MedicationAdministration`<br>`NutritionOrder`<br>`Procedure` | • **Alur Resep**: R/ (`MedicationRequest`) ➔ Pengkajian Resep (`QuestionnaireResponse`) ➔ Dispense (`MedicationDispense`) ➔ Pemberian (`MedicationAdministration`)<br>• Format: Reference terpisah vs `contained`<br>• 12 Variasi: Racikan dtd/non-dtd, topikal, tetes mata, suppositoria, insulin, tapering down, dosis tunggal, sirup prn<br>• **Diet & Edukasi**: Preskripsi gizi (`NutritionOrder`) & Edukasi (`Procedure`) |
| **16** | Prognosis | `POST` | `ClinicalImpression` | Prediksi kesembuhan pasien (ad bonam / dubia / malam) |
| **17** | Rencana Tindak Lanjut | `POST` | `ServiceRequest` | Jadwal kontrol kembali atau rujukan eksternal |
| **18** | Kondisi Saat Pulang | `POST` | `Condition` | Status saat meninggalkan fasyankes (cth: stabil) |
| **19** | Cara Keluar RS | `PUT` | `Encounter` | Update status `finished` + `hospitalization.dischargeDisposition` |
| **20** | Resume Medis & Bundling | `POST` | `Composition`<br>`Bundle` (transaction) | • `Composition`: Resume medis ringkas<br>• `Bundle`: Pengiriman seluruh paket rawat jalan secara atomic |

---

## 3. Variabel Kunci Postman Environment

- **Konektivitas**: `{{base_url}}`, `{{auth_url}}`, `{{client_id}}`, `{{client_secret}}`, `{{token}}`
- **Organisasi & Lokasi**: `{{org_id}}`, `{{Location_Poli}}`, `{{Location_Apotek}}`
- **Subjek & Pelaku**: `{{Patient_id}}`, `{{Practitioner_id}}`, `{{Encounter_id}}`
- **Hasil & Diagnosis**: `{{Condition_DiagnosisPrimer}}`, `{{Condition_DiagnosisSekunder}}`, `{{Observation_TTV}}`, `{{DiagnosticReport_id}}`
- **Farmasi**: `{{Medication_id}}`, `{{MedicationRequest_id}}`, `{{MedicationDispense_id}}`

---

## 4. Pola Relasi Data FHIR

1. **Relasi Wajib per Resource Anak**:
   - `.subject`: `{"reference": "Patient/{{Patient_id}}"}`
   - `.encounter`: `{"reference": "Encounter/{{Encounter_id}}"}`
2. **Standar Kode Kemenkes**:
   - Diagnosis: ICD-10 (Condition) & ICD-9-CM (Procedure)
   - Laboratorium: LOINC (Observation / DiagnosticReport)
   - Farmasi: KFA (Kamus Farmasi dan Alat Kesehatan) pada Medication
3. **Strategi Kirim Data**:
   - **Step-by-step**: Request dikirim real-time sesuai alur poli rawat jalan (POST per tahap).
   - **Batch Transaction**: Menggunakan payload `Bundle Rawat Jalan` (`type: transaction`) saat resume medis disimpan di SIMRS.
