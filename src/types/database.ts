export type PublishStatus = 'draft' | 'published' | 'archived'
export type ProjectPreviewType = 'iframe' | 'external_link' | 'disabled'
export type ExperienceType = 'work' | 'technical' | 'leadership' | 'volunteering' | 'community' | 'other'
export type SkillProficiencyLevel = 'learning' | 'working' | 'advanced'

export interface Profile {
  id: string
  full_name: string
  professional_title: string
  biography: string | null
  introduction: string | null
  profile_image_url: string | null
  location: string | null
  email: string | null
  phone: string | null
  availability_status: string
  updated_at: string
}

export interface Project {
  id: string
  title: string
  slug: string
  short_description: string | null
  full_description: string | null
  problem_statement: string | null
  proposed_solution: string | null
  key_features: string[]
  my_role: string | null
  development_challenges: string | null
  technical_decisions: string | null
  project_outcomes: string | null
  category: string | null
  main_image_url: string | null
  technologies: string[]
  github_url: string | null
  live_url: string | null
  preview_enabled: boolean
  preview_url: string | null
  preview_type: ProjectPreviewType
  preview_height: number
  preview_interaction_enabled: boolean
  preview_fallback_image: string | null
  preview_loading_message: string | null
  preview_external_link: string | null
  is_featured: boolean
  display_order: number
  status: PublishStatus
  created_at: string
  updated_at: string
}

export interface ProjectImage {
  id: string
  project_id: string
  image_url: string
  alt_text: string | null
  display_order: number
}

export interface Experience {
  id: string
  organization: string
  position: string
  experience_type: ExperienceType
  location: string | null
  start_date: string | null
  end_date: string | null
  is_current: boolean
  responsibilities: string[]
  achievements: string[]
  display_order: number
  status: PublishStatus
}

export interface SkillCategory {
  id: string
  name: string
  display_order: number
  status: PublishStatus
}

export interface Skill {
  id: string
  category_id: string | null
  name: string
  description: string | null
  proficiency_level: SkillProficiencyLevel | null
  is_featured: boolean
  display_order: number
  status: PublishStatus
}

export interface Education {
  id: string
  institution: string
  qualification: string
  field_of_study: string | null
  location: string | null
  start_date: string | null
  end_date: string | null
  is_current: boolean
  description: string | null
  display_order: number
  status: PublishStatus
}

export interface Certification {
  id: string
  title: string
  issuing_organization: string
  issue_date: string | null
  expiration_date: string | null
  credential_id: string | null
  credential_url: string | null
  file_url: string | null
  is_featured: boolean
  display_order: number
  status: PublishStatus
}

export interface Achievement {
  id: string
  title: string
  description: string | null
  organization: string | null
  achievement_date: string | null
  file_url: string | null
  is_featured: boolean
  display_order: number
  status: PublishStatus
}

export interface Referee {
  id: string
  full_name: string
  professional_title: string | null
  organization: string | null
  relationship: string | null
  email: string | null
  phone: string | null
  display_order: number
  status: PublishStatus
  created_at: string
  updated_at: string
}

export interface PortfolioService {
  id: string
  title: string
  short_description: string
  full_description: string | null
  display_order: number
  status: PublishStatus
  created_at: string
  updated_at: string
}

export interface Testimonial {
  id: string
  full_name: string
  professional_title: string | null
  organization: string | null
  quote: string
  profile_image_url: string | null
  display_order: number
  status: PublishStatus
  created_at: string
  updated_at: string
}

export interface SocialLink {
  id: string
  platform: string
  url: string
  is_visible: boolean
  display_order: number
}

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue }

export type PortfolioTable =
  | 'app_admins'
  | 'profiles'
  | 'site_settings'
  | 'homepage_sections'
  | 'projects'
  | 'project_images'
  | 'experiences'
  | 'skill_categories'
  | 'skills'
  | 'services'
  | 'testimonials'
  | 'education'
  | 'certifications'
  | 'achievements'
  | 'referees'
  | 'social_links'
  | 'contact_messages'
  | 'media_assets'
  | 'admin_activity_logs'
  | 'visitor_events'
  | 'content_revisions'
  | 'resume_versions'

export interface SiteSettings {
  id: string
  website_name: string
  website_logo_url: string | null
  primary_color: string | null
  contact_email: string | null
  footer_content: string | null
  copyright_text: string | null
  default_meta_title: string | null
  default_meta_description: string | null
  default_og_image_url: string | null
  created_at: string
  updated_at: string
}

export interface HomepageSection {
  id: string
  section_key: string
  title: string | null
  subtitle: string | null
  content: JsonValue
  is_visible: boolean
  display_order: number
  status: PublishStatus
  created_at: string
  updated_at: string
}

export interface ContactMessage {
  id: string
  full_name: string
  email: string
  subject: string | null
  message: string
  is_read: boolean
  is_archived: boolean
  created_at: string
  updated_at: string
}

export interface MediaAsset {
  id: string
  file_name: string
  storage_path: string
  bucket_name: string
  mime_type: string | null
  file_size: number | null
  alt_text: string | null
  created_at: string
  updated_at: string
}

export interface AdminActivityLog {
  id: string
  admin_user_id: string | null
  action: string
  entity_type: string | null
  entity_id: string | null
  metadata: JsonValue
  created_at: string
}

export interface ContentRevision {
  id: string
  table_name: string
  record_id: string
  revision_data: JsonValue
  created_by: string | null
  created_at: string
}

export interface AnalyticsDailyRow {
  date: string
  page_views: number
  project_views: number
  contact_conversions: number
}

export interface AnalyticsBreakdown {
  path?: string
  slug?: string
  source?: string
  views?: number
  visits?: number
}

export interface AnalyticsSummary {
  days: number
  totals: {
    page_views: number
    project_views: number
    contact_conversions: number
  }
  daily: AnalyticsDailyRow[]
  pages: AnalyticsBreakdown[]
  projects: AnalyticsBreakdown[]
  referrals: AnalyticsBreakdown[]
}

export interface VisitorEvent {
  id: string
  event_type: string
  page_path: string | null
  project_slug: string | null
  referral_source: string | null
  session_key: string | null
  created_at: string
}

export interface ResumeVersion {
  id: string
  file_name: string
  storage_path: string
  file_size: number | null
  is_published: boolean
  is_visible: boolean
  created_at: string
  updated_at: string
}

export interface AppAdmin {
  user_id: string
  role: 'owner' | 'admin'
  created_at: string
}

export interface ProjectImageRow extends ProjectImage {
  created_at: string
}

export interface SkillCategoryRow extends SkillCategory {
  created_at: string
  updated_at: string
}

export interface SkillRow extends Skill {
  created_at: string
  updated_at: string
}

export interface ExperienceRow extends Experience {
  created_at: string
  updated_at: string
}

export interface EducationRow extends Education {
  created_at: string
  updated_at: string
}

export interface CertificationRow extends Certification {
  created_at: string
  updated_at: string
}

export interface AchievementRow extends Achievement {
  created_at: string
  updated_at: string
}

export interface SocialLinkRow extends SocialLink {
  created_at: string
  updated_at: string
}

export interface ProjectRow extends Project {}
export interface ProfileRow extends Profile {
  created_at: string
}

type JsonRecord<T extends object> = T & Record<string, JsonValue | undefined>
type GenericTable<Row extends object> = {
  Row: JsonRecord<Row>
  Insert: Record<string, JsonValue | undefined>
  Update: Record<string, JsonValue | undefined>
  Relationships: []
}

type TableRows = {
  app_admins: AppAdmin
  profiles: ProfileRow
  site_settings: SiteSettings
  homepage_sections: HomepageSection
  projects: ProjectRow
  project_images: ProjectImageRow
  experiences: ExperienceRow
  skill_categories: SkillCategoryRow
  skills: SkillRow
  services: PortfolioService
  testimonials: Testimonial
  education: EducationRow
  certifications: CertificationRow
  achievements: AchievementRow
  referees: Referee
  social_links: SocialLinkRow
  contact_messages: ContactMessage
  media_assets: MediaAsset
  admin_activity_logs: AdminActivityLog
  visitor_events: VisitorEvent
  content_revisions: ContentRevision
  resume_versions: ResumeVersion
}

export type Database = {
  public: {
    Tables: { [Table in PortfolioTable]: GenericTable<TableRows[Table]> }
    Views: Record<string, never>
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean }
      publish_resume: { Args: { version_id: string; should_publish: boolean }; Returns: undefined }
      admin_analytics: { Args: { days?: number }; Returns: JsonValue }
      restore_content_revision: { Args: { revision_id: string }; Returns: undefined }
      reorder_project_images: { Args: { p_project_id: string; p_image_ids: string[] }; Returns: undefined }
    }
    Enums: { publish_status: PublishStatus }
    CompositeTypes: Record<string, never>
  }
}
