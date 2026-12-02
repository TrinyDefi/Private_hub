import { generateMnemonic, validateMnemonic } from '@scure/bip39'
import { wordlist } from '@scure/bip39/wordlists/english'

const enc = new TextEncoder()
const dec = new TextDecoder()

const ITERATIONS = 600_000
const SALT_MAIN = enc.encode('pn-main-v1')
const SALT_VAULT = enc.encode('pn-vault-v1')
const SALT_UID = enc.encode('pn-uid-v1')

export function createSeed(): string {
  return generateMnemonic(wordlist, 128)
}

export function isValidSeed(phrase: string): boolean {
  try {
    return validateMnemonic(normalizeSeed(phrase), wordlist)
  } catch {
    return false
  }
}

export function normalizeSeed(phrase: string): string {
  return phrase.trim().toLowerCase().split(/\s+/).join(' ')
}

async function baseKey(seed: string, pin: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    enc.encode(`${normalizeSeed(seed)}::${pin}`),
    'PBKDF2',
    false,
    ['deriveKey', 'deriveBits'],
  )
  return material
}

/** 256-bit AES-GCM key from seed+pin. `vault=true` uses a separate salt. */
export async function deriveMasterKey(seed: string, pin: string, vault = false): Promise<CryptoKey> {
  const base = await baseKey(seed, pin)
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: vault ? SALT_VAULT : SALT_MAIN,
      iterations: ITERATIONS,
      hash: 'SHA-256',
    },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

/** Stable user id: SHA-256 of purpose-specific derived bits. Never the raw seed. */
export async function deriveUserId(seed: string, pin: string): Promise<string> {
  const base = await baseKey(seed, pin)
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: SALT_UID, iterations: ITERATIONS, hash: 'SHA-256' },
    base,
    256,
  )
  const hash = await crypto.subtle.digest('SHA-256', bits)
  return bytesToHex(new Uint8Array(hash))
}

export interface PlainNote {
  title: string
  body: string
  folder: string
  tags: string[]
}

export async function encryptText(
  key: CryptoKey,
  plaintext: string,
): Promise<{ blob: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plaintext))
  return { blob: bytesToB64(new Uint8Array(ct)), iv: bytesToB64(iv) }
}

export async function decryptText(key: CryptoKey, blob: string, iv: string): Promise<string> {
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64ToBytes(iv) },
    key,
    b64ToBytes(blob),
  )
  return dec.decode(pt)
}

export async function encryptNote(
  key: CryptoKey,
  note: PlainNote,
): Promise<{ blob: string; iv: string; titleBlob: string; titleIv: string }> {
  const body = await encryptText(key, JSON.stringify(note))
  const title = await encryptText(key, note.title || 'Untitled')
  return { blob: body.blob, iv: body.iv, titleBlob: title.blob, titleIv: title.iv }
}

export async function decryptNote(
  key: CryptoKey,
  blob: string,
  iv: string,
): Promise<PlainNote> {
  const raw = await decryptText(key, blob, iv)
  const parsed = JSON.parse(raw) as Partial<PlainNote>
  return {
    title: typeof parsed.title === 'string' ? parsed.title : 'Untitled',
    body: typeof parsed.body === 'string' ? parsed.body : '',
    folder: typeof parsed.folder === 'string' ? parsed.folder : 'Notes',
    tags: Array.isArray(parsed.tags) ? parsed.tags.filter((t) => typeof t === 'string') : [],
  }
}

// ---------- helpers ----------

export function bytesToB64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(s)
}

export function b64ToBytes(b64: string): Uint8Array {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
