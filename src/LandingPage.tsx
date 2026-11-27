import { Fragment, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import PrismStage from './webgl/PrismStage'
import ShowcaseCard from './ShowcaseCard'
import { TOOLS } from './constants'
import { usePageTitle } from './usePageTitle'
import './LandingPage.css'

interface FeatureTab {
  label: string
  /** Text shown on the command line, and what the copy button copies. */
  cmd: string
  /** Route the command line links to. */
  to: string
}

// One tab per calculator: Biometrics, Arithmetic, Age, Budget, EMI.
const TABS: readonly FeatureTab[] = TOOLS.map(({ label, cmd, to }) => ({ label, cmd, to }))

const SWAP_MS = 160
const COPIED_MS = 1400
/** Share of a showcase card that must be on screen before it is revealed. */
const REVEAL_THRESHOLD = 0.12

const LandingPage = () => {
  usePageTitle('calc — Five calculators, one premium interface')

  const copyRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const swapTimer = useRef(0)
  const copiedTimer = useRef(0)
  const gridRef = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState(0)
  // The command line trails the selected tab by the length of the swap fade.
  const [shown, setShown] = useState(0)
  const [swapping, setSwapping] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(
    () => () => {
      window.clearTimeout(swapTimer.current)
      window.clearTimeout(copiedTimer.current)
    },
    [],
  )

  // Reveal each showcase card the first time it scrolls into view.
  useEffect(() => {
    const cards = Array.from(gridRef.current?.querySelectorAll<HTMLElement>('.sc-card') ?? [])
    if (!cards.length) return
    // No observer (old browsers, jsdom): show the cards rather than hide them.
    if (!('IntersectionObserver' in window)) {
      cards.forEach((card) => card.classList.add('visible'))
      return
    }
    const timers: number[] = []
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          // Stagger via the CSS --delay variable already set on the card
          const el = e.target as HTMLElement
          const delay = parseFloat(el.style.getPropertyValue('--delay') || '0') * 1000
          timers.push(window.setTimeout(() => el.classList.add('visible'), delay))
          obs.unobserve(el)
        })
      },
      { threshold: REVEAL_THRESHOLD },
    )
    cards.forEach((card) => obs.observe(card))
    return () => {
      obs.disconnect()
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [])

  const selectTab = (index: number) => {
    if (index === selected) return
    setSelected(index)
    setSwapping(true)
    window.clearTimeout(swapTimer.current)
    swapTimer.current = window.setTimeout(() => {
      setShown(index)
      setSwapping(false)
    }, SWAP_MS)
  }

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = (selected + step + TABS.length) % TABS.length
    selectTab(next)
    tabRefs.current[next]?.focus()
  }

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(TABS[shown]!.cmd)
    } catch {
      // Clipboard access can be denied (permissions, insecure context); the
      // command stays selectable on screen, so there is nothing to recover.
      return
    }
    setCopied(true)
    window.clearTimeout(copiedTimer.current)
    copiedTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS)
  }

  const tab = TABS[shown]!
  const cmdClass = `cmd-text${swapping ? ' swap' : ''}`

  return (
    <>
      <section className="hero" aria-label="calc">
        <PrismStage copyRef={copyRef} />

        <div className="copy" ref={copyRef}>
          <h1 className="wordmark rise">calc</h1>
          <p className="lede rise">
            <span>Five calculators,</span>
            <span>one premium interface.</span>
          </p>
          <div className="tabs rise" role="tablist" aria-label="Explore calculators">
            {TABS.map((item, index) => (
              <Fragment key={item.label}>
                {index > 0 && <span className="dot" aria-hidden="true">·</span>}
                <button
                  type="button"
                  className="tab"
                  role="tab"
                  id={`tab-${index}`}
                  aria-selected={index === selected}
                  aria-controls="cmd-panel"
                  tabIndex={index === selected ? 0 : -1}
                  data-cmd={item.cmd}
                  ref={(element) => { tabRefs.current[index] = element }}
                  onClick={() => selectTab(index)}
                  onKeyDown={onTabKeyDown}
                >
                  {item.label}
                </button>
              </Fragment>
            ))}
          </div>
          <div className="cmd rise" id="cmd-panel" role="tabpanel" aria-labelledby={`tab-${shown}`}>
            <Link className={cmdClass} id="cmd" to={tab.to}>
              {tab.cmd}
            </Link>
            <button
              type="button"
              className={`copy-btn${copied ? ' done' : ''}`}
              id="copy"
              aria-label="Copy command"
              onClick={copyCommand}
            >
              <svg className="cp" width="15" height="15" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
                aria-hidden="true">
                <rect x="9" y="9" width="11" height="11" rx="2.5" />
                <path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15" />
              </svg>
              <svg className="ok" width="15" height="15" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                aria-hidden="true">
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            </button>
            <span className="sr-only" role="status">{copied ? 'Copied' : ''}</span>
          </div>
        </div>
      </section>

      <section className="showcase" aria-label="Calculator tools">
        <div className="showcase-inner">
          <header className="showcase-header">
            <p className="showcase-eyebrow">Five tools, one interface</p>
            <h2 className="showcase-heading">
              Everything you calculate,<br />
              <em>beautifully resolved.</em>
            </h2>
            <p className="showcase-sub">
              Each calculator is a full-screen experience built on the same prism design system —
              fast, keyboard-accessible, and zero tracking.
            </p>
          </header>

          <div className="showcase-grid" ref={gridRef}>
            {TOOLS.map((tool, i) => (
              <ShowcaseCard key={tool.to} tool={tool} index={i} />
            ))}
          </div>
        </div>
      </section>
    </>
  )
}

export default LandingPage
