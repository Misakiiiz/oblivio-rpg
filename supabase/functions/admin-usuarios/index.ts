import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const emailValido = (e: unknown) => typeof e === 'string' && /^[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(e);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: quem, error: erroQuem } = await admin.auth.getUser(token);
    if (erroQuem || !quem?.user) return resposta({ erro: 'Sessão inválida. Entre de novo.' }, 401);
    const euId = quem.user.id;

    const { data: eu } = await admin.from('perfis').select('papel').eq('id', euId).maybeSingle();
    if (eu?.papel !== 'mestre') return resposta({ erro: 'Só a mestre pode gerenciar usuários.' }, 403);

    const corpo = await req.json();
    const acao = corpo.acao;

    if (acao === 'criar') {
      const usuario = String(corpo.usuario || '').trim().toLowerCase();
      const nome = String(corpo.nome || '').trim() || usuario;
      const senha = String(corpo.senha || '');
      const papel = corpo.papel === 'mestre' ? 'mestre' : 'jogador';
      if (usuario.length < 3) return resposta({ erro: 'O usuário precisa ter pelo menos 3 caracteres.' }, 400);
      if (senha.length < 6) return resposta({ erro: 'A senha precisa ter pelo menos 6 caracteres.' }, 400);
      if (!emailValido(corpo.email)) return resposta({ erro: 'Usuário inválido. Use letras, números, ponto ou hífen.' }, 400);

      const { data: existente } = await admin.from('perfis').select('id').eq('usuario', usuario).maybeSingle();
      if (existente) return resposta({ erro: 'Esse usuário já existe.' }, 400);

      const { data: criado, error } = await admin.auth.admin.createUser({
        email: corpo.email,
        password: senha,
        email_confirm: true,
        user_metadata: { usuario, nome }
      });
      if (error || !criado?.user) return resposta({ erro: error?.message || 'Não foi possível criar o usuário.' }, 400);

      const id = criado.user.id;
      const { error: erroPerfil } = await admin
        .from('perfis')
        .upsert({ id, usuario, nome, papel }, { onConflict: 'id' });
      if (erroPerfil) return resposta({ erro: erroPerfil.message }, 400);
      await admin.from('credenciais').upsert({ id, usuario, senha, atualizado_em: new Date().toISOString() });
      return resposta({ ok: true, id });
    }

    if (acao === 'editar') {
      const id = String(corpo.id || '');
      const { data: alvo } = await admin.from('perfis').select('*').eq('id', id).maybeSingle();
      if (!alvo) return resposta({ erro: 'Usuário não encontrado.' }, 404);

      const usuario = corpo.usuario ? String(corpo.usuario).trim().toLowerCase() : alvo.usuario;
      const nome = corpo.nome !== undefined ? String(corpo.nome).trim() || usuario : alvo.nome;
      const papel = corpo.papel === 'mestre' || corpo.papel === 'jogador' ? corpo.papel : alvo.papel;
      const senha = corpo.senha ? String(corpo.senha) : '';

      if (senha && senha.length < 6) return resposta({ erro: 'A senha precisa ter pelo menos 6 caracteres.' }, 400);
      if (usuario.length < 3) return resposta({ erro: 'O usuário precisa ter pelo menos 3 caracteres.' }, 400);

      if (alvo.papel === 'mestre' && papel === 'jogador') {
        if (id === euId) return resposta({ erro: 'Você não pode tirar o próprio acesso de mestre.' }, 400);
        const { count } = await admin.from('perfis').select('id', { count: 'exact', head: true }).eq('papel', 'mestre');
        if ((count || 0) <= 1) return resposta({ erro: 'Precisa existir pelo menos uma mestre.' }, 400);
      }

      if (usuario !== alvo.usuario) {
        const { data: igual } = await admin.from('perfis').select('id').eq('usuario', usuario).neq('id', id).maybeSingle();
        if (igual) return resposta({ erro: 'Já existe outro usuário com esse nome.' }, 400);
        if (!emailValido(corpo.email)) return resposta({ erro: 'Usuário inválido. Use letras, números, ponto ou hífen.' }, 400);
      }

      const mudancas: Record<string, unknown> = { user_metadata: { usuario, nome } };
      if (usuario !== alvo.usuario) {
        mudancas.email = corpo.email;
        mudancas.email_confirm = true;
      }
      if (senha) mudancas.password = senha;
      const { error } = await admin.auth.admin.updateUserById(id, mudancas);
      if (error) return resposta({ erro: error.message }, 400);

      const { error: erroPerfil } = await admin.from('perfis').update({ usuario, nome, papel }).eq('id', id);
      if (erroPerfil) return resposta({ erro: erroPerfil.message }, 400);

      if (senha) await admin.from('credenciais').upsert({ id, usuario, senha, atualizado_em: new Date().toISOString() });
      else if (usuario !== alvo.usuario) await admin.from('credenciais').update({ usuario }).eq('id', id);
      return resposta({ ok: true });
    }

    if (acao === 'excluir') {
      const id = String(corpo.id || '');
      if (id === euId) return resposta({ erro: 'Você não pode excluir a própria conta.' }, 400);
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) return resposta({ erro: error.message }, 400);
      return resposta({ ok: true });
    }

    return resposta({ erro: 'Ação desconhecida.' }, 400);
  } catch (e) {
    return resposta({ erro: String((e as Error)?.message || e) }, 500);
  }
});
