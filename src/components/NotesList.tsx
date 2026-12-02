import { motion } from 'framer-motion'
import { FileText, Plus, Vault } from 'lucide-react'
import { useStore } from '../store'

function excerpt(body: string): string {
  return body.replace(/[#*`>\-[\]()!]/g, '').slice(0, 120) || 'No additional text'
}

export default function NotesList({ onOpen }: { onOpen?: () => void }) {
  const s = useStore()
  const q = s.search.toLowerCase()
  const notes = s.notes.filter(n => {
    if (s.vaultFilter && !n.isVault) return false
    if (!s.vaultFilter && n.isVault && !s.vaultOpen) return false
    if (!s.vaultFilter && s.activeFolder !== 'All' && n.folder !== s.activeFolder) return false
    if (s.activeTag && !n.tags.includes(s.activeTag)) return false
    if (q && !(n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q))) return false
    return true
  })

  const newNote = async () => {
    await s.createNote(s.vaultFilter)
    onOpen?.()
  }

  return (
    <div className="h-full flex flex-col bg-ink-950 lg:bg-ink-900 lg:border-r border-white/5">
      <div className="hidden lg:flex items-center justify-between p-3">
        <h2 className="font-semibold text-sm text-neutral-300">
          {s.vaultFilter ? 'Vault' : s.activeFolder} <span className="text-neutral-500">· {notes.length}</span>
        </h2>
        <button onClick={newNote} className="p-2 rounded-lg bg-violet-500 hover:bg-violet-400 transition" title="New note">
          <Plus className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {notes.length === 0 ? (
          <div className="text-center py-16 px-6">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-500/10 flex items-center justify-center mb-4">
              <FileText className="w-6 h-6 text-violet-300" />
            </div>
            <p className="font-medium text-neutral-200">No notes yet</p>
            <p className="text-sm text-neutral-500 mt-1 mb-4">Your encrypted notes will appear here.</p>
            <button onClick={newNote} className="px-4 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-sm font-medium transition">
              Create your first note
            </button>
          </div>
        ) : (
          notes.map(n => (
            <motion.button
              key={n.id}
              layout
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => { s.select(n.id); onOpen?.() }}
              className={`w-full text-left p-3 rounded-xl border transition ${s.selectedId === n.id ? 'bg-violet-500/15 border-violet-400/30' : 'bg-transparent border-transparent hover:bg-white/5'}`}
            >
              <div className="flex items-center gap-1.5">
                {n.isVault && <Vault className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                <p className="font-medium text-[15px] truncate">{n.title || 'Untitled'}</p>
              </div>
              <p className="text-[13px] text-neutral-400 truncate mt-0.5">{excerpt(n.body)}</p>
              <p className="text-[11px] text-neutral-600 mt-1">
                {new Date(n.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {n.folder}
              </p>
            </motion.button>
          ))
        )}
      </div>
    </div>
  )
}
