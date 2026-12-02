import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  FolderOpen, Tag, Vault, Lock, Plus, Search, Settings2, Download,
  Moon, Sun, LogOut, RefreshCw, ShieldCheck, CloudOff, X, ChevronLeft,
} from 'lucide-react'
import { useStore } from '../store'

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const s = useStore()
  const folders = ['All', ...Array.from(new Set(s.notes.filter(n => !n.isVault || s.vaultOpen).map(n => n.folder)))]
  const tags = Array.from(new Set(s.notes.flatMap(n => n.tags)))
  const [showSettings, setShowSettings] = useState(false)
  const [showVault, setShowVault] = useState(false)

  return (
    <div className="h-full flex flex-col bg-ink-900 border-r border-white/5">
      <div className="p-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
          <input
            value={s.search}
            onChange={(e) => s.setSearch(e.target.value)}
            placeholder="Search notes…"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-ink-800 border border-white/5 text-sm focus:border-violet-400 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 space-y-4 pb-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-neutral-500 px-1 mb-1">Folders</p>
          {folders.map(f => (
            <button
              key={f}
              onClick={() => { s.setFolder(f); s.setVaultFilter(false); onNavigate?.() }}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm transition ${s.activeFolder === f && !s.vaultFilter ? 'bg-violet-500/20 text-violet-200' : 'text-neutral-300 hover:bg-white/5'}`}
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
              <span className="truncate">{f}</span>
            </button>
          ))}
        </div>

        {tags.length > 0 && (
          <div>
            <p className="text-[11px] uppercase tracking-wider text-neutral-500 px-1 mb-1">Tags</p>
            <div className="flex flex-wrap gap-1.5 px-1">
              {tags.map(t => (
                <button
                  key={t}
                  onClick={() => s.setTag(s.activeTag === t ? null : t)}
                  className={`text-xs px-2 py-1 rounded-full border transition ${s.activeTag === t ? 'bg-violet-500 border-violet-500 text-white' : 'border-white/10 text-neutral-300 hover:border-violet-400'}`}
                >
                  #{t}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="text-[11px] uppercase tracking-wider text-neutral-500 px-1 mb-1">Private</p>
          {s.vaultOpen ? (
            <button
              onClick={() => { s.setVaultFilter(!s.vaultFilter); onNavigate?.() }}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm transition ${s.vaultFilter ? 'bg-amber-400/20 text-amber-200' : 'text-neutral-300 hover:bg-white/5'}`}
            >
              <Vault className="w-4 h-4 shrink-0 text-amber-300" /> Vault
              <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200">open</span>
            </button>
          ) : (
            <button
              onClick={() => setShowVault(true)}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm text-neutral-300 hover:bg-white/5 transition"
            >
              <Lock className="w-4 h-4 shrink-0 text-amber-300/70" /> Unlock vault
            </button>
          )}
          {s.vaultOpen && (
            <button onClick={() => s.closeVault()} className="w-full text-left text-xs text-neutral-500 hover:text-neutral-300 px-2.5 py-1">
              Lock vault
            </button>
          )}
        </div>
      </div>

      <div className="p-3 border-t border-white/5 space-y-1">
        <div className="flex items-center gap-1.5 px-1 pb-1 text-[11px] text-neutral-500">
          <ShieldCheck className="w-3.5 h-3.5 text-green-400" /> Encrypted
          {s.cloudOk ? (
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green-400" /> synced</span>
          ) : (
            <span className="flex items-center gap-1 text-amber-300"><CloudOff className="w-3 h-3" /> offline-only</span>
          )}
        </div>
        <div className="flex gap-1">
          <button onClick={() => s.toggleDark()} className="p-2 rounded-lg hover:bg-white/5" title="Theme">
            {s.dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button onClick={() => setShowSettings(true)} className="p-2 rounded-lg hover:bg-white/5" title="Settings">
            <Settings2 className="w-4 h-4" />
          </button>
          <button onClick={() => s.exportAll()} className="p-2 rounded-lg hover:bg-white/5" title="Export">
            <Download className="w-4 h-4" />
          </button>
          <button onClick={() => s.refresh()} className="p-2 rounded-lg hover:bg-white/5" title="Sync">
            <RefreshCw className={`w-4 h-4 ${s.syncing ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={() => s.lock()} className="p-2 rounded-lg hover:bg-white/5 ml-auto" title="Lock">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
        {showVault && <VaultPrompt onClose={() => setShowVault(false)} />}
      </AnimatePresence>
    </div>
  )
}

function SettingsModal({ onClose }: { onClose: () => void }) {
  const s = useStore()
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }}
        className="w-full max-w-xs rounded-2xl bg-ink-900 border border-white/10 p-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold">Settings</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-ink-800"><X className="w-4 h-4" /></button>
        </div>
        <label className="text-sm text-neutral-300 block mb-2">Auto-lock after inactivity</label>
        <div className="flex gap-1.5">
          {[1, 5, 15, 30].map(m => (
            <button key={m} onClick={() => s.setAutoLock(m)}
              className={`flex-1 py-1.5 rounded-lg text-sm ${s.autoLockMin === m ? 'bg-violet-500 text-white' : 'bg-ink-800 text-neutral-300'}`}>
              {m}m
            </button>
          ))}
        </div>
        <label className="text-sm text-neutral-300 block mt-4 mb-2">Editor view</label>
        <div className="flex gap-1.5">
          {(['edit', 'preview', 'split'] as const).map(v => (
            <button key={v} onClick={() => s.setView(v)}
              className={`flex-1 py-1.5 rounded-lg text-sm capitalize ${s.view === v ? 'bg-violet-500 text-white' : 'bg-ink-800 text-neutral-300'}`}>
              {v}
            </button>
          ))}
        </div>
        {!s.cloudOk && (
          <p className="text-xs text-amber-300 mt-4">No Supabase credentials — running offline-only. Add VITE_SUPABASE_URL + KEY in .env to sync.</p>
        )}
      </motion.div>
    </motion.div>
  )
}

function VaultPrompt({ onClose }: { onClose: () => void }) {
  const { openVault, error } = useStore()
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    await openVault(pin)
    setBusy(false)
    if (useStore.getState().vaultOpen) onClose()
  }
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }}
        className="w-full max-w-xs rounded-2xl bg-ink-900 border border-amber-400/20 p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2"><Vault className="w-5 h-5 text-amber-300" /><h2 className="font-semibold">Private Vault</h2></div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-ink-800"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-xs text-neutral-400 mb-3">Separate 4-digit vault PIN decrypts vault notes.</p>
        <input autoFocus type="password" inputMode="numeric" maxLength={4} value={pin}
          onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          onKeyDown={e => e.key === 'Enter' && go()} placeholder="••••"
          className="w-full text-center text-3xl tracking-[0.5em] py-3 rounded-xl bg-ink-800 border border-white/10 focus:border-amber-300 focus:outline-none mb-3" />
        {error && <p className="text-xs text-red-400 text-center mb-2">{error}</p>}
        <button onClick={go} disabled={pin.length !== 4 || busy}
          className="w-full py-2.5 rounded-xl bg-amber-400 text-black font-medium hover:bg-amber-300 disabled:opacity-40">
          {busy ? 'Decrypting…' : 'Open vault'}
        </button>
      </motion.div>
    </motion.div>
  )
}

export function MobileTopbar({ onMenu, onNew }: { onMenu: () => void; onNew: () => void }) {
  const s = useStore()
  return (
    <div className="lg:hidden flex items-center gap-2 p-3 border-b border-white/5 bg-ink-900">
      <button onClick={onMenu} className="p-2 rounded-lg hover:bg-white/5"><ChevronLeft className="w-5 h-5 rotate-180" /></button>
      <div className="flex-1 relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
        <input value={s.search} onChange={e => s.setSearch(e.target.value)} placeholder="Search…"
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-ink-800 text-sm focus:outline-none focus:border-violet-400 border border-white/5" />
      </div>
      <button onClick={onNew} className="p-2.5 rounded-xl bg-violet-500"><Plus className="w-5 h-5" /></button>
    </div>
  )
}
