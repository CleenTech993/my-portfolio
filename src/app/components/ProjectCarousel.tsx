import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ProjectCard, type ProjectCardData } from './ProjectCard'

export function ProjectCarousel({ projects }: { projects: ProjectCardData[] }) {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(projects.length > 1)

  const syncScrollState = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const { scrollLeft, scrollWidth, clientWidth } = track
    setCanPrev(scrollLeft > 4)
    setCanNext(scrollLeft + clientWidth < scrollWidth - 4)

    const slides = Array.from(track.children) as HTMLElement[]
    if (!slides.length) return
    let nearestIndex = 0
    let nearestDistance = Number.POSITIVE_INFINITY
    for (let i = 0; i < slides.length; i++) {
      const distance = Math.abs(slides[i].offsetLeft - scrollLeft)
      if (distance < nearestDistance) {
        nearestDistance = distance
        nearestIndex = i
      }
    }
    setActiveIndex(nearestIndex)
  }, [])

  useEffect(() => {
    syncScrollState()
    const track = trackRef.current
    if (!track || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => syncScrollState())
    observer.observe(track)
    return () => observer.disconnect()
  }, [projects.length, syncScrollState])

  const scrollToSlide = (index: number) => {
    const track = trackRef.current
    if (!track) return
    const clamped = Math.max(0, Math.min(projects.length - 1, index))
    const slide = track.children[clamped] as HTMLElement | undefined
    if (!slide) return
    track.scrollTo({ left: slide.offsetLeft, behavior: 'smooth' })
  }

  const stepByPage = (direction: -1 | 1) => {
    const track = trackRef.current
    if (!track) return
    const firstSlide = track.children[0] as HTMLElement | undefined
    const slideWidth = firstSlide ? firstSlide.getBoundingClientRect().width + 16 : track.clientWidth * 0.85
    const delta = Math.max(slideWidth, track.clientWidth * 0.72) * direction
    track.scrollBy({ left: delta, behavior: 'smooth' })
  }

  return (
    <div className="project-carousel" role="region" aria-roledescription="carousel" aria-label="Featured projects">
      <div
        ref={trackRef}
        className="carousel-track"
        onScroll={syncScrollState}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault()
            stepByPage(1)
          } else if (event.key === 'ArrowLeft') {
            event.preventDefault()
            stepByPage(-1)
          }
        }}
      >
        {projects.map((project) => (
          <div className="carousel-slide" key={project.id}>
            <ProjectCard project={project} />
          </div>
        ))}
      </div>

      {(canPrev || canNext || projects.length > 1) && (
        <div className="carousel-footer">
          <div className="carousel-dots" role="tablist" aria-label="Select project slide">
            {projects.map((project, index) => (
              <button
                key={project.id}
                type="button"
                role="tab"
                aria-selected={index === activeIndex}
                aria-label={`Show ${project.title}`}
                className={index === activeIndex ? 'carousel-dot is-active' : 'carousel-dot'}
                onClick={() => scrollToSlide(index)}
              />
            ))}
          </div>

          <div className="carousel-controls">
            <button
              type="button"
              className="carousel-btn"
              onClick={() => stepByPage(-1)}
              disabled={!canPrev}
              aria-label="Previous projects"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              className="carousel-btn"
              onClick={() => stepByPage(1)}
              disabled={!canNext}
              aria-label="Next projects"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
