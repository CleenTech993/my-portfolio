import type { HomepageSection, JsonValue, Profile, PublishStatus } from '../types/database'

export interface HeroTypewriterConfig {
  greeting: string
  ownerName: string
  prefix: string
  introParagraph: string
  phrases: string[]
  typingEnabled: boolean
  typingSpeedMs: number
  deletingSpeedMs: number
  pauseDurationMs: number
  isVisible: boolean
  status: PublishStatus
}

export const DEFAULT_HERO_PHRASES = [
  'Software Developer',
  'ICT & Network Specialist',
  'AI Data Annotation Specialist',
  'Digital Skills Trainer',
  'Technology Enthusiast',
]

export const DEFAULT_HERO_CONFIG: HeroTypewriterConfig = {
  greeting: "Hello, I'm",
  ownerName: 'Clinton Ochieng.',
  prefix: "I'm a",
  introParagraph: 'I create practical digital solutions, support resilient ICT infrastructure, and help people use technology with confidence.',
  phrases: DEFAULT_HERO_PHRASES,
  typingEnabled: true,
  typingSpeedMs: 75,
  deletingSpeedMs: 42,
  pauseDurationMs: 1800,
  isVisible: true,
  status: 'published',
}

function asObject(value: JsonValue | undefined): Record<string, JsonValue> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, JsonValue>
  }
  return {}
}

function asString(value: JsonValue | undefined): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function asNumber(value: JsonValue | undefined, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.round(value)))
}

export function resolveHeroConfig(
  heroSection: HomepageSection | undefined,
  owner?: Profile | null,
): HeroTypewriterConfig {
  const content = asObject(heroSection?.content)
  const hasPhrasesArray = Array.isArray(content.phrases)
  const parsedPhrases = hasPhrasesArray
    ? (content.phrases as JsonValue[])
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean)
    : DEFAULT_HERO_PHRASES

  const greeting = asString(content.greeting) ?? DEFAULT_HERO_CONFIG.greeting
  const legacyTitle = heroSection?.title?.trim()
  const ownerName = asString(content.owner_name)
    ?? (legacyTitle && legacyTitle.length <= 56 ? legacyTitle : undefined)
    ?? (owner?.full_name ? `${owner.full_name.replace(/\.+$/, '')}.` : undefined)
    ?? DEFAULT_HERO_CONFIG.ownerName

  const prefix = typeof content.prefix === 'string'
    ? content.prefix.trim()
    : DEFAULT_HERO_CONFIG.prefix

  const introParagraph = asString(content.intro_paragraph)
    ?? heroSection?.subtitle?.trim()
    ?? owner?.introduction?.trim()
    ?? owner?.biography?.trim()
    ?? DEFAULT_HERO_CONFIG.introParagraph

  const typingEnabled = typeof content.typing_enabled === 'boolean'
    ? content.typing_enabled
    : DEFAULT_HERO_CONFIG.typingEnabled

  return {
    greeting,
    ownerName,
    prefix,
    introParagraph,
    phrases: parsedPhrases,
    typingEnabled,
    typingSpeedMs: asNumber(content.typing_speed_ms, DEFAULT_HERO_CONFIG.typingSpeedMs, 20, 300),
    deletingSpeedMs: asNumber(content.deleting_speed_ms, DEFAULT_HERO_CONFIG.deletingSpeedMs, 15, 250),
    pauseDurationMs: asNumber(content.pause_duration_ms, DEFAULT_HERO_CONFIG.pauseDurationMs, 300, 6000),
    isVisible: heroSection?.is_visible ?? true,
    status: heroSection?.status ?? 'published',
  }
}

export function serializeHeroContent(config: HeroTypewriterConfig): Record<string, JsonValue> {
  return {
    greeting: config.greeting.trim() || DEFAULT_HERO_CONFIG.greeting,
    owner_name: config.ownerName.trim() || DEFAULT_HERO_CONFIG.ownerName,
    prefix: config.prefix.trim(),
    intro_paragraph: config.introParagraph.trim(),
    phrases: config.phrases.map((phrase) => phrase.trim()).filter(Boolean),
    typing_enabled: config.typingEnabled,
    typing_speed_ms: config.typingSpeedMs,
    deleting_speed_ms: config.deletingSpeedMs,
    pause_duration_ms: config.pauseDurationMs,
  }
}
