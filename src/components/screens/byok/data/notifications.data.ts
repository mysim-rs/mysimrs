import type { NotificationItem } from '../types'

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Model Training Selesai',
    description:
      'Algoritma regresi BP telah mencapai konvergensi (MAE: 3.8 mmHg).',
    category: 'ML Training Pipeline',
    summary:
      'Model regresi estimasi tekanan darah berbasis deep multimodal transformer (sinkronisasi ECG Lead I + PPG) telah menyelesaikan 100 epoch pelatihan dengan kurva loss konvergen.',
    metrics: [
      { label: 'MAE SBP', value: '3.82 mmHg' },
      { label: 'RMSE DBP', value: '5.14 mmHg' },
      { label: 'Pearson r', value: '0.914' },
    ],
    logs: [
      '[14:20:02] Initializing CUDA backend on PyTorch v2.5...',
      '[14:20:10] Loaded 1,420 subject records (train=1,136, val=284)',
      '[14:23:45] Epoch 100/100 completed. Val Loss: 0.0418',
      '[14:23:46] Saved model checkpoint to /models/bp_transformer_v2.pt',
    ],
    recommendedAction:
      'Model siap dievaluasi pada subjek uji eksternal atau dipreview dalam tab Lab Notebook.',
    time: '5 mnt lalu',
    read: false,
    type: 'success',
  },
  {
    id: 'notif-2',
    title: 'Anomali Sinyal ECG',
    description:
      'Kualitas sinyal pada subjek ID #409 berada di bawah ambang batas (SNR < 12dB).',
    category: 'Signal Quality Control',
    summary:
      'Pre-processing filter mendeteksi degradasi sinyal yang signifikan akibat baseline wandering dan motion artifact pada rekaman pasien rawat jalan ID #409.',
    metrics: [
      { label: 'Subjek ID', value: '#409' },
      { label: 'Measured SNR', value: '9.4 dB (Min: 12dB)' },
      { label: 'Action Taken', value: 'Segment Rejected' },
    ],
    logs: [
      '[14:02:11] Ingesting telemetry data for Subject #409',
      '[14:02:13] WARN: Motion artifact detected in interval [02:14 - 03:45]',
      '[14:02:14] Baseline wander drift: ±1.2 mV (Exceeds 0.5 mV threshold)',
      '[14:02:15] Flagging confidence flag to LOW_QUALITY',
    ],
    recommendedAction:
      'Jalankan wavelet denoiser lanjutan atau jadwalkan perekaman ulang sinyal.',
    time: '23 mnt lalu',
    read: false,
    type: 'alert',
  },
  {
    id: 'notif-3',
    title: 'Dataset Disinkronkan',
    description:
      '14 rekam jejak PPG rawat jalan berhasil diimpor ke workspace.',
    category: 'Data Ingestion',
    summary:
      'Sebanyak 14 file raw data PPG dual-wavelength (Red + Infrared) dari poliklinik kardiovaskular telah selesai dipetakan ke format standar penelitian.',
    metrics: [
      { label: 'File Ditambahkan', value: '14 Berkas' },
      { label: 'Durasi Total', value: '70 Jam' },
      { label: 'Ground Truth', value: 'Cuff Validated' },
    ],
    logs: [
      '[13:10:00] Batch sync started for Cardiovascular Unit',
      '[13:10:45] Verified checksums and timestamps',
      '[13:11:02] Ingestion completed without data loss',
    ],
    recommendedAction:
      'Ekstraksi fitur turunan Pulse Transit Time (PTT) dapat dimulai.',
    time: '1 jam lalu',
    read: true,
    type: 'info',
  },
  {
    id: 'notif-4',
    title: 'Laporan Riset Siap',
    description: 'Dokumen analisis komparasi metodologi siap ditinjau.',
    category: 'Reporting & Documentation',
    summary:
      'Dokumen perbandingan artikel terkait dan sintesis evaluasi generalisasi model telah digenerate ke dalam format Markdown.',
    metrics: [
      { label: 'Dokumen', value: 'perbandingan_artikel_terkait.md' },
      { label: 'Status', value: 'Siap Ditinjau' },
    ],
    logs: [
      '[11:00:12] Synthesizing literature comparison table',
      '[11:00:15] Generated markdown artifact to project root',
    ],
    recommendedAction:
      'Klik tab perbandingan artikel terkait untuk melihat tabel perbandingan komprehensif.',
    time: '3 jam lalu',
    read: true,
    type: 'info',
  },
]
