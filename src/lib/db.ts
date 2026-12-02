import { openDB, type IDBPDatabase } from 'idb'
import type { EncryptedRow } from './supabase'

let dbPromise: Promise<IDBPDatabase> | null = null

function db() {
  if (!dbPromise) {
    dbPromise = openDB('private-notebook', 1, {
      upgrade(d) {
        d.createObjectStore('rows', { keyPath: 'id' })
        d.createObjectStore('meta')
      },
    })
  }
  return dbPromise
}

/** Offline cache holds ENCRYPTED rows only — never plaintext. */
export async function cacheRows(rows: EncryptedRow[]): Promise<void> {
  const d = await db()
  const tx = d.transaction('rows', 'readwrite')
  for (const r of rows) await tx.store.put(r)
  await tx.done
}

export async function putCachedRow(row: EncryptedRow): Promise<void> {
  const d = await db()
  await d.put('rows', row)
}

export async function deleteCachedRow(id: string): Promise<void> {
  const d = await db()
  await d.delete('rows', id)
}

export async function getCachedRows(): Promise<EncryptedRow[]> {
  const d = await db()
  return d.getAll('rows')
}

export async function clearCache(): Promise<void> {
  const d = await db()
  await d.clear('rows')
}
