window.Regras = (() => {
  const atributos = [
    { id: 'carne', nome: 'Carne', sigla: 'CAR', desc: 'Saúde do corpo: disposição física, resistência e vigor.' },
    { id: 'forca', nome: 'Força', sigla: 'FOR', desc: 'Potência dos músculos: integridade física e potência.' },
    { id: 'prontidao', nome: 'Prontidão', sigla: 'PRO', desc: 'Agilidade corporal: reflexos e flexibilidade.' },
    { id: 'determinacao', nome: 'Determinação', sigla: 'DET', desc: 'Manejo de emoções: habilidades sociais e força de vontade.' },
    { id: 'mente', nome: 'Mente', sigla: 'MEN', desc: 'Raciocínio rápido, memória e atenção aos detalhes.' }
  ];

  const aspectos = [
    { id: 'coragem', nome: 'Coragem', de: ['determinacao', 'mente'], desc: 'Força de vontade. Gasta-se para comprar sucessos, aumentar extremos e recuperar Estresse.' },
    { id: 'dor', nome: 'Dor', de: ['forca', 'prontidao'], desc: 'Potência dos golpes. Bônus de dano dos ataques e dano desarmado.' },
    { id: 'folego', nome: 'Fôlego', de: ['carne', 'determinacao'], desc: 'Recuperação. Quanto PE é curado em descansos e outros efeitos.' },
    { id: 'protecao', nome: 'Proteção', de: ['carne', 'prontidao'], desc: 'Dificuldade de ser acertado. Sucessos necessários para causar dano em você.' },
    { id: 'velocidade', nome: 'Velocidade', de: ['prontidao', 'determinacao'], desc: 'Mobilidade. Casas percorridas no turno e posição na Ordem de Ação.' }
  ];

  const conhecimentos = [
    { id: 'duelo', nome: 'Duelo', desc: 'Confronto: analisar adversários, procurar fraquezas ou terrenos vantajosos.' },
    { id: 'emocional', nome: 'Emocional', desc: 'Controlar as próprias emoções, manipulá-las ou manter a calma.' },
    { id: 'engenhosidade', nome: 'Engenhosidade', desc: 'Ações cuidadosas: furtividade, desarmar bombas, trabalhos manuais.' },
    { id: 'esforco', nome: 'Esforço', desc: 'Situações exaustivas: exercícios, resistir a efeitos nocivos, levantar pesos.' },
    { id: 'mistico', nome: 'Místico', desc: 'Fenômenos sobrenaturais, temas paranormais, o além da compreensão.' },
    { id: 'mundo', nome: 'Mundo', desc: 'Sobrevivência: domar animais, lidar com o ambiente, identificar plantas.' },
    { id: 'rastro', nome: 'Rastro', desc: 'Atenção: captar sentidos, encontrar o que procura, notar detalhes ocultos.' },
    { id: 'reflexos', nome: 'Reflexos', desc: 'Agilidade: acrobacias, esquivas e velocidade de reação.' },
    { id: 'saber', nome: 'Saber', desc: 'Aprendizado: lembrar de algo, aprender um tema, realizar estudos.' },
    { id: 'social', nome: 'Social', desc: 'Convencer, influenciar emoções alheias, manipular como te enxergam.' }
  ];

  const papeis = [
    { id: 'age', nome: 'Quem Age', resumo: 'A principal arma do grupo, enfrentando as ameaças de frente.', limite: 15, conh: ['duelo', 'engenhosidade', 'esforco', 'mundo', 'rastro', 'reflexos'], inicial: 'Voracidade (Efeito Passivo)\nNa primeira vez na cena de Combate em que você causar dano, dobre sua Dor.' },
    { id: 'comanda', nome: 'Quem Comanda', resumo: 'O vínculo do grupo, liderando criaturas para combater as adversidades.', limite: 10, conh: ['duelo', 'emocional', 'esforco', 'mistico', 'mundo', 'social'], inicial: 'Companhia (Efeito Passivo)\nAdquire uma Companhia (confira "Criando Companhias").' },
    { id: 'cuida', nome: 'Quem Cuida', resumo: 'O suporte do grupo, mantendo todos de pé.', limite: 10, conh: ['emocional', 'esforco', 'mistico', 'mundo', 'saber', 'social'], inicial: 'Ajudar os Necessitados (2PA)\nRecupera PE igual à metade da sua Mente de um alvo adjacente, ou divide entre dois alvos adjacentes. Pode ser usada entre Cenas de Descanso um número de vezes igual ao seu Fôlego + 1.' },
    { id: 'produz', nome: 'Quem Produz', resumo: 'O recurso do grupo, produzindo itens diversos.', limite: 15, conh: ['engenhosidade', 'esforco', 'mistico', 'mundo', 'rastro', 'saber'], inicial: 'Gambiarra (3PA)\nAplica uma modificação em um Equipamento Carregado em distância 1 (seu ou de um aliado). A modificação não pode ter custo de fabricação maior que 2, mas não os consome.' },
    { id: 'protege', nome: 'Quem Protege', resumo: 'A defesa do grupo, protegendo todos do mal.', limite: 20, conh: ['duelo', 'esforco', 'mundo', 'rastro', 'reflexos', 'saber'], inicial: 'Escudo Humano (Efeito Passivo)\nSempre que uma Persona atrás de você na fila sofrer PE de Testes de Combate, reduza-o em metade da sua Carne.' },
    { id: 'resolve', nome: 'Quem Resolve', resumo: 'A carta na manga do grupo, auxiliando em diversas situações.', limite: 15, conh: ['duelo', 'emocional', 'esforco', 'reflexos', 'saber', 'social'], inicial: 'Dar uma Mãozinha (Efeito Passivo)\nApós uma Persona falhar em um Teste, você pode sofrer 2 PE e gastar 1 PA para rolar 1d6. Com 5 ou 6, a falha torna-se um sucesso.' },
    { id: 'sabe', nome: 'Quem Sabe', resumo: 'A fonte de conhecimento do grupo, sabendo de tudo um pouco.', limite: 10, conh: ['duelo', 'engenhosidade', 'mistico', 'mundo', 'rastro', 'saber'], inicial: 'Repertório de Conhecimento (Efeito Passivo)\nApós você ou um aliado realizar um teste, você pode gastar 1 PA para adicionar metade da sua Mente ao resultado de um dado rolado.' }
  ];

  const motivacoes = [
    { id: 'ideal', nome: 'Alcançar o Ideal', desc: 'O desejo de tornar seus sonhos reais.' },
    { id: 'encontrar', nome: 'Encontrar Aquilo', desc: 'A busca por algo ou alguém que você deseja encontrar.' },
    { id: 'retribuir', nome: 'Retribuir', desc: 'Retribuir ao mundo o bem ou o mal que sofreu no passado.' },
    { id: 'salvar', nome: 'Salvar Aquilo', desc: 'Manter algo importante em segurança.' },
    { id: 'regras', nome: 'Seguir as Regras', desc: 'A convicção em um código moral, ético, religião ou lei.' },
    { id: 'redimir', nome: 'Se Redimir', desc: 'Reescrever ou apagar um acontecimento passado.' },
    { id: 'outra', nome: 'Outra (combinada com Quem Narra)', desc: 'Uma motivação criada junto com Quem Narra.' }
  ];

  const regioes = [
    { id: 'torso', nome: 'Torso' },
    { id: 'bracoDireito', nome: 'Braço Direito' },
    { id: 'bracoEsquerdo', nome: 'Braço Esquerdo' },
    { id: 'pernaDireita', nome: 'Perna Direita' },
    { id: 'pernaEsquerda', nome: 'Perna Esquerda' }
  ];

  const mazelas = [
    { id: 'carne-fraca', nome: 'Carne Fraca', efeito: 'Na próxima vez que sofrer dano, dobra a quantidade recebida. Some após sofrer dano.' },
    { id: 'ferida', nome: 'Ferida', efeito: 'Ao final de cada turno ou Cena, sofre 3 PE por Ferida acumulada. Remove com Kit de Primeiros Socorros (2PA).' },
    { id: 'fome', nome: 'Fome', efeito: 'Ao recuperar Estresse, recupera só metade, exceto por alimentos. Remove ao comer.' },
    { id: 'jura-de-morte', nome: 'Jura de Morte', efeito: 'Testes de Combate contra você ficam mais fáceis; adversários são obrigados a te atacar.' },
    { id: 'lentidao', nome: 'Lentidão', efeito: 'Velocidade pela metade (mín. 1). "Escapar" e "Esquivar" ficam mais difíceis. Some após Descanso.' },
    { id: 'nausea', nome: 'Náusea', efeito: 'Testes físicos e de Combate com Dificuldade Aumentada. Não gasta PA fora do turno.' },
    { id: 'no-chao', nome: 'No Chão', efeito: 'Atacar você fica mais fácil e seus ataques mais difíceis. Remove com "Mover" (2PA).' },
    { id: 'no-escuro', nome: 'No Escuro', efeito: 'Todos os seus testes ficam mais difíceis e você recebe Pavor. Remove ao acender uma Fonte de Luz.' },
    { id: 'pavor', nome: 'Pavor', efeito: '-3 PA. Testes contra a origem do Pavor ficam mais difíceis. Remove com "Acalmar".' },
    { id: 'pegando-fogo', nome: 'Pegando Fogo', efeito: 'Sofre 2 PE e recebe Ferida; +2 PE ao final de cada turno. Apagar custa 2PA.' },
    { id: 'sem-folego', nome: 'Sem Fôlego', efeito: 'Todas as ações custam +1 PA e não pode se mover. Remove com teste de Esforço (2PA).' },
    { id: 'sem-reacao', nome: 'Sem Reação', efeito: 'Proteção vai a 0, não gasta PA no próximo turno e falha em qualquer teste.' }
  ];

  const arquetipos = [
    { id: 'ardilosa', nome: 'Ardilosa', desc: 'Evita o combate direto, usando ataques pelas costas e artimanhas.', hab: 'Esguia (Efeito Passivo) ★\nEnquanto essa Ameaça não sofrer PE por um ataque, todos os Testes de Combate realizados contra ela têm Dificuldade Aumentada.' },
    { id: 'atiradora', nome: 'Atiradora', desc: 'Prefere combater à distância, na retaguarda.', hab: 'Distante (Efeito Passivo) ★\nEnquanto estiver na Casa 3 ou além na sua Fileira de Combate, realiza Testes de Combate com Dificuldade Reduzida.' },
    { id: 'catalisadora', nome: 'Catalisadora', desc: 'Auxilia aliadas ou atrapalha adversários.', hab: 'Sinergia (Efeito Passivo) ★\nNo início de cada Cena de Combate, essa Ameaça e todas as outras presentes recebem 1 ponto de Coragem.' },
    { id: 'comandante', nome: 'Comandante', desc: 'Lidera outras em combate, fortalecendo-se com lacaios.', hab: 'Bem Acompanhada (Efeito Passivo) ★\nNo início da Cena de Combate, ganha bônus de Proteção igual ao número de outras Ameaças aliadas na Cena.' },
    { id: 'fracote', nome: 'Fracote', desc: 'Fraca sozinha, mas cresce em número.', hab: 'Quanto Mais, Melhor (Efeito Passivo) ★\nAo iniciar o Combate, a Velocidade de todas as Fracotes torna-se igual à maior Velocidade entre elas.' },
    { id: 'numerica', nome: 'Numérica', desc: 'Várias criaturas agindo como uma só (hordas, enxames).', hab: 'Inconvenientes (Efeito Passivo) ★\nAo determinar a Ordem de Ação, todas as Personas sofrem PE igual ao número de Ameaças Numéricas na Cena (uma vez por Ordem de Ação).' },
    { id: 'resiliente', nome: 'Resiliente', desc: 'Fortificada, com grande resistência a danos.', hab: 'Resistente (Efeito Passivo) ★\nAntes de receber PE, pode gastar 1 PA para reduzir a quantidade em 5 (podendo chegar a 0).' },
    { id: 'sanguinaria', nome: 'Sanguinária', desc: 'Focada em causar o máximo de dano possível.', hab: 'Predadora (Efeito Passivo) ★\nAntes de rolar o dano pela primeira vez no turno contra um alvo, pode gastar 1 PA para aumentá-lo em +5.' }
  ];

  const tamanhos = [
    { id: 'pequeno', nome: 'Pequeno', desc: 'Até 1 metro. Ocupa 1 Casa.' },
    { id: 'medio', nome: 'Médio', desc: 'Até 2 metros. Ocupa 1 Casa.' },
    { id: 'largo', nome: 'Largo', desc: 'Até 5 metros. Ocupa 2 Casas.' },
    { id: 'grande', nome: 'Grande', desc: 'Até 10 metros. Ocupa 3 Casas.' },
    { id: 'enorme', nome: 'Enorme', desc: 'Até 50 metros. Ocupa 4 Casas.' }
  ];

  const danoMedio = {
    1: { ataque: '2d4 ou 1d8', habilidade: '1d6' },
    2: { ataque: '2d6 ou 1d12', habilidade: '2d4 ou 1d8' },
    3: { ataque: '4d4 ou 2d8', habilidade: '1d10' },
    4: { ataque: '2d10 ou 1d20', habilidade: '2d6 ou 1d12' },
    5: { ataque: '4d6 ou 2d12', habilidade: '4d4 ou 2d8' },
    6: { ataque: '4d10 ou 2d20', habilidade: '2d10 ou 1d20' }
  };

  const dificuldadesMissao = [
    { id: 'facil', nome: 'Fácil', partidas: 'até 2 partidas', evolucoes: 1 },
    { id: 'media', nome: 'Média', partidas: '3 a 5 partidas', evolucoes: 2 },
    { id: 'dificil', nome: 'Difícil', partidas: '6 a 10 partidas', evolucoes: 3 }
  ];

  const tiposCena = [
    { id: 'interacao', nome: 'Interação' },
    { id: 'combate', nome: 'Combate' },
    { id: 'tensao', nome: 'Tensão' },
    { id: 'descanso', nome: 'Descanso' }
  ];

  const dificuldades = [
    { id: 'reduzida', nome: 'Reduzida', alvo: 10 },
    { id: 'normal', nome: 'Normal', alvo: 13 },
    { id: 'aumentada', nome: 'Aumentada', alvo: 16 }
  ];

  const metade = (v) => Math.floor((Number(v) || 0) / 2);

  const aspectoBase = (atr, aspecto) => {
    const a = aspectos.find((x) => x.id === aspecto);
    return Math.floor(((Number(atr[a.de[0]]) || 0) + (Number(atr[a.de[1]]) || 0)) / 2);
  };

  const papel = (id) => papeis.find((p) => p.id === id);

  const classificar = (dado, total, dificuldade) => {
    if (dado === 1) return { id: 'falha-extrema', nome: 'Falha Extrema', sucesso: false, nivel: 2 };
    if (total >= 20) return { id: 'sucesso-extremo', nome: 'Sucesso Extremo', sucesso: true, nivel: 2 };
    const alvo = (dificuldades.find((d) => d.id === dificuldade) || dificuldades[1]).alvo;
    if (total >= alvo) return { id: 'sucesso-regular', nome: 'Sucesso Regular', sucesso: true, nivel: 1 };
    return { id: 'falha-regular', nome: 'Falha Regular', sucesso: false, nivel: 1 };
  };


  const PA_POR_TURNO = 5;

  const acoes = [
    { id: 'acalmar', nome: 'Acalmar', icone: '☾', pa: 4, resumo: 'Remove a mazela “pavor” de uma persona.', desc: 'Remove a mazela “pavor” de uma persona. Se o próprio afetado estiver realizando a ação, realiza-se um teste de Emocional. Se outra persona estiver fazendo essa ação, realiza-se um teste de Social.', teste: { tipo: 'conhecimento', variantes: [{ id: 'si', nome: 'Em si mesma (Emocional)', conh: 'emocional' }, { id: 'outra', nome: 'Em outra persona (Social)', conh: 'social' }] } },
    { id: 'acelerar', nome: 'Acelerar', icone: '»', pa: 4, resumo: 'Dobra sua velocidade até o fim do próximo turno.', desc: 'A persona corre o máximo que conseguir, dobrando sua velocidade até o final do seu próximo turno.', teste: null },
    { id: 'ajudar', nome: 'Ajudar', icone: '✚', pa: 1, foraTurno: true, resumo: '+1 em qualquer teste de outra persona.', desc: 'A persona ajuda outra, concedendo um bônus de +1 na rolagem de qualquer teste. Pode ser realizada por mais de um jogador e pode ser feita fora do turno.', teste: null },
    { id: 'analisar', nome: 'Analisar', icone: '⌕', pa: 2, resumo: 'Teste de Duelo; sucesso deixa o alvo “Analisado”.', desc: 'A persona analisa um alvo realizando um teste de Duelo. Se tiver sucesso, o inimigo ganha o efeito “Analisado”, que garante ao atacante a chance de transformar 1 falha regular em 1 sucesso regular.', teste: { tipo: 'conhecimento', conh: 'duelo' }, efeito: 'analisado' },
    { id: 'atacar', nome: 'Atacar', icone: '⚔︎', pa: 2, resumo: 'Realiza um teste de combate.', desc: 'Realiza um teste de combate: role um d20 por região arriscada e reduza a Proteção do alvo.', teste: { tipo: 'combate' } },
    { id: 'conjunto', nome: 'Ataque conjunto', icone: '✠', pa: 2, resumo: 'Todas as personas unem forças num único ataque.', desc: 'Todas as personas se unem para realizar um único ataque. No turno de cada uma delas na mesma rodada, gastam 2 PA para preparar essa ação. Na rodada seguinte, qualquer uma das personas que tenha preparado essa ação pode gastar 4 PA para realizá-la. O ataque recebe um bônus de +1 para cada persona envolvida e, caso reduza a Proteção do inimigo a 0, a Dor de todas as personas envolvidas é somada ao dano original.', opcoes: [{ id: 'preparar', nome: 'Preparar (2 PA)', pa: 2, teste: null }, { id: 'realizar', nome: 'Realizar (4 PA)', pa: 4, teste: { tipo: 'combate' } }] },
    { id: 'comandar', nome: 'Comandar', icone: '⚑', pa: 1, resumo: 'Manda a companhia realizar um teste de até 2 PA.', desc: 'A persona comanda sua companhia a realizar um teste com custo original de até 2 PA, mediante coesão narrativa. Só pode ser realizada por Quem Comanda.', restrito: 'Só pode ser realizada por Quem Comanda.', teste: null },
    { id: 'distrair', nome: 'Distrair', icone: '✦', pa: 2, resumo: 'Teste de Social; chama a atenção de um alvo por 1 turno.', desc: 'A persona tenta distrair um alvo, chamando sua atenção de algum modo. Isso ocorre por meio de um teste de Social. Se passar, testes realizados contra você são feitos com dificuldade reduzida, mas contra outras personas são feitos com dificuldade aumentada. Dura 1 turno.', teste: { tipo: 'conhecimento', conh: 'social' } },
    { id: 'escapar', nome: 'Escapar', icone: '↯', pa: 2, resumo: 'Teste complexo para fugir do conflito (2 a 5 PA).', desc: 'A persona tenta fugir de um conflito realizando um teste complexo. Pode gastar 5 PA em vez de 2 para realizar o teste e dobrar a quantidade de sucessos obtidos. Testes complexos são uma série de testes de Conhecimento que precisam acumular uma quantia de sucessos determinada por Quem Narra.', opcoes: [{ id: 'normal', nome: 'Normal (2 PA)', pa: 2 }, { id: 'dobro', nome: 'Dobrar sucessos (5 PA)', pa: 5 }], teste: { tipo: 'complexo' } },
    { id: 'esconder', nome: 'Esconder', icone: '◌', pa: 2, resumo: 'Teste de Engenhosidade; fica fora de alcance por 1 turno.', desc: 'A persona se esconde realizando um teste de Engenhosidade. Enquanto estiver escondida, não pode ser alvo de ataques ou habilidades. Dura 1 turno. Para perceber um ser escondido, realiza-se um teste de Rastro.', teste: { tipo: 'conhecimento', conh: 'engenhosidade' } },
    { id: 'esquivar', nome: 'Esquivar', icone: '↺', pa: 2, foraTurno: true, resumo: 'Teste de Reflexos; sucesso evita o dano. Vale fora de turno.', desc: 'A persona se esquiva de um ataque iminente, realizando um teste de Reflexos. Se tiver sucesso, evita o dano. Pode ser usada fora de turno.', teste: { tipo: 'conhecimento', conh: 'reflexos' } }
  ];

  const calcularAmeaca = (d) => {
    const nivel = Math.min(6, Math.max(1, Number(d.nivel) || 1));
    const base = d.limiteBase === 'determinacao' ? Number(d.atributos?.determinacao) || 0 : Number(d.atributos?.carne) || 0;
    const lme = nivel * 10 + base + (Number(d.limiteExtra) || 0);
    const maxRegioes = nivel + 9;
    const regioesTotal = Math.min(maxRegioes, Math.max(1, Number(d.regioes) || 1));
    const maxIntrinsecas = nivel;
    const intrinsecas = Math.min(maxIntrinsecas, regioesTotal, Math.max(1, Number(d.intrinsecas) || 1));
    const limiar = Math.max(1, Math.floor(lme / regioesTotal));
    const maxHabilidades = Math.max(1, nivel + 3 - (intrinsecas - 1));
    const pe = Math.max(0, Number(d.peAtual) || 0);
    const perdidas = Math.min(regioesTotal - intrinsecas, Math.floor(pe / limiar));
    return { nivel, lme, maxRegioes, regioesTotal, maxIntrinsecas, intrinsecas, limiar, maxHabilidades, pe, perdidas, restantes: regioesTotal - perdidas, derrotada: pe >= lme };
  };

  return { atributos, aspectos, conhecimentos, papeis, motivacoes, regioes, mazelas, arquetipos, tamanhos, danoMedio, dificuldadesMissao, tiposCena, dificuldades, metade, aspectoBase, papel, classificar, calcularAmeaca, acoes, PA_POR_TURNO };
})();
