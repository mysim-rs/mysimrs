/**
 * Portal & Subdomain Configuration
 *
 * Distinguishes between:
 * 1. Public Portal (e.g. rsjunaraba.com, mysimrs.vercel.app, ?portal=public) -> Dedicated for Patients (AI Chat & Registration)
 * 2. Staff Portal (e.g. petugas.rsjunaraba.com, staf.mysimrs.vercel.app, admin.domain.com, ?portal=staff) -> Dedicated for Hospital Staff (Login & Internal SIMRS)
 */

export function isStaffSubdomain(hostnameOrUrl?: string | null): boolean {
  if (typeof window !== 'undefined') {
    const urlParams = new URLSearchParams(window.location.search)
    const portalParam = urlParams.get('portal')?.toLowerCase()
    if (portalParam === 'staff' || portalParam === 'petugas' || portalParam === 'admin') {
      return true
    }
    if (portalParam === 'public' || portalParam === 'pasien' || portalParam === 'ai') {
      return false
    }

    const host = window.location.hostname.toLowerCase()
    return isStaffHostname(host)
  }

  if (hostnameOrUrl) {
    try {
      const cleanHost = hostnameOrUrl.includes('://')
        ? new URL(hostnameOrUrl).hostname.toLowerCase()
        : hostnameOrUrl.split(':')[0].toLowerCase()

      return isStaffHostname(cleanHost)
    } catch {
      return false
    }
  }

  return false
}

function isStaffHostname(host: string): boolean {
  // Common staff subdomains
  if (
    host.startsWith('petugas.') ||
    host.startsWith('staf.') ||
    host.startsWith('staff.') ||
    host.startsWith('admin.') ||
    host.startsWith('portal.') ||
    host.startsWith('app.') ||
    host.startsWith('internal.') ||
    host.startsWith('simrs.') ||
    host.startsWith('dokter.') ||
    host.startsWith('medis.')
  ) {
    return true
  }

  // Support Vercel branch/subdomain patterns like petugas-mysimrs.vercel.app
  if (
    host.includes('petugas-') ||
    host.includes('staff-') ||
    host.includes('admin-') ||
    host.includes('internal-')
  ) {
    return true
  }

  return false
}

export function getStaffPortalUrl(): string {
  if (typeof window === 'undefined') return '/login'

  const host = window.location.hostname
  const port = window.location.port ? `:${window.location.port}` : ''
  const protocol = window.location.protocol

  // If already on staff subdomain or localhost, just navigate to /login
  if (isStaffHostname(host) || host === 'localhost' || host === '127.0.0.1') {
    return '/login'
  }

  // If on Vercel domain (e.g. mysimrs.vercel.app)
  if (host.endsWith('.vercel.app')) {
    const parts = host.split('.')
    return `${protocol}//petugas-${parts[0]}.vercel.app/login`
  }

  // If on custom domain (e.g. rsjunaraba.com)
  return `${protocol}//petugas.${host}/login`
}
