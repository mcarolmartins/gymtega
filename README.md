# gymtega

PWA do campeonato de treinos da galera. React + Vite no site, Supabase para login, dados e fotos.

## Rodar no computador

```
npm install
npm run dev
```

Sem o arquivo `.env`, o app abre em **modo demonstração** (dados só no navegador).

## 1. Supabase

1. Crie um projeto em https://supabase.com (região São Paulo).
2. Em **SQL Editor**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**.
3. Em **Authentication → Sign In / Providers → Email**, desligue **Confirm email**.
4. Copie a **Project URL** e a chave **publishable** (ou **anon**). Essas duas são públicas.
   Nunca use nem compartilhe a chave **secret** / **service_role**.
5. Copie `.env.example` para `.env` e preencha as duas.

## 2. Virar admin

Crie sua conta no app e depois rode no SQL Editor, trocando o e-mail:

```sql
update public.profiles set is_admin = true, approved_at = now()
where id = (select id from auth.users where email = 'SEU-EMAIL');
```

## Aprovação de participantes

Quem cria conta fica na tela "Quase lá!" até a admin aprovar. Até lá não vê a tabela, o feed,
as fotos nem os perfis do grupo, e não faz check-in nem vota.

1. No SQL Editor, rode `supabase/aprovacao.sql` (depois de `schema.sql` e `notificacoes.sql`).
   Quem já tinha conta continua dentro.
2. A admin aprova ou recusa em **Perfil → Novos participantes**. A tabela avisa quando tem alguém esperando.
   Recusar apaga a conta; a pessoa pode criar outra depois.

## 3. GitHub Pages

1. Crie um repositório **público** chamado `gymtega` e envie o conteúdo desta pasta para o branch `main`.
2. Em **Settings → Pages → Source**, escolha **GitHub Actions**.
3. Em **Settings → Secrets and variables → Actions → Variables**, crie
   `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
4. Em **Actions**, rode "Publicar no GitHub Pages". O endereço aparece ao final.

## 4. Instalar no celular

Instale **antes** de entrar na conta.

- iPhone: abra o link no Safari → Compartilhar → **Adicionar à Tela de Início**.
- Samsung: abra o link no Chrome → menu ⋮ → **Adicionar à tela inicial** / **Instalar app**.

## Testar antes do dia 11/12

A temporada 1 começa em 11/12/2026. Para testar antes:

```sql
update public.seasons set starts_on = current_date - 1 where number = 1;
```

Depois dos testes, para zerar (**apaga todos os check-ins e votos**):

```sql
delete from public.checkins;
update public.seasons set starts_on = '2026-12-11', closed_at = null where number = 1;
```

## Dia a dia

- **Alguém esqueceu a senha:** no SQL Editor, troque o e-mail e a senha provisória:
  ```sql
  update auth.users set encrypted_password = extensions.crypt('SENHA-PROVISORIA', extensions.gen_salt('bf'))
  where email = 'EMAIL-DA-PESSOA';
  ```
- **Fechar cadastros:** Authentication → Sign In / Providers → desligue **Allow new users to sign up**.
- O plano gratuito do Supabase pausa o projeto após cerca de uma semana sem uso; é só reativar no painel.

## Testes das regras

```
npm test
```

## Notificações

1. No SQL Editor, rode `supabase/notificacoes.sql`.
2. Em **Edge Functions**, crie a função `notify` com o conteúdo de `supabase/functions/notify/index.ts`.
3. Nas configurações da função, desligue **Verify JWT with legacy secret** (a função confere o login sozinha).
4. Em **Edge Functions → Secrets**, crie `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`.
   A chave pública também fica em `src/vapid.ts`; a privada nunca vai para o GitHub.

No iPhone, as notificações só funcionam com o app adicionado à tela de início.

## Motivational banner

For a local preview with synthetic images, leave the Supabase variables unset,
add `VITE_GYMTEGA_BANNER_PREVIEW=1` to the ignored `.env.local` file, and run
`npm run dev` at the default local address. Sign in to demo mode and open
Tabela. Leave the tab and return to see a new image and caption. The preview
is available only on the development server.

In an authorized Supabase test project, apply
`supabase/banner-motivacional.sql` after `supabase/aprovacao.sql`. The person
responsible for the artwork should confirm the UID of each approved account
and use administrative Storage access to upload WebP montages to the private
`motivation-banners` bucket. Use paths such as `<UID>/<opaque-name>.webp`,
with filenames made of letters, numbers, and hyphens. Keep the mappings and
source files outside the repository, `public/`, and `VITE_*` variables.
Storage limits listing and downloading to the approved account's own folder.
If an image is unavailable, Tabela opens without the banner.

Captions rotate per account in the browser each time Tabela opens. Verify
that two approved test accounts can list and download only their own files.
Confirm that pending accounts and anonymous sessions cannot read the bucket.
