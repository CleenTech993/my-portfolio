import { supabase } from '../lib/supabase'
import type { AnalyticsSummary, JsonValue } from '../types/database'

export type UploadProgressHandler = (percent: number) => void

export type AdminTable =
  | 'profiles'
  | 'site_settings'
  | 'homepage_sections'
  | 'projects'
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
  | 'content_revisions'
  | 'resume_versions'

export type AdminValue = JsonValue
export type AdminRecord = { id: string; [key: string]: AdminValue }

function client() {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

async function recordAction(action: string, entityType: string, entityId?: string) {
  const { data: userData, error: userError } = await client().auth.getUser()
  if (userError) return userError.message
  if (!userData.user) return 'No authenticated administrator was found.'
  const { error } = await client().from('admin_activity_logs').insert({
    admin_user_id: userData.user.id,
    action,
    entity_type: entityType,
    entity_id: entityId ?? null,
  })
  return error?.message ?? null
}

export const adminService = {
  async overview() {
    const results = await Promise.all([
      client().from('projects').select('id', { count: 'exact', head: true }).eq('status', 'published'),
      client().from('skills').select('id', { count: 'exact', head: true }),
      client().from('experiences').select('id', { count: 'exact', head: true }),
      client().from('certifications').select('id', { count: 'exact', head: true }),
      client().from('contact_messages').select('id', { count: 'exact', head: true }),
      client().from('contact_messages').select('id', { count: 'exact', head: true }).eq('is_read', false).eq('is_archived', false),
      client().from('admin_activity_logs').select('*').order('created_at', { ascending: false }).limit(5),
    ])
    const failed = results.find((result) => result.error)
    if (failed?.error) throw failed.error
    return {
      publishedProjects: results[0].count ?? 0,
      skills: results[1].count ?? 0,
      experiences: results[2].count ?? 0,
      certifications: results[3].count ?? 0,
      messages: results[4].count ?? 0,
      unreadMessages: results[5].count ?? 0,
      activity: (results[6].data ?? []) as unknown as AdminRecord[],
    }
  },

  async analytics(days = 30): Promise<AnalyticsSummary> {
    const { data, error } = await client().rpc('admin_analytics', { days })
    if (error) throw error
    return data as unknown as AnalyticsSummary
  },

  async unreadMessageCount() {
    const { count, error } = await client()
      .from('contact_messages')
      .select('id', { count: 'exact', head: true })
      .eq('is_read', false)
      .eq('is_archived', false)
    if (error) throw error
    return count ?? 0
  },

  async list(table: AdminTable): Promise<AdminRecord[]> {
    if (table === 'site_settings') {
      const { data, error } = await client()
        .from(table)
        .select('*')
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .limit(1)
      if (error) throw error
      return (data ?? []) as unknown as AdminRecord[]
    }

    const { data, error } = await client()
      .from(table)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(table === 'content_revisions' ? 100 : 500)
    if (error) throw error
    return (data ?? []) as unknown as AdminRecord[]
  },

  async save(table: AdminTable, record: Partial<AdminRecord>, id?: string): Promise<string | null> {
    const { id: ignoredId, ...payload } = record
    void ignoredId
    if (id) {
      const { data, error } = await client()
        .from(table)
        .update(payload as never)
        .eq('id', id)
        .select('*')
        .maybeSingle()
      if (error) throw error
      if (!data) throw new Error('No record was updated. Reload the content and try again.')
      const saved = data as unknown as AdminRecord
      const mismatch = Object.entries(payload).find(([key, value]) => (
        key !== 'content'
        && JSON.stringify(saved[key] ?? null) !== JSON.stringify(value ?? null)
      ))
      if (mismatch) {
        throw new Error(`The "${mismatch[0]}" field did not save. Apply pending database migrations, then try again.`)
      }
    } else {
      const { error } = await client().from(table).insert(payload as never)
      if (error) throw error
    }
    return recordAction(id ? 'updated' : 'created', table, id)
  },

  async remove(table: AdminTable, id: string): Promise<string | null> {
    const { data, error } = await client()
      .from(table)
      .delete()
      .eq('id', id)
      .select('id')
      .maybeSingle()
    if (error) throw error
    if (!data) throw new Error('No record was deleted. Reload the content and try again.')
    return recordAction('deleted', table, id)
  },

  async restoreRevision(revisionId: string) {
    const { error } = await client().rpc('restore_content_revision', { revision_id: revisionId })
    if (error) throw error
    return recordAction('restored_revision', 'content_revision', revisionId)
  },

  async getProfile(): Promise<AdminRecord | null> {
    const { data, error } = await client()
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(1)
      .maybeSingle()
    if (error) throw error
    return data as unknown as AdminRecord | null
  },

  async getHomepageSection(sectionKey: string) {
    const { data, error } = await client()
      .from('homepage_sections')
      .select('*')
      .eq('section_key', sectionKey)
      .maybeSingle()
    if (error) throw error
    return data
  },

  async saveHomepageHero(
    payload: {
      title: string
      subtitle: string
      content: Record<string, JsonValue>
      is_visible: boolean
      status: 'draft' | 'published' | 'archived'
    },
    id?: string,
  ): Promise<string | null> {
    if (id) {
      return this.save('homepage_sections', payload, id)
    }
    const { data, error } = await client()
      .from('homepage_sections')
      .upsert(
        {
          section_key: 'hero',
          display_order: 0,
          ...payload,
        },
        { onConflict: 'section_key' },
      )
      .select('id')
      .single()
    if (error) throw error
    return recordAction(payload.status === 'published' ? 'published' : 'updated', 'homepage_sections', data?.id)
  },

  async saveProfile(
    record: Partial<AdminRecord>,
    id?: string,
  ): Promise<{ profile: AdminRecord; auditWarning: string | null }> {
    const { id: ignoredId, ...payload } = record
    void ignoredId
    const verifyLocation = (profile: AdminRecord) => {
      if ('location' in payload && profile.location !== payload.location) {
        throw new Error('The saved profile location does not match the value entered. Please try saving again.')
      }
      return profile
    }

    if (id) {
      const { data, error } = await client()
        .from('profiles')
        .update(payload as never)
        .eq('id', id)
        .select('*')
        .maybeSingle()
      if (error) throw error
      if (!data) throw new Error('Profile was not updated. Reload the profile and try again.')
      const profile = verifyLocation(data as unknown as AdminRecord)
      const auditWarning = await recordAction('updated', 'profiles', profile.id)
      return { profile, auditWarning }
    }

    const { data, error } = await client()
      .from('profiles')
      .insert(payload as never)
      .select('*')
      .single()
    if (error) throw error
    const profile = verifyLocation(data as unknown as AdminRecord)
    const auditWarning = await recordAction('created', 'profiles', profile.id)
    return { profile, auditWarning }
  },

  async messages(): Promise<AdminRecord[]> {
    const { data, error } = await client()
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as unknown as AdminRecord[]
  },

  async updateMessage(id: string, patch: { is_read?: boolean; is_archived?: boolean }) {
    const { data, error } = await client()
      .from('contact_messages')
      .update(patch)
      .eq('id', id)
      .select('id')
      .maybeSingle()
    if (error) throw error
    if (!data) throw new Error('No message was updated. Reload the inbox and try again.')
    return recordAction('updated', 'contact_message', id)
  },

  async upload(bucket: string, file: File, onProgress?: UploadProgressHandler) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
    const path = `${crypto.randomUUID()}-${safeName}`
    if (onProgress) {
      const { data: sessionData, error: sessionError } = await client().auth.getSession()
      if (sessionError) throw sessionError
      if (!sessionData.session) throw new Error('Sign in before uploading files.')

      const baseUrl = import.meta.env.VITE_SUPABASE_URL.replace(/\/+$/, '')
      const endpoint = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeURIComponent(path)}`
      return new Promise<string>((resolve, reject) => {
        const request = new XMLHttpRequest()
        request.open('POST', endpoint)
        request.setRequestHeader('Authorization', `Bearer ${sessionData.session.access_token}`)
        request.setRequestHeader('apikey', import.meta.env.VITE_SUPABASE_ANON_KEY)
        request.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
        request.setRequestHeader('cache-control', '3600')
        request.setRequestHeader('x-upsert', 'false')
        request.upload.onprogress = (event) => {
          if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
        }
        request.onerror = () => reject(new Error('The upload failed due to a network error.'))
        request.onabort = () => reject(new Error('The upload was cancelled.'))
        request.onload = () => {
          if (request.status >= 200 && request.status < 300) {
            onProgress(100)
            resolve(path)
            return
          }
          let message = `Upload failed (HTTP ${request.status}).`
          try {
            const response: unknown = JSON.parse(request.responseText)
            if (response && typeof response === 'object' && 'message' in response && typeof response.message === 'string') {
              message = response.message
            }
          } catch {
            if (request.responseText) message = request.responseText
          }
          reject(new Error(message))
        }
        request.send(file)
      })
    }

    const { data, error } = await client().storage.from(bucket).upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    })
    if (error) throw error
    return data.path
  },

  async projectImages(projectId: string): Promise<ProjectImageRecord[]> {
    const { data, error } = await client()
      .from('project_images')
      .select('*')
      .eq('project_id', projectId)
      .order('display_order')
    if (error) throw error
    return (data ?? []) as unknown as ProjectImageRecord[]
  },

  async addProjectImage(projectId: string, imageUrl: string, altText: string, displayOrder: number) {
    const { error } = await client().from('project_images').insert({
      project_id: projectId,
      image_url: imageUrl,
      alt_text: altText.trim() || null,
      display_order: displayOrder,
    })
    if (error) throw error
    return recordAction('added_gallery_image', 'project', projectId)
  },

  async reorderProjectImages(projectId: string, imageIds: string[]) {
    const { error } = await client().rpc('reorder_project_images', {
      p_project_id: projectId,
      p_image_ids: imageIds,
    })
    if (error) throw error
    return recordAction('reordered_gallery_images', 'project', projectId)
  },

  async updateProjectImageAltText(id: string, altText: string) {
    const { error } = await client().from('project_images').update({ alt_text: altText.trim() || null }).eq('id', id)
    if (error) throw error
    return recordAction('updated_gallery_image_alt_text', 'project_image', id)
  },

  async removeProjectImage(id: string) {
    const { error } = await client().from('project_images').delete().eq('id', id)
    if (error) throw error
    return recordAction('removed_gallery_image', 'project_image', id)
  },

  async createSignedUrl(bucket: string, path: string) {
    const { data, error } = await client().storage.from(bucket).createSignedUrl(path, 60)
    if (error) throw error
    return data.signedUrl
  },

  async registerAsset(file: File, bucket: string, storagePath: string) {
    const { error } = await client().from('media_assets').insert({
      file_name: file.name,
      storage_path: storagePath,
      bucket_name: bucket,
      mime_type: file.type,
      file_size: file.size,
    })
    if (error) throw error
    return recordAction('uploaded', 'media_asset')
  },

  async deleteAsset(id: string, bucket: string, path: string) {
    if (bucket === 'project-media') {
      const imageUrl = client().storage.from(bucket).getPublicUrl(path).data.publicUrl
      const [galleryReferences, mainImageReferences] = await Promise.all([
        client().from('project_images').select('id', { count: 'exact', head: true }).eq('image_url', imageUrl),
        client().from('projects').select('id', { count: 'exact', head: true }).eq('main_image_url', imageUrl),
      ])
      const referenceError = galleryReferences.error ?? mainImageReferences.error
      if (referenceError) throw referenceError
      if ((galleryReferences.count ?? 0) > 0 || (mainImageReferences.count ?? 0) > 0) {
        throw new Error('This image is in use by a project. Remove its project references before deleting the media asset.')
      }
    } else if (bucket === 'profile-media') {
      const imageUrl = client().storage.from(bucket).getPublicUrl(path).data.publicUrl
      const [profileReferences, logoReferences, socialPreviewReferences] = await Promise.all([
        client().from('profiles').select('id', { count: 'exact', head: true }).eq('profile_image_url', imageUrl),
        client().from('site_settings').select('id', { count: 'exact', head: true }).eq('website_logo_url', imageUrl),
        client().from('site_settings').select('id', { count: 'exact', head: true }).eq('default_og_image_url', imageUrl),
      ])
      const referenceError = profileReferences.error ?? logoReferences.error ?? socialPreviewReferences.error
      if (referenceError) throw referenceError
      if ((profileReferences.count ?? 0) > 0 || (logoReferences.count ?? 0) > 0 || (socialPreviewReferences.count ?? 0) > 0) {
        throw new Error('This image is in use by the profile or site settings. Remove those references before deleting the media asset.')
      }
    }

    const storageResult = await client().storage.from(bucket).remove([path])
    if (storageResult.error) throw storageResult.error
    const { error } = await client().from('media_assets').delete().eq('id', id)
    if (error) throw error
    return recordAction('deleted', 'media_asset', id)
  },

  async publishResume(id: string, path: string, shouldPublish = true) {
    const storage = client().storage
    if (shouldPublish) {
      const { data: file, error: downloadError } = await storage.from('private-uploads').download(path)
      if (downloadError) throw downloadError
      const { error: uploadError } = await storage.from('documents').upload(path, file, {
        contentType: 'application/pdf',
        upsert: true,
      })
      if (uploadError) throw uploadError
    } else {
      const { error: removeError } = await storage.from('documents').remove([path])
      if (removeError) throw removeError
    }

    const { error } = await client().rpc('publish_resume', {
      version_id: id,
      should_publish: shouldPublish,
    })
    if (error) {
      if (shouldPublish) await storage.from('documents').remove([path])
      throw error
    }
    return recordAction(shouldPublish ? 'published' : 'unpublished', 'resume_version', id)
  },

  async removeResume(id: string, path: string, isPublished: boolean) {
    if (isPublished) {
      const publicResult = await client().storage.from('documents').remove([path])
      if (publicResult.error) throw publicResult.error
    }
    const privateResult = await client().storage.from('private-uploads').remove([path])
    if (privateResult.error) throw privateResult.error
    const { error } = await client().from('resume_versions').delete().eq('id', id)
    if (error) throw error
    return recordAction('deleted', 'resume_version', id)
  },
}

export interface ProjectImageRecord {
  id: string
  project_id: string
  image_url: string
  alt_text: string | null
  display_order: number
  created_at: string
}
