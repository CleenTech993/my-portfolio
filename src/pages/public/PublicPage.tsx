import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  ArrowLeft, ArrowRight, ArrowUpRight, BriefcaseBusiness, CalendarDays, CodeXml, Download,
  ExternalLink, Mail, MapPin, Sparkles,
} from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { z } from 'zod'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import { portfolioService } from '../../services/portfolio'

const contactSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  subject: z.string().trim().max(150).optional(),
  message: z.string().trim().min(10).max(5000),
})

function useContent<T>(key: string, enabled: boolean, loader: () => Promise<T>) {
  return useQuery({
    queryKey: [key],
    queryFn: loader,
    enabled,
  })
}

function LoadingRows({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'loading-grid loading-grid-compact' : 'loading-grid'} aria-label="Loading content">
      {[1, 2, 3].map((item) => <div className="loading-card" key={item} />)}
    </div>
  )
}

function EmptyContent({ message }: { message: string }) {
  return <div className="empty-public-state">{message}</div>
}

function formatDate(value: string | null) {
  if (!value) return 'Present'
  return new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`))
}

function compactHeroCopy(value: string) {
  const text = value.trim().replace(/\s+/g, ' ')
  const withoutGreeting = text.replace(/^hello,\s*i(?:'|’)m\s+[^,.]+,\s*/i, '')
  const firstSentence = withoutGreeting.match(/^.{1,190}?[.!?](?=\s|$)/)?.[0]
  if (firstSentence) return firstSentence
  if (withoutGreeting.length <= 190) return withoutGreeting
  const excerpt = withoutGreeting.slice(0, 190)
  return `${excerpt.slice(0, excerpt.lastIndexOf(' '))}…`
}

function ResumeButton({ className = 'button button-secondary' }: { className?: string }) {
  const resume = useContent('resume', isSupabaseConfigured, () => portfolioService.getResume())
  if (!resume.data) {
    return <button className={className} type="button" disabled><Download size={17} /> Download CV</button>
  }
  const url = supabase?.storage.from('documents').getPublicUrl(resume.data.storage_path).data.publicUrl
  if (!url) return null
  return <a className={className} href={url} target="_blank" rel="noreferrer"><Download size={17} /> Download CV</a>
}

function SocialLinks() {
  const links = useContent('social-links', isSupabaseConfigured, () => portfolioService.getSocialLinks())
  if (!links.data?.length) {
    return (
      <div className="social-row" aria-label="Social links">
        <a href="mailto:hello@clintonochieng.com" aria-label="Email"><Mail size={18} /></a>
        <a href="https://github.com/" target="_blank" rel="noreferrer" aria-label="GitHub"><CodeXml size={18} /></a>
        <a href="https://linkedin.com/" target="_blank" rel="noreferrer" aria-label="LinkedIn"><BriefcaseBusiness size={18} /></a>
      </div>
    )
  }
  return (
    <div className="social-row" aria-label="Social links">
      {links.data.map((link) => (
        <a key={link.id} href={link.url} target="_blank" rel="noreferrer" aria-label={link.platform}>
          {link.platform.toLowerCase().includes('mail') ? <Mail size={18} /> : <ExternalLink size={18} />}
        </a>
      ))}
    </div>
  )
}

function HomePage() {
  const profile = useContent('profile', isSupabaseConfigured, () => portfolioService.getProfile())
  const homepage = useContent('homepage-sections', isSupabaseConfigured, () => portfolioService.getHomepageSections())
  const projects = useContent('featured-projects', isSupabaseConfigured, () => portfolioService.getProjects(true))
  const experiences = useContent('experience-preview', isSupabaseConfigured, () => portfolioService.getExperiences())
  const skills = useContent('skills-preview', isSupabaseConfigured, () => portfolioService.getSkills())
  const certifications = useContent('certifications-preview', isSupabaseConfigured, () => portfolioService.getCertifications())
  const achievements = useContent('achievements-preview', isSupabaseConfigured, () => portfolioService.getAchievements())

  const owner = profile.data
  const sectionVisible = (key: string) => homepage.data?.find((section) => section.section_key === key)?.is_visible ?? true
  const heroSection = homepage.data?.find((section) => section.section_key === 'hero')
  const configuredHeadline = heroSection?.title?.trim()
  const headline = configuredHeadline && configuredHeadline.length <= 56
    ? configuredHeadline
    : owner?.full_name || 'Clinton Ochieng'
  const introduction = compactHeroCopy(heroSection?.subtitle?.trim()
    || owner?.introduction?.trim()
    || owner?.biography?.trim()
    || (configuredHeadline && configuredHeadline.length > 56 ? configuredHeadline : '')
    || 'I create practical digital solutions and help people use technology with confidence.')
  const specialties = skills.data?.skills.slice(0, 5).map((skill) => skill.name)
  const heroTags = specialties?.length
    ? specialties
    : ['ICT Support', 'Networking', 'Software Development', 'Digital Training']
  const showExperience = sectionVisible('experience') && isSupabaseConfigured
    && (experiences.isLoading || experiences.isError || Boolean(experiences.data?.length))
  const showSkills = sectionVisible('skills') && isSupabaseConfigured
    && (skills.isLoading || skills.isError || Boolean(skills.data?.skills.length))

  return (
    <>
      {sectionVisible('hero') && <section className="hero-section">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
          <p className="availability"><span /> {owner?.availability_status || 'Available for opportunities'}</p>
          <p className="eyebrow">Hello, I&apos;m</p>
          <h1>{headline}</h1>
          <p className="hero-role">{owner?.professional_title || 'ICT Support & Software Development'}</p>
          <p className="hero-introduction">{introduction}</p>
          <div className="hero-skill-tags" aria-label="Areas of expertise">
            {heroTags.map((tag) => <span key={tag}>{tag}</span>)}
          </div>
          <div className="hero-actions">
            <Link className="button button-primary hero-primary-action" to="/projects">View my work <ArrowUpRight size={17} /></Link>
            <Link className="button button-secondary hero-secondary-action" to="/contact">Let&apos;s talk <ArrowRight size={17} /></Link>
          </div>
          <SocialLinks />
        </motion.div>
        <motion.div className="hero-visual" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.08 }}>
          <div className="hero-visual-glow" aria-hidden="true" />
          <div className="hero-orbit hero-orbit-outer" aria-hidden="true" />
          <div className="hero-orbit hero-orbit-inner" aria-hidden="true" />
          <div className="hero-photo-frame">
            {owner?.profile_image_url
              ? <img className="hero-portrait" src={owner.profile_image_url} alt={owner.full_name} loading="eager" />
              : <div className="hero-portrait-placeholder" aria-label={`${headline} profile placeholder`}>CO</div>}
          </div>
          <div className="hero-float-card hero-code-card">
            <span className="hero-card-icon"><CodeXml size={17} /></span>
            <span><small>Focused on</small><strong>{owner?.professional_title || 'Practical technology'}</strong></span>
          </div>
          <div className="hero-float-card hero-location-card">
            <span className="hero-card-icon"><MapPin size={17} /></span>
            <span><small>Based in</small><strong>{owner?.location || 'Kenya'}</strong></span>
          </div>
          <span className="hero-spark hero-spark-one" aria-hidden="true"><Sparkles size={17} /></span>
          <span className="hero-spark hero-spark-two" aria-hidden="true"><Sparkles size={13} /></span>
        </motion.div>
      </section>}

      {sectionVisible('capabilities') && <section className="public-section capabilities-section" aria-labelledby="capabilities-title">
        <div className="capabilities-heading">
          <div>
            <p className="eyebrow">What I do</p>
            <h2 id="capabilities-title">Practical technology, built for people</h2>
          </div>
          <p className="section-summary">Reliable support and thoughtful digital solutions for the challenges people and organizations face every day.</p>
        </div>
        <div className="capabilities">
          {[
            ['01', 'ICT & Networking', 'Support, infrastructure and practical troubleshooting'],
            ['02', 'Software Development', 'Modern, usable systems built for real workflows'],
            ['03', 'AI & Data', 'Annotation, evaluation and accurate data management'],
            ['04', 'Digital Training', 'Clear technology guidance and community learning'],
          ].map(([number, title, description]) => (
            <article key={title}><span>{number}</span><h3>{title}</h3><p>{description}</p></article>
          ))}
        </div>
      </section>}

      {sectionVisible('featured-projects') && <section className="public-section featured-work-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Selected work</p>
            <h2>Projects</h2>
            <p className="section-summary">A selection of practical systems designed to solve real-world problems.</p>
          </div>
          <Link to="/projects">View all <ArrowRight size={16} /></Link>
        </div>
        {!isSupabaseConfigured ? <EmptyContent message="Projects will appear here after Supabase is configured." /> : projects.isError ? <p className="public-content-error" role="status">Featured projects could not be loaded. Please try again later.</p> : projects.isLoading ? <LoadingRows /> : projects.data?.length ? (
          <div className="project-grid">{projects.data.slice(0, 3).map((project) => <ProjectCard key={project.id} project={project} />)}</div>
        ) : <EmptyContent message="No featured projects published yet." />}
      </section>}

      {(showExperience || showSkills) && <section className="public-section split-section">
        {showExperience && <div>
          <p className="eyebrow">Experience</p><h2>Professional highlights</h2>
          {experiences.isError ? <p className="public-content-error" role="status">Experience could not be loaded. Please try again later.</p> : experiences.isLoading ? <LoadingRows compact /> : (
            <div className="timeline">{experiences.data?.slice(0, 3).map((experience) => <ExperienceItem key={experience.id} experience={experience} />)}</div>
          )}
        </div>}
        {showSkills && <div>
          <p className="eyebrow">Skills</p><h2>Core strengths</h2>
          {skills.isError ? <p className="public-content-error" role="status">Skills could not be loaded. Please try again later.</p> : skills.isLoading ? <LoadingRows compact /> : (
            <div className="skill-cloud">{skills.data?.skills.slice(0, 12).map((skill) => <span key={skill.id}>{skill.name}</span>)}</div>
          )}
        </div>}
      </section>}

      {sectionVisible('recognition') && (certifications.data?.length || achievements.data?.length) && (
        <section className="public-section">
          <p className="eyebrow">Recognition</p><h2>Credentials and achievements</h2>
          <div className="credential-grid">
            {certifications.data?.slice(0, 3).map((item) => (
              <article key={item.id}><AwardMark /><h3>{item.title}</h3><p>{item.issuing_organization}</p></article>
            ))}
            {achievements.data?.slice(0, 3).map((item) => (
              <article key={item.id}><AwardMark /><h3>{item.title}</h3><p>{item.organization}</p></article>
            ))}
          </div>
        </section>
      )}

      <section className="home-cta" aria-labelledby="home-cta-title">
        <div className="home-cta-copy">
          <p className="eyebrow">Have a project in mind?</p>
          <h2 id="home-cta-title">Let&apos;s make your next idea useful.</h2>
          <p>Tell me what you are working on. We can explore a practical way to bring it to life.</p>
        </div>
        <div className="home-cta-actions">
          <Link className="button button-primary" to="/contact">Start a conversation <ArrowRight size={16} /></Link>
          <Link className="button button-secondary" to="/projects">Explore projects <ArrowUpRight size={16} /></Link>
        </div>
      </section>
    </>
  )
}

function AwardMark() {
  return <span className="award-mark">C</span>
}

function ProjectCard({ project }: { project: { id: string; slug: string; title: string; short_description: string | null; category: string | null; main_image_url: string | null; technologies: string[] } }) {
  return (
    <article className="project-card">
      <div className="project-card-media">
        {project.main_image_url
          ? <img src={project.main_image_url} alt={`${project.title} project preview`} loading="lazy" />
          : <div className="project-image-placeholder"><CodeMark /></div>}
      </div>
      <div className="project-card-body">
        {project.category && <p className="project-category">{project.category}</p>}
        <h3>{project.title}</h3>
        <p>{project.short_description}</p>
        <div className="technology-list">{project.technologies.slice(0, 4).map((technology) => <span key={technology}>{technology}</span>)}</div>
        <Link className="text-link" to={`/projects/${project.slug}`}>View details <ArrowRight size={15} /></Link>
      </div>
    </article>
  )
}

function CodeMark() {
  return <span>&lt;/&gt;</span>
}

function ExperienceItem({ experience }: { experience: { id: string; organization: string; position: string; location: string | null; start_date: string | null; end_date: string | null; is_current: boolean } }) {
  return (
    <article className="timeline-item">
      <span className="timeline-dot" />
      <p className="timeline-date"><CalendarDays size={14} /> {formatDate(experience.start_date)} - {experience.is_current ? 'Present' : formatDate(experience.end_date)}</p>
      <h3>{experience.position}</h3>
      <p>{experience.organization}{experience.location ? ` · ${experience.location}` : ''}</p>
    </article>
  )
}

function ProjectsPage() {
  const projects = useContent('projects', isSupabaseConfigured, () => portfolioService.getProjects())
  return (
    <div className="inner-page">
      <p className="eyebrow">Projects</p><h1>Selected work and technical solutions.</h1>
      {!isSupabaseConfigured ? <EmptyContent message="Projects will appear here after Supabase is configured." /> : projects.isLoading ? <LoadingRows /> : projects.data?.length ? (
        <div className="project-grid">{projects.data.map((project) => <ProjectCard key={project.id} project={project} />)}</div>
      ) : <EmptyContent message="No published projects yet." />}
    </div>
  )
}

function ProjectDetailPage() {
  const { slug } = useParams()
  const detail = useContent(`project-${slug}`, Boolean(isSupabaseConfigured && slug), () => portfolioService.getProjectBySlug(slug!))
  if (detail.isLoading) return <div className="inner-page"><LoadingRows /></div>
  if (!detail.data) return (
    <div className="inner-page"><p className="eyebrow">Projects</p><h1>Project not found</h1><Link className="text-link" to="/projects"><ArrowLeft size={15} /> Back to projects</Link></div>
  )
  const { project, images } = detail.data
  return (
    <article className="inner-page project-detail">
      <Link className="text-link" to="/projects"><ArrowLeft size={15} /> All projects</Link>
      <p className="eyebrow">{project.category || 'Project'}</p>
      <h1>{project.title}</h1>
      {project.main_image_url && <img className="project-detail-image" src={project.main_image_url} alt={project.title} />}
      <p className="project-long-description">{project.full_description || project.short_description}</p>
      <div className="technology-list">{project.technologies.map((technology) => <span key={technology}>{technology}</span>)}</div>
      <div className="hero-actions">
        {project.live_url && <a className="button button-primary" href={project.live_url} target="_blank" rel="noreferrer">Live project <ExternalLink size={16} /></a>}
        {project.github_url && <a className="button button-secondary" href={project.github_url} target="_blank" rel="noreferrer">GitHub <CodeXml size={16} /></a>}
      </div>
      {images.length > 0 && <div className="project-gallery">{images.map((image) => <img key={image.id} src={image.image_url} alt={image.alt_text || project.title} loading="lazy" />)}</div>}
    </article>
  )
}

function ExperiencePage() {
  const experiences = useContent('experiences', isSupabaseConfigured, () => portfolioService.getExperiences())
  return (
    <div className="inner-page">
      <p className="eyebrow">Experience</p><h1>Professional and community experience.</h1>
      {!isSupabaseConfigured ? <EmptyContent message="Published experience will appear here." /> : experiences.isLoading ? <LoadingRows /> : experiences.data?.length ? (
        <div className="timeline timeline-page">{experiences.data.map((experience) => (
          <article className="timeline-item" key={experience.id}>
            <span className="timeline-dot" />
            <p className="timeline-date"><CalendarDays size={14} /> {formatDate(experience.start_date)} - {experience.is_current ? 'Present' : formatDate(experience.end_date)}</p>
            <h3>{experience.position}</h3>
            <p>{experience.organization}{experience.location ? ` · ${experience.location}` : ''}</p>
            {experience.responsibilities.length > 0 && <ul>{experience.responsibilities.map((item) => <li key={item}>{item}</li>)}</ul>}
            {experience.achievements.length > 0 && <ul className="achievement-list">{experience.achievements.map((item) => <li key={item}>{item}</li>)}</ul>}
          </article>
        ))}</div>
      ) : <EmptyContent message="No published experience yet." />}
    </div>
  )
}

function SkillsPage() {
  const skills = useContent('skills', isSupabaseConfigured, () => portfolioService.getSkills())
  return (
    <div className="inner-page">
      <p className="eyebrow">Skills</p><h1>A versatile technical toolkit.</h1>
      {!isSupabaseConfigured ? <EmptyContent message="Published skills will appear here." /> : skills.isLoading ? <LoadingRows /> : skills.data?.categories.length ? (
        <div className="skills-grid">{skills.data.categories.map((category) => (
          <article key={category.id}>
            <h2>{category.name}</h2>
            <div>{skills.data?.skills.filter((skill) => skill.category_id === category.id).map((skill) => (
              <div className="skill-row" key={skill.id}><h3>{skill.name}</h3>{skill.description && <p>{skill.description}</p>}</div>
            ))}</div>
          </article>
        ))}</div>
      ) : skills.data?.skills.length ? (
        <div className="skill-cloud">{skills.data.skills.map((skill) => <span key={skill.id}>{skill.name}</span>)}</div>
      ) : <EmptyContent message="No published skills yet." />}
    </div>
  )
}

function AboutPage() {
  const profile = useContent('profile-about', isSupabaseConfigured, () => portfolioService.getProfile())
  const education = useContent('education-about', isSupabaseConfigured, () => portfolioService.getEducation())
  return (
    <div className="inner-page">
      <p className="eyebrow">About</p>
      <h1>Technology with purpose and practical impact.</h1>
      {!isSupabaseConfigured ? (
        <div className="about-grid">
          <EmptyContent message="Published biography and education will appear here after Supabase is configured." />
        </div>
      ) : (
        <div className="about-grid">
          <article>
            <h2>{profile.data?.professional_title || 'Professional profile'}</h2>
            <p>{profile.data?.biography || 'The published professional biography will appear here.'}</p>
            <ResumeButton className="button button-primary" />
          </article>
          <aside>
            <p className="eyebrow">Education</p>
            {education.isLoading ? <LoadingRows compact /> : education.data?.length ? education.data.map((item) => (
              <article className="education-card" key={item.id}>
                <h3>{item.qualification}</h3><p>{item.institution}</p>
                {item.field_of_study && <p>{item.field_of_study}</p>}
                <p className="timeline-date">{formatDate(item.start_date)} - {item.is_current ? 'Present' : formatDate(item.end_date)}</p>
              </article>
            )) : <EmptyContent message="No published education yet." />}
          </aside>
        </div>
      )}
    </div>
  )
}

function CertificationsPage() {
  const certifications = useContent('certifications', isSupabaseConfigured, () => portfolioService.getCertifications())
  const achievements = useContent('achievements', isSupabaseConfigured, () => portfolioService.getAchievements())
  return (
    <div className="inner-page">
      <p className="eyebrow">Credentials</p><h1>Certifications and achievements.</h1>
      {!isSupabaseConfigured ? <EmptyContent message="Published credentials will appear here." /> : (
        <>
          {certifications.isLoading ? <LoadingRows /> : certifications.data?.length ? (
            <div className="credential-grid">{certifications.data.map((item) => (
              <article key={item.id}>
                <AwardMark /><h3>{item.title}</h3><p>{item.issuing_organization}</p>
                {item.issue_date && <p className="timeline-date">{formatDate(item.issue_date)}</p>}
                {item.credential_url && <a className="text-link" href={item.credential_url} target="_blank" rel="noreferrer">Verify credential <ExternalLink size={14} /></a>}
                {item.file_url && <a className="text-link" href={item.file_url} target="_blank" rel="noreferrer">Preview <ExternalLink size={14} /></a>}
              </article>
            ))}</div>
          ) : <EmptyContent message="No published certifications yet." />}
          {achievements.data && achievements.data.length > 0 && (
            <div className="credentials-achievements"><p className="eyebrow">Achievements</p><div className="credential-grid">{achievements.data.map((item) => (
              <article key={item.id}><AwardMark /><h3>{item.title}</h3><p>{item.organization}</p>{item.description && <p>{item.description}</p>}</article>
            ))}</div></div>
          )}
        </>
      )}
    </div>
  )
}

function ContactPage() {
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [values, setValues] = useState({ full_name: '', email: '', subject: '', message: '' })

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setFormError('')
    setSuccess(false)
    const parsed = contactSchema.safeParse(values)
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please review the form fields.')
      return
    }
    if (!isSupabaseConfigured) {
      setFormError('Configure Supabase before sending messages.')
      return
    }
    setSubmitting(true)
    try {
      await portfolioService.submitMessage(parsed.data)
      setSuccess(true)
      setValues({ full_name: '', email: '', subject: '', message: '' })
      void portfolioService.recordEvent('contact_conversion', '/contact').catch((error: unknown) => {
        console.error('Unable to record contact conversion analytics.', error)
      })
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to send the message.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="inner-page contact-page">
      <div><p className="eyebrow">Contact</p><h1>Let&apos;s build something useful.</h1><p>Send a message about a project, opportunity or technical collaboration.</p></div>
      <form className="contact-form" onSubmit={submit} noValidate>
        <div className="form-row">
          <label>Full name<input value={values.full_name} onChange={(event) => setValues({ ...values, full_name: event.target.value })} autoComplete="name" required /></label>
          <label>Email address<input type="email" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} autoComplete="email" required /></label>
        </div>
        <label>Subject<input value={values.subject} onChange={(event) => setValues({ ...values, subject: event.target.value })} /></label>
        <label>Message<textarea rows={7} value={values.message} onChange={(event) => setValues({ ...values, message: event.target.value })} required /></label>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        {success && <p className="form-success" role="status">Your message has been sent successfully.</p>}
        <button className="button button-primary" type="submit" disabled={submitting || !isSupabaseConfigured}>{submitting ? 'Sending...' : 'Send message'} <ArrowRight size={16} /></button>
      </form>
    </div>
  )
}

export function PublicPage() {
  const { pathname } = useLocation()
  if (pathname === '/') return <HomePage />
  if (pathname === '/about') return <AboutPage />
  if (pathname === '/projects') return <ProjectsPage />
  if (pathname === '/experience') return <ExperiencePage />
  if (pathname === '/skills') return <SkillsPage />
  if (pathname === '/certifications') return <CertificationsPage />
  if (pathname === '/contact') return <ContactPage />
  return <ProjectDetailPage />
}
