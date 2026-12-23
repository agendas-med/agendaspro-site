// Regressão: "Tentar de novo" no chat só para erros que podem dar certo depois (rede, 5xx, 429, instabilidade).
import { describe, it, expect, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { chatErrorInfo } from './chatErrors.js'
import { createChatController } from './chatController.js'
import { chatLinkPolicy } from './chatLinks.js'
import { memoryStorage } from './chatStorage.js'
import { ApiError } from '../services/apiError.js'
import ChatMessage from '../components/chat/ChatMessage.vue'

const T0 = 1_800_000_000_000
const session = () => ({
  session_token: 'cs1.abc.1.sig',
  expires_at: new Date(T0 + 30 * 60_000).toISOString(),
  limits: { max_messages: 20, max_tokens: 8000, max_chars: 500 },
  audience: 'business',
  company: null,
})
const reply = () => ({ reply: 'Olá!', suggestions: [], actions: [], proactive_hint: null, source: 'faq', remaining: { messages: 19, tokens: 7000 } })
const err = (status, code, o) => new ApiError(status, code, 'm', o)

describe('chatErrorInfo: retryable', () => {
  it('rede, 5xx, 429 e 503 podem dar certo depois', () => {
    expect(chatErrorInfo(err(0, 'network_error')).retryable).toBe(true)
    expect(chatErrorInfo(err(500, 'internal_error')).retryable).toBe(true)
    expect(chatErrorInfo(err(429, 'rate_limited', { retryAfter: 5 })).retryable).toBe(true)
    expect(chatErrorInfo(err(503, 'service_unavailable')).retryable).toBe(true)
  })
  it('validação, mensagem longa, sessão perdida e erro desconhecido 4xx não ganham nova tentativa', () => {
    expect(chatErrorInfo(err(400, 'validation_error')).retryable).toBe(false)
    expect(chatErrorInfo(err(413, 'payload_too_large')).retryable).toBe(false)
    expect(chatErrorInfo(err(401, 'invalid_session')).retryable).toBe(false)
    expect(chatErrorInfo(err(418, 'sem_tratamento')).retryable).toBe(false)
  })
})

describe('controller: retry só em mensagem retryable', () => {
  async function failWith(error) {
    let n = 0
    const api = {
      createSession: vi.fn().mockResolvedValue(session()),
      sendMessage: vi.fn().mockRejectedValueOnce(error).mockResolvedValue(reply()),
      closeSession: vi.fn().mockResolvedValue({ ok: true }),
    }
    const c = createChatController({ api, storage: memoryStorage(), slug: null, now: () => T0, sleep: async () => {}, newId: () => `id-${++n}`, minIntervalMs: 0 })
    c.chooseAudience('business')
    await c.start('tk')
    c.send('oi')
    await vi.waitFor(() => expect(c.state.busy).toBe(false))
    return { c, s: c.state, sendMessage: api.sendMessage }
  }

  it('erro 500 marca retryable e permite retry', async () => {
    const { c, s, sendMessage } = await failWith(err(500, 'internal_error'))
    const failed = s.messages.find((m) => m.status === 'failed')
    expect(failed.retryable).toBe(true)
    expect(c.retry(failed.id)).toBe(true)
    await vi.waitFor(() => expect(s.busy).toBe(false))
    expect(sendMessage).toHaveBeenCalledTimes(2)
  })

  it('erro 400 não é retryable e retry é recusado (só descartar)', async () => {
    const { c, s, sendMessage } = await failWith(err(400, 'validation_error'))
    const failed = s.messages.find((m) => m.status === 'failed')
    expect(failed.retryable).toBe(false)
    expect(c.retry(failed.id)).toBe(false)
    expect(sendMessage).toHaveBeenCalledTimes(1)
    c.discard(failed.id)
    expect(s.messages.some((m) => m.id === failed.id)).toBe(false)
  })
})

describe('ChatMessage: botão "Tentar de novo"', () => {
  const html = (retryable) =>
    renderToString(
      createSSRApp(ChatMessage, {
        message: { id: 'm1', role: 'user', text: 'oi', status: 'failed', error: 'Falhou.', retryable },
        policy: chatLinkPolicy(),
      }),
    )

  it('aparece para erro retryable', async () => {
    const out = await html(true)
    expect(out).toContain('Tentar de novo')
    expect(out).toContain('Descartar')
  })
  it('não aparece para erro não retryable', async () => {
    const out = await html(false)
    expect(out).not.toContain('Tentar de novo')
    expect(out).toContain('Descartar')
  })
})
