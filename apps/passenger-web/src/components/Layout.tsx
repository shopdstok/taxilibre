import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import {
  HomeIcon,
  UserIcon,
  ArrowRightOnRectangleIcon,
  BellIcon,
  MapPinIcon,
  ClockIcon,
  CreditCardIcon
} from '@heroicons/react/24/outline';

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  protected?: boolean;
}

const Logo = ({ dark = false }: { dark?: boolean }) => (
  <Link to="/" className="flex items-center gap-2.5 group">
    <div className="w-9 h-9 rounded-xl bg-ink-950 flex items-center justify-center transition-transform duration-300 group-hover:rotate-6">
      <span className="font-display font-black text-brand-400 text-lg leading-none">T</span>
    </div>
    <span className={`font-display text-xl font-extrabold tracking-tight ${dark ? 'text-white' : 'text-ink-950'}`}>
      Taxi<span className="text-brand-500">Libre</span>
    </span>
  </Link>
);

const Layout = ({ children }: { children: React.ReactNode }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const { connected } = useSocket();
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isActive = (path: string): boolean => {
    return location.pathname === path;
  };

  const navigation: NavItem[] = [
    { name: 'Accueil', href: '/', icon: HomeIcon },
    { name: 'Tableau de bord', href: '/dashboard', icon: MapPinIcon, protected: true },
    { name: 'Réserver', href: '/book-ride', icon: ArrowRightOnRectangleIcon, protected: true },
    { name: 'Historique', href: '/ride-history', icon: ClockIcon, protected: true },
    { name: 'Paiement', href: '/payment', icon: CreditCardIcon, protected: true },
    { name: 'Profil', href: '/profile', icon: UserIcon, protected: true },
  ];

  return (
    <>
      <a
        href="#main-content"
        className="absolute left-0 top-0 px-3 py-2 bg-brand-400 text-ink-950 transform -translate-y-4 transition-transform duration-200 focus:translate-y-0 z-50"
      >
        Passer au contenu principal
      </a>

      <div className="min-h-screen bg-ink-50 flex flex-col">
        {/* Header */}
        <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-ink-950/8">
          <div className="container">
            <div className="flex justify-between items-center h-16">
              <Logo />

              {/* Desktop Navigation */}
              <nav className="hidden lg:flex items-center gap-1 rounded-full border border-ink-950/8 bg-ink-50 p-1">
                {navigation.map((item) => {
                  if (item.protected && !isAuthenticated) return null;

                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.name}
                      to={item.href}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                        active
                          ? 'bg-ink-950 text-white'
                          : 'text-ink-600 hover:text-ink-950 hover:bg-white'
                      }`}
                      aria-current={active ? 'page' : undefined}
                    >
                      <item.icon className="w-4 h-4" aria-hidden="true" />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
              </nav>

              {/* Right side actions */}
              <div className="flex items-center gap-3">
                {isAuthenticated && (
                  <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-ink-50 border border-ink-950/8">
                    <div
                      className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-500' : 'bg-red-500'}`}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium text-ink-600">
                      {connected ? 'En ligne' : 'Hors ligne'}
                    </span>
                  </div>
                )}

                {isAuthenticated && (
                  <button
                    className="relative p-2 rounded-full text-ink-600 hover:text-ink-950 hover:bg-ink-100 transition-colors"
                    aria-label="Notifications"
                  >
                    <BellIcon className="w-5 h-5" aria-hidden="true" />
                    <span
                      className="absolute top-1 right-1 w-2 h-2 bg-brand-500 rounded-full ring-2 ring-white"
                      aria-hidden="true"
                    />
                  </button>
                )}

                {isAuthenticated ? (
                  <div className="flex items-center gap-3">
                    <div className="text-right hidden md:block">
                      <p className="text-sm font-semibold text-ink-950 leading-tight">
                        {user?.firstName} {user?.lastName}
                      </p>
                      <p className="text-xs text-ink-500">{user?.email}</p>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-brand-400 flex items-center justify-center" aria-hidden="true">
                      <span className="font-display font-extrabold text-ink-950 text-sm">
                        {user?.firstName?.[0]}{user?.lastName?.[0]}
                      </span>
                    </div>
                    <button
                      onClick={handleLogout}
                      className="p-2 rounded-full text-ink-500 hover:text-ink-950 hover:bg-ink-100 transition-colors"
                      aria-label="Déconnexion"
                    >
                      <ArrowRightOnRectangleIcon className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Link to="/login" className="btn-ghost px-4 py-2 text-sm font-medium hidden sm:inline-flex">
                      Connexion
                    </Link>
                    <Link to="/register" className="btn btn-primary px-5 py-2.5 text-sm">
                      S'inscrire
                    </Link>
                  </div>
                )}

                {/* Mobile menu button */}
                <button
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="lg:hidden p-2 rounded-full text-ink-600 hover:text-ink-950 hover:bg-ink-100 transition-colors"
                  aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
                  aria-controls="mobile-menu"
                  aria-expanded={mobileMenuOpen}
                >
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    {mobileMenuOpen ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                    )}
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Navigation */}
          {mobileMenuOpen && (
            <div id="mobile-menu" className="lg:hidden border-t border-ink-950/8 bg-white">
              <div className="container py-4">
                <nav className="grid gap-1">
                  {navigation.map((item) => {
                    if (item.protected && !isAuthenticated) return null;

                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.name}
                        to={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                          active
                            ? 'bg-ink-950 text-white'
                            : 'text-ink-600 hover:bg-ink-100 hover:text-ink-950'
                        }`}
                      >
                        <item.icon className="w-5 h-5" aria-hidden="true" />
                        <span>{item.name}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>
            </div>
          )}
        </header>

        {/* Main content */}
        <main id="main-content" className="flex-1 container py-8">
          {children}
        </main>

        {/* Footer */}
        <footer className="bg-ink-950 text-white mt-auto">
          <div className="container py-14">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
              <div>
                <Logo dark />
                <p className="mt-4 text-sm text-ink-400 leading-relaxed">
                  La plateforme de courses la plus simple. Sûre, rapide, disponible 24/7.
                </p>
              </div>

              <div>
                <h3 className="eyebrow !text-brand-400 mb-4">Services</h3>
                <ul className="space-y-2.5 text-sm text-ink-300">
                  <li><Link to="/book-ride" className="hover:text-white transition-colors">Réserver une course</Link></li>
                  <li><Link to="/ride-history" className="hover:text-white transition-colors">Historique</Link></li>
                  <li><Link to="/payment" className="hover:text-white transition-colors">Moyens de paiement</Link></li>
                </ul>
              </div>

              <div>
                <h3 className="eyebrow !text-brand-400 mb-4">Assistance</h3>
                <ul className="space-y-2.5 text-sm text-ink-300">
                  <li><Link to="/help" className="hover:text-white transition-colors">Centre d'aide</Link></li>
                  <li><Link to="/contact" className="hover:text-white transition-colors">Contact</Link></li>
                  <li><Link to="/faq" className="hover:text-white transition-colors">FAQ</Link></li>
                </ul>
              </div>

              <div>
                <h3 className="eyebrow !text-brand-400 mb-4">Légal</h3>
                <ul className="space-y-2.5 text-sm text-ink-300">
                  <li><Link to="/terms" className="hover:text-white transition-colors">Conditions</Link></li>
                  <li><Link to="/privacy" className="hover:text-white transition-colors">Confidentialité</Link></li>
                  <li><Link to="/cookies" className="hover:text-white transition-colors">Cookies</Link></li>
                </ul>
              </div>
            </div>

            <div className="border-t border-white/10 mt-12 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-sm text-ink-500">© 2024 TaxiLibre. Tous droits réservés.</p>
              <p className="text-xs font-display font-bold tracking-widest text-brand-500 uppercase">Drive · Ride · Libre</p>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
};

export default Layout;
