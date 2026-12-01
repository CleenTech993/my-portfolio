import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { Activity, Eye, MousePointerClick, RefreshCw } from 'lucide-react'
import { isSupabaseConfigured } from '../../lib/supabase'
import { adminService } from '../../services/admin'

const ranges = [7, 30, 90] as const

export function AdminAnalyticsPage() {
  const [days, setDays] = useState<number>(30)
  const analytics = useQuery({
    queryKey: ['admin-analytics', days],
    queryFn: () => adminService.analytics(days),
    enabled: isSupabaseConfigured,
  })

  if (!isSupabaseConfigured) {
    return <div className="configuration-panel"><span className="status-dot" /><div><h2>Supabase configuration required</h2><p>Analytics are available after connecting the database.</p></div></div>
  }
  if (analytics.error) {
    return <div className="configuration-panel error-panel"><span className="status-dot" /><div><h2>Analytics could not be loaded</h2><p>{analytics.error instanceof Error ? analytics.error.message : 'Try again after checking your connection.'}</p><button className="button button-secondary" type="button" onClick={() => void analytics.refetch()}><RefreshCw size={15} /> Retry</button></div></div>
  }

  const data = analytics.data
  const totals = data?.totals
  const hasEvents = Boolean(data && (data.totals.page_views + data.totals.project_views + data.totals.contact_conversions))

  return (
    <section>
      <div className="page-heading">
        <div><p className="eyebrow">Privacy-conscious metrics</p><h1>Analytics</h1></div>
        <select className="analytics-range" value={days} onChange={(event) => setDays(Number(event.target.value))} aria-label="Select analytics date range">
          {ranges.map((range) => <option value={range} key={range}>Last {range} days</option>)}
        </select>
      </div>
      {analytics.isLoading ? <div className="cms-loading">Loading analytics...</div> : !hasEvents ? (
        <div className="cms-empty"><Activity size={26} /><strong>No analytics events yet</strong><p>Page views, project views and contact submissions will be counted as they occur.</p></div>
      ) : (
        <>
          <div className="metric-grid analytics-metrics">
            <article className="metric-card"><div><span>Page views</span><Eye size={18} /></div><strong>{totals?.page_views ?? 0}</strong></article>
            <article className="metric-card"><div><span>Project views</span><MousePointerClick size={18} /></div><strong>{totals?.project_views ?? 0}</strong></article>
            <article className="metric-card"><div><span>Contact conversions</span><Activity size={18} /></div><strong>{totals?.contact_conversions ?? 0}</strong></article>
          </div>
          <div className="analytics-chart-grid">
            <article className="dashboard-card analytics-chart-card">
              <div className="card-heading"><h2>Visits over time</h2></div>
              <div className="chart-area">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data?.daily ?? []} margin={{ top: 12, right: 12, bottom: 0, left: -18 }}>
                    <defs><linearGradient id="pageViewFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#38bdf8" stopOpacity={0.28} /><stop offset="95%" stopColor="#38bdf8" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={(value: string) => value.slice(5)} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8, color: '#f8fafc' }} />
                    <Area type="monotone" dataKey="page_views" name="Page views" stroke="#38bdf8" fill="url(#pageViewFill)" strokeWidth={2} />
                    <Area type="monotone" dataKey="project_views" name="Project views" stroke="#2563eb" fill="transparent" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </article>
            <article className="dashboard-card analytics-chart-card">
              <div className="card-heading"><h2>Top pages</h2></div>
              <div className="chart-area">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.pages ?? []} layout="vertical" margin={{ top: 8, right: 12, bottom: 0, left: 16 }}>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="path" width={90} tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8, color: '#f8fafc' }} />
                    <Bar dataKey="views" name="Views" fill="#2563eb" radius={[0, 5, 5, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
          </div>
          <div className="analytics-lists">
            <Breakdown title="Popular projects" label="slug" valueLabel="views" rows={data?.projects ?? []} />
            <Breakdown title="Referral sources" label="source" valueLabel="visits" rows={data?.referrals ?? []} />
          </div>
          <p className="analytics-privacy">Analytics count visits and events, not unique people. Only the referring domain is kept; no IP addresses or personal identifiers are stored.</p>
        </>
      )}
    </section>
  )
}

function Breakdown({
  title, label, valueLabel, rows,
}: {
  title: string
  label: 'slug' | 'source'
  valueLabel: 'views' | 'visits'
  rows: { slug?: string; source?: string; views?: number; visits?: number }[]
}) {
  return (
    <article className="dashboard-card breakdown-card">
      <div className="card-heading"><h2>{title}</h2></div>
      {rows.length ? <ul>{rows.map((row, index) => <li key={`${row[label]}-${index}`}><span>{row[label] || 'Unknown'}</span><strong>{row[valueLabel] ?? 0}</strong></li>)}</ul> : <div className="empty-state">No events recorded.</div>}
    </article>
  )
}
