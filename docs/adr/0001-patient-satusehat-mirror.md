# Patient sebagai master SIMRS dengan mirror SATUSEHAT

Patient menjadi master data SIMRS, sementara seluruh field Patient yang digunakan pada body SATUSEHAT dipertahankan di database. Field scalar dipakai untuk identitas dan pencarian, sedangkan field FHIR bertingkat disimpan sebagai JSONB agar bentuk payload tetap utuh tanpa membuat tabel anak sebelum benar-benar diperlukan.
