import React from 'react';
import { Bell, Search, User, Menu } from 'lucide-react';

interface NavbarProps {
  user?: {
    name: string;
    avatar?: string;
    role?: string;
  };
  onMenuToggle?: () => void;
  onNotificationClick?: () => void;
  onProfileClick?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  onMenuToggle,
  onNotificationClick,
  onProfileClick
}) => {
  return (
    <header className="h-16 bg-white border-b border-gray-100 flex items-center justify-between px-6 sticky top-0 z-30">
      <div className="flex items-center">
        <button
          onClick={onMenuToggle}
          className="p-2 text-gray-500 hover:bg-gray-50 rounded-lg lg:hidden"
        >
          <Menu size={20} />
        </button>
        <div className="hidden md:flex items-center bg-gray-50 rounded-xl px-3 py-1.5 ml-4">
          <Search size={18} className="text-gray-400 mr-2" />
          <input
            type="text"
            placeholder="Rechercher..."
            className="bg-transparent border-none focus:ring-0 text-sm w-64"
          />
        </div>
      </div>

      <div className="flex items-center space-x-4">
        <button
          onClick={onNotificationClick}
          className="p-2 text-gray-500 hover:bg-gray-50 rounded-lg relative"
        >
          <Bell size={20} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
        </button>

        <div className="h-8 w-px bg-gray-100 mx-2"></div>

        <button
          onClick={onProfileClick}
          className="flex items-center space-x-3 hover:bg-gray-50 p-1.5 rounded-xl transition"
        >
          <div className="text-right hidden sm:block">
            <p className="text-sm font-bold text-gray-900">{user?.name || 'Utilisateur'}</p>
            <p className="text-xs text-gray-500 capitalize">{user?.role || 'Membre'}</p>
          </div>
          <div className="w-9 h-9 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center font-bold">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full object-cover" />
            ) : (
              (user?.name?.[0] || 'U').toUpperCase()
            )}
          </div>
        </button>
      </div>
    </header>
  );
};
