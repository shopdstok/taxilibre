import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Truck, Route, Users, Banknote, TrendingUp, LifeBuoy, Settings, LogOut
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore';

const nav = [
  { to: '/dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { to: '/drivers', label: 'Chauffeurs', icon: Truck },
  { to: '/rides', label: 'Courses', icon: Route },
  { to: '/users', label: 'Utilisateurs', icon: Users },
  { to: '/revenue', label: 'Revenus', icon: Banknote },
  { to: '/surge', label: 'Tarification', icon: TrendingUp },
  { to: '/support', label: 'Support', icon: LifeBuoy },
  { to: '/settings', label: 'Paramètres', icon: Settings },
];

export default function AdminLayout({ children }) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-ink-50 flex">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 bg-white border-r border-ink-950/8 flex flex-col">
        <div className="px-5 pt-6 pb-5 border-b border-ink-950/8">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-ink-950 flex items-center justify-center">
              <span className="font-display font-black text-brand-400 text-lg leading-none">T</span>
            </div>
            <div className="leading-tight">
              <p className="font-display font-extrabold text-ink-950 tracking-tight">Taxi<span className="text-brand-500">Libre</span></p>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-ink-400">Admin</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {nav.map(({ to, label, icon: Icon }) => (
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
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-ink-950 flex items-center justify-center text-brand-400 font-bold text-sm">
              {(user?.name || user?.email || 'A').charAt(0).toUpperCase()}
            </div>
            <div className="leading-tight min-w-0">
              <p className="text-sm font-semibold text-ink-950 truncate">{user?.name || 'Admin'}</p>
              <p className="text-xs text-ink-500 truncate">{user?.email || ''}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-ink-600 hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Content */}
      <main className="flex-1 min-w-0">
        <header className="sticky top-0 z-10 h-16 bg-white/85 backdrop-blur border-b border-ink-950/8 flex items-center justify-between px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-brand-400 flex items-center justify-center lg:hidden">
              <span className="font-display font-black text-ink-950 text-sm">T</span>
            </div>
            <p className="text-sm text-ink-500">Console d'administration</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
              Systèmes opérationnels
            </span>
          </div>
        </header>
        <div className="p-8 lg:p-12">{children}</div>
      </main>
    </div>
  );
}
