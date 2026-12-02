import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  Archive, ArrowDown, ArrowUp, Check, Edit3, Eye, ExternalLink, FileText, History, ImagePlus, LoaderCircle, Plus, Search, Trash2, Upload, X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../../app/components/ConfirmDialog'
import { ProjectPreviewFrame } from '../../app/components/ProjectPreviewFrame'
import { compressImage } from '../../lib/compressImage'
import { getTrustedPreviewUrl } from '../../lib/projectPreview'
import { getPublicStorageUrl, isSupabaseConfigured } from '../../lib/supabase'
import { adminService, type AdminRecord, type AdminTable, type AdminValue } from '../../services/admin'
import type { ProjectPreviewType } from '../../types/database'

type FieldKind = 'text' | 'textarea' | 'url' | 'email' | 'image' | 'file' | 'number' | 'date' | 'list' | 'status' | 'boolean' | 'json' | 'select' | 'section'
type ImageBucket = 'profile-media' | 'project-media'
type FileBucket = 'certificates'
type FieldDefinition = {
  key: string
  label: string
  kind?: FieldKind
  required?: boolean
  defaultValue?: string | boolean
  description?: string
  options?: { label: string; value: string }[]
  imageBucket?: ImageBucket
  fileBucket?: FileBucket
}
type ModuleDefinition = { title: string; table: AdminTable; fields: FieldDefinition[] }

const statusField: FieldDefinition = {
  key: 'status', label: 'Publishing status', kind: 'status', required: true,
}

const modules: Record<string, ModuleDefinition> = {
  projects: {
    title: 'Projects', table: 'projects', fields: [
      { key: 'title', label: 'Title', required: true },
      { key: 'slug', label: 'URL slug', required: true },
      { key: 'short_description', label: 'Short description', kind: 'textarea' },
      { key: 'full_description', label: 'Full description', kind: 'textarea' },
      {
        key: 'case_study_details',
        label: 'Structured Case Study',
        kind: 'section',
        description: 'Optional sections appear on the public project page only when filled in. Enter verified information; leave unknown outcomes blank.',
      },
      { key: 'problem_statement', label: 'Problem statement', kind: 'textarea' },
      { key: 'proposed_solution', label: 'Proposed solution', kind: 'textarea' },
      { key: 'key_features', label: 'Key features (one per line)', kind: 'list' },
      { key: 'my_role', label: 'My role and contribution', kind: 'textarea' },
      { key: 'development_challenges', label: 'Development challenges', kind: 'textarea' },
      { key: 'technical_decisions', label: 'Technical decisions', kind: 'textarea' },
      { key: 'project_outcomes', label: 'Project outcomes', kind: 'textarea' },
      { key: 'category', label: 'Category' },
      { key: 'main_image_url', label: 'Main project photo', kind: 'image', imageBucket: 'project-media' },
      { key: 'technologies', label: 'Technologies (one per line)', kind: 'list' },
      { key: 'github_url', label: 'GitHub URL', kind: 'url' },
      { key: 'live_url', label: 'Live URL', kind: 'url' },
      {
        key: 'preview_settings',
        label: 'Live Preview Configuration',
        kind: 'section',
        description: 'Use a public HTTPS demo, not an authenticated dashboard. Embedding is sandboxed and may be blocked by the application host.',
      },
      { key: 'preview_enabled', label: 'Enable project preview', kind: 'boolean', defaultValue: false },
      {
        key: 'preview_type',
        label: 'Preview type',
        kind: 'select',
        defaultValue: 'iframe',
        options: [
          { label: 'Embedded application (iframe)', value: 'iframe' },
          { label: 'External link only', value: 'external_link' },
          { label: 'Disabled', value: 'disabled' },
        ],
      },
      { key: 'preview_url', label: 'Embedded application URL', kind: 'url' },
      { key: 'preview_external_link', label: 'View full project URL', kind: 'url' },
      { key: 'preview_height', label: 'Preview height (280–900 px)', kind: 'number', defaultValue: '520' },
      { key: 'preview_interaction_enabled', label: 'Allow interaction in preview', kind: 'boolean', defaultValue: true },
      { key: 'preview_fallback_image', label: 'Fallback image', kind: 'image', imageBucket: 'project-media' },
      { key: 'preview_loading_message', label: 'Loading message', defaultValue: 'Loading project preview...' },
      { key: 'is_featured', label: 'Featured project', kind: 'boolean' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  experience: {
    title: 'Experience', table: 'experiences', fields: [
      { key: 'organization', label: 'Organization', required: true },
      { key: 'position', label: 'Position', required: true },
      {
        key: 'experience_type',
        label: 'Experience type',
        kind: 'select',
        required: true,
        defaultValue: 'other',
        description: 'Existing records stay unclassified as Other until you assign a verified category.',
        options: [
          { label: 'Work experience', value: 'work' },
          { label: 'Technical experience', value: 'technical' },
          { label: 'Leadership', value: 'leadership' },
          { label: 'Volunteering', value: 'volunteering' },
          { label: 'Community experience', value: 'community' },
          { label: 'Other / unclassified', value: 'other' },
        ],
      },
      { key: 'location', label: 'Location' },
      { key: 'start_date', label: 'Start date', kind: 'date' },
      { key: 'end_date', label: 'End date', kind: 'date' },
      { key: 'is_current', label: 'Current position', kind: 'boolean' },
      { key: 'responsibilities', label: 'Responsibilities (one per line)', kind: 'list' },
      { key: 'achievements', label: 'Achievements (one per line)', kind: 'list' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  skills: {
    title: 'Skills', table: 'skills', fields: [
      { key: 'name', label: 'Skill name', required: true },
      { key: 'category_id', label: 'Category', kind: 'select' },
      { key: 'description', label: 'Description', kind: 'textarea' },
      {
        key: 'proficiency_level',
        label: 'Proficiency level (optional)',
        kind: 'select',
        defaultValue: '',
        options: [
          { label: 'Not specified', value: '' },
          { label: 'Learning', value: 'learning' },
          { label: 'Working knowledge', value: 'working' },
          { label: 'Advanced', value: 'advanced' },
        ],
      },
      { key: 'is_featured', label: 'Featured skill', kind: 'boolean' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  education: {
    title: 'Education', table: 'education', fields: [
      { key: 'institution', label: 'Institution', required: true },
      { key: 'qualification', label: 'Qualification', required: true },
      { key: 'field_of_study', label: 'Field of study' },
      { key: 'location', label: 'Location' },
      { key: 'start_date', label: 'Start date', kind: 'date' },
      { key: 'end_date', label: 'End date', kind: 'date' },
      { key: 'is_current', label: 'Currently studying', kind: 'boolean' },
      { key: 'description', label: 'Description', kind: 'textarea' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  certifications: {
    title: 'Certifications', table: 'certifications', fields: [
      { key: 'title', label: 'Certificate title', required: true },
      { key: 'issuing_organization', label: 'Issuing organization', required: true },
      { key: 'issue_date', label: 'Issue date', kind: 'date' },
      { key: 'expiration_date', label: 'Expiration date', kind: 'date' },
      { key: 'credential_id', label: 'Credential ID' },
      { key: 'credential_url', label: 'Verification URL', kind: 'url' },
      { key: 'file_url', label: 'Certificate file', kind: 'file', fileBucket: 'certificates' },
      { key: 'is_featured', label: 'Featured certificate', kind: 'boolean' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  achievements: {
    title: 'Achievements', table: 'achievements', fields: [
      { key: 'title', label: 'Title', required: true },
      { key: 'description', label: 'Description', kind: 'textarea' },
      { key: 'organization', label: 'Organization' },
      { key: 'achievement_date', label: 'Date', kind: 'date' },
      { key: 'file_url', label: 'Supporting file', kind: 'file', fileBucket: 'certificates' },
      { key: 'is_featured', label: 'Featured achievement', kind: 'boolean' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  services: {
    title: 'Services', table: 'services', fields: [
      { key: 'title', label: 'Service name', required: true },
      { key: 'short_description', label: 'Short description', kind: 'textarea', required: true },
      { key: 'full_description', label: 'Full description', kind: 'textarea' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  testimonials: {
    title: 'Testimonials', table: 'testimonials', fields: [
      { key: 'full_name', label: "Person's name", required: true },
      { key: 'professional_title', label: 'Position' },
      { key: 'organization', label: 'Organization' },
      {
        key: 'quote',
        label: 'Testimonial',
        kind: 'textarea',
        required: true,
        description: 'Publish only a genuine testimonial that the person has authorized.',
      },
      { key: 'profile_image_url', label: 'Profile photo (optional)', kind: 'image', imageBucket: 'profile-media' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  referees: {
    title: 'Referees', table: 'referees', fields: [
      { key: 'full_name', label: 'Full name', required: true },
      { key: 'professional_title', label: 'Professional title' },
      { key: 'organization', label: 'Organization' },
      { key: 'relationship', label: 'Relationship' },
      { key: 'email', label: 'Email', kind: 'email' },
      { key: 'phone', label: 'Phone' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  homepage: {
    title: 'Homepage sections', table: 'homepage_sections', fields: [
      {
        key: 'section_key',
        label: 'Section key',
        required: true,
        description: 'Common keys: hero, capabilities, featured-projects, experience, skills, services, testimonials, recognition, home-cta.',
      },
      { key: 'title', label: 'Title' },
      { key: 'subtitle', label: 'Subtitle' },
      {
        key: 'content',
        label: 'Content (JSON)',
        kind: 'json',
        description: 'Capabilities use items with title, description and icon (network, development, data, training). The home-cta supports eyebrow, primary_label and secondary_label.',
      },
      { key: 'is_visible', label: 'Visible on homepage', kind: 'boolean' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  'social-links': {
    title: 'Social links', table: 'social_links', fields: [
      {
        key: 'platform',
        label: 'Platform',
        kind: 'select',
        required: true,
        options: [
          { label: 'Facebook', value: 'Facebook' },
          { label: 'Instagram', value: 'Instagram' },
          { label: 'LinkedIn', value: 'LinkedIn' },
          { label: 'GitHub', value: 'GitHub' },
          { label: 'YouTube', value: 'YouTube' },
          { label: 'X (Twitter)', value: 'X (Twitter)' },
          { label: 'TikTok', value: 'TikTok' },
          { label: 'WhatsApp', value: 'WhatsApp' },
          { label: 'Telegram', value: 'Telegram' },
          { label: 'Behance', value: 'Behance' },
          { label: 'Dribbble', value: 'Dribbble' },
          { label: 'Medium', value: 'Medium' },
          { label: 'Dev.to', value: 'Dev.to' },
          { label: 'Stack Overflow', value: 'Stack Overflow' },
          { label: 'Reddit', value: 'Reddit' },
          { label: 'Pinterest', value: 'Pinterest' },
          { label: 'Website / Blog', value: 'Website / Blog' },
          { label: 'Email', value: 'Email' },
          { label: 'Other', value: 'Other' },
        ],
      },
      { key: 'url', label: 'URL', kind: 'url', required: true },
      { key: 'is_visible', label: 'Visible on site', kind: 'boolean' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
    ],
  },
  settings: {
    title: 'Site settings', table: 'site_settings', fields: [
      { key: 'website_name', label: 'Website name', required: true },
      { key: 'website_logo_url', label: 'Website logo', kind: 'image', imageBucket: 'profile-media' },
      { key: 'primary_color', label: 'Primary color' },
      { key: 'contact_email', label: 'Contact email' },
      { key: 'footer_content', label: 'Footer content', kind: 'textarea' },
      { key: 'copyright_text', label: 'Copyright text' },
      { key: 'default_meta_title', label: 'Default SEO title' },
      { key: 'default_meta_description', label: 'Default SEO description', kind: 'textarea' },
      { key: 'default_og_image_url', label: 'Default social preview image', kind: 'image', imageBucket: 'profile-media' },
    ],
  },
  seo: {
    title: 'SEO defaults', table: 'site_settings', fields: [
      { key: 'default_meta_title', label: 'Website title' },
      { key: 'default_meta_description', label: 'Meta description', kind: 'textarea' },
      { key: 'default_og_image_url', label: 'Social preview image', kind: 'image', imageBucket: 'profile-media' },
    ],
  },
}

function displayValue(value: AdminValue) {
  if (value === null || value === undefined || value === '') return '—'
  if (Array.isArray(value)) return value.join(', ')
  if (typeof value === 'object') return JSON.stringify(value)
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  return String(value)
}

function createFormValues(record: AdminRecord | undefined, fields: FieldDefinition[]) {
  return Object.fromEntries(fields.map((field) => {
    const value = record?.[field.key]
    if (field.kind === 'section') return [field.key, '']
    if (field.kind === 'list') return [field.key, Array.isArray(value) ? value.join('\n') : '']
    if (field.kind === 'json') return [field.key, value ? JSON.stringify(value, null, 2) : '{}']
    if (field.kind === 'boolean') return [field.key, Boolean(value ?? field.defaultValue)]
    if (field.kind === 'status') return [field.key, String(value ?? field.defaultValue ?? 'draft')]
    return [field.key, value === null || value === undefined ? String(field.defaultValue ?? '') : String(value)]
  }))
}

function parseFormValues(values: Record<string, string | boolean>, fields: FieldDefinition[]): Partial<AdminRecord> {
  const parsed: Record<string, AdminValue> = {}
  for (const field of fields) {
    if (field.kind === 'section') continue
    const value = values[field.key]
    if (field.kind === 'boolean') {
      parsed[field.key] = Boolean(value)
    } else if (field.kind === 'list') {
      parsed[field.key] = String(value ?? '').split(/\r?\n/).map((part) => part.trim()).filter(Boolean)
    } else if (field.kind === 'number') {
      parsed[field.key] = String(value ?? '').trim() ? Number(value) : 0
    } else if (field.kind === 'json') {
      const schema = z.record(z.string(), z.unknown())
      const decoded: unknown = JSON.parse(String(value ?? '{}'))
      const result = schema.safeParse(decoded)
      if (!result.success) throw new Error(`${field.label} must be a JSON object.`)
      parsed[field.key] = result.data as unknown as AdminValue
    } else if (field.key === 'proficiency_level' && !String(value ?? '').trim()) {
      parsed[field.key] = null
    } else {
      parsed[field.key] = String(value ?? '').trim() || null
    }
  }
  return parsed as Partial<AdminRecord>
}

function validateProjectPreviewValues(values: Partial<AdminRecord>) {
  const enabled = values.preview_enabled === true
  const previewType = String(values.preview_type ?? 'disabled') as ProjectPreviewType
  const previewHeight = values.preview_height
  if (typeof previewHeight !== 'number' || !Number.isInteger(previewHeight) || previewHeight < 280 || previewHeight > 900) {
    throw new Error('Preview height must be a whole number between 280 and 900 pixels.')
  }
  if (enabled && previewType === 'disabled') {
    throw new Error('Choose an active preview type or turn off the project preview.')
  }

  const urls = [
    ['Embedded application URL', values.preview_url],
    ['View full project URL', values.preview_external_link],
    ['Fallback image URL', values.preview_fallback_image],
  ] as const
  for (const [label, value] of urls) {
    if (typeof value === 'string' && value && !getTrustedPreviewUrl(value, window.location.origin)) {
      throw new Error(`${label} must be a public HTTPS URL, without credentials or a local/private host.`)
    }
  }
  if (enabled && previewType === 'iframe' && !String(values.preview_url ?? '').trim()) {
    throw new Error('Enter an embedded application URL to enable an iframe preview.')
  }
  if (enabled && previewType === 'external_link' && !String(values.preview_external_link ?? values.live_url ?? '').trim()) {
    throw new Error('Enter a live project URL for the external-link preview.')
  }
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function NoticeBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  if (!message) return null
  return (
    <p className="cms-notice" role="status">
      <Check size={16} />
      <span>{message}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss notification">
        <X size={14} />
      </button>
    </p>
  )
}

type UploadProgress = { phase: 'processing' } | { phase: 'uploading'; percent: number }

function UploadProgressNotice({ progress }: { progress: UploadProgress }) {
  return (
    <div className="upload-progress" role="status" aria-live="polite">
      <span>{progress.phase === 'processing' ? 'Optimizing image...' : `Uploading ${progress.percent}%`}</span>
      {progress.phase === 'processing'
        ? <LoaderCircle className="spin" size={16} />
        : <div className="upload-progress-track" role="progressbar" aria-label="File upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent}><span style={{ width: `${progress.percent}%` }} /></div>}
    </div>
  )
}

function MediaSourceOptions({
  label, mode, uploading, onChange,
}: {
  label: string
  mode: 'upload' | 'url'
  uploading: boolean
  onChange: (mode: 'upload' | 'url') => void
}) {
  return (
    <div className="media-source-options" role="group" aria-label={`${label} source`}>
      <button type="button" className={mode === 'upload' ? 'is-active' : ''} aria-pressed={mode === 'upload'} onClick={() => onChange('upload')} disabled={uploading}>Upload file</button>
      <button type="button" className={mode === 'url' ? 'is-active' : ''} aria-pressed={mode === 'url'} onClick={() => onChange('url')} disabled={uploading}>Use URL</button>
    </div>
  )
}

function ImageUploadField({
  id, label, bucket, value, onChange,
}: {
  id: string
  label: string
  bucket: ImageBucket
  value: string
  onChange: (url: string) => void
}) {
  const queryClient = useQueryClient()
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState<UploadProgress | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [source, setSource] = useState<'upload' | 'url'>('upload')

  const uploadPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const maxSize = bucket === 'profile-media' ? 5 : 10
    const validation = uploadValidation(file, ['image/jpeg', 'image/png', 'image/webp', 'image/avif'], maxSize * 1024 * 1024)
    if (validation) {
      setError(validation)
      return
    }

    setError('')
    setNotice('')
    setUploading(true)
    setProgress({ phase: 'processing' })
    let uploadedPath = ''
    try {
      const optimized = await compressImage(file)
      setProgress({ phase: 'uploading', percent: 0 })
      uploadedPath = await adminService.upload(bucket, optimized, (percent) => {
        setProgress({ phase: 'uploading', percent })
      })
      const imageUrl = getPublicStorageUrl(bucket, uploadedPath)
      if (!imageUrl) throw new Error('Supabase is not configured for photo uploads.')
      const auditWarning = await adminService.registerAsset(optimized, bucket, uploadedPath)
      onChange(imageUrl)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-assets', 'media_assets'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-activity'] }),
      ])
      const compressionNote = optimized.size < file.size ? ` Optimized from ${formatSize(file.size)} to ${formatSize(optimized.size)}.` : ''
      setNotice(auditWarning ? `Photo uploaded.${compressionNote} Activity logging failed: ${auditWarning}` : `Photo uploaded.${compressionNote}`)
    } catch (reason) {
      const storageNote = uploadedPath ? ' The uploaded file may remain in storage.' : ''
      setError(`${errorText(reason)}${storageNote}`)
    } finally {
      setProgress(null)
      setUploading(false)
    }
  }

  return (
    <div className="image-upload-control">
      {value
        ? <img className="image-upload-preview" src={value} alt={`Current ${label.toLowerCase()}`} />
        : <div className="image-upload-empty"><ImagePlus size={19} /><span>No photo selected</span></div>}
      <div className="image-upload-options">
        <MediaSourceOptions label={label} mode={source} uploading={uploading} onChange={setSource} />
        {source === 'upload' ? (
          <div className="image-upload-actions">
            <label className="button button-secondary upload-button image-upload-button"><Upload size={15} />{uploading ? 'Uploading...' : 'Choose image file'}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => void uploadPhoto(event)} disabled={uploading} /></label>
            {value && <button className="button button-secondary" type="button" onClick={() => { onChange(''); setNotice('Image removed from this record. The file remains in the media library.') }} disabled={uploading}>Remove image</button>}
          </div>
        ) : (
          <label className="media-url-entry" htmlFor={`${id}-url`}>
            <span>Image URL</span>
            <input id={`${id}-url`} type="url" value={value} onChange={(event) => { onChange(event.target.value); setError(''); setNotice('') }} placeholder="https://example.com/image.jpg" />
          </label>
        )}
        <p className="upload-hint">{source === 'upload' ? `Select an image from your device. JPEG, PNG, WebP or AVIF, maximum ${bucket === 'profile-media' ? '5' : '10'} MB.` : 'Paste a direct link to a publicly accessible image.'}</p>
      </div>
      {progress && <UploadProgressNotice progress={progress} />}
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="cms-notice" role="status">{notice}</p>}
    </div>
  )
}

function FileUploadField({
  id, label, bucket, value, onChange,
}: {
  id: string
  label: string
  bucket: FileBucket
  value: string
  onChange: (url: string) => void
}) {
  const queryClient = useQueryClient()
  const [source, setSource] = useState<'upload' | 'url'>('upload')
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState<UploadProgress | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const uploadFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const validation = uploadValidation(file, ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], 10 * 1024 * 1024)
    if (validation) {
      setError(validation)
      return
    }

    setError('')
    setNotice('')
    setUploading(true)
    setProgress({ phase: 'uploading', percent: 0 })
    let uploadedPath = ''
    try {
      uploadedPath = await adminService.upload(bucket, file, (percent) => {
        setProgress({ phase: 'uploading', percent })
      })
      const fileUrl = getPublicStorageUrl(bucket, uploadedPath)
      if (!fileUrl) throw new Error('Supabase is not configured for file uploads.')
      const auditWarning = await adminService.registerAsset(file, bucket, uploadedPath)
      onChange(fileUrl)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-assets', 'media_assets'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-activity'] }),
      ])
      setNotice(auditWarning ? `File uploaded. Activity logging failed: ${auditWarning}` : 'File uploaded.')
    } catch (reason) {
      const storageNote = uploadedPath ? ' The uploaded file may remain in storage.' : ''
      setError(`${errorText(reason)}${storageNote}`)
    } finally {
      setProgress(null)
      setUploading(false)
    }
  }

  return (
    <div className="file-upload-control">
      <div className="file-upload-current">
        {value
          ? <><FileText size={20} /><span>Attachment selected</span><a href={value} target="_blank" rel="noreferrer">Open file <ExternalLink size={13} /></a></>
          : <><FileText size={20} /><span>No file selected</span></>}
      </div>
      <div className="file-upload-options">
        <MediaSourceOptions label={label} mode={source} uploading={uploading} onChange={setSource} />
        {source === 'upload' ? (
          <div className="image-upload-actions">
            <label className="button button-secondary upload-button image-upload-button"><Upload size={15} />{uploading ? 'Uploading...' : 'Choose file'}<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => void uploadFile(event)} disabled={uploading} /></label>
            {value && <button className="button button-secondary" type="button" onClick={() => { onChange(''); setNotice('File removed from this record. The uploaded file remains in the media library.') }} disabled={uploading}>Remove file</button>}
          </div>
        ) : (
          <label className="media-url-entry" htmlFor={`${id}-url`}>
            <span>File URL</span>
            <input id={`${id}-url`} type="url" value={value} onChange={(event) => { onChange(event.target.value); setError(''); setNotice('') }} placeholder="https://example.com/file.pdf" />
          </label>
        )}
        <p className="upload-hint">{source === 'upload' ? 'PDF, JPEG, PNG or WebP. Maximum 10 MB.' : 'Paste a publicly accessible URL to the file.'}</p>
      </div>
      {progress && <UploadProgressNotice progress={progress} />}
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="cms-notice" role="status">{notice}</p>}
    </div>
  )
}

function ProjectLivePreview({ values, images = [] }: { values: Record<string, string | boolean>; images?: { id: string; image_url: string; alt_text: string | null }[] }) {
  const title = String(values.title ?? '').trim() || 'Project title'
  const imageUrl = String(values.main_image_url ?? '').trim() || images[0]?.image_url
  const description = String(values.full_description ?? '').trim()
  const technologies = String(values.technologies ?? '').split(/\r?\n/).map((technology) => technology.trim()).filter(Boolean)
  const status = String(values.status ?? 'draft')
  const previewSettings = {
    preview_enabled: Boolean(values.preview_enabled),
    preview_url: String(values.preview_url ?? '').trim() || null,
    preview_type: String(values.preview_type ?? 'disabled') as ProjectPreviewType,
    preview_height: Number(values.preview_height) || 520,
    preview_interaction_enabled: Boolean(values.preview_interaction_enabled),
    preview_fallback_image: String(values.preview_fallback_image ?? '').trim() || null,
    preview_loading_message: String(values.preview_loading_message ?? '').trim() || null,
    preview_external_link: String(values.preview_external_link ?? '').trim() || null,
    main_image_url: String(values.main_image_url ?? '').trim() || null,
    live_url: String(values.live_url ?? '').trim() || null,
  }

  return (
    <article className="project-draft-preview">
      <div className="project-draft-heading"><div><p className="eyebrow">Live draft preview</p><h3>Project detail</h3></div><span className={`status-badge status-${status}`}>{status}</span></div>
      {previewSettings.preview_enabled && (
        <div className="project-draft-live-preview">
          <p>Configured application preview</p>
          <ProjectPreviewFrame project={previewSettings} title={title} eager />
        </div>
      )}
      {imageUrl ? <img className="project-draft-main-image" src={imageUrl} alt={title} /> : <div className="project-draft-image-placeholder"><ImagePlus size={24} /><span>Add a main image to preview it here</span></div>}
      <h2>{title}</h2>
      {String(values.category ?? '').trim() && <p className="project-draft-category">{String(values.category)}</p>}
      {String(values.short_description ?? '').trim() && <p className="project-draft-summary">{String(values.short_description)}</p>}
      {description && <p className="project-draft-description">{description}</p>}
      {technologies.length > 0 && <div className="project-draft-technologies">{technologies.map((technology, index) => <span key={`${technology}-${index}`}>{technology}</span>)}</div>}
      {images.length > 0 && <div className="project-draft-gallery">{images.map((image) => <img key={image.id} src={image.image_url} alt={image.alt_text ?? ''} />)}</div>}
      <div className="project-draft-links">{Boolean(String(values.github_url ?? '').trim()) && <span>GitHub link</span>}{Boolean(String(values.live_url ?? '').trim()) && <span>Live project link</span>}</div>
    </article>
  )
}

function ProjectGallery({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const images = useQuery({
    queryKey: ['admin-project-images', projectId],
    queryFn: () => adminService.projectImages(projectId),
  })
  const [altText, setAltText] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [progress, setProgress] = useState<UploadProgress | null>(null)
  const [working, setWorking] = useState(false)
  const [altEdits, setAltEdits] = useState<Record<string, string>>({})
  const [imageToRemove, setImageToRemove] = useState<NonNullable<typeof images.data>[number] | null>(null)

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-project-images', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['admin-assets', 'media_assets'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-activity'] }),
      invalidatePublicQueries(queryClient, 'projects'),
    ])
  }

  const uploadImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const validation = uploadValidation(file, ['image/jpeg', 'image/png', 'image/webp', 'image/avif'], 10 * 1024 * 1024)
    if (validation) {
      setError(validation)
      return
    }

    setError('')
    setNotice('')
    setWorking(true)
    setProgress({ phase: 'processing' })
    let uploadedPath = ''
    try {
      const optimized = await compressImage(file)
      setProgress({ phase: 'uploading', percent: 0 })
      uploadedPath = await adminService.upload('project-media', optimized, (percent) => {
        setProgress({ phase: 'uploading', percent })
      })
      const imageUrl = getPublicStorageUrl('project-media', uploadedPath)
      if (!imageUrl) throw new Error('Supabase is not configured for project image uploads.')
      const auditWarning = await adminService.registerAsset(optimized, 'project-media', uploadedPath)
      const nextOrder = Math.max(-1, ...(images.data ?? []).map((image) => image.display_order)) + 1
      await adminService.addProjectImage(projectId, imageUrl, altText, nextOrder)
      await refresh()
      setAltText('')
      setNotice(auditWarning ? `Image added to the gallery, but activity logging failed: ${auditWarning}` : `${optimized.name} added to the gallery.`)
    } catch (reason) {
      const storageNote = uploadedPath ? ' The uploaded file may remain in project media storage.' : ''
      setError(`${errorText(reason)}${storageNote}`)
    } finally {
      setProgress(null)
      setWorking(false)
    }
  }

  const moveImage = async (index: number, offset: -1 | 1) => {
    if (!images.data) return
    const destination = index + offset
    if (destination < 0 || destination >= images.data.length) return
    const reordered = [...images.data]
    const [image] = reordered.splice(index, 1)
    reordered.splice(destination, 0, image)
    setError('')
    setWorking(true)
    try {
      const auditWarning = await adminService.reorderProjectImages(projectId, reordered.map((item) => item.id))
      await refresh()
      setNotice(auditWarning ? `Gallery order updated, but activity logging failed: ${auditWarning}` : 'Gallery order updated.')
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setWorking(false)
    }
  }

  const removeImage = async () => {
    if (!imageToRemove) return
    setError('')
    setWorking(true)
    try {
      const auditWarning = await adminService.removeProjectImage(imageToRemove.id)
      await refresh()
      setImageToRemove(null)
      setNotice(auditWarning ? `Image removed, but activity logging failed: ${auditWarning}` : 'Image removed from the gallery.')
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setWorking(false)
    }
  }

  const saveAltText = async (image: NonNullable<typeof images.data>[number]) => {
    const altTextValue = altEdits[image.id] ?? image.alt_text ?? ''
    setError('')
    setWorking(true)
    try {
      const auditWarning = await adminService.updateProjectImageAltText(image.id, altTextValue)
      setAltEdits((current) => {
        const next = { ...current }
        delete next[image.id]
        return next
      })
      await refresh()
      setNotice(auditWarning ? `Image alt text saved, but activity logging failed: ${auditWarning}` : 'Image alt text saved.')
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setWorking(false)
    }
  }

  return (
    <section className="project-gallery-editor" aria-labelledby="project-gallery-title">
      <div className="project-gallery-heading"><div><h3 id="project-gallery-title">Project gallery</h3><p>Upload screenshots or supporting images (10 MB maximum). Images are optimized before upload.</p></div><span>{images.data?.length ?? 0} images</span></div>
      <label className="cms-field"><span>Image alt text</span><input value={altText} onChange={(event) => setAltText(event.target.value)} placeholder="Describe this image for accessibility" /></label>
      <label className="button button-secondary upload-button project-gallery-upload"><ImagePlus size={16} /> Add gallery image<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => void uploadImage(event)} disabled={working} /></label>
      {progress && <UploadProgressNotice progress={progress} />}
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="cms-notice" role="status">{notice}</p>}
      {images.error && <p className="form-error" role="alert">Gallery could not be loaded: {errorText(images.error)}</p>}
      {images.isLoading ? <div className="cms-loading"><LoaderCircle className="spin" size={18} /> Loading gallery...</div> : images.data?.length ? (
        <div className="project-gallery-admin-grid">{images.data.map((image, index) => (
          <article className="project-gallery-admin-card" key={image.id}>
            <img src={image.image_url} alt={image.alt_text ?? ''} />
            <label className="gallery-alt-field"><span>Alt text</span><input aria-label="Gallery image alt text" value={altEdits[image.id] ?? image.alt_text ?? ''} onChange={(event) => setAltEdits((current) => ({ ...current, [image.id]: event.target.value }))} disabled={working} /></label>
            <div className="row-actions">
              <button type="button" aria-label="Save image alt text" onClick={() => void saveAltText(image)} disabled={working || (altEdits[image.id] ?? image.alt_text ?? '') === (image.alt_text ?? '')}><Check size={15} /></button>
              <button type="button" aria-label="Move image up" onClick={() => void moveImage(index, -1)} disabled={working || index === 0}><ArrowUp size={15} /></button>
              <button type="button" aria-label="Move image down" onClick={() => void moveImage(index, 1)} disabled={working || index === (images.data?.length ?? 0) - 1}><ArrowDown size={15} /></button>
              <button type="button" className="danger-action" aria-label="Remove image from gallery" onClick={() => setImageToRemove(image)} disabled={working}><Trash2 size={15} /></button>
            </div>
          </article>
        ))}</div>
      ) : <div className="cms-empty"><ImagePlus size={22} /><strong>No gallery images yet</strong><p>Upload supporting images for the project detail page.</p></div>}
      <ConfirmDialog
        open={Boolean(imageToRemove)}
        title="Remove gallery image?"
        description="This removes the image from this project gallery. The uploaded file remains available in the media library."
        confirmLabel="Remove image"
        busy={working}
        onCancel={() => setImageToRemove(null)}
        onConfirm={() => void removeImage()}
      />
    </section>
  )
}

async function invalidatePublicQueries(queryClient: QueryClient, table: AdminTable) {
  const keys: Record<string, string[][]> = {
    profiles: [['profile'], ['profile-about'], ['resume-generator']],
    site_settings: [['site-settings']],
    homepage_sections: [['homepage-sections'], ['admin-hero-section']],
    projects: [['projects'], ['featured-projects']],
    experiences: [['experiences'], ['experience-preview'], ['resume-generator']],
    skills: [['skills'], ['skills-preview'], ['resume-generator']],
    skill_categories: [['skills'], ['skills-preview'], ['resume-generator']],
    education: [['education-about'], ['resume-generator']],
    certifications: [['certifications'], ['certifications-preview'], ['resume-generator']],
    achievements: [['achievements'], ['achievements-preview']],
    referees: [['resume-generator']],
    social_links: [['social-links']],
    resume_versions: [['resume']],
    services: [['services-preview'], ['services-page']],
    testimonials: [['testimonials-preview']],
  }
  await Promise.all((keys[table] ?? []).map((queryKey) => queryClient.invalidateQueries({ queryKey })))
  if (table === 'projects') {
    await queryClient.invalidateQueries({ predicate: (query) => String(query.queryKey[0]).startsWith('project-') })
  }
}

function ContentForm({
  definition, initialRecord, categories, busy, submitError, onClose, onSave,
}: {
  definition: ModuleDefinition
  initialRecord?: AdminRecord
  categories?: AdminRecord[]
  busy: boolean
  submitError?: string
  onClose: () => void
  onSave: (values: Partial<AdminRecord>) => void
}) {
  const [values, setValues] = useState<Record<string, string | boolean>>(() => createFormValues(initialRecord, definition.fields))
  const [slugTouched, setSlugTouched] = useState(Boolean(initialRecord?.slug))
  const [error, setError] = useState('')
  const projectId = definition.table === 'projects' ? initialRecord?.id : undefined
  const projectImages = useQuery({
    queryKey: ['admin-project-images', projectId],
    queryFn: () => adminService.projectImages(projectId ?? ''),
    enabled: Boolean(projectId),
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [busy, onClose])

  const updateFieldValue = (key: string, nextValue: string | boolean) => {
    setValues((current) => {
      const updated = { ...current, [key]: nextValue }
      if (definition.table === 'projects' && key === 'title' && !slugTouched && typeof nextValue === 'string') {
        updated.slug = slugify(nextValue)
      }
      return updated
    })
    if (definition.table === 'projects' && key === 'slug') {
      setSlugTouched(true)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError('')
    const missing = definition.fields.find((field) => field.required && !String(values[field.key] ?? '').trim())
    if (missing) {
      setError(`${missing.label} is required.`)
      return
    }
    try {
      const parsedValues = parseFormValues(values, definition.fields)
      if (definition.table === 'projects') {
        validateProjectPreviewValues(parsedValues)
      }
      onSave(parsedValues)
    } catch (reason) {
      setError(errorText(reason))
    }
  }

  return (
    <div
      className="cms-modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <section className="cms-modal" role="dialog" aria-modal="true" aria-labelledby="cms-form-title">
        <header><div><p className="eyebrow">{initialRecord ? 'Edit content' : 'New content'}</p><h2 id="cms-form-title">{definition.title}</h2></div><button className="icon-button" type="button" onClick={onClose} disabled={busy} aria-label="Close form"><X size={19} /></button></header>
        <form className="cms-form" onSubmit={submit}>
          {definition.fields.map((field) => {
            const kind = field.kind ?? 'text'
            const value = values[field.key] ?? ''
            if (kind === 'section') return (
              <div className="cms-form-section" key={field.key}>
                <h3>{field.label}</h3>
                {field.description && <p>{field.description}</p>}
              </div>
            )
            if (kind === 'boolean') return (
              <label className="cms-checkbox" key={field.key}>
                <input type="checkbox" checked={Boolean(value)} onChange={(event) => updateFieldValue(field.key, event.target.checked)} />
                <span>{field.label}</span>
              </label>
            )
            if (kind === 'image' && field.imageBucket) return (
              <div className="cms-field" key={field.key}>
                <span>{field.label}{field.required && <b> *</b>}</span>
                <ImageUploadField
                  id={field.key}
                  label={field.label}
                  bucket={field.imageBucket}
                  value={String(value)}
                  onChange={(url) => updateFieldValue(field.key, url)}
                />
              </div>
            )
            if (kind === 'file' && field.fileBucket) return (
              <div className="cms-field" key={field.key}>
                <span>{field.label}{field.required && <b> *</b>}</span>
                <FileUploadField
                  id={field.key}
                  label={field.label}
                  bucket={field.fileBucket}
                  value={String(value)}
                  onChange={(url) => updateFieldValue(field.key, url)}
                />
              </div>
            )
            const common = {
              id: field.key,
              required: field.required,
              value: String(value),
              onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => updateFieldValue(field.key, event.target.value),
            }
            return (
              <label className="cms-field" key={field.key} htmlFor={field.key}>
                <span>{field.label}{field.required && <b> *</b>}</span>
                {kind === 'textarea' || kind === 'list' || kind === 'json' ? (
                  <textarea {...common} rows={kind === 'json' || kind === 'list' ? 5 : 3} spellCheck={kind !== 'json'} />
                ) : kind === 'status' ? (
                  <select {...common}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select>
                ) : kind === 'select' && field.options ? (
                  <select {...common}>
                    {String(value) && !field.options.some((option) => option.value === String(value)) && <option value={String(value)}>{String(value)} (existing)</option>}
                    {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                ) : kind === 'select' && field.key === 'category_id' ? (
                  <select {...common}><option value="">Uncategorized</option>{categories?.map((category) => <option key={category.id} value={category.id}>{String(category.name ?? '')}</option>)}</select>
                ) : (
                  <input {...common} type={kind === 'url' ? 'url' : kind === 'email' ? 'email' : kind === 'date' ? 'date' : kind === 'number' ? 'number' : 'text'} />
                )}
                {field.description && <small className="cms-field-help">{field.description}</small>}
              </label>
            )
          })}
          {definition.table === 'projects' && (
            <>
              <ProjectLivePreview values={values} images={projectImages.data ?? []} />
              {projectId
                ? <ProjectGallery projectId={projectId} />
                : <p className="upload-hint">Save this project before adding gallery images. You can reopen it to manage the gallery.</p>}
            </>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          {submitError && <p className="form-error" role="alert">Save failed: {submitError}</p>}
          <div className="cms-form-actions"><button className="button button-secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button></div>
        </form>
      </section>
    </div>
  )
}

function GenericContent({ moduleKey }: { moduleKey: string }) {
  const definition = modules[moduleKey]
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<AdminRecord | null | undefined>(undefined)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(0)
  const [notice, setNotice] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [recordToDelete, setRecordToDelete] = useState<AdminRecord | null>(null)
  const [categoryToDelete, setCategoryToDelete] = useState<AdminRecord | null>(null)
  const content = useQuery({
    queryKey: ['admin-content', definition.table],
    queryFn: () => adminService.list(definition.table),
  })
  const categories = useQuery({
    queryKey: ['admin-content', 'skill_categories'],
    queryFn: () => adminService.list('skill_categories'),
    enabled: moduleKey === 'skills',
  })
  const addCategory = useMutation({
    mutationFn: () => adminService.save('skill_categories', {
      name: categoryName.trim(),
      display_order: (categories.data?.length ?? 0),
      status: 'published',
    }),
    onSuccess: async (auditWarning) => {
      setCategoryName('')
      setNotice(auditWarning ? `Category created, but activity logging failed: ${auditWarning}` : 'Category created.')
      await queryClient.invalidateQueries({ queryKey: ['admin-content', 'skill_categories'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-activity'] })
      await invalidatePublicQueries(queryClient, 'skill_categories')
    },
  })
  const deleteCategory = useMutation({
    mutationFn: (id: string) => adminService.remove('skill_categories', id),
    onSuccess: async (auditWarning) => {
      setNotice(auditWarning ? `Category deleted, but activity logging failed: ${auditWarning}` : 'Category deleted.')
      await queryClient.invalidateQueries({ queryKey: ['admin-content', 'skill_categories'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-content', 'skills'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-activity'] })
      await invalidatePublicQueries(queryClient, 'skill_categories')
    },
  })
  const mutation = useMutation({
    mutationFn: ({ values, id }: { values: Partial<AdminRecord>; id?: string }) => adminService.save(definition.table, values, id),
    onSuccess: async (auditWarning) => {
      await queryClient.invalidateQueries({ queryKey: ['admin-content', definition.table] })
      if (moduleKey === 'skills') await queryClient.invalidateQueries({ queryKey: ['admin-content', 'skill_categories'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-activity'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-overview'] })
      await invalidatePublicQueries(queryClient, definition.table)
      setEditing(undefined)
      setNotice(auditWarning ? `Changes saved, but activity logging failed: ${auditWarning}` : 'Changes saved.')
    },
  })
  const remove = useMutation({
    mutationFn: (id: string) => adminService.remove(definition.table, id),
    onSuccess: async (auditWarning) => {
      await queryClient.invalidateQueries({ queryKey: ['admin-content', definition.table] })
      await queryClient.invalidateQueries({ queryKey: ['admin-activity'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-overview'] })
      await invalidatePublicQueries(queryClient, definition.table)
      setNotice(auditWarning ? `Record deleted, but activity logging failed: ${auditWarning}` : 'Record deleted.')
    },
  })
  const filtered = useMemo(() => (content.data ?? []).filter((row) => {
    const matchesText = !search || Object.values(row).some((value) => displayValue(value).toLowerCase().includes(search.toLowerCase()))
    const matchesStatus = statusFilter === 'all' || row.status === statusFilter
    return matchesText && matchesStatus
  }), [content.data, search, statusFilter])
  const pageSize = 10
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount - 1)
  const pageRows = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize)
  const visibleFields = definition.fields.filter((field) => field.key !== 'content' && field.key !== 'full_description' && field.key !== 'responsibilities' && field.key !== 'achievements')
  const hasStatus = definition.fields.some((field) => field.key === 'status')
  const isSiteSettings = definition.table === 'site_settings'
  const siteSettingsRecord = isSiteSettings ? content.data?.[0] : undefined

  const save = (values: Partial<AdminRecord>) => mutation.mutate({ values, id: editing?.id })
  const openEditor = (record: AdminRecord | null) => {
    mutation.reset()
    setEditing(record)
  }
  const confirmDelete = (row: AdminRecord) => {
    setRecordToDelete(row)
  }

  if (!isSupabaseConfigured) return <DatabaseUnavailable />
  return (
    <section>
      <div className="page-heading">
        <div><p className="eyebrow">Content management</p><h1>{definition.title}</h1></div>
        {(!isSiteSettings || (moduleKey === 'settings' && !siteSettingsRecord && !content.isLoading && !content.error) || siteSettingsRecord) && (
          <button
            className="button button-primary"
            type="button"
            onClick={() => openEditor(isSiteSettings ? siteSettingsRecord ?? null : null)}
            disabled={isSiteSettings && content.isLoading}
          >
            {isSiteSettings
              ? <>{siteSettingsRecord ? <Edit3 size={16} /> : <Plus size={16} />}{siteSettingsRecord ? (moduleKey === 'seo' ? 'Edit SEO defaults' : 'Edit Site Settings') : 'Create Site Settings'}</>
              : <><Plus size={16} /> Add {definition.title.replace(/s$/, '')}</>}
          </button>
        )}
      </div>
      {moduleKey === 'seo' && !content.isLoading && !content.error && !siteSettingsRecord && (
        <p className="upload-hint">Create the primary settings record in <Link className="text-link" to="/admin/settings">Site Settings</Link> before editing SEO defaults.</p>
      )}
      {moduleKey === 'referees' && <p className="upload-hint">Only published referees are included in the generated CV. Publishing makes their contact details publicly accessible.</p>}
      <NoticeBanner message={notice} onDismiss={() => setNotice('')} />
      {editing === undefined && mutation.error && <p className="form-error" role="alert">Save failed: {errorText(mutation.error)}</p>}
      {remove.error && <p className="form-error" role="alert">Delete failed: {errorText(remove.error)}</p>}
      {content.error && <QueryError error={content.error} />}
      {moduleKey === 'skills' && (
        <div className="category-panel">
          <div><h2>Skill categories</h2><p>Create categories to group public skills.</p></div>
          <form onSubmit={(event) => { event.preventDefault(); if (categoryName.trim()) addCategory.mutate() }}>
            <input aria-label="New skill category name" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="e.g. Networking and infrastructure" required />
            <button className="button button-secondary" type="submit" disabled={addCategory.isPending}><Plus size={15} /> Add category</button>
          </form>
          {addCategory.error && <p className="form-error" role="alert">{errorText(addCategory.error)}</p>}
          {deleteCategory.error && <p className="form-error" role="alert">{errorText(deleteCategory.error)}</p>}
          <div className="category-list">{categories.data?.map((category) => (
            <span key={category.id}>{String(category.name)}<button type="button" onClick={() => setCategoryToDelete(category)} aria-label={`Delete ${String(category.name)}`}><X size={14} /></button></span>
          ))}</div>
        </div>
      )}
      <div className="cms-toolbar">
        <label className="cms-search"><Search size={16} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} placeholder={`Search ${definition.title.toLowerCase()}`} /></label>
        {hasStatus && <select aria-label="Filter by publishing status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(0) }}><option value="all">All statuses</option><option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select>}
      </div>
      <div className="cms-table-wrap">
        {content.isLoading ? <div className="cms-loading"><LoaderCircle className="spin" size={20} />Loading {definition.title.toLowerCase()}...</div> : pageRows.length ? (
          <table className="cms-table">
            <thead><tr>{visibleFields.slice(0, 5).map((field) => <th key={field.key}>{field.label}</th>)}<th>Actions</th></tr></thead>
            <tbody>{pageRows.map((row) => (
              <tr key={row.id}>
                {visibleFields.slice(0, 5).map((field) => (
                  <td key={field.key}>{field.key === 'status' ? <span className={`status-badge status-${String(row[field.key] ?? 'draft')}`}>{displayValue(row[field.key])}</span> : displayValue(row[field.key])}</td>
                ))}
                <td><div className="row-actions"><button type="button" onClick={() => openEditor(row)} aria-label="Edit record"><Edit3 size={16} /></button>{!isSiteSettings && <button type="button" className="danger-action" onClick={() => confirmDelete(row)} disabled={remove.isPending} aria-label="Delete record"><Trash2 size={16} /></button>}</div></td>
              </tr>
            ))}</tbody>
          </table>
        ) : <div className="cms-empty"><FileText size={25} /><strong>{filtered.length ? 'No results on this page' : `No ${definition.title.toLowerCase()} found`}</strong><p>Create a record to manage published content.</p></div>}
      </div>
      <div className="cms-pagination"><span>{filtered.length} record{filtered.length === 1 ? '' : 's'}</span><div><button type="button" className="button button-secondary" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button><span>Page {currentPage + 1} of {pageCount}</span><button type="button" className="button button-secondary" disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}>Next</button></div></div>
      {editing !== undefined && <ContentForm definition={definition} initialRecord={editing ?? undefined} categories={categories.data} busy={mutation.isPending} submitError={mutation.error ? errorText(mutation.error) : ''} onClose={() => setEditing(undefined)} onSave={save} />}
      <ConfirmDialog
        open={Boolean(recordToDelete)}
        title={`Delete ${definition.title.replace(/s$/, '').toLowerCase()}?`}
        description={`Are you sure you want to delete "${String(recordToDelete?.title ?? recordToDelete?.name ?? recordToDelete?.section_key ?? recordToDelete?.organization ?? recordToDelete?.id ?? '')}"? This action cannot be undone.`}
        confirmLabel="Delete"
        busy={remove.isPending}
        onCancel={() => setRecordToDelete(null)}
        onConfirm={() => {
          if (!recordToDelete) return
          const targetId = recordToDelete.id
          setRecordToDelete(null)
          remove.mutate(targetId)
        }}
      />
      <ConfirmDialog
        open={Boolean(categoryToDelete)}
        title="Delete skill category?"
        description={`Delete category "${String(categoryToDelete?.name ?? '')}"? Skills assigned to it will become uncategorized.`}
        confirmLabel="Delete category"
        busy={deleteCategory.isPending}
        onCancel={() => setCategoryToDelete(null)}
        onConfirm={() => {
          if (!categoryToDelete) return
          const targetId = categoryToDelete.id
          setCategoryToDelete(null)
          deleteCategory.mutate(targetId)
        }}
      />
    </section>
  )
}

function DatabaseUnavailable() {
  return <div className="configuration-panel"><span className="status-dot" /><div><h2>Supabase configuration required</h2><p>Add the VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables, then rebuild the app.</p></div></div>
}

function QueryError({ error }: { error: unknown }) {
  return <div className="configuration-panel error-panel" role="alert"><span className="status-dot" /><div><h2>Unable to load records</h2><p>{errorText(error)}</p></div></div>
}

function ProfileModule() {
  const queryClient = useQueryClient()
  const profile = useQuery({ queryKey: ['admin-profile'], queryFn: () => adminService.getProfile() })
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const definition: ModuleDefinition = {
    title: 'Profile', table: 'profiles', fields: [
      { key: 'full_name', label: 'Full name', required: true },
      { key: 'professional_title', label: 'Professional title', required: true },
      { key: 'biography', label: 'Biography', kind: 'textarea' },
      { key: 'introduction', label: 'Professional introduction', kind: 'textarea' },
      { key: 'profile_image_url', label: 'Profile photo', kind: 'image', imageBucket: 'profile-media' },
      { key: 'location', label: 'Location' },
      { key: 'email', label: 'Public email' },
      { key: 'phone', label: 'Phone / WhatsApp number' },
      { key: 'availability_status', label: 'Availability status', required: true },
    ],
  }
  const saveMutation = useMutation({
    mutationFn: (values: Partial<AdminRecord>) => adminService.saveProfile(values, profile.data?.id),
    onSuccess: async ({ profile: savedProfile, auditWarning }) => {
      queryClient.setQueryData(['admin-profile'], savedProfile)
      queryClient.setQueryData(['profile'], savedProfile)
      queryClient.setQueryData(['profile-about'], savedProfile)
      await queryClient.invalidateQueries({ queryKey: ['admin-profile'] })
      await queryClient.invalidateQueries({ queryKey: ['profile'] })
      await queryClient.invalidateQueries({ queryKey: ['profile-about'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-activity'] })
      await invalidatePublicQueries(queryClient, 'profiles')
      setEditing(false)
      setNotice(auditWarning ? `Profile saved, but activity logging failed: ${auditWarning}` : 'Profile saved.')
    },
  })
  if (!isSupabaseConfigured) return <DatabaseUnavailable />
  if (profile.error) return <QueryError error={profile.error} />
  const row = profile.data
  return (
    <section>
      <div className="page-heading"><div><p className="eyebrow">Content management</p><h1>Profile</h1></div><button className="button button-primary" type="button" onClick={() => { saveMutation.reset(); setEditing(true) }}><Edit3 size={16} /> {row ? 'Edit profile' : 'Create profile'}</button></div>
      <NoticeBanner message={notice} onDismiss={() => setNotice('')} />
      {!editing && saveMutation.error && <p className="form-error" role="alert">{errorText(saveMutation.error)}</p>}
      {profile.isLoading ? <div className="cms-loading"><LoaderCircle className="spin" /> Loading profile...</div> : row ? (
        <article className="profile-summary"><div className="profile-avatar">{row.profile_image_url ? <img src={String(row.profile_image_url)} alt="" /> : 'CO'}</div><div><h2>{String(row.full_name)}</h2><p>{String(row.professional_title)}</p><p>{String(row.email ?? '')} · {String(row.location ?? '')}</p><span className="status-badge status-published">{String(row.availability_status)}</span></div></article>
      ) : <div className="cms-empty"><FileText size={25} /><strong>No profile yet</strong><p>Create the public profile to populate the homepage.</p></div>}
      {editing && <ContentForm definition={definition} initialRecord={row ?? undefined} busy={saveMutation.isPending} submitError={saveMutation.error ? errorText(saveMutation.error) : ''} onClose={() => setEditing(false)} onSave={(values) => saveMutation.mutate(values)} />}
    </section>
  )
}

function MessagesModule() {
  const queryClient = useQueryClient()
  const messages = useQuery({ queryKey: ['admin-messages'], queryFn: () => adminService.messages() })
  const [notice, setNotice] = useState('')
  const [messageToDelete, setMessageToDelete] = useState<AdminRecord | null>(null)
  const mutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { is_read?: boolean; is_archived?: boolean } }) => adminService.updateMessage(id, patch),
    onSuccess: async (auditWarning) => {
      setNotice(auditWarning ? `Message updated, but activity logging failed: ${auditWarning}` : 'Message updated.')
      await queryClient.invalidateQueries({ queryKey: ['admin-messages'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-unread-messages'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-activity'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-overview'] })
    },
  })
  const remove = useMutation({
    mutationFn: (id: string) => adminService.remove('contact_messages', id),
    onSuccess: async (auditWarning) => {
      setNotice(auditWarning ? `Message deleted, but activity logging failed: ${auditWarning}` : 'Message deleted.')
      await queryClient.invalidateQueries({ queryKey: ['admin-messages'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-unread-messages'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-activity'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-overview'] })
    },
  })
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  if (!isSupabaseConfigured) return <DatabaseUnavailable />
  if (messages.error) return <QueryError error={messages.error} />
  const rows = (messages.data ?? []).filter((row) => {
    const matches = !search || ['full_name', 'email', 'subject', 'message'].some((key) => String(row[key] ?? '').toLowerCase().includes(search.toLowerCase()))
    const matchesFilter = filter === 'all' || (filter === 'unread' && !row.is_read) || (filter === 'archived' && row.is_archived)
    return matches && matchesFilter
  })
  return (
    <section>
      <div className="page-heading"><div><p className="eyebrow">Inbox</p><h1>Messages</h1></div><span className="inbox-count">{(messages.data ?? []).filter((message) => !message.is_read && !message.is_archived).length} unread</span></div>
      {(mutation.error || remove.error) && <p className="form-error" role="alert">{errorText(mutation.error ?? remove.error)}</p>}
      <NoticeBanner message={notice} onDismiss={() => setNotice('')} />
      <div className="cms-toolbar"><label className="cms-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search messages" /></label><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All messages</option><option value="unread">Unread</option><option value="archived">Archived</option></select></div>
      {messages.isLoading ? <div className="cms-loading"><LoaderCircle className="spin" />Loading messages...</div> : rows.length ? <div className="message-list">{rows.map((row) => (
        <article className={row.is_read ? 'message-card' : 'message-card is-unread'} key={row.id}>
          <div className="message-card-heading"><div><h2>{String(row.subject || 'No subject')}</h2><p>{String(row.full_name)} · <a href={`mailto:${String(row.email)}`}>{String(row.email)}</a></p></div><time>{new Date(String(row.created_at)).toLocaleString()}</time></div>
          <p className="message-body">{String(row.message)}</p>
          <div className="row-actions"><button className="button button-secondary" type="button" onClick={() => mutation.mutate({ id: row.id, patch: { is_read: !row.is_read } })}>{row.is_read ? 'Mark unread' : 'Mark read'}</button><button className="button button-secondary" type="button" onClick={() => mutation.mutate({ id: row.id, patch: { is_archived: !row.is_archived } })}><Archive size={14} />{row.is_archived ? 'Unarchive' : 'Archive'}</button><button className="danger-action" type="button" aria-label="Delete message" onClick={() => setMessageToDelete(row)}><Trash2 size={16} /></button></div>
        </article>
      ))}</div> : <div className="cms-empty"><FileText size={25} /><strong>No messages</strong><p>Messages submitted through the public contact form appear here.</p></div>}
      <ConfirmDialog
        open={Boolean(messageToDelete)}
        title="Delete message?"
        description={`Delete the message from "${String(messageToDelete?.full_name ?? '')}"? This cannot be undone.`}
        confirmLabel="Delete message"
        busy={remove.isPending}
        onCancel={() => setMessageToDelete(null)}
        onConfirm={() => {
          if (!messageToDelete) return
          const targetId = messageToDelete.id
          setMessageToDelete(null)
          remove.mutate(targetId)
        }}
      />
    </section>
  )
}

function uploadValidation(file: File, accepted: string[], maxSize: number) {
  if (!accepted.some((type) => file.type === type)) return `Unsupported file type: ${file.type || 'unknown'}.`
  if (file.size > maxSize) return `File exceeds the ${Math.round(maxSize / 1024 / 1024)} MB limit.`
  return ''
}

function MediaModule({ resumeOnly = false }: { resumeOnly?: boolean }) {
  const queryClient = useQueryClient()
  const [bucket, setBucket] = useState(resumeOnly ? 'private-uploads' : 'project-media')
  const table: AdminTable = resumeOnly ? 'resume_versions' : 'media_assets'
  const assets = useQuery({ queryKey: ['admin-assets', table], queryFn: () => adminService.list(table) })
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useState<AdminRecord | null>(null)
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null)
  const [assetToRemove, setAssetToRemove] = useState<AdminRecord | null>(null)
  const [removingAsset, setRemovingAsset] = useState(false)

  useEffect(() => {
    if (!preview) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreview(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [preview])

  const selectFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const acceptedByBucket: Record<string, string[]> = {
      'profile-media': ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
      'project-media': ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
      certificates: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
      documents: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      'private-uploads': ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'application/pdf', 'text/plain'],
    }
    const accepted = resumeOnly ? ['application/pdf'] : acceptedByBucket[bucket] ?? []
    const maxSize = bucket === 'profile-media' ? 5 : bucket === 'project-media' || bucket === 'certificates' ? 10 : 20
    const validation = uploadValidation(file, accepted, maxSize * 1024 * 1024)
    if (validation) {
      setError(validation)
      return
    }
    setError('')
    setUploading(true)
    setNotice('')
    setUploadProgress(file.type.startsWith('image/') ? { phase: 'processing' } : { phase: 'uploading', percent: 0 })
    try {
      const uploadFile = await compressImage(file)
      setUploadProgress({ phase: 'uploading', percent: 0 })
      const path = await adminService.upload(bucket, uploadFile, (percent) => {
        setUploadProgress({ phase: 'uploading', percent })
      })
      let auditWarning: string | null = null
      if (resumeOnly) {
        auditWarning = await adminService.save('resume_versions', {
          file_name: uploadFile.name,
          storage_path: path,
          file_size: uploadFile.size,
          is_published: false,
          is_visible: true,
        })
      } else {
        auditWarning = await adminService.registerAsset(uploadFile, bucket, path)
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-assets', table] })
      await queryClient.invalidateQueries({ queryKey: ['admin-activity'] })
      if (resumeOnly) await invalidatePublicQueries(queryClient, 'resume_versions')
      const compressionNote = uploadFile.size < file.size ? ` Optimized from ${formatSize(file.size)} to ${formatSize(uploadFile.size)}.` : ''
      setNotice(auditWarning ? `${uploadFile.name} uploaded.${compressionNote} Activity logging failed: ${auditWarning}` : `${uploadFile.name} uploaded.${compressionNote}`)
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setUploading(false)
      setUploadProgress(null)
    }
  }

  const setResumePublished = async (row: AdminRecord, shouldPublish: boolean) => {
    setError('')
    try {
      const auditWarning = await adminService.publishResume(row.id, String(row.storage_path), shouldPublish)
      await queryClient.invalidateQueries({ queryKey: ['admin-assets', table] })
      await invalidatePublicQueries(queryClient, 'resume_versions')
      await queryClient.invalidateQueries({ queryKey: ['admin-activity'] })
      setNotice(auditWarning ? `CV ${shouldPublish ? 'published' : 'unpublished'}, but activity logging failed: ${auditWarning}` : `${String(row.file_name)} ${shouldPublish ? 'published' : 'unpublished'}.`)
    } catch (reason) {
      setError(errorText(reason))
    }
  }

  const removeAsset = async () => {
    if (!assetToRemove) return
    setError('')
    setRemovingAsset(true)
    try {
      if (resumeOnly) {
        const auditWarning = await adminService.removeResume(assetToRemove.id, String(assetToRemove.storage_path), Boolean(assetToRemove.is_published))
        if (auditWarning) setNotice(`CV deleted, but activity logging failed: ${auditWarning}`)
        else setNotice('CV deleted.')
      } else {
        const assetBucket = String(assetToRemove.bucket_name)
        const auditWarning = await adminService.deleteAsset(assetToRemove.id, assetBucket, String(assetToRemove.storage_path))
        if (auditWarning) setNotice(`Asset deleted, but activity logging failed: ${auditWarning}`)
        else setNotice('Asset deleted.')
      }
      setAssetToRemove(null)
      await queryClient.invalidateQueries({ queryKey: ['admin-assets', table] })
      if (resumeOnly) await invalidatePublicQueries(queryClient, 'resume_versions')
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setRemovingAsset(false)
    }
  }

  if (!isSupabaseConfigured) return <DatabaseUnavailable />
  if (assets.error) return <QueryError error={assets.error} />
  return (
    <section>
      <div className="page-heading"><div><p className="eyebrow">{resumeOnly ? 'Current CV' : 'Storage'}</p><h1>{resumeOnly ? 'Resume' : 'Media library'}</h1></div><div className="media-upload-controls">{resumeOnly && <Link className="button button-secondary" to="/admin/resume/preview"><FileText size={16} /> Generate CV</Link>}{!resumeOnly && <select aria-label="Upload destination bucket" value={bucket} onChange={(event) => setBucket(event.target.value)}><option value="profile-media">Profile media (public)</option><option value="project-media">Project media (public)</option><option value="certificates">Certificates (public)</option><option value="documents">Documents (public)</option><option value="private-uploads">Private uploads</option></select>}<label className="button button-primary upload-button"><Upload size={16} />{uploading ? 'Uploading...' : resumeOnly ? 'Upload CV' : 'Upload file'}<input type="file" accept={resumeOnly ? 'application/pdf' : undefined} onChange={selectFile} disabled={uploading} /></label></div></div>
      <p className="upload-hint">{resumeOnly ? 'PDF only, maximum 20 MB. Unpublished CV files stay private and are copied to the public documents bucket only when published.' : 'Choose a destination. Images are optimized before upload. Limits: 5 MB for profile media, 10 MB for project media and certificates, and 20 MB for documents and private uploads. Files in public buckets are publicly readable; keep draft/private files in Private uploads.'}</p>
      {error && <p className="form-error" role="alert">{error}</p>}<NoticeBanner message={notice} onDismiss={() => setNotice('')} />
      {uploadProgress && <UploadProgressNotice progress={uploadProgress} />}
      {assets.isLoading ? <div className="cms-loading"><LoaderCircle className="spin" />Loading files...</div> : assets.data?.length ? (
        <div className="asset-grid">{assets.data.map((row) => {
          const assetBucket = resumeOnly ? (row.is_published ? 'documents' : 'private-uploads') : String(row.bucket_name)
          const isPublicBucket = assetBucket !== 'private-uploads'
          const url = isPublicBucket ? getPublicStorageUrl(assetBucket, String(row.storage_path)) : null
          return (
            <article className="asset-card" key={row.id}>
              {resumeOnly ? <div className="asset-document"><FileText size={35} /></div> : url ? <img src={url} alt={String(row.file_name)} loading="lazy" /> : <div className="asset-document"><FileText size={35} /></div>}
              <h2>{String(row.file_name)}</h2>
              <p>{formatSize(Number(row.file_size ?? 0))}</p>
              {resumeOnly && row.is_published && <span className="status-badge status-published">Published CV</span>}
              {resumeOnly && !row.is_published && <PrivateAssetPreview bucket="private-uploads" path={String(row.storage_path)} />}
              <div className="row-actions">
                {url && <a className="icon-button" href={url} target="_blank" rel="noreferrer" aria-label="Preview file"><Eye size={16} /></a>}
                {!resumeOnly && <button className="icon-button" type="button" onClick={() => setPreview(row)} aria-label="Asset details"><Eye size={16} /></button>}
                {resumeOnly && <button className="button button-primary" type="button" onClick={() => void setResumePublished(row, !row.is_published)}>{row.is_published ? 'Unpublish' : 'Publish'}</button>}
                <button className="danger-action" type="button" onClick={() => setAssetToRemove(row)} aria-label="Delete file"><Trash2 size={16} /></button>
              </div>
            </article>
          )
        })}</div>
      ) : <div className="cms-empty"><FileText size={25} /><strong>No files uploaded</strong><p>Uploaded files will be listed here.</p></div>}
      {preview && <div className="cms-modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setPreview(null) }}><section className="cms-modal" role="dialog" aria-modal="true"><header><h2>Asset details</h2><button className="icon-button" onClick={() => setPreview(null)} aria-label="Close"><X size={18} /></button></header><dl className="asset-details"><dt>Name</dt><dd>{String(preview.file_name)}</dd><dt>Bucket</dt><dd>{String(preview.bucket_name)}</dd><dt>Path</dt><dd>{String(preview.storage_path)}</dd><dt>Type</dt><dd>{String(preview.mime_type)}</dd>{getPublicStorageUrl(String(preview.bucket_name), String(preview.storage_path)) && <><dt>Public URL</dt><dd><a className="text-link" href={getPublicStorageUrl(String(preview.bucket_name), String(preview.storage_path))!} target="_blank" rel="noreferrer">Open file <Eye size={14} /></a></dd></>}</dl>{preview.bucket_name === 'private-uploads' && <PrivateAssetPreview bucket={String(preview.bucket_name)} path={String(preview.storage_path)} />}</section></div>}
      <ConfirmDialog
        open={Boolean(assetToRemove)}
        title={resumeOnly ? 'Delete CV file?' : 'Delete media asset?'}
        description={`Delete "${String(assetToRemove?.file_name ?? assetToRemove?.storage_path ?? '')}" permanently from storage?`}
        confirmLabel="Delete file"
        busy={removingAsset}
        onCancel={() => setAssetToRemove(null)}
        onConfirm={() => void removeAsset()}
      />
    </section>
  )
}

function PrivateAssetPreview({ bucket, path }: { bucket: string; path: string }) {
  const [error, setError] = useState('')
  const [url, setUrl] = useState('')
  const open = async () => {
    setError('')
    try {
      setUrl(await adminService.createSignedUrl(bucket, path))
    } catch (reason) {
      setError(errorText(reason))
    }
  }
  return <div className="private-preview"><button className="button button-secondary" type="button" onClick={() => void open()}>Create 60-second preview link</button>{url && <a className="text-link" href={url} target="_blank" rel="noreferrer">Open private file <Eye size={14} /></a>}{error && <p className="form-error" role="alert">{error}</p>}</div>
}

function ActivityModule() {
  const activity = useQuery({ queryKey: ['admin-activity'], queryFn: () => adminService.list('admin_activity_logs') })
  if (!isSupabaseConfigured) return <DatabaseUnavailable />
  if (activity.error) return <QueryError error={activity.error} />
  return (
    <section>
      <div className="page-heading"><div><p className="eyebrow">Audit trail</p><h1>Activity</h1></div></div>
      {activity.isLoading ? <div className="cms-loading"><LoaderCircle className="spin" />Loading activity...</div> : activity.data?.length ? (
        <div className="activity-list activity-list-page">{activity.data.map((item) => (
          <article key={item.id}>
            <span className="activity-indicator" />
            <div><strong>{String(item.action)}</strong><p>{String(item.entity_type ?? 'Content')} · {new Date(String(item.created_at)).toLocaleString()}</p></div>
          </article>
        ))}</div>
      ) : <div className="cms-empty"><Archive size={25} /><strong>No activity recorded</strong><p>Content changes and file operations are recorded here.</p></div>}
    </section>
  )
}

function RevisionModule() {
  const queryClient = useQueryClient()
  const revisions = useQuery({ queryKey: ['admin-revisions'], queryFn: () => adminService.list('content_revisions') })
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [revisionToRestore, setRevisionToRestore] = useState<{ id: string; title: string } | null>(null)
  const restore = useMutation({
    mutationFn: (revisionId: string) => adminService.restoreRevision(revisionId),
    onSuccess: async (auditWarning) => {
      setRevisionToRestore(null)
      setNotice(auditWarning ? `Revision restored, but activity logging failed: ${auditWarning}` : 'Previous content version restored.')
      await queryClient.invalidateQueries()
    },
  })

  if (!isSupabaseConfigured) return <DatabaseUnavailable />
  if (revisions.error) return <QueryError error={revisions.error} />
  const rows = (revisions.data ?? []).filter((row) => {
    const data = typeof row.revision_data === 'object' && row.revision_data && !Array.isArray(row.revision_data)
      ? Object.values(row.revision_data).map((value) => displayValue(value as AdminValue)).join(' ')
      : displayValue(row.revision_data)
    return `${String(row.table_name)} ${data}`.toLowerCase().includes(search.toLowerCase())
  })

  return (
    <section>
      <div className="page-heading"><div><p className="eyebrow">Content recovery</p><h1>Revision history</h1></div></div>
      <p className="revision-description">Previous versions are captured automatically before content is edited or deleted. Restoring a version saves the current content as another revision.</p>
      <NoticeBanner message={notice} onDismiss={() => setNotice('')} />
      {restore.error && <p className="form-error" role="alert">Restore failed: {errorText(restore.error)}</p>}
      <div className="cms-toolbar"><label className="cms-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search previous versions" /></label></div>
      {revisions.isLoading ? <div className="cms-loading"><LoaderCircle className="spin" />Loading revision history...</div> : rows.length ? (
        <div className="revision-list">{rows.map((row) => {
          const revisionData = typeof row.revision_data === 'object' && row.revision_data && !Array.isArray(row.revision_data)
            ? row.revision_data
            : {}
          const title = String(revisionData.title ?? revisionData.full_name ?? revisionData.name ?? revisionData.section_key ?? revisionData.organization ?? row.table_name)
          return (
            <article key={row.id} className="revision-card">
              <div><span className="status-badge status-archived">{String(row.table_name)}</span><h2>{title}</h2><p>Saved {new Date(String(row.created_at)).toLocaleString()}</p></div>
              <button className="button button-secondary" type="button" disabled={restore.isPending} onClick={() => setRevisionToRestore({ id: row.id, title })}><History size={15} /> Restore</button>
            </article>
          )
        })}</div>
      ) : <div className="cms-empty"><History size={25} /><strong>No previous versions</strong><p>Revisions appear when you edit or delete supported content.</p></div>}
      <ConfirmDialog
        open={Boolean(revisionToRestore)}
        title="Restore content revision?"
        description={`Restore this previous version of "${revisionToRestore?.title ?? ''}"? The current version will be saved as a new revision.`}
        confirmLabel="Restore version"
        danger={false}
        busy={restore.isPending}
        onCancel={() => setRevisionToRestore(null)}
        onConfirm={() => {
          if (revisionToRestore) restore.mutate(revisionToRestore.id)
        }}
      />
    </section>
  )
}

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function AdminContentPage({ path }: { path: string }) {
  if (path === 'profile') return <ProfileModule />
  if (path === 'messages') return <MessagesModule />
  if (path === 'media') return <MediaModule />
  if (path === 'resume') return <MediaModule resumeOnly />
  if (path === 'activity') return <ActivityModule />
  if (path === 'revisions') return <RevisionModule />
  if (!modules[path]) return <DatabaseUnavailable />
  return <GenericContent moduleKey={path} />
}
