import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from './app/layout/admin/AdminLayout'
import { PublicLayout } from './app/layout/public/PublicLayout'

const AdminLogin = lazy(() => import('./pages/admin/AdminLogin').then((module) => ({ default: module.AdminLogin })))
const AdminPage = lazy(() => import('./pages/admin/AdminPage').then((module) => ({ default: module.AdminPage })))
const PublicPage = lazy(() => import('./pages/public/PublicPage').then((module) => ({ default: module.PublicPage })))
const NotFound = lazy(() => import('./pages/NotFound').then((module) => ({ default: module.NotFound })))

function RouteLoader() {
  return <div className="admin-loading" role="status" aria-live="polite"><span className="status-dot" />Loading page...</div>
}

export default function App() {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<PublicPage />} />
        <Route path="about" element={<PublicPage />} />
        <Route path="projects" element={<PublicPage />} />
        <Route path="projects/:slug" element={<PublicPage />} />
        <Route path="services" element={<PublicPage />} />
        <Route path="experience" element={<PublicPage />} />
        <Route path="skills" element={<PublicPage />} />
        <Route path="certifications" element={<PublicPage />} />
        <Route path="contact" element={<PublicPage />} />
      </Route>

      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminPage />} />
        <Route path="profile" element={<AdminPage />} />
        <Route path="hero" element={<AdminPage />} />
        <Route path="homepage" element={<AdminPage />} />
        <Route path="projects" element={<AdminPage />} />
        <Route path="services" element={<AdminPage />} />
        <Route path="testimonials" element={<AdminPage />} />
        <Route path="experience" element={<AdminPage />} />
        <Route path="skills" element={<AdminPage />} />
        <Route path="education" element={<AdminPage />} />
        <Route path="certifications" element={<AdminPage />} />
        <Route path="achievements" element={<AdminPage />} />
        <Route path="referees" element={<AdminPage />} />
        <Route path="messages" element={<AdminPage />} />
        <Route path="media" element={<AdminPage />} />
        <Route path="resume" element={<AdminPage />} />
        <Route path="resume/preview" element={<AdminPage />} />
        <Route path="social-links" element={<AdminPage />} />
        <Route path="seo" element={<AdminPage />} />
        <Route path="settings" element={<AdminPage />} />
        <Route path="activity" element={<AdminPage />} />
        <Route path="analytics" element={<AdminPage />} />
        <Route path="revisions" element={<AdminPage />} />
      </Route>
      <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
      <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
