# 🖼️ Image Background Remover

AI-powered background removal tool built with Cloudflare Workers and Remove.bg API.

## 🌐 Live Demo

https://bg-remover.1226626206cc.workers.dev

## ✨ Features

- Upload images via drag & drop
- AI-powered background removal
- Download result as PNG
- Mobile responsive

## 🚀 Deploy to Cloudflare Workers

```bash
# Install dependencies
npm install

# Set your Remove.bg API key
echo "YOUR_API_KEY" | npx wrangler secret put REMOVE_BG_API_KEY

# Deploy
npx wrangler deploy
```

## 📝 License

MIT
