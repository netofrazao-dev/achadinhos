# 🔥 Achadinhos Pro

> Site profissional de achadinhos com painel admin, Supabase e dark mode.

---

## 🚀 Deploy Rápido

### Netlify (recomendado)
1. Crie uma conta em [netlify.com](https://netlify.com)
2. Arraste a pasta do projeto para o painel
3. Pronto! URL gerada automaticamente

### Vercel
1. Instale: `npm i -g vercel`
2. Na pasta do projeto: `vercel`
3. Siga o assistente

---

## 🗄️ Configurar Supabase (persistência real)

1. Crie um projeto em [supabase.com](https://supabase.com)
2. Copie a **URL** e a **Chave Anon**
3. Abra `js/api.js` e substitua:
   ```js
   const SUPABASE_URL = 'https://SEU_PROJETO.supabase.co';
   const SUPABASE_KEY = 'SUA_CHAVE_ANON_AQUI';
   ```
4. Execute o SQL de `docs/schema.sql` no **SQL Editor** do Supabase
5. Em **Authentication > Settings**, crie um usuário admin

---

## 📂 Estrutura de Arquivos

```
achadinhos/
├── index.html          ← Página principal
├── vercel.json         ← Config Vercel
├── netlify.toml        ← Config Netlify
├── css/
│   ├── style.css       ← Estilos principais
│   └── admin.css       ← Estilos do admin
├── js/
│   ├── api.js          ← Supabase + Mock data
│   ├── app.js          ← Lógica principal
│   └── admin.js        ← Lógica do painel admin
└── admin/
    └── index.html      ← Painel administrativo
```

---

## ✨ Funcionalidades

- ✅ Listagem de produtos com grid responsivo
- ✅ Busca e filtros em tempo real
- ✅ Ordenação dinâmica (desconto, preço, data, popularidade)
- ✅ Favoritos salvos no localStorage
- ✅ Dark mode persistente
- ✅ Compartilhamento (WhatsApp, Telegram, Twitter, copiar link)
- ✅ Painel admin com autenticação
- ✅ CRUD completo de produtos
- ✅ Destaque, expiração e tags de produtos
- ✅ Skeleton loading
- ✅ Notificações toast
- ✅ Auto-refresh a cada 5 minutos
- ✅ Responsivo (mobile-first)
- ✅ Lazy loading de imagens
- ✅ SEO básico com meta tags
- ✅ Modo demo sem Supabase configurado

---

## 🔐 Acesso Admin

- URL: `/admin`
- **Modo demo**: qualquer email + senha com 4+ caracteres
- **Produção**: configure usuário no Supabase Auth

---

## 🎨 Design

- **Fontes**: Syne (display) + Plus Jakarta Sans (corpo)
- **Cores**: Laranja/vermelho (#ff4d00) + neutros escuros
- **Estilo**: Marketplace moderno inspirado em Shopee/ML

---

## 📝 Licença

MIT — Use livremente para projetos pessoais e comerciais.
