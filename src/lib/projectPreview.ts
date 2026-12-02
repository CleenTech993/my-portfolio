import type { Project } from '../types/database'

export type ProjectPreviewSettings = Pick<
  Project,
  | 'preview_enabled'
  | 'preview_url'
  | 'preview_type'
  | 'preview_height'
  | 'preview_interaction_enabled'
  | 'preview_fallback_image'
  | 'preview_loading_message'
  | 'preview_external_link'
  | 'main_image_url'
  | 'live_url'
>

function isPublicHostname(hostname: string) {
  const host = hostname.toLowerCase().replace(/\.$/, '')
  if (!host.includes('.') || host.startsWith('[') || /^\d+(?:\.\d+){3}$/.test(host)) return false
  if (host === 'localhost' || /\.(localhost|local|internal|test|invalid|example)$/.test(host)) return false
  return true
}

function containsCredentialParameters(url: URL) {
  const sensitiveKey = /^(access_token|refresh_token|id_token|token|auth|authorization|session|session_id|sessionid|api_key|apikey|key|secret|password|client_secret|signature|sig|jwt|code)$/i
  const hashContent = url.hash.replace(/^#/, '')
  const hashQuery = hashContent.includes('?') ? hashContent.slice(hashContent.lastIndexOf('?') + 1) : hashContent
  return Array.from(url.searchParams.keys()).some((key) => sensitiveKey.test(key))
    || Array.from(new URLSearchParams(hashQuery).keys()).some((key) => sensitiveKey.test(key))
}

export function getTrustedPreviewUrl(value: string, currentOrigin?: string): string | null {
  try {
    const url = new URL(value)
    if (
      url.protocol !== 'https:'
      || url.username
      || url.password
      || !isPublicHostname(url.hostname)
      || containsCredentialParameters(url)
    ) return null
    if (currentOrigin && url.origin === currentOrigin) return null
    return url.href
  } catch {
    return null
  }
}

function getPublicWebUrl(value: string | null) {
  if (!value) return null
  try {
    const url = new URL(value)
    if (
      !['https:', 'http:'].includes(url.protocol)
      || url.username
      || url.password
      || !isPublicHostname(url.hostname)
      || containsCredentialParameters(url)
    ) return null
    return url.href
  } catch {
    return null
  }
}

export function getProjectOpenUrl(project: Pick<ProjectPreviewSettings, 'preview_external_link' | 'live_url' | 'preview_url'>) {
  return getTrustedPreviewUrl(project.preview_external_link ?? '')
    ?? getPublicWebUrl(project.live_url)
    ?? getTrustedPreviewUrl(project.preview_url ?? '')
}

export function getProjectPreviewHeight(height: number) {
  if (!Number.isInteger(height) || height < 280 || height > 900) return 520
  return height
}
