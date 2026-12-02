import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Menu, X } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { isSupabaseConfigured } from '../../../lib/supabase'
import { portfolioService } from '../../../services/portfolio'
import { FloatingWhatsApp } from '../../components/FloatingWhatsApp'
import { SocialLinks } from '../../components/SocialLinks'

const navigation = [
  ['Home', '/'],
  ['About', '/about'],
  ['Projects', '/projects'],
  ['Services', '/services'],
  ['Experience', '/experience'],
  ['Skills', '/skills'],
  ['Certifications', '/certifications'],
  ['Contact', '/contact'],
] as const

const copyrightYear = new Date().getFullYear()

function formatPageTitle(pathname: string, siteName: string, defaultMetaTitle?: string | null) {
  if (pathname === '/') return defaultMetaTitle || `${siteName} | Technology Portfolio`
  const projectMatch = pathname.match(/^\/projects\/([^/]+)$/)
  if (projectMatch?.[1]) {
    const formattedSlug = projectMatch[1]
      .split('-')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ')
    return `${formattedSlug} | Projects | ${siteName}`
  }
  const section = pathname.slice(1).replace(/^\w/, (letter) => letter.toUpperCase())
  return `${section} | ${siteName}`
}

export function PublicLayout() {
  const [menuPath, setMenuPath] = useState<string | null>(null)
  const [scrolled, setScrolled] = useState(false)
  const [showBackToTop, setShowBackToTop] = useState(false)
  const headerRef = useRef<HTMLElement | null>(null)
  const { pathname } = useLocation()
  const menuOpen = menuPath === pathname
  const lastTrackedPath = useRef<string | null>(null)
  const referralRecorded = useRef(false)

  const settings = useQuery({
    queryKey: ['site-settings'],
    queryFn: () => portfolioService.getSiteSettings(),
    enabled: isSupabaseConfigured,
  })
  const siteName = settings.data?.website_name || 'Clinton Ochieng'

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname])

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 12)
      setShowBackToTop(y > 460)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuPath(null)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMenuPath(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [menuOpen])

  useEffect(() => {
    document.title = formatPageTitle(pathname, siteName, settings.data?.default_meta_title)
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
      <a className="skip-link" href="#main-content">Skip to content</a>

      <header ref={headerRef} className={scrolled ? 'public-header is-scrolled' : 'public-header'}>
        <div className="public-header-inner">
          <Link className="brand" to="/" aria-label={`${siteName} home`}>
            {settings.data?.website_logo_url
              ? <img className="brand-logo" src={settings.data.website_logo_url} alt="" />
              : <span className="brand-mark">CO</span>}
            <span>{siteName}</span>
          </Link>

          <button
            className="menu-button"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            onClick={() => setMenuPath((current) => (current === pathname ? null : pathname))}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>

          <nav id="primary-navigation" className={menuOpen ? 'public-nav is-open' : 'public-nav'} aria-label="Primary navigation">
            {navigation.map(([label, to]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setMenuPath(null)}
              >
                {label}
              </NavLink>
            ))}
            <Link className="mobile-nav-cta" to="/contact" onClick={() => setMenuPath(null)}>
              Let&apos;s talk
            </Link>
          </nav>

          <Link className="header-contact" to="/contact">Let&apos;s talk</Link>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="public-footer">
        <div className="public-footer-grid">
          <div className="public-footer-brand">
            <Link className="brand" to="/">
              {settings.data?.website_logo_url
                ? <img className="brand-logo" src={settings.data.website_logo_url} alt="" />
                : <span className="brand-mark">CO</span>}
              <span>{siteName}</span>
            </Link>
            <p>{settings.data?.footer_content || 'Computer Science • ICT Support • Software Development • Digital Skills'}</p>
          </div>

          <nav className="public-footer-nav" aria-label="Footer navigation">
            <span className="footer-heading">Explore</span>
            <div>
              {navigation.map(([label, to]) => (
                <Link key={to} to={to}>{label}</Link>
              ))}
            </div>
          </nav>

          <div className="public-footer-connect">
            <span className="footer-heading">Connect</span>
            <SocialLinks className="social-row footer-socials" />
          </div>
        </div>

        <div className="public-footer-bottom">
          <p>{settings.data?.copyright_text || `© ${copyrightYear} ${siteName}. All rights reserved.`}</p>
          <span className="footer-stack-note">Built with React, TypeScript &amp; Supabase</span>
        </div>
      </footer>

      {showBackToTop && (
        <button
          className="back-to-top"
          type="button"
          aria-label="Back to top"
          title="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <ArrowUp size={18} />
        </button>
      )}

      <FloatingWhatsApp />
    </div>
  )
}
