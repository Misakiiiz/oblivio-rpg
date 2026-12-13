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
