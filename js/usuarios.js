window.Usuarios = (() => {
  const { esc, $, $$ } = U;

  const chamar = async (corpo) => {
    const { data, error } = await App.sb.functions.invoke('admin-usuarios', { body: corpo });
    if (error) {
      let msg = error.message || 'Falha ao chamar a função.';
      const status = error.context?.status;
      try {
        const j = await error.context.json();
        if (j?.erro) msg = j.erro;
      } catch (e) {}
      if (status === 404 || /failed to send a request/i.test(msg)) msg = 'A função "admin-usuarios" ainda não foi publicada no Supabase. Siga o passo 7 do LEIAME.';
      throw new Error(msg);
    }
    if (data?.erro) throw new Error(data.erro);
    return data;
  };

  const gerarSenha = () => {
    const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const buf = new Uint32Array(10);
    crypto.getRandomValues(buf);
    return Array.from(buf, (n) => letras[n % letras.length]).join('');
  };

  const formulario = (u, aoSalvar) => {
    const novo = !u;
    const modal = U.modal(
      novo ? 'Novo usuário' : `Editar ${u.perfil.nome || u.perfil.usuario}`,
      `<form class="form-login" data-form autocomplete="off">
        <label class="campo"><span>Nome na mesa</span><input type="text" data-f="nome" value="${esc(u?.perfil.nome || '')}"></label>
        <label class="campo"><span>Usuário (para entrar)</span><input type="text" data-f="usuario" required minlength="3" autocapitalize="none" spellcheck="false" value="${esc(u?.perfil.usuario || '')}"></label>
        ${novo ? '' : `<div class="campo senha-atual"><span>Senha atual</span><div class="expressao-linha"><output data-atual class="senha-saida">${u.senha == null ? 'ainda não registrada' : '••••••••'}</output>${u.senha == null ? '' : '<button type="button" class="botao botao-secundario pequeno" data-ver-atual>Ver senha atual</button>'}</div></div>`}
        <label class="campo"><span>${novo ? 'Senha' : 'Nova senha (deixe vazio para não mudar)'}</span>
          <div class="expressao-linha"><input type="text" data-f="senha" ${novo ? 'required' : ''} minlength="6" autocomplete="off" spellcheck="false" placeholder="mínimo 6 caracteres"><button type="button" class="botao botao-secundario pequeno" data-gerar>Gerar</button></div>
        </label>
        <label class="campo"><span>Papel</span><select data-f="papel"><option value="jogador">Jogador(a)</option><option value="mestre">Mestre (Quem Narra)</option></select></label>
        <p class="login-erro" data-erro role="alert"></p>
        <div class="modal-acoes"><button type="button" class="botao botao-fantasma" data-cancelar>Cancelar</button><button type="submit" class="botao">${novo ? 'Criar usuário' : 'Salvar'}</button></div>
      </form>`,
      (corpo, fechar) => {
        $('[data-f=papel]', corpo).value = u?.perfil.papel || 'jogador';
        let aberta = false;
        $('[data-ver-atual]', corpo)?.addEventListener('click', (e) => {
          aberta = !aberta;
          $('[data-atual]', corpo).textContent = aberta ? u.senha : '••••••••';
          e.currentTarget.textContent = aberta ? 'Ocultar senha' : 'Ver senha atual';
        });
        $('[data-gerar]', corpo).addEventListener('click', () => ($('[data-f=senha]', corpo).value = gerarSenha()));
        $('[data-cancelar]', corpo).addEventListener('click', fechar);
        $('[data-form]', corpo).addEventListener('submit', async (e) => {
          e.preventDefault();
          const botao = e.submitter;
          const v = (k) => $(`[data-f=${k}]`, corpo).value.trim();
          const usuario = v('usuario').toLowerCase();
          const corpoReq = { acao: novo ? 'criar' : 'editar', id: u?.perfil.id, nome: v('nome'), usuario, senha: $('[data-f=senha]', corpo).value, papel: v('papel'), email: App.emailDe(usuario) };
          botao.disabled = true;
          $('[data-erro]', corpo).textContent = '';
          try {
            await chamar(corpoReq);
            fechar();
            U.aviso(novo ? 'Usuário criado.' : 'Usuário atualizado.', 'sucesso');
            aoSalvar();
          } catch (erro) {
            $('[data-erro]', corpo).textContent = erro.message;
            botao.disabled = false;
          }
        });
      }
    );
    return modal;
  };

  const render = async (container) => {
    container.innerHTML = '<div class="carregando">Carregando usuários…</div>';
    const carregar = async () => {
      const [perfis, cred] = await Promise.all([App.sb.from('perfis').select('*').order('papel').order('nome'), App.sb.from('credenciais').select('*')]);
      if (perfis.error) throw perfis.error;
      const senhas = cred.error ? {} : Object.fromEntries(cred.data.map((c) => [c.id, c.senha]));
      return perfis.data.map((p) => ({ perfil: p, senha: senhas[p.id] ?? null }));
    };
    let lista = await carregar();
    const visiveis = new Set();

    const desenhar = () => {
      container.innerHTML = `
        <div class="aviso-seguranca"><b>Sobre as senhas:</b> o site guarda uma cópia da senha de cada pessoa quando ela cria a conta ou entra, e só você consegue ver. Quem ainda não entrou depois desta atualização aparece como "ainda não registrada": use <b>Editar → nova senha</b> ou espere o próximo login.</div>
        <div class="barra-ferramentas">
          <input type="search" id="busca-usuario" placeholder="Buscar usuário…" aria-label="Buscar">
          <button type="button" class="botao" id="novo-usuario">+ Novo usuário</button>
        </div>
        <div class="painel tabela-rolagem">
          <table class="tabela-usuarios">
            <thead><tr><th>Nome</th><th>Usuário</th><th>Papel</th><th>Senha</th><th></th></tr></thead>
            <tbody></tbody>
          </table>
        </div>`;
      const corpo = $('tbody', container);
      const busca = $('#busca-usuario', container);
      const linhas = () => {
        const t = busca.value.trim().toLowerCase();
        const vis = lista.filter((x) => !t || `${x.perfil.nome} ${x.perfil.usuario}`.toLowerCase().includes(t));
        corpo.innerHTML = vis.length
          ? vis
              .map((x) => {
                const p = x.perfil;
                const eu = p.id === App.usuario.id;
                const senha =
                  x.senha == null
                    ? '<span class="senha-oculta">ainda não registrada</span>'
                    : `<span class="senha-celula"><span data-valor>${visiveis.has(p.id) ? esc(x.senha) : '••••••••'}</span><button type="button" class="botao botao-secundario pequeno" data-ver="${esc(p.id)}">${visiveis.has(p.id) ? 'Ocultar senha' : 'Ver senha atual'}</button><button type="button" class="botao-icone" data-copiar="${esc(p.id)}" title="Copiar senha" aria-label="Copiar senha">⧉</button></span>`;
                return `<tr>
                  <td data-rotulo="Nome">${esc(p.nome || '—')}${eu ? ' <small>(você)</small>' : ''}</td>
                  <td data-rotulo="Usuário">${esc(p.usuario)}</td>
                  <td data-rotulo="Papel"><span class="papel-selo ${esc(p.papel)}">${p.papel === 'mestre' ? 'Mestre' : 'Jogador(a)'}</span></td>
                  <td data-rotulo="Senha">${senha}</td>
                  <td><div class="acoes-linha"><button type="button" class="botao botao-secundario pequeno" data-editar="${esc(p.id)}">Editar</button>${eu ? '' : `<button type="button" class="botao botao-perigo pequeno" data-excluir="${esc(p.id)}">Excluir</button>`}</div></td>
                </tr>`;
              })
              .join('')
          : '<tr><td colspan="5" class="vazio">Nenhum usuário encontrado.</td></tr>';
        const achar = (id) => lista.find((x) => x.perfil.id === id);
        $$('[data-ver]', corpo).forEach((b) =>
          b.addEventListener('click', () => {
            visiveis.has(b.dataset.ver) ? visiveis.delete(b.dataset.ver) : visiveis.add(b.dataset.ver);
            linhas();
          })
        );
        $$('[data-copiar]', corpo).forEach((b) =>
          b.addEventListener('click', async () => {
            try {
              await navigator.clipboard.writeText(achar(b.dataset.copiar).senha);
              U.aviso('Senha copiada.', 'sucesso');
            } catch (e) {
              U.aviso('Não foi possível copiar. Mostre a senha e copie manualmente.', 'erro');
            }
          })
        );
        $$('[data-editar]', corpo).forEach((b) => b.addEventListener('click', () => formulario(achar(b.dataset.editar), recarregar)));
        $$('[data-excluir]', corpo).forEach((b) =>
          b.addEventListener('click', async () => {
            const x = achar(b.dataset.excluir);
            if (!confirm(`Excluir "${x.perfil.nome || x.perfil.usuario}" e toda a ficha dessa pessoa? Isso não pode ser desfeito.`)) return;
            b.disabled = true;
            try {
              await chamar({ acao: 'excluir', id: x.perfil.id });
              U.aviso('Usuário excluído.', 'sucesso');
              recarregar();
            } catch (erro) {
              U.aviso(erro.message, 'erro');
              b.disabled = false;
            }
          })
        );
      };
      busca.addEventListener('input', linhas);
      $('#novo-usuario', container).addEventListener('click', () => formulario(null, recarregar));
      linhas();
    };

    const recarregar = async () => {
      lista = await carregar();
      desenhar();
    };
    desenhar();
  };

  return { render };
})();
