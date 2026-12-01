import { FolderKanban, GraduationCap, MessageSquare, Award, Activity } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { isSupabaseConfigured } from '../../lib/supabase'

export function AdminPage() {
  const { pathname } = useLocation()
  const title = pathname === '/admin'
    ? 'Dashboard'
    : pathname.split('/').pop()?.replaceAll('-', ' ').replace(/^\w/, (letter) => letter.toUpperCase()) ?? 'Admin'

  if (pathname !== '/admin') {
    return (
      <section>
        <div className="page-heading">
          <div><p className="eyebrow">Content management</p><h1>{title}</h1></div>
        </div>
        <div className="configuration-panel">
          <span className="status-dot" />
          <div>
            <h2>{isSupabaseConfigured ? 'Module ready for integration' : 'Supabase configuration required'}</h2>
            <p>This module will be connected to the database during the CMS implementation phase.</p>
          </div>
        </div>
      </section>
    )
  }

  const cards = [
    ['Published projects', '0', FolderKanban],
    ['Skills', '0', Activity],
    ['Experience', '0', GraduationCap],
    ['Certificates', '0', Award],
    ['Messages', '0', MessageSquare],
  ] as const

  return (
    <section>
      <div className="page-heading">
        <div><p className="eyebrow">Overview</p><h1>Dashboard</h1></div>
        <button className="button button-primary" type="button" disabled>Add content</button>
      </div>
      <div className="metric-grid">
        {cards.map(([label, value, Icon]) => (
          <article className="metric-card" key={label}>
            <div><span>{label}</span><Icon size={18} /></div>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
      <div className="dashboard-grid">
        <article className="dashboard-card">
          <div className="card-heading"><h2>Recent activity</h2></div>
          <div className="empty-state">No activity has been recorded.</div>
        </article>
        <article className="dashboard-card">
          <div className="card-heading"><h2>Unread messages</h2></div>
          <div className="empty-state">Your inbox is empty.</div>
        </article>
      </div>
    </section>
  )
}
