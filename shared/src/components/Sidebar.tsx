import React from 'react';
import { LucideIcon } from 'lucide-react';

interface SidebarItem {
  label: string;
  icon: LucideIcon;
  path: string;
  active?: boolean;
}

interface SidebarProps {
  items: SidebarItem[];
  brandName?: string;
  logo?: React.ReactNode;
  footer?: React.ReactNode;
  onItemClick?: (path: string) => void;
  activePath?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  items,
  brandName = 'TaxiLibre',
  logo,
  footer,
  onItemClick,
  activePath
}) => {
  return (
    <div className="flex flex-col h-full w-64 bg-brand-950 text-white shadow-xl">
      <div className="flex items-center px-6 py-8">
        {logo || <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center font-bold text-xl mr-3">T</div>}
        <span className="text-xl font-bold tracking-tight">{brandName}</span>
      </div>

      <nav className="flex-1 px-4 space-y-1">
        {items.map((item) => {
          const isActive = activePath === item.path || item.active;
          return (
            <button
              key={item.path}
              onClick={() => onItemClick?.(item.path)}
              className={`w-full flex items-center px-4 py-3 rounded-xl transition-all duration-200 group ${
                isActive
                  ? 'bg-brand-500 text-white shadow-lg shadow-brand-500/20'
                  : 'text-brand-300 hover:bg-brand-900 hover:text-white'
              }`}
            >
              <item.icon
                size={20}
                className={`mr-3 transition-transform group-hover:scale-110 ${isActive ? 'text-white' : 'text-brand-400'}`}
              />
              <span className="font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {footer && (
        <div className="p-4 border-t border-brand-900">
          {footer}
        </div>
      )}
    </div>
  );
};
