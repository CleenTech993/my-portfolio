import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'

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

  return (
    <div className="site-shell">
      <header className="public-header">
        <Link className="brand" to="/" aria-label="Clinton Ochieng home">
          <span className="brand-mark">CO</span>
          <span>Clinton Ochieng</span>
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
            <span className="brand-mark">CO</span>
            <span>Clinton Ochieng</span>
          </Link>
          <p>Computer Science • ICT Support • Software Development • Digital Skills</p>
        </div>
        <p>© {copyrightYear} Clinton Ochieng</p>
      </footer>
    </div>
  )
}
