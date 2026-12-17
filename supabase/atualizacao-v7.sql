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
