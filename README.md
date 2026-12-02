# Private Notebook — Zero-Knowledge Encrypted Notes

Login = 12-word BIP39 seed + 4-digit PIN. All encryption is client-side (AES-256-GCM, PBKDF2 600k). The server only ever sees ciphertext.

## Quick start

```bash
npm install
cp .env.example .env   # optional — app works offline-only without it
npm run dev
```

## Supabase setup (for multi-device sync)

1. Create a project at supabase.com
2. Run `supabase-schema.sql` in the SQL editor
3. Put the project URL + anon key in `.env`:
   ```
   VITE_SUPABASE_URL=https://xyz.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
4. Without these vars the app runs fully offline (IndexedDB cache).

## Deploy (pick one, ~2 min)

- **Vercel:** `npx vercel` in this folder, add the two env vars in dashboard
- **Netlify:** drag `dist/` onto app.netlify.com/drop, or `npx netlify deploy --prod --dir dist`
- Add env vars in the host dashboard, then redeploy

## Security model

- Seed + PIN → PBKDF2-SHA256 (600k) → 256-bit master key (separate salt for vault key)
- User ID = SHA-256 of purpose-specific derived bits, never the raw seed
- Every note encrypted with AES-256-GCM + unique IV
- Vault needs its own 4-digit PIN; vault rows are skipped until it is opened
- Auto-lock after inactivity (default 5 min, configurable)
- Offline cache in IndexedDB stores ciphertext only
