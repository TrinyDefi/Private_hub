import { useState } from 'react'
import { motion } from 'framer-motion'
import { Vault, X } from 'lucide-react'
import { useStore } from '../store'

export default function VaultModal({ onClose }: { onClose: () => void }) {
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
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        className="w-full max-w-xs rounded-2xl bg-ink-900 border border-amber-400/20 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Vault className="w-5 h-5 text-amber-300" />
            <h2 className="font-semibold">Private Vault</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-ink-800"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-xs text-neutral-400 mb-4">Enter your separate 4-digit vault PIN to decrypt vault notes.</p>
        <input
          autoFocus
          type="password"
          inputMode="numeric"
          maxLength={4}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          onKeyDown={(e) => e.key === 'Enter' && go()}
          placeholder="••••"
          className="w-full text-center text-3xl tracking-[0.5em] py-3 rounded-xl bg-ink-800 border border-white/10 focus:border-amber-300 focus:outline-none mb-3"
        />
        {error && <p className="text-xs text-red-400 text-center mb-2">{error}</p>}
        <button
          onClick={go}
          disabled={pin.length !== 4 || busy}
          className="w-full py-2.5 rounded-xl bg-amber-400 text-black font-medium hover:bg-amber-300 disabled:opacity-40 transition"
        >
          {busy ? 'Decrypting…' : 'Open vault'}
        </button>
      </motion.div>
    </motion.div>
  )
}
