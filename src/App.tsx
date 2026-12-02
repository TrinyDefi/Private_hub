import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Plus } from 'lucide-react'
import Auth from './components/Auth'
import { Sidebar, MobileTopbar } from './components/Sidebar'
import NotesList from './components/NotesList'
import Editor from './components/Editor'
import { useStore } from './store'

type MobilePane = 'list' | 'editor' | 'menu'

export default function App() {
  const { status, dark, lock, autoLockMin, createNote, vaultFilter } = useStore()
  const [pane, setPane] = useState<MobilePane>('list')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.body.style.background = dark ? '#0f0f0f' : '#f5f4f0'
  }, [dark])

  // Auto-lock on inactivity
  useEffect(() => {
    if (status !== 'unlocked') return
    let t: ReturnType<typeof setTimeout>
    const reset = () => {
      clearTimeout(t)
      t = setTimeout(() => useStore.getState().lock(), autoLockMin * 60 * 1000)
    }
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll']
    events.forEach(e => window.addEventListener(e, reset, { passive: true }))
    reset()
    return () => {
      clearTimeout(t)
      events.forEach(e => window.removeEventListener(e, reset))
    }
  }, [status, autoLockMin, lock])

  if (status !== 'unlocked') return <Auth />

  return (
    <div className={`h-screen flex flex-col ${dark ? 'bg-ink-950 text-neutral-100' : 'bg-[#f5f4f0] text-neutral-900'}`}>
      <MobileTopbar onMenu={() => setPane('menu')} onNew={() => createNote(vaultFilter)} />

      <div className="flex-1 flex min-h-0">
        {/* Desktop: 3-pane */}
        <div className="hidden lg:block w-64 shrink-0"><Sidebar /></div>
        <div className="hidden lg:block w-80 shrink-0"><NotesList /></div>
        <div className="hidden lg:block flex-1 min-w-0"><Editor /></div>

        {/* Mobile/tablet: single pane */}
        <div className="lg:hidden flex-1 min-w-0">
          <AnimatePresence mode="wait">
            {pane === 'menu' && (
              <div key="menu" className="h-full"><Sidebar onNavigate={() => setPane('list')} /></div>
            )}
            {pane === 'list' && (
              <div key="list" className="h-full"><NotesList onOpen={() => setPane('editor')} /></div>
            )}
            {pane === 'editor' && (
              <div key="editor" className="h-full"><Editor onBack={() => setPane('list')} /></div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Mobile FAB */}
      {pane === 'list' && (
        <button
          onClick={() => createNote(vaultFilter).then(() => setPane('editor'))}
          className="lg:hidden fixed bottom-6 right-6 w-14 h-14 rounded-2xl bg-violet-500 shadow-xl flex items-center justify-center"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}
    </div>
  )
}
