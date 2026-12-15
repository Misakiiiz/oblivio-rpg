create table if not exists public.mesas (
  id uuid primary key default gen_random_uuid(),
  nome text not null default 'Nova mesa',
  cenario jsonb not null default '{}'::jsonb,
  ativa boolean not null default false,
  criador uuid default auth.uid() references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.mesas enable row level security;

drop policy if exists mesas_ler on public.mesas;
create policy mesas_ler on public.mesas for select to authenticated using (ativa or public.eh_mestre());
drop policy if exists mesas_mestre on public.mesas;
create policy mesas_mestre on public.mesas for all to authenticated using (public.eh_mestre()) with check (public.eh_mestre());

drop trigger if exists mesas_atualizacao on public.mesas;
create trigger mesas_atualizacao before update on public.mesas for each row execute function public.marcar_atualizacao();

create table if not exists public.mesa_tokens (
  id uuid primary key default gen_random_uuid(),
  mesa_id uuid not null references public.mesas (id) on delete cascade,
  nome text not null default '',
  imagem text not null default '',
  x numeric not null default 0,
  y numeric not null default 0,
  tamanho numeric not null default 1,
  cor text not null default '#b59d79',
  tipo text not null default 'jogador',
  dono uuid references public.perfis (id) on delete cascade,
  escondido boolean not null default false,
  acao jsonb,
  criado_em timestamptz not null default now()
);
alter table public.mesa_tokens enable row level security;
create index if not exists mesa_tokens_mesa on public.mesa_tokens (mesa_id);

drop policy if exists mesa_tokens_ler on public.mesa_tokens;
create policy mesa_tokens_ler on public.mesa_tokens for select to authenticated using (
  public.eh_mestre() or (escondido = false and exists (select 1 from public.mesas m where m.id = mesa_id and m.ativa))
);
drop policy if exists mesa_tokens_criar on public.mesa_tokens;
create policy mesa_tokens_criar on public.mesa_tokens for insert to authenticated with check (
  public.eh_mestre() or (dono = auth.uid() and tipo = 'jogador' and escondido = false)
);
drop policy if exists mesa_tokens_editar on public.mesa_tokens;
create policy mesa_tokens_editar on public.mesa_tokens for update to authenticated
using (public.eh_mestre() or dono = auth.uid())
with check (public.eh_mestre() or (dono = auth.uid() and tipo = 'jogador' and escondido = false));
drop policy if exists mesa_tokens_apagar on public.mesa_tokens;
create policy mesa_tokens_apagar on public.mesa_tokens for delete to authenticated using (public.eh_mestre() or dono = auth.uid());

create table if not exists public.mesa_acoes (
  id uuid primary key default gen_random_uuid(),
  mesa_id uuid not null references public.mesas (id) on delete cascade,
  autor uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  autor_nome text,
  token_nome text,
  acao text,
  icone text,
  alvo text,
  nota text,
  criado_em timestamptz not null default now()
);
alter table public.mesa_acoes enable row level security;
create index if not exists mesa_acoes_mesa on public.mesa_acoes (mesa_id, criado_em desc);

drop policy if exists mesa_acoes_ler on public.mesa_acoes;
create policy mesa_acoes_ler on public.mesa_acoes for select to authenticated using (
  public.eh_mestre() or exists (select 1 from public.mesas m where m.id = mesa_id and m.ativa)
);
drop policy if exists mesa_acoes_criar on public.mesa_acoes;
create policy mesa_acoes_criar on public.mesa_acoes for insert to authenticated with check (autor = auth.uid());
drop policy if exists mesa_acoes_apagar on public.mesa_acoes;
create policy mesa_acoes_apagar on public.mesa_acoes for delete to authenticated using (public.eh_mestre());

do $$
begin
  begin
    alter publication supabase_realtime add table public.mesas;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.mesa_tokens;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.mesa_acoes;
  exception when duplicate_object then null;
  end;
end $$;
