window.Sobre = (() => {
  const { esc, $ } = U;

  const html = (d, ro) => `
    <fieldset class="sobre" ${ro ? 'disabled' : ''}>
      <div class="sobre-topo">
        <section class="painel retrato-painel">
          <div class="retrato" data-retrato>
            ${d.sobre.imagem ? `<img src="${esc(d.sobre.imagem)}" alt="Retrato de ${esc(d.nome || 'Persona')}">` : '<span class="retrato-vazio">Retrato da Persona</span>'}
          </div>
          <div class="retrato-acoes so-edicao">
            <label class="botao botao-secundario pequeno">
              Enviar imagem
              <input type="file" accept="image/*" data-upload hidden>
            </label>
            <button type="button" class="botao botao-fantasma pequeno" data-remover-img ${d.sobre.imagem ? '' : 'hidden'}>Remover</button>
          </div>
          <label class="campo so-edicao"><span>…ou cole um link de imagem</span><input type="url" data-k="sobre.imagem" placeholder="https://"></label>
        </section>
        <section class="painel">
          <h2 class="nome-persona">${esc(d.nome || 'Persona sem nome')}</h2>
          <p class="dica">${esc(Regras.papel(d.papel)?.nome || 'Sem papel definido')}${d.motivacao ? ' · ' + esc(d.motivacao) : ''}</p>
          <div class="grade-campos">
            <label class="campo largo"><span>Conceito em uma frase</span><input type="text" data-k="sobre.conceito" placeholder="Ex.: Uma cartógrafa exilada que desenha mapas do que já não existe"></label>
            <label class="campo"><span>Idade</span><input type="text" data-k="sobre.idade"></label>
            <label class="campo"><span>Pronomes</span><input type="text" data-k="sobre.pronomes" placeholder="ela/dela, ele/dele…"></label>
            <label class="campo"><span>Origem</span><input type="text" data-k="sobre.origem" placeholder="De onde veio?"></label>
            <label class="campo"><span>Ocupação</span><input type="text" data-k="sobre.ocupacao"></label>
          </div>
        </section>
      </div>

      <section class="painel">
        <header class="painel-topo"><h3>Aparência e Personalidade</h3></header>
        <div class="grade-campos">
          <label class="campo"><span>Aparência</span><textarea data-k="sobre.aparencia" rows="5" placeholder="Como os outros a enxergam? Roupas, cicatrizes, gestos…"></textarea></label>
          <label class="campo"><span>Personalidade</span><textarea data-k="sobre.personalidade" rows="5" placeholder="Manias, virtudes, defeitos, jeito de falar…"></textarea></label>
        </div>
      </section>

      <section class="painel">
        <header class="painel-topo"><h3>Armas</h3></header>
        <p class="dica">Registre as armas da Persona: foto, como ela é por fora e o que faz (dano e efeitos). A mestre também vê e pode editar.</p>
        <div data-lista="armas"></div>
      </section>

      <section class="painel">
        <header class="painel-topo"><h3>Backstory</h3></header>
        <p class="dica">Conte a história da sua Persona até aqui. A mestre pode ler tudo isto para tecer a trama.</p>
        <textarea class="texto-longo" data-k="sobre.backstory" rows="14" placeholder="Era uma vez, antes da Luz se apagar…"></textarea>
      </section>

      <section class="painel">
        <header class="painel-topo"><h3>Coisas Importantes</h3></header>
        <p class="dica">Objetos, lugares, memórias, promessas — qualquer coisa que importe para a Persona.</p>
        <div data-lista="importantes"></div>
      </section>

      <section class="painel">
        <header class="painel-topo"><h3>Relações</h3></header>
        <p class="dica">Pessoas e criaturas que fazem parte da vida da Persona.</p>
        <div data-lista="relacoes"></div>
      </section>

      <section class="painel">
        <header class="painel-topo"><h3>Coração da Persona</h3></header>
        <div class="grade-campos">
          <label class="campo"><span>Objetivos e sonhos</span><textarea data-k="sobre.objetivos" rows="4"></textarea></label>
          <label class="campo"><span>Medos</span><textarea data-k="sobre.medos" rows="4"></textarea></label>
          <label class="campo largo"><span>Segredos (só você e a mestre veem)</span><textarea data-k="sobre.segredos" rows="4"></textarea></label>
        </div>
      </section>
    </fieldset>`;

  const render = (container, d, opts = {}) => {
    container.innerHTML = html(d, opts.somenteLeitura);
    const raiz = container.querySelector('.sobre');
    const mudou = () => opts.aoMudar && opts.aoMudar();

    const desenharRetrato = () => {
      $('[data-retrato]', raiz).innerHTML = d.sobre.imagem
        ? `<img src="${esc(d.sobre.imagem)}" alt="Retrato de ${esc(d.nome || 'Persona')}">`
        : '<span class="retrato-vazio">Retrato da Persona</span>';
      const rem = $('[data-remover-img]', raiz);
      if (rem) rem.hidden = !d.sobre.imagem;
    };

    U.vincular(raiz, d, (k) => {
      if (k === 'sobre.imagem') desenharRetrato();
      mudou();
    });

    if (!Array.isArray(d.sobre.armas)) d.sobre.armas = [];
    if (!Array.isArray(d.sobre.importantes)) d.sobre.importantes = [];
    if (!Array.isArray(d.sobre.relacoes)) d.sobre.relacoes = [];

    if (opts.somenteLeitura) {
      $('[data-lista="armas"]', raiz).innerHTML = listaLeitura(d.sobre.armas, 'nome', 'descricao', 'dano');
      $('[data-lista="importantes"]', raiz).innerHTML = listaLeitura(d.sobre.importantes, 'titulo', 'descricao');
      $('[data-lista="relacoes"]', raiz).innerHTML = listaLeitura(d.sobre.relacoes, 'nome', 'notas', 'vinculo');
      return { aplicar: () => {} };
    }

    const listaArmas = U.lista(
      $('[data-lista="armas"]', raiz),
      d.sobre.armas,
      {
        pasta: 'arma',
        rotulo: 'Arma',
        adicionar: 'Adicionar arma',
        vazio: 'Nenhuma arma registrada.',
        campos: [
          { k: 'nome', label: 'Nome da arma', dica: 'Ex.: Foice do Farol' },
          { k: 'imagem', label: 'Foto da arma', tipo: 'imagem' },
          { k: 'descricao', label: 'Descrição física', tipo: 'textarea', largo: true, linhas: 3, dica: 'Tamanho, material, marcas, como ela é de perto…' },
          { k: 'dano', label: 'Dano', dica: 'Ex.: 2d6 ou Dor + 3' },
          { k: 'efeito', label: 'O que ela faz', tipo: 'textarea', largo: true, linhas: 2, dica: 'Alcance, efeitos especiais, custo em PA…' }
        ]
      },
      mudou
    );

    const listaImportantes = U.lista(
      $('[data-lista="importantes"]', raiz),
      d.sobre.importantes,
      {
        adicionar: 'Adicionar coisa importante',
        vazio: 'Nenhuma coisa importante registrada.',
        campos: [
          { k: 'titulo', label: 'O quê', dica: 'Ex.: O relógio parado do meu pai' },
          { k: 'descricao', label: 'Por que importa', tipo: 'textarea', largo: true, linhas: 2 }
        ]
      },
      mudou
    );

    const listaRelacoes = U.lista(
      $('[data-lista="relacoes"]', raiz),
      d.sobre.relacoes,
      {
        adicionar: 'Adicionar relação',
        vazio: 'Nenhuma relação registrada.',
        campos: [
          { k: 'nome', label: 'Nome' },
          { k: 'vinculo', label: 'Vínculo', dica: 'Irmã, rival, mentor…' },
          { k: 'notas', label: 'Notas', tipo: 'textarea', largo: true, linhas: 2 }
        ]
      },
      mudou
    );

    $('[data-upload]', raiz).addEventListener('change', async (e) => {
      const arquivo = e.target.files[0];
      if (!arquivo) return;
      try {
        U.aviso('Enviando imagem…');
        d.sobre.imagem = await U.enviarImagem(arquivo, 'persona');
        $('[data-k="sobre.imagem"]', raiz).value = d.sobre.imagem;
        desenharRetrato();
        mudou();
        U.aviso('Imagem salva!', 'sucesso');
      } catch (erro) {
        U.aviso(App.traduzirErro(erro), 'erro');
      }
      e.target.value = '';
    });

    $('[data-remover-img]', raiz).addEventListener('click', () => {
      d.sobre.imagem = '';
      $('[data-k="sobre.imagem"]', raiz).value = '';
      desenharRetrato();
      mudou();
    });

    return {
      aplicar: (caminhos) => {
        caminhos.forEach((c) => {
          const input = $(`[data-k="${c}"]`, raiz);
          if (input) U.escreverValor(input, U.pegar(d, c));
        });
        if (caminhos.includes('sobre.imagem')) desenharRetrato();
        if (caminhos.includes('sobre.armas')) listaArmas.redesenhar();
        if (caminhos.includes('sobre.importantes')) listaImportantes.redesenhar();
        if (caminhos.includes('sobre.relacoes')) listaRelacoes.redesenhar();
        if (caminhos.includes('nome')) {
          const t = $('.nome-persona', raiz);
          if (t) t.textContent = d.nome || 'Persona sem nome';
        }
      }
    };
  };

  const listaLeitura = (itens, titulo, texto, sub) =>
    itens && itens.length
      ? `<div class="lista-leitura">${itens
          .map((i) => `<div class="item-leitura"><b>${esc(i[titulo] || '—')}</b>${sub && i[sub] ? ` <em>(${esc(i[sub])})</em>` : ''}<p>${esc(i[texto] || '')}</p></div>`)
          .join('')}</div>`
      : '<p class="vazio">Nada registrado.</p>';

  return { render };
})();
