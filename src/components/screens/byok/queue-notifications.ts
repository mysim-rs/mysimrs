import type { EncounterItem } from '#/services/encounter-api.service'
import type { NotificationItem } from './types'

export function createQueueNotifications(
  encounters: EncounterItem[],
): NotificationItem[] {
  return encounters.flatMap((encounter) => {
    const notifications: NotificationItem[] = []

    if (encounter.pharmacyStatus === 'issue') {
      notifications.push({
        id: `notif-pharmacy-${encounter.id}`,
        title: `Kendala Farmasi: ${encounter.patientName}`,
        description: `Pesan Apotek: ${encounter.pharmacyIssueMessage || 'Stok obat kosong'}`,
        category: 'FARMASI',
        summary: `Farmasi membutuhkan penyesuaian resep obat untuk pasien ${encounter.patientName} (${encounter.queueNumber}).`,
        time: 'Baru saja',
        read: false,
        type: 'alert',
        metrics: [
          { label: 'Pasien', value: encounter.patientName },
          { label: 'No. Antrian', value: encounter.queueNumber },
          { label: 'Status Resep', value: 'Perlu Revisi' },
        ],
      })
    }

    if (
      encounter.actionType === 'rujukan_eksternal' &&
      encounter.referralStatus === 'rejected'
    ) {
      notifications.push({
        id: `notif-referral-${encounter.id}`,
        title: `Rujukan Ditolak: ${encounter.patientName}`,
        description: `Alasan penolakan: ${encounter.referralRejectionReason || 'Kapasitas penuh'}`,
        category: 'RUJUKAN',
        summary: `Rujukan eksternal pasien ${encounter.patientName} ke ${encounter.referralTargetHospital} ditolak oleh RS tujuan.`,
        time: 'Baru saja',
        read: false,
        type: 'alert',
        metrics: [
          { label: 'Pasien', value: encounter.patientName },
          {
            label: 'RS Tujuan',
            value: String(encounter.referralTargetHospital),
          },
          { label: 'Status', value: 'Ditolak' },
        ],
      })
    }

    return notifications
  })
}
