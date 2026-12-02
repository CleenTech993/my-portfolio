import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Award, CalendarDays, Check, ChevronLeft, ChevronRight,
  CodeXml, Copy, Cpu, Download, ExternalLink, FolderKanban, GraduationCap, Mail, MapPin,
  Search, Server, Share2, Sparkles, Trophy, X, type LucideIcon,
} from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { z } from 'zod'
import { GitHubMark, SocialLinks } from '../../app/components/SocialLinks'
import { ProjectCard } from '../../app/components/ProjectCard'
import { ProjectCarousel } from '../../app/components/ProjectCarousel'
import { Typewriter } from '../../app/components/Typewriter'
import { resolveHeroConfig } from '../../lib/heroConfig'
import { getProjectOpenUrl } from '../../lib/projectPreview'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import { downloadGeneratedResume } from '../../lib/resumePdf'
import { portfolioService } from '../../services/portfolio'
import type {
  ExperienceType,
  HomepageSection,
  JsonValue,
  PortfolioService,
  Skill,
  SkillProficiencyLevel,
  Testimonial,
} from '../../types/database'

const contactSchema = z.object({
  full_name: z.string().trim().min(2, 'Please enter your name (at least 2 characters).').max(120, 'Name must be 120 characters or fewer.'),
  email: z.email('Please enter a valid email address.').max(254, 'Email must be 254 characters or fewer.'),
  subject: z.string().trim().max(150, 'Subject must be 150 characters or fewer.').optional(),
  message: z.string().trim().min(10, 'Please share a bit more detail (at least 10 characters).').max(5000, 'Message must be 5,000 characters or fewer.'),
})

type ContactValues = { full_name: string; email: string; subject: string; message: string }
type ContactErrors = Partial<Record<keyof ContactValues, string>>

function useContent<T>(key: string, enabled: boolean, loader: () => Promise<T>) {
  return useQuery({
    queryKey: [key],
    queryFn: loader,
    enabled,
  })
}

function LoadingRows({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'loading-grid loading-grid-compact' : 'loading-grid'} aria-label="Loading content" role="status">
      {[1, 2, 3].map((item) => <div className="loading-card" key={item} />)}
    </div>
  )
}

function EmptyContent({ message, action }: { message: string; action?: React.ReactNode }) {
  return (
    <div className="empty-public-state">
      <p>{message}</p>
      {action}
    </div>
  )
}

type Capability = { title: string; description: string; Icon: LucideIcon }

const DEFAULT_CAPABILITIES: Capability[] = [
  { title: 'ICT & Networking', description: 'Support, infrastructure and practical troubleshooting', Icon: Server },
  { title: 'Software Development', description: 'Modern, usable systems built for real workflows', Icon: CodeXml },
  { title: 'AI & Data', description: 'Annotation, evaluation and accurate data management', Icon: Cpu },
  { title: 'Digital Training', description: 'Clear technology guidance and community learning', Icon: GraduationCap },
]

const CAPABILITY_ICONS: Record<string, LucideIcon> = {
  network: Server,
  development: CodeXml,
  data: Cpu,
  training: GraduationCap,
}

function sectionContentValue(section: HomepageSection | undefined, key: string): JsonValue | undefined {
  const content = section?.content
  if (!content || typeof content !== 'object' || Array.isArray(content)) return undefined
  return content[key]
}

function sectionContentText(section: HomepageSection | undefined, key: string, fallback: string) {
  const value = sectionContentValue(section, key)
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function sectionHeading(section: HomepageSection | undefined, fallback: string) {
  return section?.title?.trim() || fallback
}

function sectionSubtitle(section: HomepageSection | undefined, fallback: string) {
  return section?.subtitle?.trim() || fallback
}

const EXPERIENCE_GROUPS: { type: ExperienceType; label: string }[] = [
  { type: 'work', label: 'Work experience' },
  { type: 'technical', label: 'Technical experience' },
  { type: 'leadership', label: 'Leadership' },
  { type: 'volunteering', label: 'Volunteering' },
  { type: 'community', label: 'Community experience' },
  { type: 'other', label: 'Other experience' },
]

const PROFICIENCY_LABELS: Record<SkillProficiencyLevel, string> = {
  learning: 'Learning',
  working: 'Working knowledge',
  advanced: 'Advanced',
}

function resolveCapabilities(section: HomepageSection | undefined): Capability[] {
  const configuredItems = sectionContentValue(section, 'items')
  if (!Array.isArray(configuredItems)) return DEFAULT_CAPABILITIES

  const items = configuredItems.flatMap((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return []
    const title = item.title
    const description = item.description
    if (typeof title !== 'string' || !title.trim() || typeof description !== 'string' || !description.trim()) return []
    const iconName = typeof item.icon === 'string' ? item.icon : ''
    return [{
      title: title.trim(),
      description: description.trim(),
      Icon: CAPABILITY_ICONS[iconName] ?? DEFAULT_CAPABILITIES[index % DEFAULT_CAPABILITIES.length].Icon,
    }]
  })

  return items.length ? items : DEFAULT_CAPABILITIES
}

function formatDate(value: string | null) {
  if (!value) return 'Present'
  return new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`))
}

function downloadFile(file: Blob, fileName: string) {
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function ResumeButton({ className = 'button button-secondary', hideWhenUnavailable = false }: { className?: string; hideWhenUnavailable?: boolean }) {
  const resume = useContent('resume', isSupabaseConfigured, () => portfolioService.getResume())
  const generated = useContent('resume-generator', isSupabaseConfigured, () => portfolioService.getGeneratedResumeContent())
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const hasGeneratedContent = Boolean(generated.data && (
    generated.data.profile
    || generated.data.experience.length
    || generated.data.education.length
    || generated.data.skills.skills.length
    || generated.data.certifications.length
    || generated.data.referees.length
  ))
  const available = Boolean(resume.data || hasGeneratedContent)
  const loading = resume.isLoading || generated.isLoading

  const handleDownload = async () => {
    setDownloadError('')
    setDownloading(true)
    try {
      if (resume.data) {
        if (!supabase) throw new Error('CV downloads are unavailable because Supabase is not configured.')
        const { data, error } = await supabase.storage.from('documents').download(resume.data.storage_path)
        if (error) throw error
        downloadFile(data, resume.data.file_name || 'cv.pdf')
      } else if (generated.data && hasGeneratedContent) {
        await downloadGeneratedResume(generated.data)
      } else {
        throw new Error('No uploaded or generated CV is available yet.')
      }
    } catch (reason) {
      setDownloadError(reason instanceof Error ? reason.message : 'The CV could not be downloaded.')
    } finally {
      setDownloading(false)
    }
  }

  if (hideWhenUnavailable && !loading && !available) return null
  return (
    <>
      <button
        className={className}
        type="button"
        disabled={downloading || loading || !available}
        title={available ? 'Download the latest CV' : 'No uploaded or generated CV is available yet'}
        onClick={() => void handleDownload()}
      >
        <Download size={16} /> {downloading ? 'Preparing CV...' : 'Download CV'}
      </button>
      {downloadError && <p className="form-error" role="alert">{downloadError}</p>}
    </>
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
  const services = useContent('services-preview', isSupabaseConfigured, () => portfolioService.getServices())
  const testimonials = useContent('testimonials-preview', isSupabaseConfigured, () => portfolioService.getTestimonials())

  const owner = profile.data
  const sectionVisible = (key: string) => homepage.data?.find((section) => section.section_key === key)?.is_visible ?? true
  const sectionByKey = (key: string) => homepage.data?.find((section) => section.section_key === key)
  const capabilitiesSection = sectionByKey('capabilities')
  const featuredProjectsSection = sectionByKey('featured-projects')
  const experienceSection = sectionByKey('experience')
  const skillsSection = sectionByKey('skills')
  const recognitionSection = sectionByKey('recognition')
  const servicesSection = sectionByKey('services')
  const testimonialsSection = sectionByKey('testimonials')
  const homeCtaSection = sectionByKey('home-cta')
  const heroSection = homepage.data?.find((section) => section.section_key === 'hero')
  const heroConfig = resolveHeroConfig(heroSection, owner)
  const specialties = skills.data?.skills.slice(0, 5).map((skill) => skill.name)
  const heroTags = specialties?.length
    ? specialties
    : ['ICT Support', 'Networking', 'Software Development', 'Digital Training']
  const showExperience = sectionVisible('experience') && isSupabaseConfigured
    && (experiences.isLoading || experiences.isError || Boolean(experiences.data?.length))
  const showSkills = sectionVisible('skills') && isSupabaseConfigured
    && (skills.isLoading || skills.isError || Boolean(skills.data?.skills.length))
  const showServices = sectionVisible('services') && isSupabaseConfigured
    && (services.isLoading || services.isError || Boolean(services.data?.length))
  const showTestimonials = sectionVisible('testimonials') && isSupabaseConfigured
    && (testimonials.isLoading || testimonials.isError || Boolean(testimonials.data?.length))
  const capabilities = resolveCapabilities(capabilitiesSection)

  return (
    <>
      {sectionVisible('hero') && (
        <section className="hero-section">
          <motion.div className="hero-copy" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
            <p className="availability"><span /> {owner?.availability_status || 'Available for opportunities'}</p>
            <p className="eyebrow hero-greeting">{heroConfig.greeting}</p>
            <h1>{heroConfig.ownerName}</h1>
            <p className="hero-typewriter-line">
              {heroConfig.prefix && <span className="hero-typewriter-prefix">{heroConfig.prefix} </span>}
              <Typewriter
                phrases={heroConfig.phrases}
                enabled={heroConfig.typingEnabled}
                typingSpeedMs={heroConfig.typingSpeedMs}
                deletingSpeedMs={heroConfig.deletingSpeedMs}
                pauseDurationMs={heroConfig.pauseDurationMs}
                fallbackText={owner?.professional_title || 'Software Developer'}
              />
            </p>
            <p className="hero-introduction">{heroConfig.introParagraph}</p>
            <div className="hero-skill-tags" aria-label="Areas of expertise">
              {heroTags.map((tag) => <span key={tag}>{tag}</span>)}
            </div>
            <div className="hero-actions">
              <Link className="button button-primary hero-primary-action" to="/projects">View my work <ArrowUpRight size={17} /></Link>
              <Link className="button button-secondary hero-secondary-action" to="/contact">Let&apos;s talk <ArrowRight size={17} /></Link>
              <ResumeButton className="button button-ghost hero-cv-action" hideWhenUnavailable />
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
                : <div className="hero-portrait-placeholder" aria-label={`${heroConfig.ownerName} profile placeholder`}>CO</div>}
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
        </section>
      )}

      {sectionVisible('capabilities') && (
        <section className="public-section capabilities-section" aria-labelledby="capabilities-title">
          <div className="capabilities-heading">
            <div>
              <p className="eyebrow">{sectionContentText(capabilitiesSection, 'eyebrow', 'What I do')}</p>
              <h2 id="capabilities-title">{sectionHeading(capabilitiesSection, 'Practical technology, built for people')}</h2>
            </div>
            <p className="section-summary">{sectionSubtitle(capabilitiesSection, 'Reliable support and thoughtful digital solutions for the challenges people and organizations face every day.')}</p>
          </div>
          <div className="capabilities">
            {capabilities.map(({ title, description, Icon }, index) => (
              <article key={title}>
                <div className="capability-top">
                  <span className="capability-index">{String(index + 1).padStart(2, '0')}</span>
                  <span className="capability-icon" aria-hidden="true"><Icon size={17} /></span>
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {sectionVisible('featured-projects') && (
        <section className="public-section featured-work-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Selected work</p>
              <h2>{sectionHeading(featuredProjectsSection, 'Featured projects')}</h2>
              <p className="section-summary">{sectionSubtitle(featuredProjectsSection, 'A selection of practical systems designed to solve real-world problems.')}</p>
            </div>
            <Link to="/projects">View all <ArrowRight size={16} /></Link>
          </div>
          {!isSupabaseConfigured ? (
            <EmptyContent message="Projects will appear here after Supabase is configured." />
          ) : projects.isError ? (
            <p className="public-content-error" role="status">Featured projects could not be loaded. Please try again later.</p>
          ) : projects.isLoading ? (
            <LoadingRows />
          ) : projects.data?.length ? (
            <ProjectCarousel projects={projects.data} />
          ) : (
            <EmptyContent message="No featured projects published yet." />
          )}
        </section>
      )}

      {(showExperience || showSkills) && (
        <section className="public-section split-section">
          {showExperience && (
            <div className="split-card">
              <div className="split-card-head">
                <div>
                  <p className="eyebrow">Experience</p>
                  <h2>{sectionHeading(experienceSection, 'Professional highlights')}</h2>
                </div>
                <Link className="inline-section-link" to="/experience">Full timeline <ArrowRight size={14} /></Link>
              </div>
              {experiences.isError ? (
                <p className="public-content-error" role="status">Experience could not be loaded. Please try again later.</p>
              ) : experiences.isLoading ? (
                <LoadingRows compact />
              ) : (
                <div className="timeline">{experiences.data?.slice(0, 3).map((experience) => <ExperienceItem key={experience.id} experience={experience} />)}</div>
              )}
            </div>
          )}
          {showSkills && (
            <div className="split-card">
              <div className="split-card-head">
                <div>
                  <p className="eyebrow">Skills</p>
                  <h2>{sectionHeading(skillsSection, 'Core strengths')}</h2>
                </div>
                <Link className="inline-section-link" to="/skills">All skills <ArrowRight size={14} /></Link>
              </div>
              {skills.isError ? (
                <p className="public-content-error" role="status">Skills could not be loaded. Please try again later.</p>
              ) : skills.isLoading ? (
                <LoadingRows compact />
              ) : (
                <div className="skill-cloud">{skills.data?.skills.slice(0, 14).map((skill) => <span key={skill.id}>{skill.name}</span>)}</div>
              )}
            </div>
          )}
        </section>
      )}

      {showServices && (
        <section className="public-section services-preview-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{sectionContentText(servicesSection, 'eyebrow', 'Services')}</p>
              <h2>{sectionHeading(servicesSection, 'Ways I can help')}</h2>
              <p className="section-summary">{sectionSubtitle(servicesSection, 'Practical technology services shaped around real needs.')}</p>
            </div>
            <Link to="/services">Explore services <ArrowRight size={16} /></Link>
          </div>
          {services.isError ? (
            <p className="public-content-error" role="status">Services could not be loaded. Please try again later.</p>
          ) : services.isLoading ? (
            <LoadingRows compact />
          ) : (
            <ServiceCards services={services.data?.slice(0, 3) ?? []} />
          )}
        </section>
      )}

      {showTestimonials && (
        <section className="public-section testimonials-preview-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{sectionContentText(testimonialsSection, 'eyebrow', 'Testimonials')}</p>
              <h2>{sectionHeading(testimonialsSection, 'What people say')}</h2>
              <p className="section-summary">{sectionSubtitle(testimonialsSection, 'Feedback shared by people I have worked with.')}</p>
            </div>
          </div>
          {testimonials.isError ? (
            <p className="public-content-error" role="status">Testimonials could not be loaded. Please try again later.</p>
          ) : testimonials.isLoading ? (
            <LoadingRows compact />
          ) : testimonials.data?.length ? (
            <TestimonialCards testimonials={testimonials.data.slice(0, 3)} />
          ) : null}
        </section>
      )}

      {sectionVisible('recognition') && (certifications.data?.length || achievements.data?.length) ? (
        <section className="public-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Recognition</p>
              <h2>{sectionHeading(recognitionSection, 'Credentials and achievements')}</h2>
            </div>
            <Link to="/certifications">View all <ArrowRight size={16} /></Link>
          </div>
          <div className="credential-grid">
            {certifications.data?.slice(0, 3).map((item) => (
              <article key={item.id}>
                <AwardMark kind="certification" />
                <h3>{item.title}</h3>
                <p>{item.issuing_organization}</p>
              </article>
            ))}
            {achievements.data?.slice(0, 3).map((item) => (
              <article key={item.id}>
                <AwardMark kind="achievement" />
                <h3>{item.title}</h3>
                <p>{item.organization}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {sectionVisible('home-cta') && (
        <section className="home-cta" aria-labelledby="home-cta-title">
          <div className="home-cta-copy">
            <p className="eyebrow">{sectionContentText(homeCtaSection, 'eyebrow', 'Have a project in mind?')}</p>
            <h2 id="home-cta-title">{sectionHeading(homeCtaSection, "Let's make your next idea useful.")}</h2>
            <p>{sectionSubtitle(homeCtaSection, 'Tell me what you are working on. We can explore a practical way to bring it to life.')}</p>
          </div>
          <div className="home-cta-actions">
            <Link className="button button-primary" to="/contact">{sectionContentText(homeCtaSection, 'primary_label', 'Start a conversation')} <ArrowRight size={16} /></Link>
            <Link className="button button-secondary" to="/projects">{sectionContentText(homeCtaSection, 'secondary_label', 'Explore projects')} <ArrowUpRight size={16} /></Link>
          </div>
        </section>
      )}
    </>
  )
}

function AwardMark({ kind = 'certification' }: { kind?: 'certification' | 'achievement' }) {
  return (
    <span className={kind === 'achievement' ? 'award-mark is-achievement' : 'award-mark'} aria-hidden="true">
      {kind === 'achievement' ? <Trophy size={16} /> : <Award size={16} />}
    </span>
  )
}

function ServiceCards({ services, detailed = false }: { services: PortfolioService[]; detailed?: boolean }) {
  if (!services.length) return null
  return (
    <div className="service-card-grid">
      {services.map((service, index) => (
        <article className="service-card" key={service.id}>
          <span className="service-card-index">{String(index + 1).padStart(2, '0')}</span>
          <h3>{service.title}</h3>
          <p>{service.short_description}</p>
          {detailed && service.full_description && <p className="service-card-detail">{service.full_description}</p>}
        </article>
      ))}
    </div>
  )
}

function TestimonialCards({ testimonials }: { testimonials: Testimonial[] }) {
  return (
    <div className="testimonial-grid">
      {testimonials.map((testimonial) => (
        <figure className="testimonial-card" key={testimonial.id}>
          <blockquote>{testimonial.quote}</blockquote>
          <figcaption className="testimonial-attribution">
            {testimonial.profile_image_url && (
              <img src={testimonial.profile_image_url} alt="" loading="lazy" />
            )}
            <span>
              <strong>{testimonial.full_name}</strong>
              {(testimonial.professional_title || testimonial.organization) && (
                <small>{[testimonial.professional_title, testimonial.organization].filter(Boolean).join(' · ')}</small>
              )}
            </span>
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

function SkillEntry({ skill }: { skill: Skill }) {
  return (
    <div className="skill-row" key={skill.id}>
      <div className="skill-row-heading">
        <h3>{skill.name}</h3>
        <div className="skill-row-badges">
          {skill.is_featured && <span className="skill-featured-badge">Featured</span>}
          {skill.proficiency_level && <span className="skill-level-badge">{PROFICIENCY_LABELS[skill.proficiency_level]}</span>}
        </div>
      </div>
      {skill.description && <p>{skill.description}</p>}
    </div>
  )
}

function ExperienceItem({ experience }: { experience: { id: string; organization: string; position: string; location: string | null; start_date: string | null; end_date: string | null; is_current: boolean } }) {
  return (
    <article className="timeline-item">
      <span className="timeline-dot" />
      <p className="timeline-date">
        <CalendarDays size={14} />
        {formatDate(experience.start_date)} – {experience.is_current ? 'Present' : formatDate(experience.end_date)}
        {experience.is_current && <span className="current-pill">Current</span>}
      </p>
      <h3>{experience.position}</h3>
      <p>{experience.organization}{experience.location ? ` · ${experience.location}` : ''}</p>
    </article>
  )
}

function ProjectsPage() {
  const projects = useContent('projects', isSupabaseConfigured, () => portfolioService.getProjects())
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')

  const categories = useMemo(() => {
    const unique = new Set<string>()
    for (const item of projects.data ?? []) {
      if (item.category?.trim()) unique.add(item.category.trim())
    }
    return ['All', ...Array.from(unique)]
  }, [projects.data])

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase()
    return (projects.data ?? []).filter((project) => {
      const matchesCategory = selectedCategory === 'All' || project.category?.trim() === selectedCategory
      if (!matchesCategory) return false
      if (!query) return true
      return [
        project.title,
        project.short_description,
        project.category,
        ...project.technologies,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    })
  }, [projects.data, search, selectedCategory])

  return (
    <div className="inner-page">
      <div className="inner-page-header">
        <div>
          <p className="eyebrow">Projects</p>
          <h1>Selected work and technical solutions.</h1>
          <p className="inner-page-subtitle">Systems, applications, and tooling engineered for clarity, reliability, and practical use.</p>
        </div>
      </div>

      {!isSupabaseConfigured ? (
        <EmptyContent message="Projects will appear here after Supabase is configured." />
      ) : projects.isError ? (
        <p className="public-content-error" role="status">Projects could not be loaded. Please try again later.</p>
      ) : projects.isLoading ? (
        <LoadingRows />
      ) : projects.data?.length ? (
        <>
          <div className="projects-filter-bar">
            <div className="filter-pills" role="tablist" aria-label="Filter projects by category">
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === category}
                  className={selectedCategory === category ? 'filter-pill is-active' : 'filter-pill'}
                  onClick={() => setSelectedCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
            <label className="public-search-box">
              <Search size={16} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search projects or tech stack..."
                aria-label="Search projects or technologies"
              />
            </label>
          </div>

          {filteredProjects.length ? (
            <>
              <p className="results-meta">Showing {filteredProjects.length} of {projects.data.length} project{projects.data.length === 1 ? '' : 's'}</p>
              <div className="project-grid">
                {filteredProjects.map((project) => <ProjectCard key={project.id} project={project} />)}
              </div>
            </>
          ) : (
            <EmptyContent
              message="No projects match your current search or category filter."
              action={(
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => {
                    setSearch('')
                    setSelectedCategory('All')
                  }}
                >
                  Reset filters
                </button>
              )}
            />
          )}
        </>
      ) : (
        <EmptyContent message="No published projects yet." />
      )}
    </div>
  )
}

function ProjectDetailPage() {
  const { slug } = useParams()
  const detail = useContent(`project-${slug}`, Boolean(isSupabaseConfigured && slug), () => portfolioService.getProjectBySlug(slug!))
  const [copied, setCopied] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  const gallerySlides = useMemo(() => {
    if (!detail.data) return []
    const slides: { url: string; alt: string }[] = []
    if (detail.data.project.main_image_url) {
      slides.push({ url: detail.data.project.main_image_url, alt: detail.data.project.title })
    }
    for (const image of detail.data.images) {
      slides.push({ url: image.image_url, alt: image.alt_text || detail.data.project.title })
    }
    return slides
  }, [detail.data])

  useEffect(() => {
    if (detail.data?.project.title) {
      document.title = `${detail.data.project.title} | Projects`
    }
  }, [detail.data?.project.title])

  useEffect(() => {
    if (lightboxIndex === null) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightboxIndex(null)
      else if (event.key === 'ArrowRight') setLightboxIndex((current) => (current === null ? null : (current + 1) % gallerySlides.length))
      else if (event.key === 'ArrowLeft') setLightboxIndex((current) => (current === null ? null : (current - 1 + gallerySlides.length) % gallerySlides.length))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxIndex, gallerySlides.length])

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  if (detail.isLoading) return <div className="inner-page"><LoadingRows /></div>
  if (!detail.data) {
    return (
      <div className="inner-page">
        <p className="eyebrow">Projects</p>
        <h1>Project not found</h1>
        <p className="inner-page-subtitle">This project may have been moved or unpublished.</p>
        <Link className="button button-secondary" to="/projects"><ArrowLeft size={16} /> Back to projects</Link>
      </div>
    )
  }

  const { project, images } = detail.data
  const mainImageOffset = project.main_image_url ? 1 : 0
  const projectUrl = getProjectOpenUrl(project)
  const keyFeatures = project.key_features?.filter((feature) => feature.trim()) ?? []
  const hasCaseStudy = Boolean(
    project.problem_statement?.trim()
    || project.proposed_solution?.trim()
    || keyFeatures.length
    || project.my_role?.trim()
    || project.development_challenges?.trim()
    || project.technical_decisions?.trim()
    || project.project_outcomes?.trim(),
  )

  return (
    <article className="inner-page project-detail">
      <nav className="detail-breadcrumbs" aria-label="Breadcrumb">
        <Link to="/projects"><ArrowLeft size={15} /> All projects</Link>
        <span aria-hidden="true">/</span>
        <span>{project.title}</span>
      </nav>

      <div className="project-detail-header">
        <div>
          <p className="eyebrow">{project.category || 'Project Case Study'}</p>
          <h1>{project.title}</h1>
          {project.short_description && <p className="project-detail-lead">{project.short_description}</p>}
        </div>
        <div className="project-detail-actions">
          {projectUrl && (
            <a className="button button-primary" href={projectUrl} target="_blank" rel="noreferrer">
              Live project <ExternalLink size={16} />
            </a>
          )}
          {project.github_url && (
            <a className="button button-secondary" href={project.github_url} target="_blank" rel="noreferrer">
              <GitHubMark size={16} /> Source code
            </a>
          )}
          <button className="button button-ghost" type="button" onClick={() => void copyUrl()}>
            {copied ? <><Check size={16} /> Link copied</> : <><Share2 size={16} /> Share</>}
          </button>
        </div>
      </div>

      {project.main_image_url && (
        <button
          type="button"
          className="project-detail-image-button"
          onClick={() => setLightboxIndex(0)}
          aria-label={`Inspect ${project.title} main screenshot`}
        >
          <img className="project-detail-image" src={project.main_image_url} alt={project.title} />
        </button>
      )}

      <div className="project-detail-content">
        <div className="project-detail-overview">
          <h2>Overview</h2>
          <p className="project-long-description">{project.full_description || project.short_description || 'No detailed description provided yet.'}</p>
        </div>
        <aside className="project-detail-meta">
          <h2>Tech Stack &amp; Details</h2>
          {project.category && (
            <div className="meta-row">
              <span>Category</span>
              <strong>{project.category}</strong>
            </div>
          )}
          <div className="meta-row">
            <span>Technologies</span>
            <strong>{project.technologies.length} tool{project.technologies.length === 1 ? '' : 's'}</strong>
          </div>
          {project.technologies.length > 0 && (
            <div className="technology-list">
              {project.technologies.map((technology) => <span key={technology}>{technology}</span>)}
            </div>
          )}
        </aside>
      </div>

      {hasCaseStudy && (
        <section className="project-case-study" aria-labelledby="project-case-study-title">
          <h2 id="project-case-study-title">Project case study</h2>
          <div className="project-case-study-grid">
            {project.problem_statement?.trim() && (
              <article>
                <h3>Problem</h3>
                <p>{project.problem_statement}</p>
              </article>
            )}
            {project.proposed_solution?.trim() && (
              <article>
                <h3>Proposed solution</h3>
                <p>{project.proposed_solution}</p>
              </article>
            )}
            {keyFeatures.length > 0 && (
              <article>
                <h3>Key features</h3>
                <ul>{keyFeatures.map((feature, index) => <li key={`${index}-${feature}`}>{feature}</li>)}</ul>
              </article>
            )}
            {project.my_role?.trim() && (
              <article>
                <h3>My role and contribution</h3>
                <p>{project.my_role}</p>
              </article>
            )}
            {project.development_challenges?.trim() && (
              <article>
                <h3>Development challenges</h3>
                <p>{project.development_challenges}</p>
              </article>
            )}
            {project.technical_decisions?.trim() && (
              <article>
                <h3>Technical decisions</h3>
                <p>{project.technical_decisions}</p>
              </article>
            )}
            {project.project_outcomes?.trim() && (
              <article>
                <h3>Outcomes</h3>
                <p>{project.project_outcomes}</p>
              </article>
            )}
          </div>
        </section>
      )}

      {images.length > 0 && (
        <section className="project-gallery-section" aria-label="Project gallery">
          <h2>Gallery</h2>
          <div className="project-gallery">
            {images.map((image, index) => (
              <button
                key={image.id}
                type="button"
                className="project-gallery-thumb"
                onClick={() => setLightboxIndex(index + mainImageOffset)}
                aria-label={`View ${image.alt_text || project.title} full size`}
              >
                <img src={image.image_url} alt={image.alt_text || project.title} loading="lazy" />
              </button>
            ))}
          </div>
        </section>
      )}

      {lightboxIndex !== null && gallerySlides[lightboxIndex] && (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Project image preview"
          onClick={(event) => {
            if (event.target === event.currentTarget) setLightboxIndex(null)
          }}
        >
          <button className="lightbox-close" type="button" onClick={() => setLightboxIndex(null)} aria-label="Close preview">
            <X size={20} />
          </button>
          {gallerySlides.length > 1 && (
            <button
              className="lightbox-nav is-prev"
              type="button"
              onClick={() => setLightboxIndex((lightboxIndex - 1 + gallerySlides.length) % gallerySlides.length)}
              aria-label="Previous image"
            >
              <ChevronLeft size={22} />
            </button>
          )}
          <figure className="lightbox-figure">
            <img src={gallerySlides[lightboxIndex].url} alt={gallerySlides[lightboxIndex].alt} />
            <figcaption>
              <span>{gallerySlides[lightboxIndex].alt}</span>
              <span>{lightboxIndex + 1} / {gallerySlides.length}</span>
            </figcaption>
          </figure>
          {gallerySlides.length > 1 && (
            <button
              className="lightbox-nav is-next"
              type="button"
              onClick={() => setLightboxIndex((lightboxIndex + 1) % gallerySlides.length)}
              aria-label="Next image"
            >
              <ChevronRight size={22} />
            </button>
          )}
        </div>
      )}
    </article>
  )
}

function ServicesPage() {
  const services = useContent('services-page', isSupabaseConfigured, () => portfolioService.getServices())

  return (
    <div className="inner-page">
      <div className="inner-page-header">
        <div>
          <p className="eyebrow">Services</p>
          <h1>Practical support for your technology needs.</h1>
          <p className="inner-page-subtitle">Explore the services currently offered and get in touch to discuss a project.</p>
        </div>
      </div>
      {!isSupabaseConfigured ? (
        <EmptyContent message="Published services will appear here after Supabase is configured." />
      ) : services.isError ? (
        <p className="public-content-error" role="status">Services could not be loaded. Please try again later.</p>
      ) : services.isLoading ? (
        <LoadingRows />
      ) : services.data?.length ? (
        <>
          <ServiceCards services={services.data} detailed />
          <div className="services-contact-cta">
            <p>Have a specific need in mind?</p>
            <Link className="button button-primary" to="/contact">Discuss a project <ArrowRight size={16} /></Link>
          </div>
        </>
      ) : (
        <EmptyContent message="No published services yet." />
      )}
    </div>
  )
}

function ExperiencePage() {
  const experiences = useContent('experiences', isSupabaseConfigured, () => portfolioService.getExperiences())
  return (
    <div className="inner-page">
      <div className="inner-page-header">
        <div>
          <p className="eyebrow">Experience</p>
          <h1>Professional and community experience.</h1>
          <p className="inner-page-subtitle">Roles spanning ICT support, software engineering, technical troubleshooting, and digital empowerment.</p>
        </div>
      </div>
      {!isSupabaseConfigured ? (
        <EmptyContent message="Published experience will appear here after Supabase is configured." />
      ) : experiences.isError ? (
        <p className="public-content-error" role="status">Experience could not be loaded. Please try again later.</p>
      ) : experiences.isLoading ? (
        <LoadingRows />
      ) : experiences.data?.length ? (
        <div className="experience-groups">
          {EXPERIENCE_GROUPS.map(({ type, label }) => {
            const groupedExperiences = experiences.data.filter((experience) => experience.experience_type === type)
            if (!groupedExperiences.length) return null
            return (
              <section className="experience-group" key={type} aria-labelledby={`experience-${type}-title`}>
                <h2 id={`experience-${type}-title`}>{label}</h2>
                <div className="timeline timeline-page">
                  {groupedExperiences.map((experience) => (
                    <article className="timeline-item timeline-card" key={experience.id}>
                      <span className="timeline-dot" />
                      <p className="timeline-date">
                        <CalendarDays size={14} />
                        {formatDate(experience.start_date)} – {experience.is_current ? 'Present' : formatDate(experience.end_date)}
                        {experience.is_current && <span className="current-pill">Current</span>}
                      </p>
                      <h3>{experience.position}</h3>
                      <p className="timeline-org">{experience.organization}{experience.location ? ` · ${experience.location}` : ''}</p>
                      {experience.responsibilities.length > 0 && (
                        <div className="timeline-detail-block">
                          <h4>Key responsibilities</h4>
                          <ul>{experience.responsibilities.map((item) => <li key={item}>{item}</li>)}</ul>
                        </div>
                      )}
                      {experience.achievements.length > 0 && (
                        <div className="timeline-detail-block">
                          <h4>Impact &amp; achievements</h4>
                          <ul className="achievement-list">{experience.achievements.map((item) => <li key={item}>{item}</li>)}</ul>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <EmptyContent message="No published experience yet." />
      )}
    </div>
  )
}

function SkillsPage() {
  const skills = useContent('skills', isSupabaseConfigured, () => portfolioService.getSkills())
  const [selectedCategory, setSelectedCategory] = useState('all')

  const categories = useMemo(() => skills.data?.categories ?? [], [skills.data?.categories])
  const allSkills = useMemo(() => skills.data?.skills ?? [], [skills.data?.skills])
  const uncategorized = useMemo(
    () => allSkills.filter((skill) => !skill.category_id || !categories.some((category) => category.id === skill.category_id)),
    [allSkills, categories],
  )

  const visibleCategories = useMemo(() => {
    if (selectedCategory === 'all') return categories
    return categories.filter((category) => category.id === selectedCategory)
  }, [categories, selectedCategory])

  return (
    <div className="inner-page">
      <div className="inner-page-header">
        <div>
          <p className="eyebrow">Skills</p>
          <h1>A versatile technical toolkit.</h1>
          <p className="inner-page-subtitle">Core technologies, systems knowledge, and practical tools used across development and support work.</p>
        </div>
      </div>

      {!isSupabaseConfigured ? (
        <EmptyContent message="Published skills will appear here after Supabase is configured." />
      ) : skills.isError ? (
        <p className="public-content-error" role="status">Skills could not be loaded. Please try again later.</p>
      ) : skills.isLoading ? (
        <LoadingRows />
      ) : categories.length ? (
        <>
          <div className="filter-pills skills-filter-pills" role="tablist" aria-label="Filter skills by category">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              className={selectedCategory === 'all' ? 'filter-pill is-active' : 'filter-pill'}
              onClick={() => setSelectedCategory('all')}
            >
              All ({allSkills.length})
            </button>
            {categories.map((category) => {
              const count = allSkills.filter((skill) => skill.category_id === category.id).length
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === category.id}
                  className={selectedCategory === category.id ? 'filter-pill is-active' : 'filter-pill'}
                  onClick={() => setSelectedCategory(category.id)}
                >
                  {category.name} ({count})
                </button>
              )
            })}
            {uncategorized.length > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategory === 'other'}
                className={selectedCategory === 'other' ? 'filter-pill is-active' : 'filter-pill'}
                onClick={() => setSelectedCategory('other')}
              >
                Other ({uncategorized.length})
              </button>
            )}
          </div>

          <div className="skills-grid">
            {selectedCategory !== 'other' && visibleCategories.map((category) => {
              const items = allSkills.filter((skill) => skill.category_id === category.id)
              return (
                <article key={category.id}>
                  <div className="skills-card-head">
                    <h2>{category.name}</h2>
                    <span>{items.length}</span>
                  </div>
                  <div>
                    {items.length ? items.map((skill) => (
                      <SkillEntry key={skill.id} skill={skill} />
                    )) : <p className="skill-empty-note">No skills added to this category yet.</p>}
                  </div>
                </article>
              )
            })}
            {(selectedCategory === 'all' || selectedCategory === 'other') && uncategorized.length > 0 && (
              <article>
                <div className="skills-card-head">
                  <h2>Additional Skills</h2>
                  <span>{uncategorized.length}</span>
                </div>
                <div>
                  {uncategorized.map((skill) => (
                    <SkillEntry key={skill.id} skill={skill} />
                  ))}
                </div>
              </article>
            )}
          </div>
        </>
      ) : allSkills.length ? (
        <div className="skills-grid">
          <article>
            <div className="skills-card-head"><h2>Skills</h2><span>{allSkills.length}</span></div>
            {allSkills.map((skill) => <SkillEntry key={skill.id} skill={skill} />)}
          </article>
        </div>
      ) : (
        <EmptyContent message="No published skills yet." />
      )}
    </div>
  )
}

function AboutPage() {
  const profile = useContent('profile-about', isSupabaseConfigured, () => portfolioService.getProfile())
  const education = useContent('education-about', isSupabaseConfigured, () => portfolioService.getEducation())
  const [copiedEmail, setCopiedEmail] = useState(false)

  const copyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email)
      setCopiedEmail(true)
      window.setTimeout(() => setCopiedEmail(false), 2000)
    } catch {
      setCopiedEmail(false)
    }
  }

  const owner = profile.data

  return (
    <div className="inner-page">
      <div className="inner-page-header">
        <div>
          <p className="eyebrow">About</p>
          <h1>Technology with purpose and practical impact.</h1>
        </div>
      </div>

      {!isSupabaseConfigured ? (
        <EmptyContent message="Published biography and education will appear here after Supabase is configured." />
      ) : profile.isLoading ? (
        <LoadingRows />
      ) : (
        <div className="about-grid">
          <article className="about-bio-card">
            <div className="about-profile-strip">
              <div className="about-avatar">
                {owner?.profile_image_url
                  ? <img src={owner.profile_image_url} alt={owner.full_name} />
                  : <span>{(owner?.full_name || 'CO').split(' ').map((part) => part[0]).slice(0, 2).join('')}</span>}
              </div>
              <div>
                <h2>{owner?.full_name || 'Clinton Ochieng'}</h2>
                <p className="about-role">{owner?.professional_title || 'ICT Support & Software Development'}</p>
                <div className="about-meta-pills">
                  {owner?.availability_status && <span className="availability-inline"><span />{owner.availability_status}</span>}
                  {owner?.location && <span className="meta-pill"><MapPin size={13} /> {owner.location}</span>}
                  {owner?.email && (
                    <button type="button" className="meta-pill meta-pill-action" onClick={() => void copyEmail(owner.email!)}>
                      {copiedEmail ? <><Check size={13} /> Email copied</> : <><Mail size={13} /> {owner.email}</>}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="about-biography">
              <p>{owner?.biography || owner?.introduction || 'The published professional biography will appear here.'}</p>
            </div>

            <div className="hero-actions">
              <ResumeButton className="button button-primary" />
              <Link className="button button-secondary" to="/projects"><FolderKanban size={16} /> View projects</Link>
              <Link className="button button-ghost" to="/contact">Contact me <ArrowRight size={16} /></Link>
            </div>
            <SocialLinks />
          </article>

          <aside className="about-education-aside">
            <p className="eyebrow">Education</p>
            {education.isLoading ? (
              <LoadingRows compact />
            ) : education.data?.length ? (
              <div className="education-list">
                {education.data.map((item) => (
                  <article className="education-card" key={item.id}>
                    <p className="timeline-date">
                      <CalendarDays size={13} />
                      {formatDate(item.start_date)} – {item.is_current ? 'Present' : formatDate(item.end_date)}
                      {item.is_current && <span className="current-pill">Current</span>}
                    </p>
                    <h3>{item.qualification}</h3>
                    <p className="education-institution">{item.institution}{item.location ? ` · ${item.location}` : ''}</p>
                    {item.field_of_study && <p className="education-field">{item.field_of_study}</p>}
                    {item.description && <p className="education-desc">{item.description}</p>}
                  </article>
                ))}
              </div>
            ) : (
              <EmptyContent message="No published education yet." />
            )}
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
      <div className="inner-page-header">
        <div>
          <p className="eyebrow">Credentials</p>
          <h1>Certifications and achievements.</h1>
          <p className="inner-page-subtitle">Verified technical credentials, academic milestones, and community recognition.</p>
        </div>
      </div>

      {!isSupabaseConfigured ? (
        <EmptyContent message="Published credentials will appear here after Supabase is configured." />
      ) : (
        <>
          {certifications.isLoading ? (
            <LoadingRows />
          ) : certifications.data?.length ? (
            <div className="credential-grid">
              {certifications.data.map((item) => (
                <article key={item.id}>
                  <AwardMark kind="certification" />
                  <h3>{item.title}</h3>
                  <p>{item.issuing_organization}</p>
                  {item.issue_date && (
                    <p className="timeline-date">
                      Issued {formatDate(item.issue_date)}
                      {item.expiration_date ? ` · Expires ${formatDate(item.expiration_date)}` : ''}
                    </p>
                  )}
                  {item.credential_id && <p className="credential-id">ID: <code>{item.credential_id}</code></p>}
                  <div className="credential-links">
                    {item.credential_url && <a className="text-link" href={item.credential_url} target="_blank" rel="noreferrer">Verify credential <ExternalLink size={14} /></a>}
                    {item.file_url && <a className="text-link" href={item.file_url} target="_blank" rel="noreferrer">Preview <ExternalLink size={14} /></a>}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyContent message="No published certifications yet." />
          )}

          {achievements.data && achievements.data.length > 0 && (
            <div className="credentials-achievements">
              <p className="eyebrow">Achievements</p>
              <div className="credential-grid">
                {achievements.data.map((item) => (
                  <article key={item.id}>
                    <AwardMark kind="achievement" />
                    <h3>{item.title}</h3>
                    {item.organization && <p>{item.organization}</p>}
                    {item.achievement_date && <p className="timeline-date">{formatDate(item.achievement_date)}</p>}
                    {item.description && <p>{item.description}</p>}
                    {item.file_url && <a className="text-link" href={item.file_url} target="_blank" rel="noreferrer">View attachment <ExternalLink size={14} /></a>}
                  </article>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function ContactPage() {
  const profile = useContent('profile', isSupabaseConfigured, () => portfolioService.getProfile())
  const settings = useContent('site-settings', isSupabaseConfigured, () => portfolioService.getSiteSettings())
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<ContactErrors>({})
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [copiedEmail, setCopiedEmail] = useState(false)
  const [values, setValues] = useState<ContactValues>({ full_name: '', email: '', subject: '', message: '' })

  const publicEmail = profile.data?.email || settings.data?.contact_email || 'hello@clintonochieng.com'

  const updateField = (key: keyof ContactValues, value: string) => {
    setValues((current) => ({ ...current, [key]: value }))
    if (fieldErrors[key]) {
      setFieldErrors((current) => {
        const next = { ...current }
        delete next[key]
        return next
      })
    }
    if (formError) setFormError('')
    if (success) setSuccess(false)
  }

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(publicEmail)
      setCopiedEmail(true)
      window.setTimeout(() => setCopiedEmail(false), 2000)
    } catch {
      setCopiedEmail(false)
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setFormError('')
    setFieldErrors({})
    setSuccess(false)

    const parsed = contactSchema.safeParse(values)
    if (!parsed.success) {
      const nextErrors: ContactErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof ContactValues | undefined
        if (key && !nextErrors[key]) nextErrors[key] = issue.message
      }
      setFieldErrors(nextErrors)
      setFormError('Please review the highlighted fields below.')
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
      <div className="contact-info-column">
        <p className="eyebrow">Contact</p>
        <h1>Let&apos;s build something useful.</h1>
        <p className="contact-lead">Send a message about a project, technical role, ICT support engagement, or collaboration.</p>

        <div className="contact-details-card">
          <div className="contact-detail-row">
            <span className="contact-detail-icon"><Mail size={16} /></span>
            <div>
              <small>Direct email</small>
              <a href={`mailto:${publicEmail}`}>{publicEmail}</a>
            </div>
            <button type="button" className="copy-chip" onClick={() => void copyEmail()} aria-label="Copy email address">
              {copiedEmail ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
            </button>
          </div>

          <div className="contact-detail-row">
            <span className="contact-detail-icon"><MapPin size={16} /></span>
            <div>
              <small>Location</small>
              <strong>{profile.data?.location || 'Kenya'}</strong>
            </div>
          </div>

          <div className="contact-detail-row">
            <span className="contact-detail-icon"><Sparkles size={16} /></span>
            <div>
              <small>Availability</small>
              <strong>{profile.data?.availability_status || 'Available for opportunities'}</strong>
            </div>
          </div>
        </div>

        <SocialLinks />
      </div>

      <form className="contact-form" onSubmit={submit} noValidate>
        <div className="form-row">
          <label>
            <span>Full name <b>*</b></span>
            <input
              value={values.full_name}
              onChange={(event) => updateField('full_name', event.target.value)}
              placeholder="Jane Doe"
              autoComplete="name"
              aria-invalid={Boolean(fieldErrors.full_name)}
              required
            />
            {fieldErrors.full_name && <span className="field-error">{fieldErrors.full_name}</span>}
          </label>
          <label>
            <span>Email address <b>*</b></span>
            <input
              type="email"
              value={values.email}
              onChange={(event) => updateField('email', event.target.value)}
              placeholder="jane@company.com"
              autoComplete="email"
              aria-invalid={Boolean(fieldErrors.email)}
              required
            />
            {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
          </label>
        </div>

        <label>
          <span>Subject <small className="optional-label">(optional)</small></span>
          <input
            value={values.subject}
            onChange={(event) => updateField('subject', event.target.value)}
            placeholder="Project inquiry, role, or consultation"
            aria-invalid={Boolean(fieldErrors.subject)}
          />
          {fieldErrors.subject && <span className="field-error">{fieldErrors.subject}</span>}
        </label>

        <label>
          <div className="label-between">
            <span>Message <b>*</b></span>
            <small className="char-count">{values.message.length} / 5000</small>
          </div>
          <textarea
            rows={7}
            value={values.message}
            onChange={(event) => updateField('message', event.target.value)}
            placeholder="Tell me about your project, timeline, or how I can help..."
            aria-invalid={Boolean(fieldErrors.message)}
            required
          />
          {fieldErrors.message && <span className="field-error">{fieldErrors.message}</span>}
        </label>

        {!isSupabaseConfigured && (
          <p className="setup-inline-notice" role="status">
            Supabase is not configured in this local environment, so message submission is disabled.
          </p>
        )}
        {formError && <p className="form-error" role="alert">{formError}</p>}
        {success && <p className="form-success" role="status"><Check size={16} /> Your message has been sent successfully. I&apos;ll get back to you soon.</p>}

        <button className="button button-primary" type="submit" disabled={submitting || !isSupabaseConfigured}>
          {submitting ? 'Sending...' : 'Send message'} <ArrowRight size={16} />
        </button>
      </form>
    </div>
  )
}

export function PublicPage() {
  const { pathname } = useLocation()
  if (pathname === '/') return <HomePage />
  if (pathname === '/about') return <AboutPage />
  if (pathname === '/projects') return <ProjectsPage />
  if (pathname === '/services') return <ServicesPage />
  if (pathname === '/experience') return <ExperiencePage />
  if (pathname === '/skills') return <SkillsPage />
  if (pathname === '/certifications') return <CertificationsPage />
  if (pathname === '/contact') return <ContactPage />
  return <ProjectDetailPage />
}
