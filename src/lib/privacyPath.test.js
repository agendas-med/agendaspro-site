import { describe, it, expect } from 'vitest'
import { isManagePath, sanitizePath, sanitizeUrl } from './privacyPath.js'

// Token de EXEMPLO (fictício), só para o teste de regressão.
const TOKEN = 'tok_exemplo_9f8e7d6c5b4a3210'

describe('sanitizePath (rota /agendamento/:token)', () => {
  it('mascara o token e nunca o devolve', () => {
    expect(sanitizePath(`/agendamento/${TOKEN}`)).toBe('/agendamento/:token')
    expect(sanitizePath(`/agendamento/${TOKEN}`)).not.toContain(TOKEN)
  })
  it('descarta query, hash e barra final', () => {
    expect(sanitizePath(`/agendamento/${TOKEN}/?utm_source=x#topo`)).toBe('/agendamento/:token')
    expect(sanitizePath(`/agendamento/${TOKEN}?token=${TOKEN}`)).toBe('/agendamento/:token')
  })
  it('é independente de maiúsculas no prefixo', () => {
    expect(sanitizePath(`/AGENDAMENTO/${TOKEN}`)).toBe('/agendamento/:token')
  })
  it('não altera as demais rotas', () => {
    expect(sanitizePath('/b/clinica-exemplo')).toBe('/b/clinica-exemplo')
    expect(sanitizePath('/precos')).toBe('/precos')
    expect(sanitizePath('/')).toBe('/')
    expect(sanitizePath(undefined)).toBe('')
  })
})

describe('sanitizeUrl', () => {
  it('mascara URL absoluta com token e remove query e hash', () => {
    expect(sanitizeUrl(`https://agendaspro.com.br/agendamento/${TOKEN}?x=1#y`)).toBe('https://agendaspro.com.br/agendamento/:token')
  })
  it('mascara caminho relativo (como o referrer interno)', () => {
    expect(sanitizeUrl(`/agendamento/${TOKEN}`)).toBe('/agendamento/:token')
  })
  it('preserva URLs de outras rotas, inclusive UTMs', () => {
    expect(sanitizeUrl('https://agendaspro.com.br/b/clinica?utm_source=ig')).toBe('https://agendaspro.com.br/b/clinica?utm_source=ig')
    expect(sanitizeUrl('')).toBe('')
  })
})

describe('isManagePath', () => {
  it('reconhece a rota com token, por caminho ou URL', () => {
    expect(isManagePath(`/agendamento/${TOKEN}`)).toBe(true)
    expect(isManagePath(`https://agendaspro.com.br/agendamento/${TOKEN}`)).toBe(true)
    expect(isManagePath('/b/clinica')).toBe(false)
    expect(isManagePath('/agendamento/')).toBe(false)
  })
})
