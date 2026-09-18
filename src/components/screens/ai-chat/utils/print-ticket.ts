import { toast } from 'sonner'
import { getValidTicketText, getFormattedTicketDate } from './ticket-utils'

/**
 * Opens dedicated isolated window for HD 1024px print slip
 */
export function printQueueTicketSlip(data: Record<string, any>, defaultHospitalName: string) {
  const hospitalName = getValidTicketText(data.hospitalName, defaultHospitalName)
  const queueNumber = getValidTicketText(data.queueNumber, '001')
  const locationName = getValidTicketText(data.locationName || data.poliName, 'Poliklinik')
  const patientName = getValidTicketText(data.patientName, 'Pasien')
  const patientNik = getValidTicketText(data.patientNik, '')
  const scheduleDate = getFormattedTicketDate(data)
  const satusehatId = getValidTicketText(data.satusehatId, '')
  const printTime = new Date().toLocaleString('id-ID', {
    dateStyle: 'full',
    timeStyle: 'medium',
  })

  const printWindow = window.open('', '_blank', 'width=1100,height=850')
  if (!printWindow) {
    toast.error('Gagal membuka jendela cetak. Pastikan browser mengizinkan popup.')
    return
  }

  const styles = `
    @page { size: A4 portrait; margin: 12mm 15mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 32px 16px; font-size: 14px; line-height: 1.5; display: flex; justify-content: center; }
    .ticket-container { width: 100%; max-width: 1024px; background: #fff; border: 2px solid #059669; border-radius: 20px; padding: 40px 48px; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.05); position: relative; }
    .ticket-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 24px; margin-bottom: 28px; }
    .hospital-title { font-size: 24px; font-weight: 800; color: #065f46; letter-spacing: -0.5px; margin: 0; text-transform: uppercase; }
    .hospital-sub { font-size: 13px; color: #64748b; font-weight: 500; margin-top: 4px; }
    .badge-official { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; font-size: 12px; font-weight: 700; padding: 6px 16px; border-radius: 9999px; text-transform: uppercase; }
    .queue-hero-box { background: linear-gradient(135deg, #064e3b 0%, #047857 100%); color: #fff; border-radius: 16px; padding: 28px; text-align: center; margin-bottom: 32px; }
    .queue-hero-label { font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: #a7f3d0; margin-bottom: 8px; }
    .queue-hero-number { font-size: 72px; font-weight: 900; font-family: ui-monospace, SFMono-Regular, monospace; line-height: 1; letter-spacing: 2px; margin: 6px 0 12px 0; }
    .queue-hero-destination { font-size: 20px; font-weight: 700; color: #fff; background: rgba(255,255,255,0.15); display: inline-block; padding: 6px 20px; border-radius: 8px; }
    .info-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px 32px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px 28px; margin-bottom: 28px; }
    .info-item { display: flex; flex-direction: column; gap: 4px; }
    .info-label { font-size: 12px; font-weight: 600; color: #64748b; text-transform: uppercase; }
    .info-value { font-size: 16px; font-weight: 700; color: #0f172a; }
    .info-code { font-family: ui-monospace, monospace; font-size: 13px; background: #e2e8f0; padding: 2px 6px; border-radius: 4px; display: inline-block; width: fit-content; }
    .instructions-box { border-left: 4px solid #059669; background: #f0fdf4; border-radius: 0 12px 12px 0; padding: 18px 24px; margin-bottom: 28px; }
    .instructions-title { font-size: 14px; font-weight: 700; color: #166534; margin-bottom: 8px; }
    .instructions-list { margin: 0; padding-left: 20px; color: #374151; font-size: 13px; }
    .instructions-list li { margin-bottom: 6px; }
    .ticket-footer { display: flex; justify-content: space-between; align-items: center; border-top: 1px dashed #cbd5e1; padding-top: 20px; font-size: 12px; color: #64748b; }
    .btn-actions { margin-top: 24px; display: flex; gap: 12px; justify-content: flex-end; }
    .btn { display: inline-flex; align-items: center; justify-content: center; padding: 12px 24px; font-size: 14px; font-weight: 700; border-radius: 10px; cursor: pointer; border: none; }
    .btn-primary { background: #059669; color: #fff; }
    @media print { body { background: #fff !important; padding: 0 !important; } .ticket-container { border: 2px solid #000 !important; box-shadow: none !important; padding: 24px 30px !important; max-width: 100% !important; } .no-print { display: none !important; } }
  `

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Struk Antrian Resmi - ${queueNumber} - ${patientName}</title>
      <style>${styles}</style>
    </head>
    <body>
      <div class="ticket-container">
        <div class="ticket-header">
          <div>
            <h1 class="hospital-title">${hospitalName}</h1>
            <div class="hospital-sub">Sistem Informasi Manajemen Rumah Sakit Terintegrasi SATUSEHAT</div>
          </div>
          <div class="badge-official">Bukti Registrasi Resmi</div>
        </div>

        <div class="queue-hero-box">
          <div class="queue-hero-label">Nomor Antrian Pelayanan</div>
          <div class="queue-hero-number">${queueNumber}</div>
          <div class="queue-hero-destination">${locationName}</div>
        </div>

        <div class="info-grid">
          <div class="info-item">
            <span class="info-label">Nama Pasien</span>
            <span class="info-value">${patientName}</span>
          </div>
          <div class="info-item">
            <span class="info-label">Jadwal Pemeriksaan</span>
            <span class="info-value" style="color:#047857;">${scheduleDate}</span>
          </div>
          ${patientNik ? `
          <div class="info-item">
            <span class="info-label">Nomor Induk Kependudukan (NIK)</span>
            <span class="info-value">${patientNik}</span>
          </div>` : ''}
          <div class="info-item">
            <span class="info-label">Poliklinik / Unit Tujuan</span>
            <span class="info-value">${locationName}</span>
          </div>
          ${satusehatId ? `
          <div class="info-item" style="grid-column: span 2;">
            <span class="info-label">Identitas SATUSEHAT (IHS / ID Pasien)</span>
            <span class="info-code">${satusehatId}</span>
          </div>` : ''}
        </div>

        <div class="instructions-box">
          <div class="instructions-title">Petunjuk & Ketentuan Pasien:</div>
          <ul class="instructions-list">
            <li>Mohon tiba di poliklinik sekurang-kurangnya <strong>30 menit</strong> sebelum perkiraan waktu pelayanan.</li>
            <li>Tunjukkan struk digital atau cetak ini kepada petugas pendaftaran / anjungan pendaftaran mandiri (APM).</li>
            <li>Bawalah kartu identitas resmi (KTP / KIA), kartu BPJS Kesehatan (jika menggunakan jaminan), serta rujukan terkait.</li>
            <li>Nomor antrian dapat dibatalkan atau dipanggil ulang apabila pasien tidak hadir saat nomor dipanggil 3 kali.</li>
          </ul>
        </div>

        <div class="ticket-footer">
          <div>Waktu Registrasi & Cetak: <strong>${printTime}</strong></div>
          <div>Validitas Sistem: <strong>Terverifikasi Digital SIMRS</strong></div>
        </div>

        <div class="btn-actions no-print">
          <button class="btn btn-primary" onclick="window.print()">
            🖨️ Cetak / Simpan PDF (1024px)
          </button>
        </div>
      </div>

      <script>
        window.onload = function() {
          setTimeout(function() {
            window.print();
          }, 350);
        };
      </script>
    </body>
    </html>
  `

  printWindow.document.open()
  printWindow.document.write(htmlContent)
  printWindow.document.close()
}
