import { useEffect, useState } from 'react'
import {
  Building2,
  ChevronRight,
  Hospital,
  Layers,
  LogOut,
  Radio,
  Server,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { ItFacilityList } from './it-facility-list'
import { ItHospitalProfile } from './it-hospital-profile'
import { authClient, signOut } from '#/lib/auth-client'
import {
  fetchFacilities,
  fetchHospitalProfile,
  type FacilityItem,
  type HospitalProfileItem,
} from '#/services/facility-api.service'

type AdminItTab = 'fasilitas' | 'rumah_sakit'

export function ItScreen() {
  const { data: session } = authClient.useSession()
  const userName = session?.user?.name || 'Admin IT RS'
  const userEmail = session?.user?.email || 'it@rsa.local'
  const org =
    (session?.user as { satusehatOrganization?: string })
      ?.satusehatOrganization || 'A'

  const [activeTab, setActiveTab] = useState<AdminItTab>('fasilitas')

  const [facilities, setFacilities] = useState<FacilityItem[]>([])
  const [profile, setProfile] = useState<HospitalProfileItem | null>(null)
  const [loadingFacilities, setLoadingFacilities] = useState(false)
  const [loadingProfile, setLoadingProfile] = useState(false)

  const loadFacilities = async (silent = false) => {
    if (!silent) setLoadingFacilities(true)
    try {
      const data = await fetchFacilities()
      setFacilities(data)
    } catch {
      if (!silent) toast.error('Gagal memuat daftar fasilitas RS')
    } finally {
      if (!silent) setLoadingFacilities(false)
    }
  }

  const loadProfile = async (silent = false) => {
    if (!silent) setLoadingProfile(true)
    try {
      const data = await fetchHospitalProfile()
      setProfile(data)
    } catch {
      if (!silent) toast.error('Gagal memuat profil RS')
    } finally {
      if (!silent) setLoadingProfile(false)
    }
  }

  useEffect(() => {
    loadFacilities()
    loadProfile()
  }, [])

  return (
    <div className="flex min-h-screen bg-slate-50/60 font-sans text-slate-900">
      {/* Left Sidebar matching sketch: home.png & fasilitas-rs.png */}
      <aside className="w-64 shrink-0 border-r-2 border-slate-300 bg-white flex flex-col justify-between p-5 shadow-xs">
        <div className="space-y-6">
          {/* Hospital / Brand Header */}
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-teal-800 text-white shadow-xs">
              <Server className="size-5" />
            </div>
            <div>
              <div className="text-base font-black tracking-tight text-slate-950">
                SIMRS • Admin IT
              </div>
              <div className="text-[11px] font-semibold text-teal-800 flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-teal-600"></span>
                RS {org} (SATUSEHAT)
              </div>
            </div>
          </div>

          {/* Navigation Menu matching sketch */}
          <nav className="space-y-1.5">
            {/* Tab: Fasilitas RS */}
            <button
              type="button"
              onClick={() => setActiveTab('fasilitas')}
              className={`w-full flex items-center justify-between rounded-2xl px-4 py-3.5 text-left text-sm font-bold transition-all ${
                activeTab === 'fasilitas'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Building2
                  className={`size-5 ${
                    activeTab === 'fasilitas'
                      ? 'text-teal-400'
                      : 'text-slate-500'
                  }`}
                />
                <span>Fasilitas RS</span>
              </div>
              {activeTab === 'fasilitas' && (
                <ChevronRight className="size-4 text-slate-400" />
              )}
            </button>

            {/* Tab: Rumah Sakit */}
            <button
              type="button"
              onClick={() => setActiveTab('rumah_sakit')}
              className={`w-full flex items-center justify-between rounded-2xl px-4 py-3.5 text-left text-sm font-bold transition-all ${
                activeTab === 'rumah_sakit'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Hospital
                  className={`size-5 ${
                    activeTab === 'rumah_sakit'
                      ? 'text-indigo-400'
                      : 'text-slate-500'
                  }`}
                />
                <span>Rumah Sakit</span>
              </div>
              {activeTab === 'rumah_sakit' && (
                <ChevronRight className="size-4 text-slate-400" />
              )}
            </button>
          </nav>
        </div>

        {/* Sidebar Footer: User Info + [Logout] matching sketch */}
        <div className="space-y-3 pt-4 border-t border-slate-100">
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="flex size-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <User className="size-4" />
            </div>
            <div className="truncate">
              <div className="text-xs font-bold text-slate-900 truncate">
                {userName}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {userEmail}
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            onClick={() => signOut()}
            className="w-full justify-center gap-2 rounded-xl border-slate-200 text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="size-3.5" />
            Logout
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto px-6 py-8 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-5xl">
          {activeTab === 'fasilitas' ? (
            <ItFacilityList
              facilities={facilities}
              loading={loadingFacilities}
              onRefresh={() => loadFacilities(true)}
            />
          ) : (
            <ItHospitalProfile
              profile={profile}
              loading={loadingProfile}
              onRefresh={() => loadProfile(true)}
            />
          )}
        </div>
      </main>
    </div>
  )
}
