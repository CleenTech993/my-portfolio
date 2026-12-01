import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <main className="not-found">
      <p className="eyebrow">404</p>
      <h1>Page not found</h1>
      <p>The page you requested does not exist or has moved.</p>
      <Link className="button button-primary" to="/"><ArrowLeft size={17} /> Return home</Link>
    </main>
  )
}
