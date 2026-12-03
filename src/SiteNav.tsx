import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Dialog, Drawer } from '@mui/material'
import { REPO_URL, TOOLS } from './constants'

const ROUTES = [
  { to: '/', label: 'Overview', hint: 'Five calculators, one interface' },
  ...TOOLS.map(({ to, label, hint }) => ({ to, label, hint })),
] as const

/** The palette shortcut as this platform labels it. */
const SHORTCUT = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K'

const BrandMark = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
    <path d="M12 3 22 20H2z" />
  </svg>
)

const GitHubMark = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.13v3.16c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
  </svg>
)

const MenuIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d="M4 8h16M4 16h16" />
  </svg>
)

const CloseIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

const openExternal = (url: string) => window.open(url, '_blank', 'noopener,noreferrer')

interface PaletteProps {
  open: boolean
  onClose: () => void
}

/** ⌘K command palette: type to filter, arrows to move, Enter to go. */
const CommandPalette = ({ open, onClose }: PaletteProps) => {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)

  const commands = useMemo(
    () => [
      ...ROUTES.map((route) => ({
        id: route.to,
        label: route.label,
        hint: route.hint,
        // The route itself is searchable too: "calculator", "bmi", "emi"…
        keywords: route.to,
        run: () => navigate(route.to),
      })),
      {
        id: 'github',
        label: 'GitHub',
        hint: 'Source repository',
        keywords: 'code repo',
        run: () => openExternal(REPO_URL),
      },
    ],
    [navigate],
  )
  const needle = query.trim().toLowerCase()
  const matches = commands.filter((command) =>
    `${command.label} ${command.hint} ${command.keywords}`.toLowerCase().includes(needle),
  )
  const activeIndex = Math.min(active, Math.max(0, matches.length - 1))

  const run = (index: number) => {
    const command = matches[index]
    if (!command) return
    onClose()
    command.run()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((activeIndex + step + matches.length) % Math.max(1, matches.length))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      run(activeIndex)
    }
  }

  const activeCommand = matches[activeIndex]

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      slotProps={{
        transition: { onExited: () => { setQuery(''); setActive(0) } },
        paper: {
          'aria-label': 'Search',
          sx: { border: '1px solid var(--line)', borderRadius: '12px', alignSelf: 'flex-start', mt: '14vh' },
        },
      }}
    >
      <input
        className="palette-input"
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-controls="palette-list"
        aria-activedescendant={activeCommand ? `palette-${activeCommand.id}` : undefined}
        aria-label="Search calculators and links"
        placeholder="Search calculators…"
        autoComplete="off"
        autoFocus
        value={query}
        onChange={(event) => { setQuery(event.target.value); setActive(0) }}
        onKeyDown={onKeyDown}
      />
      {matches.length > 0 ? (
        <ul className="palette-list" id="palette-list" role="listbox" aria-label="Results">
          {matches.map((command, index) => (
            <li key={command.id} role="presentation">
              <button
                type="button"
                className="palette-item"
                id={`palette-${command.id}`}
                role="option"
                aria-selected={index === activeIndex}
                tabIndex={-1}
                onMouseEnter={() => setActive(index)}
                onClick={() => run(index)}
              >
                {command.label}
                <small>{command.hint}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="palette-empty" id="palette-list" role="status">No matches.</p>
      )}
    </Dialog>
  )
}

/** The halo header, rendered once above every routed page. */
const SiteNav = () => {
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const lastPath = useRef(pathname)

  // ⌘K / Ctrl+K toggles the palette from anywhere.
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Navigating (including via browser back) closes the mobile sheet.
  useEffect(() => {
    if (lastPath.current !== pathname) {
      lastPath.current = pathname
      setMenuOpen(false)
    }
  }, [pathname])

  return (
    <header className="nav">
      <div className="brand">
        <Link to="/" className="brand-mark" aria-label="calc home">
          <BrandMark />
        </Link>
        <span className="brand-slash" aria-hidden="true">/</span>
        <Link to="/" className="brand-name" data-text="calc">calc</Link>
        <nav className="links" aria-label="Primary">
          {ROUTES.map((route) => (
            <NavLink key={route.to} to={route.to} end>
              {route.label}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="right">
        <button
          type="button"
          className="search"
          aria-keyshortcuts="Meta+K Control+K"
          onClick={() => setPaletteOpen(true)}
        >
          Search… <kbd>{SHORTCUT}</kbd>
        </button>
        <a className="icon-btn" href={REPO_URL} target="_blank" rel="noreferrer" aria-label="GitHub">
          <GitHubMark />
        </a>
        <button
          type="button"
          className="icon-btn menu"
          aria-label="Open menu"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
        >
          <MenuIcon />
        </button>
      </div>

      <Drawer
        anchor="top"
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-label': 'Menu',
            sx: { borderBottom: '1px solid var(--line)' },
          },
        }}
      >
        <div className="sheet">
          <div className="sheet-head">
            <span className="brand-name" data-text="calc">calc</span>
            <button type="button" className="icon-btn" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
              <CloseIcon />
            </button>
          </div>
          <nav aria-label="Primary">
            {ROUTES.map((route) => (
              <NavLink
                key={route.to}
                to={route.to}
                end
                className="sheet-link"
                onClick={() => setMenuOpen(false)}
              >
                {route.label}
                <span>{route.hint}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </Drawer>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </header>
  )
}

export default SiteNav
