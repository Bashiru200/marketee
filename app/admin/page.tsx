'use client'
import { useTranslator } from '@/lib/useLocale'

import Loading from '@/app/admin/loading'
import { WorkspaceBrand, WorkspaceIdentity } from '@/components/layout/WorkspaceSidebar'
import Overview from '@/components/admin/Overview'
import ImportRuns from '@/components/admin/ImportRuns'
import { useEffect, useMemo, useState } from 'react'
import { defaults, groupContacts, contactsCSV, eligibleContacts, loadDirectory } from '@/lib/businessContacts'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  Shield, BadgeCheck, Search, X, Trash2, TrendingUp, Users, Building2,
  MessageSquare, DollarSign, ClipboardList, Loader2, Eye, CheckCircle2,
  XCircle, Crown, Megaphone, Zap, Mail, Flag, Menu,
} from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import { useAuditLog } from '@/lib/useAuditLog'
import { useAuth } from '@/lib/auth'
import type { AdminPermission } from '@/lib/permissions'

import UserManagement from '@/components/admin/UserManagement'
import ReviewModeration from '@/components/admin/Reviewmoderation'
import PlatformAnalytics from '@/components/admin/Platformanalytics'
import RevenueDashboard from '@/components/admin/RevenueDashboard'
import AuditLog from '@/components/admin/AuditLog'
import AdminManagement from '@/components/admin/AdminManagement'
import AnnouncementManager from '@/components/admin/AnnouncementManager'
import FeatureFlagsManager from '@/components/admin/FeatureFlagsManager'
import BroadcastEmail from '@/components/admin/BroadcastEmail'
import BusinessClaimsManager from '@/components/admin/BusinessClaimsManager'
import ReportsQueue from '@/components/admin/ReportsQueue'
import BetaList from '@/components/admin/BetaList'
import AdminAgent from '@/components/admin/AdminAgent'

type Plan = 'starter' | 'growth' | 'pro_store'
type OldPlan = 'free' | 'premium' | 'storefront'
type ActiveTab =
  | 'overview'
  | 'businesses'
  | 'users'
  | 'reviews'
  | 'imports'
  | 'analytics'
  | 'revenue'
  | 'audit'
  | 'admins'
  | 'announcements'
  | 'flags'
  | 'broadcast'
  | 'claims'
  | 'reports'
  | 'beta'
  | 'agents'

interface Business {
  id: string
  name: string
  category: string | null
  city: string | null
  state: string | null
  country: string | null
  cover_image: string | null
  rating: number
  review_count: number
  verified: boolean
  premium: boolean
  featured: boolean
  plan: Plan | OldPlan | null
  slug: string | null
  created_at: string
  phone: string | null
  sms: string
  owner_id: string | null
  profiles: { name: string | null; email: string | null } | null
}

const GRADIENTS: Record<string, string> = {
  food: 'linear-gradient(135deg,#c5eadb,#9fdcc3)',
  restaurant: 'linear-gradient(135deg,#EEEDFE,#AFA9EC)',
  fashion: 'linear-gradient(135deg,#FAEEDA,#FAC775)',
  beauty: 'linear-gradient(135deg,#FBEAF0,#ED93B1)',
  herbs: 'linear-gradient(135deg,#EAF3DE,#C0DD97)',
  music: 'linear-gradient(135deg,#FAECE7,#F0997B)',
  crafts: 'linear-gradient(135deg,#E6F1FB,#85B7EB)',
  services: 'linear-gradient(135deg,#F1EFE8,#B4B2A9)',
}

const PLAN_CONFIG: Record<Plan, { label: string; color: string; bg: string; description: string }> = {
  starter: {
    label: 'Starter',
    color: '#6B7280',
    bg: '#F3F4F6',
    description: 'Free listing, map pin, reviews',
  },
  growth: {
    label: 'Growth',
    color: '#1D9E75',
    bg: '#E1F5EE',
    description: '$29/mo · Featured search, photos, products, analytics',
  },
  pro_store: {
    label: 'Pro Store',
    color: '#085041',
    bg: '#c5eadb',
    description: '$49/mo · Custom URL, enquiries, promotions, full storefront',
  },
}

const NAV_TABS: {
  id: ActiveTab
  label: string
  icon: React.ElementType
  permission: AdminPermission | '__super_admin__'
}[] = [
  { id: 'overview', label: 'Overview', icon: TrendingUp, permission: 'manage_businesses' },
  { id: 'businesses', label: 'Listings', icon: Building2, permission: 'manage_businesses' },
  { id: 'imports', label: 'Imports', icon: ClipboardList, permission: 'manage_businesses' },
  { id: 'users', label: 'Users', icon: Users, permission: 'manage_users' },
  { id: 'reviews', label: 'Reviews', icon: MessageSquare, permission: 'moderate_reviews' },
  { id: 'analytics', label: 'Analytics', icon: TrendingUp, permission: 'view_analytics' },
  { id: 'revenue', label: 'Revenue', icon: DollarSign, permission: 'view_revenue' },
  { id: 'audit', label: 'Audit log', icon: ClipboardList, permission: 'view_audit_log' },
  { id: 'admins', label: 'Admin team', icon: Shield, permission: '__super_admin__' },
  { id: 'announcements', label: 'Announcements', icon: Megaphone, permission: '__super_admin__' },
  { id: 'flags', label: 'Feature flags', icon: Zap, permission: '__super_admin__' },
  { id: 'broadcast', label: 'Send email', icon: Mail, permission: '__super_admin__' },
  { id: 'claims', label: 'Approvals', icon: Building2, permission: 'manage_businesses' },
  { id: 'reports', label: 'Reports', icon: Flag, permission: 'moderate_reviews' },
  { id: 'beta', label: 'Beta & Waitlist', icon: Users, permission: '__super_admin__' },
  { id: 'agents', label: 'Agents', icon: Users, permission: '__super_admin__' },
]

function normalizePlan(plan: Business['plan']): Plan {
  if (plan === 'premium') return 'growth'
  if (plan === 'storefront') return 'pro_store'
  if (plan === 'free') return 'starter'
  return plan ?? 'starter'
}

function AdminSidebar({
  activeTab,
  setActiveTab,
  isSuperAdmin,
  canSeeTab,
  open,
  onClose,
}: {
  activeTab: ActiveTab
  setActiveTab: (tab: ActiveTab) => void
  isSuperAdmin: boolean
  canSeeTab: (tab: (typeof NAV_TABS)[number]) => boolean
  open: boolean
  onClose: () => void
}) {
  const ui = useTranslator()

  const {profile,user} = useAuth()
  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onClose} />
      )}

      <aside
        className={`
          workspace-sidebar flex fixed lg:sticky top-0 left-0 z-50 lg:z-0 h-dvh transition-transform duration-300
          ${open ? 'visible' : 'invisible lg:visible'}
          ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <WorkspaceBrand label={ui("Admin")}/>
        <button aria-label={ui("Close navigation")} onClick={onClose} className="absolute right-3 top-3 lg:hidden p-2"><X size={18}/></button>
        <nav className="space-y-1">
          {NAV_TABS.filter(canSeeTab).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id

            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id)
                  window.scrollTo(0, 0)
                  onClose()
                }}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={17} />
                {ui(label)}
              </button>
            )
          })}
        </nav>

        <WorkspaceIdentity name={profile?.name || user?.email || 'Admin'} role={isSuperAdmin ? 'Super admin' : 'Admin'}/>
      </aside>
    </>
  )
}

export default function AdminPage() {
  const ui = useTranslator()

  const router = useRouter()
  const supabase = createClient()
  const { log } = useAuditLog()

  const {
    isLoggedIn,
    isAdmin,
    isSuperAdmin,
    hasPermission,
    loading: authLoading,
  } = useAuth()

  const [businesses, setBusinesses] = useState<Business[]>([])
  const allowed = isAdmin && (isSuperAdmin || hasPermission('manage_businesses'))
  const [filters, setFilters] = useState(defaults)
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview')
  const [claimName,setClaimName] = useState('')
  const [flaggedOnly,setFlaggedOnly] = useState(false)
  const [searchTarget,setSearchTarget] = useState<ActiveTab>('businesses')
  const [searchText,setSearchText] = useState('')
  const [searchVersion,setSearchVersion] = useState(0)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [updating, setUpdating] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [confirmDel, setConfirmDel] = useState<string | null>(null)
  const [planModal, setPlanModal] = useState<Business | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [selection, setSelected] = useState<Set<string>>(new Set())
  const [bulkAction, setBulkAction] = useState('')
  const [bulkLoading, setBulkLoading] = useState(false)
  const [confirmBulk, setConfirmBulk] = useState(false)

  useEffect(() => {
    if (authLoading) return

    if (!isLoggedIn) {
      router.replace('/auth/login')
      return
    }

    if (!isAdmin) {
      router.replace('/')
      return
    }

    if (allowed) loadAll()

  }, [authLoading, isLoggedIn, isAdmin, allowed, router])

  function showToast(message: string) {
    setToast(message)
    setTimeout(() => setToast(null), 3000)
  }

  function canSeeTab(tab: (typeof NAV_TABS)[number]) {
    if (isSuperAdmin) return true
    if (tab.permission === '__super_admin__') return false
    return hasPermission(tab.permission)
  }

  async function loadAll() {
    setLoading(true)
    try {
      setBusinesses(await loadDirectory<Business>())
      setFailed(false)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }

  const groups = useMemo(() => groupContacts(businesses, filters, query, b => normalizePlan(b.plan)),
    [businesses, filters, query])
  const filtered = groups[filters.phone as keyof typeof groups]
  const currentPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / 9) - 1))
  const selected = new Set(filtered.filter(b => selection.has(b.id)).map(b => b.id))
  const targets = eligibleContacts(filtered.filter(b => !selected.size || selected.has(b.id)))

  async function exportContacts(csv: boolean) {
    setBusy(true)
    try {
      const fresh = await loadDirectory<Business>()
      setBusinesses(fresh)
      const requested = new Map(targets.map(b => [b.id, b]))
      const rows = eligibleContacts(fresh.filter(b => {
        const old = requested.get(b.id)
        return old && old.phone === b.phone && old.owner_id === b.owner_id
      }))
      if (!rows.length) return showToast('No eligible contacts remain')
      if (csv) {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(new Blob([contactsCSV(rows, window.location.origin)], { type: 'text/csv;charset=utf-8' }))
        link.download = 'sms-contacts.csv'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      } else {
        await navigator.clipboard.writeText(rows.map(b => b.phone).join('\n'))
      }
      showToast((csv ? 'Exported ' : 'Copied ') + rows.length + ' eligible numbers')
    } catch {
      showToast('Export failed. Check access and clipboard permissions.')
    } finally {
      setBusy(false)
    }
  }

  function toggleSelect(id: string) {
    setSelected(() => {
      const next = new Set(selected)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    if (selected.size === filtered.length) setSelected(new Set())
    else setSelected(new Set(filtered.map((b) => b.id)))
  }

  async function executeBulkAction() {
    if (!bulkAction || selected.size === 0) return

    setBulkLoading(true)
    const ids = Array.from(selected)

    try {
      if (bulkAction === 'verify') {
        for (let i = 0; i < ids.length; i += 100) {
          const { error } = await supabase.from('businesses').update({ verified: true }).in('id', ids.slice(i, i + 100))
          if (error) throw error
        }
        setBusinesses((rows) => rows.map((b) => (selected.has(b.id) ? { ...b, verified: true } : b)))
        await log({ action: 'verify_business', entityType: 'business', entityName: `Bulk: ${ids.length}`, details: { count: ids.length } })
        showToast(`${ids.length} businesses verified`)
      }

      if (bulkAction === 'unverify') {
        for (let i = 0; i < ids.length; i += 100) {
          const { error } = await supabase.from('businesses').update({ verified: false }).in('id', ids.slice(i, i + 100))
          if (error) throw error
        }
        setBusinesses((rows) => rows.map((b) => (selected.has(b.id) ? { ...b, verified: false } : b)))
        showToast(`${ids.length} businesses unverified`)
      }

      if (bulkAction === 'growth') {
        for (let i = 0; i < ids.length; i += 100) {
          const { error } = await supabase.from('businesses').update({ plan: 'growth', premium: true, featured: true }).in('id', ids.slice(i, i + 100))
          if (error) throw error
        }
        setBusinesses((rows) => rows.map((b) => selected.has(b.id) ? { ...b, plan: 'growth', premium: true, featured: true } : b))
        await log({ action: 'set_plan', entityType: 'plan', entityName: `Bulk: ${ids.length}`, details: { to: 'growth', count: ids.length } })
        showToast(`${ids.length} businesses set to Growth`)
      }

      if (bulkAction === 'starter') {
        for (let i = 0; i < ids.length; i += 100) {
          const { error } = await supabase.from('businesses').update({ plan: 'starter', premium: false, featured: false }).in('id', ids.slice(i, i + 100))
          if (error) throw error
        }
        setBusinesses((rows) => rows.map((b) => selected.has(b.id) ? { ...b, plan: 'starter', premium: false, featured: false } : b))
        showToast(`${ids.length} businesses moved to Starter`)
      }

      if (bulkAction === 'pro_store') {
        for (let i = 0; i < ids.length; i += 100) {
          const { error } = await supabase.from('businesses').update({ plan: 'pro_store', premium: true, featured: true }).in('id', ids.slice(i, i + 100))
          if (error) throw error
        }
        setBusinesses((rows) => rows.map((b) => selected.has(b.id) ? { ...b, plan: 'pro_store', premium: true, featured: true } : b))
        await log({ action: 'set_plan', entityType: 'plan', entityName: `Bulk: ${ids.length}`, details: { to: 'pro_store', count: ids.length } })
        showToast(`${ids.length} businesses set to Pro Store`)
      }

      if (bulkAction === 'delete') {
        for (let i = 0; i < ids.length; i += 100) {
          const { error } = await supabase.from('businesses').delete().in('id', ids.slice(i, i + 100))
          if (error) throw error
        }
        setBusinesses((rows) => rows.filter((b) => !selected.has(b.id)))
        await log({ action: 'delete_business', entityType: 'business', entityName: `Bulk: ${ids.length}`, details: { count: ids.length } })
        showToast(`${ids.length} businesses deleted`)
      }
    } catch (err) {
      await loadAll()
      const message = err instanceof Error ? err.message : 'Bulk action failed'
      showToast(`Error: ${message}`)
    }

    setSelected(new Set())
    setBulkAction('')
    setConfirmBulk(false)
    setBulkLoading(false)
  }

  async function toggleVerified(business: Business) {
    setUpdating(`${business.id}:verified`)

    const next = !business.verified
    const { error } = await supabase.from('businesses').update({ verified: next }).eq('id', business.id)

    if (error) {
      showToast(`Error: ${error.message}`)
    } else {
      setBusinesses((rows) => rows.map((b) => (b.id === business.id ? { ...b, verified: next } : b)))
      await log({
        action: next ? 'verify_business' : 'unverify_business',
        entityType: 'business',
        entityId: business.id,
        entityName: business.name,
      })
      showToast(`${business.name} ${next ? 'verified' : 'unverified'}`)
    }

    setUpdating(null)
  }

  async function setPlan(id: string, plan: Plan) {
    setUpdating(`${id}:plan`)

    const business = businesses.find((b) => b.id === id)
    const { error } = await supabase
      .from('businesses')
      .update({
        plan,
        premium: plan !== 'starter',
        featured: plan === 'growth' || plan === 'pro_store',
      })
      .eq('id', id)

    if (error) {
      showToast(`Error: ${error.message}`)
    } else {
      setBusinesses((rows) =>
        rows.map((b) =>
          b.id === id
            ? { ...b, plan, premium: plan !== 'starter', featured: plan === 'growth' || plan === 'pro_store' }
            : b
        )
      )

      await log({
        action: 'set_plan',
        entityType: 'plan',
        entityId: id,
        entityName: business?.name,
        details: { from: normalizePlan(business?.plan ?? null), to: plan },
      })

      showToast(`Plan updated to ${PLAN_CONFIG[plan].label}`)
    }

    setUpdating(null)
    setPlanModal(null)
  }

  async function deleteBusiness(id: string) {
    setDeleting(id)

    const business = businesses.find((b) => b.id === id)
    const { error } = await supabase.from('businesses').delete().eq('id', id)

    if (error) {
      showToast(`Error: ${error.message}`)
    } else {
      setBusinesses((rows) => rows.filter((b) => b.id !== id))
      await log({ action: 'delete_business', entityType: 'business', entityId: id, entityName: business?.name })
      showToast('Business deleted')
    }

    setConfirmDel(null)
    setDeleting(null)
  }

  const permitted = NAV_TABS.filter(canSeeTab)
  const current = permitted.find(tab => tab.id === activeTab) ?? permitted[0]
  const section = current?.label ?? 'Admin'
  const searchable = permitted.filter(tab => ['businesses','reviews','users'].includes(tab.id))
  const target = searchable.find(tab => tab.id === searchTarget) ?? searchable[0]
  function navigate(tab:ActiveTab) {
    setActiveTab(tab)
    setFlaggedOnly(false)
    setClaimName('')
    setSearchText('')
    window.scrollTo(0,0)
  }

  function updateFilters(search: string, next = filters) {
    setQuery(search)
    setFilters(next)
    setPage(0)
    setSelected(new Set())
    setBulkAction('')
  }

  if (authLoading || !isAdmin || (allowed && loading)) return <Loading />

  return (
    <div className="min-h-screen bg-[#f3f7f5]">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900 text-white text-sm font-medium px-4 py-3 rounded-xl shadow-lg">
          {toast}
        </div>
      )}

      <div className="lg:hidden sticky top-0 h-16 z-30 bg-white border-b border-gray-100 px-4 py-3 flex items-center justify-between">
        <button
          type="button"
          aria-label={ui("Open admin navigation")}
          onClick={() => setSidebarOpen(true)}
          className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center"
        >
          <Menu size={20} />
        </button>

        <p className="font-bold text-gray-900">{ui(section)}</p>

        <Link href="/" className="text-xs font-semibold text-gray-500">
          Site
        </Link>
      </div>

      <div className="lg:flex">
        <AdminSidebar
          activeTab={current?.id ?? activeTab}
          setActiveTab={navigate}
          isSuperAdmin={isSuperAdmin}
          canSeeTab={canSeeTab}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        <main className="workspace flex-1 min-w-0 px-4 lg:px-8 xl:px-10 pb-10 text-[#132820]">
          <div className="hidden lg:flex sticky top-0 z-30 h-24 bg-white border-b border-[#cddbd4] items-center gap-5 mb-4 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
            <h1 className="text-3xl font-bold tracking-tight mr-auto">{ui(section)}</h1>
            {target && <form className="flex min-w-0 items-center gap-2 bg-[#f3f7f5] rounded-full px-5 h-12" onSubmit={e=>{
              e.preventDefault()
              const text = String(new FormData(e.currentTarget).get('term') ?? '').trim()
              navigate(target.id)
              setSearchText(text)
              setSearchVersion(n=>n+1)
              if(target.id==='businesses') updateFilters(text,defaults)
            }}>
              <select className="text-sm" aria-label={ui("Search in")} value={target.id} onChange={e=>setSearchTarget(e.target.value as ActiveTab)}>
                {searchable.map(tab=><option key={tab.id} value={tab.id}>{ui(tab.label)}</option>)}
              </select>
              <input type="search" name="term" aria-label={ui("Search")} className="min-w-0 w-40 xl:w-56" placeholder={ui('Search')+' '+ui(target.label).toLowerCase()}/>
              <button aria-label={ui("Run search")}><Search size={17}/></button>
            </form>}
            {allowed && <Link href="/businesses/new" className="shrink-0 bg-[#099f79] rounded-full text-white font-semibold px-5 py-3">{ui("+ Add listing")}</Link>}
          </div>
          {!current && <p>{ui("No dashboard permissions assigned.")}</p>}
          {current?.id === 'overview' && allowed && (failed
            ? <button onClick={loadAll}>{ui("Listings unavailable. Retry")}</button>
            : <Overview businesses={businesses} analytics={isSuperAdmin || hasPermission('view_analytics')}
                moderate={isSuperAdmin || hasPermission('moderate_reviews')}
                review={name=>{navigate('claims'); setClaimName(name)}}
                listings={()=>{navigate('businesses'); updateFilters('',defaults)}}
                flagged={()=>{navigate('reviews');setFlaggedOnly(true)}}/>)}
          {current?.id === 'businesses' && !allowed && <p>{ui("Select an authorised section from the admin menu.")}</p>}
          {current?.id === 'users' && <>{isSuperAdmin&&<button className="block ml-auto bg-[#099f79] text-white px-8 py-3 rounded-full" onClick={()=>navigate("admins")}>{ui("Invite admin")}</button>}<UserManagement key={searchVersion} initialQuery={searchText} /></>}
          {current?.id === 'reviews' && <ReviewModeration key={searchVersion} initialQuery={searchText} flaggedOnly={flaggedOnly} />}
          {current?.id === 'analytics' && <PlatformAnalytics />}
          {current?.id === 'imports' && <ImportRuns />}
          {current?.id === 'revenue' && <RevenueDashboard />}
          {current?.id === 'audit' && <AuditLog />}
          {current?.id === 'admins' && isSuperAdmin && <AdminManagement />}
          {current?.id === 'announcements' && isSuperAdmin && <AnnouncementManager />}
          {current?.id === 'flags' && isSuperAdmin && <FeatureFlagsManager />}
          {current?.id === 'broadcast' && isSuperAdmin && <BroadcastEmail />}
          {current?.id === 'claims' && <BusinessClaimsManager initialQuery={claimName} />}
          {current?.id === 'reports' && <ReportsQueue />}
          {current?.id === 'beta' && <BetaList />}
          {current?.id === 'agents' && <AdminAgent />}

          {current?.id === 'businesses' && allowed && (
            <div className="listings bg-white overflow-clip">
              <div className="sticky top-16 lg:top-24 max-h-[45dvh] overflow-y-auto z-20 bg-white">
                {selected.size > 0 && (
                  <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-amber-200" style={{ background: '#d6eee5' }}>
                    <span className="text-sm font-semibold text-amber-800">
                      {selected.size} {ui("selected")}
                    </span>

                    <select
                      value={bulkAction}
                      onChange={(e) => setBulkAction(e.target.value)}
                      className="text-sm border border-amber-300 rounded-lg px-3 py-1.5 bg-white focus:outline-none"
                    >
                      <option value="">{ui("Choose action...")}</option>
                      <option value="verify">{ui("Verify all")}</option>
                      <option value="unverify">{ui("Unverify all")}</option>
                      <option value="growth">{ui("Set to Growth")}</option>
                      <option value="pro_store">{ui("Set to Pro Store")}</option>
                      <option value="starter">{ui("Move to Starter")}</option>
                      <option value="delete">{ui("Delete all")}</option>
                    </select>

                    {bulkAction && (
                      <button
                        type="button"
                        onClick={() => bulkAction === 'delete' ? setConfirmBulk(true) : executeBulkAction()}
                        disabled={bulkLoading}
                        className="flex items-center gap-1.5 text-sm font-semibold text-white px-4 py-1.5 rounded-lg disabled:opacity-60"
                        style={{ background: bulkAction === 'delete' ? '#EF4444' : '#1D9E75' }}
                      >
                        {bulkLoading ? (
                          <>
                            <Loader2 size={13} className="animate-spin" />
                            {ui("Running...")}
                          </>
                        ) : (
                          `Apply to ${selected.size}`
                        )}
                      </button>
                    )}

                    <button type="button" onClick={() => setSelected(new Set())} className="text-xs text-amber-600 hover:text-amber-800 ml-auto">
                      {ui("Clear selection")}
                    </button>
                  </div>
                )}

                <div className="p-4 border-b border-gray-100 flex flex-col xl:flex-row gap-3">
                  <div className="flex items-center gap-2 flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
                    <Search size={14} className="text-gray-400 flex-shrink-0" />

                    <input
                      aria-label={ui("Search businesses by name, phone, city, owner or email")}
                      value={query}
                      onChange={(e) => updateFilters(e.target.value)}
                      placeholder={ui("Name, phone, city or owner…")}
                      className="min-w-0 flex-1 text-sm outline-none bg-transparent text-gray-800 placeholder-gray-400"
                    />

                    {query && (
                      <button type="button" aria-label={ui("Clear search")} onClick={() => updateFilters('')}>
                        <X size={13} className="text-gray-400" />
                      </button>
                    )}
                  </div>

                  <input aria-label={ui("Location")} placeholder={ui("City, state or country")} value={filters.location}
                    onChange={e => updateFilters(query, { ...filters, location: e.target.value })}
                    className="min-w-0 rounded-xl border border-gray-200 px-3 py-2 text-sm" />
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 p-3 text-xs">
                  {Object.entries({
                    phone: Object.keys(groups),
                    sms: ['All SMS statuses', 'Eligible', 'No consent', 'Opted out'],
                    verification: ['All verification', 'Verified', 'Unverified'],
                    plan: ['All plans', 'Starter', 'Growth', 'Pro Store'],
                  }).map(([key, options]) => (
                    <select key={key} aria-label={key} className="min-w-0 rounded-lg border border-gray-200 p-2 bg-white"
                      value={filters[key as keyof typeof filters]}
                      onChange={e => updateFilters(query, { ...filters, [key]: e.target.value })}>
                      {options.map(option => <option key={option} value={option}>
                        {option}{key === 'phone' ? ' (' + groups[option as keyof typeof groups].length + ')' : ''}
                      </option>)}
                    </select>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-3 px-4 pb-3 text-xs font-semibold text-green-800">
                  <button disabled={busy || !targets.length} className="disabled:opacity-50" onClick={() => exportContacts(false)}>{ui("Copy Phone Numbers")}</button>
                  <button disabled={busy || !targets.length} className="disabled:opacity-50" onClick={() => exportContacts(true)}>{ui("Export CSV")}</button>
                  <span role="status">{busy ? ui('Checking consent…') : targets.length + ' SMS eligible · ' + (selected.size ? 'selection' : 'all matches')}</span>
                  <button className="ml-auto" onClick={() => updateFilters('', defaults)}>{ui("Reset filters")}</button>
                </div>
                {failed && <button className="p-4 text-red-700" onClick={loadAll}>{ui("Loading failed. Retry")}</button>}
                {businesses.some(b => b.sms === 'Unavailable') && <p className="px-4 pb-2 text-xs text-amber-800">{ui("SMS preferences unavailable. Affected numbers excluded.")}</p>}
                {filtered.length > 0 && (
                  <div className="flex items-center gap-3 px-4 py-2.5 bg-gray-50 border-b border-gray-100">
                    <input
                      type="checkbox"
                      aria-label={ui("Select all matches")} checked={selected.size === filtered.length && filtered.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded accent-green-600 cursor-pointer"
                    />

                    <span className="text-xs text-gray-500">
                      {selected.size > 0
                        ? `${selected.size} of ${filtered.length} selected`
                        : `Select all ${filtered.length} businesses`}
                    </span>
                  </div>
                )}

              </div>
              <div className="chips p-4">{['All verification','Verified','Unverified'].map(v=><button key={v} aria-pressed={filters.verification===v} onClick={()=>updateFilters(query,{...filters,verification:v})}>{v==='All verification'?ui('All'):v}</button>)}</div>
              {filtered.length === 0 ? (
                <div className="text-center py-16 text-gray-400">
                  <Building2 size={32} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm">{ui("No businesses found")}</p>
                  {(query || filters !== defaults) && (
                    <button type="button" className="mt-3 text-sm font-semibold text-green-800" onClick={() => updateFilters('', defaults)}>
                      {ui("Reset search and filters")}
                    </button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-[#cbdad4]">
                  <div className="listing-row hidden xl:grid bg-[#f3f7f5] font-semibold p-4"><span/><span>{ui("Business")}</span><span>{ui("Category")}</span><span>{ui("Owner")}</span><span>{ui("City")}</span><span>{ui("Status")}</span><span>{ui("Action")}</span></div>
                  {filtered.slice(currentPage * 9, currentPage * 9 + 9).map((business) => {
                    const plan = normalizePlan(business.plan)
                    const config = PLAN_CONFIG[plan]

                    return (
                      <div key={business.id} className="listing-row flex flex-wrap items-center gap-3 p-4 hover:bg-gray-50 transition-colors" style={{ background: selected.has(business.id) ? '#f0faf6' : undefined }}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${business.name}`} checked={selected.has(business.id)}
                          onChange={() => toggleSelect(business.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="rounded accent-green-600 cursor-pointer flex-shrink-0"
                        />

                        <div className="xl:hidden w-12 h-12 rounded-xl overflow-hidden flex-shrink-0">
                          {business.cover_image ? (
                            <img src={business.cover_image} alt={business.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full" style={{ background: GRADIENTS[business.category ?? ''] ?? GRADIENTS.services }} />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-gray-900 truncate">
                              {business.name}
                            </p>

                            {business.verified && <BadgeCheck size={14} style={{ color: '#1D9E75' }} />}

                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: config.bg, color: config.color }}>
                              {ui(config.label)}
                            </span>
                          </div>

                          <p className="text-xs text-gray-400 truncate">
                            {business.category}
                            {business.city ? ` · ${business.city}` : ''}
                            {business.state ? `, ${business.state}` : ''}
                            {business.profiles?.name ? ` · ${business.profiles.name}` : ''}
                            {business.profiles?.email ? ` (${business.profiles.email})` : ''}
                          </p>

                          <p className="text-xs text-green-800 mt-1">
                            {business.phone || ui('No valid phone')} · {business.owner_id ? ui('Claimed') : ui('Unclaimed')}
                            {business.phone && ' · SMS: ' + business.sms}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-gray-400">
                              ⭐ {business.rating > 0 ? business.rating.toFixed(1) : '—'}
                            </span>
                            <span className="text-xs text-gray-300">·</span>
                            <span className="text-xs text-gray-400">{business.review_count} {ui("reviews")}</span>
                            <span className="text-xs text-gray-300">·</span>
                            <span className="text-xs text-gray-400">
                              {new Date(business.created_at).toLocaleDateString(ui.formatLocale, {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </span>
                          </div>
                        </div>

                        <span className="hidden xl:block">{business.category}</span>
                        <span className="hidden xl:block">{business.profiles?.name||ui('Unclaimed')}</span>
                        <span className="hidden xl:block">{business.city}</span>
                        <span className="hidden xl:block">{business.verified?ui('Verified'):ui('Unverified')}</span>
                        <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
                          <Link href={`/businesses/${business.id}`} target="_blank" title={ui("View listing")} className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:border-green-300 hover:text-green-600 transition-colors">
                            <Eye size={14} />
                          </Link>

                          <button
                            type="button"
                            onClick={() => toggleVerified(business)}
                            disabled={updating === `${business.id}:verified`}
                            title={business.verified ? ui('Remove verification') : ui('Verify business')}
                            className="w-8 h-8 flex items-center justify-center rounded-lg border transition-colors"
                            style={business.verified
                              ? { background: '#E1F5EE', borderColor: '#1D9E75', color: '#1D9E75' }
                              : { borderColor: '#E5E7EB', color: '#9CA3AF' }}
                          >
                            {updating === `${business.id}:verified` ? <Loader2 size={13} className="animate-spin" /> : <BadgeCheck size={14} />}
                          </button>

                          <button
                            type="button"
                            onClick={() => setPlanModal(business)}
                            disabled={updating === `${business.id}:plan`}
                            title={ui("Manage plan")}
                            className="w-8 h-8 flex items-center justify-center rounded-lg border transition-colors"
                            style={{ background: config.bg, borderColor: config.color, color: config.color }}
                          >
                            {updating === `${business.id}:plan` ? <Loader2 size={13} className="animate-spin" /> : <Crown size={14} />}
                          </button>

                          {confirmDel === business.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => deleteBusiness(business.id)}
                                disabled={deleting === business.id}
                                className="w-8 h-8 flex items-center justify-center rounded-lg bg-red-500 text-white hover:bg-red-600 transition-colors"
                              >
                                {deleting === business.id ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={14} />}
                              </button>

                              <button type="button" onClick={() => setConfirmDel(null)} className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 text-gray-400 hover:bg-gray-50">
                                <XCircle size={14} />
                              </button>
                            </div>
                          ) : (
                            <button type="button" onClick={() => setConfirmDel(business.id)} title={ui("Delete business")} className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-200 text-gray-400 hover:border-red-300 hover:text-red-500 transition-colors">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              <div className="px-4 py-3 border-t border-gray-100 bg-gray-50">
                <p className="text-xs text-gray-400">
                  {filtered.length} {ui("matches of")} {businesses.length} {ui("businesses")}
                  {filtered.length > 9 && <>
                    <button className="mx-3 text-green-800 disabled:opacity-40" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>{ui("Previous")}</button>
                    {currentPage + 1} / {Math.ceil(filtered.length / 9)}
                    <button className="mx-3 text-green-800 disabled:opacity-40" disabled={(currentPage + 1) * 9 >= filtered.length} onClick={() => setPage(currentPage + 1)}>{ui("Next")}</button>
                  </>}
                </p>
              </div>
            </div>
          )}
        </main>
      </div>

      {confirmBulk && bulkAction === 'delete' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={() => setConfirmBulk(false)}>
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 bg-red-50">
              <Trash2 size={22} className="text-red-500" />
            </div>

            <h3 className="text-lg font-bold text-gray-900 text-center mb-2">
              {ui("Delete")} {selected.size} {ui("businesses?")}
            </h3>

            <p className="text-sm text-gray-500 text-center mb-6">
              {ui("This will permanently delete")} <strong>{selected.size} {ui("businesses")}</strong>{ui(". This cannot be undone.")}
            </p>

            <div className="flex gap-3">
              <button type="button" onClick={() => setConfirmBulk(false)} className="flex-1 py-2.5 text-sm border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50">
                {ui("Cancel")}
              </button>

              <button type="button" onClick={executeBulkAction} disabled={bulkLoading} className="flex-1 py-2.5 text-sm font-semibold text-white rounded-xl bg-red-500 hover:bg-red-600 disabled:opacity-60">
                {bulkLoading ? ui('Deleting...') : `Delete ${selected.size}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {planModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }} onClick={() => setPlanModal(null)}>
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden" style={{ boxShadow: '0 24px 80px rgba(0,0,0,0.25)' }} onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-5 border-b border-gray-100">
              <div className="flex items-center gap-3">
                {planModal.cover_image ? (
                  <img src={planModal.cover_image} alt={planModal.name} className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                ) : (
                  <div className="w-10 h-10 rounded-lg flex-shrink-0" style={{ background: GRADIENTS[planModal.category ?? ''] ?? GRADIENTS.services }} />
                )}

                <div>
                  <p className="font-semibold text-gray-900">{planModal.name}</p>
                  <p className="text-xs text-gray-400">
                    {planModal.profiles?.email ?? ui('No email')} {ui("· Current:")}{' '}
                    <span className="font-medium" style={{ color: PLAN_CONFIG[normalizePlan(planModal.plan)].color }}>
                      {PLAN_CONFIG[normalizePlan(planModal.plan)].label}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-3">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-4">
                {ui("Set subscription plan")}
              </p>

              {(['starter', 'growth', 'pro_store'] as Plan[]).map((plan) => {
                const config = PLAN_CONFIG[plan]
                const current = normalizePlan(planModal.plan) === plan

                return (
                  <button
                    key={plan}
                    type="button"
                    onClick={() => setPlan(planModal.id, plan)}
                    disabled={current || updating === `${planModal.id}:plan`}
                    className="w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all text-left disabled:cursor-not-allowed"
                    style={{
                      borderColor: current ? config.color : '#E5E7EB',
                      background: current ? config.bg : '#FAFAFA',
                      opacity: updating === `${planModal.id}:plan` ? 0.6 : 1,
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: config.bg }}>
                        <Crown size={15} style={{ color: config.color }} />
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-gray-900">{ui(config.label)}</p>
                        <p className="text-xs text-gray-400">{config.description}</p>
                      </div>
                    </div>

                    {current ? (
                      <span className="text-xs font-medium px-2 py-1 rounded-full text-white" style={{ background: config.color }}>
                        {ui("Active")}
                      </span>
                    ) : updating === `${planModal.id}:plan` ? (
                      <Loader2 size={16} className="animate-spin text-gray-400" />
                    ) : (
                      <span className="text-xs text-gray-400">{ui("Select →")}</span>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="px-6 pb-5">
              <button type="button" onClick={() => setPlanModal(null)} className="w-full py-2.5 text-sm font-medium text-gray-500 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
                {ui("Cancel")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
