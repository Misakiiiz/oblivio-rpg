window.Dados = (() => {
  const { esc, $, $$, opcoes } = U;
  const R = Regras;

  const d = (lados) => {
    const limite = Math.floor(0xffffffff / lados) * lados;
    const buf = new Uint32Array(1);
    do crypto.getRandomValues(buf);
    while (buf[0] >= limite);
    return (buf[0] % lados) + 1;
  };

  const nomeAutor = () => {
    const p = App.perfil;
    const persona = App.ficha?.dados?.nome;
    return persona ? `${persona} (${p.nome || p.usuario})` : p.nome || p.usuario;
  };

  let aparecer = false;
  let aoRegistrar = null;

  const registrar = async (titulo, resultado, total, detalhe) => {
    const { data, error } = await App.sb.from('rolagens').insert({
      autor: App.usuario.id,
      autor_nome: nomeAutor(),
      titulo,
      resultado,
      total,
      detalhe,
      secreta: App.ehMestre() && !aparecer
    }).select().single();
    if (error) {
      U.aviso('A rolagem não foi salva no histórico: ' + App.traduzirErro(error), 'erro');
      return null;
    }
    if (aoRegistrar) aoRegistrar(data);
    return data;
  };

  const classeResultado = (id) => ({ 'falha-extrema': 'r-fe', 'falha-regular': 'r-fr', 'sucesso-regular': 'r-sr', 'sucesso-extremo': 'r-se' }[id] || '');

  const classificarTotal = (total, dificuldade) => R.classificar(null, total, dificuldade);

  const cartaoConhecimento = (r) => `
    <div class="resultado ${classeResultado(r.classe.id)}">
      <div class="resultado-dado">${r.dado}</div>
      <div class="resultado-texto">
        <span class="resultado-titulo">${esc(r.classe.nome)}</span>
        <span class="resultado-conta">d20 (${r.dado})${r.mod ? ` + ${r.mod}` : ''}${r.forcado ? ` + 1d4 (${r.forcado})` : ''} = <b>${r.total}</b> · ${esc(r.nome)} · Dif. ${esc(R.dificuldades.find((x) => x.id === r.dificuldade).nome)} (${R.dificuldades.find((x) => x.id === r.dificuldade).alvo}+)</span>
        ${r.forcado ? `<span class="resultado-nota">Teste forçado: sofra ${r.custoPE} PE no corpo.</span>` : ''}
      </div>
    </div>`;

  const rolarConhecimento = ({ nome, especializado, bonus, dificuldade }) => {
    const dado = d(20);
    const mod = (especializado ? 2 : 0) + (Number(bonus) || 0);
    const total = dado + mod;
    return { nome, especializado, bonus, dificuldade, dado, mod, total, classe: R.classificar(dado, total, dificuldade), forcado: 0, custoPE: especializado ? 2 : 4 };
  };

  const forcar = (r) => {
    const extra = d(4);
    const total = r.total + extra;
    return { ...r, forcado: extra, total, classe: classificarTotal(total, r.dificuldade) };
  };

  const salvarConhecimento = (r) =>
    registrar(
      `Teste de ${r.nome}${r.especializado ? ' (especializado)' : ''}${r.forcado ? ' — forçado' : ''}`,
      r.classe.nome,
      r.total,
      { tipo: 'conhecimento', dado: r.dado, mod: r.mod, forcado: r.forcado, dificuldade: r.dificuldade, classe: r.classe.id }
    );

  const testeConhecimento = (opts) => {
    let r = rolarConhecimento(opts);
    salvarConhecimento(r);
    U.modal('Teste de Conhecimento', '<div data-res></div><div class="modal-acoes" data-acoes></div>', (corpo, fechar) => {
      const desenhar = () => {
        $('[data-res]', corpo).innerHTML = cartaoConhecimento(r);
        $('[data-acoes]', corpo).innerHTML = `
          ${!r.classe.sucesso && !r.forcado ? `<button type="button" class="botao botao-secundario" data-forcar>Forçar teste (+1d4, sofre ${r.custoPE} PE)</button>` : ''}
          <button type="button" class="botao" data-de-novo>Rolar de novo</button>
          <button type="button" class="botao botao-fantasma" data-ok>Fechar</button>`;
        $('[data-forcar]', corpo)?.addEventListener('click', () => {
          r = forcar(r);
          salvarConhecimento(r);
          if (window.Acoes) Acoes.pedirPE(r.custoPE, 'Teste forçado');
          desenhar();
        });
        $('[data-de-novo]', corpo).addEventListener('click', () => {
          r = rolarConhecimento(opts);
          salvarConhecimento(r);
          desenhar();
        });
        $('[data-ok]', corpo).addEventListener('click', fechar);
      };
      desenhar();
    });
  };

  const rolarCombate = ({ quantidade, dificuldade, protecao, ehAmeaca, bonus }) => {
    const n = Math.min(30, Math.max(1, Number(quantidade) || 1));
    const dados = Array.from({ length: n }, () => {
      const dado = d(20);
      const total = dado + (Number(bonus) || 0);
      return { dado, total, classe: R.classificar(dado, total, dificuldade) };
    });
    const reducao = dados.reduce((s, x) => s + (x.classe.sucesso ? x.classe.nivel : 0), 0);
    const pe = ehAmeaca ? 0 : dados.reduce((s, x) => s + (!x.classe.sucesso ? x.classe.nivel : 0), 0);
    const prot = protecao === '' || protecao == null ? null : Number(protecao);
    const restante = prot == null ? null : Math.max(0, prot - reducao);
    return { dados, reducao, pe, prot, restante, dificuldade, ehAmeaca, bonus: Number(bonus) || 0 };
  };

  const cartaoCombate = (r) => `
    <div class="resultado-combate">
      <div class="dados-combate">
        ${r.dados.map((x) => `<span class="dado-mini ${classeResultado(x.classe.id)}" title="${esc(x.classe.nome)}${r.bonus ? ` (total ${x.total})` : ''}">${x.dado}</span>`).join('')}
      </div>
      <div class="combate-resumo">
        <div><span>Proteção reduzida</span><b>${r.reducao}</b></div>
        ${r.ehAmeaca ? '' : `<div><span>PE sofrido (falhas)</span><b>${r.pe}</b></div>`}
        ${r.prot != null ? `<div><span>Proteção do alvo</span><b>${r.prot} → ${r.restante}</b></div>` : ''}
      </div>
      ${r.prot != null && r.restante === 0 ? '<p class="alerta-dano">Proteção zerada! O alvo sofre PE igual à Dor + bônus de dano da arma.</p>' : ''}
      <p class="legenda-dados"><span class="dado-mini r-se">20</span> Sucesso Extremo (−2) <span class="dado-mini r-sr">13</span> Sucesso Regular (−1) <span class="dado-mini r-fr">5</span> Falha Regular (1 PE) <span class="dado-mini r-fe">1</span> Falha Extrema (2 PE)</p>
    </div>`;

  const expressaoValida = /^\s*[+-]?\s*(\d*d\d+|\d+)(\s*[+-]\s*(\d*d\d+|\d+))*\s*$/i;

  const rolarExpressao = (texto) => {
    const limpo = texto.replace(/\s+/g, '').toLowerCase();
    if (!expressaoValida.test(limpo)) throw new Error('Expressão inválida. Use algo como 2d6+1d4+3.');
    const termos = limpo.match(/[+-]?[^+-]+/g);
    const partes = [];
    let total = 0;
    termos.forEach((t) => {
      const sinal = t.startsWith('-') ? -1 : 1;
      const corpo = t.replace(/^[+-]/, '');
      if (corpo.includes('d')) {
        const [q, l] = corpo.split('d');
        const qtd = Math.min(100, Number(q || 1));
        const lados = Number(l);
        if (lados < 2 || lados > 1000) throw new Error('Os dados devem ter entre 2 e 1000 lados.');
        const valores = Array.from({ length: qtd }, () => d(lados));
        const soma = valores.reduce((s, v) => s + v, 0);
        total += sinal * soma;
        partes.push({ texto: `${sinal < 0 ? '−' : ''}${qtd}d${lados}`, valores, soma: sinal * soma });
      } else {
        total += sinal * Number(corpo);
        partes.push({ texto: `${sinal < 0 ? '−' : '+'}${corpo}`, valores: [], soma: sinal * Number(corpo) });
      }
    });
    return { expressao: texto.trim(), partes, total };
  };

  const cartaoLivre = (r) => `
    <div class="resultado r-livre">
      <div class="resultado-dado">${r.total}</div>
      <div class="resultado-texto">
        <span class="resultado-titulo">${esc(r.expressao)}</span>
        <span class="resultado-conta">${r.partes.map((p) => (p.valores.length ? `${esc(p.texto)} [${p.valores.join(', ')}]` : esc(p.texto))).join(' ')}</span>
      </div>
    </div>`;

  const htmlHistorico = (x) => {
    const minha = x.autor === App.usuario.id;
    return `<li class="hist-item ${x.secreta ? 'secreta' : ''} ${minha ? 'minha' : ''} ${classeResultado(x.detalhe?.classe)}">
      <div class="hist-topo"><b>${esc(x.autor_nome || 'Alguém')}</b><time>${U.dataHora(x.criado_em)}</time></div>
      <div class="hist-corpo"><span>${esc(x.titulo || '')}</span><span class="hist-res">${x.total != null ? `<b>${x.total}</b>` : ''} ${esc(x.resultado || '')}</span></div>
      ${x.secreta ? '<span class="hist-secreta">oculta da mesa</span>' : ''}
    </li>`;
  };

  const render = async (container) => {
    const ficha = App.ficha?.dados;
    const conhOps = R.conhecimentos.map((k) => ({
      id: k.id,
      nome: k.nome + (ficha?.conhecimentos?.[k.id]?.esp ? ' ★' : '')
    }));
    const regioesLivres = ficha ? Ficha.calcular(ficha).disponiveis.length || 1 : 1;
    const mestre = App.ehMestre();

    container.innerHTML = `
      <div class="dados-layout">
        <div class="dados-ferramentas">
          ${
            mestre
              ? `<label class="interruptor"><input type="checkbox" id="rolagem-aparecer" ${aparecer ? 'checked' : ''}><span><b>Aparecer na mesa</b> — desligado: seus dados ficam escondidos dos jogadores; ligado: todos veem suas rolagens.</span></label>`
              : ''
          }
          <section class="painel">
            <header class="painel-topo"><h3>Teste de Conhecimento</h3></header>
            <p class="dica">1d20 + 2 se especializado + bônus. Compare com a Zona de Acerto: Reduzida 10+, Normal 13+, Aumentada 16+. Dado 1 é Falha Extrema; total 20+ é Sucesso Extremo.</p>
            <div class="grade-campos">
              <label class="campo"><span>Conhecimento</span><select id="tc-conh">${opcoes(conhOps, 'duelo')}</select></label>
              <label class="campo"><span>Dificuldade</span><select id="tc-dif">${opcoes(R.dificuldades, 'normal')}</select></label>
              <label class="campo check"><input type="checkbox" id="tc-esp"><span>Especializado (+2)</span></label>
              <label class="campo"><span>Bônus extra</span><input type="number" id="tc-bonus" value="0"></label>
            </div>
            <button type="button" class="botao botao-rolar" id="tc-rolar">⚄ Rolar teste</button>
          </section>

          <section class="painel">
            <header class="painel-topo"><h3>Teste de Combate</h3></header>
            <p class="dica">Role 1d20 por região arriscada. Cada Sucesso Regular reduz 1 de Proteção do alvo (Extremo: 2). Cada Falha causa PE em uma região arriscada (Regular: 1, Extrema: 2).</p>
            <div class="grade-campos">
              <label class="campo"><span>Regiões arriscadas (d20s)</span><input type="number" id="cb-qtd" min="1" max="30" value="${regioesLivres}"></label>
              <label class="campo"><span>Dificuldade</span><select id="cb-dif">${opcoes(R.dificuldades, 'normal')}</select></label>
              <label class="campo"><span>Proteção do alvo (opcional)</span><input type="number" id="cb-prot" min="0" placeholder="—"></label>
              <label class="campo"><span>Bônus por dado</span><input type="number" id="cb-bonus" value="0"></label>
              ${mestre ? '<label class="campo check"><input type="checkbox" id="cb-ameaca" checked><span>Quem ataca é uma Ameaça (não sofre PE)</span></label>' : ''}
            </div>
            <button type="button" class="botao botao-rolar" id="cb-rolar">⚔︎ Rolar ataque</button>
          </section>

          <section class="painel">
            <header class="painel-topo"><h3>Rolagem Livre</h3></header>
            <div class="botoes-dados">
              ${[4, 6, 8, 10, 12, 20].map((l) => `<button type="button" class="dado-botao" data-dado="${l}"><span>d${l}</span></button>`).join('')}
            </div>
            <div class="expressao-linha">
              <input type="text" id="lv-expr" placeholder="Ex.: 2d6+1d4+3" aria-label="Expressão de dados">
              <button type="button" class="botao botao-fantasma pequeno" id="lv-limpar">Limpar</button>
              <button type="button" class="botao botao-rolar" id="lv-rolar">Rolar</button>
            </div>
            <p class="dica">Clique nos dados para montar a rolagem, ou digite direto.</p>
          </section>

          <div id="dados-resultado" class="dados-resultado" aria-live="polite"></div>
        </div>

        <aside class="painel historico">
          <header class="painel-topo">
            <h3>Histórico da Mesa</h3>
            ${mestre ? '<button type="button" class="botao botao-fantasma pequeno" id="hist-limpar">Limpar</button>' : ''}
          </header>
          <ul id="hist-lista" class="hist-lista"><li class="vazio">Carregando…</li></ul>
        </aside>
      </div>`;

    const saida = $('#dados-resultado', container);
    const mostrar = (html) => {
      saida.innerHTML = html;
      saida.classList.remove('pulsar');
      void saida.offsetWidth;
      saida.classList.add('pulsar');
    };

    const atualizarEsp = () => {
      const id = $('#tc-conh', container).value;
      if (ficha) $('#tc-esp', container).checked = !!ficha.conhecimentos?.[id]?.esp;
      if (ficha) $('#tc-bonus', container).value = Number(ficha.conhecimentos?.[id]?.bonus) || 0;
    };
    $('#tc-conh', container).addEventListener('change', atualizarEsp);
    atualizarEsp();

    $('#rolagem-aparecer', container)?.addEventListener('change', (e) => (aparecer = e.target.checked));

    let ultimoTeste = null;
    const desenharTeste = () => {
      mostrar(
        cartaoConhecimento(ultimoTeste) +
          (!ultimoTeste.classe.sucesso && !ultimoTeste.forcado
            ? `<button type="button" class="botao botao-secundario" id="tc-forcar">Forçar teste (+1d4, sofre ${ultimoTeste.custoPE} PE)</button>`
            : '')
      );
      $('#tc-forcar', container)?.addEventListener('click', () => {
        ultimoTeste = forcar(ultimoTeste);
        salvarConhecimento(ultimoTeste);
        if (window.Acoes) Acoes.pedirPE(ultimoTeste.custoPE, 'Teste forçado');
        desenharTeste();
      });
    };

    $('#tc-rolar', container).addEventListener('click', () => {
      const id = $('#tc-conh', container).value;
      ultimoTeste = rolarConhecimento({
        nome: R.conhecimentos.find((k) => k.id === id).nome,
        especializado: $('#tc-esp', container).checked,
        bonus: $('#tc-bonus', container).value,
        dificuldade: $('#tc-dif', container).value
      });
      salvarConhecimento(ultimoTeste);
      desenharTeste();
    });

    $('#cb-rolar', container).addEventListener('click', () => {
      const r = rolarCombate({
        quantidade: $('#cb-qtd', container).value,
        dificuldade: $('#cb-dif', container).value,
        protecao: $('#cb-prot', container).value,
        bonus: $('#cb-bonus', container).value,
        ehAmeaca: mestre && $('#cb-ameaca', container).checked
      });
      mostrar(cartaoCombate(r));
      const sucessos = r.dados.filter((x) => x.classe.sucesso).length;
      registrar(
        `Teste de Combate (${r.dados.length}d20)`,
        `−${r.reducao} Proteção${r.ehAmeaca ? '' : ` · ${r.pe} PE sofrido`}${r.restante === 0 ? ' · Proteção zerada!' : ''}`,
        sucessos,
        { tipo: 'combate', dados: r.dados.map((x) => x.dado), reducao: r.reducao, pe: r.pe, classe: r.reducao > 0 ? 'sucesso-regular' : 'falha-regular' }
      );
    });

    const expr = $('#lv-expr', container);
    $$('[data-dado]', container).forEach((b) =>
      b.addEventListener('click', () => {
        const lados = b.dataset.dado;
        const termos = expr.value.replace(/\s+/g, '');
        const re = new RegExp(`(^|\\+)(\\d*)d${lados}(?=$|\\+)`);
        if (re.test(termos)) expr.value = termos.replace(re, (m, pre, q) => `${pre}${(Number(q) || 1) + 1}d${lados}`);
        else expr.value = termos ? `${termos}+1d${lados}` : `1d${lados}`;
      })
    );
    $('#lv-limpar', container).addEventListener('click', () => (expr.value = ''));
    const rolarLivre = () => {
      if (!expr.value.trim()) return U.aviso('Escolha algum dado primeiro.');
      try {
        const r = rolarExpressao(expr.value);
        mostrar(cartaoLivre(r));
        registrar(r.expressao, r.partes.map((p) => (p.valores.length ? `[${p.valores.join(', ')}]` : p.texto)).join(' '), r.total, { tipo: 'livre', partes: r.partes });
      } catch (e) {
        U.aviso(e.message, 'erro');
      }
    };
    $('#lv-rolar', container).addEventListener('click', rolarLivre);
    expr.addEventListener('keydown', (e) => e.key === 'Enter' && rolarLivre());

    const lista = $('#hist-lista', container);
    const { data, error } = await App.sb.from('rolagens').select('*').order('criado_em', { ascending: false }).limit(60);
    if (error) lista.innerHTML = `<li class="vazio">${esc(App.traduzirErro(error))}</li>`;
    else lista.innerHTML = data.length ? data.map(htmlHistorico).join('') : '<li class="vazio">Nenhuma rolagem ainda. Role algo!</li>';

    const vistos = new Set((data || []).map((x) => x.id));
    const adicionar = (linha) => {
      if (!linha || vistos.has(linha.id)) return;
      vistos.add(linha.id);
      lista.querySelector('.vazio')?.remove();
      lista.insertAdjacentHTML('afterbegin', htmlHistorico(linha));
      const itens = lista.querySelectorAll('.hist-item');
      if (itens.length > 80) itens[itens.length - 1].remove();
    };
    aoRegistrar = adicionar;
    const canal = App.sb
      .channel('rolagens-' + Date.now())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'rolagens' }, (p) => adicionar(p.new))
      .subscribe();
    App.aoSair(() => {
      aoRegistrar = null;
      App.sb.removeChannel(canal);
    });

    $('#hist-limpar', container)?.addEventListener('click', async () => {
      if (!confirm('Apagar todo o histórico de rolagens da mesa?')) return;
      const { error: e } = await App.sb.from('rolagens').delete().not('id', 'is', null);
      if (e) return U.aviso(App.traduzirErro(e), 'erro');
      lista.innerHTML = '<li class="vazio">Histórico limpo.</li>';
    });
  };

  return { rolarConhecimento, salvarConhecimento, cartaoConhecimento, forcar, classeResultado, render, testeConhecimento, rolarExpressao, d, registrar, nomeAutor, aparecer: () => aparecer, definirAparecer: (v) => (aparecer = !!v) };
})();
