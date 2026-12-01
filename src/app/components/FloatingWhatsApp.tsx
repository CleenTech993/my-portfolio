import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Send, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { isSupabaseConfigured } from '../../lib/supabase'
import { portfolioService } from '../../services/portfolio'

function WhatsAppIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.76 14.12c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.93-4.37-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.14 1.01-2.43.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2.01.89 2.16.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.34 1.44.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.19-.29.39-.24.66-.14.27.1 1.7.8 1.99.95.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
    </svg>
  )
}

function normalizePhoneForWhatsApp(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, '')
  if (!digits) return null
  if (digits.startsWith('0') && digits.length === 10) {
    return `254${digits.slice(1)}`
  }
  return digits.length >= 7 ? digits : null
}

function buildWhatsAppHref(baseUrl: string | null, message: string): string | null {
  if (!baseUrl) return null
  const encoded = encodeURIComponent(message.trim() || "Hi, I'd like to connect regarding your portfolio.")
  try {
    const parsed = new URL(baseUrl)
    if (parsed.hostname.includes('wa.me') || parsed.hostname.includes('whatsapp.com')) {
      parsed.searchParams.set('text', message.trim() || "Hi, I'd like to connect regarding your portfolio.")
      return parsed.toString()
    }
    return baseUrl
  } catch {
    return `${baseUrl}?text=${encoded}`
  }
}

export function FloatingWhatsApp() {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState("Hi Clinton, I came across your portfolio and I'd love to discuss an opportunity.")
  const wrapperRef = useRef<HTMLDivElement | null>(null)

  const profile = useQuery({
    queryKey: ['profile'],
    queryFn: () => portfolioService.getProfile(),
    enabled: isSupabaseConfigured,
  })
  const socialLinks = useQuery({
    queryKey: ['social-links'],
    queryFn: () => portfolioService.getSocialLinks(),
    enabled: isSupabaseConfigured,
  })

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  const baseWhatsAppUrl = useMemo(() => {
    const linkMatch = socialLinks.data?.find((item) => {
      const target = `${item.platform} ${item.url}`.toLowerCase()
      return target.includes('whatsapp') || target.includes('wa.me')
    })
    if (linkMatch?.url) return linkMatch.url

    const phone = profile.data?.phone?.trim()
    if (!phone) return null
    const digits = normalizePhoneForWhatsApp(phone)
    return digits ? `https://wa.me/${digits}` : null
  }, [socialLinks.data, profile.data?.phone])

  const ownerName = profile.data?.full_name || 'Clinton Ochieng'
  const availability = profile.data?.availability_status || 'Available for opportunities'
  const href = buildWhatsAppHref(baseWhatsAppUrl, message)

  return (
    <div className="floating-whatsapp-wrap" ref={wrapperRef}>
      {open && (
        <section
          className="whatsapp-popover"
          role="dialog"
          aria-modal="false"
          aria-label="Quick WhatsApp chat"
        >
          <header className="whatsapp-popover-head">
            <div className="whatsapp-popover-identity">
              <span className="whatsapp-popover-badge" aria-hidden="true">
                <WhatsAppIcon size={18} />
              </span>
              <div>
                <strong>{ownerName}</strong>
                <small><span className="wa-status-dot" /> {availability}</small>
              </div>
            </div>
            <button
              type="button"
              className="whatsapp-close"
              onClick={() => setOpen(false)}
              aria-label="Close WhatsApp chat"
            >
              <X size={16} />
            </button>
          </header>

          <div className="whatsapp-popover-body">
            {href ? (
              <>
                <p className="whatsapp-prompt">Send a quick message directly on WhatsApp:</p>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  aria-label="WhatsApp message"
                  placeholder="Write your message..."
                />
                <a
                  className="whatsapp-send-btn"
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setOpen(false)}
                >
                  <Send size={15} /> Start WhatsApp Chat
                </a>
              </>
            ) : (
              <div className="whatsapp-fallback">
                <p>Direct WhatsApp number is not configured yet. Add your phone in Admin Profile or reach out via the contact form.</p>
                <Link className="button button-primary" to="/contact" onClick={() => setOpen(false)}>
                  Open contact form <ArrowRight size={15} />
                </Link>
              </div>
            )}
          </div>
        </section>
      )}

      <button
        type="button"
        className={open ? 'floating-whatsapp is-open' : 'floating-whatsapp'}
        aria-expanded={open}
        aria-label="Chat on WhatsApp"
        title="Chat on WhatsApp"
        onClick={() => setOpen((current) => !current)}
      >
        {open ? <X size={22} /> : <WhatsAppIcon size={24} />}
      </button>
    </div>
  )
}
