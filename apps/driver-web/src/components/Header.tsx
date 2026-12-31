import { Search, Bell, Sun, Menu, LogOut } from 'lucide-react'
import { useSession } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'

export function Header() {
  const { user, logout } = useSession()

  if (!user) {
    return null
  }

  return (
    <header className="flex h-16 items-center justify-between px-6 border-b border-ink-950/8 bg-white/80 backdrop-blur">
      <div className="flex items-center gap-4">
        <button className="p-2 rounded-full hover:bg-ink-100 lg:hidden" aria-label="Open sidebar">
          <Menu className="h-4 w-4 text-ink-700" />
        </button>

        <h1 className="font-display text-lg font-extrabold text-ink-950 hidden lg:block tracking-tight">
          Tableau de bord
        </h1>
      </div>

      <div className="flex items-center gap-3">
        {/* Search */}
        <div className="relative w-64 hidden sm:block">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-400" />
          <input
            type="text"
            placeholder="Rechercher…"
            className="pl-10 pr-4 h-10 w-full rounded-full border border-ink-950/10 bg-ink-50 px-4 text-sm focus:outline-none focus:border-ink-950 focus:ring-4 focus:ring-brand-200/60 transition-all"
          />
        </div>

        {/* Notifications */}
        <div className="relative">
          <Button variant="ghost" size="icon" aria-label="Notifications" className="rounded-full">
            <Bell className="h-4 w-4" />
            <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-500 text-[10px] font-bold text-ink-950 ring-2 ring-white">
              3
            </span>
          </Button>
        </div>

        {/* Theme toggle */}
        <Button variant="ghost" size="icon" aria-label="Toggle theme" className="rounded-full">
          <Sun className="h-4 w-4" />
        </Button>

        {/* User */}
        <div className="flex items-center gap-3 ml-2 border-l border-ink-950/8 pl-4">
          <div className="text-right hidden md:block">
            <p className="text-sm font-semibold text-ink-950">Chauffeur</p>
            <p className="text-xs text-ink-500">{user.email}</p>
          </div>
          <button
            onClick={logout}
            className="p-2 rounded-full text-ink-500 hover:text-red-600 hover:bg-red-50 transition-colors"
            title="Déconnexion"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  )
}
