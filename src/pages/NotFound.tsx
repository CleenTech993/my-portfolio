import { ArrowLeft, Compass, FolderKanban } from 'lucide-react'
import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <main className="not-found">
      <div className="not-found-icon" aria-hidden="true"><Compass size={28} /></div>
      <p className="eyebrow">404 — Route not found</p>
      <h1>Page not found</h1>
      <p>The page you requested does not exist or may have moved.</p>
      <div className="hero-actions">
        <Link className="button button-primary" to="/"><ArrowLeft size={17} /> Return home</Link>
        <Link className="button button-secondary" to="/projects"><FolderKanban size={17} /> Browse projects</Link>
      </div>
    </main>
  )
}
