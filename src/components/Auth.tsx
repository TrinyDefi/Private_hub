import { useState } from 'react'
import { motion } from 'framer-motion'
import { Lock, Copy, Check, Eye, EyeOff, ShieldCheck, RefreshCw } from 'lucide-react'
import { createSeed, isValidSeed } from '../lib/crypto'
import { useStore, hasAccount } from '../store'

function PinInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex gap-2 justify-center">
      {[0, 1, 2, 3].map((i) => (
        <input
          key={i}
          type="password"
          inputMode="numeric"
          maxLength={1}
          value={value[i] ?? ''}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, '').slice(-1)
            const next = (value + '    ').slice(0, 4).split('')
            next[i] = d
            onChange(next.join('').trim())
            if (d) {
              const sib = document.getElementById(`pin-${i + 1}`)
              sib?.focus()
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !value[i]) {
              document.getElementById(`pin-${i - 1}`)?.focus()
            }
          }}
          id={`pin-${i}`}
          className="w-12 h-14 text-center text-2xl font-semibold rounded-xl bg-ink-800 border border-white/10 focus:border-violet-400 focus:outline-none"
        />
      ))}
    </div>
  )
}

export default function Auth() {
  const { unlock, status, error } = useStore()
  const [mode, setMode] = useState<'login' | 'new'>(hasAccount() ? 'login' : 'new')
  const [seed, setSeed] = useState('')
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [showSeed, setShowSeed] = useState(false)
  const [copied, setCopied] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [localErr, setLocalErr] = useState('')

  const gen = () => {
    setSeed(createSeed())
    setShowSeed(true)
    setConfirmed(false)
  }

  const submit = async () => {
    setLocalErr('')
    if (!isValidSeed(seed)) return setLocalErr('Enter a valid 12-word seed phrase.')
    if (!/^\d{4}$/.test(pin)) return setLocalErr('PIN must be exactly 4 digits.')
    if (mode === 'new') {
      if (pin !== confirmPin) return setLocalErr('PINs do not match.')
      if (!confirmed) return setLocalErr('Please confirm you wrote down your seed phrase.')
    }
    await unlock(seed, pin)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-ink-950">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md rounded-2xl bg-ink-900 border border-white/10 p-6 sm:p-8 shadow-2xl"
      >
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-xl bg-violet-500/20 flex items-center justify-center">
            <Lock className="w-5 h-5 text-violet-300" />
          </div>
          <div>
            <h1 className="text-xl font-semibold">Private Notebook</h1>
            <p className="text-xs text-neutral-400 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> Zero-knowledge · AES-256-GCM
            </p>
          </div>
        </div>

        <div className="flex rounded-lg bg-ink-800 p-1 mt-5 mb-5 text-sm">
          {(['login', 'new'] as const).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setLocalErr(''); setSeed(m === 'new' ? seed : '') }}
              className={`flex-1 py-1.5 rounded-md transition ${mode === m ? 'bg-violet-500 text-white' : 'text-neutral-400'}`}
            >
              {m === 'login' ? 'Unlock' : 'New vault'}
            </button>
          ))}
        </div>

        {mode === 'new' && !seed && (
          <button
            onClick={gen}
            className="w-full py-3 rounded-xl bg-violet-500 hover:bg-violet-400 font-medium flex items-center justify-center gap-2 transition"
          >
            <RefreshCw className="w-4 h-4" /> Generate 12-word seed
          </button>
        )}

        {(mode === 'login' || seed) && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm text-neutral-300">Seed phrase</label>
                {mode === 'new' && (
                  <button
                    onClick={gen}
                    className="text-xs text-violet-300 flex items-center gap-1 hover:text-violet-200"
                  >
                    <RefreshCw className="w-3 h-3" /> Regenerate
                  </button>
                )}
              </div>
              <div className="relative">
                {mode === 'new' && !showSeed ? (
                  <div className="rounded-xl bg-ink-800 border border-white/10 p-3 grid grid-cols-3 gap-1.5 blur-sm select-none">
                    {seed.split(' ').map((w, i) => (
                      <span key={i} className="text-xs px-2 py-1 rounded bg-ink-700">{i + 1}. {w}</span>
                    ))}
                  </div>
                ) : (
                  <textarea
                    value={seed}
                    onChange={(e) => setSeed(e.target.value)}
                    rows={mode === 'new' ? 3 : 2}
                    placeholder="twelve words separated by spaces…"
                    className="w-full rounded-xl bg-ink-800 border border-white/10 p-3 text-sm focus:border-violet-400 focus:outline-none resize-none"
                  />
                )}
                <div className="absolute top-2 right-2 flex gap-1">
                  {mode === 'new' && (
                    <button
                      onClick={() => setShowSeed(!showSeed)}
                      className="p-1.5 rounded-lg bg-ink-700 hover:bg-ink-800"
                      title={showSeed ? 'Hide' : 'Show'}
                    >
                      {showSeed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  )}
                  {showSeed || mode === 'login' ? (
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(seed)
                        setCopied(true)
                        setTimeout(() => setCopied(false), 1500)
                      }}
                      className="p-1.5 rounded-lg bg-ink-700 hover:bg-ink-800"
                      title="Copy"
                    >
                      {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div>
              <label className="text-sm text-neutral-300 block mb-2 text-center">
                {mode === 'new' ? 'Set a 4-digit PIN' : 'Enter your 4-digit PIN'}
              </label>
              <PinInput value={pin} onChange={setPin} />
            </div>

            {mode === 'new' && (
              <>
                <div>
                  <label className="text-sm text-neutral-300 block mb-2 text-center">Confirm PIN</label>
                  <PinInput value={confirmPin} onChange={setConfirmPin} />
                </div>
                <label className="flex items-start gap-2 text-sm text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-1 accent-violet-500"
                  />
                  I have written down my seed phrase. I understand it cannot be recovered.
                </label>
              </>
            )}

            {(localErr || error) && (
              <p className="text-sm text-red-400 text-center">{localErr || error}</p>
            )}

            <button
              onClick={submit}
              disabled={status === 'unlocking'}
              className="w-full py-3 rounded-xl bg-violet-500 hover:bg-violet-400 font-medium transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {status === 'unlocking' ? 'Deriving keys…' : mode === 'new' ? 'Create encrypted vault' : 'Unlock'}
            </button>
            {status === 'unlocking' && (
              <p className="text-xs text-neutral-500 text-center">PBKDF2 600k iterations — takes a few seconds</p>
            )}
          </div>
        )}
      </motion.div>
    </div>
  )
}
