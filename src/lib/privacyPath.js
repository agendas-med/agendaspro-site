// Mascaramento de URLs da rota de gestão do agendamento (/agendamento/:token). O token é um segredo na URL:
// nada que vá para analytics, Referer ou mensagens pode carregá-lo. Funções puras (sem efeitos colaterais).

const MANAGE_RE = /^\/agendamento\/[^/?#]+/i
const MASKED = '/agendamento/:token'
const BASE = 'https://placeholder.invalid'

/** true se o caminho (ou a URL) for da rota com token. */
export function isManagePath(pathOrUrl) {
  let p = String(pathOrUrl ?? '')
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(p)) {
    try {
      p = new URL(p).pathname
    } catch {
      return false
    }
  }
  return MANAGE_RE.test(p)
}

/** Caminho seguro para envio: na rota de gestão troca o token por `:token` e descarta query e hash. */
export function sanitizePath(path) {
  const s = String(path ?? '')
  const m = /^\/agendamento\/[^/?#]+([^?#]*)/i.exec(s)
  if (!m) return s
  const rest = m[1].replace(/\/+$/, '')
  return `${MASKED}${rest}`
}

/** URL segura para envio (page_location, referrer, WhatsApp). Fora da rota de gestão devolve a entrada sem mudar. */
export function sanitizeUrl(href) {
  const s = String(href ?? '')
  if (!s) return s
  let u
  try {
    u = new URL(s, BASE)
  } catch {
    return sanitizePath(s)
  }
  if (!isManagePath(u.pathname)) return s
  const masked = `${u.origin}${sanitizePath(u.pathname)}`
  return u.origin === BASE ? masked.slice(BASE.length) : masked
}
