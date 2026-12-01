import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Download, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { isSupabaseConfigured } from '../../lib/supabase'
import { portfolioService } from '../../services/portfolio'

export function ResumeGenerator() {
  const content = useQuery({
    queryKey: ['resume-generator'],
    enabled: isSupabaseConfigured,
    queryFn: async () => {
      const [profile, experience, education, skills, certifications] = await Promise.all([
        portfolioService.getProfile(),
        portfolioService.getExperiences(),
        portfolioService.getEducation(),
        portfolioService.getSkills(),
        portfolioService.getCertifications(),
      ])
      return { profile, experience, education, skills, certifications }
    },
  })

  const downloadPdf = async () => {
    if (!content.data) return
    const { jsPDF } = await import('jspdf')
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
    const pageHeight = pdf.internal.pageSize.getHeight()
    const pageWidth = pdf.internal.pageSize.getWidth()
    const margin = 18
    const usableWidth = pageWidth - margin * 2
    let y = 20

    const ensureRoom = (height: number) => {
      if (y + height > pageHeight - margin) {
        pdf.addPage()
        y = margin
      }
    }

    const writeParagraph = (text: string, fontSize = 10, color = '#334155') => {
      if (!text.trim()) return
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(fontSize)
      pdf.setTextColor(color)
      const lines = pdf.splitTextToSize(text, usableWidth) as string[]
      ensureRoom(lines.length * 5 + 2)
      pdf.text(lines, margin, y)
      y += lines.length * 5 + 2
    }

    const writeSection = (title: string) => {
      ensureRoom(13)
      y += 3
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(12)
      pdf.setTextColor('#2563eb')
      pdf.text(title.toUpperCase(), margin, y)
      y += 7
      pdf.setDrawColor('#dbeafe')
      pdf.line(margin, y - 4, pageWidth - margin, y - 4)
    }

    const { profile, experience, education, skills, certifications } = content.data
    const ownerName = profile?.full_name || 'Portfolio owner'
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(24)
    pdf.setTextColor('#0f172a')
    pdf.text(ownerName, margin, y)
    y += 9
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(12)
    pdf.setTextColor('#2563eb')
    pdf.text(profile?.professional_title || 'Professional Profile', margin, y)
    y += 8
    const contact = [profile?.location, profile?.email, profile?.phone].filter(Boolean).join('  |  ')
    writeParagraph(contact, 9, '#64748b')
    writeParagraph(profile?.biography || profile?.introduction || '')

    if (experience.length) {
      writeSection('Experience')
      for (const item of experience) {
        ensureRoom(14)
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(10)
        pdf.setTextColor('#0f172a')
        pdf.text(`${item.position} — ${item.organization}`, margin, y)
        y += 5
        const dates = [item.start_date, item.is_current ? 'Present' : item.end_date].filter(Boolean).join(' — ')
        writeParagraph([dates, item.location].filter(Boolean).join('  |  '), 9, '#64748b')
        for (const detail of item.responsibilities) writeParagraph(`- ${detail}`, 9)
        for (const detail of item.achievements) writeParagraph(`- ${detail}`, 9)
        y += 2
      }
    }

    if (education.length) {
      writeSection('Education')
      for (const item of education) {
        ensureRoom(12)
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(10)
        pdf.setTextColor('#0f172a')
        pdf.text(`${item.qualification} — ${item.institution}`, margin, y)
        y += 5
        writeParagraph([item.field_of_study, item.location, item.end_date].filter(Boolean).join('  |  '), 9, '#64748b')
      }
    }

    if (skills.skills.length) {
      writeSection('Skills')
      for (const category of skills.categories) {
        const names = skills.skills.filter((skill) => skill.category_id === category.id).map((skill) => skill.name)
        if (names.length) writeParagraph(`${category.name}: ${names.join(', ')}`, 9)
      }
      const uncategorized = skills.skills.filter((skill) => !skill.category_id).map((skill) => skill.name)
      if (uncategorized.length) writeParagraph(uncategorized.join(', '), 9)
    }

    if (certifications.length) {
      writeSection('Certifications')
      for (const item of certifications) {
        writeParagraph(`${item.title} — ${item.issuing_organization}${item.issue_date ? ` (${item.issue_date.slice(0, 4)})` : ''}`, 9)
      }
    }

    const fileName = `${ownerName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-cv.pdf`
    pdf.save(fileName)
  }

  if (!isSupabaseConfigured) return <div className="configuration-panel"><span className="status-dot" /><div><h2>Supabase configuration required</h2><p>Connect Supabase to build a CV from published portfolio content.</p></div></div>
  if (content.error) return <div className="configuration-panel error-panel" role="alert"><span className="status-dot" /><div><h2>CV content could not be loaded</h2><p>{content.error instanceof Error ? content.error.message : 'Try again after checking your connection.'}</p></div></div>

  const profile = content.data?.profile
  const sectionCount = [
    content.data?.experience.length,
    content.data?.education.length,
    content.data?.skills.skills.length,
    content.data?.certifications.length,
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
          </div>
          <p className="cv-generator-note">{sectionCount ? 'The PDF is built from currently published Supabase content.' : 'Publish profile, experience, education or skills to fill out the CV.'}</p>
          <button className="button button-primary" type="button" disabled={!content.data} onClick={() => void downloadPdf()}><Download size={16} /> Download PDF</button>
        </article>
      )}
    </section>
  )
}
