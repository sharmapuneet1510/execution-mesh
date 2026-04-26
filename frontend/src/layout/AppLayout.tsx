import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import ToastContainer from '../components/ui/Toast'
import { useUiStore } from '../store/ui.store'
import clsx from 'clsx'

export default function AppLayout() {
  const sidebarCollapsed = useUiStore(s => s.sidebarCollapsed)

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <div className={clsx(
        'transition-all duration-300 flex-shrink-0',
        sidebarCollapsed ? 'w-0 overflow-hidden' : 'w-56'
      )}>
        <Sidebar />
      </div>

      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {/* Toast Notifications */}
      <ToastContainer />
    </div>
  )
}
