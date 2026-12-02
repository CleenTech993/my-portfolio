import { ExternalLink, Globe, Mail, Play } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { isSupabaseConfigured } from '../../lib/supabase'
import { portfolioService } from '../../services/portfolio'

export function GitHubMark({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  )
}

function LinkedInMark({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  )
}

function FacebookMark({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13.5 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.6 1.6-1.6h1.7V3.5c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.2H7.3V13h2.8v8h3.4Z" />
    </svg>
  )
}

function InstagramMark({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  )
}

function XMark({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.9 2h3l-6.55 7.49L23 22h-6.1l-4.77-7.17L5.86 22H2.84l7-8.01L2.5 2h6.25l4.3 6.56L18.9 2Zm-1.07 18h1.66L7.76 3.9H5.98z" />
    </svg>
  )
}

function getPlatformKey(platform: string, url: string) {
  const value = `${platform} ${url}`.toLowerCase()
  if (value.includes('facebook')) return 'facebook'
  if (value.includes('instagram')) return 'instagram'
  if (value.includes('linkedin')) return 'linkedin'
  if (value.includes('github')) return 'github'
  if (value.includes('youtube') || value.includes('youtu.be')) return 'youtube'
  if (value.includes('x.com') || value.includes('twitter')) return 'x'
  if (value.includes('tiktok')) return 'tiktok'
  if (value.includes('whatsapp') || value.includes('wa.me')) return 'whatsapp'
  if (value.includes('telegram') || value.includes('t.me')) return 'telegram'
  if (value.includes('behance')) return 'behance'
  if (value.includes('dribbble')) return 'dribbble'
  if (value.includes('medium')) return 'medium'
  if (value.includes('dev.to')) return 'devto'
  if (value.includes('stackoverflow')) return 'stackoverflow'
  if (value.includes('reddit')) return 'reddit'
  if (value.includes('pinterest')) return 'pinterest'
  if (value.includes('mail') || url.startsWith('mailto:')) return 'email'
  if (value.includes('portfolio') || value.includes('website') || value.includes('blog')) return 'website'
  return 'other'
}

function getPlatformIcon(platformKey: string) {
  if (platformKey === 'facebook') return <FacebookMark size={17} />
  if (platformKey === 'instagram') return <InstagramMark size={17} />
  if (platformKey === 'github') return <GitHubMark size={17} />
  if (platformKey === 'linkedin') return <LinkedInMark size={17} />
  if (platformKey === 'email') return <Mail size={17} />
  if (platformKey === 'youtube') return <Play size={17} />
  if (platformKey === 'x') return <XMark size={17} />
  if (platformKey === 'website') return <Globe size={17} />
  return <ExternalLink size={17} />
}

export function SocialLinks({ className = 'social-row' }: { className?: string }) {
  const links = useQuery({
    queryKey: ['social-links'],
    queryFn: () => portfolioService.getSocialLinks(),
    enabled: isSupabaseConfigured,
  })

  if (!links.data?.length) {
    return (
      <div className={className} aria-label="Social links">
        <a href="mailto:hello@clintonochieng.com" aria-label="Email" title="Email" data-platform="email">
          <Mail size={17} />
        </a>
        <a href="https://github.com/" target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub" data-platform="github">
          <GitHubMark size={17} />
        </a>
        <a href="https://linkedin.com/" target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn" data-platform="linkedin">
          <LinkedInMark size={17} />
        </a>
      </div>
    )
  }

  return (
    <div className={className} aria-label="Social links">
      {links.data.map((link) => {
        const isMail = link.url.startsWith('mailto:') || link.platform.toLowerCase().includes('mail')
        const platformKey = getPlatformKey(link.platform, link.url)
        return (
          <a
            key={link.id}
            href={link.url}
            target={isMail ? undefined : '_blank'}
            rel={isMail ? undefined : 'noreferrer'}
            aria-label={link.platform}
            title={link.platform}
            data-platform={platformKey}
          >
            {getPlatformIcon(platformKey)}
          </a>
        )
      })}
    </div>
  )
}
