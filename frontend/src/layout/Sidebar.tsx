import React from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  FolderKanban,
  BookOpen,
  Bug,
  ClipboardCheck,
  Bot,
  Upload,
  Users,
  Zap,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Brain,
  ScrollText,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import clsx from 'clsx'

interface NavItem {
  label: string
  href?: string
  icon: React.ReactNode
  children?: NavItem[]
  adminOnly?: boolean
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: 'Projects', href: '/projects', icon: <FolderKanban className="h-4 w-4" /> },
  {
    label: 'Boards',
    icon: <Zap className="h-4 w-4" />,
    children: [
      { label: 'Intake', href: '/board/intake', icon: <ArrowRight className="h-3.5 w-3.5" /> },
      { label: 'Execution', href: '/board/execution', icon: <Zap className="h-3.5 w-3.5" /> },
      { label: 'Bugs', href: '/board/bugs', icon: <Bug className="h-3.5 w-3.5" /> },
    ],
  },
  { label: 'Stories', href: '/stories', icon: <BookOpen className="h-4 w-4" /> },
  { label: 'Bugs', href: '/bugs', icon: <Bug className="h-4 w-4" /> },
  { label: 'Review Console', href: '/review', icon: <ClipboardCheck className="h-4 w-4" /> },
  { label: 'Agent Console', href: '/agent', icon: <Bot className="h-4 w-4" /> },
  { label: 'Bulk Upload', href: '/bulk-upload', icon: <Upload className="h-4 w-4" /> },
  { label: 'AI Intake', href: '/intake', icon: <Brain className="h-4 w-4" /> },
  { label: 'Audit Log', href: '/audit', icon: <ScrollText className="h-4 w-4" /> },
  { label: 'AI Pipeline', href: '/pipeline', icon: <Sparkles className="h-4 w-4" /> },
  {
    label: 'Admin',
    icon: <Users className="h-4 w-4" />,
    adminOnly: true,
    children: [
      { label: 'Users', href: '/admin/users', icon: <Users className="h-3.5 w-3.5" /> },
    ],
  },
]

function NavItemComponent({ item, depth = 0 }: { item: NavItem; depth?: number }) {
  const location = useLocation()
  const { isRole } = useAuth()
  const [open, setOpen] = React.useState(() => {
    if (item.children) {
      return item.children.some(child => child.href && location.pathname.startsWith(child.href))
    }
    return false
  })

  if (item.adminOnly && !isRole('admin')) return null

  if (item.children) {
    return (
      <div>
        <button
          onClick={() => setOpen(v => !v)}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors text-sm"
        >
          {item.icon}
          <span className="flex-1 text-left font-medium">{item.label}</span>
          {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>
        {open && (
          <div className="ml-3 mt-0.5 pl-3 border-l border-gray-700 space-y-0.5">
            {item.children.map(child => (
              <NavItemComponent key={child.label} item={child} depth={depth + 1} />
            ))}
          </div>
        )}
      </div>
    )
  }

  if (!item.href) return null

  return (
    <NavLink
      to={item.href}
      className={({ isActive }) =>
        clsx(
          'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors',
          isActive
            ? 'bg-blue-600 text-white font-medium'
            : 'text-gray-400 hover:text-white hover:bg-white/10'
        )
      }
    >
      {item.icon}
      <span>{item.label}</span>
    </NavLink>
  )
}

export default function Sidebar() {
  const { user } = useAuth()

  return (
    <aside className="flex flex-col h-full bg-gray-900 w-56 flex-shrink-0">
      {/* Logo */}
      <div className="px-4 py-5 border-b border-gray-800">
        <div className="flex items-center gap-2.5">
          <div className="bg-blue-600 p-1.5 rounded-lg">
            <Zap className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-white font-bold text-base">ExecPlane</span>
            <p className="text-gray-500 text-xs">AI Delivery Tracker</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5 scrollbar-thin">
        {navItems.map(item => (
          <NavItemComponent key={item.label} item={item} />
        ))}
      </nav>

      {/* User badge at bottom */}
      <div className="px-3 py-4 border-t border-gray-800">
        <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg">
          <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.full_name || 'User'}</p>
            <p className="text-xs text-gray-500 capitalize">
              {(typeof user?.role === 'string' ? user.role : user?.role?.name)?.replace(/_/g, ' ') || 'No role'}
            </p>
          </div>
        </div>
      </div>
    </aside>
  )
}
