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

## Como funciona

| Recurso | Onde fica |
|---|---|
| Contas | Supabase Auth (usuário vira `usuario@oblivio-rpg.app` por dentro) |
| Perfis e papel (jogador/mestre) | tabela `perfis` |
| Ficha + Sobre a Persona | tabela `fichas` (uma por jogador, salva sozinha) |
| Sessões | tabela `sessoes` (só a mestre vê) |
| Ameaças | tabela `ameacas` (só a mestre vê) |
| Histórico de dados | tabela `rolagens` (tempo real; secretas só a mestre vê) |
| Retratos | Storage, bucket público `imagens` |

**Quem vê o quê:** cada jogador só lê e edita a própria ficha. A mestre lê todas as fichas, além das sessões e ameaças. O histórico de dados é compartilhado com a mesa toda.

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
js/mestre.js        jogadores, sessões e ameaças
js/app.js           login, menu e navegação
supabase/schema.sql banco de dados e regras de segurança
```

## Problemas comuns

- **"Falta conectar o Supabase"** → o `js/config.js` não foi preenchido.
- **"Conta não confirmada"** → desligue "Confirm email" (passo 3).
- **"Perfil não encontrado"** → o `schema.sql` não foi executado.
- **Imagem não envia** → confira se o bucket `imagens` existe em *Storage* (o script cria) e se a imagem tem até 5 MB.
- **Histórico não atualiza sozinho** → em *Database → Publications → supabase_realtime*, confira se `rolagens` e `fichas` estão marcadas.
