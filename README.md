# Zestyco
1. Install Node.js 20+.
2. Copy `.env.example` to `.env.local`; fill in AI_API_KEY, AI_BASE_URL, AI_MODELS (comma-separated). Any OpenAI-compatible provider works.
3. `npm install`, then `npm run dev`, then open http://localhost:3000

Deploy: import into Vercel and add the same three variables.

Chats are stored in the visitor's browser. There is no login, so anyone with your public URL uses your API credits. Set a spending limit with your provider.
