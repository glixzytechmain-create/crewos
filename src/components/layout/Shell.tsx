import { useEffect, useState } from 'react'
import { NavLink, Outlet, Link, useLocation } from 'react-router'
import { motion, AnimatePresence } from 'motion/react'
import { MoreHorizontal, X } from 'lucide-react'
import { NAV, type Surface } from './nav'
import { cn } from '@/lib/utils'
import { Logo } from '@/components/ui/Logo'
import { useCrewStore } from '@/lib/store'
import DemoTour from '@/components/DemoTour'

const LABEL: Record<Surface, string> = { app: 'Crew', manager: 'Manager', admin: 'Admin' }

export default function Shell({ surface }: { surface: Surface }) {
  const items = NAV[surface]
  const loc = useLocation()
  const mobileItems = items.slice(0, 4)
  const overflowItems = items.slice(4)
  const [moreOpen, setMoreOpen] = useState(false)

  const tickClock = useCrewStore((s) => s.tickClock)
  const setRole = useCrewStore((s) => s.setRole)
  const employees = useCrewStore((s) => s.employees)

  const roleMap: Record<Surface, 'employee' | 'manager' | 'admin'> = {
    app: 'employee',
    manager: 'manager',
    admin: 'admin',
  }

  useEffect(() => {
    setRole(roleMap[surface])
  }, [surface, setRole])

  useEffect(() => {
    const id = setInterval(() => tickClock(), 1000)
    return () => clearInterval(id)
  }, [tickClock])

  const user =
    employees.find((e) => e.surfaceRole === roleMap[surface]) ?? employees[0]

  return (
    <div className="flex h-full bg-paper">
      <DemoTour />
      <aside className="hidden w-60 shrink-0 flex-col border-r border-rule bg-paper-2 md:flex">
        <div className="flex h-16 items-center justify-between border-b border-rule px-4">
          <Link to="/" aria-label="CrewOS home">
            <Logo />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label={`${LABEL[surface]} navigation`}>
          {items.map(({ label, to, icon: Icon }) => (
            <NavLink key={to} to={to} className="block">
              {({ isActive }) => (
                <div
                  className={cn(
                    'flex min-h-[42px] items-center gap-2.5 border-l-2 px-3 py-2 text-[13px] transition-colors',
                    isActive
                      ? 'border-orange bg-white text-ink font-medium'
                      : 'border-transparent text-muted hover:bg-white/70 hover:text-ink',
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span>{label}</span>
                </div>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-rule p-3 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center bg-ink font-mono text-[11px] text-paper">
              {user.initials}
            </div>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-medium text-ink">{user.name}</div>
              <div className="truncate font-mono text-[11px] uppercase tracking-[0.06em] text-muted">
                {user.roleTitle}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-px border border-rule bg-rule">
            {(Object.keys(NAV) as Surface[]).map((s) => (
              <Link
                key={s}
                to={`/${s}`}
                className={cn(
                  'bg-paper px-1 py-1.5 text-center font-mono text-[10px] uppercase tracking-[0.06em] transition-colors',
                  s === surface ? 'bg-ink text-paper' : 'text-muted hover:text-ink',
                )}
              >
                {LABEL[s]}
              </Link>
            ))}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <div className="flex h-14 items-center justify-between border-b border-rule bg-paper px-4 md:hidden">
          <Link to="/" aria-label="CrewOS home">
            <Logo compact />
          </Link>
          <div className="flex border border-rule">
            {(Object.keys(NAV) as Surface[]).map((s) => (
              <Link
                key={s}
                to={`/${s}`}
                className={cn(
                  'min-h-[36px] flex items-center px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.06em]',
                  s === surface ? 'bg-ink text-paper' : 'bg-paper text-muted',
                )}
              >
                {LABEL[s]}
              </Link>
            ))}
          </div>
        </div>

        <main className="flex-1 overflow-y-auto px-4 py-5 pb-24 sm:px-6 md:px-8 md:py-7 md:pb-8">
          <div className="mx-auto max-w-[1160px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={loc.pathname}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* Mobile Bottom Nav (44px+ targets) */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 flex border-t border-rule bg-paper/95 backdrop-blur md:hidden"
        >
          {mobileItems.map(({ label, to, icon: Icon }) => (
            <NavLink key={to} to={to} className="flex-1" onClick={() => setMoreOpen(false)}>
              {({ isActive }) => (
                <div
                  className={cn(
                    'flex min-h-[52px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px]',
                    isActive ? 'text-orange font-medium' : 'text-muted',
                  )}
                >
                  <Icon className="size-4" />
                  <span className="truncate max-w-full">{label}</span>
                </div>
              )}
            </NavLink>
          ))}
          {overflowItems.length > 0 && (
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className={cn(
                'flex flex-1 min-h-[52px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px]',
                moreOpen ? 'text-orange font-medium' : 'text-muted',
              )}
              aria-expanded={moreOpen}
              aria-label="More pages"
            >
              <MoreHorizontal className="size-4" />
              <span>More</span>
            </button>
          )}
        </nav>

        {/* Mobile More Sheet */}
        {moreOpen && (
          <div className="fixed inset-0 z-40 bg-ink/40 md:hidden" onClick={() => setMoreOpen(false)}>
            <div
              className="fixed inset-x-0 bottom-[53px] border-t border-rule bg-paper p-4 shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="mono-label">All {LABEL[surface]} pages</span>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  className="p-1 text-muted hover:text-ink"
                  aria-label="Close menu"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {overflowItems.map(({ label, to, icon: Icon }) => (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setMoreOpen(false)}
                    className="flex min-h-[44px] items-center gap-2.5 rounded-[var(--radius-sharp)] border border-rule bg-white px-3 py-2 text-[13px] font-medium text-ink"
                  >
                    <Icon className="size-4 text-muted" />
                    <span>{label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
