window.Ficha = (() => {
  const { esc, $, $$, opcoes } = U;
  const R = Regras;

  const padrao = () => ({
    nome: '',
    jogador: '',
    papel: '',
    motivacaoTipo: '',
    motivacao: '',
    atributos: { carne: 0, forca: 0, prontidao: 0, determinacao: 0, mente: 0 },
    aspectosBonus: { coragem: 0, dor: 0, folego: 0, protecao: 0, velocidade: 0 },
    coragemAtual: 0,
    combate: { pa: 5, usadas: [], prot: -1, ajuda: 0 },
    limiteBase: 'carne',
    limiteExtra: 0,
    regioes: Object.fromEntries(R.regioes.map((r) => [r.id, { ativa: true, max: 0, pe: 0 }])),
    conhecimentos: Object.fromEntries(R.conhecimentos.map((c) => [c.id, { esp: false, bonus: 0 }])),
    habilidadeInicial: '',
    habilidadesUnicas: '',
    habilidadesGerais: '',
    foraDeAcao: { primeira: false, segunda: false, terceira: false },
    mazelas: {},
    fardos: '',
    carregados: '',
    guardados: '',
    anotacoes: '',
    sobre: {
      imagem: '',
      conceito: '',
      idade: '',
      pronomes: '',
      origem: '',
      ocupacao: '',
      aparencia: '',
      personalidade: '',
      backstory: '',
      objetivos: '',
      medos: '',
      segredos: '',
      armas: [],
      importantes: [],
      relacoes: []
    }
  });

  const calcular = (d) => {
    const papel = R.papel(d.papel);
    const aspectos = {};
    R.aspectos.forEach((a) => {
      const base = R.aspectoBase(d.atributos, a.id);
      aspectos[a.id] = { base, total: base + (Number(d.aspectosBonus?.[a.id]) || 0) };
    });
    const somaAtr = R.atributos.reduce((s, a) => s + (Number(d.atributos[a.id]) || 0), 0);
    const baseLimite = papel ? papel.limite : 0;
    const atrLimite = Number(d.atributos[d.limiteBase === 'determinacao' ? 'determinacao' : 'carne']) || 0;
    const limite = baseLimite + atrLimite + (Number(d.limiteExtra) || 0);
    const ativas = R.regioes.filter((r) => d.regioes[r.id]?.ativa);
    const distribuido = ativas.reduce((s, r) => s + (Number(d.regioes[r.id].max) || 0), 0);
    const peTotal = ativas.reduce((s, r) => s + (Number(d.regioes[r.id].pe) || 0), 0);
    const disponiveis = ativas.filter((r) => (Number(d.regioes[r.id].pe) || 0) < (Number(d.regioes[r.id].max) || 0));
    const espQtd = R.conhecimentos.filter((c) => d.conhecimentos[c.id]?.esp).length;
    const espSugerido = 3 + R.metade(d.atributos.mente);
    const mazelasAtivas = R.mazelas.filter((m) => d.mazelas?.[m.id]);
    return { papel, aspectos, somaAtr, baseLimite, atrLimite, limite, ativas, distribuido, peTotal, disponiveis, espQtd, espSugerido, mazelasAtivas };
  };

  const passo = (k, delta, rotulo) =>
    `<button type="button" class="passo" data-passo="${delta}" data-alvo="${k}" aria-label="${esc(rotulo)}">${delta > 0 ? '+' : '−'}</button>`;

  const html = (d, opts) => {
    const c = calcular(d);
    const ro = opts.somenteLeitura;
    return `
    <fieldset class="ficha" ${ro ? 'disabled' : ''}>
      <section class="painel painel-cabecalho">
        <div class="grade-campos">
          <label class="campo largo destaque"><span>Nome da Persona</span><input type="text" data-k="nome" placeholder="Como sua Persona se chama?"></label>
          <label class="campo"><span>Jogador(a)</span><input type="text" data-k="jogador"></label>
          <label class="campo"><span>Papel de Persona</span><select data-k="papel">${opcoes(R.papeis, d.papel, 'Escolha um papel…')}</select></label>
          <label class="campo"><span>Arquétipo de Motivação</span><select data-k="motivacaoTipo">${opcoes(R.motivacoes, d.motivacaoTipo, 'Escolha uma motivação…')}</select></label>
          <label class="campo largo"><span>Motivação</span><input type="text" data-k="motivacao" placeholder="O que sua Persona faria de tudo para alcançar?"></label>
        </div>
        <div class="info-papel" data-calc="info-papel"></div>
      </section>

      <div class="colunas-ficha">
        <section class="painel">
          <header class="painel-topo">
            <h3>Atributos</h3>
            <span class="selo" data-calc="soma-atr"></span>
          </header>
          <p class="dica">Na criação, distribua <strong>10 pontos</strong> entre os cinco atributos (mín. 0, máx. 10).</p>
          <div class="atributos">
            ${R.atributos
              .map(
                (a) => `
              <div class="atributo" title="${esc(a.desc)}">
                <span class="atributo-nome">${esc(a.nome)}</span>
                <div class="stepper">
                  ${passo('atributos.' + a.id, -1, 'Diminuir ' + a.nome)}
                  <input type="number" min="0" max="10" data-k="atributos.${a.id}" aria-label="${esc(a.nome)}">
                  ${passo('atributos.' + a.id, 1, 'Aumentar ' + a.nome)}
                </div>
                <span class="atributo-metade">metade: <b data-calc="metade-${a.id}"></b></span>
              </div>`
              )
              .join('')}
          </div>
        </section>

        <section class="painel">
          <header class="painel-topo"><h3>Aspectos Derivados</h3></header>
          <p class="dica">Calculados sozinhos: soma dos dois atributos ÷ 2 (para baixo). Use o bônus para equipamentos e habilidades.</p>
          <div class="aspectos">
            ${R.aspectos
              .map(
                (a) => `
              <div class="aspecto" title="${esc(a.desc)}">
                <div class="aspecto-circulo"><span data-calc="asp-${a.id}"></span></div>
                <span class="aspecto-nome">${esc(a.nome)}</span>
                <span class="aspecto-origem">${a.de.map((x) => R.atributos.find((t) => t.id === x).sigla).join(' + ')}</span>
                <label class="mini"><span>bônus</span><input type="number" data-k="aspectosBonus.${a.id}"></label>
              </div>`
              )
              .join('')}
          </div>
          <div class="coragem-atual">
            <span>Coragem atual</span>
            <div class="stepper">
              ${passo('coragemAtual', -1, 'Gastar Coragem')}
              <input type="number" min="0" data-k="coragemAtual" aria-label="Coragem atual">
              ${passo('coragemAtual', 1, 'Ganhar Coragem')}
            </div>
            <span class="dica-curta">de <b data-calc="coragem-max"></b></span>
          </div>
        </section>
      </div>

      <section class="painel">
        <header class="painel-topo">
          <h3>Corpo e Estresse</h3>
          <span class="selo" data-calc="pe-total"></span>
        </header>
        <div class="limite-linha">
          <div class="limite-formula">
            <span>Limite de Estresse =</span>
            <b data-calc="limite-papel"></b>
            <span>+</span>
            <select data-k="limiteBase" aria-label="Atributo do limite">
              <option value="carne">Carne</option>
              <option value="determinacao">Determinação</option>
            </select>
            <b data-calc="limite-atr"></b>
            <span>+ extra</span>
            <input type="number" class="curto" data-k="limiteExtra" title="Aprimoramento de Estresse e outros bônus" aria-label="Limite extra">
            <span>=</span>
            <b class="grande" data-calc="limite"></b>
          </div>
          <p class="dica" data-calc="distribuicao"></p>
        </div>
        <div class="corpo">
          <div class="silhueta" aria-hidden="true">
            <svg viewBox="0 0 120 220">
              <circle cx="60" cy="22" r="16" data-reg="torso"/>
              <rect x="38" y="42" width="44" height="70" rx="10" data-reg="torso"/>
              <rect x="16" y="46" width="18" height="66" rx="8" data-reg="bracoDireito"/>
              <rect x="86" y="46" width="18" height="66" rx="8" data-reg="bracoEsquerdo"/>
              <rect x="40" y="116" width="18" height="96" rx="8" data-reg="pernaDireita"/>
              <rect x="62" y="116" width="18" height="96" rx="8" data-reg="pernaEsquerda"/>
            </svg>
          </div>
          <div class="regioes">
            ${R.regioes
              .map(
                (r) => `
              <div class="regiao" data-regiao="${r.id}">
                <label class="regiao-ativa"><input type="checkbox" data-k="regioes.${r.id}.ativa"><span>${esc(r.nome)}</span></label>
                <label class="mini"><span>limite</span><input type="number" min="0" data-k="regioes.${r.id}.max"></label>
                <div class="mini">
                  <span>PE</span>
                  <div class="stepper pequeno">
                    ${passo(`regioes.${r.id}.pe`, -1, 'Recuperar Estresse em ' + r.nome)}
                    <input type="number" min="0" data-k="regioes.${r.id}.pe" aria-label="PE em ${esc(r.nome)}">
                    ${passo(`regioes.${r.id}.pe`, 1, 'Sofrer Estresse em ' + r.nome)}
                  </div>
                </div>
                <div class="barra"><div class="barra-preenchida" data-calc="barra-${r.id}"></div></div>
              </div>`
              )
              .join('')}
            <div class="acoes-descanso so-edicao">
              <span>Descanso:</span>
              <button type="button" class="botao botao-secundario pequeno" data-descanso="0">Precário</button>
              <button type="button" class="botao botao-secundario pequeno" data-descanso="5">Básico</button>
              <button type="button" class="botao botao-secundario pequeno" data-descanso="10">Cômodo</button>
            </div>
          </div>
        </div>
        <div class="fora-de-acao">
          <h4>Fora de Ação</h4>
          <label class="check-linha"><input type="checkbox" data-k="foraDeAcao.primeira"><span><b>Primeira vez</b> — No Chão e Sem Reação; ao voltar, recupera metade do limite máximo. Role um Fardo.</span></label>
          <label class="check-linha"><input type="checkbox" data-k="foraDeAcao.segunda"><span><b>Segunda vez</b> — No Chão e Sem Reação; ao voltar, recupera Fôlego + 1. Role um Fardo.</span></label>
          <label class="check-linha perigo"><input type="checkbox" data-k="foraDeAcao.terceira"><span><b>Terceira vez</b> — a Persona morre.</span></label>
        </div>
      </section>

      <section class="painel">
        <header class="painel-topo">
          <h3>Conhecimentos</h3>
          <span class="selo" data-calc="esp"></span>
        </header>
        <div class="linha-controles so-edicao">
          <label class="campo inline"><span>Dificuldade dos testes</span>
            <select id="ficha-dificuldade">${opcoes(R.dificuldades, 'normal')}</select>
          </label>
          <p class="dica">Clique em <b>Rolar</b> para fazer um teste: 1d20 + 2 se especializado + bônus.</p>
        </div>
        <div class="conhecimentos">
          ${R.conhecimentos
            .map(
              (k) => `
            <div class="conhecimento" data-conh="${k.id}">
              <label class="conh-esp" title="Especializado (+2)"><input type="checkbox" data-k="conhecimentos.${k.id}.esp"><span class="conh-nome">${esc(k.nome)}</span><span class="marca-papel" data-calc="papel-${k.id}" title="Sugerido pelo seu papel">◆</span></label>
              <p class="conh-desc">${esc(k.desc)}</p>
              <label class="mini"><span>bônus</span><input type="number" data-k="conhecimentos.${k.id}.bonus"></label>
              <button type="button" class="botao botao-rolar pequeno so-edicao" data-rolar="${k.id}">⚄ Rolar</button>
            </div>`
            )
            .join('')}
        </div>
      </section>

      <section class="painel">
        <header class="painel-topo"><h3>Habilidades</h3></header>
        <div class="grade-campos">
          <label class="campo largo"><span>Habilidade Principal (inicial do papel)</span><textarea data-k="habilidadeInicial" rows="3"></textarea></label>
          <label class="campo"><span>Habilidades Únicas</span><textarea data-k="habilidadesUnicas" rows="6" placeholder="Nome (custo em PA)&#10;Efeito…"></textarea></label>
          <label class="campo"><span>Habilidades Gerais</span><textarea data-k="habilidadesGerais" rows="6" placeholder="Ex.: Aprimoramento de Estresse, Sabe-tudo…"></textarea></label>
        </div>
      </section>

      <section class="painel">
        <header class="painel-topo">
          <h3>Mazelas</h3>
          <span class="selo" data-calc="mazelas"></span>
        </header>
        <p class="dica">Marque as mazelas que sua Persona está sofrendo agora. Passe o mouse para ver o efeito.</p>
        <div class="mazelas">
          ${R.mazelas
            .map(
              (m) => `<label class="mazela" title="${esc(m.efeito)}"><input type="checkbox" data-k="mazelas.${m.id}"><span class="mazela-nome">${esc(m.nome)}</span><span class="mazela-efeito">${esc(m.efeito)}</span></label>`
            )
            .join('')}
        </div>
      </section>

      <section class="painel">
        <header class="painel-topo"><h3>Inventário, Fardos e Anotações</h3></header>
        <div class="grade-campos">
          <label class="campo"><span>Equipamentos Carregados</span><textarea data-k="carregados" rows="6" placeholder="Um item por linha (dano, alcance, proteção…)"></textarea></label>
          <label class="campo"><span>Equipamentos Guardados</span><textarea data-k="guardados" rows="6"></textarea></label>
          <label class="campo"><span>Fardos</span><textarea data-k="fardos" rows="4" placeholder="Fardos adquiridos ao ficar Fora de Ação"></textarea></label>
          <label class="campo"><span>Anotações</span><textarea data-k="anotacoes" rows="4"></textarea></label>
        </div>
      </section>
    </fieldset>`;
  };

  const atualizar = (raiz, d) => {
    const c = calcular(d);
    const set = (k, v) => $$(`[data-calc="${k}"]`, raiz).forEach((el) => (el.innerHTML = v));

    set(
      'info-papel',
      c.papel
        ? `<b>${esc(c.papel.nome)}</b> — ${esc(c.papel.resumo)} <span class="separador">·</span> Limite de Estresse base <b>${c.papel.limite}</b> <span class="separador">·</span> Conhecimentos sugeridos: ${c.papel.conh
            .map((id) => esc(R.conhecimentos.find((k) => k.id === id).nome))
            .join(', ')}`
        : 'Escolha um <b>Papel de Persona</b> para preencher o limite de Estresse, a habilidade inicial e os conhecimentos sugeridos.'
    );

    const soma = c.somaAtr;
    set('soma-atr', `${soma} pontos distribuídos`);
    const selo = $('[data-calc="soma-atr"]', raiz);
    if (selo) selo.dataset.alerta = soma > 10 ? 'sim' : '';

    R.atributos.forEach((a) => set('metade-' + a.id, R.metade(d.atributos[a.id])));
    R.aspectos.forEach((a) => set('asp-' + a.id, c.aspectos[a.id].total));
    set('coragem-max', c.aspectos.coragem.total);

    set('limite-papel', c.papel ? c.baseLimite : '?');
    set('limite-atr', c.atrLimite);
    set('limite', c.limite);
    const falta = c.limite - c.distribuido;
    set(
      'distribuicao',
      `Divida o limite entre as regiões ativas (mín. 1 cada): <b>${c.distribuido}</b> de <b>${c.limite}</b> distribuídos${
        falta > 0 ? ` — faltam ${falta}` : falta < 0 ? ` — <span class="texto-alerta">${-falta} a mais</span>` : ' ✓'
      }.`
    );
    set('pe-total', `${c.peTotal} PE acumulados`);

    R.regioes.forEach((r) => {
      const reg = d.regioes[r.id];
      const max = Number(reg.max) || 0;
      const pe = Number(reg.pe) || 0;
      const pct = max ? Math.min(100, (pe / max) * 100) : 0;
      const barra = $(`[data-calc="barra-${r.id}"]`, raiz);
      if (barra) barra.style.width = pct + '%';
      const linha = $(`[data-regiao="${r.id}"]`, raiz);
      const cheia = reg.ativa && max > 0 && pe >= max;
      if (linha) {
        linha.classList.toggle('inativa', !reg.ativa);
        linha.classList.toggle('cheia', cheia);
      }
      $$(`[data-reg="${r.id}"]`, raiz).forEach((s) => {
        s.classList.toggle('inativa', !reg.ativa);
        s.classList.toggle('cheia', cheia);
        s.style.setProperty('--nivel', reg.ativa ? pct / 100 : 0);
      });
    });

    set('esp', `${c.espQtd} especializados (criação: ${c.espSugerido})`);
    R.conhecimentos.forEach((k) => {
      const marca = $(`[data-calc="papel-${k.id}"]`, raiz);
      if (marca) marca.hidden = !(c.papel && c.papel.conh.includes(k.id));
      const linha = $(`[data-conh="${k.id}"]`, raiz);
      if (linha) linha.classList.toggle('especializado', !!d.conhecimentos[k.id]?.esp);
    });

    set('mazelas', c.mazelasAtivas.length ? `${c.mazelasAtivas.length} ativa(s)` : 'nenhuma');
    $$('.mazela', raiz).forEach((m) => m.classList.toggle('ativa', m.querySelector('input').checked));
  };

  const render = (container, d, opts = {}) => {
    container.innerHTML = html(d, opts);
    const raiz = container.querySelector('.ficha');
    let papelAnterior = d.papel;

    U.vincular(raiz, d, (k) => {
      if (k === 'papel') {
        const antigo = R.papel(papelAnterior);
        const novo = R.papel(d.papel);
        if (novo && (!d.habilidadeInicial || (antigo && d.habilidadeInicial === antigo.inicial))) {
          d.habilidadeInicial = novo.inicial;
          $('[data-k="habilidadeInicial"]', raiz).value = novo.inicial;
        }
        papelAnterior = d.papel;
      }
      atualizar(raiz, d);
      opts.aoMudar && opts.aoMudar();
    });

    if (!opts.somenteLeitura) {
      $$('[data-passo]', raiz).forEach((b) =>
        b.addEventListener('click', () => {
          const input = $(`[data-k="${b.dataset.alvo}"]`, raiz);
          let v = (Number(input.value) || 0) + Number(b.dataset.passo);
          if (input.min !== '') v = Math.max(Number(input.min), v);
          if (input.max !== '') v = Math.min(Number(input.max), v);
          input.value = v;
          input.dispatchEvent(new Event('input'));
        })
      );

      $$('[data-rolar]', raiz).forEach((b) =>
        b.addEventListener('click', () => {
          const id = b.dataset.rolar;
          const k = R.conhecimentos.find((x) => x.id === id);
          const info = d.conhecimentos[id];
          Dados.testeConhecimento({
            nome: k.nome,
            especializado: !!info.esp,
            bonus: Number(info.bonus) || 0,
            dificuldade: $('#ficha-dificuldade', raiz).value,
            persona: d.nome
          });
        })
      );

      $$('[data-descanso]', raiz).forEach((b) =>
        b.addEventListener('click', () => {
          const c = calcular(d);
          let cura = Math.max(1, c.aspectos.folego.total + Number(b.dataset.descanso));
          if (d.mazelas?.fome) cura = Math.floor(cura / 2);
          const total = cura;
          const ordem = ['torso', 'bracoDireito', 'bracoEsquerdo', 'pernaDireita', 'pernaEsquerda'];
          while (cura > 0) {
            const alvo = ordem
              .filter((id) => d.regioes[id].ativa && (Number(d.regioes[id].pe) || 0) > 0)
              .sort((a, b) => (Number(d.regioes[b].pe) || 0) - (Number(d.regioes[a].pe) || 0))[0];
            if (!alvo) break;
            d.regioes[alvo].pe = (Number(d.regioes[alvo].pe) || 0) - 1;
            cura--;
          }
          R.regioes.forEach((r) => ($(`[data-k="regioes.${r.id}.pe"]`, raiz).value = d.regioes[r.id].pe));
          atualizar(raiz, d);
          opts.aoMudar && opts.aoMudar();
          U.aviso(`Descanso ${b.textContent}: até ${total} PE recuperados${d.mazelas?.fome ? ' (metade por Fome)' : ''}.`, 'sucesso');
        })
      );
    }

    atualizar(raiz, d);

    const aplicar = (caminhos) => {
      caminhos.forEach((c) => {
        const input = $(`[data-k="${c}"]`, raiz);
        if (input) U.escreverValor(input, U.pegar(d, c));
      });
      papelAnterior = d.papel;
      atualizar(raiz, d);
    };

    return { aplicar };
  };

  return { padrao, calcular, render };
})();
