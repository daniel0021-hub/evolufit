# Evolufit

App de treino: monte treinos com exercícios, séries e repetições.

- **Front-end:** React + Vite
- **Login:** Supabase Auth (e-mail e senha, Google; Apple em breve)
- **Hospedagem:** Netlify — https://evolufit-treinos.netlify.app

## Rodar localmente

```bash
cp .env.example .env.local   # preencha com as chaves do Supabase
npm install
npm run dev
```

## Variáveis de ambiente (também na Netlify)

| Nome | O que é |
|---|---|
| `VITE_SUPABASE_URL` | Project URL do Supabase |
| `VITE_SUPABASE_ANON_KEY` | anon public key do Supabase (pode ficar no navegador) |
| `VITE_APPLE_ENABLED` | `true` quando o login com Apple estiver configurado |

Nunca coloque a chave `service_role` do Supabase no front-end.
