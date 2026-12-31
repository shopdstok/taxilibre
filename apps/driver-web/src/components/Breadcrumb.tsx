import { Fragment } from 'react'
import { useLocation, NavLink } from 'react-router-dom'

export function Breadcrumb() {
  const location = useLocation()
  const pathname = location.pathname
  
  // Define breadcrumb items based on route
  const items = getBreadcrumbItems(pathname)
  
  return (
    <nav className="flex items-center gap-2 text-sm text-muted-foreground">
      <ol className="flex items-center gap-2">
        {items.map((item, index) => (
          <Fragment key={item.href}>
            {index > 0 && (
              <span className="text-muted-foreground">/</span>
            )}
            {item.href === pathname ? (
              <span className="font-medium">{item.label}</span>
            ) : (
              <NavLink to={item.href} className="hover:underline">
                {item.label}
              </NavLink>
            )}
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}

interface BreadcrumbItem {
  label: string
  href: string
}

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Tableau de bord',
  'ride-requests': 'Demandes de courses',
  'active-ride': 'Course en cours',
  'ride-history': 'Historique',
  earnings: 'Gains',
  wallet: 'Portefeuille',
  vehicle: 'Véhicule',
  documents: 'Documents',
  'vehicle-documents': 'Documents véhicule',
  notifications: 'Notifications',
  messages: 'Messages',
  availability: 'Disponibilités',
  settings: 'Paramètres',
  support: 'Support',
  profile: 'Profil',
}

function getBreadcrumbItems(pathname: string): BreadcrumbItem[] {
  // Remove leading slash and split
  const parts = pathname.slice(1).split('/').filter(Boolean)

  if (parts.length === 0 || (parts.length === 1 && parts[0] === 'dashboard')) {
    return [{ label: ROUTE_LABELS.dashboard, href: '/dashboard' }]
  }

  const items: BreadcrumbItem[] = []
  let currentPath = ''

  // Add dashboard as root
  items.push({ label: ROUTE_LABELS.dashboard, href: '/dashboard' })

  // Add each part
  for (let i = 0; i < parts.length; i++) {
    currentPath += `/${parts[i]}`

    // The dashboard root is already represented by the first item
    if (currentPath === '/dashboard') continue

    const label =
      ROUTE_LABELS[parts[i]] ??
      parts[i].replace('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase())

    items.push({ label, href: currentPath })
  }

  return items
}
