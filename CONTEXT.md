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
