import { useUiStore } from '../store/ui.store'

export function useToast() {
  const addToast = useUiStore(s => s.addToast)

  const showToast = (title: string, type: 'success' | 'error' | 'info' | 'warning' = 'info', message?: string) =>
    addToast({ type, title, message })

  return {
    showToast,
    success: (title: string, message?: string) => addToast({ type: 'success', title, message }),
    error: (title: string, message?: string) => addToast({ type: 'error', title, message }),
    info: (title: string, message?: string) => addToast({ type: 'info', title, message }),
    warning: (title: string, message?: string) => addToast({ type: 'warning', title, message }),
  }
}
