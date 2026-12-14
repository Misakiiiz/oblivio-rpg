create table if not exists public.campanhas (
  id uuid primary key default gen_random_uuid(),
  criador uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.campanhas enable row level security;

drop policy if exists campanhas_mestre on public.campanhas;
create policy campanhas_mestre on public.campanhas for all to authenticated using (public.eh_mestre()) with check (public.eh_mestre());

drop trigger if exists campanhas_atualizacao on public.campanhas;
create trigger campanhas_atualizacao before update on public.campanhas for each row execute function public.marcar_atualizacao();

create table if not exists public.credenciais (
  id uuid primary key references public.perfis (id) on delete cascade,
  usuario text,
  senha text not null,
  atualizado_em timestamptz not null default now()
);
alter table public.credenciais enable row level security;

drop policy if exists credenciais_ler on public.credenciais;
create policy credenciais_ler on public.credenciais for select to authenticated using (public.eh_mestre());
