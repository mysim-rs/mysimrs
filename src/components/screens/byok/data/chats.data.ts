import type { ChatSession } from '../types'

export const INITIAL_CHATS: ChatSession[] = [
  {
    id: 'chat-1',
    title: 'Chat 1',
    badge: 3,
    updatedAt: '12 menit lalu',
    messages: [
      {
        id: 'c1-m1',
        role: 'user',
        content:
          'Tolong buat ringkasan komparasi antara ECG dan PPG untuk estimasi tekanan darah tanpa manset.',
      },
      {
        id: 'c1-m2',
        role: 'assistant',
        content: 'Berikut adalah ringkasan komparasi teknis sinyal ECG vs PPG:',
        summaryTitle: 'Komparasi Modalitas Sinyal:',
        bulletPoints: [
          {
            label: 'ECG (Elektrokardiogram)',
            text: 'Memberikan informasi timing depolarisasi ventrikel (gelombang R) dengan ketahanan tinggi terhadap artefak gerak periferal.',
          },
          {
            label: 'PPG (Fotopletismogram)',
            text: 'Mudah diukur di ujung jari/pergelangan tangan melalui modul optik, namun rentan degradasi bentuk gelombang akibat perfusi rendah.',
          },
          {
            label: 'Kombinasi Multimodal',
            text: 'Menghitung Pulse Transit Time (PTT) / Pulse Arrival Time (PAT) sebagai korelator hemodinamik BP yang jauh lebih presisi dibanding fitur univariat.',
          },
        ],
      },
    ],
  },
  {
    id: 'chat-2',
    title: 'Chat 2',
    badge: 9,
    updatedAt: 'Baru saja',
    messages: [
      {
        id: 'c2-m1',
        role: 'user',
        content:
          "oh ya, subjek apa yang akan diteliti dan bagaimana data dianalisis dan dikumpulkan\nMake sure to use the skills: 'scientific-critical-thinking'",
        skills: ['scientific-critical-thinking'],
      },
      {
        id: 'c2-m2',
        role: 'assistant',
        reasoning: 'Reasoning',
        steps: [
          {
            type: 'decision',
            title: 'Notebook • Decision',
            detail: 'Rancangan subjek diasumsikan untuk pasien de...',
            targetTabId: 'notebook',
            viewLink: 'View in notebook',
          },
          {
            type: 'write',
            title: 'write',
            detail: 'metodologi_subjek_pengumpulan_analisis_bp.md',
            targetTabId: 'metodologi',
          },
          {
            type: 'method',
            title: 'Notebook • Method',
            detail: 'Protokol subjek dan analisis disusun dengan unit ...',
            targetTabId: 'notebook',
            viewLink: 'View in notebook',
          },
        ],
        blockedFile: 'metodologi_subjek_pengumpulan_analisis_bp.md',
        summaryTitle: 'Ringkasnya:',
        bulletPoints: [
          {
            label: 'Subjek',
            text: 'pasien dewasa rawat jalan, mencakup BP normal hingga hipertensi.',
          },
          {
            label: 'Pengumpulan',
            text: 'ECG satu kanal + PPG direkam simultan; BP rujukan dari cuff tervalidasi berulang.',
          },
          {
            label: 'Analisis',
            text: 'split berdasarkan pasien, bukan segmen; model diuji pada pasien baru; bandingkan ECG+PPG vs PPG saja.',
          },
          {
            label: 'Metrik',
            text: 'MAE, RMSE, bias ± SD, BHS, Bland-Altman, serta performa pada kualitas sinyal berbeda.',
          },
        ],
      },
    ],
  },
  {
    id: 'chat-3',
    title: 'Chat 3',
    badge: 0,
    updatedAt: '1 jam lalu',
    messages: [],
  },
]
