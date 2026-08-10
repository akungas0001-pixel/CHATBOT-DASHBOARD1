-- =====================================================================
-- Skema database CHATBOT-DASHBOARD
-- Disesuaikan dengan kondisi project Supabase "CHAT-HISTORY" per 10 Agustus 2026.
--
-- File ini TIDAK dijalankan otomatis oleh aplikasi. Gunanya sebagai acuan,
-- dan untuk membangun ulang environment baru (staging/testing).
-- Semua statement aman dijalankan berulang kali.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Riwayat chat (dipakai node "Postgres Chat Memory" di n8n)
-- ---------------------------------------------------------------------
-- session_id berformat "{phone_number_id}-{customer_id}".
-- Baris lama ada yang hanya berisi customer_id saja; dashboard menanganinya
-- lewat parseSessionKey() di App.tsx.
create table if not exists n8n_chat_histories (
  id         serial primary key,
  session_id varchar(255) not null,
  message    jsonb not null,
  created_at timestamptz default (now() at time zone 'utc')
);

create index if not exists n8n_chat_histories_session_idx
  on n8n_chat_histories (session_id);


-- ---------------------------------------------------------------------
-- 2. Status chat per customer
-- ---------------------------------------------------------------------
-- session_id di tabel ini berisi customer_id KirimChat (sudah unik global)
-- dan menjadi KUNCI tabel. Nilai status: 'open' | 'closed' | 'paused'
-- (huruf kecil semua; workflow membandingkan dengan lower()).
create table if not exists n8n_chat_status (
  id                   bigserial primary key,
  created_at           timestamptz not null default now(),
  session_id           text,
  status               text default 'open',
  user_id              text,
  last_message_id      text,          -- debounce anti-spam di workflow
  processed_message_id text,          -- guard anti-balas-dobel
  updated_at           timestamptz not null default now()
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'n8n_chat_status_session_key') then
    alter table n8n_chat_status add constraint n8n_chat_status_session_key unique (session_id);
  end if;
end $$;

create index if not exists n8n_chat_status_lookup_idx on n8n_chat_status (session_id);

-- Trigger 1: setiap UPDATE menyegarkan updated_at.
-- Dashboard tidak menulis updated_at, padahal fitur auto-reopen 6 jam di
-- workflow menghitung dari kolom itu.
create or replace function public.n8n_chat_status_touch_updated_at()
returns trigger language plpgsql as $$
begin
  if new.updated_at is not distinct from old.updated_at then
    new.updated_at := now();
  end if;
  return new;
end $$;

drop trigger if exists n8n_chat_status_touch_updated_at on n8n_chat_status;
create trigger n8n_chat_status_touch_updated_at
  before update on n8n_chat_status
  for each row execute function public.n8n_chat_status_touch_updated_at();

-- Trigger 2: INSERT dari dashboard pada session yang sudah ada -> jadi UPDATE.
-- App.tsx memakai pola SELECT-lalu-INSERT dengan filter .eq('user_id', ...),
-- yang tidak pernah cocok dengan baris ber-user_id NULL, sehingga selalu
-- jatuh ke INSERT dan bentrok dengan unique constraint.
-- Pembeda: workflow n8n selalu mengisi last_message_id, dashboard tidak pernah.
create or replace function public.n8n_chat_status_merge_insert()
returns trigger language plpgsql as $$
begin
  if new.last_message_id is null
     and exists (select 1 from n8n_chat_status where session_id = new.session_id)
  then
    update n8n_chat_status
       set status     = lower(coalesce(new.status, status)),
           user_id    = coalesce(user_id, new.user_id),
           updated_at = now()
     where session_id = new.session_id;
    return null;
  end if;
  new.status := lower(coalesce(new.status, 'open'));
  return new;
end $$;

drop trigger if exists n8n_chat_status_merge_insert on n8n_chat_status;
create trigger n8n_chat_status_merge_insert
  before insert on n8n_chat_status
  for each row execute function public.n8n_chat_status_merge_insert();


-- ---------------------------------------------------------------------
-- 3. Prompt produk per nomor WhatsApp
-- ---------------------------------------------------------------------
-- user_id = phone_number_id dari WhatsApp Cloud API.
-- Hanya boleh ada SATU baris is_active = true per user_id; workflow n8n
-- mengambil baris itu sebagai sumber data produk.
create table if not exists prompt_settings (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  content      text not null,
  agent_prompt text,
  is_active    boolean default false,
  user_id      text,
  created_at   timestamptz default now()
);

create index if not exists prompt_settings_active_idx on prompt_settings (user_id, is_active);


-- ---------------------------------------------------------------------
-- 4. Aset gambar produk
-- ---------------------------------------------------------------------
-- CATATAN: nama tabelnya n8n_chat_assets (bukan customer_assets).
-- type: 'image' | 'link'. Kolom url sekarang diisi URL Supabase Storage
-- (bucket 'produk'), bukan Google Drive lagi.
-- Workflow n8n membaca tabel ini lewat node "Get Assets" dan menyuntikkan
-- daftarnya ke prompt, sehingga AI hanya boleh mengirim gambar dari sini.
create table if not exists n8n_chat_assets (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  type        text check (type in ('image', 'link')),
  url         text not null,
  description text,
  user_id     text,
  created_at  timestamptz default (now() at time zone 'utc')
);

create index if not exists n8n_chat_assets_user_idx on n8n_chat_assets (user_id, type);


-- ---------------------------------------------------------------------
-- 5. User dashboard
-- ---------------------------------------------------------------------
-- PERINGATAN: kolom password saat ini menyimpan teks polos.
-- Sebaiknya diganti hash (bcrypt/argon2) dan diverifikasi di sisi server.
create table if not exists n8n_users (
  id         bigserial primary key,
  user_id    text unique not null,   -- phone_number_id WhatsApp
  user_name  text,
  user_phone text,
  password   text,
  created_at timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 6. Storage bucket untuk gambar produk
-- ---------------------------------------------------------------------
-- public = true supaya WhatsApp/KirimChat bisa mengambil gambarnya langsung.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produk', 'produk', true, 10485760,
        array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update
  set public             = true,
      file_size_limit    = 10485760,
      allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "produk_public_read" on storage.objects;
create policy "produk_public_read" on storage.objects
  for select using (bucket_id = 'produk');

drop policy if exists "produk_write" on storage.objects;
create policy "produk_write" on storage.objects
  for insert with check (bucket_id = 'produk');

drop policy if exists "produk_update" on storage.objects;
create policy "produk_update" on storage.objects
  for update using (bucket_id = 'produk');

drop policy if exists "produk_delete" on storage.objects;
create policy "produk_delete" on storage.objects
  for delete using (bucket_id = 'produk');


-- =====================================================================
-- CATATAN KEAMANAN
--
-- Row Level Security masih MATI di 5 tabel di atas. Menyalakannya tanpa
-- policy akan memblokir dashboard sepenuhnya, jadi jangan dijalankan
-- sebelum .env dashboard dipindah dari service_role key ke anon key:
--
--   alter table n8n_chat_histories enable row level security;
--   alter table n8n_chat_status    enable row level security;
--   alter table prompt_settings    enable row level security;
--   alter table n8n_chat_assets    enable row level security;
--   alter table n8n_users          enable row level security;
-- =====================================================================
