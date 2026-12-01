import { BriefcaseBusiness, CodeXml, ExternalLink, Globe, Mail, Play } from 'lucide-react'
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

function getPlatformIcon(platform: string, url: string) {
  const value = `${platform} ${url}`.toLowerCase()
  if (value.includes('github')) return <GitHubMark size={17} />
  if (value.includes('linkedin')) return <LinkedInMark size={17} />
  if (value.includes('mail') || value.startsWith('mailto:')) return <Mail size={17} />
  if (value.includes('youtube')) return <Play size={17} />
  if (value.includes('x.com') || value.includes('twitter')) return <CodeXml size={17} />
  if (value.includes('portfolio') || value.includes('website') || value.includes('blog')) return <Globe size={17} />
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
        <a href="mailto:hello@clintonochieng.com" aria-label="Email" title="Email">
          <Mail size={17} />
        </a>
        <a href="https://github.com/" target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub">
          <GitHubMark size={17} />
        </a>
        <a href="https://linkedin.com/" target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn">
          <BriefcaseBusiness size={17} />
        </a>
      </div>
    )
  }

  return (
    <div className={className} aria-label="Social links">
      {links.data.map((link) => {
        const isMail = link.url.startsWith('mailto:') || link.platform.toLowerCase().includes('mail')
        return (
          <a
            key={link.id}
            href={link.url}
            target={isMail ? undefined : '_blank'}
            rel={isMail ? undefined : 'noreferrer'}
            aria-label={link.platform}
            title={link.platform}
          >
            {getPlatformIcon(link.platform, link.url)}
          </a>
        )
      })}
    </div>
  )
}
