create extension if not exists pgcrypto;

create table if not exists public.configuracao (
  chave text primary key,
  valor text not null
);
alter table public.configuracao enable row level security;

insert into public.configuracao (chave, valor)
values ('codigo_mestre', 'codigo0108')
on conflict (chave) do nothing;

create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  usuario text unique not null,
  nome text,
  papel text not null default 'jogador' check (papel in ('jogador', 'mestre')),
  criado_em timestamptz not null default now()
);
alter table public.perfis enable row level security;

create or replace function public.eh_mestre()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'mestre');
$$;

create or replace function public.criar_perfil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  codigo_informado text := coalesce(new.raw_user_meta_data ->> 'codigo_mestre', '');
  codigo_real text;
  papel_final text := 'jogador';
begin
  select valor into codigo_real from public.configuracao where chave = 'codigo_mestre';
  if codigo_informado <> '' and codigo_real is not null and codigo_informado = codigo_real then
    papel_final := 'mestre';
  end if;
  insert into public.perfis (id, usuario, nome, papel)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'usuario', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'nome', split_part(new.email, '@', 1)),
    papel_final
  );
  return new;
end;
$$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario
after insert on auth.users
for each row execute function public.criar_perfil();

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using (true);

drop policy if exists perfis_editar on public.perfis;
create policy perfis_editar on public.perfis for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

revoke update on public.perfis from authenticated;
grant update (nome) on public.perfis to authenticated;

create table if not exists public.fichas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null unique references public.perfis (id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);
alter table public.fichas enable row level security;

drop policy if exists fichas_ler on public.fichas;
create policy fichas_ler on public.fichas for select to authenticated using (dono = auth.uid() or public.eh_mestre());
drop policy if exists fichas_criar on public.fichas;
create policy fichas_criar on public.fichas for insert to authenticated with check (dono = auth.uid());
drop policy if exists fichas_editar on public.fichas;
create policy fichas_editar on public.fichas for update to authenticated using (dono = auth.uid() or public.eh_mestre()) with check (dono = auth.uid() or public.eh_mestre());
drop policy if exists fichas_apagar on public.fichas;
create policy fichas_apagar on public.fichas for delete to authenticated using (dono = auth.uid() or public.eh_mestre());

create table if not exists public.sessoes (
  id uuid primary key default gen_random_uuid(),
  criador uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.sessoes enable row level security;

drop policy if exists sessoes_mestre on public.sessoes;
create policy sessoes_mestre on public.sessoes for all to authenticated using (public.eh_mestre()) with check (public.eh_mestre());

create table if not exists public.ameacas (
  id uuid primary key default gen_random_uuid(),
  criador uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.ameacas enable row level security;

drop policy if exists ameacas_mestre on public.ameacas;
create policy ameacas_mestre on public.ameacas for all to authenticated using (public.eh_mestre()) with check (public.eh_mestre());

create table if not exists public.rolagens (
  id uuid primary key default gen_random_uuid(),
  autor uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  autor_nome text,
  titulo text,
  resultado text,
  total integer,
  detalhe jsonb not null default '{}'::jsonb,
  secreta boolean not null default false,
  criado_em timestamptz not null default now()
);
alter table public.rolagens enable row level security;

drop policy if exists rolagens_ler on public.rolagens;
create policy rolagens_ler on public.rolagens for select to authenticated using (secreta = false or autor = auth.uid() or public.eh_mestre());
drop policy if exists rolagens_criar on public.rolagens;
create policy rolagens_criar on public.rolagens for insert to authenticated with check (autor = auth.uid());
drop policy if exists rolagens_apagar on public.rolagens;
create policy rolagens_apagar on public.rolagens for delete to authenticated using (public.eh_mestre());

create or replace function public.marcar_atualizacao()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists fichas_atualizacao on public.fichas;
create trigger fichas_atualizacao before update on public.fichas for each row execute function public.marcar_atualizacao();
drop trigger if exists sessoes_atualizacao on public.sessoes;
create trigger sessoes_atualizacao before update on public.sessoes for each row execute function public.marcar_atualizacao();
drop trigger if exists ameacas_atualizacao on public.ameacas;
create trigger ameacas_atualizacao before update on public.ameacas for each row execute function public.marcar_atualizacao();

insert into storage.buckets (id, name, public)
values ('imagens', 'imagens', true)
on conflict (id) do nothing;

drop policy if exists imagens_ler on storage.objects;
create policy imagens_ler on storage.objects for select using (bucket_id = 'imagens');
drop policy if exists imagens_enviar on storage.objects;
create policy imagens_enviar on storage.objects for insert to authenticated with check (bucket_id = 'imagens' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists imagens_trocar on storage.objects;
create policy imagens_trocar on storage.objects for update to authenticated using (bucket_id = 'imagens' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists imagens_apagar on storage.objects;
create policy imagens_apagar on storage.objects for delete to authenticated using (bucket_id = 'imagens' and (storage.foldername(name))[1] = auth.uid()::text);

do $$
begin
  begin
    alter publication supabase_realtime add table public.rolagens;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.fichas;
  exception when duplicate_object then null;
  end;
end $$;

create or replace function public.jsonb_mesclar(a jsonb, b jsonb)
returns jsonb
language plpgsql
immutable
as $$
declare
  resultado jsonb := coalesce(a, '{}'::jsonb);
  chave text;
begin
  if jsonb_typeof(a) is distinct from 'object' or jsonb_typeof(b) is distinct from 'object' then
    return b;
  end if;
  for chave in select jsonb_object_keys(b) loop
    if resultado ? chave then
      resultado := jsonb_set(resultado, array[chave], public.jsonb_mesclar(resultado -> chave, b -> chave));
    else
      resultado := jsonb_set(resultado, array[chave], b -> chave);
    end if;
  end loop;
  return resultado;
end;
$$;

create or replace function public.atualizar_ficha(p_id uuid, p_patch jsonb)
returns jsonb
language plpgsql
security invoker
as $$
declare
  novo jsonb;
begin
  update public.fichas
  set dados = public.jsonb_mesclar(dados, p_patch)
  where id = p_id
  returning dados into novo;
  return novo;
end;
$$;

grant execute on function public.atualizar_ficha(uuid, jsonb) to authenticated;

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
create or replace function public.registrar_credencial(p_senha text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'não autenticado';
  end if;
  insert into public.credenciais (id, usuario, senha)
  select p.id, p.usuario, p_senha from public.perfis p where p.id = auth.uid()
  on conflict (id) do update set senha = excluded.senha, usuario = excluded.usuario, atualizado_em = now();
end;
$$;

revoke all on function public.registrar_credencial(text) from public;
grant execute on function public.registrar_credencial(text) to authenticated;
