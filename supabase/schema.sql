-- =====================================================================
-- Controle de Propostas — schema do Supabase
-- Cole TODO este conteúdo no SQL Editor do Supabase e execute (Run).
-- Cria a tabela, segurança por linha (RLS) e o gatilho de "atualizado_em".
-- Pode ser executado novamente sem erro (idempotente).
-- =====================================================================

-- 1) Tabela principal -------------------------------------------------
create table if not exists public.propostas (
  id              bigint generated always as identity primary key,
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  negocio         text not null,
  instagram       text,
  seguidores      integer,
  whatsapp        text,
  usa_hoje        text,
  origem          text,
  data_contato    date,
  canal           text,
  demo_enviado    boolean not null default false,
  status          text not null default 'A contatar',
  proximo_follow  date,
  inicio_trial    date,
  virou_pagante   date,
  mrr             numeric not null default 0,
  observacoes     text,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);

-- 2) Índices ----------------------------------------------------------
create index if not exists idx_prop_user   on public.propostas(user_id);
create index if not exists idx_prop_status on public.propostas(status);
create index if not exists idx_prop_follow on public.propostas(proximo_follow);

-- 3) Row Level Security ----------------------------------------------
alter table public.propostas enable row level security;

-- (drop antes de criar para permitir reexecução)
drop policy if exists "dono le"       on public.propostas;
drop policy if exists "dono insere"   on public.propostas;
drop policy if exists "dono atualiza" on public.propostas;
drop policy if exists "dono apaga"    on public.propostas;

create policy "dono le"       on public.propostas for select using (auth.uid() = user_id);
create policy "dono insere"   on public.propostas for insert with check (auth.uid() = user_id);
create policy "dono atualiza" on public.propostas for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "dono apaga"    on public.propostas for delete using (auth.uid() = user_id);

-- 4) Gatilho: mantém atualizado_em em toda alteração ------------------
create or replace function public.touch_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists trg_propostas_touch on public.propostas;
create trigger trg_propostas_touch
  before update on public.propostas
  for each row execute function public.touch_atualizado_em();
