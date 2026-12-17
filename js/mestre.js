window.Mestre = (() => {
  const { esc, $, $$, opcoes } = U;
  const R = Regras;

  const carregarJogadores = async () => {
    const [perfis, fichas] = await Promise.all([
      App.sb.from('perfis').select('*').eq('papel', 'jogador').order('nome'),
      App.sb.from('fichas').select('*')
    ]);
    if (perfis.error) throw perfis.error;
    if (fichas.error) throw fichas.error;
    return perfis.data.map((p) => {
      const f = fichas.data.find((x) => x.dono === p.id);
      return { perfil: p, ficha: f ? { id: f.id, atualizado: f.atualizado_em, dados: U.mesclar(Ficha.padrao(), f.dados || {}) } : null };
    });
  };

  const cartaoJogador = (j, camps = []) => {
    const p = j.perfil;
    if (!j.ficha)
      return `<article class="cartao-jogador sem-ficha"><div class="cartao-retrato"><span>?</span></div><div class="cartao-info"><h3>${esc(p.nome || p.usuario)}</h3><p class="dica">Ainda não abriu a ficha.</p></div></article>`;
    const d = j.ficha.dados;
    const c = Ficha.calcular(d);
    const pct = c.limite ? Math.min(100, (c.peTotal / c.limite) * 100) : 0;
    const fora = ['primeira', 'segunda', 'terceira'].filter((k) => d.foraDeAcao?.[k]).length;
    return `
      <article class="cartao-jogador" tabindex="0" role="button" data-jogador="${p.id}" aria-label="Abrir ficha de ${esc(d.nome || p.nome)}">
        <div class="cartao-retrato">${d.sobre.imagem ? `<img src="${esc(d.sobre.imagem)}" alt="">` : `<span>${esc((d.nome || p.nome || '?').charAt(0).toUpperCase())}</span>`}</div>
        <div class="cartao-info">
          <h3>${esc(d.nome || 'Persona sem nome')}</h3>
          <p class="cartao-sub">${esc(p.nome || p.usuario)} · ${esc(c.papel?.nome || 'sem papel')}</p>
          <div class="cartao-estresse">
            <div class="barra"><div class="barra-preenchida" style="width:${pct}%"></div></div>
            <span>${c.peTotal} / ${c.limite} PE</span>
          </div>
          <div class="cartao-numeros">
            ${R.aspectos.map((a) => `<span title="${esc(a.nome)}"><small>${esc(a.nome.slice(0, 3))}</small>${c.aspectos[a.id].total}</span>`).join('')}
          </div>
          <div class="cartao-tags">
            <span class="tag">Coragem ${Number(d.coragemAtual) || 0}/${c.aspectos.coragem.total}</span>
            ${camps.map((n) => `<span class="tag tag-campanha">❖ ${esc(n)}</span>`).join('')}
            ${fora ? `<span class="tag tag-perigo">Fora de Ação ×${fora}</span>` : ''}
            ${c.mazelasAtivas.map((m) => `<span class="tag tag-mazela">${esc(m.nome)}</span>`).join('')}
          </div>
        </div>
      </article>`;
  };

  const abrirJogador = (j) => {
    const titulo = `${j.ficha.dados.nome || 'Persona'} — ${j.perfil.nome || j.perfil.usuario}`;
    let sync = null;
    const modal = U.modal(
      titulo,
      `<div class="aovivo">
         <span class="aovivo-pulso" aria-hidden="true"></span>
         <span>Edição ao vivo: o que você mudar aparece na tela do jogador, e o que ele mudar aparece aqui.</span>
         <span class="status-salvar" data-status-modal></span>
       </div>
       <div class="abas" role="tablist">
         <button type="button" class="aba ativa" data-aba="ficha">Ficha</button>
         <button type="button" class="aba" data-aba="sobre">Sobre a Persona</button>
       </div>
       <div data-conteudo></div>`,
      (corpo) => {
        const alvo = $('[data-conteudo]', corpo);
        sync = Sync.criar(j.ficha, {
          marcar: U.indicador($('[data-status-modal]', corpo)),
          aoReceber: () => {
            const b = $('.aovivo', corpo);
            b.classList.remove('piscar');
            void b.offsetWidth;
            b.classList.add('piscar');
          }
        });
        const mostrar = (aba) => {
          $$('.aba', corpo).forEach((b) => b.classList.toggle('ativa', b.dataset.aba === aba));
          const vista = aba === 'ficha' ? Ficha : Sobre;
          const r = vista.render(alvo, j.ficha.dados, { aoMudar: () => sync.mudou() });
          sync.tela(r.aplicar);
        };
        $$('.aba', corpo).forEach((b) => b.addEventListener('click', () => mostrar(b.dataset.aba)));
        mostrar('ficha');
      }
    );
    modal.classList.add('modal-grande');
    modal.addEventListener('fechado', () => sync && sync.fechar());
    return modal;
  };

  const jogadores = async (container) => {
    container.innerHTML = `
      <div class="barra-ferramentas">
        <input type="search" id="busca-jogador" placeholder="Buscar por Persona, jogador ou papel…" aria-label="Buscar">
        <select id="filtro-campanha" aria-label="Filtrar por campanha" class="filtro"></select>
        <button type="button" class="botao botao-secundario" id="recarregar">↻ Atualizar</button>
      </div>
      <div class="grade-jogadores" id="grade-jogadores"><div class="carregando">Carregando jogadores…</div></div>`;
    let lista = await carregarJogadores();
    const campRes = await App.sb.from('campanhas').select('id, dados').order('criado_em');
    const camps = campRes.data || [];
    const grade = $('#grade-jogadores', container);
    const busca = $('#busca-jogador', container);
    const filtro = $('#filtro-campanha', container);
    filtro.innerHTML =
      '<option value="">Todas as campanhas</option><option value="__sem">Sem campanha</option>' +
      camps.map((c) => `<option value="${esc(c.id)}">${esc(c.dados?.nome || 'Campanha sem nome')}</option>`).join('');
    const campanhasDe = (id) => camps.filter((c) => (c.dados?.jogadores || []).includes(id));

    const desenhar = () => {
      const termo = busca.value.trim().toLowerCase();
      const filtrados = lista.filter((j) => {
        const texto = [j.perfil.nome, j.perfil.usuario, j.ficha?.dados?.nome, R.papel(j.ficha?.dados?.papel)?.nome].join(' ').toLowerCase();
        const f = filtro.value;
        const doCamp = !f || (f === '__sem' ? !campanhasDe(j.perfil.id).length : campanhasDe(j.perfil.id).some((c) => c.id === f));
        return doCamp && (!termo || texto.includes(termo));
      });
      grade.innerHTML = filtrados.length
        ? filtrados.map((j) => cartaoJogador(j, campanhasDe(j.perfil.id).map((c) => c.dados?.nome || 'Campanha'))).join('')
        : `<div class="painel vazio-grande"><h3>Nenhum jogador ainda</h3><p>Peça para os jogadores criarem uma conta na tela de login. As fichas aparecem aqui automaticamente.</p></div>`;
      $$('[data-jogador]', grade).forEach((el) => {
        const abrir = () => {
          const m = abrirJogador(lista.find((j) => j.perfil.id === el.dataset.jogador));
          m.addEventListener('fechado', () => setTimeout(() => recarregar(), 400));
        };
        el.addEventListener('click', abrir);
        el.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), abrir()));
      });
    };
    busca.addEventListener('input', desenhar);
    filtro.addEventListener('change', desenhar);
    $('#recarregar', container).addEventListener('click', async () => {
      lista = await carregarJogadores();
      desenhar();
      U.aviso('Lista atualizada.');
    });
    desenhar();

    let timer = null;
    const recarregar = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        if (document.querySelector('.modal-fundo')) return;
        lista = await carregarJogadores();
        desenhar();
      }, 600);
    };
    const canal = App.sb
      .channel('fichas-' + Date.now())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fichas' }, () => recarregar())
      .subscribe();
    App.aoSair(() => App.sb.removeChannel(canal));
  };

  const gerenciador = async (container, cfg) => {
    container.innerHTML = `
      <div class="gerenciador">
        <aside class="painel lista-registros">
          <button type="button" class="botao botao-cheio" data-novo>+ ${esc(cfg.novo)}</button>
          <input type="search" data-busca placeholder="Buscar…" aria-label="Buscar">
          <ul class="registros" data-lista></ul>
        </aside>
        <section class="editor-registro" data-editor></section>
      </div>`;
    const raiz = $('.gerenciador', container);
    const ul = $('[data-lista]', raiz);
    const editor = $('[data-editor]', raiz);
    const busca = $('[data-busca]', raiz);
    const marcar = U.indicador($('#status-salvar'));
    let registros = [];
    let atual = null;

    const { data, error } = await App.sb.from(cfg.tabela).select('*').order('criado_em', { ascending: false });
    if (error) throw error;
    registros = data.map((r) => ({ ...r, dados: U.mesclar(cfg.padrao(), r.dados || {}) }));

    const salvar = U.atraso(async () => {
      if (!atual) return;
      marcar('salvando');
      const { error: e } = await App.sb.from(cfg.tabela).update({ dados: atual.dados }).eq('id', atual.id);
      if (e) {
        marcar('erro');
        U.aviso(App.traduzirErro(e), 'erro');
      } else marcar('salvo');
    }, 900);
    App.aoSair(() => salvar.agora());

    const mudou = () => {
      marcar('pendente');
      salvar();
      const li = $(`[data-id="${atual.id}"]`, ul);
      if (li) li.innerHTML = cfg.itemLista(atual.dados);
    };

    const desenharLista = () => {
      const termo = busca.value.trim().toLowerCase();
      const vis = registros.filter((r) => !termo || JSON.stringify(r.dados).toLowerCase().includes(termo));
      ul.innerHTML = vis.length
        ? vis.map((r) => `<li><button type="button" class="registro ${atual?.id === r.id ? 'ativo' : ''}" data-id="${r.id}">${cfg.itemLista(r.dados)}</button></li>`).join('')
        : `<li class="vazio">${registros.length ? 'Nada encontrado.' : esc(cfg.vazio)}</li>`;
      $$('[data-id]', ul).forEach((b) => b.addEventListener('click', () => abrir(b.dataset.id)));
    };

    const abrir = async (id) => {
      if (atual) await salvar.agora();
      atual = registros.find((r) => r.id === id);
      raiz.classList.toggle('com-aberto', !!atual);
      desenharLista();
      if (!atual) {
        editor.innerHTML = `<div class="painel vazio-grande"><h3>${esc(cfg.tituloVazio)}</h3><p>${esc(cfg.textoVazio)}</p></div>`;
        return;
      }
      editor.innerHTML = `
        <div class="editor-topo">
          <button type="button" class="botao botao-fantasma pequeno voltar-lista" data-voltar>← Lista</button>
          <span class="dica">Salva automaticamente</span>
          <div class="editor-acoes">
            <button type="button" class="botao botao-secundario pequeno" data-duplicar>Duplicar</button>
            <button type="button" class="botao botao-perigo pequeno" data-excluir>Excluir</button>
          </div>
        </div>
        <div data-corpo></div>`;
      await cfg.editor($('[data-corpo]', editor), atual.dados, mudou);
      $('[data-voltar]', editor).addEventListener('click', () => {
        raiz.classList.remove('com-aberto');
        window.scrollTo(0, 0);
      });
      $('[data-excluir]', editor).addEventListener('click', async () => {
        if (!confirm(`Excluir "${cfg.nome(atual.dados)}"? Isso não pode ser desfeito.`)) return;
        const { error: e } = await App.sb.from(cfg.tabela).delete().eq('id', atual.id);
        if (e) return U.aviso(App.traduzirErro(e), 'erro');
        registros = registros.filter((r) => r.id !== atual.id);
        atual = null;
        abrir(null);
        U.aviso('Excluído.');
      });
      $('[data-duplicar]', editor).addEventListener('click', async () => {
        await salvar.agora();
        const copia = JSON.parse(JSON.stringify(atual.dados));
        cfg.aoDuplicar && cfg.aoDuplicar(copia);
        await criar(copia);
      });
    };

    const criar = async (dados) => {
      const { data: novo, error: e } = await App.sb.from(cfg.tabela).insert({ dados }).select().single();
      if (e) return U.aviso(App.traduzirErro(e), 'erro');
      registros.unshift({ ...novo, dados: U.mesclar(cfg.padrao(), novo.dados) });
      busca.value = '';
      await abrir(novo.id);
      $('[data-corpo] input', editor)?.focus();
    };

    $('[data-novo]', raiz).addEventListener('click', () => criar(cfg.novoRegistro ? cfg.novoRegistro(registros) : cfg.padrao()));
    busca.addEventListener('input', desenharLista);
    desenharLista();
    abrir(registros[0]?.id || null);
  };

  const sessaoPadrao = () => ({
    titulo: '',
    campanha: '',
    numero: 1,
    data: '',
    status: 'planejada',
    missao: { nome: '', dificuldade: 'facil', objetivo: '', finais: '' },
    oblivio: '',
    luz: '',
    abertura: '',
    cenas: [],
    npcs: [],
    locais: [],
    pistas: [],
    recompensas: '',
    presentes: [],
    ganchos: '',
    notasPos: ''
  });

  const statusSessao = [
    { id: 'planejada', nome: 'Planejada' },
    { id: 'andamento', nome: 'Em andamento' },
    { id: 'concluida', nome: 'Concluída' }
  ];

  const sessoes = async (container) => {
    const [ameacasRes, jogadoresLista, campRes] = await Promise.all([App.sb.from('ameacas').select('id, dados'), carregarJogadores(), App.sb.from('campanhas').select('id, dados').order('criado_em')]);
    const campOps = (campRes.data || []).map((c) => ({ id: c.id, nome: c.dados?.nome || 'Campanha sem nome' }));
    const nomeCamp = (id) => campOps.find((c) => c.id === id)?.nome || '';
    const ameacasOps = (ameacasRes.data || []).map((a) => ({ id: a.id, nome: `${a.dados?.nome || 'Ameaça sem nome'} (Nv ${a.dados?.nivel || 1})` }));
    const jogadoresOps = jogadoresLista.map((j) => ({ id: j.perfil.id, nome: `${j.ficha?.dados?.nome || 'Sem Persona'} — ${j.perfil.nome || j.perfil.usuario}` }));

    await gerenciador(container, {
      tabela: 'sessoes',
      novo: 'Nova sessão',
      vazio: 'Nenhuma sessão criada.',
      tituloVazio: 'Nenhuma sessão aberta',
      textoVazio: 'Clique em "Nova sessão" para planejar sua próxima partida.',
      padrao: sessaoPadrao,
      nome: (d) => d.titulo || `Sessão ${d.numero}`,
      novoRegistro: (regs) => {
        const s = sessaoPadrao();
        s.numero = regs.reduce((m, r) => Math.max(m, Number(r.dados.numero) || 0), 0) + 1;
        return s;
      },
      aoDuplicar: (d) => {
        d.titulo = (d.titulo || 'Sessão') + ' (cópia)';
        d.status = 'planejada';
      },
      itemLista: (d) => `
        <span class="registro-titulo">#${esc(d.numero)} ${esc(d.titulo || 'Sessão sem título')}</span>
        <span class="registro-sub"><span class="status status-${esc(d.status)}">${esc(statusSessao.find((s) => s.id === d.status)?.nome || '')}</span>${d.data ? ' · ' + esc(new Date(d.data + 'T12:00').toLocaleDateString('pt-BR')) : ''}${nomeCamp(d.campanha) ? ' · ❖ ' + esc(nomeCamp(d.campanha)) : ''}</span>`,
      editor: (alvo, d, mudou) => {
        alvo.innerHTML = `
          <section class="painel">
            <div class="grade-campos">
              <label class="campo largo destaque"><span>Título da sessão</span><input type="text" data-k="titulo" placeholder="Ex.: O Farol Sem Chama"></label>
              <label class="campo"><span>Campanha (pasta)</span><select data-k="campanha">${opcoes(campOps, d.campanha, 'Sem campanha')}</select></label>
              <label class="campo"><span>Nº</span><input type="number" min="1" data-k="numero"></label>
              <label class="campo"><span>Data</span><input type="date" data-k="data"></label>
              <label class="campo"><span>Status</span><select data-k="status">${opcoes(statusSessao, d.status)}</select></label>
            </div>
          </section>

          <section class="painel">
            <header class="painel-topo"><h3>Missão</h3><span class="selo" data-evolucoes></span></header>
            <div class="grade-campos">
              <label class="campo"><span>Nome da missão</span><input type="text" data-k="missao.nome"></label>
              <label class="campo"><span>Dificuldade</span><select data-k="missao.dificuldade">${opcoes(R.dificuldadesMissao.map((m) => ({ id: m.id, nome: `${m.nome} (${m.partidas})` })), d.missao.dificuldade)}</select></label>
              <label class="campo largo"><span>Objetivo</span><textarea data-k="missao.objetivo" rows="2" placeholder="O que define o sucesso?"></textarea></label>
              <label class="campo largo"><span>Finais possíveis</span><textarea data-k="missao.finais" rows="3" placeholder="Caminhos diferentes que os jogadores podem tomar e onde cada um leva"></textarea></label>
            </div>
          </section>

          <section class="painel">
            <header class="painel-topo"><h3>Tom e Abertura</h3></header>
            <div class="grade-campos">
              <label class="campo"><span>O Oblívio nesta sessão</span><textarea data-k="oblivio" rows="3" placeholder="Como a escuridão se manifesta?"></textarea></label>
              <label class="campo"><span>A Luz nesta sessão</span><textarea data-k="luz" rows="3" placeholder="O que empodera os jogadores?"></textarea></label>
              <label class="campo largo"><span>Texto de abertura / recapitulação</span><textarea data-k="abertura" rows="4" placeholder="Para ler em voz alta no começo"></textarea></label>
            </div>
          </section>

          <section class="painel">
            <header class="painel-topo"><h3>Jogadores presentes</h3></header>
            <div data-presentes></div>
          </section>

          <section class="painel">
            <header class="painel-topo"><h3>Cenas</h3></header>
            <p class="dica">Planeje a sequência de cenas. Em cenas de combate, vincule as ameaças criadas na aba Ameaças.</p>
            <div data-lista="cenas"></div>
          </section>

          <section class="painel">
            <header class="painel-topo"><h3>NPCs</h3></header>
            <div data-lista="npcs"></div>
          </section>

          <div class="colunas-ficha">
            <section class="painel">
              <header class="painel-topo"><h3>Locais</h3></header>
              <div data-lista="locais"></div>
            </section>
            <section class="painel">
              <header class="painel-topo"><h3>Pistas e Segredos</h3></header>
              <div data-lista="pistas"></div>
            </section>
          </div>

          <section class="painel">
            <header class="painel-topo"><h3>Fechamento</h3></header>
            <div class="grade-campos">
              <label class="campo"><span>Recompensas e itens</span><textarea data-k="recompensas" rows="3"></textarea></label>
              <label class="campo"><span>Ganchos para a próxima sessão</span><textarea data-k="ganchos" rows="3"></textarea></label>
              <label class="campo largo"><span>Notas pós-sessão</span><textarea data-k="notasPos" rows="5" placeholder="O que aconteceu de fato? Decisões, mortes, Coragem concedida, Fardos…"></textarea></label>
            </div>
          </section>`;

        const evol = () => {
          const m = R.dificuldadesMissao.find((x) => x.id === d.missao.dificuldade);
          $('[data-evolucoes]', alvo).textContent = m ? `${m.evolucoes} Evolução(ões) ao concluir` : '';
        };
        U.vincular(alvo, d, () => {
          evol();
          mudou();
        });
        evol();

        const pres = $('[data-presentes]', alvo);
        const sel = new Set(d.presentes || []);
        pres.innerHTML = jogadoresOps.length
          ? `<div class="chips">${jogadoresOps
              .map((o) => `<label class="chip"><input type="checkbox" value="${esc(o.id)}" ${sel.has(o.id) ? 'checked' : ''}><span>${esc(o.nome)}</span></label>`)
              .join('')}</div>`
          : '<p class="vazio">Nenhum jogador cadastrado ainda.</p>';
        $$('input', pres).forEach((c) =>
          c.addEventListener('change', () => {
            c.checked ? sel.add(c.value) : sel.delete(c.value);
            d.presentes = Array.from(sel);
            mudou();
          })
        );

        U.lista(
          $('[data-lista="cenas"]', alvo),
          d.cenas,
          {
            rotulo: 'Cena',
            adicionar: 'Adicionar cena',
            vazio: 'Nenhuma cena planejada.',
            campos: [
              { k: 'titulo', label: 'Título', dica: 'Ex.: Emboscada na ponte' },
              { k: 'tipo', label: 'Tipo', tipo: 'select', opcoes: R.tiposCena, padrao: 'interacao' },
              { k: 'objetivo', label: 'Objetivo da cena', largo: true },
              { k: 'descricao', label: 'Descrição / o que acontece', tipo: 'textarea', largo: true, linhas: 3 },
              { k: 'ameacas', label: 'Ameaças', tipo: 'chips', largo: true, opcoes: ameacasOps, vazio: 'Crie ameaças na aba Ameaças para vinculá-las aqui.' },
              { k: 'notas', label: 'Notas (dificuldade, qualidade do descanso, testes…)', tipo: 'textarea', largo: true, linhas: 2 }
            ]
          },
          mudou
        );

        U.lista(
          $('[data-lista="npcs"]', alvo),
          d.npcs,
          {
            adicionar: 'Adicionar NPC',
            vazio: 'Nenhum NPC.',
            campos: [
              { k: 'nome', label: 'Nome' },
              { k: 'funcao', label: 'Função na história', dica: 'Aliado, informante, vilão…' },
              { k: 'descricao', label: 'Aparência e jeito', tipo: 'textarea', largo: true, linhas: 2 },
              { k: 'segredo', label: 'O que ele esconde / quer', tipo: 'textarea', largo: true, linhas: 2 }
            ]
          },
          mudou
        );

        U.lista(
          $('[data-lista="locais"]', alvo),
          d.locais,
          {
            adicionar: 'Adicionar local',
            vazio: 'Nenhum local.',
            campos: [
              { k: 'nome', label: 'Nome', largo: true },
              { k: 'descricao', label: 'Descrição', tipo: 'textarea', largo: true, linhas: 2 }
            ]
          },
          mudou
        );

        U.lista(
          $('[data-lista="pistas"]', alvo),
          d.pistas,
          {
            adicionar: 'Adicionar pista',
            vazio: 'Nenhuma pista.',
            campos: [
              { k: 'pista', label: 'Pista / segredo', tipo: 'textarea', largo: true, linhas: 2 },
              { k: 'onde', label: 'Onde ou como descobrir', largo: true },
              { k: 'descoberta', label: 'Já descoberta?', tipo: 'select', opcoes: [{ id: 'nao', nome: 'Ainda não' }, { id: 'sim', nome: 'Sim' }], padrao: 'nao' }
            ]
          },
          mudou
        );
      }
    });
  };

  const campanhaPadrao = () => ({ nome: '', descricao: '', jogadores: [] });

  const campanhas = async (container) => {
    const [lista, campRes, sessRes] = await Promise.all([
      carregarJogadores(),
      App.sb.from('campanhas').select('*').order('criado_em'),
      App.sb.from('sessoes').select('id, dados')
    ]);
    if (campRes.error) throw campRes.error;
    let pastas = campRes.data.map((c) => ({ ...c, dados: U.mesclar(campanhaPadrao(), c.dados || {}) }));
    const sessoesTodas = sessRes.data || [];
    const porId = (id) => lista.find((j) => j.perfil.id === id);
    const marcar = U.indicador($('#status-salvar'));
    const timers = {};

    const salvar = (c, agora) => {
      marcar('pendente');
      clearTimeout(timers[c.id]);
      const f = async () => {
        marcar('salvando');
        const { error } = await App.sb.from('campanhas').update({ dados: c.dados }).eq('id', c.id);
        if (error) {
          marcar('erro');
          U.aviso(App.traduzirErro(error), 'erro');
        } else marcar('salvo');
      };
      if (agora) return f();
      timers[c.id] = setTimeout(f, 700);
    };
    App.aoSair(() => Object.values(timers).forEach(clearTimeout));

    const chip = (j, origem) => {
      const p = j.perfil;
      const d = j.ficha?.dados;
      const nPastas = pastas.filter((c) => c.dados.jogadores.includes(p.id)).length;
      return `<div class="chip-jogador" draggable="true" data-jogador="${esc(p.id)}" data-origem="${esc(origem)}">
        <span class="chip-avatar">${d?.sobre?.imagem ? `<img src="${esc(d.sobre.imagem)}" alt="">` : esc((d?.nome || p.nome || p.usuario || '?').charAt(0).toUpperCase())}</span>
        <span class="chip-texto"><b>${esc(d?.nome || 'Persona sem nome')}</b><small>${esc(p.nome || p.usuario)}${origem === 'pool' && nPastas ? ` · em ${nPastas} pasta${nPastas > 1 ? 's' : ''}` : ''}</small></span>
        <button type="button" class="botao-icone" data-pastas="${esc(p.id)}" title="Escolher pastas" aria-label="Escolher pastas">❖</button>
        ${origem !== 'pool' ? `<button type="button" class="botao-icone perigo" data-tirar="${esc(p.id)}" data-pasta="${esc(origem)}" title="Tirar da pasta" aria-label="Tirar da pasta">✕</button>` : ''}
      </div>`;
    };

    const pasta = (c) => {
      const membros = c.dados.jogadores.map(porId).filter(Boolean);
      const sess = sessoesTodas.filter((s) => s.dados?.campanha === c.id);
      return `<article class="pasta" data-pasta="${esc(c.id)}">
        <header class="pasta-topo">
          <span class="pasta-icone" aria-hidden="true">❖</span>
          <input type="text" class="pasta-nome" data-nome="${esc(c.id)}" value="${esc(c.dados.nome)}" placeholder="Nome da campanha" aria-label="Nome da campanha">
          <span class="selo">${membros.length} jogador${membros.length === 1 ? '' : 'es'}</span>
          <button type="button" class="botao-icone perigo" data-excluir="${esc(c.id)}" title="Excluir campanha" aria-label="Excluir campanha">⌫</button>
        </header>
        <textarea class="pasta-desc" data-desc="${esc(c.id)}" rows="2" placeholder="Descrição ou anotações da campanha" aria-label="Descrição">${esc(c.dados.descricao)}</textarea>
        <div class="pasta-corpo" data-destino="${esc(c.id)}">
          ${membros.length ? membros.map((j) => chip(j, c.id)).join('') : '<p class="vazio solte">Arraste jogadores até aqui</p>'}
        </div>
        ${sess.length ? `<p class="pasta-sessoes"><b>Sessões:</b> ${sess.map((s) => esc(`#${s.dados.numero} ${s.dados.titulo || 'sem título'}`)).join(' · ')}</p>` : ''}
      </article>`;
    };

    const desenhar = () => {
      container.innerHTML = `
        <div class="campanhas-layout">
          <aside class="painel pool" data-destino="pool">
            <header class="painel-topo"><h3>Jogadores</h3><span class="selo">${lista.length}</span></header>
            <p class="dica">Arraste um jogador para uma pasta. Arrastar de uma pasta para outra move; arrastar da lista copia. Solte aqui para tirar de uma pasta. No celular, use o botão ❖.</p>
            <div class="pool-lista">${lista.length ? lista.map((j) => chip(j, 'pool')).join('') : '<p class="vazio">Nenhum jogador cadastrado.</p>'}</div>
          </aside>
          <section class="pastas">
            <div class="barra-ferramentas"><button type="button" class="botao" data-nova>+ Nova campanha</button></div>
            <div class="pastas-grade">${pastas.length ? pastas.map(pasta).join('') : '<div class="painel vazio-grande"><h3>Nenhuma campanha ainda</h3><p>Crie uma pasta para cada campanha e arraste os jogadores que participam dela.</p></div>'}</div>
          </section>
        </div>`;
      ligar();
    };

    const adicionar = (c, id) => {
      if (!c.dados.jogadores.includes(id)) c.dados.jogadores.push(id);
    };
    const remover = (c, id) => {
      c.dados.jogadores = c.dados.jogadores.filter((x) => x !== id);
    };

    const ligar = () => {
      $$('.chip-jogador', container).forEach((el) => {
        el.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/plain', JSON.stringify({ id: el.dataset.jogador, origem: el.dataset.origem }));
          e.dataTransfer.effectAllowed = 'copyMove';
          el.classList.add('arrastando');
        });
        el.addEventListener('dragend', () => {
          el.classList.remove('arrastando');
          $$('.sobre-destino', container).forEach((z) => z.classList.remove('sobre-destino'));
        });
      });

      $$('[data-destino]', container).forEach((zona) => {
        zona.addEventListener('dragover', (e) => {
          e.preventDefault();
          zona.classList.add('sobre-destino');
        });
        zona.addEventListener('dragleave', (e) => {
          if (!zona.contains(e.relatedTarget)) zona.classList.remove('sobre-destino');
        });
        zona.addEventListener('drop', (e) => {
          e.preventDefault();
          zona.classList.remove('sobre-destino');
          let info;
          try {
            info = JSON.parse(e.dataTransfer.getData('text/plain'));
          } catch (x) {
            return;
          }
          const destino = zona.dataset.destino;
          const origem = info.origem;
          const mudadas = [];
          const dest = pastas.find((c) => c.id === destino);
          const orig = pastas.find((c) => c.id === origem);
          if (dest) {
            adicionar(dest, info.id);
            mudadas.push(dest);
            if (orig && orig !== dest) {
              remover(orig, info.id);
              mudadas.push(orig);
            }
          } else if (destino === 'pool' && orig) {
            remover(orig, info.id);
            mudadas.push(orig);
          }
          if (!mudadas.length) return;
          mudadas.forEach((c) => salvar(c));
          desenhar();
        });
      });

      $$('[data-tirar]', container).forEach((b) =>
        b.addEventListener('click', () => {
          const c = pastas.find((x) => x.id === b.dataset.pasta);
          remover(c, b.dataset.tirar);
          salvar(c);
          desenhar();
        })
      );

      $$('[data-pastas]', container).forEach((b) =>
        b.addEventListener('click', () => {
          const j = porId(b.dataset.pastas);
          if (!pastas.length) return U.aviso('Crie uma campanha primeiro.');
          U.modal(
            `Pastas de ${j.ficha?.dados?.nome || j.perfil.nome || j.perfil.usuario}`,
            `<div class="chips">${pastas
              .map((c) => `<label class="chip"><input type="checkbox" value="${esc(c.id)}" ${c.dados.jogadores.includes(j.perfil.id) ? 'checked' : ''}><span>${esc(c.dados.nome || 'Campanha sem nome')}</span></label>`)
              .join('')}</div>`,
            (corpo) =>
              $$('input', corpo).forEach((chk) =>
                chk.addEventListener('change', () => {
                  const c = pastas.find((x) => x.id === chk.value);
                  chk.checked ? adicionar(c, j.perfil.id) : remover(c, j.perfil.id);
                  salvar(c);
                })
              )
          ).addEventListener('fechado', desenhar);
        })
      );

      $$('[data-nome]', container).forEach((i) =>
        i.addEventListener('input', () => {
          const c = pastas.find((x) => x.id === i.dataset.nome);
          c.dados.nome = i.value;
          salvar(c);
        })
      );
      $$('[data-desc]', container).forEach((i) =>
        i.addEventListener('input', () => {
          const c = pastas.find((x) => x.id === i.dataset.desc);
          c.dados.descricao = i.value;
          salvar(c);
        })
      );

      $$('[data-excluir]', container).forEach((b) =>
        b.addEventListener('click', async () => {
          const c = pastas.find((x) => x.id === b.dataset.excluir);
          if (!confirm(`Excluir a campanha "${c.dados.nome || 'sem nome'}"? Os jogadores não são apagados, só saem da pasta.`)) return;
          const { error } = await App.sb.from('campanhas').delete().eq('id', c.id);
          if (error) return U.aviso(App.traduzirErro(error), 'erro');
          pastas = pastas.filter((x) => x.id !== c.id);
          desenhar();
        })
      );

      $('[data-nova]', container)?.addEventListener('click', async () => {
        const dados = campanhaPadrao();
        dados.nome = `Campanha ${pastas.length + 1}`;
        const { data, error } = await App.sb.from('campanhas').insert({ dados }).select().single();
        if (error) return U.aviso(App.traduzirErro(error), 'erro');
        pastas.push({ ...data, dados: U.mesclar(campanhaPadrao(), data.dados) });
        desenhar();
        const campo = $(`[data-nome="${data.id}"]`, container);
        campo?.focus();
        campo?.select();
      });
    };

    desenhar();
  };

  const ameacaPadrao = () => ({
    nome: '',
    nivel: 1,
    tamanho: 'medio',
    arquetipos: [],
    imagem: '',
    descricao: '',
    comportamento: '',
    atributos: { carne: 0, forca: 0, prontidao: 0, determinacao: 0, mente: 0 },
    aspectosBonus: { coragem: 0, dor: 0, folego: 0, protecao: 0, velocidade: 0 },
    limiteBase: 'carne',
    limiteExtra: 0,
    regioes: 4,
    intrinsecas: 1,
    conhecimentos: [],
    ataque: '',
    habilidades: [],
    peAtual: 0,
    anotacoes: ''
  });

  const ameacas = async (container) => {
    await gerenciador(container, {
      tabela: 'ameacas',
      novo: 'Nova ameaça',
      vazio: 'Nenhuma ameaça criada.',
      tituloVazio: 'Nenhuma ameaça aberta',
      textoVazio: 'Clique em "Nova ameaça" para criar um inimigo com os cálculos automáticos do livro.',
      padrao: ameacaPadrao,
      nome: (d) => d.nome || 'Ameaça sem nome',
      aoDuplicar: (d) => {
        d.nome = (d.nome || 'Ameaça') + ' (cópia)';
        d.peAtual = 0;
      },
      itemLista: (d) => {
        const c = R.calcularAmeaca(d);
        return `<span class="registro-titulo">${esc(d.nome || 'Ameaça sem nome')}</span>
          <span class="registro-sub">Nível ${c.nivel} · ${esc(R.tamanhos.find((t) => t.id === d.tamanho)?.nome || '')} · ${c.pe}/${c.lme} PE${c.derrotada ? ' · <b>derrotada</b>' : ''}</span>`;
      },
      editor: (alvo, d, mudou) => {
        alvo.innerHTML = `
          <div class="ameaca-topo">
            <section class="painel retrato-painel">
              <div class="retrato" data-retrato></div>
              <div class="retrato-acoes">
                <label class="botao botao-secundario pequeno">Enviar foto<input type="file" accept="image/*" data-upload hidden></label>
                <button type="button" class="botao botao-fantasma pequeno" data-remover-img>Remover</button>
              </div>
            </section>
            <section class="painel">
              <div class="grade-campos">
                <label class="campo largo destaque"><span>Nome da ameaça</span><input type="text" data-k="nome" placeholder="Ex.: Carcaça do Pântano"></label>
                <label class="campo"><span>Grau de Ameaça (nível)</span><select data-k="nivel" data-num>${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}">Grau ${n}</option>`).join('')}</select></label>
                <label class="campo"><span>Tamanho</span><select data-k="tamanho">${opcoes(R.tamanhos.map((t) => ({ id: t.id, nome: `${t.nome} — ${t.desc}` })), d.tamanho)}</select></label>
                <label class="campo largo"><span>Descrição</span><textarea data-k="descricao" rows="3" placeholder="Aparência e como ela se encaixa no cenário"></textarea></label>
              </div>
            </section>
          </div>

          <section class="painel">
            <header class="painel-topo"><h3>Arquétipos</h3><span class="selo" data-arq-qtd></span></header>
            <p class="dica">Escolha até 2. Cada arquétipo dá uma Habilidade Única (★) que conta no limite de habilidades.</p>
            <div class="arquetipos">
              ${R.arquetipos
                .map(
                  (a) => `<label class="arquetipo" title="${esc(a.desc)}"><input type="checkbox" value="${a.id}" data-arq><span class="arq-nome">${esc(a.nome)}</span><span class="arq-desc">${esc(a.desc)}</span></label>`
                )
                .join('')}
            </div>
            <div data-arq-habs></div>
          </section>

          <div class="colunas-ficha">
            <section class="painel">
              <header class="painel-topo"><h3>Atributos</h3></header>
              <div class="atributos compacto">
                ${R.atributos
                  .map(
                    (a) => `<label class="atributo"><span class="atributo-nome">${esc(a.nome)}</span><input type="number" min="0" data-k="atributos.${a.id}"></label>`
                  )
                  .join('')}
              </div>
              <h4 class="subtitulo">Aspectos</h4>
              <div class="aspectos compacto">
                ${R.aspectos
                  .map(
                    (a) => `<div class="aspecto"><div class="aspecto-circulo"><span data-asp="${a.id}"></span></div><span class="aspecto-nome">${esc(a.nome)}</span><label class="mini"><span>bônus</span><input type="number" data-k="aspectosBonus.${a.id}"></label></div>`
                  )
                  .join('')}
              </div>
            </section>

            <section class="painel">
              <header class="painel-topo"><h3>Estresse e Regiões</h3></header>
              <div class="grade-campos">
                <label class="campo"><span>LME soma</span><select data-k="limiteBase"><option value="carne">Carne</option><option value="determinacao">Determinação</option></select></label>
                <label class="campo"><span>LME extra</span><input type="number" data-k="limiteExtra"></label>
                <label class="campo"><span>Total de regiões</span><input type="number" min="1" data-k="regioes"></label>
                <label class="campo"><span>Regiões intrínsecas</span><input type="number" min="1" data-k="intrinsecas"></label>
              </div>
              <div class="calculos" data-calculos></div>
            </section>
          </div>

          <section class="painel rastreador">
            <header class="painel-topo"><h3>Rastreador de Combate</h3><span class="selo" data-estado-ameaca></span></header>
            <div class="rastreador-linha">
              <div class="stepper grande-step">
                <button type="button" class="passo" data-pe="-5">−5</button>
                <button type="button" class="passo" data-pe="-1">−1</button>
                <input type="number" min="0" data-k="peAtual" aria-label="PE acumulado">
                <button type="button" class="passo" data-pe="1">+1</button>
                <button type="button" class="passo" data-pe="5">+5</button>
              </div>
              <div class="rastreador-info">
                <div class="barra grande"><div class="barra-preenchida" data-barra-ameaca></div></div>
                <div class="regioes-pontos" data-regioes-pontos></div>
              </div>
              <button type="button" class="botao botao-fantasma pequeno" data-zerar>Zerar PE</button>
              <button type="button" class="botao botao-rolar pequeno" data-atacar>⚔︎ Atacar com todas as regiões</button>
            </div>
          </section>

          <section class="painel">
            <header class="painel-topo"><h3>Conhecimentos Especializados</h3></header>
            <div class="chips">${R.conhecimentos.map((k) => `<label class="chip"><input type="checkbox" value="${k.id}" data-conh><span>${esc(k.nome)}</span></label>`).join('')}</div>
          </section>

          <section class="painel">
            <header class="painel-topo"><h3>Ataque e Habilidades</h3><span class="selo" data-hab-qtd></span></header>
            <div class="grade-campos">
              <label class="campo largo"><span>Ataque padrão</span><input type="text" data-k="ataque" placeholder="Ex.: Garras — alcance 1, dano 2d4"></label>
            </div>
            <p class="dica" data-dano-sugerido></p>
            <div data-lista="habilidades"></div>
          </section>

          <section class="painel">
            <header class="painel-topo"><h3>Comportamento e Anotações</h3></header>
            <div class="grade-campos">
              <label class="campo"><span>Como age em combate</span><textarea data-k="comportamento" rows="4"></textarea></label>
              <label class="campo"><span>Anotações</span><textarea data-k="anotacoes" rows="4"></textarea></label>
            </div>
          </section>`;

        const desenharRetrato = () => {
          $('[data-retrato]', alvo).innerHTML = d.imagem ? `<img src="${esc(d.imagem)}" alt="">` : '<span class="retrato-vazio">Foto</span>';
          $('[data-remover-img]', alvo).hidden = !d.imagem;
        };

        const atualizar = () => {
          const c = R.calcularAmeaca(d);
          R.aspectos.forEach((a) => ($(`[data-asp="${a.id}"]`, alvo).textContent = R.aspectoBase(d.atributos, a.id) + (Number(d.aspectosBonus?.[a.id]) || 0)));
          const avisos = [];
          if ((Number(d.regioes) || 0) > c.maxRegioes) avisos.push(`Máximo de ${c.maxRegioes} regiões neste nível.`);
          if ((Number(d.intrinsecas) || 0) > c.maxIntrinsecas) avisos.push(`Máximo de ${c.maxIntrinsecas} intrínseca(s) neste nível.`);
          $('[data-calculos]', alvo).innerHTML = `
            <div class="calc"><span>LME</span><b>${c.lme}</b><small>${c.nivel}×10 + ${d.limiteBase === 'determinacao' ? 'Det' : 'Car'}${Number(d.limiteExtra) ? ' + extra' : ''}</small></div>
            <div class="calc"><span>Limiar</span><b>${c.limiar}</b><small>LME ÷ ${c.regioesTotal} regiões</small></div>
            <div class="calc"><span>Regiões</span><b>${c.regioesTotal}</b><small>máx. ${c.maxRegioes}</small></div>
            <div class="calc"><span>Intrínsecas</span><b>${c.intrinsecas}</b><small>máx. ${c.maxIntrinsecas}</small></div>
            ${avisos.length ? `<p class="texto-alerta largo">${avisos.join(' ')}</p>` : ''}`;
          const usadas = d.habilidades.length + d.arquetipos.length;
          const selHab = $('[data-hab-qtd]', alvo);
          selHab.textContent = `${usadas} de ${c.maxHabilidades} habilidades`;
          selHab.dataset.alerta = usadas > c.maxHabilidades ? 'sim' : '';
          const arq = $('[data-arq-qtd]', alvo);
          arq.textContent = `${d.arquetipos.length} de 2`;
          arq.dataset.alerta = d.arquetipos.length > 2 ? 'sim' : '';
          $$('[data-arq]', alvo).forEach((chk) => {
            chk.disabled = !chk.checked && d.arquetipos.length >= 2;
            chk.closest('.arquetipo').classList.toggle('ativa', chk.checked);
          });
          $('[data-arq-habs]', alvo).innerHTML = d.arquetipos.length
            ? d.arquetipos.map((id) => `<p class="pre habilidade-arquetipo">${esc(R.arquetipos.find((a) => a.id === id)?.hab || '')}</p>`).join('')
            : '';
          const dm = R.danoMedio[c.nivel];
          $('[data-dano-sugerido]', alvo).innerHTML = `Dano médio sugerido para o Grau ${c.nivel}: ataque <b>${esc(dm.ataque)}</b>, habilidade <b>${esc(dm.habilidade)}</b>.`;
          const pct = Math.min(100, (c.pe / c.lme) * 100);
          $('[data-barra-ameaca]', alvo).style.width = pct + '%';
          $('[data-regioes-pontos]', alvo).innerHTML =
            Array.from({ length: c.regioesTotal }, (_, i) => {
              const intr = i >= c.regioesTotal - c.intrinsecas;
              const perdida = i < c.perdidas;
              return `<span class="ponto-regiao ${intr ? 'intrinseca' : ''} ${perdida ? 'perdida' : ''}" title="${intr ? 'Intrínseca' : perdida ? 'Perdida' : 'Ativa'}"></span>`;
            }).join('') + `<span class="dica">${c.restantes} região(ões) restantes · próxima perda em ${c.restantes > c.intrinsecas ? (c.perdidas + 1) * c.limiar : '—'} PE</span>`;
          const est = $('[data-estado-ameaca]', alvo);
          est.textContent = c.derrotada ? 'Derrotada' : `${c.pe} / ${c.lme} PE`;
          est.dataset.alerta = c.derrotada ? 'sim' : '';
        };

        U.vincular(alvo, d, () => {
          atualizar();
          mudou();
        });

        $$('[data-arq]', alvo).forEach((chk) => {
          chk.checked = d.arquetipos.includes(chk.value);
          chk.addEventListener('change', () => {
            const s = new Set(d.arquetipos);
            chk.checked ? s.add(chk.value) : s.delete(chk.value);
            d.arquetipos = Array.from(s);
            atualizar();
            mudou();
          });
        });

        $$('[data-conh]', alvo).forEach((chk) => {
          chk.checked = d.conhecimentos.includes(chk.value);
          chk.addEventListener('change', () => {
            const s = new Set(d.conhecimentos);
            chk.checked ? s.add(chk.value) : s.delete(chk.value);
            d.conhecimentos = Array.from(s);
            mudou();
          });
        });

        const peInput = $('[data-k="peAtual"]', alvo);
        $$('[data-pe]', alvo).forEach((b) =>
          b.addEventListener('click', () => {
            d.peAtual = Math.max(0, (Number(d.peAtual) || 0) + Number(b.dataset.pe));
            peInput.value = d.peAtual;
            atualizar();
            mudou();
          })
        );
        $('[data-zerar]', alvo).addEventListener('click', () => {
          d.peAtual = 0;
          peInput.value = 0;
          atualizar();
          mudou();
        });

        $('[data-atacar]', alvo).addEventListener('click', () => {
          const c = R.calcularAmeaca(d);
          location.hash = '#/dados';
          setTimeout(() => {
            const q = $('#cb-qtd');
            if (q) q.value = c.restantes;
            U.aviso(`${d.nome || 'A ameaça'} ataca com ${c.restantes} regiões. Informe a Proteção do alvo e role!`);
          }, 300);
        });

        U.lista(
          $('[data-lista="habilidades"]', alvo),
          d.habilidades,
          {
            adicionar: 'Adicionar habilidade',
            vazio: 'Nenhuma habilidade além das dos arquétipos.',
            campos: [
              { k: 'nome', label: 'Nome' },
              { k: 'custo', label: 'Custo', dica: '2PA, Efeito Passivo…' },
              { k: 'descricao', label: 'Efeito', tipo: 'textarea', largo: true, linhas: 2 }
            ]
          },
          () => {
            atualizar();
            mudou();
          }
        );

        $('[data-upload]', alvo).addEventListener('change', async (e) => {
          const arquivo = e.target.files[0];
          if (!arquivo) return;
          try {
            U.aviso('Enviando imagem…');
            d.imagem = await U.enviarImagem(arquivo, 'ameaca');
            desenharRetrato();
            mudou();
          } catch (erro) {
            U.aviso(App.traduzirErro(erro), 'erro');
          }
          e.target.value = '';
        });
        $('[data-remover-img]', alvo).addEventListener('click', () => {
          d.imagem = '';
          desenharRetrato();
          mudou();
        });

        desenharRetrato();
        atualizar();
      }
    });
  };

  return { jogadores, campanhas, sessoes, ameacas };
})();
