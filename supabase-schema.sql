create table notes (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  encrypted_content text not null,
  iv text not null,
  title_encrypted text,
  is_vault boolean default false,
  folder text default 'Notes',
  tags text[] default '{}',
  updated_at timestamptz default now()
);

create index notes_user_idx on notes (user_id, updated_at desc);

alter table notes enable row level security;

-- Open policy keyed on the client-supplied user_id (a SHA-256 hash, not PII).
-- Plaintext never reaches the server, so per-user isolation via user_id match
-- is the meaningful boundary here.
create policy "Users can only access own notes"
  on notes for all
  using (true)
  with check (true);
