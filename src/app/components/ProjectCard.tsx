import { ArrowRight, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getProjectOpenUrl } from '../../lib/projectPreview'
import type { Project } from '../../types/database'
import { GitHubMark } from './SocialLinks'
import { ProjectPreviewFrame } from './ProjectPreviewFrame'

export type ProjectCardData = Pick<
  Project,
  | 'id'
  | 'slug'
  | 'title'
  | 'short_description'
  | 'category'
  | 'main_image_url'
  | 'technologies'
  | 'github_url'
  | 'live_url'
  | 'is_featured'
  | 'preview_enabled'
  | 'preview_url'
  | 'preview_type'
  | 'preview_height'
  | 'preview_interaction_enabled'
  | 'preview_fallback_image'
  | 'preview_loading_message'
  | 'preview_external_link'
>

export function ProjectCard({ project }: { project: ProjectCardData }) {
  const visibleTech = project.technologies.slice(0, 3)
  const extraTechCount = Math.max(0, project.technologies.length - visibleTech.length)
  const projectUrl = getProjectOpenUrl(project)
  const hasConfiguredPreview = project.preview_enabled && project.preview_type !== 'disabled'

  return (
    <article className="project-card">
      {hasConfiguredPreview ? (
        <div className="project-card-media has-live-preview">
          <ProjectPreviewFrame project={project} title={project.title} />
          {project.is_featured && <span className="project-featured-badge">Featured</span>}
        </div>
      ) : (
        <Link className="project-card-media" to={`/projects/${project.slug}`} aria-label={`View ${project.title} details`}>
          {project.main_image_url
            ? <img src={project.main_image_url} alt={`${project.title} project screenshot`} loading="lazy" />
            : <div className="project-image-placeholder"><span>&lt;/&gt;</span></div>}
          {project.is_featured && <span className="project-featured-badge">Featured</span>}
        </Link>
      )}
      <div className="project-card-body">
        {project.category && <p className="project-category">{project.category}</p>}
        <h3>
          <Link className="project-card-title-link" to={`/projects/${project.slug}`}>{project.title}</Link>
        </h3>
        <p className="project-card-summary">{project.short_description || 'Practical technical project built for real-world reliability.'}</p>
        <div className="technology-list">
          {visibleTech.map((technology) => <span key={technology}>{technology}</span>)}
          {extraTechCount > 0 && <span className="tech-overflow">+{extraTechCount}</span>}
        </div>
        <div className="project-card-footer">
          <Link className="text-link" to={`/projects/${project.slug}`}>Case study <ArrowRight size={14} /></Link>
          <div className="project-card-actions">
            {projectUrl && (
              <a className="button button-primary project-full-project" href={projectUrl} target="_blank" rel="noreferrer">
                View Full Project <ExternalLink size={14} />
              </a>
            )}
            <div className="project-quick-links">
              {project.github_url && (
                <a className="project-icon-link" href={project.github_url} target="_blank" rel="noreferrer" aria-label={`${project.title} source code on GitHub`} title="Source code">
                  <GitHubMark size={14} />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
