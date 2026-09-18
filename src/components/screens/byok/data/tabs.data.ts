import type { CenterDocTab } from '../types'

export const DEFAULT_CENTER_TABS: CenterDocTab[] = [
  {
    id: 'notebook',
    title: 'List Pasien Poli',
    iconType: 'notebook',
    fileName: 'list_pasien_poli.simrs',
    badge: 'PASIEN',
    contentId: 'notebook',
    unclosable: true,
  },
  {
    id: 'compute',
    title: 'Compute',
    iconType: 'compute',
    fileName: 'cluster_execution.py',
    badge: 'COMPUTE',
    contentId: 'compute',
  },
  {
    id: 'perbandingan',
    title: 'perbandingan_artikel...',
    iconType: 'markdown',
    fileName: 'perbandingan_artikel_terkait.md',
    badge: 'MARKDOWN',
    contentId: 'perbandingan',
  },
  {
    id: 'rumusan',
    title: 'rumusan_masalah_da...',
    iconType: 'markdown',
    fileName: 'rumusan_masalah_dan_hipotesis.md',
    badge: 'MARKDOWN',
    contentId: 'rumusan',
  },
  {
    id: 'urgensi',
    title: 'urgensi_dan_kontribu...',
    iconType: 'markdown',
    fileName: 'urgensi_dan_kontribusi_penelitian_bp.md',
    badge: 'MARKDOWN',
    contentId: 'urgensi',
  },
  {
    id: 's41598',
    title: 's41598...',
    iconType: 'markdown',
    fileName: 's41598_nature_benchmark.md',
    badge: 'MARKDOWN',
    contentId: 's41598',
  },
]
