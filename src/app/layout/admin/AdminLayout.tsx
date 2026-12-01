import { useState } from 'react'
import {
  Activity, Award, BarChart3, Bell, BriefcaseBusiness, ChevronLeft, FolderKanban, GraduationCap,
  History, Home, Image, LayoutDashboard, Link as LinkIcon, LogOut, Menu, MessageSquare, Search,
  Settings, Share2, UserRound,
} from 'lucide-react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAdminSession } from '../../../lib/auth'
import { isSupabaseConfigured, supabase } from '../../../lib/supabase'
import { adminService } from '../../../services/admin'

const items = [
  ['Overview', '/admin', LayoutDashboard],
  ['Profile', '/admin/profile', UserRound],
  ['Homepage', '/admin/homepage', Home],
  ['Projects', '/admin/projects', FolderKanban],
  ['Experience', '/admin/experience', BriefcaseBusiness],
  ['Skills', '/admin/skills', Activity],
  ['Education', '/admin/education', GraduationCap],
  ['Certifications', '/admin/certifications', Award],
  ['Achievements', '/admin/achievements', Award],
  ['Messages', '/admin/messages', MessageSquare],
  ['Media', '/admin/media', Image],
  ['Resume', '/admin/resume', BriefcaseBusiness],
  ['Social links', '/admin/social-links', Share2],
  ['SEO', '/admin/seo', LinkIcon],
  ['Settings', '/admin/settings', Settings],
  ['Activity', '/admin/activity', Activity],
  ['Analytics', '/admin/analytics', BarChart3],
  ['Revisions', '/admin/revisions', History],
] as const

export function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  const client = supabase
  const { authorized, loading, session } = useAdminSession()
  const notifications = useQuery({
    queryKey: ['admin-unread-messages'],
    queryFn: () => adminService.unreadMessageCount(),
    enabled: isSupabaseConfigured && authorized,
    refetchInterval: 60_000,
  })
  const current = items.find(([ ,to]) => location.pathname === to)?.[0]
    ?? items.find(([ ,to]) => to !== '/admin' && location.pathname.startsWith(`${to}/`))?.[0]
    ?? 'Admin'

  if (!isSupabaseConfigured || !client) {
    return <Navigate to="/admin/login" replace />
  }

  if (loading) {
    return (
      <div className="admin-loading" role="status" aria-live="polite">
        <span className="status-dot" />
        Verifying administrator access...
      </div>
    )
  }

  if (!authorized) {
    return <Navigate to="/admin/login" replace />
  }

  const signOut = async () => {
    setLogoutError('')
    const { error } = await client.auth.signOut()
    if (error) {
      setLogoutError(error.message)
      return
    }
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className={collapsed ? 'admin-shell is-collapsed' : 'admin-shell'}>
      <aside className={mobileOpen ? 'admin-sidebar is-mobile-open' : 'admin-sidebar'}>
        <div className="admin-brand">
          <span className="brand-mark">CO</span>
          {!collapsed && <strong>Portfolio CMS</strong>}
        </div>
        <nav aria-label="Dashboard navigation">
          {items.map(([label, to, Icon]) => (
            <NavLink key={to} to={to} end={to === '/admin'} onClick={() => setMobileOpen(false)}>
              <Icon size={18} />
              {!collapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>
        <button
          className="collapse-button"
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <ChevronLeft size={18} />
        </button>
      </aside>

      {mobileOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}

      <div className="admin-main">
        <header className="admin-topbar">
          <button className="mobile-menu" type="button" onClick={() => setMobileOpen(true)} aria-label="Open dashboard navigation">
            <Menu size={20} />
          </button>
          <div className="breadcrumbs"><span>Admin</span><b>/</b><strong>{current}</strong></div>
          <div className="admin-tools">
            <label className="admin-search">
              <Search size={16} />
              <input type="search" placeholder="Search" aria-label="Search dashboard" />
            </label>
            <Link className="notification-button" to="/admin/messages" aria-label={`${notifications.data ?? 0} unread messages`} title={`${notifications.data ?? 0} unread messages`}>
              <Bell size={17} />
              {Boolean(notifications.data) && <span>{notifications.data}</span>}
            </Link>
            <span className="admin-email">{session?.user.email}</span>
            <button className="signout-button" type="button" onClick={() => void signOut()}><LogOut size={16} /><span>Sign out</span></button>
          </div>
        </header>
        {logoutError && <p className="form-error admin-toast" role="alert">Sign out failed: {logoutError}</p>}
        {notifications.error && <p className="form-error admin-toast" role="alert">Notifications failed to load: {notifications.error.message}</p>}
        <main className="admin-content"><Outlet /></main>
      </div>
    </div>
  )
}
