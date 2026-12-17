window.Acoes = (() => {
  const { esc, $, $$, opcoes } = U;
  const R = Regras;

  let alvos = [];
  let alvosUid = null;
  const ouvintes = new Set();

  const chave = (k) => `oblivio-${k}-${App.usuario.id}`;

  const lerLocal = (k, padrao) => {
    try {
      const v = JSON.parse(localStorage.getItem(chave(k)));
      return v == null ? padrao : v;
    } catch (e) {
      return padrao;
    }
  };

  const gravarLocal = (k, v) => {
    try {
      localStorage.setItem(chave(k), JSON.stringify(v));
    } catch (e) {}
  };

  const carregar = () => {
    if (alvosUid === App.usuario.id) return;
    alvosUid = App.usuario.id;
    alvos = lerLocal('alvos', []);
  };

  const padraoCombate = () => ({ pa: R.PA_POR_TURNO, usadas: [], prot: -1, ajuda: 0 });

  const T = () => {
    const d = App.ficha.dados;
    if (!d.combate || typeof d.combate.pa !== 'number') d.combate = padraoCombate();
    return d.combate;
  };

  const salvarTurno = () => {
    App.fichaMudou();
    ouvintes.forEach((f) => f());
  };
  const salvarAlvos = () => gravarLocal('alvos', alvos);

  const notificar = () => ouvintes.forEach((f) => f());

  const ouvir = (f) => {
    ouvintes.add(f);
    return () => ouvintes.delete(f);
  };

  const fichaDados = () => (App.ehMestre() ? null : App.ficha?.dados);

  const protecaoTotal = () => {
    const d = fichaDados();
    return d ? Ficha.calcular(d).aspectos.protecao.total : 0;
  };

  const tentar = (id, custo) => {
    if (App.ehMestre()) return { ok: true };
    const a = R.acoes.find((x) => x.id === id);
    const nome = a ? a.nome : id;
    if (T().usadas.includes(id)) return { ok: false, msg: `Você já fez “${nome}” neste turno. Nenhuma ação pode ser repetida.` };
    if (custo > T().pa) return { ok: false, msg: `PA insuficiente: “${nome}” custa ${custo} e você tem ${T().pa}.` };
    T().pa -= custo;
    T().usadas.push(id);
    salvarTurno();
    return { ok: true };
  };

  const novoTurno = () => {
    Object.assign(T(), padraoCombate());
    salvarTurno();
  };

  const estadoTurno = () => T();

  const aplicarPE = (regiaoId, qtd) => {
    const d = fichaDados();
    if (!d) return 0;
    const r = d.regioes[regiaoId];
    const max = Number(r.max) || 0;
    const antes = Number(r.pe) || 0;
    const depois = Math.min(max, antes + qtd);
    r.pe = depois;
    App.fichaMudou();
    if (depois >= max && max > 0) U.aviso(`${R.regioes.find((x) => x.id === regiaoId).nome} chegou ao máximo de PE e não pode mais ser arriscada.`, 'info');
    return depois - antes;
  };

  const regioesLivres = () => {
    const d = fichaDados();
    if (!d) return [];
    return Ficha.calcular(d).disponiveis;
  };

  const pedirPE = (qtd, motivo) => {
    const d = fichaDados();
    if (!d || !qtd) return;
    const livres = regioesLivres();
    if (!livres.length) return U.aviso('Todas as suas regiões estão no máximo de PE.', 'erro');
    U.modal(`${motivo}: sofrer ${qtd} PE`, `
      <p>Escolha a região do corpo que recebe <b>${qtd} PE</b>. Regiões que chegam ao máximo não podem mais ser arriscadas.</p>
      <label class="campo"><span>Região</span><select id="pe-regiao">${livres
        .map((r) => `<option value="${r.id}">${esc(r.nome)} (${d.regioes[r.id].pe}/${d.regioes[r.id].max})</option>`)
        .join('')}</select></label>
      <div class="modal-acoes"><button type="button" class="botao" id="pe-ok">Aplicar na ficha</button><button type="button" class="botao botao-fantasma" id="pe-nao">Agora não</button></div>`, (m, fechar) => {
      $('#pe-ok', m).addEventListener('click', () => {
        const aplicado = aplicarPE($('#pe-regiao', m).value, qtd);
        U.aviso(`${aplicado} PE aplicado${aplicado === 1 ? '' : 's'} na ficha.`, 'sucesso');
        fechar();
      });
      $('#pe-nao', m).addEventListener('click', fechar);
    });
  };

  const classeCss = (id) => Dados.classeResultado(id);

  const render = async (container) => {
    carregar();
    const mestre = App.ehMestre();
    const ficha = fichaDados();
    const calc = ficha ? Ficha.calcular(ficha) : null;

    let selId = null;
    let opcaoId = null;
    let varianteId = null;
    let alvoSel = alvos[0]?.id || null;
    let ataque = null;
    let complexo = null;
    let params = { dif: 'normal', esp: false, bonus: 0 };
    let ameacas = [];

    if (mestre) {
      const { data } = await App.sb.from('ameacas').select('id,dados');
      ameacas = data || [];
    }

    container.innerHTML = `
      <div class="combate-layout">
        <div class="combate-col">
          ${
            mestre
              ? `<section class="painel" id="cb-jogadores"><header class="painel-topo"><h3>Turnos dos jogadores</h3></header><p class="vazio">Carregando…</p></section>
                 <p class="dica">As ações das Ameaças não gastam PA aqui. Escolha uma ação, use o painel de Alvos para controlar a Proteção e role normalmente.</p>`
              : `<section class="painel turno" id="cb-turno"></section>`
          }
          <section class="painel">
            <header class="painel-topo"><h3>Ações</h3><span class="dica" id="cb-pa-aviso"></span></header>
            <div class="acoes-cartoes" id="cb-acoes"></div>
          </section>
          <section class="painel" id="cb-detalhe"></section>
        </div>
        <div class="combate-col">
          <section class="painel" id="cb-alvos"></section>
          <section class="painel" id="cb-resultado" hidden></section>
          <section class="painel">
            <header class="painel-topo"><h3>Resumo do combate</h3></header>
            <ol class="passos compacto">
              <li>Escolha quantas regiões arriscar.</li>
              <li>Role uma quantia de d20s igual a essa quantia.</li>
              <li>Reduza a Proteção inimiga: 1 para sucessos, 2 para extremos.</li>
              <li>A persona recebe PE a cada falha (regular 1, extrema 2).</li>
              <li>Proteção zerada: o alvo fica exposto e o dano é rolado.</li>
              <li>A Proteção se recupera totalmente no começo do turno do indivíduo.</li>
            </ol>
            <p class="dica">Dano = valor da arma + Aspecto Dor. Uma região com PE no máximo não pode mais ser arriscada. Forçar um teste: +1d4 no resultado, custando 2 PE (especializado) ou 4 PE (não especializado).</p>
          </section>
        </div>
      </div>`;

    const cAcoes = $('#cb-acoes', container);
    const cDetalhe = $('#cb-detalhe', container);
    const cAlvos = $('#cb-alvos', container);
    const cRes = $('#cb-resultado', container);

    const acaoAtual = () => R.acoes.find((a) => a.id === selId);
    const opcaoAtual = () => {
      const a = acaoAtual();
      return a?.opcoes?.find((o) => o.id === opcaoId) || a?.opcoes?.[0] || null;
    };
    const custoAtual = () => {
      const a = acaoAtual();
      const o = opcaoAtual();
      return o ? o.pa : a.pa;
    };
    const testeAtual = () => {
      const a = acaoAtual();
      const o = opcaoAtual();
      return o && 'teste' in o ? o.teste : a.teste;
    };
    const conhAtual = () => {
      const t = testeAtual();
      if (!t || t.tipo !== 'conhecimento') return null;
      if (t.variantes) return (t.variantes.find((v) => v.id === varianteId) || t.variantes[0]).conh;
      return t.conh;
    };

    const padroesParams = () => {
      const c = conhAtual();
      params.esp = !!(c && ficha?.conhecimentos?.[c]?.esp);
      params.bonus = c && ficha ? Number(ficha.conhecimentos?.[c]?.bonus) || 0 : 0;
    };

    const desenharTurno = () => {
      const box = $('#cb-turno', container);
      if (!box) return;
      const total = protecaoTotal();
      const atual = T().prot < 0 ? total : T().prot;
      box.innerHTML = `
        <header class="painel-topo"><h3>Meu turno</h3><button type="button" class="botao botao-secundario pequeno" id="cb-novo-turno">↻ Novo turno</button></header>
        <div class="pa-linha">
          <div class="pa-pips" aria-label="${T().pa} de ${R.PA_POR_TURNO} PA">${Array.from({ length: R.PA_POR_TURNO }, (_, i) => `<i class="${i < T().pa ? 'cheio' : ''}"></i>`).join('')}</div>
          <b>${T().pa}/${R.PA_POR_TURNO} PA</b>
        </div>
        <div class="grade-campos">
          <div class="campo"><span>Minha Proteção</span>
            <div class="stepper"><button type="button" class="passo" data-prot="-1" aria-label="Diminuir">−</button><b class="${atual === 0 ? 'exposto' : ''}">${atual}/${total}</b><button type="button" class="passo" data-prot="1" aria-label="Aumentar">+</button><button type="button" class="botao botao-fantasma pequeno" data-prot="reset">Restaurar</button></div>
            ${atual === 0 ? '<span class="aviso-exposto">Exposta: pode ser ferida sem teste.</span>' : ''}
          </div>
          <label class="campo"><span>Ajuda recebida (+1 cada)</span><input type="number" min="0" max="9" id="cb-ajuda" value="${T().ajuda || 0}"></label>
        </div>
        ${T().usadas.length ? `<p class="dica">Já feitas neste turno: ${T().usadas.map((id) => esc(R.acoes.find((a) => a.id === id)?.nome || id)).join(', ')}.</p>` : ''}`;
      $('#cb-novo-turno', box).addEventListener('click', () => {
        novoTurno();
        U.aviso('Novo turno: PA e Proteção restaurados.', 'sucesso');
      });
      $$('[data-prot]', box).forEach((b) =>
        b.addEventListener('click', () => {
          const v = b.dataset.prot;
          if (v === 'reset') T().prot = -1;
          else T().prot = Math.min(total, Math.max(0, atual + Number(v)));
          salvarTurno();
        })
      );
      $('#cb-ajuda', box).addEventListener('change', (e) => {
        T().ajuda = Math.max(0, Number(e.target.value) || 0);
        App.fichaMudou();
        if (ataque) desenharCombate();
      });
    };

    const desenharAcoes = () => {
      cAcoes.innerHTML = R.acoes
        .map((a) => {
          const usada = !mestre && T().usadas.includes(a.id);
          const menor = Array.isArray(a.opcoes) ? Math.min(...a.opcoes.map((o) => o.pa)) : a.pa;
          const cara = !mestre && !usada && menor > T().pa;
          const faixa = a.opcoes && a.opcoes.length > 1 && a.id === 'escapar' ? '2–5' : a.id === 'conjunto' ? '2 / 4' : a.pa;
          return `<button type="button" class="acao-cartao ${selId === a.id ? 'sel' : ''} ${usada ? 'usada' : ''} ${cara ? 'cara' : ''}" data-ac="${a.id}">
            <span class="ac-icone">${a.icone}</span>
            <span class="ac-nome">${esc(a.nome)}</span>
            <span class="ac-custo">${faixa} PA</span>
            ${a.foraTurno ? '<span class="ac-selo">fora de turno</span>' : ''}
            ${usada ? '<span class="ac-selo feita">feita</span>' : ''}
            <span class="ac-resumo">${esc(a.resumo)}</span>
          </button>`;
        })
        .join('');
      $('#cb-pa-aviso', container).textContent = mestre ? '' : `${T().pa} PA disponíveis`;
    };

    const desenharDetalhe = () => {
      const a = acaoAtual();
      if (!a) {
        cDetalhe.innerHTML = '<div class="vazio-detalhe"><span>⚔︎</span><p>Escolha uma ação acima para ver as regras e usá-la.</p></div>';
        return;
      }
      const t = testeAtual();
      const conh = conhAtual();
      const conhNome = conh ? R.conhecimentos.find((c) => c.id === conh).nome : null;
      cDetalhe.innerHTML = `
        <header class="painel-topo"><h3>${a.icone} ${esc(a.nome)}</h3><span class="selo-custo">${custoAtual()} PA</span></header>
        <p>${esc(a.desc)}</p>
        ${a.restrito ? `<p class="dica">${esc(a.restrito)}</p>` : ''}
        ${a.foraTurno ? '<p class="dica">Pode ser usada fora do seu turno.</p>' : ''}
        ${a.opcoes ? `<div class="seletor-opcoes" id="cb-opcoes">${a.opcoes.map((o) => `<button type="button" class="opcao ${opcaoAtual()?.id === o.id ? 'ativa' : ''}" data-op="${o.id}">${esc(o.nome)}</button>`).join('')}</div>` : ''}
        ${t?.variantes ? `<div class="seletor-opcoes" id="cb-variantes">${t.variantes.map((v, i) => `<button type="button" class="opcao ${(varianteId || t.variantes[0].id) === v.id ? 'ativa' : ''}" data-va="${v.id}">${esc(v.nome)}</button>`).join('')}</div>` : ''}
        ${
          t && t.tipo === 'conhecimento'
            ? `<div class="grade-campos">
                <label class="campo"><span>Dificuldade (${esc(conhNome)})</span><select id="cb-dif">${opcoes(R.dificuldades, params.dif)}</select></label>
                <label class="campo check"><input type="checkbox" id="cb-esp" ${params.esp ? 'checked' : ''}><span>Especializado (+2)</span></label>
                <label class="campo"><span>Bônus extra</span><input type="number" id="cb-bonus" value="${params.bonus}"></label>
              </div>`
            : ''
        }
        ${t && t.tipo === 'complexo' ? '<p class="dica">Este é um teste complexo: depois de gastar os PA, role os testes de Conhecimento no painel ao lado até atingir a meta de sucessos.</p>' : ''}
        <div class="linha-botoes"><button type="button" class="botao botao-rolar" id="cb-usar">${t?.tipo === 'combate' ? '⚔︎ Preparar ataque' : t && t.tipo === 'conhecimento' ? '⚄ Usar e rolar' : 'Usar ação'}${mestre ? '' : ` (−${custoAtual()} PA)`}</button></div>`;
      $$('[data-op]', cDetalhe).forEach((b) =>
        b.addEventListener('click', () => {
          opcaoId = b.dataset.op;
          padroesParams();
          desenharDetalhe();
        })
      );
      $$('[data-va]', cDetalhe).forEach((b) =>
        b.addEventListener('click', () => {
          varianteId = b.dataset.va;
          padroesParams();
          desenharDetalhe();
        })
      );
      $('#cb-dif', cDetalhe)?.addEventListener('change', (e) => (params.dif = e.target.value));
      $('#cb-esp', cDetalhe)?.addEventListener('change', (e) => (params.esp = e.target.checked));
      $('#cb-bonus', cDetalhe)?.addEventListener('input', (e) => (params.bonus = Number(e.target.value) || 0));
      $('#cb-usar', cDetalhe).addEventListener('click', usarAcao);
    };

    const selecionarAcao = (id) => {
      selId = id;
      opcaoId = null;
      varianteId = null;
      padroesParams();
      desenharAcoes();
      desenharDetalhe();
      cDetalhe.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    cAcoes.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ac]');
      if (b) selecionarAcao(b.dataset.ac);
    });

    const aoMudarTurno = () => {
      desenharTurno();
      desenharAcoes();
    };

    const usarAcao = () => {
      const a = acaoAtual();
      const custo = custoAtual();
      const g = tentar(a.id, custo);
      if (!g.ok) return U.aviso(g.msg, 'erro');
      const t = testeAtual();
      const ajuda = mestre ? 0 : T().ajuda || 0;
      if (t && t.tipo === 'conhecimento') {
        const conh = conhAtual();
        Dados.testeConhecimento({
          nome: R.conhecimentos.find((c) => c.id === conh).nome,
          especializado: params.esp,
          bonus: params.bonus + ajuda,
          dificuldade: params.dif
        });
        if (a.efeito === 'analisado') {
          mostrarNota('Se o teste de Duelo teve sucesso, marque <b>Analisado</b> no alvo. Na próxima rolagem de combate contra ele, 1 falha regular vira sucesso regular.');
        }
      } else if (t && t.tipo === 'combate') {
        abrirCombate(a);
      } else if (t && t.tipo === 'complexo') {
        abrirComplexo(opcaoAtual()?.id === 'dobro');
      } else {
        mostrarNota(`<b>${esc(a.nome)}</b> registrada${mestre ? '' : ` (−${custo} PA)`}. ${esc(a.desc)}`);
      }
    };

    const mostrarNota = (html) => {
      cRes.hidden = false;
      cRes.innerHTML = `<header class="painel-topo"><h3>Resultado</h3></header><p>${html}</p>`;
      cRes.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    const abrirComplexo = (dobro) => {
      complexo = { meta: 3, acumulado: 0, dobro, conh: 'esforco', rodadas: 0 };
      desenharComplexo();
    };

    const desenharComplexo = () => {
      const c = complexo;
      cRes.hidden = false;
      const pct = Math.min(100, Math.round((c.acumulado / Math.max(1, c.meta)) * 100));
      cRes.innerHTML = `
        <header class="painel-topo"><h3>↯ Teste complexo</h3></header>
        <p class="dica">Acumule sucessos até a meta definida por Quem Narra.${c.dobro ? ' Com 5 PA, cada sucesso conta em dobro.' : ''}</p>
        <div class="grade-campos">
          <label class="campo"><span>Meta de sucessos</span><input type="number" min="1" max="20" id="cx-meta" value="${c.meta}"></label>
          <label class="campo"><span>Conhecimento do teste</span><select id="cx-conh">${opcoes(R.conhecimentos, c.conh)}</select></label>
        </div>
        <div class="barra-progresso"><i style="width:${pct}%"></i><span>${c.acumulado}/${c.meta}</span></div>
        <div id="cx-saida" class="dados-resultado"></div>
        <div class="linha-botoes"><button type="button" class="botao botao-rolar" id="cx-rolar" ${c.acumulado >= c.meta ? 'disabled' : ''}>⚄ Rolar teste</button><button type="button" class="botao botao-fantasma" id="cx-zerar">Zerar</button></div>
        ${c.acumulado >= c.meta ? '<p class="alerta-dano">Meta atingida: a fuga deu certo!</p>' : ''}`;
      $('#cx-meta', cRes).addEventListener('change', (e) => {
        c.meta = Math.max(1, Number(e.target.value) || 1);
        desenharComplexo();
      });
      $('#cx-conh', cRes).addEventListener('change', (e) => (c.conh = e.target.value));
      $('#cx-zerar', cRes).addEventListener('click', () => {
        c.acumulado = 0;
        desenharComplexo();
      });
      $('#cx-rolar', cRes).addEventListener('click', () => {
        const id = $('#cx-conh', cRes).value;
        c.conh = id;
        const r = Dados.rolarConhecimento({
          nome: R.conhecimentos.find((x) => x.id === id).nome,
          especializado: !!ficha?.conhecimentos?.[id]?.esp,
          bonus: (Number(ficha?.conhecimentos?.[id]?.bonus) || 0) + (mestre ? 0 : T().ajuda || 0),
          dificuldade: 'normal'
        });
        Dados.salvarConhecimento(r);
        if (r.classe.sucesso) c.acumulado += c.dobro ? 2 : 1;
        desenharComplexo();
        $('#cx-saida', cRes).innerHTML = Dados.cartaoConhecimento(r);
      });
    };

    const desenharAlvos = () => {
      if (!alvos.find((a) => a.id === alvoSel)) alvoSel = alvos[0]?.id || null;
      cAlvos.innerHTML = `
        <header class="painel-topo"><h3>Alvos e Proteção</h3>${alvos.length ? '<button type="button" class="botao botao-fantasma pequeno" id="al-restaurar-todos">↻ Restaurar todos</button>' : ''}</header>
        <div class="alvos-lista">
          ${
            alvos.length
              ? alvos
                  .map((al) => {
                    const exposto = al.atual === 0;
                    const pct = al.max ? Math.round((al.atual / al.max) * 100) : 0;
                    return `<div class="alvo ${alvoSel === al.id ? 'sel' : ''} ${exposto ? 'exposto' : ''}" data-id="${al.id}">
                      <div class="alvo-topo"><b>${esc(al.nome)}</b>
                        ${al.analisado ? '<span class="etiqueta">Analisado</span>' : ''}${exposto ? '<span class="etiqueta perigo">Exposto</span>' : ''}
                        <button type="button" class="botao-icone perigo" data-al="remover" title="Remover">✕</button></div>
                      <div class="barra-protecao"><i style="width:${pct}%"></i><span>Proteção ${al.atual}/${al.max}</span></div>
                      <div class="alvo-botoes">
                        <button type="button" class="passo" data-al="menos" aria-label="Reduzir 1">−</button>
                        <button type="button" class="passo" data-al="mais" aria-label="Aumentar 1">+</button>
                        <button type="button" class="botao botao-fantasma pequeno" data-al="restaurar">Início do turno dele</button>
                        <button type="button" class="botao botao-fantasma pequeno" data-al="analisado">${al.analisado ? 'Tirar Analisado' : 'Analisado'}</button>
                        ${exposto ? '<button type="button" class="botao pequeno" data-al="dano">⚔︎ Dano automático</button>' : ''}
                      </div>
                    </div>`;
                  })
                  .join('')
              : '<p class="vazio">Nenhum alvo. Adicione um inimigo para acompanhar a Proteção dele.</p>'
          }
        </div>
        <form class="alvo-novo" id="al-form">
          <input type="text" id="al-nome" placeholder="Nome do alvo" maxlength="40" required>
          <input type="number" id="al-max" min="0" max="99" placeholder="Proteção" required>
          <button type="submit" class="botao pequeno">+ Adicionar</button>
        </form>
        ${
          mestre && ameacas.length
            ? `<label class="campo"><span>Ou adicionar uma Ameaça</span><select id="al-ameaca"><option value="">—</option>${ameacas.map((a) => `<option value="${a.id}">${esc(a.dados?.nome || 'Ameaça sem nome')}</option>`).join('')}</select></label>`
            : ''
        }
        <p class="dica">Os alvos ficam salvos só neste navegador.</p>`;

      $('#al-form', cAlvos).addEventListener('submit', (e) => {
        e.preventDefault();
        const max = Math.max(0, Number($('#al-max', cAlvos).value) || 0);
        const al = { id: `a${Date.now()}`, nome: $('#al-nome', cAlvos).value.trim(), max, atual: max, analisado: false };
        alvos.push(al);
        alvoSel = al.id;
        salvarAlvos();
        desenharAlvos();
        if (ataque) desenharCombate();
      });
      $('#al-ameaca', cAlvos)?.addEventListener('change', (e) => {
        const a = ameacas.find((x) => x.id === e.target.value);
        if (!a) return;
        const d = a.dados || {};
        const max = Math.max(0, R.aspectoBase(d.atributos || {}, 'protecao') + (Number(d.aspectosBonus?.protecao) || 0));
        const al = { id: `a${Date.now()}`, nome: d.nome || 'Ameaça', max, atual: max, analisado: false };
        alvos.push(al);
        alvoSel = al.id;
        salvarAlvos();
        desenharAlvos();
        if (ataque) desenharCombate();
      });
      $('#al-restaurar-todos', cAlvos)?.addEventListener('click', () => {
        alvos.forEach((a) => (a.atual = a.max));
        salvarAlvos();
        desenharAlvos();
      });
      $$('.alvo', cAlvos).forEach((el) => {
        const al = alvos.find((x) => x.id === el.dataset.id);
        el.addEventListener('click', (e) => {
          const b = e.target.closest('[data-al]');
          if (!b) {
            alvoSel = al.id;
            desenharAlvos();
            if (ataque) desenharCombate();
            return;
          }
          const a = b.dataset.al;
          if (a === 'remover') alvos = alvos.filter((x) => x !== al);
          else if (a === 'menos') al.atual = Math.max(0, al.atual - 1);
          else if (a === 'mais') al.atual = Math.min(al.max, al.atual + 1);
          else if (a === 'restaurar') al.atual = al.max;
          else if (a === 'analisado') al.analisado = !al.analisado;
          else if (a === 'dano') {
            alvoSel = al.id;
            salvarAlvos();
            return abrirDanoDireto(al);
          }
          salvarAlvos();
          desenharAlvos();
          if (ataque) desenharCombate();
        });
      });
    };

    const armasDisponiveis = () => (ficha?.sobre?.armas || []).filter((a) => a.nome || a.dano);

    const dorTotal = () => (calc ? calc.aspectos.dor.total : 0);

    const rolarDano = (expr, dorExtra, alvoNome) => {
      let r;
      const dor = dorTotal() + (Number(dorExtra) || 0);
      const completa = `${expr || '0'}${dor ? `+${dor}` : ''}`;
      try {
        r = Dados.rolarExpressao(completa);
      } catch (e) {
        U.aviso(`Dano inválido: ${e.message}`, 'erro');
        return null;
      }
      Dados.registrar(`Dano${alvoNome ? ` em ${alvoNome}` : ''}: ${completa}`, r.partes.map((p) => (p.valores.length ? `[${p.valores.join(', ')}]` : p.texto)).join(' '), r.total, { tipo: 'livre', partes: r.partes });
      return { r, dor, completa };
    };

    const abrirDanoDireto = (al) => {
      const armas = armasDisponiveis();
      cRes.hidden = false;
      cRes.innerHTML = `
        <header class="painel-topo"><h3>Dano em ${esc(al.nome)}</h3></header>
        <p class="dica">${esc(al.nome)} está exposto: não precisa de teste, o dano é rolado automaticamente.</p>
        ${armaCampos(armas)}
        <div id="dn-saida" class="dados-resultado"></div>
        <button type="button" class="botao botao-rolar" id="dn-rolar">⚔︎ Rolar dano</button>`;
      ligarArma(cRes);
      $('#dn-rolar', cRes).addEventListener('click', () => {
        const x = rolarDano($('#cb-dano-expr', cRes).value, $('#cb-dor-extra', cRes)?.value, al.nome);
        if (x) $('#dn-saida', cRes).innerHTML = cartaoDano(x);
      });
      $('#dn-rolar', cRes).click();
    };

    const armaCampos = (armas) => `
      <div class="grade-campos">
        <label class="campo"><span>Arma</span><select id="cb-arma"><option value="">Desarmado (só Dor)</option>${armas.map((a, i) => `<option value="${i}">${esc(a.nome || 'Arma sem nome')}${a.dano ? ` — ${esc(a.dano)}` : ''}</option>`).join('')}</select></label>
        <label class="campo"><span>Dano da arma</span><input type="text" id="cb-dano-expr" placeholder="Ex.: 2d6" value="${armas[0]?.dano ? esc(armas[0].dano) : ''}"></label>
        <label class="campo"><span>Dor ${mestre ? 'do atacante' : '(da ficha)'}</span><input type="number" id="cb-dor-extra" value="${mestre ? 0 : 0}" ${mestre ? '' : 'title="Soma extra à Dor da ficha (ex.: Dor de outras personas no ataque conjunto)"'}></label>
      </div>
      <p class="dica">${mestre ? 'Informe a Dor da Ameaça no campo ao lado.' : `Sua Dor: <b>${dorTotal()}</b> é somada ao dano da arma. O campo ao lado soma mais (ataque conjunto).`}</p>`;

    const ligarArma = (raiz) => {
      const armas = armasDisponiveis();
      const sel = $('#cb-arma', raiz);
      const expr = $('#cb-dano-expr', raiz);
      if (sel && armas.length) sel.value = '0';
      sel?.addEventListener('change', () => {
        expr.value = sel.value === '' ? '' : armas[Number(sel.value)].dano || '';
      });
    };

    const cartaoDano = (x) => `<div class="resultado r-livre"><div class="resultado-dado">${x.r.total}</div><div class="resultado-texto"><span class="resultado-titulo">Dano total</span><span class="resultado-conta">${esc(x.completa)} → ${x.r.partes.map((p) => (p.valores.length ? `${esc(p.texto)} [${p.valores.join(', ')}]` : esc(p.texto))).join(' ')}</span></div></div>`;

    let acaoCombate = null;
    const abrirCombate = (a) => {
      acaoCombate = a;
      ataque = {
        regs: [],
        qtd: 1,
        dif: 'normal',
        extra: 0,
        pessoas: a.id === 'conjunto' ? 2 : 0,
        res: null
      };
      if (ficha) ataque.regs = regioesLivres().slice(0, 1).map((r) => r.id);
      desenharCombate();
    };

    const bonusAtaque = () => (mestre ? 0 : T().ajuda || 0) + (acaoCombate?.id === 'conjunto' ? ataque.pessoas : 0) + (Number(ataque.extra) || 0);

    const desenharCombate = () => {
      cRes.hidden = false;
      const alvo = alvos.find((x) => x.id === alvoSel);
      const livres = ficha ? regioesLivres() : [];
      const armas = armasDisponiveis();
      cRes.innerHTML = `
        <header class="painel-topo"><h3>⚔︎ ${esc(acaoCombate.nome)}</h3></header>
        ${
          ficha
            ? `<div class="campo"><span>Regiões a arriscar (1 d20 por região)</span>
                <div class="regioes-risco">${R.regioes
                  .filter((r) => ficha.regioes[r.id]?.ativa)
                  .map((r) => {
                    const d = ficha.regioes[r.id];
                    const cheia = (Number(d.pe) || 0) >= (Number(d.max) || 0);
                    return `<label class="regiao-risco ${cheia ? 'cheia' : ''}"><input type="checkbox" data-reg="${r.id}" ${ataque.regs.includes(r.id) ? 'checked' : ''} ${cheia ? 'disabled' : ''}><span><b>${esc(r.nome)}</b><small>${d.pe || 0}/${d.max || 0} PE${cheia ? ' · cheia' : ''}</small></span></label>`;
                  })
                  .join('')}</div>
                ${!livres.length ? '<span class="aviso-exposto">Todas as suas regiões estão cheias: você não pode mais arriscar nenhuma.</span>' : ''}
              </div>`
            : `<label class="campo"><span>Quantidade de d20</span><input type="number" id="cb-qtd" min="1" max="30" value="${ataque.qtd}"></label>`
        }
        <div class="grade-campos">
          <label class="campo"><span>Dificuldade</span><select id="cb-dif2">${opcoes(R.dificuldades, ataque.dif)}</select></label>
          <label class="campo"><span>Bônus extra por dado</span><input type="number" id="cb-extra" value="${ataque.extra}"></label>
          ${acaoCombate.id === 'conjunto' ? `<label class="campo"><span>Personas envolvidas (+1 cada)</span><input type="number" id="cb-pessoas" min="1" max="9" value="${ataque.pessoas}"></label>` : ''}
          <label class="campo"><span>Alvo</span><select id="cb-alvo-sel"><option value="">— sem alvo —</option>${alvos.map((x) => `<option value="${x.id}" ${x.id === alvoSel ? 'selected' : ''}>${esc(x.nome)} (${x.atual}/${x.max})</option>`).join('')}</select></label>
        </div>
        ${armaCampos(armas)}
        <p class="dica">Bônus total por d20: <b>+${bonusAtaque()}</b>${alvo?.analisado ? ' · alvo <b>Analisado</b>: 1 falha regular pode virar sucesso regular.' : ''}</p>
        <button type="button" class="botao botao-rolar" id="cb-rolar" ${ficha && !ataque.regs.length ? 'disabled' : ''}>⚔︎ Rolar ${ficha ? ataque.regs.length || 0 : ataque.qtd}d20</button>
        <div id="cb-saida" class="combate-saida"></div>`;
      $$('[data-reg]', cRes).forEach((c) =>
        c.addEventListener('change', () => {
          ataque.regs = $$('[data-reg]:checked', cRes).map((x) => x.dataset.reg);
          const b = $('#cb-rolar', cRes);
          b.disabled = !ataque.regs.length;
          b.textContent = `⚔︎ Rolar ${ataque.regs.length}d20`;
        })
      );
      $('#cb-qtd', cRes)?.addEventListener('input', (e) => {
        ataque.qtd = Math.min(30, Math.max(1, Number(e.target.value) || 1));
        $('#cb-rolar', cRes).textContent = `⚔︎ Rolar ${ataque.qtd}d20`;
      });
      $('#cb-dif2', cRes).addEventListener('change', (e) => (ataque.dif = e.target.value));
      $('#cb-extra', cRes).addEventListener('change', (e) => {
        ataque.extra = Number(e.target.value) || 0;
        desenharCombate();
      });
      $('#cb-pessoas', cRes)?.addEventListener('change', (e) => {
        ataque.pessoas = Math.max(1, Number(e.target.value) || 1);
        desenharCombate();
      });
      $('#cb-alvo-sel', cRes).addEventListener('change', (e) => {
        alvoSel = e.target.value || null;
        desenharAlvos();
        desenharCombate();
      });
      ligarArma(cRes);
      $('#cb-rolar', cRes).addEventListener('click', rolarAtaque);
      if (ataque.res) desenharSaida();
    };

    const calcularRes = (res) => {
      res.reducao = res.dados.reduce((s, x) => s + (x.classe.sucesso ? x.classe.nivel : 0), 0);
      res.falhas = res.dados.filter((x) => !x.classe.sucesso).map((x) => x.classe.nivel);
    };

    const rolarAtaque = () => {
      const n = ficha ? ataque.regs.length : ataque.qtd;
      if (!n) return;
      const bonus = bonusAtaque();
      const dados = Array.from({ length: n }, () => {
        const dado = Dados.d(20);
        const total = dado + bonus;
        return { dado, total, classe: R.classificar(dado, total, ataque.dif) };
      });
      const res = { dados, bonus, regs: ataque.regs.slice(), alvoId: alvoSel, dano: null, atribuicoes: [], aplicado: false, convertido: false, alvoAntes: null, alvoDepois: null, expos: false };
      calcularRes(res);
      const alvo = alvos.find((x) => x.id === alvoSel);
      if (alvo) {
        res.alvoAntes = alvo.atual;
        alvo.atual = Math.max(0, alvo.atual - res.reducao);
        res.alvoDepois = alvo.atual;
        res.expos = res.alvoAntes > 0 && alvo.atual === 0;
        salvarAlvos();
        desenharAlvos();
      }
      if (ficha) {
        const livres = res.regs.map((id) => id);
        res.atribuicoes = res.falhas.map((nivel, i) => ({ nivel, regiao: livres[i % livres.length] }));
      }
      ataque.res = res;
      Dados.registrar(
        `${acaoCombate.nome} (${n}d20)`,
        `−${res.reducao} Proteção${mestre ? '' : ` · ${res.falhas.reduce((s, x) => s + x, 0)} PE sofrido`}${res.expos ? ' · Exposto!' : ''}`,
        res.dados.filter((x) => x.classe.sucesso).length,
        { tipo: 'combate', dados: res.dados.map((x) => x.dado), reducao: res.reducao, classe: res.reducao > 0 ? 'sucesso-regular' : 'falha-regular' }
      );
      if (res.expos) {
        const x = rolarDano($('#cb-dano-expr', cRes).value, $('#cb-dor-extra', cRes).value, alvo.nome);
        res.dano = x;
      }
      desenharSaida();
    };

    const desenharSaida = () => {
      const res = ataque.res;
      const alvo = alvos.find((x) => x.id === res.alvoId);
      const saida = $('#cb-saida', cRes);
      const podeConverter = alvo?.analisado && !res.convertido && res.dados.some((x) => x.classe.id === 'falha-regular');
      saida.innerHTML = `
        <div class="resultado-combate">
          <div class="dados-combate">${res.dados.map((x) => `<span class="dado-mini ${classeCss(x.classe.id)}" title="${esc(x.classe.nome)} (total ${x.total})">${x.dado}</span>`).join('')}</div>
          <div class="combate-resumo">
            <div><span>Proteção reduzida</span><b>${res.reducao}</b></div>
            ${mestre ? '' : `<div><span>PE sofrido</span><b>${res.falhas.reduce((s, x) => s + x, 0)}</b></div>`}
            ${alvo ? `<div><span>${esc(alvo.nome)}</span><b>${res.alvoAntes} → ${alvo.atual}</b></div>` : ''}
          </div>
          ${res.expos ? '<p class="alerta-dano">Proteção zerada! O alvo está exposto e o dano foi rolado automaticamente.</p>' : ''}
          ${res.dano ? cartaoDano(res.dano) : ''}
          ${podeConverter ? '<button type="button" class="botao botao-secundario" id="cb-converter">Usar “Analisado”: 1 falha regular → sucesso regular</button>' : ''}
        </div>
        ${
          ficha && res.falhas.length
            ? `<div class="pe-atribuicao"><h4 class="mesa-subtitulo">PE por falha</h4>
                ${res.atribuicoes
                  .map(
                    (a, i) => `<div class="pe-linha"><span>${a.nivel} PE</span><select data-pe="${i}" ${res.aplicado ? 'disabled' : ''}>${res.regs.map((id) => `<option value="${id}" ${id === a.regiao ? 'selected' : ''}>${esc(R.regioes.find((r) => r.id === id).nome)}</option>`).join('')}</select></div>`
                  )
                  .join('')}
                <button type="button" class="botao" id="cb-aplicar-pe" ${res.aplicado ? 'disabled' : ''}>${res.aplicado ? 'PE aplicado na ficha' : 'Aplicar PE na ficha'}</button>
              </div>`
            : ''
        }
        ${!res.expos && alvo && alvo.atual === 0 && !res.dano ? '' : ''}`;
      $('#cb-converter', saida)?.addEventListener('click', () => {
        const i = res.dados.findIndex((x) => x.classe.id === 'falha-regular');
        res.dados[i].classe = { id: 'sucesso-regular', nome: 'Sucesso Regular', sucesso: true, nivel: 1 };
        res.convertido = true;
        alvo.analisado = false;
        const antes = alvo.atual;
        alvo.atual = Math.max(0, alvo.atual - 1);
        const velhasFalhas = res.falhas.length;
        calcularRes(res);
        res.alvoDepois = alvo.atual;
        if (res.falhas.length < velhasFalhas && !res.aplicado) {
          res.atribuicoes.splice(0, res.atribuicoes.length);
          res.falhas.forEach((nivel, k) => res.atribuicoes.push({ nivel, regiao: res.regs[k % res.regs.length] }));
        }
        if (antes > 0 && alvo.atual === 0) {
          res.expos = true;
          res.dano = rolarDano($('#cb-dano-expr', cRes).value, $('#cb-dor-extra', cRes).value, alvo.nome);
        }
        salvarAlvos();
        desenharAlvos();
        desenharSaida();
      });
      $$('[data-pe]', saida).forEach((s) => s.addEventListener('change', () => (res.atribuicoes[Number(s.dataset.pe)].regiao = s.value)));
      $('#cb-aplicar-pe', saida)?.addEventListener('click', () => {
        let total = 0;
        res.atribuicoes.forEach((a) => (total += aplicarPE(a.regiao, a.nivel)));
        res.aplicado = true;
        U.aviso(`${total} PE aplicado${total === 1 ? '' : 's'} na ficha.`, 'sucesso');
        desenharSaida();
        desenharCombate();
      });
    };

    let jogs = [];
    const cJog = $('#cb-jogadores', container);

    const salvarCombateDe = async (j) => {
      const patch = { combate: j.dados.combate };
      let r = await App.sb.rpc('atualizar_ficha', { p_id: j.id, p_patch: patch });
      if (r.error && (r.error.code === 'PGRST202' || /could not find the function/i.test(r.error.message || ''))) {
        r = await App.sb.from('fichas').update({ dados: j.dados }).eq('id', j.id);
      }
      if (r.error) U.aviso(App.traduzirErro(r.error), 'erro');
    };

    const combateDe = (j) => {
      if (!j.dados.combate || typeof j.dados.combate.pa !== 'number') j.dados.combate = padraoCombate();
      return j.dados.combate;
    };

    const desenharJogs = () => {
      if (!cJog) return;
      cJog.innerHTML = `
        <header class="painel-topo"><h3>Turnos dos jogadores</h3><span class="dica">PA, ações feitas e Proteção, ao vivo</span></header>
        ${
          jogs.length
            ? jogs
                .map((j) => {
                  const c = combateDe(j);
                  const total = Ficha.calcular(j.dados).aspectos.protecao.total;
                  const prot = c.prot < 0 ? total : c.prot;
                  return `<div class="jog-turno" data-j="${j.id}">
                    <div class="jog-turno-topo"><b>${esc(j.dados.nome || j.nome)}</b><small>${esc(j.nome)}</small>
                      <button type="button" class="botao botao-fantasma pequeno" data-a="novo">↻ Novo turno</button></div>
                    <div class="pa-linha">
                      <div class="pa-pips">${Array.from({ length: R.PA_POR_TURNO }, (_, i) => `<button type="button" class="pip ${i < c.pa ? 'cheio' : ''}" data-a="pip" data-i="${i + 1}" aria-label="Definir ${i + 1} PA"></button>`).join('')}</div>
                      <button type="button" class="passo" data-a="menos" aria-label="Tirar 1 PA">−</button>
                      <b>${c.pa}/${R.PA_POR_TURNO} PA</b>
                      <button type="button" class="passo" data-a="mais" aria-label="Dar 1 PA">+</button>
                    </div>
                    <div class="chips-feitas">${R.acoes.map((a) => `<button type="button" class="chip-feita ${c.usadas.includes(a.id) ? 'feita' : ''}" data-a="feita" data-id="${a.id}" title="${esc(a.nome)}: clique para marcar ou desmarcar">${a.icone} ${esc(a.nome)}</button>`).join('')}</div>
                    <div class="stepper"><span>Proteção</span><button type="button" class="passo" data-a="pmenos" aria-label="Reduzir Proteção">−</button><b class="${prot === 0 ? 'exposto' : ''}">${prot}/${total}</b><button type="button" class="passo" data-a="pmais" aria-label="Aumentar Proteção">+</button><button type="button" class="botao botao-fantasma pequeno" data-a="preset">Restaurar</button></div>
                  </div>`;
                })
                .join('')
            : '<p class="vazio">Nenhum jogador com ficha ainda.</p>'
        }`;
    };

    const iniciarJogs = async () => {
      const [f, p] = await Promise.all([App.sb.from('fichas').select('id,dono,dados'), App.sb.from('perfis').select('id,nome,usuario').eq('papel', 'jogador')]);
      const nomes = new Map((p.data || []).map((x) => [x.id, x.nome || x.usuario]));
      jogs = (f.data || []).filter((x) => nomes.has(x.dono)).map((x) => ({ id: x.id, dono: x.dono, nome: nomes.get(x.dono), dados: U.mesclar(Ficha.padrao(), x.dados || {}) }));
      desenharJogs();
      cJog.addEventListener('click', (e) => {
        const b = e.target.closest('[data-a]');
        if (!b) return;
        const j = jogs.find((x) => x.id === b.closest('[data-j]').dataset.j);
        const c = combateDe(j);
        const a = b.dataset.a;
        const total = Ficha.calcular(j.dados).aspectos.protecao.total;
        const prot = c.prot < 0 ? total : c.prot;
        if (a === 'novo') Object.assign(c, padraoCombate());
        else if (a === 'pip') c.pa = c.pa === Number(b.dataset.i) ? Number(b.dataset.i) - 1 : Number(b.dataset.i);
        else if (a === 'menos') c.pa = Math.max(0, c.pa - 1);
        else if (a === 'mais') c.pa = Math.min(R.PA_POR_TURNO, c.pa + 1);
        else if (a === 'feita') c.usadas = c.usadas.includes(b.dataset.id) ? c.usadas.filter((x) => x !== b.dataset.id) : c.usadas.concat([b.dataset.id]);
        else if (a === 'pmenos') c.prot = Math.max(0, prot - 1);
        else if (a === 'pmais') c.prot = Math.min(total, prot + 1);
        else if (a === 'preset') c.prot = -1;
        desenharJogs();
        salvarCombateDe(j);
      });
      const canal = App.sb
        .channel(`turnos-${Date.now()}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'fichas' }, (pl) => {
          const j = jogs.find((x) => x.id === pl.new?.id);
          if (!j) return;
          j.dados = U.mesclar(Ficha.padrao(), pl.new.dados || {});
          desenharJogs();
        })
        .subscribe();
      App.aoSair(() => App.sb.removeChannel(canal));
    };

    if (mestre) iniciarJogs();
    else App.aoFichaRemota(() => aoMudarTurno());

    const parar = ouvir(aoMudarTurno);
    App.aoSair(parar);

    if (!mestre) desenharTurno();
    desenharAcoes();
    desenharDetalhe();
    desenharAlvos();
  };

  return { render, notificar, tentar, novoTurno, estadoTurno, ouvir, pedirPE, aplicarPE };
})();
