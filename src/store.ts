import { create } from 'zustand'
import {
  decryptNote,
  deriveMasterKey,
  deriveUserId,
  encryptNote,
  isValidSeed,
  normalizeSeed,
} from './lib/crypto'
import { getSupabase, isCloudEnabled, type EncryptedRow } from './lib/supabase'
import { cacheRows, deleteCachedRow, getCachedRows, putCachedRow } from './lib/db'

export interface Note {
  id: string
  title: string
  body: string
  folder: string
  tags: string[]
  updatedAt: string
  isVault: boolean
}

interface State {
  status: 'locked' | 'unlocking' | 'unlocked'
  error: string | null
  userId: string | null
  masterKey: CryptoKey | null
  vaultKey: CryptoKey | null
  vaultOpen: boolean
  seed: string | null // held in memory only, cleared on lock
  notes: Note[]
  selectedId: string | null
  search: string
  activeFolder: string
  activeTag: string | null
  vaultFilter: boolean
  dark: boolean
  focusMode: boolean
  view: 'edit' | 'preview' | 'split'
  autoLockMin: number
  syncing: boolean
  cloudOk: boolean

  unlock: (seed: string, pin: string) => Promise<void>
  lock: () => void
  openVault: (vaultPin: string) => Promise<void>
  closeVault: () => void
  refresh: () => Promise<void>
  createNote: (isVault: boolean) => Promise<void>
  updateNote: (id: string, patch: Partial<Note>) => Promise<void>
  deleteNote: (id: string) => Promise<void>
  select: (id: string | null) => void
  setSearch: (s: string) => void
  setFolder: (f: string) => void
  setTag: (t: string | null) => void
  setVaultFilter: (v: boolean) => void
  toggleDark: () => void
  toggleFocus: () => void
  setView: (v: State['view']) => void
  setAutoLock: (m: number) => void
  exportAll: () => void
}

const HAS_ACCOUNT_KEY = 'pn-has-account'

export const useStore = create<State>((set, get) => ({
  status: 'locked',
  error: null,
  userId: null,
  masterKey: null,
  vaultKey: null,
  vaultOpen: false,
  seed: null,
  notes: [],
  selectedId: null,
  search: '',
  activeFolder: 'All',
  activeTag: null,
  vaultFilter: false,
  dark: true,
  focusMode: false,
  view: 'split',
  autoLockMin: 5,
  syncing: false,
  cloudOk: isCloudEnabled(),

  unlock: async (seed, pin) => {
    const clean = normalizeSeed(seed)
    if (!isValidSeed(clean)) {
      set({ error: 'That seed phrase is not valid. Check each word.' })
      return
    }
    if (!/^\d{4}$/.test(pin)) {
      set({ error: 'PIN must be 4 digits.' })
      return
    }
    set({ status: 'unlocking', error: null })
    try {
      const [masterKey, userId] = await Promise.all([
        deriveMasterKey(clean, pin, false),
        deriveUserId(clean, pin),
      ])
      localStorage.setItem(HAS_ACCOUNT_KEY, '1')
      set({ status: 'unlocked', userId, masterKey, seed: clean, selectedId: null })
      await get().refresh()
    } catch {
      set({ status: 'locked', error: 'Unlock failed. Wrong seed or PIN?' })
    }
  },

  lock: () => {
    set({
      status: 'locked',
      userId: null,
      masterKey: null,
      vaultKey: null,
      vaultOpen: false,
      seed: null,
      notes: [],
      selectedId: null,
      search: '',
      vaultFilter: false,
      error: null,
    })
  },

  openVault: async (vaultPin) => {
    const { seed } = get()
    if (!seed || !/^\d{4}$/.test(vaultPin)) {
      set({ error: 'Vault PIN must be 4 digits.' })
      return
    }
    set({ error: null })
    try {
      const vaultKey = await deriveMasterKey(seed, vaultPin, true)
      // Verify by trial-decrypting a vault row, if any exist
      const sb = getSupabase()
      const { userId } = get()
      let rows: EncryptedRow[] = []
      if (sb && userId) {
        const { data } = await sb
          .from('notes')
          .select('*')
          .eq('user_id', userId)
          .eq('is_vault', true)
          .limit(1)
        rows = (data as EncryptedRow[]) ?? []
      } else {
        rows = (await getCachedRows()).filter((r) => r.is_vault).slice(0, 1)
      }
      if (rows.length > 0) {
        await decryptNote(vaultKey, rows[0].encrypted_content, rows[0].iv)
      }
      set({ vaultKey, vaultOpen: true })
      await get().refresh()
    } catch {
      set({ error: 'Could not open vault — wrong vault PIN.' })
    }
  },

  closeVault: () => set({ vaultKey: null, vaultOpen: false, vaultFilter: false }),

  refresh: async () => {
    const { userId, masterKey, vaultKey } = get()
    if (!userId || !masterKey) return
    set({ syncing: true })
    try {
      let rows: EncryptedRow[] = []
      const sb = getSupabase()
      if (sb) {
        const { data, error } = await sb
          .from('notes')
          .select('*')
          .eq('user_id', userId)
          .order('updated_at', { ascending: false })
        if (error) throw error
        rows = (data as EncryptedRow[]) ?? []
        await cacheRows(rows)
      } else {
        rows = await getCachedRows()
      }
      const out: Note[] = []
      for (const r of rows) {
        try {
          const key = r.is_vault ? vaultKey : masterKey
          if (!key) continue // vault locked → skip vault rows
          const p = await decryptNote(key, r.encrypted_content, r.iv)
          out.push({
            id: r.id,
            title: p.title,
            body: p.body,
            folder: r.folder || p.folder || 'Notes',
            tags: r.tags?.length ? r.tags : p.tags,
            updatedAt: r.updated_at,
            isVault: r.is_vault,
          })
        } catch {
          // Wrong key for this row (e.g. vault PIN changed) — skip
        }
      }
      out.sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))
      set((s) => ({
        notes: out,
        syncing: false,
        selectedId: s.selectedId && out.some((n) => n.id === s.selectedId) ? s.selectedId : null,
      }))
    } catch {
      // Offline fallback
      const cached = await getCachedRows()
      const { masterKey: mk, vaultKey: vk } = get()
      const out: Note[] = []
      for (const r of cached) {
        try {
          const key = r.is_vault ? vk : mk
          if (!key) continue
          const p = await decryptNote(key, r.encrypted_content, r.iv)
          out.push({
            id: r.id,
            title: p.title,
            body: p.body,
            folder: r.folder || p.folder || 'Notes',
            tags: r.tags?.length ? r.tags : p.tags,
            updatedAt: r.updated_at,
            isVault: r.is_vault,
          })
        } catch { /* skip */ }
      }
      set({ notes: out, syncing: false })
    }
  },

  createNote: async (isVault) => {
    const { userId, masterKey, vaultKey } = get()
    const key = isVault ? vaultKey : masterKey
    if (!userId || !key) return
    const now = new Date().toISOString()
    const enc = await encryptNote(key, { title: 'Untitled', body: '', folder: 'Notes', tags: [] })
    const id = crypto.randomUUID()
    const row: EncryptedRow = {
      id,
      user_id: userId,
      encrypted_content: enc.blob,
      iv: enc.iv,
      title_encrypted: enc.titleBlob,
      is_vault: isVault,
      folder: 'Notes',
      tags: [],
      updated_at: now,
    }
    const sb = getSupabase()
    if (sb) {
      const { error } = await sb.from('notes').insert({
        id,
        user_id: userId,
        encrypted_content: enc.blob,
        iv: enc.iv,
        title_encrypted: enc.titleBlob,
        is_vault: isVault,
        folder: 'Notes',
        tags: [],
      })
      if (error) {
        set({ error: 'Sync failed — saved locally.' })
      }
    }
    await putCachedRow(row)
    const note: Note = { id, title: 'Untitled', body: '', folder: 'Notes', tags: [], updatedAt: now, isVault }
    set((s) => ({ notes: [note, ...s.notes], selectedId: id }))
  },

  updateNote: async (id, patch) => {
    const { notes, userId, masterKey, vaultKey } = get()
    const cur = notes.find((n) => n.id === id)
    if (!cur || !userId) return
    const next = { ...cur, ...patch, updatedAt: new Date().toISOString() }
    set((s) => ({ notes: s.notes.map((n) => (n.id === id ? next : n)) }))
    const key = (patch.isVault ?? cur.isVault) ? vaultKey : masterKey
    if (!key) return
    try {
      const enc = await encryptNote(key, {
        title: next.title,
        body: next.body,
        folder: next.folder,
        tags: next.tags,
      })
      const sb = getSupabase()
      if (sb) {
        await sb
          .from('notes')
          .update({
            encrypted_content: enc.blob,
            iv: enc.iv,
            title_encrypted: enc.titleBlob,
            folder: next.folder,
            tags: next.tags,
            updated_at: next.updatedAt,
          })
          .eq('id', id)
          .eq('user_id', userId)
      }
      await putCachedRow({
        id,
        user_id: userId,
        encrypted_content: enc.blob,
        iv: enc.iv,
        title_encrypted: enc.titleBlob,
        is_vault: next.isVault,
        folder: next.folder,
        tags: next.tags,
        updated_at: next.updatedAt,
      })
    } catch {
      set({ error: 'Save failed — will retry on refresh.' })
    }
  },

  deleteNote: async (id) => {
    const { userId } = get()
    set((s) => ({
      notes: s.notes.filter((n) => n.id !== id),
      selectedId: s.selectedId === id ? null : s.selectedId,
    }))
    await deleteCachedRow(id)
    const sb = getSupabase()
    if (sb && userId) {
      await sb.from('notes').delete().eq('id', id).eq('user_id', userId)
    }
  },

  select: (id) => set({ selectedId: id }),
  setSearch: (search) => set({ search }),
  setFolder: (activeFolder) => set({ activeFolder }),
  setTag: (activeTag) => set({ activeTag }),
  setVaultFilter: (vaultFilter) => set({ vaultFilter }),
  toggleDark: () => set((s) => ({ dark: !s.dark })),
  toggleFocus: () => set((s) => ({ focusMode: !s.focusMode })),
  setView: (view) => set({ view }),
  setAutoLock: (autoLockMin) => set({ autoLockMin }),

  exportAll: () => {
    const { notes } = get()
    const md = notes
      .map((n) => `# ${n.title}\n\n_Folder: ${n.folder} · Tags: ${n.tags.join(', ') || '—'}_\n\n${n.body}`)
      .join('\n\n---\n\n')
    const blob = new Blob([md], { type: 'text/markdown' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `notebook-export-${new Date().toISOString().slice(0, 10)}.md`
    a.click()
    URL.revokeObjectURL(a.href)
  },
}))

export const hasAccount = () => localStorage.getItem(HAS_ACCOUNT_KEY) === '1'
