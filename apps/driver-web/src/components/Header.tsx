import { Bell, LogOut } from 'lucide-react'
import { useSession } from '@/context/AuthContext'

export function Header() {
  const { user, logout } = useSession()

  if (!user) {
    return null
  }

  return (
    <header className="flex h-16 items-center justify-between px-6 border-b border-ink-950/8 bg-white/80 backdrop-blur">
      <div className="flex items-center gap-4">
        <button className="p-2 rounded-full hover:bg-ink-100 lg:hidden" aria-label="Open sidebar">
          <svg className="h-5 w-5 text-ink-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <div>
          <h1 className="font-display text-lg font-extrabold text-ink-950 hidden lg:block tracking-tight">
            Tableau de bord
          </h1>
          <p className="text-xs text-ink-500 hidden lg:block">Vue d'ensemble de votre activité</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Notifications */}
        <button
          className="relative p-2.5 rounded-full text-ink-600 hover:bg-ink-100 transition-colors"
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5" />
          <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-500 text-[10px] font-bold text-ink-950 ring-2 ring-white">
            3
          </span>
        </button>

        {/* User */}
        <div className="flex items-center gap-3 ml-2 border-l border-ink-950/8 pl-4">
          <div className="w-9 h-9 rounded-full bg-ink-950 flex items-center justify-center text-brand-400 font-bold text-sm">
            {(user.name || user.email || 'C').charAt(0).toUpperCase()}
          </div>
          <div className="text-right hidden md:block">
            <p className="text-sm font-semibold text-ink-950 leading-tight">{user.name || 'Chauffeur'}</p>
            <p className="text-xs text-ink-500">{user.email}</p>
          </div>
          <button
            onClick={logout}
            className="p-2.5 rounded-full text-ink-500 hover:text-red-600 hover:bg-red-50 transition-colors"
            title="Déconnexion"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  )
}
