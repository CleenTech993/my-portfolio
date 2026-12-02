import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ExternalLink, LoaderCircle } from 'lucide-react'
import {
  getProjectOpenUrl,
  getProjectPreviewHeight,
  getTrustedPreviewUrl,
  type ProjectPreviewSettings,
} from '../../lib/projectPreview'

type Props = {
  project: ProjectPreviewSettings
  title: string
  eager?: boolean
}

export function ProjectPreviewFrame({ project, title, eager = false }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [viewportState, setViewportState] = useState(() => ({
    near: eager || typeof IntersectionObserver === 'undefined',
    generation: 0,
  }))
  const [frameResult, setFrameResult] = useState<{ key: string; state: 'loaded' | 'error' } | null>(null)
  const nearViewport = viewportState.near
  const previewUrl = project.preview_enabled && project.preview_type === 'iframe'
    ? getTrustedPreviewUrl(project.preview_url ?? '', typeof window === 'undefined' ? undefined : window.location.origin)
    : null
  const frameKey = `${previewUrl ?? ''}:${viewportState.generation}`
  const frameState = frameResult?.key === frameKey ? frameResult.state : 'loading'
  const openUrl = getProjectOpenUrl(project)
  const fallbackImage = project.preview_fallback_image || project.main_image_url
  const isFrameRequested = project.preview_enabled && project.preview_type === 'iframe'
  const height = getProjectPreviewHeight(project.preview_height)

  useEffect(() => {
    if (eager || typeof IntersectionObserver === 'undefined') return

    const element = containerRef.current
    if (!element) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setViewportState((current) => current.near === entry.isIntersecting
          ? current
          : { near: entry.isIntersecting, generation: current.generation + 1 })
      },
      { rootMargin: '480px 0px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [eager])

  useEffect(() => {
    if (!previewUrl || !nearViewport || frameState !== 'loading') return
    const timeout = window.setTimeout(() => setFrameResult({ key: frameKey, state: 'error' }), 18_000)
    return () => window.clearTimeout(timeout)
  }, [previewUrl, nearViewport, frameState, frameKey])

  const unavailable = isFrameRequested && (!previewUrl || frameState === 'error')
  const showFrame = Boolean(previewUrl && nearViewport && frameState !== 'error')

  return (
    <div
      className="project-preview-shell"
      ref={containerRef}
      style={{ '--project-preview-height': `${height}px` } as CSSProperties}
    >
      <div className="project-preview-toolbar">
        <span className="project-preview-lights" aria-hidden="true"><i /><i /><i /></span>
        <span className="project-preview-caption">{title}</span>
        {openUrl && (
          <a className="project-preview-open" href={openUrl} target="_blank" rel="noreferrer" aria-label={`Open ${title} in a new tab`}>
            <ExternalLink size={13} /> Open
          </a>
        )}
      </div>
      <div className={`project-preview-viewport${showFrame ? ' is-embedded' : ''}`}>
        {showFrame ? (
          <>
            <iframe
              className="project-preview-iframe"
              src={previewUrl ?? undefined}
              title={`${title} live application preview`}
              loading={eager ? 'eager' : 'lazy'}
              sandbox={project.preview_interaction_enabled ? 'allow-forms allow-scripts allow-popups' : 'allow-scripts'}
              referrerPolicy="no-referrer"
              tabIndex={project.preview_interaction_enabled ? 0 : -1}
              style={{ pointerEvents: project.preview_interaction_enabled ? 'auto' : 'none' }}
              onLoad={() => setFrameResult({ key: frameKey, state: 'loaded' })}
              onError={() => setFrameResult({ key: frameKey, state: 'error' })}
            />
            {frameState === 'loading' && (
              <div className="project-preview-loading" role="status" aria-live="polite">
                <LoaderCircle size={19} className="spin" />
                <span>{project.preview_loading_message || 'Loading project preview...'}</span>
              </div>
            )}
          </>
        ) : fallbackImage ? (
          <div className="project-preview-fallback">
            <img src={fallbackImage} alt={`${title} ${project.preview_fallback_image ? 'preview fallback' : 'project screenshot'}`} loading="lazy" />
            <div className="project-preview-fallback-message">
              <span>{unavailable ? 'Embedded preview unavailable' : project.preview_type === 'external_link' ? 'Live demo' : project.preview_fallback_image ? 'Preview image' : 'Project screenshot'}</span>
              <small>{unavailable || project.preview_type === 'external_link' ? 'Opens securely in a new tab' : !nearViewport && isFrameRequested ? 'Interactive preview loads as you scroll to this card' : 'Preview image'}</small>
            </div>
          </div>
        ) : (
          <div className="project-preview-placeholder">
            <span>{unavailable ? 'Live preview unavailable' : project.preview_type === 'external_link' ? 'Live project opens separately' : 'Preview not configured'}</span>
            {unavailable && <small>Check the HTTPS URL and whether the project host permits embedding.</small>}
            {!nearViewport && isFrameRequested && <small>Preview loads as you scroll to this card.</small>}
          </div>
        )}
      </div>
      {isFrameRequested && (
        <p className="project-preview-note">
          Embedded previews depend on the project host&apos;s security policy. If blocked, open the project in a new tab.
        </p>
      )}
      {openUrl && (
        <a className="project-preview-mobile-open" href={openUrl} target="_blank" rel="noreferrer">
          Open live preview <ExternalLink size={14} />
        </a>
      )}
    </div>
  )
}
