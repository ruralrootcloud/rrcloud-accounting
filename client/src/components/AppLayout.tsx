import { NavLink, Outlet } from 'react-router-dom'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 px-2 text-xs font-medium ${
    isActive ? 'text-sky-600' : 'text-zinc-500 hover:text-zinc-800'
  }`

export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-zinc-50 text-zinc-900">
      <main className="flex-1 overflow-y-auto px-4 pb-28 pt-4">
        <Outlet />
      </main>
      <nav
        className="fixed bottom-0 left-0 right-0 flex border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom,0)] pt-1 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur"
        aria-label="Main"
      >
        <NavLink to="/" end className={linkClass}>
          <span className="text-lg leading-none" aria-hidden>
            ◎
          </span>
          Home
        </NavLink>
        <NavLink to="/transactions" className={linkClass}>
          <span className="text-lg leading-none" aria-hidden>
            ≡
          </span>
          Ledger
        </NavLink>
        <NavLink to="/inventory" className={linkClass}>
          <span className="text-lg leading-none" aria-hidden>
            ▤
          </span>
          Stock
        </NavLink>
        <NavLink to="/borrowers" className={linkClass}>
          <span className="text-lg leading-none" aria-hidden>
            ◇
          </span>
          Borrow
        </NavLink>
        <NavLink to="/account" className={linkClass}>
          <span className="text-lg leading-none" aria-hidden>
            ◉
          </span>
          Account
        </NavLink>
      </nav>
    </div>
  )
}
