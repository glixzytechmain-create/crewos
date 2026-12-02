import { Link } from 'react-router'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  KeyRound,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { StatusDot, Tag } from '@/components/ui/StatusDot'
import { CheckInDocket } from '@/components/product/CheckInDocket'
import { ManagerKeyCard } from '@/components/product/ManagerKeyCard'
import { GeofenceMap } from '@/components/product/GeofenceMap'
import { CopilotBrief } from '@/components/product/CopilotBrief'
import { cn } from '@/lib/utils'

const NAV_LINKS = [
  { label: 'Problem', href: '#problem' },
  { label: 'ManagerKey', href: '#managerkey' },
  { label: 'Geofence', href: '#geofence' },
  { label: 'Copilot', href: '#copilot' },
]

const FACTS = [
  ['ONE-TIME', 'PIN'],
  ['GEOFENCED', 'check-in'],
  ['NO', 'tracking'],
  ['QUEUED', 'offline'],
]

const CHAIN = [
  { n: '01', k: 'Issue', d: 'J. Ruiz issues a ManagerKey', t: '07:57:06' },
  { n: '02', k: 'Enter', d: 'Amara enters 4829 06', t: '07:58:02' },
  { n: '03', k: 'Verify', d: 'Geofence check · inside 42 m', t: '07:58:03' },
  { n: '04', k: 'Record', d: 'Signed event written', t: '07:58:03' },
]

export default function Landing() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <SiteNav />
      <main>
        <Hero />
        <Problem />
        <ManagerKey />
        <Geofence />
        <Copilot />
        <Surfaces />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  )
}

function SiteNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-paper">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-5 md:px-8">
        <Link to="/" aria-label="CrewOS home">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Sections">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-[13px] text-ink-2 transition-colors hover:text-orange"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/app"
            className="hidden px-3 py-2 text-[13px] text-ink-2 transition-colors hover:text-ink md:inline-flex"
          >
            Sign in
          </Link>
          <Link
            to="/app"
            className="group inline-flex h-9 items-center gap-1.5 bg-ink px-3.5 text-[13px] font-medium text-paper transition-colors hover:bg-orange active:translate-y-px"
          >
            Open the app
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section className="border-b border-rule">
      <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 py-12 md:px-8 md:py-16 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="inline-flex items-center gap-2 border border-rule bg-white px-2.5 py-1.5">
            <span className="size-1.5 bg-orange" />
            <span className="mono-label !text-ink">Workforce OS · built for hourly crews</span>
          </div>

          <h1 className="mt-6 font-display text-[clamp(2.6rem,6.4vw,5rem)] font-extrabold leading-[0.94] tracking-[-0.04em]">
            Clock-in
            <br />
            your crew
            <br />
            <span className="font-serif font-normal italic tracking-[-0.01em] text-orange">hard to fake.</span>
          </h1>

          <p className="mt-6 max-w-[30rem] text-[15px] leading-relaxed text-ink-2 md:text-base">
            CrewOS verifies every shift with a one-time ManagerKey PIN and a geofenced check-in. No buddy
            punching. No paper sheets. No background tracking.
          </p>

          <div className="mt-8 flex flex-wrap gap-2.5">
            <Link
              to="/app"
              className="group inline-flex h-11 items-center gap-2 bg-ink px-5 text-sm font-medium text-paper transition-colors hover:bg-orange active:translate-y-px"
            >
              Open the employee app
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/manager"
              className="inline-flex h-11 items-center gap-2 border border-rule-2 bg-white px-5 text-sm font-medium text-ink transition-colors hover:border-ink active:translate-y-px"
            >
              See the manager view
            </Link>
          </div>

          <div className="mt-10 grid max-w-[32rem] grid-cols-2 gap-px border border-rule bg-rule sm:grid-cols-4">
            {FACTS.map(([k, v]) => (
              <div key={k} className="bg-paper px-3 py-2.5">
                <div className="mono-label !text-[9px]">{k}</div>
                <div className="mt-0.5 font-mono text-[11px] text-ink">{v}</div>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="flex justify-center lg:justify-end"
        >
          <CheckInDocket />
        </motion.div>
      </div>
    </section>
  )
}

function SectionHead({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string
  title: ReactNode
  children?: ReactNode
}) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="size-1.5 bg-orange" />
        <span className="mono-label !text-ink">{eyebrow}</span>
      </div>
      <h2 className="mt-4 max-w-[34rem] font-display text-[clamp(1.9rem,3.4vw,3rem)] font-extrabold leading-[1.02] tracking-[-0.03em]">
        {title}
      </h2>
      {children && <div className="mt-5 max-w-[32rem] text-[15px] leading-relaxed text-ink-2">{children}</div>}
    </div>
  )
}

function Problem() {
  return (
    <section id="problem" className="border-b border-rule bg-white">
      <div className="mx-auto grid max-w-[1200px] gap-12 px-5 py-16 md:px-8 md:py-20 lg:grid-cols-2 lg:gap-20">
        <SectionHead eyebrow="The problem" title="A shared PIN is not a check-in.">
          <p>
            Paper sheets and a code taped to the fridge let one person clock in for three. CrewOS makes each
            check-in a signed event: a live one-time code from a supervisor, a location the employee is
            actually standing in, and a timestamp that can't be edited later.
          </p>
          <ul className="mt-6 space-y-2.5">
            {[
              'No shared PINs. No borrowed phones.',
              'No location history. One read, at check-in.',
              'Every entry has a supervisor behind it.',
            ].map((t) => (
              <li key={t} className="flex items-start gap-2.5 text-sm text-ink-2">
                <Check className="mt-0.5 size-4 shrink-0 text-orange" />
                {t}
              </li>
            ))}
          </ul>
        </SectionHead>

        <div className="border border-rule bg-paper">
          <div className="flex items-center justify-between border-b border-rule px-4 py-3">
            <span className="mono-label !text-ink">Chain of custody</span>
            <span className="font-mono text-[10px] tracking-[0.12em] text-muted">CHECK-IN · 07:58</span>
          </div>
          <ol className="relative p-4">
            <div className="absolute bottom-8 left-[26px] top-8 w-px bg-rule" aria-hidden="true" />
            {CHAIN.map((s, i) => {
              const last = i === CHAIN.length - 1
              return (
                <li key={s.n} className="relative flex gap-4 py-3">
                  <span
                    className={cn(
                      'relative z-10 flex size-6 shrink-0 items-center justify-center border font-mono text-[9px]',
                      last ? 'border-orange bg-orange text-white' : 'border-rule-2 bg-white text-muted',
                    )}
                  >
                    {s.n}
                  </span>
                  <div className="flex flex-1 items-baseline justify-between gap-3 border-b border-rule pb-3 last:border-0">
                    <div>
                      <div className="font-display text-sm font-bold">{s.k}</div>
                      <div className="text-[13px] text-muted">{s.d}</div>
                    </div>
                    <span className="font-mono text-[10px] text-muted">{s.t}</span>
                  </div>
                </li>
              )
            })}
          </ol>
          <div className="flex items-center justify-between border-t border-rule bg-paper-2 px-4 py-2.5">
            <span className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
              <StatusDot tone="green" /> Signed event · immutable
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">EVT-9F2A</span>
          </div>
        </div>
      </div>
    </section>
  )
}

function ManagerKey() {
  return (
    <section id="managerkey" className="border-b border-rule">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-16 md:px-8 md:py-20 lg:grid-cols-2 lg:gap-20">
        <div className="order-2 lg:order-1">
          <ManagerKeyCard />
        </div>

        <div className="order-1 lg:order-2">
          <SectionHead eyebrow="ManagerKey" title="One PIN. One shift. One supervisor.">
            <p>
              A supervisor issues a six-digit ManagerKey that expires in 60 seconds. It works once, for one
              employee, at one site. Every check-in carries the issuer's name, so there is always a person
              behind the code.
            </p>
          </SectionHead>

          <dl className="mt-8 divide-y divide-rule border-y border-rule">
            {[
              ['Single use', 'The code dies after the first successful check-in.'],
              ['Time-boxed', '60 seconds from issue. No codes sitting in a group chat.'],
              ['Signed', 'The issuer is written to the attendance record.'],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-4 py-3.5">
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink">{k}</dt>
                <dd className="text-[13px] leading-relaxed text-muted">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

function Geofence() {
  return (
    <section id="geofence" className="border-b border-rule bg-white">
      <div className="mx-auto max-w-[1200px] px-5 py-16 md:px-8 md:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16">
          <SectionHead eyebrow="Geofence" title="Check in where the work is.">
            <p>
              Every site has a geofence. CrewOS reads the phone's location at the moment of check-in — not
              before, not after. If you're outside the boundary, the shift doesn't start.
            </p>
            <div className="mt-6 flex items-start gap-2.5 border-l-2 border-orange pl-3">
              <MapPin className="mt-0.5 size-4 shrink-0 text-orange" />
              <p className="text-[13px] leading-relaxed text-ink-2">
                No background tracking. Location is read once, attached to the check-in event, and never
                streamed.
              </p>
            </div>
          </SectionHead>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="border border-rule bg-paper">
              <GeofenceMap state="inside" distance="42 m" className="h-[172px]" />
              <div className="flex items-center justify-between border-t border-rule px-3 py-2.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-green">Shift starts</span>
                <span className="font-mono text-[10px] text-muted">07:58:03</span>
              </div>
            </div>
            <div className="border border-rule bg-paper">
              <GeofenceMap state="outside" distance="310 m" className="h-[172px]" />
              <div className="flex items-center justify-between border-t border-rule px-3 py-2.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-red">Blocked</span>
                <span className="font-mono text-[10px] text-muted">no event</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Copilot() {
  return (
    <section id="copilot" className="border-b border-rule">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-16 md:px-8 md:py-20 lg:grid-cols-2 lg:gap-20">
        <SectionHead eyebrow="Crew Copilot" title="A shift brief, not a chatbot.">
          <p>
            Crew Copilot reads the roster, attendance and open tasks you're already allowed to see, then
            writes a short brief for the manager: who's late, who's covering, what's unresolved. Every line
            cites the record it came from.
          </p>
          <ul className="mt-6 space-y-2.5">
            {['Grounded in authorized data only', 'Every claim links to its source', 'No cross-tenant access'].map(
              (t) => (
                <li key={t} className="flex items-start gap-2.5 text-sm text-ink-2">
                  <Sparkles className="mt-0.5 size-4 shrink-0 text-orange" />
                  {t}
                </li>
              ),
            )}
          </ul>
        </SectionHead>

        <CopilotBrief />
      </div>
    </section>
  )
}

function Surfaces() {
  const cards = [
    {
      icon: Users,
      label: 'Employee',
      to: '/app',
      desc: 'Check in, see the schedule, message the crew, request leave.',
      ui: (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="mono-label !text-[9px]">Next shift</span>
            <Tag tone="green">On site</Tag>
          </div>
          <div className="font-display text-sm font-bold">Downtown · 08:00–16:00</div>
          <div className="flex gap-1">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className={cn('h-6 flex-1 border', i < 4 ? 'border-ink bg-ink' : 'border-rule bg-paper-2')} />
            ))}
          </div>
        </div>
      ),
    },
    {
      icon: KeyRound,
      label: 'Manager',
      to: '/manager',
      desc: 'Issue ManagerKeys, approve leave, watch coverage, read the brief.',
      ui: (
        <div className="space-y-1.5">
          {[
            ['Amara O.', 'On shift', 'green'],
            ['Priya S.', 'Late', 'amber'],
            ['Marco T.', 'Not in', 'red'],
          ].map(([n, s, tone]) => (
            <div key={n} className="flex items-center justify-between border-b border-rule pb-1.5 last:border-0">
              <span className="text-[12px] text-ink-2">{n}</span>
              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                <StatusDot tone={tone as 'green' | 'amber' | 'red'} /> {s}
              </span>
            </div>
          ))}
        </div>
      ),
    },
    {
      icon: Building2,
      label: 'Admin',
      to: '/admin',
      desc: 'People, sites, policies and an audit trail you can read.',
      ui: (
        <div className="space-y-1.5">
          {[
            ['Downtown', '14 crew · 2 sites'],
            ['Riverside', '9 crew · 1 site'],
            ['Harbour (new)', '0 crew · draft'],
          ].map(([n, s]) => (
            <div key={n} className="flex items-center justify-between border-b border-rule pb-1.5 last:border-0">
              <span className="text-[12px] text-ink-2">{n}</span>
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{s}</span>
            </div>
          ))}
        </div>
      ),
    },
  ]

  return (
    <section className="border-b border-rule bg-white">
      <div className="mx-auto max-w-[1200px] px-5 py-16 md:px-8 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHead eyebrow="Three surfaces" title="One source of truth, three points of view." />
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.12em] text-muted md:block">
            PRD §4.1 · surface architecture
          </span>
        </div>

        <div className="mt-10 grid gap-px border border-rule bg-rule md:grid-cols-3">
          {cards.map(({ icon: Icon, label, to, desc, ui }) => (
            <Link
              key={label}
              to={to}
              className="group flex flex-col bg-paper p-5 transition-colors hover:bg-paper-2"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Icon className="size-4 text-orange" />
                  <span className="font-display text-sm font-bold">{label}</span>
                </span>
                <ArrowUpRight className="size-4 text-muted transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
              </div>
              <div className="mt-4 border border-rule bg-white p-3">{ui}</div>
              <p className="mt-4 flex-1 text-[13px] leading-relaxed text-muted">{desc}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2 group-hover:text-orange">
                Open surface <ArrowRight className="size-3" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

function FinalCta() {
  return (
    <section className="bg-ink text-paper">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-16 md:px-8 md:py-20 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
        <div>
          <div className="flex items-center gap-2">
            <span className="size-1.5 bg-orange" />
            <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-paper/60">Start small</span>
          </div>
          <h2 className="mt-4 max-w-[30rem] font-display text-[clamp(2.1rem,4.6vw,3.6rem)] font-extrabold leading-[1.0] tracking-[-0.035em]">
            Put your crew on the record.
          </h2>
          <p className="mt-5 max-w-[30rem] text-[15px] leading-relaxed text-paper/70">
            Start with one site and one shift. Import the roster when you're ready. Every check-in is signed,
            geofenced and exportable.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 lg:items-end">
          <Link
            to="/app"
            className="group inline-flex h-11 items-center justify-center gap-2 bg-orange px-5 text-sm font-medium text-white transition-colors hover:bg-orange-2 active:translate-y-px"
          >
            Open the app
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <a
            href="https://github.com/glixzytechmain-create/crewos"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 border border-paper/25 px-5 text-sm font-medium text-paper transition-colors hover:border-paper/60 active:translate-y-px"
          >
            Read the build notes
            <ArrowUpRight className="size-4" />
          </a>
          <span className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-paper/45">
            SLAY HACKS 2026 · CrewOS
          </span>
        </div>
      </div>
    </section>
  )
}

function SiteFooter() {
  return (
    <footer className="border-t border-rule bg-paper">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 py-8 md:flex-row md:items-center md:justify-between md:px-8">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.12em] text-muted sm:block">
            Workforce OS for hourly crews
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          <a href="#problem" className="hover:text-ink">Problem</a>
          <a href="#managerkey" className="hover:text-ink">ManagerKey</a>
          <a href="#copilot" className="hover:text-ink">Copilot</a>
          <Link to="/app" className="hover:text-ink">Employee</Link>
          <Link to="/manager" className="hover:text-ink">Manager</Link>
          <Link to="/admin" className="hover:text-ink">Admin</Link>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          Built for SLAY HACKS 2026
        </span>
      </div>
    </footer>
  )
}
