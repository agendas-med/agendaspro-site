// Site em modo demonstração: fala com a API local de `npm run demo` (agendaspro-core), sem Turnstile real.
// Só funciona como servidor de desenvolvimento; o build de produção continua barrando o bypass.
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

Object.assign(process.env, {
  VITE_API_BASE: 'http://localhost:3001',
  VITE_APP_URL: 'http://localhost:8080',
  VITE_SITE_URL: 'http://localhost:5174',
  VITE_DEMO_SLUG: 'studio-aurora',
  VITE_TURNSTILE_SITE_KEY: '',
  VITE_TURNSTILE_DEV_BYPASS: 'true',
  VITE_USE_MOCK: 'false',
  VITE_CHAT_ENABLED: 'true',
})

const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { port: 5174, strictPort: true },
})
await server.listen()
server.printUrls()
