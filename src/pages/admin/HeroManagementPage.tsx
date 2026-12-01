import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown, ArrowUp, Check, ExternalLink, Eye, LoaderCircle, Plus, RotateCcw,
  Save, Sparkles, Trash2, X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Typewriter } from '../../app/components/Typewriter'
import {
  DEFAULT_HERO_CONFIG,
  resolveHeroConfig,
  serializeHeroContent,
  type HeroTypewriterConfig,
} from '../../lib/heroConfig'
import { isSupabaseConfigured } from '../../lib/supabase'
import { adminService } from '../../services/admin'
import type { HomepageSection, PublishStatus } from '../../types/database'

function HeroEditorForm({
  initialSection,
  initialConfig,
}: {
  initialSection: HomepageSection | null
  initialConfig: HeroTypewriterConfig
}) {
  const queryClient = useQueryClient()
  const [config, setConfig] = useState<HeroTypewriterConfig>(initialConfig)
  const [newPhrase, setNewPhrase] = useState('')
  const [notice, setNotice] = useState('')

  const saveMutation = useMutation({
    mutationFn: async (nextStatus: PublishStatus) => {
      const payloadConfig: HeroTypewriterConfig = { ...config, status: nextStatus }
      const warning = await adminService.saveHomepageHero(
        {
          title: payloadConfig.ownerName.trim() || DEFAULT_HERO_CONFIG.ownerName,
          subtitle: payloadConfig.introParagraph.trim(),
          content: serializeHeroContent(payloadConfig),
          is_visible: payloadConfig.isVisible,
          status: nextStatus,
        },
        initialSection?.id,
      )
      return { warning, nextStatus }
    },
    onSuccess: async ({ warning, nextStatus }) => {
      setConfig((current) => ({ ...current, status: nextStatus }))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-hero-section'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-content', 'homepage_sections'] }),
        queryClient.invalidateQueries({ queryKey: ['homepage-sections'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-activity'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
      ])
      const verb = nextStatus === 'published' ? 'Hero settings published to homepage.' : 'Hero draft saved.'
      setNotice(warning ? `${verb} Activity logging failed: ${warning}` : verb)
    },
  })

  const addPhrase = () => {
    const trimmed = newPhrase.trim()
    if (!trimmed) return
    setConfig((current) => ({
      ...current,
      phrases: [...current.phrases, trimmed],
    }))
    setNewPhrase('')
  }

  const updatePhrase = (index: number, value: string) => {
    setConfig((current) => ({
      ...current,
      phrases: current.phrases.map((item, idx) => (idx === index ? value : item)),
    }))
  }

  const movePhrase = (index: number, offset: -1 | 1) => {
    const target = index + offset
    if (target < 0 || target >= config.phrases.length) return
    setConfig((current) => {
      const next = [...current.phrases]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return { ...current, phrases: next }
    })
  }

  const deletePhrase = (index: number) => {
    setConfig((current) => ({
      ...current,
      phrases: current.phrases.filter((_, idx) => idx !== index),
    }))
  }

  const submitForm = (event: FormEvent) => {
    event.preventDefault()
    saveMutation.mutate('published')
  }

  const activePhrases = config.phrases.map((phrase) => phrase.trim()).filter(Boolean)

  return (
    <section className="hero-admin-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Homepage Hero Management</p>
          <h1>Hero &amp; Typewriter</h1>
        </div>
        <div className="dashboard-quick-actions">
          <Link className="button button-secondary" to="/" target="_blank" rel="noreferrer">
            <ExternalLink size={15} /> View homepage
          </Link>
          <button
            className="button button-secondary"
            type="button"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate('draft')}
          >
            <Save size={15} /> Save draft
          </button>
          <button
            className="button button-primary"
            type="button"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate('published')}
          >
            <Sparkles size={15} /> {saveMutation.isPending ? 'Saving...' : 'Publish changes'}
          </button>
        </div>
      </div>

      {notice && (
        <p className="cms-notice" role="status">
          <Check size={16} />
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss notification">
            <X size={14} />
          </button>
        </p>
      )}

      {saveMutation.error && (
        <p className="form-error" role="alert">
          Unable to save hero settings: {saveMutation.error instanceof Error ? saveMutation.error.message : 'Please try again.'}
        </p>
      )}

      <article className="hero-live-preview-card" aria-label="Live hero preview">
        <div className="hero-preview-toolbar">
          <div className="hero-preview-title">
            <Eye size={15} />
            <span>Live preview</span>
            <span className={`status-badge status-${config.status}`}>{config.status}</span>
            {!config.isVisible && <span className="status-badge status-archived">Hidden</span>}
          </div>
          <button
            type="button"
            className="button button-ghost hero-reset-btn"
            onClick={() => setConfig({ ...DEFAULT_HERO_CONFIG, status: config.status })}
          >
            <RotateCcw size={14} /> Reset defaults
          </button>
        </div>

        <div className="hero-preview-stage">
          <p className="eyebrow hero-greeting">{config.greeting || "Hello, I'm"}</p>
          <h2>{config.ownerName || 'Clinton Ochieng.'}</h2>
          <p className="hero-typewriter-line hero-preview-typewriter">
            {config.prefix.trim() && <span className="hero-typewriter-prefix">{config.prefix.trim()} </span>}
            <Typewriter
              phrases={activePhrases}
              enabled={config.typingEnabled}
              typingSpeedMs={config.typingSpeedMs}
              deletingSpeedMs={config.deletingSpeedMs}
              pauseDurationMs={config.pauseDurationMs}
              fallbackText="Add a rotating phrase below"
            />
          </p>
          <p className="hero-preview-intro">{config.introParagraph || 'Your introductory paragraph appears here.'}</p>
        </div>
      </article>

      <form className="hero-admin-grid" onSubmit={submitForm}>
        <article className="dashboard-card hero-admin-panel">
          <div className="card-heading">
            <h2>Hero introduction copy</h2>
          </div>
          <div className="hero-admin-panel-body">
            <div className="hero-copy-fields">
              <label className="cms-field">
                <span>Main greeting</span>
                <input
                  value={config.greeting}
                  onChange={(event) => setConfig((current) => ({ ...current, greeting: event.target.value }))}
                  placeholder="Hello, I'm"
                  required
                />
              </label>
              <label className="cms-field">
                <span>Owner&apos;s name</span>
                <input
                  value={config.ownerName}
                  onChange={(event) => setConfig((current) => ({ ...current, ownerName: event.target.value }))}
                  placeholder="Clinton Ochieng."
                  required
                />
              </label>
            </div>

            <label className="cms-field">
              <span>Animated line prefix</span>
              <input
                value={config.prefix}
                onChange={(event) => setConfig((current) => ({ ...current, prefix: event.target.value }))}
                placeholder="I'm a"
              />
            </label>

            <label className="cms-field">
              <span>Introductory paragraph</span>
              <textarea
                rows={4}
                value={config.introParagraph}
                onChange={(event) => setConfig((current) => ({ ...current, introParagraph: event.target.value }))}
                placeholder="Write a clear, concise introduction for visitors and recruiters..."
              />
            </label>

            <label className="cms-checkbox">
              <input
                type="checkbox"
                checked={config.isVisible}
                onChange={(event) => setConfig((current) => ({ ...current, isVisible: event.target.checked }))}
              />
              <span>Show hero section on homepage</span>
            </label>
          </div>
        </article>

        <article className="dashboard-card hero-admin-panel">
          <div className="card-heading">
            <h2>Typewriter animation controls</h2>
          </div>
          <div className="hero-admin-panel-body">
            <label className="hero-toggle-row">
              <div>
                <strong>Enable typing animation</strong>
                <small>When disabled (or when visitor prefers reduced motion), the first phrase is shown statically.</small>
              </div>
              <input
                type="checkbox"
                checked={config.typingEnabled}
                onChange={(event) => setConfig((current) => ({ ...current, typingEnabled: event.target.checked }))}
              />
            </label>

            <label className="hero-range-field">
              <div className="label-between">
                <span>Typing speed</span>
                <code>{config.typingSpeedMs} ms / char</code>
              </div>
              <input
                type="range"
                min={20}
                max={240}
                step={5}
                value={config.typingSpeedMs}
                onChange={(event) => setConfig((current) => ({ ...current, typingSpeedMs: Number(event.target.value) }))}
              />
            </label>

            <label className="hero-range-field">
              <div className="label-between">
                <span>Deleting speed</span>
                <code>{config.deletingSpeedMs} ms / char</code>
              </div>
              <input
                type="range"
                min={15}
                max={200}
                step={3}
                value={config.deletingSpeedMs}
                onChange={(event) => setConfig((current) => ({ ...current, deletingSpeedMs: Number(event.target.value) }))}
              />
            </label>

            <label className="hero-range-field">
              <div className="label-between">
                <span>Pause duration</span>
                <code>{config.pauseDurationMs} ms</code>
              </div>
              <input
                type="range"
                min={400}
                max={5000}
                step={100}
                value={config.pauseDurationMs}
                onChange={(event) => setConfig((current) => ({ ...current, pauseDurationMs: Number(event.target.value) }))}
              />
            </label>
          </div>
        </article>

        <article className="dashboard-card hero-admin-panel hero-phrases-panel">
          <div className="card-heading">
            <h2>Rotating phrases ({config.phrases.length})</h2>
          </div>
          <div className="hero-admin-panel-body">
            <div className="phrase-add-row">
              <input
                value={newPhrase}
                onChange={(event) => setNewPhrase(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    addPhrase()
                  }
                }}
                placeholder="Add a rotating role or specialty (e.g. Cloud Support Engineer)"
                aria-label="New rotating phrase"
              />
              <button className="button button-secondary" type="button" onClick={addPhrase} disabled={!newPhrase.trim()}>
                <Plus size={16} /> Add phrase
              </button>
            </div>

            {config.phrases.length > 0 ? (
              <ul className="phrase-list">
                {config.phrases.map((phrase, index) => (
                  <li className="phrase-item" key={index}>
                    <span className="phrase-index">{String(index + 1).padStart(2, '0')}</span>
                    <input
                      value={phrase}
                      onChange={(event) => updatePhrase(index, event.target.value)}
                      aria-label={`Phrase ${index + 1}`}
                      placeholder="Enter phrase"
                    />
                    <div className="row-actions">
                      <button
                        type="button"
                        aria-label={`Move phrase ${index + 1} up`}
                        disabled={index === 0}
                        onClick={() => movePhrase(index, -1)}
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move phrase ${index + 1} down`}
                        disabled={index === config.phrases.length - 1}
                        onClick={() => movePhrase(index, 1)}
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        type="button"
                        className="danger-action"
                        aria-label={`Delete phrase ${index + 1}`}
                        onClick={() => deletePhrase(index)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="cms-empty hero-phrases-empty">
                <Sparkles size={22} />
                <strong>No rotating phrases configured</strong>
                <p>Add one or more phrases above to animate the hero introduction.</p>
              </div>
            )}
          </div>
        </article>
      </form>
    </section>
  )
}

export function HeroManagementPage() {
  const heroQuery = useQuery({
    queryKey: ['admin-hero-section'],
    queryFn: () => adminService.getHomepageSection('hero'),
    enabled: isSupabaseConfigured,
  })
  const profileQuery = useQuery({
    queryKey: ['admin-profile'],
    queryFn: () => adminService.getProfile(),
    enabled: isSupabaseConfigured,
  })

  if (!isSupabaseConfigured) {
    return (
      <div className="configuration-panel">
        <span className="status-dot" />
        <div>
          <h2>Supabase configuration required</h2>
          <p>Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to manage and publish hero settings.</p>
        </div>
      </div>
    )
  }

  if (heroQuery.error) {
    return (
      <div className="configuration-panel error-panel" role="alert">
        <span className="status-dot" />
        <div>
          <h2>Unable to load hero settings</h2>
          <p>{heroQuery.error instanceof Error ? heroQuery.error.message : 'Please check your connection.'}</p>
        </div>
      </div>
    )
  }

  if (heroQuery.isLoading || profileQuery.isLoading) {
    return (
      <div className="cms-loading">
        <LoaderCircle className="spin" size={20} /> Loading hero settings...
      </div>
    )
  }

  const section = (heroQuery.data ?? null) as HomepageSection | null
  const resolved = resolveHeroConfig(section ?? undefined, profileQuery.data as never)

  return (
    <HeroEditorForm
      key={section?.updated_at ?? 'new-hero'}
      initialSection={section}
      initialConfig={resolved}
    />
  )
}
