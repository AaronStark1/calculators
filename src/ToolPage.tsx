import type { ReactNode } from 'react'
import PrismStage from './webgl/PrismStage'
import './styles/tool.css'

interface ToolPageProps {
  /** Short category line above the title; also names the page region. */
  eyebrow: string
  title: string
  sub: string
  /** Card width: a single column, a compact keypad, or two columns. */
  size?: 'default' | 'compact' | 'wide'
  children: ReactNode
}

/**
 * The frame every calculator shares: the prism engine as an ambient
 * background, and a frosted card holding the title block and the tool.
 */
const ToolPage = ({ eyebrow, title, sub, size = 'default', children }: ToolPageProps) => (
  <section className="hero tool" aria-label={eyebrow}>
    {/* Same engine as the landing hero, turned down so the tool stays the
        subject: dimmer bloom, gentler tilt, slower idle drift. */}
    <PrismStage intensity={0.4} orbit={0.4} />

    <div className="tool-wrap">
      <div className={`glass-card ${size}`}>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="tool-title" data-prism data-text={title}>{title}</h1>
        <p className="tool-sub">{sub}</p>
        {children}
      </div>
    </div>
  </section>
)

export default ToolPage
