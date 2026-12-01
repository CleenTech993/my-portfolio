import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  Archive, Check, Edit3, Eye, FileText, History, LoaderCircle, Plus, Search, Trash2, Upload, X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { getPublicStorageUrl, isSupabaseConfigured } from '../../lib/supabase'
import { adminService, type AdminRecord, type AdminTable, type AdminValue } from '../../services/admin'

type FieldKind = 'text' | 'textarea' | 'url' | 'number' | 'date' | 'list' | 'status' | 'boolean' | 'json' | 'select'
type FieldDefinition = {
  key: string
  label: string
  kind?: FieldKind
  required?: boolean
  options?: { label: string; value: string }[]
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
      { key: 'category', label: 'Category' },
      { key: 'main_image_url', label: 'Main image URL', kind: 'url' },
      { key: 'technologies', label: 'Technologies (one per line)', kind: 'list' },
      { key: 'github_url', label: 'GitHub URL', kind: 'url' },
      { key: 'live_url', label: 'Live URL', kind: 'url' },
      { key: 'is_featured', label: 'Featured project', kind: 'boolean' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  experience: {
    title: 'Experience', table: 'experiences', fields: [
      { key: 'organization', label: 'Organization', required: true },
      { key: 'position', label: 'Position', required: true },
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
      { key: 'file_url', label: 'Certificate file URL', kind: 'url' },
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
      { key: 'file_url', label: 'Supporting file URL', kind: 'url' },
      { key: 'is_featured', label: 'Featured achievement', kind: 'boolean' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  homepage: {
    title: 'Homepage sections', table: 'homepage_sections', fields: [
      { key: 'section_key', label: 'Section key', required: true },
      { key: 'title', label: 'Title' },
      { key: 'subtitle', label: 'Subtitle' },
      { key: 'content', label: 'Content (JSON)', kind: 'json' },
      { key: 'is_visible', label: 'Visible on homepage', kind: 'boolean' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
      statusField,
    ],
  },
  'social-links': {
    title: 'Social links', table: 'social_links', fields: [
      { key: 'platform', label: 'Platform', required: true },
      { key: 'url', label: 'URL', kind: 'url', required: true },
      { key: 'is_visible', label: 'Visible on site', kind: 'boolean' },
      { key: 'display_order', label: 'Display order', kind: 'number' },
    ],
  },
  settings: {
    title: 'Site settings', table: 'site_settings', fields: [
      { key: 'website_name', label: 'Website name', required: true },
      { key: 'website_logo_url', label: 'Logo URL', kind: 'url' },
      { key: 'primary_color', label: 'Primary color' },
      { key: 'contact_email', label: 'Contact email' },
      { key: 'footer_content', label: 'Footer content', kind: 'textarea' },
      { key: 'copyright_text', label: 'Copyright text' },
      { key: 'default_meta_title', label: 'Default SEO title' },
      { key: 'default_meta_description', label: 'Default SEO description', kind: 'textarea' },
      { key: 'default_og_image_url', label: 'Default social preview image URL', kind: 'url' },
    ],
  },
  seo: {
    title: 'SEO defaults', table: 'site_settings', fields: [
      { key: 'default_meta_title', label: 'Website title' },
      { key: 'default_meta_description', label: 'Meta description', kind: 'textarea' },
      { key: 'default_og_image_url', label: 'Social preview image URL', kind: 'url' },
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
    if (field.kind === 'list') return [field.key, Array.isArray(value) ? value.join('\n') : '']
    if (field.kind === 'json') return [field.key, value ? JSON.stringify(value, null, 2) : '{}']
    if (field.kind === 'boolean') return [field.key, Boolean(value)]
      if (field.kind === 'status') return [field.key, String(value ?? 'draft')]
    return [field.key, value === null || value === undefined ? '' : String(value)]
  }))
}

function parseFormValues(values: Record<string, string | boolean>, fields: FieldDefinition[]): Partial<AdminRecord> {
  const parsed: Record<string, AdminValue> = {}
  for (const field of fields) {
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
    } else {
      parsed[field.key] = String(value ?? '').trim() || null
    }
  }
  return parsed as Partial<AdminRecord>
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

async function invalidatePublicQueries(queryClient: QueryClient, table: AdminTable) {
  const keys: Record<string, string[][]> = {
    profiles: [['profile'], ['profile-about']],
    projects: [['projects'], ['featured-projects']],
    experiences: [['experiences'], ['experience-preview']],
    skills: [['skills'], ['skills-preview']],
    skill_categories: [['skills'], ['skills-preview']],
    education: [['education-about']],
    certifications: [['certifications'], ['certifications-preview']],
    achievements: [['achievements'], ['achievements-preview']],
    social_links: [['social-links']],
    resume_versions: [['resume']],
  }
  await Promise.all((keys[table] ?? []).map((queryKey) => queryClient.invalidateQueries({ queryKey })))
  if (table === 'projects') {
    await queryClient.invalidateQueries({ predicate: (query) => String(query.queryKey[0]).startsWith('project-') })
  }
}

function ContentForm({
  definition, initialRecord, categories, busy, onClose, onSave,
}: {
  definition: ModuleDefinition
  initialRecord?: AdminRecord
  categories?: AdminRecord[]
  busy: boolean
  onClose: () => void
  onSave: (values: Partial<AdminRecord>) => void
}) {
  const [values, setValues] = useState<Record<string, string | boolean>>(() => createFormValues(initialRecord, definition.fields))
  const [error, setError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError('')
    const missing = definition.fields.find((field) => field.required && !String(values[field.key] ?? '').trim())
    if (missing) {
      setError(`${missing.label} is required.`)
      return
    }
    try {
      onSave(parseFormValues(values, definition.fields))
    } catch (reason) {
      setError(errorText(reason))
    }
  }

  return (
    <div className="cms-modal-backdrop" role="presentation">
      <section className="cms-modal" role="dialog" aria-modal="true" aria-labelledby="cms-form-title">
        <header><div><p className="eyebrow">{initialRecord ? 'Edit content' : 'New content'}</p><h2 id="cms-form-title">{definition.title}</h2></div><button className="icon-button" type="button" onClick={onClose} aria-label="Close form"><X size={19} /></button></header>
        <form className="cms-form" onSubmit={submit}>
          {definition.fields.map((field) => {
            const kind = field.kind ?? 'text'
            const value = values[field.key] ?? ''
            if (kind === 'boolean') return (
              <label className="cms-checkbox" key={field.key}>
                <input type="checkbox" checked={Boolean(value)} onChange={(event) => setValues({ ...values, [field.key]: event.target.checked })} />
                <span>{field.label}</span>
              </label>
            )
            const common = {
              id: field.key,
              required: field.required,
              value: String(value),
              onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setValues({ ...values, [field.key]: event.target.value }),
            }
            return (
              <label className="cms-field" key={field.key} htmlFor={field.key}>
                <span>{field.label}{field.required && <b> *</b>}</span>
                {kind === 'textarea' || kind === 'list' || kind === 'json' ? (
                  <textarea {...common} rows={kind === 'json' || kind === 'list' ? 5 : 3} spellCheck={kind !== 'json'} />
                ) : kind === 'status' ? (
                  <select {...common}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select>
                ) : kind === 'select' && field.key === 'category_id' ? (
                  <select {...common}><option value="">Uncategorized</option>{categories?.map((category) => <option key={category.id} value={category.id}>{String(category.name ?? '')}</option>)}</select>
                ) : (
                  <input {...common} type={kind === 'url' ? 'url' : kind === 'date' ? 'date' : kind === 'number' ? 'number' : 'text'} />
                )}
              </label>
            )
          })}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="cms-form-actions"><button className="button button-secondary" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button></div>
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
    },
  })
  const deleteCategory = useMutation({
    mutationFn: (id: string) => adminService.remove('skill_categories', id),
    onSuccess: async (auditWarning) => {
      setNotice(auditWarning ? `Category deleted, but activity logging failed: ${auditWarning}` : 'Category deleted.')
      await queryClient.invalidateQueries({ queryKey: ['admin-content', 'skill_categories'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-content', 'skills'] })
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
  const pageRows = filtered.slice(page * pageSize, (page + 1) * pageSize)
  const visibleFields = definition.fields.filter((field) => field.key !== 'content' && field.key !== 'full_description' && field.key !== 'responsibilities' && field.key !== 'achievements')
  const hasStatus = definition.fields.some((field) => field.key === 'status')

  const save = (values: Partial<AdminRecord>) => mutation.mutate({ values, id: editing?.id })
  const confirmDelete = (row: AdminRecord) => {
    if (window.confirm(`Delete "${String(row.title ?? row.name ?? row.section_key ?? row.id)}"? This cannot be undone.`)) {
      remove.mutate(row.id)
    }
  }

  if (!isSupabaseConfigured) return <DatabaseUnavailable />
  return (
    <section>
      <div className="page-heading">
        <div><p className="eyebrow">Content management</p><h1>{definition.title}</h1></div>
        <button className="button button-primary" type="button" onClick={() => setEditing(null)}><Plus size={16} /> Add {definition.title.replace(/s$/, '')}</button>
      </div>
      {notice && <p className="cms-notice" role="status"><Check size={16} />{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss"><X size={14} /></button></p>}
      {mutation.error && <p className="form-error" role="alert">Save failed: {errorText(mutation.error)}</p>}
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
          <div className="category-list">{categories.data?.map((category) => (
            <span key={category.id}>{String(category.name)}<button type="button" onClick={() => { if (window.confirm(`Delete category "${String(category.name)}"? Skills assigned to it will become uncategorized.`)) deleteCategory.mutate(category.id) }} aria-label={`Delete ${String(category.name)}`}><X size={14} /></button></span>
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
                <td><div className="row-actions"><button type="button" onClick={() => setEditing(row)} aria-label="Edit record"><Edit3 size={16} /></button><button type="button" className="danger-action" onClick={() => confirmDelete(row)} disabled={remove.isPending} aria-label="Delete record"><Trash2 size={16} /></button></div></td>
              </tr>
            ))}</tbody>
          </table>
        ) : <div className="cms-empty"><FileText size={25} /><strong>{filtered.length ? 'No results on this page' : `No ${definition.title.toLowerCase()} found`}</strong><p>Create a record to manage published content.</p></div>}
      </div>
      <div className="cms-pagination"><span>{filtered.length} record{filtered.length === 1 ? '' : 's'}</span><div><button type="button" className="button button-secondary" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</button><span>Page {page + 1} of {pageCount}</span><button type="button" className="button button-secondary" disabled={page + 1 >= pageCount} onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}>Next</button></div></div>
      {editing !== undefined && <ContentForm definition={definition} initialRecord={editing ?? undefined} categories={categories.data} busy={mutation.isPending} onClose={() => setEditing(undefined)} onSave={save} />}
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
      { key: 'profile_image_url', label: 'Profile image URL', kind: 'url' },
      { key: 'location', label: 'Location' },
      { key: 'email', label: 'Public email' },
      { key: 'phone', label: 'Phone' },
      { key: 'availability_status', label: 'Availability status', required: true },
    ],
  }
  const saveMutation = useMutation({
    mutationFn: (values: Partial<AdminRecord>) => adminService.saveProfile(values, profile.data?.id),
    onSuccess: async (auditWarning) => {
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
      <div className="page-heading"><div><p className="eyebrow">Content management</p><h1>Profile</h1></div><button className="button button-primary" type="button" onClick={() => setEditing(true)}><Edit3 size={16} /> {row ? 'Edit profile' : 'Create profile'}</button></div>
      {notice && <p className="cms-notice" role="status">{notice}</p>}
      {saveMutation.error && <p className="form-error" role="alert">{errorText(saveMutation.error)}</p>}
      {profile.isLoading ? <div className="cms-loading"><LoaderCircle className="spin" /> Loading profile...</div> : row ? (
        <article className="profile-summary"><div className="profile-avatar">{row.profile_image_url ? <img src={String(row.profile_image_url)} alt="" /> : 'CO'}</div><div><h2>{String(row.full_name)}</h2><p>{String(row.professional_title)}</p><p>{String(row.email ?? '')} · {String(row.location ?? '')}</p><span className="status-badge status-published">{String(row.availability_status)}</span></div></article>
      ) : <div className="cms-empty"><FileText size={25} /><strong>No profile yet</strong><p>Create the public profile to populate the homepage.</p></div>}
      {editing && <ContentForm definition={definition} initialRecord={row ?? undefined} busy={saveMutation.isPending} onClose={() => setEditing(false)} onSave={(values) => saveMutation.mutate(values)} />}
    </section>
  )
}

function MessagesModule() {
  const queryClient = useQueryClient()
  const messages = useQuery({ queryKey: ['admin-messages'], queryFn: () => adminService.messages() })
  const [notice, setNotice] = useState('')
  const mutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { is_read?: boolean; is_archived?: boolean } }) => adminService.updateMessage(id, patch),
    onSuccess: async (auditWarning) => {
      setNotice(auditWarning ? `Message updated, but activity logging failed: ${auditWarning}` : 'Message updated.')
      await queryClient.invalidateQueries({ queryKey: ['admin-messages'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-activity'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-overview'] })
    },
  })
  const remove = useMutation({
    mutationFn: (id: string) => adminService.remove('contact_messages', id),
    onSuccess: async (auditWarning) => {
      setNotice(auditWarning ? `Message deleted, but activity logging failed: ${auditWarning}` : 'Message deleted.')
      await queryClient.invalidateQueries({ queryKey: ['admin-messages'] })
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
      {notice && <p className="cms-notice" role="status">{notice}</p>}
      <div className="cms-toolbar"><label className="cms-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search messages" /></label><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All messages</option><option value="unread">Unread</option><option value="archived">Archived</option></select></div>
      {messages.isLoading ? <div className="cms-loading"><LoaderCircle className="spin" />Loading messages...</div> : rows.length ? <div className="message-list">{rows.map((row) => (
        <article className={row.is_read ? 'message-card' : 'message-card is-unread'} key={row.id}>
          <div className="message-card-heading"><div><h2>{String(row.subject || 'No subject')}</h2><p>{String(row.full_name)} · <a href={`mailto:${String(row.email)}`}>{String(row.email)}</a></p></div><time>{new Date(String(row.created_at)).toLocaleString()}</time></div>
          <p className="message-body">{String(row.message)}</p>
          <div className="row-actions"><button className="button button-secondary" type="button" onClick={() => mutation.mutate({ id: row.id, patch: { is_read: !row.is_read } })}>{row.is_read ? 'Mark unread' : 'Mark read'}</button><button className="button button-secondary" type="button" onClick={() => mutation.mutate({ id: row.id, patch: { is_archived: !row.is_archived } })}><Archive size={14} />{row.is_archived ? 'Unarchive' : 'Archive'}</button><button className="danger-action" type="button" aria-label="Delete message" onClick={() => { if (window.confirm('Delete this message?')) remove.mutate(row.id) }}><Trash2 size={16} /></button></div>
        </article>
      ))}</div> : <div className="cms-empty"><FileText size={25} /><strong>No messages</strong><p>Messages submitted through the public contact form appear here.</p></div>}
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
    const validation = uploadValidation(file, accepted, bucket === 'profile-media' ? 5 * 1024 * 1024 : 20 * 1024 * 1024)
    if (validation) {
      setError(validation)
      return
    }
    setError('')
    setUploading(true)
    try {
      const path = await adminService.upload(bucket, file)
      let auditWarning: string | null = null
      if (resumeOnly) {
        auditWarning = await adminService.save('resume_versions', {
          file_name: file.name,
          storage_path: path,
          file_size: file.size,
          is_published: false,
          is_visible: true,
        })
      } else {
        auditWarning = await adminService.registerAsset(file, bucket, path)
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-assets', table] })
      await queryClient.invalidateQueries({ queryKey: ['admin-activity'] })
      if (resumeOnly) await invalidatePublicQueries(queryClient, 'resume_versions')
      setNotice(auditWarning ? `${file.name} uploaded, but activity logging failed: ${auditWarning}` : `${file.name} uploaded.`)
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setUploading(false)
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

  const removeAsset = async (row: AdminRecord) => {
    if (!window.confirm(`Delete "${String(row.file_name ?? row.storage_path)}"?`)) return
    setError('')
    try {
      if (resumeOnly) {
        const auditWarning = await adminService.removeResume(row.id, String(row.storage_path), Boolean(row.is_published))
        if (auditWarning) setNotice(`CV deleted, but activity logging failed: ${auditWarning}`)
      } else {
        const assetBucket = String(row.bucket_name)
        const auditWarning = await adminService.deleteAsset(row.id, assetBucket, String(row.storage_path))
        if (auditWarning) setNotice(`Asset deleted, but activity logging failed: ${auditWarning}`)
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-assets', table] })
      if (resumeOnly) await invalidatePublicQueries(queryClient, 'resume_versions')
    } catch (reason) {
      setError(errorText(reason))
    }
  }

  if (!isSupabaseConfigured) return <DatabaseUnavailable />
  if (assets.error) return <QueryError error={assets.error} />
  return (
    <section>
      <div className="page-heading"><div><p className="eyebrow">{resumeOnly ? 'Current CV' : 'Storage'}</p><h1>{resumeOnly ? 'Resume' : 'Media library'}</h1></div><div className="media-upload-controls">{resumeOnly && <Link className="button button-secondary" to="/admin/resume/preview"><FileText size={16} /> Generate CV</Link>}{!resumeOnly && <select aria-label="Upload destination bucket" value={bucket} onChange={(event) => setBucket(event.target.value)}><option value="profile-media">Profile media (public)</option><option value="project-media">Project media (public)</option><option value="certificates">Certificates (public)</option><option value="documents">Documents (public)</option><option value="private-uploads">Private uploads</option></select>}<label className="button button-primary upload-button"><Upload size={16} />{uploading ? 'Uploading...' : resumeOnly ? 'Upload CV' : 'Upload file'}<input type="file" accept={resumeOnly ? 'application/pdf' : undefined} onChange={selectFile} disabled={uploading} /></label></div></div>
      <p className="upload-hint">{resumeOnly ? 'PDF only, maximum 20 MB. Unpublished CV files stay private and are copied to the public documents bucket only when published.' : 'Choose a destination. Files in public buckets are publicly readable; keep draft/private files in Private uploads.'}</p>
      {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="cms-notice" role="status">{notice}</p>}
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
                <button className="danger-action" type="button" onClick={() => void removeAsset(row)} aria-label="Delete file"><Trash2 size={16} /></button>
              </div>
            </article>
          )
        })}</div>
      ) : <div className="cms-empty"><FileText size={25} /><strong>No files uploaded</strong><p>Uploaded files will be listed here.</p></div>}
      {preview && <div className="cms-modal-backdrop" role="presentation"><section className="cms-modal" role="dialog" aria-modal="true"><header><h2>Asset details</h2><button className="icon-button" onClick={() => setPreview(null)} aria-label="Close"><X size={18} /></button></header><dl className="asset-details"><dt>Name</dt><dd>{String(preview.file_name)}</dd><dt>Bucket</dt><dd>{String(preview.bucket_name)}</dd><dt>Path</dt><dd>{String(preview.storage_path)}</dd><dt>Type</dt><dd>{String(preview.mime_type)}</dd>{getPublicStorageUrl(String(preview.bucket_name), String(preview.storage_path)) && <><dt>Public URL</dt><dd><a className="text-link" href={getPublicStorageUrl(String(preview.bucket_name), String(preview.storage_path))!} target="_blank" rel="noreferrer">Open file <Eye size={14} /></a></dd></>}</dl>{preview.bucket_name === 'private-uploads' && <PrivateAssetPreview bucket={String(preview.bucket_name)} path={String(preview.storage_path)} />}</section></div>}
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
  const restore = useMutation({
    mutationFn: (revisionId: string) => adminService.restoreRevision(revisionId),
    onSuccess: async (auditWarning) => {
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
      {notice && <p className="cms-notice" role="status">{notice}</p>}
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
              <button className="button button-secondary" type="button" disabled={restore.isPending} onClick={() => { if (window.confirm(`Restore this previous version of "${title}"?`)) restore.mutate(row.id) }}><History size={15} /> Restore</button>
            </article>
          )
        })}</div>
      ) : <div className="cms-empty"><History size={25} /><strong>No previous versions</strong><p>Revisions appear when you edit or delete supported content.</p></div>}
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
