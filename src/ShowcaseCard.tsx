import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { Tool } from './constants'
import './ShowcaseCard.css'

interface ShowcaseCardProps {
  tool: Tool
  /** Position in the grid; sets the stagger of the scroll-in entrance. */
  index: number
}

const FALLBACK_ICON = 'M12 3v18M3 12h18'

/** One stroked 24×24 path per route. */
const ICONS: Record<string, string> = {
  '/bmi': 'M12 3v18M3 12h18', // scale/axis cross
  '/calculator': 'M6 4h12v4H6zM6 12h4M14 12h4M6 16h4M14 16h4',
  '/age': 'M12 3a9 9 0 1 1 0 18A9 9 0 0 1 12 3zM12 7v5l3 3',
  '/budget': 'M3 6h18M3 12h18M3 18h18',
  '/emi': 'M12 3v2M12 19v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M2 12h2M20 12h2',
}

/**
 * A landing showcase card: what one calculator does, and a link to it. It
 * renders hidden; LandingPage adds `.visible` when it scrolls into view.
 */
const ShowcaseCard = ({ tool, index }: ShowcaseCardProps) => (
  <article
    className="sc-card"
    style={{ '--accent': `var(--${tool.accent})`, '--delay': `${index * 0.08}s` } as CSSProperties}
    data-index={index}
  >
    <div className="sc-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
        strokeLinecap="round" strokeLinejoin="round">
        <path d={ICONS[tool.to] ?? FALLBACK_ICON} />
      </svg>
    </div>

    <p className="sc-eyebrow">{tool.hint}</p>

    <h2 className="sc-title" data-prism-glow>
      {tool.label}
    </h2>

    <p className="sc-desc">{tool.description}</p>

    <Link to={tool.to} className="sc-link" aria-label={`Open ${tool.label} calculator`}>
      Open →
    </Link>
  </article>
)

export default ShowcaseCard
