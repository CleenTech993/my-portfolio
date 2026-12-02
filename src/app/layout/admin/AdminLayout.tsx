import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Award, BarChart3, Bell, BriefcaseBusiness, ChevronLeft, ExternalLink, FileText, FolderKanban,
  Globe, GraduationCap, History, Home, Image, LayoutDashboard, LogOut, Menu, MessageSquare,
  ScrollText, Search, Settings, Share2, Sparkles, Trophy, UserRound, UsersRound, Wrench,
  type LucideIcon,
} from 'lucide-react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAdminSession } from '../../../lib/auth'
import { isSupabaseConfigured, supabase } from '../../../lib/supabase'
import { adminService } from '../../../services/admin'
import { useQuery } from '@tanstack/react-query'

type NavItem = { label: string; to: string; icon: LucideIcon; keywords?: string }
type NavGroup = { heading: string; items: NavItem[] }

const navGroups: NavGroup[] = [
  {
    heading: 'Workspace',
    items: [
      { label: 'Overview', to: '/admin', icon: LayoutDashboard, keywords: 'dashboard home stats' },
      { label: 'Analytics', to: '/admin/analytics', icon: BarChart3, keywords: 'traffic views conversions' },
    ],
  },
  {
    heading: 'Portfolio Content',
    items: [
      { label: 'Profile', to: '/admin/profile', icon: UserRound, keywords: 'bio avatar location' },
      { label: 'Hero & Typewriter', to: '/admin/hero', icon: Sparkles, keywords: 'typewriter greeting phrases hero' },
      { label: 'Homepage', to: '/admin/homepage', icon: Home, keywords: 'sections visibility hero' },
      { label: 'Projects', to: '/admin/projects', icon: FolderKanban, keywords: 'work case studies portfolio' },
      { label: 'Services', to: '/admin/services', icon: Wrench, keywords: 'offerings development networking support' },
      { label: 'Testimonials', to: '/admin/testimonials', icon: MessageSquare, keywords: 'reviews recommendations' },
      { label: 'Experience', to: '/admin/experience', icon: BriefcaseBusiness, keywords: 'jobs career timeline' },
      { label: 'Skills', to: '/admin/skills', icon: Wrench, keywords: 'tech stack categories' },
      { label: 'Education', to: '/admin/education', icon: GraduationCap, keywords: 'degree university' },
      { label: 'Certifications', to: '/admin/certifications', icon: Award, keywords: 'credentials certificates' },
      { label: 'Achievements', to: '/admin/achievements', icon: Trophy, keywords: 'awards honors' },
      { label: 'Referees', to: '/admin/referees', icon: UsersRound, keywords: 'cv resume references referee' },
    ],
  },
  {
    heading: 'Inbox & Assets',
    items: [
      { label: 'Messages', to: '/admin/messages', icon: MessageSquare, keywords: 'inbox contact emails' },
      { label: 'Media', to: '/admin/media', icon: Image, keywords: 'images files storage' },
      { label: 'Resume', to: '/admin/resume', icon: FileText, keywords: 'cv pdf download' },
    ],
  },
  {
    heading: 'System',
    items: [
      { label: 'Social links', to: '/admin/social-links', icon: Share2, keywords: 'github linkedin links' },
      { label: 'SEO', to: '/admin/seo', icon: Globe, keywords: 'meta title description og' },
      { label: 'Settings', to: '/admin/settings', icon: Settings, keywords: 'site config footer brand' },
      { label: 'Activity', to: '/admin/activity', icon: ScrollText, keywords: 'audit log events' },
      { label: 'Revisions', to: '/admin/revisions', icon: History, keywords: 'restore backup history' },
    ],
  },
]

const allItems = [
  ...navGroups.flatMap((group) => group.items.map((item) => ({ ...item, group: group.heading }))),
  { label: 'Generate CV', to: '/admin/resume/preview', icon: FileText, group: 'Quick action', keywords: 'pdf export builder' },
]

export function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null)
  const [logoutError, setLogoutError] = useState('')
  const [jumpQuery, setJumpQuery] = useState('')
  const [jumpOpenPath, setJumpOpenPath] = useState<string | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const searchBoxRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const client = supabase
  const { authorized, loading, session } = useAdminSession()
  const mobileOpen = mobileOpenPath === location.pathname
  const jumpOpen = jumpOpenPath === location.pathname

  const notifications = useQuery({
    queryKey: ['admin-unread-messages'],
    queryFn: () => adminService.unreadMessageCount(),
    enabled: isSupabaseConfigured && authorized,
    refetchInterval: 60_000,
  })

  const current = allItems.find(({ to }) => location.pathname === to)?.label
    ?? allItems.find(({ to }) => to !== '/admin' && location.pathname.startsWith(`${to}/`))?.label
    ?? 'Admin'

  const searchResults = useMemo(() => {
    const query = jumpQuery.trim().toLowerCase()
    if (!query) return allItems.slice(0, 8)
    return allItems.filter((item) => `${item.label} ${item.group} ${item.keywords ?? ''}`.toLowerCase().includes(query)).slice(0, 8)
  }, [jumpQuery])

  useEffect(() => {
    document.title = `${current} | Portfolio CMS`
  }, [current])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setJumpOpenPath(location.pathname)
        searchInputRef.current?.focus()
      } else if (event.key === 'Escape') {
        setJumpOpenPath(null)
        setMobileOpenPath(null)
      }
    }
    const onPointerDown = (event: PointerEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setJumpOpenPath(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [location.pathname])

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

  const selectJumpResult = (to: string) => {
    navigate(to)
    setJumpOpenPath(null)
    setJumpQuery('')
  }

  return (
    <div className={collapsed ? 'admin-shell is-collapsed' : 'admin-shell'}>
      <aside className={mobileOpen ? 'admin-sidebar is-mobile-open' : 'admin-sidebar'}>
        <div className="admin-brand">
          <Link to="/admin" className="admin-brand-link" title="Portfolio CMS">
            <span className="brand-mark">CO</span>
            {!collapsed && <strong>Portfolio CMS</strong>}
          </Link>
          <button
            className="collapse-button"
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronLeft size={16} />
          </button>
        </div>

        <nav aria-label="Dashboard navigation">
          {navGroups.map((group) => (
            <div className="admin-nav-group" key={group.heading}>
              {!collapsed && <span className="admin-nav-heading">{group.heading}</span>}
              {group.items.map(({ label, to, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/admin'}
                  title={collapsed ? label : undefined}
                  onClick={() => setMobileOpenPath(null)}
                >
                  <Icon size={17} />
                  {!collapsed && <span>{label}</span>}
                  {!collapsed && to === '/admin/messages' && Boolean(notifications.data) && (
                    <span className="nav-badge">{notifications.data}</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <Link className="sidebar-site-link" to="/" target="_blank" rel="noreferrer" title={collapsed ? 'View live site' : undefined}>
            <ExternalLink size={16} />
            {!collapsed && <span>View live site</span>}
          </Link>
        </div>
      </aside>

      {mobileOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobileOpenPath(null)} />}

      <div className="admin-main">
        <header className="admin-topbar">
          <button className="mobile-menu" type="button" onClick={() => setMobileOpenPath(location.pathname)} aria-label="Open dashboard navigation">
            <Menu size={20} />
          </button>
          <div className="breadcrumbs"><span>Admin</span><b>/</b><strong>{current}</strong></div>
          <div className="admin-tools">
            <div className="admin-jump-wrap" ref={searchBoxRef}>
              <label className="admin-search">
                <Search size={15} />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={jumpQuery}
                  onFocus={() => {
                    setJumpOpenPath(location.pathname)
                    setActiveIndex(0)
                  }}
                  onChange={(event) => {
                    setJumpQuery(event.target.value)
                    setJumpOpenPath(location.pathname)
                    setActiveIndex(0)
                  }}
                  onKeyDown={(event) => {
                    if (!jumpOpen || !searchResults.length) return
                    if (event.key === 'ArrowDown') {
                      event.preventDefault()
                      setActiveIndex((index) => (index + 1) % searchResults.length)
                    } else if (event.key === 'ArrowUp') {
                      event.preventDefault()
                      setActiveIndex((index) => (index - 1 + searchResults.length) % searchResults.length)
                    } else if (event.key === 'Enter') {
                      event.preventDefault()
                      selectJumpResult(searchResults[activeIndex]?.to ?? searchResults[0].to)
                    }
                  }}
                  placeholder="Jump to section..."
                  aria-label="Quick jump to CMS section"
                />
                <kbd className="search-kbd">Ctrl K</kbd>
              </label>

              {jumpOpen && (
                <div className="admin-jump-menu" role="listbox" aria-label="CMS sections">
                  {searchResults.length ? searchResults.map((item, index) => {
                    const Icon = item.icon
                    return (
                      <button
                        key={item.to}
                        type="button"
                        role="option"
                        aria-selected={index === activeIndex}
                        className={index === activeIndex ? 'admin-jump-item is-active' : 'admin-jump-item'}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => selectJumpResult(item.to)}
                      >
                        <Icon size={15} />
                        <span>{item.label}</span>
                        <small>{item.group}</small>
                      </button>
                    )
                  }) : (
                    <div className="admin-jump-empty">No matching sections</div>
                  )}
                </div>
              )}
            </div>

            <Link
              className="notification-button"
              to="/admin/messages"
              aria-label={`${notifications.data ?? 0} unread messages`}
              title={`${notifications.data ?? 0} unread messages`}
            >
              <Bell size={17} />
              {Boolean(notifications.data) && <span>{notifications.data}</span>}
            </Link>
            <span className="admin-email" title={session?.user.email ?? undefined}>{session?.user.email}</span>
            <button className="signout-button" type="button" onClick={() => void signOut()} title="Sign out">
              <LogOut size={16} /><span>Sign out</span>
            </button>
          </div>
        </header>
        {logoutError && <p className="form-error admin-toast" role="alert">Sign out failed: {logoutError}</p>}
        {notifications.error && <p className="form-error admin-toast" role="alert">Notifications failed to load: {notifications.error.message}</p>}
        <main className="admin-content"><Outlet /></main>
      </div>
    </div>
  )
}
