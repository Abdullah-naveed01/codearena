import { ChevronsLeft, ChevronsRight, LogOut, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import Avatar from '../common/Avatar.jsx'
import { RoleBadge } from '../hud/Badges.jsx'
import HudBackground from '../hud/HudBackground.jsx'
import Logo from '../hud/Logo.jsx'
import LiveClock from './LiveClock.jsx'
import { isArenaPage, navItemsFor, pageTitle } from './navItems.js'

/*
  The frame around every logged-in page (replaces the old top navbar):
  - a glass sidebar (collapsible; a drawer on phones) with the same items and role rules as before,
  - a top bar: page title, live clock, the user (avatar, name, role, rating) and Logout (same logic),
  - a thin status strip at the bottom.
  The page itself still scrolls the window, as before. Pure layout: no data or socket logic here.
*/
const COLLAPSE_KEY = 'codearena_sidebar_collapsed' // UI preference only

const ROLE_LABELS = { admin: 'Admin', host: 'Host', player: 'Player' }

function NavItems({ user, collapsed, onNavigate }) {
  return (
    <ul className="space-y-1">
      {navItemsFor(user).map(({ to, label, icon: Icon }) => (
        <li key={to}>
          <NavLink
            to={to}
            onClick={onNavigate}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              `group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-all ${
                isActive
                  ? 'bg-hud-cyan/12 text-hud-cyan-soft shadow-[inset_0_0_0_1px_rgb(34_211_238/0.35),0_0_16px_rgb(34_211_238/0.15)]'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              } ${collapsed ? 'justify-center px-0' : ''}`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <span aria-hidden="true" className="absolute -left-3 top-2 bottom-2 w-1 rounded-r bg-hud-cyan shadow-glow" />}
                <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? 'drop-shadow-[0_0_6px_rgb(34_211_238)]' : ''}`} aria-hidden="true" />
                <span className={collapsed ? 'sr-only' : ''}>{label}</span>
              </>
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

export default function AppShell({ children }) {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const arena = isArenaPage(pathname)

  const [collapsedPref, setCollapsedPref] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1')
  const [arenaExpanded, setArenaExpanded] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  // On editor pages the sidebar starts collapsed (more room for the code); elsewhere the saved preference
  const collapsed = arena ? !arenaExpanded : collapsedPref

  const toggleCollapsed = () => {
    if (arena) {
      setArenaExpanded((v) => !v)
      return
    }
    setCollapsedPref((v) => {
      localStorage.setItem(COLLAPSE_KEY, v ? '0' : '1')
      return !v
    })
  }

  // Same as the old navbar's Logout
  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const sidebarWidth = collapsed ? 'lg:w-[4.5rem]' : 'lg:w-60'
  const contentPad = collapsed ? 'lg:pl-[4.5rem]' : 'lg:pl-60'

  return (
    <div className="relative isolate min-h-screen text-slate-100">
      <HudBackground />

      {/* Desktop sidebar */}
      <aside
        className={`hud-glass fixed inset-y-0 left-0 z-40 hidden flex-col border-y-0 border-l-0 transition-[width] duration-200 lg:flex ${sidebarWidth}`}
        aria-label="Sidebar"
      >
        <div className={`flex h-14 items-center border-b border-hud-cyan/10 ${collapsed ? 'justify-center' : 'px-4'}`}>
          {collapsed ? (
            <Link to="/" aria-label="CodeArena home" className="flex h-9 w-9 items-center justify-center rounded-full border border-hud-cyan/50">
              <span className="h-3 w-3 rounded-full bg-hud-cyan shadow-glow" />
            </Link>
          ) : (
            <Logo />
          )}
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-4">
          {!loading && <NavItems user={user} collapsed={collapsed} />}
        </nav>
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          className={`mx-3 mb-10 flex h-9 items-center gap-2 rounded-lg px-3 text-xs text-slate-400 hover:bg-white/5 hover:text-white ${collapsed ? 'justify-center px-0' : ''}`}
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" aria-hidden="true" /> : <ChevronsLeft className="h-4 w-4" aria-hidden="true" />}
          {!collapsed && 'Collapse'}
        </button>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-hud-950/70 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <aside className="hud-glass absolute inset-y-0 left-0 flex w-64 max-w-[85vw] flex-col border-y-0 border-l-0" aria-label="Sidebar">
            <div className="flex h-14 items-center justify-between border-b border-hud-cyan/10 px-4">
              <Logo />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-md text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-4">
              {!loading && <NavItems user={user} collapsed={false} onNavigate={() => setDrawerOpen(false)} />}
            </nav>
          </aside>
        </div>
      )}

      <div className={`flex min-h-screen flex-col pb-7 transition-[padding] duration-200 ${contentPad}`}>
        {/* Top bar */}
        <header className="sticky top-0 z-30 grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-hud-cyan/10 bg-hud-950/75 px-3 backdrop-blur-lg sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-300 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <p className="truncate font-display text-sm font-semibold uppercase tracking-[0.18em] text-white sm:text-base">{pageTitle(pathname)}</p>
          </div>

          <LiveClock />

          <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">
            {!loading && user && (
              <>
                <Link
                  to={`/profile/${user.id}`}
                  className="flex min-w-0 items-center gap-2.5 rounded-lg px-1.5 py-1 hover:bg-white/5"
                  title="Your profile"
                >
                  <span className="rounded-full p-0.5 shadow-glow-sm ring-1 ring-hud-cyan/50">
                    <Avatar user={user} size="sm" />
                  </span>
                  <span className="hidden min-w-0 flex-col leading-tight sm:flex">
                    <span className="truncate text-sm font-medium text-white">{user.name}</span>
                    <span className="text-[11px] text-slate-400">
                      {ROLE_LABELS[user.role] ?? user.role}
                      {user.role !== 'admin' && user.rating !== undefined && (
                        <>
                          {' · '}
                          <span className="font-display text-hud-cyan-soft">{user.rating}</span>
                        </>
                      )}
                    </span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hud-red/40 bg-hud-red/10 px-2.5 text-sm font-medium text-red-200 transition-all hover:border-hud-red hover:bg-hud-red/20 hover:shadow-[0_0_16px_rgb(248_113_113/0.3)] sm:px-3"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            )}
          </div>
        </header>

        <main className="flex-1">{children}</main>
      </div>

      {/* Status strip */}
      <footer
        className={`fixed bottom-0 left-0 right-0 z-30 flex h-7 items-center justify-between gap-3 border-t border-hud-cyan/10 bg-hud-950/85 px-3 text-[11px] text-slate-400 backdrop-blur sm:px-5 ${contentPad}`}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <span className="font-display tracking-[0.2em] text-hud-cyan-soft">CODEARENA</span>
          <span className="hidden truncate font-mono text-slate-500 sm:inline">{pathname}</span>
        </span>
        {user && (
          <span className="flex items-center gap-2">
            <span className="hidden sm:inline">Signed in as</span>
            <RoleBadge role={user.role} className="!py-0 !text-[10px]" />
          </span>
        )}
      </footer>
    </div>
  )
}
