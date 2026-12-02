import { useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { motion } from 'framer-motion'
import { Trash2, Eye, Edit3, Columns2, Maximize, Minimize, FileText, Vault, ChevronLeft } from 'lucide-react'
import { useStore } from '../store'

function useDebouncedSave(id: string | null, title: string, body: string, folder: string, tags: string) {
  const { updateNote } = useStore.getState()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!id) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      updateNote(id, {
        title,
        body,
        folder,
        tags: tags.split(',').map(t => t.trim().replace(/^#/, '')).filter(Boolean),
      })
    }, 600)
    return () => { if (timer.current) clearTimeout(timer.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, title, body, folder, tags])
}

export default function Editor({ onBack }: { onBack?: () => void }) {
  const s = useStore()
  const note = useMemo(() => s.notes.find(n => n.id === s.selectedId) ?? null, [s.notes, s.selectedId])
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [folder, setFolder] = useState('Notes')
  const [tags, setTags] = useState('')
  const [confirmDel, setConfirmDel] = useState(false)

  useEffect(() => {
    setTitle(note?.title ?? '')
    setBody(note?.body ?? '')
    setFolder(note?.folder ?? 'Notes')
    setTags(note?.tags.join(', ') ?? '')
    setConfirmDel(false)
  }, [note?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useDebouncedSave(note?.id ?? null, title, body, folder, tags)

  if (!note) {
    return (
      <div className="h-full hidden lg:flex flex-col items-center justify-center text-center p-8 bg-ink-850">
        <div className="w-16 h-16 rounded-2xl bg-violet-500/10 flex items-center justify-center mb-4">
          <FileText className="w-7 h-7 text-violet-300" />
        </div>
        <p className="font-medium text-lg">Select a note</p>
        <p className="text-sm text-neutral-500 mt-1 max-w-xs">Everything is encrypted on this device before it ever leaves it.</p>
      </div>
    )
  }

  const folders = Array.from(new Set(s.notes.map(n => n.folder)))

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`h-full flex flex-col ${s.focusMode ? 'bg-ink-950' : 'bg-ink-850'}`}>
      <div className="flex items-center gap-1.5 px-2 sm:px-3 py-2 border-b border-white/5">
        {onBack && (
          <button onClick={onBack} className="lg:hidden p-2 rounded-lg hover:bg-white/5"><ChevronLeft className="w-5 h-5" /></button>
        )}
        {note.isVault && <Vault className="w-4 h-4 text-amber-300 ml-1" />}
        <div className="flex-1" />
        <div className="hidden sm:flex rounded-lg bg-ink-800 p-0.5">
          {([
            { v: 'edit', icon: Edit3 },
            { v: 'split', icon: Columns2 },
            { v: 'preview', icon: Eye },
          ] as const).map(({ v, icon: Icon }) => (
            <button key={v} onClick={() => s.setView(v)}
              className={`p-1.5 rounded-md ${s.view === v ? 'bg-violet-500 text-white' : 'text-neutral-400'}`}>
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>
        <button onClick={() => s.toggleFocus()} className="p-2 rounded-lg hover:bg-white/5 text-neutral-400" title="Focus mode">
          {s.focusMode ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
        </button>
        {confirmDel ? (
          <div className="flex gap-1">
            <button onClick={() => { s.deleteNote(note.id); onBack?.() }} className="px-2.5 py-1.5 rounded-lg bg-red-500 text-white text-xs font-medium">Confirm</button>
            <button onClick={() => setConfirmDel(false)} className="px-2.5 py-1.5 rounded-lg bg-ink-800 text-xs">Cancel</button>
          </div>
        ) : (
          <button onClick={() => setConfirmDel(true)} className="p-2 rounded-lg hover:bg-white/5 text-neutral-400 hover:text-red-400" title="Delete">
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {!s.focusMode && (
        <div className="flex gap-2 px-3 sm:px-5 pt-3">
          <input value={folder} onChange={e => setFolder(e.target.value)} list="folders" placeholder="Folder"
            className="w-28 text-xs px-2 py-1.5 rounded-lg bg-ink-800 border border-white/5 focus:border-violet-400 focus:outline-none" />
          <datalist id="folders">{folders.map(f => <option key={f} value={f} />)}</datalist>
          <input value={tags} onChange={e => setTags(e.target.value)} placeholder="tags, comma separated"
            className="flex-1 text-xs px-2 py-1.5 rounded-lg bg-ink-800 border border-white/5 focus:border-violet-400 focus:outline-none" />
        </div>
      )}

      <div className={`flex-1 flex min-h-0 ${s.focusMode ? 'max-w-2xl w-full mx-auto' : ''}`}>
        {(s.view === 'edit' || s.view === 'split') && (
          <div className={`flex flex-col min-h-0 ${s.view === 'split' ? 'w-1/2 border-r border-white/5' : 'flex-1'}`}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title"
              className="px-4 sm:px-6 pt-4 pb-2 text-xl sm:text-2xl font-semibold bg-transparent focus:outline-none placeholder:text-neutral-600" />
            <textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Start writing in Markdown…"
              className="flex-1 px-4 sm:px-6 py-2 bg-transparent resize-none focus:outline-none text-[16px] leading-[1.6] placeholder:text-neutral-600" />
          </div>
        )}
        {(s.view === 'preview' || s.view === 'split') && (
          <div className={`min-h-0 overflow-y-auto px-4 sm:px-6 py-4 prose-custom ${s.view === 'split' ? 'w-1/2' : 'flex-1'}`}>
            <h1 className="text-xl sm:text-2xl font-semibold mb-3">{title || 'Untitled'}</h1>
            <div className="markdown">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{body || '*Nothing to preview yet.*'}</ReactMarkdown>
            </div>
          </div>
        )}
      </div>
      <p className="text-[11px] text-neutral-600 text-center py-1.5 border-t border-white/5">Auto-saved · encrypted with AES-256-GCM</p>
    </motion.div>
  )
}
