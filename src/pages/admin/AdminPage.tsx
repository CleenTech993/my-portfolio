import { lazy } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight, Award, BarChart3, BriefcaseBusiness, FileText, FolderKanban,
  MessageSquare, RefreshCw, Sparkles, UserRound, Wrench,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { isSupabaseConfigured } from '../../lib/supabase'
import { adminService } from '../../services/admin'
import { AdminContentPage } from './AdminContentPage'

const AdminAnalyticsPage = lazy(() => import('./AdminAnalyticsPage').then((module) => ({ default: module.AdminAnalyticsPage })))
const HeroManagementPage = lazy(() => import('./HeroManagementPage').then((module) => ({ default: module.HeroManagementPage })))
const ResumeGenerator = lazy(() => import('./ResumeGenerator').then((module) => ({ default: module.ResumeGenerator })))

function Dashboard() {
  const overview = useQuery({ queryKey: ['admin-overview'], queryFn: () => adminService.overview() })
  if (!isSupabaseConfigured) {
    return (
      <div className="configuration-panel">
        <span className="status-dot" />
        <div>
          <h2>Supabase configuration required</h2>
          <p>Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then redeploy.</p>
        </div>
      </div>
    )
  }
  if (overview.error) {
    return (
      <div className="configuration-panel error-panel">
        <span className="status-dot" />
        <div>
          <h2>Dashboard data could not be loaded</h2>
          <p>{overview.error instanceof Error ? overview.error.message : 'Try again after checking your connection.'}</p>
          <button className="button button-secondary" type="button" onClick={() => void overview.refetch()}>
            <RefreshCw size={15} /> Retry
          </button>
        </div>
      </div>
    )
  }

  const values = overview.data
  const cards = [
    ['Published projects', values?.publishedProjects, FolderKanban, '/admin/projects'],
    ['Total skills', values?.skills, Wrench, '/admin/skills'],
    ['Experience records', values?.experiences, BriefcaseBusiness, '/admin/experience'],
    ['Certificates', values?.certifications, Award, '/admin/certifications'],
    ['Contact messages', values?.messages, MessageSquare, '/admin/messages'],
  ] as const

  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Overview</p>
          <h1>Dashboard</h1>
        </div>
        <div className="dashboard-quick-actions">
          <Link className="button button-secondary" to="/admin/analytics"><BarChart3 size={15} /> Analytics</Link>
          <Link className="button button-secondary" to="/admin/resume/preview"><FileText size={15} /> Generate CV</Link>
          <Link className="button button-primary" to="/admin/projects">Manage projects</Link>
        </div>
      </div>

      {overview.isLoading ? <div className="cms-loading">Loading dashboard data...</div> : (
        <>
          <div className="metric-grid">
            {cards.map(([label, value, Icon, to]) => (
              <Link className="metric-card metric-card-link" key={label} to={to}>
                <div><span>{label}</span><Icon size={18} /></div>
                <strong>{value ?? 0}</strong>
              </Link>
            ))}
          </div>

          <div className="dashboard-grid">
            <article className="dashboard-card">
              <div className="card-heading">
                <h2>Recent activity</h2>
                <Link className="card-heading-link" to="/admin/activity">View all <ArrowRight size={13} /></Link>
              </div>
              {values?.activity.length ? (
                <div className="activity-list">
                  {values.activity.map((item) => (
                    <div key={item.id}>
                      <span className="activity-indicator" />
                      <div>
                        <strong>{String(item.action)}</strong>
                        <p>{String(item.entity_type ?? 'Content')} · {new Date(String(item.created_at)).toLocaleString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">No activity has been recorded yet.</div>
              )}
            </article>

            <article className="dashboard-card">
              <div className="card-heading">
                <h2>Inbox &amp; shortcuts</h2>
                <span className="inbox-count">{values?.unreadMessages ?? 0} unread</span>
              </div>
              <div className="dashboard-inbox-body">
                <div className="inbox-summary-box">
                  <MessageSquare size={22} />
                  <p>{values?.unreadMessages ? `You have ${values.unreadMessages} unread contact message${values.unreadMessages === 1 ? '' : 's'}.` : 'All contact messages have been read.'}</p>
                  <Link className="button button-secondary" to="/admin/messages">Open inbox <ArrowRight size={14} /></Link>
                </div>
                <div className="quick-links-list">
                  <Link to="/admin/hero"><Sparkles size={15} /> Customize hero &amp; typewriter phrases</Link>
                  <Link to="/admin/profile"><UserRound size={15} /> Update profile &amp; availability</Link>
                  <Link to="/admin/homepage"><FolderKanban size={15} /> Configure homepage sections</Link>
                </div>
              </div>
            </article>
          </div>
        </>
      )}
    </section>
  )
}

export function AdminPage() {
  const { pathname } = useLocation()
  if (pathname === '/admin') return <Dashboard />
  if (pathname === '/admin/hero') return <HeroManagementPage />
  if (pathname === '/admin/analytics') return <AdminAnalyticsPage />
  if (pathname === '/admin/resume/preview') return <ResumeGenerator />
  const path = pathname.split('/').pop() ?? ''
  return <AdminContentPage path={path} />
}
