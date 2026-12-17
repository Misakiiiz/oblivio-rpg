# Oblívio RPG — Mesa Online

Site de fichas, dados, sessões e ameaças para **Oblívio RPG (Playtest 1.4)**, conectado ao Supabase.

- **Jogadores:** Ficha, Sobre a Persona (retrato, backstory, coisas importantes, relações), Dados e Tutorial.
- **Mestre (Quem Narra):** Jogadores (todas as fichas em tempo real), Sessões, Ameaças, Dados (com rolagens secretas) e Tutorial.
- Todos entram com **usuário e senha**.

---

## 1. Criar o projeto no Supabase

1. Entre em <https://supabase.com> e crie um projeto novo (o plano gratuito basta).
2. Espere o projeto terminar de ser criado.

## 2. Criar as tabelas

1. No painel do projeto, abra **SQL Editor → New query**.
2. Cole todo o conteúdo do arquivo `supabase/schema.sql`.
3. **Antes de rodar**, troque `TROQUE-ESTE-CODIGO` por um código secreto só seu (ex.: `velas-apagadas-2026`). É com ele que a mestre cria a conta dela.
4. Clique em **Run**. Deve aparecer "Success".

> Pode rodar o script de novo sem problema; ele não apaga nada.

## 2.1 Edição ao vivo da mestre (se você já tinha rodado o schema antes)

Abra o **SQL Editor**, cole o conteúdo de `supabase/atualizacao-edicao-ao-vivo.sql` e clique em **Run**. Sem isso o site ainda funciona, mas se a mestre e o jogador editarem a mesma ficha ao mesmo tempo, quem salvar por último pode sobrescrever o outro. Com o script, cada campo é mesclado separadamente.

Confira também em **Database → Replication / Publications → supabase_realtime** se a tabela `fichas` está ligada (o schema já faz isso).

## 2.2 Campanhas, usuários e senhas (atualização v3)

Rode também `supabase/atualizacao-v3.sql` no SQL Editor (cria as tabelas `campanhas` e `credenciais`). Quem instalou do zero com o `schema.sql` novo já tem tudo.

## 2.3 Mesa de jogo (atualização v4)

Rode também `supabase/atualizacao-v4.sql` no SQL Editor (cria `mesas`, `mesa_tokens` e `mesa_acoes` e liga o tempo real). Quem instalou do zero com o `schema.sql` novo já tem tudo.

Na aba **Mesa**:
- **Mestra:** em *Cenário* envia a imagem de fundo (até 20 MB), ajusta o tamanho da casa, o alinhamento da grade e quanto vale cada casa (metros). Em *Tokens* cria jogadores, ameaças, NPCs e tokens ocultos. Cada cena é uma "mesa"; **Mostrar aos jogadores** escolhe qual cena eles veem.
- **Jogadores:** adicionam o próprio token (com imagem), movem só o próprio personagem, usam a régua e o ping, e declaram a ação do turno, que aparece sobre o token para todos.
- **Dados:** os dados rolam animados na tela de todos. Rolagens da mestra só aparecem para os outros se ela marcar **Aparecer na mesa**.
- Atalhos: V mover, R régua, P ping, Esc cancela. Alt+clique faz ping. Roda do mouse ou pinça dá zoom.

## 2.4 Combate e ações (atualização v5)

Não precisa rodar nenhum SQL novo. A aba **Combate** traz:
- as 11 ações do turno (Acalmar, Acelerar, Ajudar, Analisar, Atacar, Ataque conjunto, Comandar, Distrair, Escapar, Esconder, Esquivar), cada uma com custo em PA, regras e o teste certo já configurado;
- controle dos **5 PA** do turno, com bloqueio de ação repetida e botão **Novo turno** (restaura PA e Proteção);
- **Teste de Combate**: você escolhe as regiões a arriscar (regiões cheias ficam bloqueadas), o site rola um d20 por região, reduz a Proteção do alvo, e depois aplica o PE das falhas direto na ficha;
- **Alvos e Proteção**: acompanhe a Proteção dos inimigos, o efeito Analisado e o dano automático em alvos expostos (arma + Dor);
- **Forçar teste**: o botão já pergunta em qual região aplicar o PE (2 ou 4).

Os **PA, as ações feitas e a Proteção** de cada jogador ficam salvos na própria ficha. Na aba Combate, a mestra vê o painel **Turnos dos jogadores**, onde acompanha e altera PA, ações já feitas e Proteção ao vivo, e pode reiniciar o turno de qualquer um. A lista de alvos fica salva só no navegador de cada pessoa. Na aba **Mesa**, as ações também mostram o custo em PA e descontam do turno.

## 2.5 Senhas de todos os jogadores (atualização v7)

Rode `supabase/atualizacao-v7.sql` no SQL Editor (ou o `schema.sql` completo, que já inclui tudo, inclusive as tabelas da Mesa). Ele cria a função que guarda a senha de cada pessoa quando ela **cria a conta ou entra**. Depois disso, a aba **Usuários** da mestra mostra a senha de todo mundo, com opção de editar. Quem ainda não entrou depois da atualização aparece como "ainda não registrada" até o próximo login (ou até a mestra definir uma nova senha em Editar).

## 3. Desligar a confirmação por e-mail

Como o login é por **nome de usuário** (o site cria um e-mail interno), a confirmação precisa estar desligada:

**Authentication → Sign In / Providers → Email → desligue "Confirm email" → Save.**

## 4. Ligar o site ao Supabase

1. No Supabase, vá em **Project Settings → API** (ou **Data API / API Keys**).
2. Copie a **Project URL** e a chave **anon public**.
3. Abra `js/config.js` e preencha:

```js
window.OBLIVIO_CONFIG = {
  SUPABASE_URL: 'https://abcdefgh.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOi...',
  DOMINIO_LOGIN: 'oblivio-rpg.app'
};
```

A chave **anon** pode ficar no site: quem protege os dados são as regras de segurança (RLS) criadas pelo script. **Nunca** coloque a chave `service_role` aqui.

## 5. Colocar o site no ar

Qualquer hospedagem de site estático funciona. As mais fáceis:

- **Netlify Drop:** acesse <https://app.netlify.com/drop> e arraste a pasta inteira.
- **GitHub Pages:** suba a pasta para um repositório e ative Pages em *Settings → Pages*.
- **Vercel:** importe a pasta como projeto estático.

Para testar só no seu computador, basta abrir o `index.html` no navegador.

## 6. Primeiro acesso

1. **Mestre:** na tela inicial, clique em **Criar conta**, marque **"Sou a mestre"** e digite o código que você definiu no passo 2.
2. **Jogadores:** clicam em **Criar conta** e preenchem só nome, usuário e senha. A ficha é criada automaticamente.

Se alguém criou a conta de mestre sem o código, rode no SQL Editor:

```sql
update public.perfis set papel = 'mestre' where usuario = 'nome-de-usuario';
```

Para trocar o código da mestre depois:

```sql
update public.configuracao set valor = 'novo-codigo' where chave = 'codigo_mestre';
```

---

## 7. Publicar a função de usuários (necessário para criar, editar e excluir contas)

Criar, trocar a senha e excluir contas exige permissão de administrador do Supabase, que nunca pode ficar no site. Por isso essa parte roda numa **Edge Function**:

1. No painel do Supabase, abra **Edge Functions → Deploy a new function → Via Editor**.
2. Dê o nome exato **`admin-usuarios`**.
3. Apague o texto de exemplo e cole todo o conteúdo de `supabase/functions/admin-usuarios/index.ts`.
4. Clique em **Deploy**.
5. Abra a função, vá em **Details/Settings** e **desligue "Verify JWT"** (a própria função confere se quem chama é a mestre).

Pronto: a seção **Usuários** da mestre passa a funcionar. Se ela avisar que a função não foi publicada, repita os passos acima. Com a CLI: `supabase functions deploy admin-usuarios --no-verify-jwt`.

**Sobre as senhas:** o Supabase guarda as senhas embaralhadas e ninguém consegue lê-las. A tela Usuários mostra só as senhas **definidas pela mestre** (ao criar um usuário ou redefinir a senha), guardadas na tabela `credenciais`, que só a mestre consegue ler. Quem criou a própria conta aparece como "definida pelo próprio usuário"; para dar acesso de novo, use **Editar → nova senha**.

## Como funciona

| Recurso | Onde fica |
|---|---|
| Contas | Supabase Auth (usuário vira `usuario@oblivio-rpg.app` por dentro) |
| Perfis e papel (jogador/mestre) | tabela `perfis` |
| Ficha + Sobre a Persona | tabela `fichas` (uma por jogador, salva sozinha) |
| Sessões | tabela `sessoes` (só a mestre vê) |
| Ameaças | tabela `ameacas` (só a mestre vê) |
| Histórico de dados | tabela `rolagens` (tempo real; secretas só a mestre vê) |
| Campanhas (pastas) | tabela `campanhas` (só a mestre vê) |
| Senhas definidas pela mestre | tabela `credenciais` (só a mestre lê) |
| Criar/editar/excluir contas | Edge Function `admin-usuarios` |
| Retratos e fotos de armas | Storage, bucket público `imagens` |

**Quem vê o quê:** cada jogador só lê e edita a própria ficha. A mestre lê e edita todas as fichas, além de sessões, ameaças, campanhas e usuários. O histórico de dados é compartilhado com a mesa, mas as rolagens da mestre ficam ocultas a menos que ela marque **Aparecer na mesa**.

## Estrutura

```
index.html          telas de login e do app
css/style.css       visual (paleta Bordeaux Velvet, Heirloom Pearl, Baroque Brass, Forgotten Manuscript, Midnight Study)
js/config.js        URL e chave do Supabase
js/regras.js        regras do livro: papéis, atributos, mazelas, arquétipos, tabelas
js/util.js          utilidades (salvar, listas, upload, janelas)
js/ficha.js         ficha da Persona
js/sobre.js         Sobre a Persona
js/dados.js         rolagens e histórico
js/tutorial.js      tutorial de jogador e de mestre
js/mestre.js        jogadores, campanhas, sessões e ameaças
js/usuarios.js      gerenciar usuários e senhas
js/acoes.js         ações, PA e combate
js/mesa.js          mesa de jogo (mapa, tokens, régua, ações, dados 3D)
js/sync.js          edição ao vivo entre mestre e jogador
js/app.js           login, menu e navegação
supabase/schema.sql banco de dados e regras de segurança
supabase/functions/admin-usuarios/index.ts   função de administração de contas
```

## Problemas comuns

- **"Falta conectar o Supabase"** → o `js/config.js` não foi preenchido.
- **"Conta não confirmada"** → desligue "Confirm email" (passo 3).
- **"Perfil não encontrado"** → o `schema.sql` não foi executado.
- **Imagem não envia** → confira se o bucket `imagens` existe em *Storage* (o script cria) e se a imagem tem até 5 MB.
- **Histórico não atualiza sozinho** → em *Database → Publications → supabase_realtime*, confira se `rolagens` e `fichas` estão marcadas.
