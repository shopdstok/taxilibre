import { Search, Bell, Sun, Menu, LogOut } from 'lucide-react'
import { useSession } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'

export function Header() {
  const { user, logout } = useSession()
  
  if (!user) {
    return null
  }
  
  return (
    <header className="flex h-16 items-center justify-between px-6 border-b border-bg/50">
      <div className="flex items-center gap-4">
        <button className="p-2 lg:hidden" aria-label="Open sidebar">
          <Menu className="h-4 w-4" />
        </button>
        
        <h1 className="text-xl font-semibold hidden lg:block">Taxilibre Driver</h1>
      </div>
      
      <div className="flex items-center gap-4">
        {/* Search */}
        <div className="relative w-64 hidden sm:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search..."
            className="pl-10 pr-4 h-10 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        
        {/* Notifications */}
        <div className="relative">
          <Button variant="ghost" size="icon" aria-label="Notifications">
            <Bell className="h-4 w-4" />
            <span className="absolute -top-1 -right-1 flex h-3 w-3 items-center justify-center rounded-full bg-red-500 text-[10px] text-white">
              3
            </span>
          </Button>
        </div>
        
        {/* Theme toggle */}
        <Button variant="ghost" size="icon" aria-label="Toggle theme">
          <Sun className="h-4 w-4" />
        </Button>
        
        {/* User menu simple */}
        <div className="flex items-center gap-3 ml-2 border-l pl-4">
          <div className="text-right hidden md:block">
            <p className="text-sm font-medium text-gray-900">Chauffeur</p>
            <p className="text-xs text-gray-500">{user.email}</p>
          </div>
          <button
            onClick={logout}
            className="p-2 text-gray-500 hover:text-red-600 transition-colors"
            title="Sign out"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  )
}
