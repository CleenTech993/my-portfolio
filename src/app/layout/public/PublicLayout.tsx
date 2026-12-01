import { useEffect, useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { isSupabaseConfigured } from '../../../lib/supabase'
import { portfolioService } from '../../../services/portfolio'

const navigation = [
  ['Home', '/'],
  ['About', '/about'],
  ['Projects', '/projects'],
  ['Experience', '/experience'],
  ['Skills', '/skills'],
  ['Certifications', '/certifications'],
  ['Contact', '/contact'],
] as const
const copyrightYear = new Date().getFullYear()

export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const lastTrackedPath = useRef<string | null>(null)
  const referralRecorded = useRef(false)
  const settings = useQuery({
    queryKey: ['site-settings'],
    queryFn: () => portfolioService.getSiteSettings(),
    enabled: isSupabaseConfigured,
  })
  const siteName = settings.data?.website_name || 'Clinton Ochieng'
  useEffect(() => {
    const pageTitle = pathname === '/'
      ? settings.data?.default_meta_title || `${siteName} | Technology Portfolio`
      : `${pathname.slice(1).replace(/^\w/, (letter) => letter.toUpperCase())} | ${siteName}`
    document.title = pageTitle || `${siteName} | Portfolio`
    if (settings.data?.default_meta_description) {
      let description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
      if (!description) {
        description = document.createElement('meta')
        description.name = 'description'
        document.head.append(description)
      }
      description.content = settings.data.default_meta_description
    }
  }, [pathname, settings.data?.default_meta_description, settings.data?.default_meta_title, siteName])

  useEffect(() => {
    if (!isSupabaseConfigured || lastTrackedPath.current === pathname) return
    lastTrackedPath.current = pathname

    let referralSource: string | null = null
    if (!referralRecorded.current && document.referrer) {
      try {
        referralSource = new URL(document.referrer).hostname || null
      } catch {
        referralSource = null
      }
    }
    referralRecorded.current = true

    const projectMatch = pathname.match(/^\/projects\/([^/]+)$/)
    const projectSlug = projectMatch?.[1]
    const events = [
      portfolioService.recordEvent('page_view', pathname, projectSlug, referralSource),
    ]
    if (projectSlug) events.push(portfolioService.recordEvent('project_view', pathname, projectSlug))
    void Promise.all(events).catch((error: unknown) => {
      console.error('Unable to record portfolio analytics event.', error)
    })
  }, [pathname])

  return (
    <div className="site-shell">
      <header className="public-header">
        <Link className="brand" to="/" aria-label="Clinton Ochieng home">
          {settings.data?.website_logo_url ? <img className="brand-logo" src={settings.data.website_logo_url} alt="" /> : <span className="brand-mark">CO</span>}
          <span>{siteName}</span>
        </Link>
        <button
          className="menu-button"
          type="button"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav className={menuOpen ? 'public-nav is-open' : 'public-nav'} aria-label="Primary navigation">
          {navigation.map(([label, to]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <Link className="header-contact" to="/contact">Let&apos;s talk</Link>
      </header>

      <main><Outlet /></main>

      <footer className="public-footer">
        <div>
          <Link className="brand" to="/">
            {settings.data?.website_logo_url ? <img className="brand-logo" src={settings.data.website_logo_url} alt="" /> : <span className="brand-mark">CO</span>}
            <span>{siteName}</span>
          </Link>
          <p>{settings.data?.footer_content || 'Computer Science • ICT Support • Software Development • Digital Skills'}</p>
        </div>
        <p>{settings.data?.copyright_text || `© ${copyrightYear} ${siteName}`}</p>
      </footer>
    </div>
  )
}
