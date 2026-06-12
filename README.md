# Controle de Propostas

PWA (aplicativo web instalável) para acompanhar **propostas enviadas a clientes potenciais** — um
mini-CRM de funil de vendas. Os dados ficam na nuvem (**Supabase / Postgres**), então **sincronizam
entre dispositivos** (PC e celular usam a mesma conta) e sobrevivem à limpeza de cookies/histórico do
navegador.

- **Hospedagem:** GitHub Pages (site estático, sem servidor próprio).
- **Backend:** Supabase (banco Postgres + autenticação + segurança por linha/RLS).
- **Acesso:** login por e-mail e senha; cada usuário só vê os próprios dados.
- **Backup:** exportar/importar `.json` e exportar `.csv`.

## Telas
- **Propostas** — lista filtrável por status + busca, ou **quadro Kanban** (botão alterna entre os dois).
- **Follow-ups** — próximos contatos agrupados em Atrasados / Hoje / 7 dias / Depois.
- **Relatórios** — funil por status, MRR ativo, taxa de conversão e exportação CSV.
- **Dados** — conta/sair, backup `.json`, importação e zona de risco.

---

## 1. Configurar o Supabase (uma vez)

1. Crie uma conta grátis em <https://supabase.com> e um **novo projeto** (escolha a região mais
   próxima, ex.: *South America (São Paulo)*). Guarde a senha do banco.
2. No projeto, abra **SQL Editor** → **New query**, cole todo o conteúdo de
   [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**. Isso cria a tabela `propostas`,
   os índices, a segurança por linha (RLS) e o gatilho de data de atualização.
3. Vá em **Project Settings → API** e copie:
   - **Project URL** (ex.: `https://xxxx.supabase.co`)
   - **anon public** key
4. Edite [`js/config.js`](js/config.js) e cole os dois valores:
   ```js
   window.APP_CONFIG = {
     SUPABASE_URL: 'https://xxxx.supabase.co',
     SUPABASE_ANON_KEY: 'eyJ...sua-anon-key...',
   };
   ```
   > A chave **anon** é pública por design — pode ficar no repositório. A proteção dos dados vem do
   > login + RLS, não do sigilo da chave.

### (Recomendado) Restringir cadastros
Depois de criar **sua** conta (passo 3 da seção de uso), vá em **Authentication → Sign In / Providers**
(ou *Settings*) e **desative novos cadastros** (“Allow new users to sign up”), para que ninguém mais
crie conta no seu projeto.

### Confirmação de e-mail
Por padrão o Supabase pede confirmação de e-mail no cadastro. Para uso pessoal, você pode desativar em
**Authentication → Sign In / Providers → Email → Confirm email = off** (login imediato após cadastrar).

---

## 2. Rodar localmente (para testar)

Requer Node.js instalado.

```bash
node serve.js
# abre em http://localhost:8080
```

---

## 3. Publicar no GitHub Pages

```bash
git init
git add .
git commit -m "App de controle de propostas (PWA + Supabase)"
git branch -M main
git remote add origin https://github.com/tmaeda-shinrai/propostas.git
git push -u origin main
```

No GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch →
Branch: `main` / `/ (root)` → Save**.

Em ~1 minuto o app estará em:
<https://tmaeda-shinrai.github.io/propostas/>

O arquivo `.nojekyll` evita o processamento Jekyll (que quebraria pastas iniciadas por `_`).

---

## 4. Usar

1. Abra o app, clique em **Criar conta**, informe e-mail e senha (mín. 6 caracteres).
2. (Se a confirmação de e-mail estiver ligada) confirme pelo link enviado e faça login.
3. Toque em **+ Nova** para cadastrar uma proposta.
4. No celular, “Adicionar à tela inicial” para instalar como app.
5. Em outro dispositivo, basta logar com a **mesma conta** — os dados aparecem.

### Trocar de dispositivo / backup
Mesmo com a nuvem, dá para baixar um backup em **Dados → Exportar backup (.json)** e restaurar com
**Importar**. O **Exportar CSV** (aba Relatórios) gera uma planilha com as propostas do filtro atual.

---

## Estrutura

```
index.html              # login + 4 abas
js/config.js            # credenciais do Supabase (você preenche)
js/supabaseClient.js    # cria o cliente Supabase
js/auth.js              # login / cadastro / sessão
js/api.js               # CRUD da tabela propostas
js/app.js               # interface (lista, Kanban, follow-ups, relatórios, dados)
css/styles.css          # estilos
vendor/supabase.js      # biblioteca @supabase/supabase-js (v2, build UMD)
service-worker.js       # cache offline do app (não cacheia o Supabase)
manifest.webmanifest    # PWA
supabase/schema.sql     # script para criar tabela + RLS no Supabase
serve.js                # servidor estático local (teste)
```

## Observações
- **Online-first:** o app precisa de internet para ler/gravar os dados. O shell abre offline, mas as
  operações de dados exigem conexão.
- **Plano grátis do Supabase:** o projeto pode “pausar” após ~1 semana sem nenhum acesso; reative com
  1 clique no painel do Supabase.
