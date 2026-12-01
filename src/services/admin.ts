import { supabase } from '../lib/supabase'
import type { AnalyticsSummary, JsonValue } from '../types/database'

export type AdminTable =
  | 'profiles'
  | 'site_settings'
  | 'homepage_sections'
  | 'projects'
  | 'experiences'
  | 'skill_categories'
  | 'skills'
  | 'education'
  | 'certifications'
  | 'achievements'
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
    const query = client().from(table)
    const result = id
      ? await query.update(payload as never).eq('id', id)
      : await query.insert(payload as never)
    if (result.error) throw result.error
    return recordAction(id ? 'updated' : 'created', table, id)
  },

  async remove(table: AdminTable, id: string): Promise<string | null> {
    const { error } = await client().from(table).delete().eq('id', id)
    if (error) throw error
    return recordAction('deleted', table, id)
  },

  async restoreRevision(revisionId: string) {
    const { error } = await client().rpc('restore_content_revision', { revision_id: revisionId })
    if (error) throw error
    return recordAction('restored_revision', 'content_revision', revisionId)
  },

  async getProfile(): Promise<AdminRecord | null> {
    const { data, error } = await client().from('profiles').select('*').limit(1).maybeSingle()
    if (error) throw error
    return data as unknown as AdminRecord | null
  },

  async saveProfile(record: Partial<AdminRecord>, id?: string) {
    return this.save('profiles', record, id)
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
    const { error } = await client().from('contact_messages').update(patch).eq('id', id)
    if (error) throw error
    return recordAction('updated', 'contact_message', id)
  },

  async upload(bucket: string, file: File) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
    const path = `${crypto.randomUUID()}-${safeName}`
    const { data, error } = await client().storage.from(bucket).upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    })
    if (error) throw error
    return data.path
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
