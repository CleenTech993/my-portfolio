import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Download, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { isSupabaseConfigured } from '../../lib/supabase'
import { downloadGeneratedResume } from '../../lib/resumePdf'
import { portfolioService } from '../../services/portfolio'

export function ResumeGenerator() {
  const content = useQuery({
    queryKey: ['resume-generator'],
    enabled: isSupabaseConfigured,
    queryFn: () => portfolioService.getGeneratedResumeContent(),
  })

  const downloadPdf = async () => {
    if (content.data) await downloadGeneratedResume(content.data)
  }

  if (!isSupabaseConfigured) return <div className="configuration-panel"><span className="status-dot" /><div><h2>Supabase configuration required</h2><p>Connect Supabase to build a CV from published portfolio content.</p></div></div>
  if (content.error) return <div className="configuration-panel error-panel" role="alert"><span className="status-dot" /><div><h2>CV content could not be loaded</h2><p>{content.error instanceof Error ? content.error.message : 'Try again after checking your connection.'}</p></div></div>

  const profile = content.data?.profile
  const sectionCount = [
    content.data?.experience.length,
    content.data?.education.length,
    content.data?.skills.skills.length,
    content.data?.certifications.length,
    content.data?.referees.length,
  ].filter((count) => Boolean(count)).length

  return (
    <section>
      <div className="page-heading">
        <div><p className="eyebrow">Dynamic CV</p><h1>Generate CV</h1></div>
        <Link className="button button-secondary" to="/admin/resume"><ArrowLeft size={15} /> Resume library</Link>
      </div>
      {content.isLoading ? <div className="cms-loading">Loading published portfolio content...</div> : (
        <article className="cv-preview-card">
          <div className="cv-preview-icon"><FileText size={28} /></div>
          <p className="eyebrow">Preview</p>
          <h2>{profile?.full_name || 'Portfolio owner'}</h2>
          <h3>{profile?.professional_title || 'Professional profile'}</h3>
          <p>{profile?.biography || profile?.introduction || 'A professional profile will be included when available.'}</p>
          <div className="cv-preview-sections">
            <span>{content.data?.experience.length ?? 0} experience</span>
            <span>{content.data?.education.length ?? 0} education</span>
            <span>{content.data?.skills.skills.length ?? 0} skills</span>
            <span>{content.data?.certifications.length ?? 0} certifications</span>
            <span>{content.data?.referees.length ?? 0} referees</span>
          </div>
          <p className="cv-generator-note">{sectionCount ? 'The PDF is built from currently published Supabase content.' : 'Publish profile, experience, education or skills to fill out the CV.'}</p>
          <button className="button button-primary" type="button" disabled={!content.data} onClick={() => void downloadPdf()}><Download size={16} /> Download PDF</button>
        </article>
      )}
    </section>
  )
}
