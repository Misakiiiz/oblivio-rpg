window.Tutorial = (() => {
  const { esc, $$ } = U;
  const R = Regras;

  const tabelaAcerto = `
    <table class="tabela">
      <thead><tr><th>Resultado</th><th>Reduzida</th><th>Normal</th><th>Aumentada</th></tr></thead>
      <tbody>
        <tr class="r-fe"><td>Falha Extrema</td><td colspan="3">dado natural 1</td></tr>
        <tr class="r-fr"><td>Falha Regular</td><td>2 – 9</td><td>2 – 12</td><td>2 – 15</td></tr>
        <tr class="r-sr"><td>Sucesso Regular</td><td>10 – 19</td><td>13 – 19</td><td>16 – 19</td></tr>
        <tr class="r-se"><td>Sucesso Extremo</td><td colspan="3">total 20 ou mais</td></tr>
      </tbody>
    </table>`;

  const jogador = [
    {
      titulo: 'Como usar este site',
      aberto: true,
      html: `
        <ol class="passos">
          <li><b>Ficha</b> — preencha sua Persona. Tudo é salvo sozinho alguns instantes depois de você digitar (veja o aviso "Tudo salvo" no topo).</li>
          <li><b>Sobre a Persona</b> — envie um retrato, escreva a backstory e registre coisas importantes e relações.</li>
          <li><b>Combate</b> — escolha uma ação do turno (com PA, custo e regras), faça testes de combate escolhendo as regiões arriscadas, acompanhe a Proteção dos alvos e aplique o PE direto na sua ficha.</li>
          <li><b>Mesa</b> — o tabuleiro da sessão. Adicione seu personagem com uma imagem, arraste-o pelo mapa, meça distâncias com a <b>Régua</b>, declare a <b>ação</b> do seu turno (ela aparece sobre o seu token para todos) e role dados que giram na tela.</li>
          <li><b>Dados</b> — faça testes de Conhecimento e de Combate ou rolagens livres. Todas as rolagens aparecem no <b>Histórico da Mesa</b>, em tempo real, para todo mundo.</li>
          <li>Na Ficha, cada Conhecimento tem um botão <b>Rolar</b>: ele já soma o +2 de especialização e o bônus.</li>
          <li>A mestre vê e pode editar sua ficha inteira, inclusive segredos, em tempo real. Quando ela mudar algo, você recebe um aviso e o valor atualiza sozinho.</li>
        </ol>`
    },
    {
      titulo: 'Criando sua Persona, passo a passo',
      html: `
        <ol class="passos">
          <li><b>Conceito e Motivação.</b> Toda Persona tem uma Motivação — algo que faria de tudo para alcançar. Escolha um arquétipo: ${R.motivacoes
            .slice(0, 6)
            .map((m) => `<i>${esc(m.nome)}</i>`)
            .join(', ')}. Agir pela Motivação de forma interessante pode render até 3 pontos de Coragem por partida.</li>
          <li><b>Papel de Persona.</b> Escolha entre os 7 papéis. Ele define o limite de Estresse base, os Conhecimentos sugeridos e sua Habilidade Principal (o site preenche sozinho).</li>
          <li><b>Atributos.</b> Distribua <b>10 pontos</b> entre Carne, Força, Prontidão, Determinação e Mente (cada um de 0 a 10).</li>
          <li><b>Aspectos Derivados.</b> São calculados automaticamente: a soma de dois atributos dividida por 2, arredondando para baixo.</li>
          <li><b>Conhecimentos.</b> Marque 3 entre os sugeridos pelo seu papel (◆) e mais uma quantidade igual à metade da sua Mente, entre todos os 10.</li>
          <li><b>Corpo.</b> Escolha quantas regiões tem (1 a 5, geralmente com o Torso). Some o limite do papel com sua Carne <i>ou</i> Determinação e divida o total entre as regiões (mínimo 1 em cada).</li>
          <li><b>Habilidades.</b> Além da inicial, escolha 1 Habilidade Única do seu papel ou 1 Habilidade Geral.</li>
        </ol>`
    },
    {
      titulo: 'Os Papéis',
      html: `<div class="cartoes-tutorial">${R.papeis
        .map(
          (p) => `<div class="cartao-tutorial"><h4>${esc(p.nome)}</h4><p>${esc(p.resumo)}</p><p><b>Limite:</b> ${p.limite} + Carne ou Determinação</p><p><b>Conhecimentos:</b> ${p.conh
            .map((id) => esc(R.conhecimentos.find((k) => k.id === id).nome))
            .join(', ')}</p></div>`
        )
        .join('')}</div>`
    },
    {
      titulo: 'Atributos e Aspectos',
      html: `
        <div class="duas-colunas">
          <div><h4>Atributos</h4><ul>${R.atributos.map((a) => `<li><b>${esc(a.nome)}</b> — ${esc(a.desc)}</li>`).join('')}</ul></div>
          <div><h4>Aspectos Derivados</h4><ul>${R.aspectos
            .map((a) => `<li><b>${esc(a.nome)}</b> (${a.de.map((x) => esc(R.atributos.find((t) => t.id === x).nome)).join(' + ')}) ÷ 2 — ${esc(a.desc)}</li>`)
            .join('')}</ul></div>
        </div>`
    },
    {
      titulo: 'Fazendo Testes',
      html: `
        <p>Quando uma ação tem risco, Quem Narra pede um teste e diz a dificuldade. Role <b>1d20</b>, some <b>+2</b> se o Conhecimento for especializado e compare com a tabela:</p>
        ${tabelaAcerto}
        <p><b>Testes Disputados:</b> os dois lados rolam; vence o maior total (empate: vence quem provocou o teste).</p>
        <p><b>Testes Complexos:</b> uma série de testes em que é preciso juntar um número de sucessos dentro de um prazo.</p>
        <p><b>Forçar o Teste:</b> depois de falhar (antes de Quem Narra descrever a consequência), some <b>+1d4</b> ao total sofrendo PE: 2 PE em Combate ou Conhecimento especializado; 4 PE em Conhecimento não especializado.</p>`
    },
    {
      titulo: 'Combate',
      html: `
        <ul>
          <li>A ordem de ação vai da maior para a menor <b>Velocidade</b>. Cada um tem até <b>5 PA</b> por rodada (não acumulam).</li>
          <li>Para atacar, escolha quantas <b>regiões</b> arriscar e role essa quantidade de d20 na dificuldade Normal.</li>
          <li>Cada <b>Sucesso Regular</b> reduz 1 da Proteção do alvo; <b>Extremo</b> reduz 2.</li>
          <li>Cada <b>Falha</b> causa PE em uma das regiões arriscadas: 1 (Regular) ou 2 (Extrema). Região cheia não pode ser arriscada.</li>
          <li>Proteção chegou a 0? O alvo sofre PE igual à sua <b>Dor</b> + bônus de dano da arma. Enquanto estiver em 0, sofre dano de qualquer ataque sem teste.</li>
          <li>A Proteção volta ao máximo no começo do turno de cada um. Ataque desarmado: alcance 1, sem bônus de dano.</li>
        </ul>`
    },
    {
      titulo: 'Coragem',
      html: `
        <table class="tabela"><thead><tr><th>Uso</th><th>Custo</th></tr></thead><tbody>
          <tr><td><b>Comprar Sucessos</b> — transforma uma falha em Sucesso Regular.</td><td>1 por Falha Regular, 2 por Falha Extrema</td></tr>
          <tr><td><b>Aumentar Extremo</b> — um Sucesso Extremo conta como 2 sucessos adicionais.</td><td>1 por Sucesso Extremo</td></tr>
          <tr><td><b>Recuperar Estresse</b> — recupera PE igual ao seu Fôlego.</td><td>1 por uso</td></tr>
        </tbody></table>
        <p>Usar Coragem não custa PA, mas só pode ser feito no seu turno. Zerar a Coragem causa a mazela <b>Pavor</b>.</p>`
    },
    {
      titulo: 'Estresse, Fora de Ação e Descanso',
      html: `
        <ul>
          <li>Ferimentos e cansaço viram <b>Pontos de Estresse (PE)</b>, que você distribui entre suas regiões (ou equipamentos carregados).</li>
          <li>Quando o <b>Torso</b> enche, a Persona fica <b>Fora de Ação</b>: ganha No Chão e Sem Reação e rola um Fardo. Na terceira vez na mesma partida, ela morre.</li>
          <li><b>Descanso</b> recupera PE: Precário = Fôlego · Básico = Fôlego + 5 · Cômodo = Fôlego + 10. Os botões de descanso na Ficha fazem isso por você, tirando PE das regiões mais machucadas primeiro.</li>
        </ul>`
    },
    {
      titulo: 'Mazelas',
      html: `<div class="cartoes-tutorial">${R.mazelas.map((m) => `<div class="cartao-tutorial"><h4>${esc(m.nome)}</h4><p>${esc(m.efeito)}</p></div>`).join('')}</div>`
    }
,    {
      titulo: 'Testes, combate e ações',
      html: `
        <h4>Testes de Conhecimento</h4>
        <ul>
          <li>São sempre feitos com <b>1d20</b>. Se o Conhecimento for <b>especializado</b>, soma-se <b>+2</b>.</li>
          <li>Todo teste pode ser <b>forçado</b>: adicione <b>1d4</b> ao resultado. Forçar custa Estresse: <b>2 PE</b> para Conhecimentos especializados e <b>4 PE</b> para os não especializados. No site, o botão <i>Forçar teste</i> já pergunta em qual região aplicar o PE.</li>
        </ul>
        <h4>Testes de Combate</h4>
        <ul>
          <li>A quantidade de d20 é igual à quantidade de <b>regiões arriscadas</b> (mínimo 1).</li>
          <li>Cada <b>sucesso regular</b> reduz a Proteção do adversário em 1 e cada <b>sucesso extremo</b> em 2.</li>
          <li>Cada <b>fracasso</b> causa Estresse na persona igual ao nível do fracasso: falha regular = 1 PE, falha extrema = 2 PE.</li>
          <li>Se uma região alcança o máximo de PE, ela <b>não pode mais ser arriscada</b>.</li>
        </ul>
        <h4>Proteção</h4>
        <ul>
          <li>Ao ser reduzida, a Proteção permanece assim até o próximo turno do indivíduo, quando volta ao valor total.</li>
          <li>Com a Proteção em 0, o ser fica <b>exposto</b> e pode ser ferido. Não é preciso testar para atingir seres expostos: o dano é rolado automaticamente.</li>
          <li>Todo dano é o <b>valor da arma somado ao Aspecto Dor</b> de quem ataca.</li>
        </ul>
        <ol class="passos">
          <li>Escolha quantas regiões arriscar.</li>
          <li>Role uma quantia de d20s igual a essa quantia.</li>
          <li>Reduza a Proteção inimiga (1 para sucessos e 2 para extremos).</li>
          <li>A persona recebe PE a cada falha.</li>
          <li>Proteção zerada: role o dano.</li>
          <li>A Proteção se recupera totalmente no começo do turno do indivíduo.</li>
        </ol>
        <h4>Ações do turno (${R.PA_POR_TURNO} PA)</h4>
        <p>Cada jogador tem <b>${R.PA_POR_TURNO} PA</b> para usar no seu turno e <b>nenhuma ação pode ser feita 2 vezes no mesmo turno</b>. Na aba <b>Combate</b> você escolhe a ação, o site desconta os PA e já abre a rolagem certa.</p>
        <div class="cartoes-tutorial">${R.acoes
          .map((a) => `<div class="cartao-tutorial"><h4>${a.icone} ${esc(a.nome)} <small>(${a.id === 'escapar' ? '2 a 5' : a.id === 'conjunto' ? '2 ou 4' : a.pa} PA)</small></h4><p>${esc(a.desc)}</p></div>`)
          .join('')}</div>`
    }
  ];

  const mestre = [
    {
      titulo: 'Como usar o painel da mestre',
      aberto: true,
      html: `
        <ol class="passos">
          <li><b>Jogadores</b> — lista todas as Personas com retrato, papel e Estresse. Clique em uma para abrir a ficha e a história completas e <b>editar ao vivo</b>: o que você mudar aparece na hora na tela do jogador, e o que ele mudar aparece para você.</li>
          <li><b>Combate</b> — as ações e testes de combate para as Ameaças, com painel de Proteção dos alvos (dá para importar suas Ameaças), dano automático em alvos expostos e efeito Analisado.</li>
          <li><b>Mesa</b> — monte cenas com imagem de fundo e grade, adicione tokens (jogadores, ameaças, NPCs, ocultos ou visíveis), escolha qual cena os jogadores veem em <b>Cenário → Mostrar aos jogadores</b>, e role dados animados.</li>
          <li><b>Campanhas</b> — crie uma pasta por campanha e arraste os jogadores para dentro dela. Também dá para ligar cada sessão a uma campanha.</li>
          <li><b>Usuários</b> — veja todas as contas, crie novas, edite nome, usuário, papel e senha, ou exclua. Mostra as senhas que você definiu.</li>
          <li><b>Sobre a Persona</b> dos jogadores tem uma área de <b>Armas</b> (foto, descrição e dano) que você também pode ver e editar.</li>
          <li><b>Sessões</b> — crie o roteiro de cada partida: missão, cenas, NPCs, locais, pistas, recompensas e notas pós-sessão. Salva sozinho.</li>
          <li><b>Ameaças</b> — crie inimigos com o assistente que calcula LME, Limiar, Regiões e limite de Habilidades. Cada ameaça tem um rastreador de PE para usar no combate.</li>
          <li><b>Dados</b> — seus dados ficam <b>escondidos dos jogadores</b> por padrão. Marque <b>Aparecer na mesa</b> quando quiser que todos vejam a rolagem. O botão <b>Limpar</b> apaga o histórico da mesa.</li>
          <li>Para adicionar outra mestre, ela cria a conta informando o <b>código da mestre</b> configurado no Supabase.</li>
        </ol>`
    },
    {
      titulo: 'Missões e Sessões',
      html: `
        <p>Defina um objetivo claro, mas permita caminhos diferentes. Prepare finais alternativos — a história é escrita pelas escolhas dos jogadores.</p>
        <table class="tabela"><thead><tr><th>Dificuldade</th><th>Duração</th><th>Evoluções</th></tr></thead><tbody>
          ${R.dificuldadesMissao.map((m) => `<tr><td>${esc(m.nome)}</td><td>${esc(m.partidas)}</td><td>${m.evolucoes}</td></tr>`).join('')}
        </tbody></table>
        <p>Antes de começar, tenha clareza sobre <b>o que o Oblívio representa</b> na sua história — e o que é a <b>luz</b> que empodera os jogadores.</p>`
    },
    {
      titulo: 'Tipos de Cena',
      html: `
        <ul>
          <li><b>Interação</b> — os jogadores interpretam, conversam, investigam e viajam.</li>
          <li><b>Combate</b> — turnos por Velocidade, 5 PA por rodada, contra uma ou várias ameaças.</li>
          <li><b>Tensão</b> — apuros fora do combate (fugas, desabamentos), resolvidos com Testes Complexos em grupo.</li>
          <li><b>Descanso</b> — recuperação de PE conforme a qualidade: Precário (Fôlego), Básico (Fôlego + 5), Cômodo (Fôlego + 10).</li>
        </ul>`
    },
    {
      titulo: 'Criando Ameaças',
      html: `
        <ul>
          <li><b>Nível</b> de 1 a 6. Um grupo de 4 Personas enfrenta uma ameaça de 3º nível sem grandes dificuldades.</li>
          <li><b>LME</b> (Limite Máximo de Estresse) = Nível × 10 + Carne ou Determinação.</li>
          <li><b>Regiões</b>: máximo Nível + 9. <b>Intrínsecas</b> (nunca se perdem): de 1 até o Nível; cada uma além da primeira tira 1 Habilidade.</li>
          <li><b>Limiar</b> = LME ÷ Regiões (para baixo). A cada Limiar de PE acumulado, perde uma região não intrínseca.</li>
          <li><b>Habilidades</b>: até Nível + 3, contando as dos arquétipos (até 2 arquétipos).</li>
          <li>Ameaças sempre atacam com todas as regiões e <b>não sofrem PE ao falhar</b>.</li>
        </ul>
        <h4>Dano médio</h4>
        <table class="tabela"><thead><tr><th>Nível</th><th>Ataque</th><th>Habilidade</th></tr></thead><tbody>
          ${Object.entries(R.danoMedio).map(([n, v]) => `<tr><td>${n}º</td><td>${esc(v.ataque)}</td><td>${esc(v.habilidade)}</td></tr>`).join('')}
        </tbody></table>
        <h4>Dificuldade de combate (grupo de 5)</h4>
        <table class="tabela"><thead><tr><th></th><th>1º</th><th>2º</th><th>3º</th><th>4º</th><th>5º</th><th>6º</th></tr></thead><tbody>
          <tr><td>Regular</td><td>1–3</td><td>1–2</td><td>1</td><td>0</td><td>0</td><td>0</td></tr>
          <tr><td>Mediano</td><td>4–5</td><td>3–4</td><td>2</td><td>1</td><td>0</td><td>0</td></tr>
          <tr><td>Difícil</td><td>6+</td><td>5+</td><td>3</td><td>2</td><td>1–2</td><td>1</td></tr>
        </tbody></table>`
    },
    {
      titulo: 'Arquétipos e Tamanhos',
      html: `
        <div class="cartoes-tutorial">${R.arquetipos.map((a) => `<div class="cartao-tutorial"><h4>${esc(a.nome)}</h4><p>${esc(a.desc)}</p><p class="pre">${esc(a.hab)}</p></div>`).join('')}</div>
        <h4>Tamanhos</h4>
        <ul>${R.tamanhos.map((t) => `<li><b>${esc(t.nome)}</b> — ${esc(t.desc)}</li>`).join('')}</ul>`
    },
    {
      titulo: 'Regras rápidas para consultar na mesa',
      html: `${tabelaAcerto}
        <p>Coragem: comprar sucesso (1 por Falha Regular, 2 por Extrema), aumentar extremo (1), recuperar Fôlego em PE (1). Forçar teste: +1d4 por 2 ou 4 PE.</p>`
    }
  ];

  const render = (container, papel) => {
    const secoes = papel === 'mestre' ? mestre.concat(jogador.slice(1)) : jogador;
    container.innerHTML = `
      <div class="tutorial">
        <p class="introducao">A Luz se apagou… mas não enquanto você continuar de pé. Este guia resume as regras do <b>Oblívio RPG (Playtest 1.4)</b> e como usar o site.</p>
        ${secoes
          .map(
            (s) => `<details class="painel sanfona" ${s.aberto ? 'open' : ''}>
              <summary><h3>${esc(s.titulo)}</h3></summary>
              <div class="sanfona-corpo">${s.html}</div>
            </details>`
          )
          .join('')}
      </div>`;
    $$('details', container).forEach((d) => d.addEventListener('toggle', () => d.open && d.scrollIntoView({ block: 'nearest', behavior: 'smooth' })));
  };

  return { render };
})();
