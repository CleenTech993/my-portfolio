import { memo, useEffect, useMemo, useState } from 'react'

export interface TypewriterProps {
  phrases: string[]
  enabled?: boolean
  typingSpeedMs?: number
  deletingSpeedMs?: number
  pauseDurationMs?: number
  fallbackText?: string
  className?: string
  cursorClassName?: string
}

interface TypewriterState {
  phraseIndex: number
  charCount: number
  phase: 'typing' | 'deleting'
}

const INITIAL_STATE: TypewriterState = {
  phraseIndex: 0,
  charCount: 0,
  phase: 'typing',
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches)
    mediaQuery.addEventListener('change', onChange)
    return () => mediaQuery.removeEventListener('change', onChange)
  }, [])

  return reduced
}

export const Typewriter = memo(function Typewriter({
  phrases,
  enabled = true,
  typingSpeedMs = 75,
  deletingSpeedMs = 42,
  pauseDurationMs = 1800,
  fallbackText = '',
  className = 'typewriter-text',
  cursorClassName = 'typewriter-cursor',
}: TypewriterProps) {
  const prefersReducedMotion = usePrefersReducedMotion()
  const phraseSignature = phrases.map((phrase) => phrase.trim()).filter(Boolean).join('\u0000')
  const cleanPhrases = useMemo(
    () => (phraseSignature ? phraseSignature.split('\u0000') : []),
    [phraseSignature],
  )

  const [state, setState] = useState<TypewriterState>(INITIAL_STATE)

  const shouldAnimate = enabled && cleanPhrases.length > 0
  const safeIndex = cleanPhrases.length > 0 ? state.phraseIndex % cleanPhrases.length : 0
  const currentPhrase = cleanPhrases[safeIndex] ?? fallbackText
  const safeCharCount = Math.min(state.charCount, currentPhrase.length)

  const effectiveTypingMs = prefersReducedMotion ? Math.max(typingSpeedMs, 95) : typingSpeedMs
  const effectiveDeletingMs = prefersReducedMotion ? Math.max(deletingSpeedMs, 55) : deletingSpeedMs
  const effectivePauseMs = prefersReducedMotion ? Math.max(pauseDurationMs, 2200) : pauseDurationMs

  useEffect(() => {
    if (!shouldAnimate) return

    const totalPhrases = cleanPhrases.length
    const activePhrase = cleanPhrases[safeIndex] ?? ''
    const delay = state.phase === 'typing'
      ? (safeCharCount >= activePhrase.length ? effectivePauseMs : effectiveTypingMs)
      : (safeCharCount <= 0 ? Math.max(180, effectiveTypingMs) : effectiveDeletingMs)

    const timerId = window.setTimeout(() => {
      setState((previous) => {
        const index = previous.phraseIndex % totalPhrases
        const target = cleanPhrases[index] ?? ''
        const chars = Math.min(previous.charCount, target.length)

        if (previous.phase === 'typing') {
          if (chars < target.length) {
            return { phraseIndex: index, charCount: chars + 1, phase: 'typing' }
          }
          return { phraseIndex: index, charCount: chars, phase: 'deleting' }
        }

        if (chars > 0) {
          return { phraseIndex: index, charCount: chars - 1, phase: 'deleting' }
        }

        return {
          phraseIndex: (index + 1) % totalPhrases,
          charCount: 0,
          phase: 'typing',
        }
      })
    }, Math.max(15, delay))

    return () => window.clearTimeout(timerId)
  }, [
    shouldAnimate,
    cleanPhrases,
    safeIndex,
    safeCharCount,
    state.phase,
    effectiveTypingMs,
    effectiveDeletingMs,
    effectivePauseMs,
  ])

  if (cleanPhrases.length === 0) {
    return fallbackText ? <span className={className}>{fallbackText}</span> : null
  }

  const displayedText = shouldAnimate ? currentPhrase.slice(0, safeCharCount) : cleanPhrases[0]
  const isPaused = shouldAnimate && state.phase === 'typing' && safeCharCount >= currentPhrase.length

  return (
    <span className="typewriter-slot" aria-label={currentPhrase}>
      <span className={className} aria-hidden={shouldAnimate}>
        {displayedText}
      </span>
      {shouldAnimate && (
        <span
          className={isPaused ? `${cursorClassName} is-paused` : cursorClassName}
          aria-hidden="true"
        />
      )}
    </span>
  )
})
