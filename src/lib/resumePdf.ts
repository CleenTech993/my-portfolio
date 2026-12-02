import type {
  Certification,
  Education,
  Experience,
  Profile,
  Referee,
  Skill,
  SkillCategory,
} from '../types/database'

export interface GeneratedResumeContent {
  profile: Profile | null
  experience: Experience[]
  education: Education[]
  skills: { categories: SkillCategory[]; skills: Skill[] }
  certifications: Certification[]
  referees: Referee[]
}

export async function downloadGeneratedResume(content: GeneratedResumeContent) {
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

  const { profile, experience, education, skills, certifications, referees } = content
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

  if (referees.length) {
    writeSection('References')
    for (const referee of referees) {
      ensureRoom(10)
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(10)
      pdf.setTextColor('#0f172a')
      pdf.text(referee.full_name, margin, y)
      y += 5
      writeParagraph([referee.professional_title, referee.organization].filter(Boolean).join(' | '), 9, '#64748b')
      writeParagraph([referee.relationship, referee.email, referee.phone].filter(Boolean).join('  |  '), 9)
    }
  }

  const fileName = `${ownerName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-cv.pdf`
  pdf.save(fileName)
}
