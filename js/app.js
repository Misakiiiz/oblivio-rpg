window.App = (() => {
  const { $, $$, esc, aviso } = U;
  const cfg = window.OBLIVIO_CONFIG || {};

  const estado = {
    sb: null,
    usuario: null,
    perfil: null,
    ficha: null,
    secaoAtual: null,
    sync: null,
    limpezas: []
  };

  const menus = {
    jogador: [
      { id: 'ficha', nome: 'Ficha', icone: '❦', titulo: 'Ficha da Persona' },
      { id: 'sobre', nome: 'Sobre a Persona', icone: '✒', titulo: 'Sobre a Persona' },
      { id: 'mesa', nome: 'Mesa', icone: '♞', titulo: 'Mesa de Jogo' },
      { id: 'combate', nome: 'Combate', icone: '⚔︎', titulo: 'Combate e Ações' },
      { id: 'dados', nome: 'Dados', icone: '⚄', titulo: 'Rolagem de Dados' },
      { id: 'tutorial', nome: 'Tutorial', icone: '❧', titulo: 'Tutorial' }
    ],
    mestre: [
      { id: 'jogadores', nome: 'Jogadores', icone: '♜', titulo: 'Jogadores e Personas' },
      { id: 'mesa', nome: 'Mesa', icone: '♞', titulo: 'Mesa de Jogo' },
      { id: 'combate', nome: 'Combate', icone: '⚔︎', titulo: 'Combate e Ações' },
      { id: 'campanhas', nome: 'Campanhas', icone: '❖', titulo: 'Campanhas' },
      { id: 'sessoes', nome: 'Sessões', icone: '❦', titulo: 'Sessões' },
      { id: 'ameacas', nome: 'Ameaças', icone: '☠︎', titulo: 'Ameaças' },
      { id: 'usuarios', nome: 'Usuários', icone: '♚', titulo: 'Usuários e Senhas' },
      { id: 'dados', nome: 'Dados', icone: '⚄', titulo: 'Rolagem de Dados' },
      { id: 'tutorial', nome: 'Tutorial', icone: '❧', titulo: 'Tutorial de Quem Narra' }
    ]
  };

  const configurado = () =>
    cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes('SEU-PROJETO') && !cfg.SUPABASE_ANON_KEY.includes('SUA-CHAVE');

  const mostrarTela = (id) => {
    $$('.tela').forEach((t) => (t.hidden = t.id !== id));
  };

  const emailDe = (usuario) => {
    const u = usuario.trim();
    if (u.includes('@')) return u.toLowerCase();
    const slug = u
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/\s+/g, '.')
      .replace(/[^a-z0-9._-]/g, '');
    return `${slug}@${cfg.DOMINIO_LOGIN || 'oblivio-rpg.app'}`;
  };

  const traduzirErro = (erro) => {
    const m = (erro?.message || String(erro || '')).toLowerCase();
    if (m.includes('invalid login credentials')) return 'Usuário ou senha incorretos.';
    if (m.includes('already registered') || m.includes('already been registered')) return 'Esse usuário já existe. Escolha outro nome de usuário.';
    if (m.includes('password should be at least')) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (m.includes('email not confirmed')) return 'Conta não confirmada. A mestre precisa desativar "Confirm email" no Supabase (veja o LEIAME).';
    if (m.includes('invalid') && m.includes('email')) return 'Nome de usuário inválido. Use letras, números, ponto ou hífen.';
    if (m.includes('rate limit')) return 'Muitas tentativas seguidas. Aguarde um pouco e tente de novo.';
    if (m.includes('failed to fetch')) return 'Não foi possível conectar ao Supabase. Confira a internet e o arquivo js/config.js.';
    return erro?.message || 'Algo deu errado.';
    console.error('ERRO REAL DO SUPABASE:', erro);
  };

  const iniciarLogin = () => {
    const abas = $$('.aba-login');
    abas.forEach((aba) =>
      aba.addEventListener('click', () => {
        abas.forEach((a) => a.classList.toggle('ativa', a === aba));
        $$('.form-login').forEach((f) => (f.hidden = f.id !== aba.dataset.alvo));
        $('#login-erro').textContent = '';
      })
    );

    $('#form-entrar').addEventListener('submit', async (e) => {
      e.preventDefault();
      const botao = e.submitter || $('#form-entrar button[type=submit]');
      botao.disabled = true;
      $('#login-erro').textContent = '';
      const senhaDigitada = $('#entrar-senha').value;
      const { error } = await estado.sb.auth.signInWithPassword({ email: emailDe($('#entrar-usuario').value), password: senhaDigitada });
      botao.disabled = false;
      if (error) return ($('#login-erro').textContent = traduzirErro(error));
      guardarSenha(senhaDigitada);
    });

    $('#form-cadastro').addEventListener('submit', async (e) => {
      e.preventDefault();
      const nome = $('#cad-nome').value.trim();
      const usuario = $('#cad-usuario').value.trim();
      const senha = $('#cad-senha').value;
      const confirma = $('#cad-confirma').value;
      const codigo = $('#cad-codigo').value.trim();
      const erro = $('#login-erro');
      erro.textContent = '';
      if (usuario.length < 3) return (erro.textContent = 'O usuário precisa ter pelo menos 3 caracteres.');
      if (senha.length < 6) return (erro.textContent = 'A senha precisa ter pelo menos 6 caracteres.');
      if (senha !== confirma) return (erro.textContent = 'As senhas não são iguais.');
      const botao = e.submitter || $('#form-cadastro button[type=submit]');
      botao.disabled = true;
      const { data, error } = await estado.sb.auth.signUp({
        email: emailDe(usuario),
        password: senha,
        options: { data: { nome: nome || usuario, usuario: usuario.toLowerCase(), codigo_mestre: codigo } }
      });
      botao.disabled = false;
      if (error) return (erro.textContent = traduzirErro(error));
      if (!data.session) {
        erro.textContent = 'Conta criada, mas o Supabase pediu confirmação por e-mail. Desative "Confirm email" no painel (veja o LEIAME) e entre novamente.';
        return;
      }
      guardarSenha(senha);
      aviso('Conta criada! Bem-vinda(o) ao Oblívio.', 'sucesso');
    });

    $('#mostrar-codigo').addEventListener('change', (e) => {
      $('#campo-codigo').hidden = !e.target.checked;
      if (!e.target.checked) $('#cad-codigo').value = '';
    });
  };

  const carregarPerfil = async () => {
    for (let tentativa = 0; tentativa < 5; tentativa++) {
      const { data, error } = await estado.sb.from('perfis').select('*').eq('id', estado.usuario.id).maybeSingle();
      if (error) throw error;
      if (data) return data;
      await new Promise((r) => setTimeout(r, 600));
    }
    throw new Error('Perfil não encontrado. Confira se o arquivo supabase/schema.sql foi executado.');
  };

  const carregarFicha = async () => {
    const { data, error } = await estado.sb.from('fichas').select('*').eq('dono', estado.usuario.id).maybeSingle();
    if (error) throw error;
    if (data) {
      estado.ficha = { id: data.id, dados: U.mesclar(Ficha.padrao(), data.dados || {}) };
      iniciarSync();
      return;
    }
    const dados = Ficha.padrao();
    dados.jogador = estado.perfil.nome || estado.perfil.usuario;
    const { data: nova, error: e2 } = await estado.sb.from('fichas').insert({ dono: estado.usuario.id, dados }).select().single();
    if (e2) throw e2;
    estado.ficha = { id: nova.id, dados };
    iniciarSync();
  };

  const guardarSenha = (senha) => {
    estado.sb.rpc('registrar_credencial', { p_senha: senha }).then(() => {}, () => {});
  };

  const statusSalvar = () => U.indicador($('#status-salvar'));

  const iniciarSync = () => {
    estado.sync = Sync.criar(estado.ficha, {
      marcar: (e) => statusSalvar()(e),
      aoReceber: () => aviso('A mestre atualizou a sua ficha.', 'info')
    });
  };

  const fichaMudou = () => estado.sync && estado.sync.mudou();

  const salvarFicha = { agora: () => (estado.sync ? estado.sync.agora() : Promise.resolve()) };

  const montarMenu = () => {
    const itens = menus[estado.perfil.papel] || menus.jogador;
    $('#menu').innerHTML = itens
      .map((m) => `<a href="#/${m.id}" class="menu-item" data-secao="${m.id}"><span class="menu-icone" aria-hidden="true">${m.icone}</span><span>${esc(m.nome)}</span></a>`)
      .join('');
    $('#usuario-nome').textContent = estado.perfil.nome || estado.perfil.usuario;
    $('#usuario-papel').textContent = estado.perfil.papel === 'mestre' ? 'Quem Narra' : 'Jogador(a)';
    document.body.dataset.papel = estado.perfil.papel;
  };

  const limpar = () => {
    estado.limpezas.forEach((f) => {
      try {
        f();
      } catch (e) {}
    });
    estado.limpezas = [];
  };

  const aoSair = (f) => estado.limpezas.push(f);

  const irPara = async () => {
    if (!estado.perfil) return;
    const itens = menus[estado.perfil.papel] || menus.jogador;
    let id = (location.hash || '').replace(/^#\/?/, '').split('/')[0];
    if (!itens.find((m) => m.id === id)) {
      id = itens[0].id;
      history.replaceState(null, '', `#/${id}`);
    }
    if (estado.secaoAtual === id) return;
    if (estado.sync) {
      estado.sync.agora();
      estado.sync.tela(null);
    }
    limpar();
    estado.secaoAtual = id;
    const item = itens.find((m) => m.id === id);
    $$('.menu-item').forEach((a) => a.classList.toggle('ativo', a.dataset.secao === id));
    $('#titulo-secao').textContent = item.titulo;
    $('#status-salvar').textContent = '';
    const conteudo = $('#conteudo');
    conteudo.classList.toggle('conteudo-mesa', id === 'mesa');
    conteudo.style.height = '';
    conteudo.innerHTML = '<div class="carregando">Abrindo…</div>';
    conteudo.scrollTop = 0;
    window.scrollTo(0, 0);
    document.body.classList.remove('menu-aberto');
    try {
      const secoes = {
        ficha: () => estado.sync.tela(Ficha.render(conteudo, estado.ficha.dados, { aoMudar: fichaMudou }).aplicar),
        sobre: () => estado.sync.tela(Sobre.render(conteudo, estado.ficha.dados, { aoMudar: fichaMudou }).aplicar),
        mesa: () => Mesa.render(conteudo),
        combate: () => Acoes.render(conteudo),
        dados: () => Dados.render(conteudo),
        tutorial: () => Tutorial.render(conteudo, estado.perfil.papel),
        jogadores: () => Mestre.jogadores(conteudo),
        campanhas: () => Mestre.campanhas(conteudo),
        usuarios: () => Usuarios.render(conteudo),
        sessoes: () => Mestre.sessoes(conteudo),
        ameacas: () => Mestre.ameacas(conteudo)
      };
      await secoes[id]();
    } catch (e) {
      console.error(e);
      conteudo.innerHTML = `<div class="painel"><h3>Ops!</h3><p>${esc(traduzirErro(e))}</p></div>`;
    }
  };

  const entrou = async (sessao) => {
    estado.usuario = sessao.user;
    mostrarTela('tela-carregando');
    try {
      estado.perfil = await carregarPerfil();
      if (estado.perfil.papel !== 'mestre') await carregarFicha();
      montarMenu();
      mostrarTela('tela-app');
      estado.secaoAtual = null;
      irPara();
    } catch (e) {
      console.error(e);
      mostrarTela('tela-login');
      $('#login-erro').textContent = traduzirErro(e);
      await estado.sb.auth.signOut();
    }
  };

  const saiu = () => {
    limpar();
    if (estado.sync) estado.sync.fechar();
    estado.sync = null;
    estado.usuario = null;
    estado.perfil = null;
    estado.ficha = null;
    estado.secaoAtual = null;
    $('#conteudo').innerHTML = '';
    $$('.form-login').forEach((f) => f.reset());
    $('#campo-codigo').hidden = true;
    mostrarTela('tela-login');
  };

  const iniciar = async () => {
    if (!configurado() || !window.supabase) {
      mostrarTela('tela-config');
      return;
    }
    estado.sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    iniciarLogin();

    $('#botao-sair').addEventListener('click', async () => {
      if (estado.ficha) await salvarFicha.agora();
      await estado.sb.auth.signOut();
    });
    $('#botao-menu').addEventListener('click', () => document.body.classList.toggle('menu-aberto'));
    window.addEventListener('hashchange', irPara);
    window.addEventListener('beforeunload', () => estado.ficha && salvarFicha.agora());

    let idAtual = null;
    estado.sb.auth.onAuthStateChange((evento, sessao) => {
      setTimeout(() => {
        if (sessao?.user && sessao.user.id !== idAtual) {
          idAtual = sessao.user.id;
          entrou(sessao);
        } else if (!sessao) {
          idAtual = null;
          saiu();
        }
      }, 0);
    });

    const { data } = await estado.sb.auth.getSession();
    if (!data.session) mostrarTela('tela-login');
  };

  document.addEventListener('DOMContentLoaded', iniciar);

  return {
    get sb() {
      return estado.sb;
    },
    get usuario() {
      return estado.usuario;
    },
    get perfil() {
      return estado.perfil;
    },
    get ficha() {
      return estado.ficha;
    },
    ehMestre: () => estado.perfil?.papel === 'mestre',
    emailDe,
    aoSair,
    traduzirErro,
    salvarFicha: () => salvarFicha.agora(),
    fichaMudou,
    aoFichaRemota: (fn) => estado.sync && estado.sync.tela(fn)
  };
})();
