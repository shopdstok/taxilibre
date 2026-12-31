import { NavLink } from 'react-router-dom'
import { Activity, AlertCircle, ClipboardList, DollarSign, Home, MapPin, MessageSquare, Settings, Truck, Clock, FileText } from 'lucide-react'

const items = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/ride-requests', label: 'Ride Requests', icon: Activity },
  { to: '/active-ride', label: 'Active Ride', icon: MapPin },
  { to: '/ride-history', label: 'Ride History', icon: Clock },
  { to: '/earnings', label: 'Earnings', icon: DollarSign },
  { to: '/wallet', label: 'Wallet', icon: ClipboardList },
  { to: '/vehicle', label: 'Vehicle', icon: Truck },
  { to: '/documents', label: 'Documents', icon: FileText },
  { to: '/notifications', label: 'Notifications', icon: MessageSquare },
  { to: '/messages', label: 'Messages', icon: MessageSquare },
  { to: '/availability', label: 'Availability', icon: AlertCircle },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/support', label: 'Support', icon: Activity },
]

export function Sidebar() {
  return (
    <aside className="w-64 shrink-0 border-r border-ink-950/8 bg-white flex flex-col">
      {/* Brand */}
      <div className="px-5 pt-6 pb-5 border-b border-ink-950/8">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-ink-950 flex items-center justify-center">
            <span className="font-display font-black text-brand-400 text-lg leading-none">T</span>
          </div>
          <div className="leading-tight">
            <p className="font-display font-extrabold text-ink-950 tracking-tight">Taxi<span className="text-brand-500">Libre</span></p>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-ink-400">Chauffeur</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-ink-950 text-white shadow-sm'
                  : 'text-ink-600 hover:bg-ink-100 hover:text-ink-950'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-ink-950/8">
        <div className="rounded-2xl bg-brand-100 p-4">
          <p className="font-display font-extrabold text-ink-950 text-sm">Deviens pro</p>
          <p className="text-xs text-ink-600 mt-1">Termine ta configuration pour recevoir des courses.</p>
        </div>
      </div>
    </aside>
  )
}
