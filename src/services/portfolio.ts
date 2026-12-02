import { supabase } from '../lib/supabase'
import type {
  Achievement,
  Certification,
  Education,
  Experience,
  Profile,
  Project,
  ProjectImage,
  PortfolioService,
  Referee,
  ResumeVersion,
  HomepageSection,
  SiteSettings,
  Skill,
  SkillCategory,
  SocialLink,
  Testimonial,
} from '../types/database'

function client() {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

export const portfolioService = {
  async getProfile(): Promise<Profile | null> {
    const { data, error } = await client()
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(1)
      .maybeSingle()
    if (error) throw error
    return data as Profile | null
  },

  async getSiteSettings(): Promise<SiteSettings | null> {
    const { data, error } = await client()
      .from('site_settings')
      .select('*')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(1)
      .maybeSingle()
    if (error) throw error
    return data as SiteSettings | null
  },

  async getHomepageSections(): Promise<HomepageSection[]> {
    const { data, error } = await client()
      .from('homepage_sections')
      .select('*')
      .eq('status', 'published')
      .order('display_order')
    if (error) throw error
    return (data ?? []) as HomepageSection[]
  },

  async getSocialLinks(): Promise<SocialLink[]> {
    const { data, error } = await client()
      .from('social_links')
      .select('*')
      .eq('is_visible', true)
      .order('display_order')
    if (error) throw error
    return (data ?? []) as SocialLink[]
  },

  async getProjects(featuredOnly = false): Promise<Project[]> {
    let query = client()
      .from('projects')
      .select('*')
      .eq('status', 'published')
      .order('is_featured', { ascending: false })
      .order('display_order')
    if (featuredOnly) query = query.eq('is_featured', true)
    const { data, error } = await query
    if (error) throw error
    return (data ?? []) as Project[]
  },

  async getProjectBySlug(slug: string): Promise<{ project: Project; images: ProjectImage[] } | null> {
    const { data: project, error } = await client()
      .from('projects')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle()
    if (error) throw error
    if (!project) return null

    const { data: images, error: imagesError } = await client()
      .from('project_images')
      .select('*')
      .eq('project_id', project.id)
      .order('display_order')
    if (imagesError) throw imagesError

    return { project: project as Project, images: (images ?? []) as ProjectImage[] }
  },

  async getExperiences(): Promise<Experience[]> {
    const { data, error } = await client()
      .from('experiences')
      .select('*')
      .eq('status', 'published')
      .order('display_order')
    if (error) throw error
    return (data ?? []) as Experience[]
  },

  async getServices(): Promise<PortfolioService[]> {
    const { data, error } = await client()
      .from('services')
      .select('*')
      .eq('status', 'published')
      .order('display_order')
      .order('created_at')
    if (error) throw error
    return (data ?? []) as PortfolioService[]
  },

  async getTestimonials(): Promise<Testimonial[]> {
    const { data, error } = await client()
      .from('testimonials')
      .select('*')
      .eq('status', 'published')
      .order('display_order')
      .order('created_at')
    if (error) throw error
    return (data ?? []) as Testimonial[]
  },

  async getSkills(): Promise<{ categories: SkillCategory[]; skills: Skill[] }> {
    const [categoriesResult, skillsResult] = await Promise.all([
      client().from('skill_categories').select('*').eq('status', 'published').order('display_order'),
      client().from('skills').select('*').eq('status', 'published').order('display_order'),
    ])
    if (categoriesResult.error) throw categoriesResult.error
    if (skillsResult.error) throw skillsResult.error
    return {
      categories: (categoriesResult.data ?? []) as SkillCategory[],
      skills: (skillsResult.data ?? []) as Skill[],
    }
  },

  async getEducation(): Promise<Education[]> {
    const { data, error } = await client()
      .from('education')
      .select('*')
      .eq('status', 'published')
      .order('display_order')
    if (error) throw error
    return (data ?? []) as Education[]
  },

  async getCertifications(): Promise<Certification[]> {
    const { data, error } = await client()
      .from('certifications')
      .select('*')
      .eq('status', 'published')
      .order('is_featured', { ascending: false })
      .order('display_order')
    if (error) throw error
    return (data ?? []) as Certification[]
  },

  async getAchievements(): Promise<Achievement[]> {
    const { data, error } = await client()
      .from('achievements')
      .select('*')
      .eq('status', 'published')
      .order('is_featured', { ascending: false })
      .order('display_order')
    if (error) throw error
    return (data ?? []) as Achievement[]
  },

  async getReferees(): Promise<Referee[]> {
    const { data, error } = await client()
      .from('referees')
      .select('*')
      .eq('status', 'published')
      .order('display_order')
      .order('created_at')
    if (error) throw error
    return (data ?? []) as Referee[]
  },

  async getResume(): Promise<ResumeVersion | null> {
    const { data, error } = await client()
      .from('resume_versions')
      .select('*')
      .eq('is_published', true)
      .eq('is_visible', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (error) throw error
    return (data as ResumeVersion | null)
  },

  async getGeneratedResumeContent() {
    const [profile, experience, education, skills, certifications, referees] = await Promise.all([
      this.getProfile(),
      this.getExperiences(),
      this.getEducation(),
      this.getSkills(),
      this.getCertifications(),
      this.getReferees(),
    ])
    return { profile, experience, education, skills, certifications, referees }
  },

  async submitMessage(input: { full_name: string; email: string; subject?: string; message: string }) {
    const { error } = await client().from('contact_messages').insert({
      full_name: input.full_name.trim(),
      email: input.email.trim(),
      subject: input.subject?.trim() || null,
      message: input.message.trim(),
    })
    if (error) throw error
  },

  async recordVisit(pagePath: string) {
    return this.recordEvent('page_view', pagePath)
  },

  async recordEvent(
    eventType: 'page_view' | 'project_view' | 'contact_conversion',
    pagePath: string,
    projectSlug?: string,
    referralSource?: string | null,
  ) {
    if (!supabase) return
    const { error } = await supabase.from('visitor_events').insert({
      event_type: eventType,
      page_path: pagePath,
      project_slug: projectSlug ?? null,
      referral_source: referralSource ?? null,
      session_key: getAnonymousSessionKey(),
    })
    if (error) throw error
  },
}

let anonymousSessionKey: string | null = null

function getAnonymousSessionKey() {
  anonymousSessionKey ??= crypto.randomUUID()
  return anonymousSessionKey
}
