export type PublishStatus = 'draft' | 'published' | 'archived'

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
  category: string | null
  main_image_url: string | null
  technologies: string[]
  github_url: string | null
  live_url: string | null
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

export interface SocialLink {
  id: string
  platform: string
  url: string
  is_visible: boolean
  display_order: number
}

export interface ResumeVersion {
  id: string
  file_name: string
  storage_path: string
  file_size: number | null
  is_published: boolean
  is_visible: boolean
}
