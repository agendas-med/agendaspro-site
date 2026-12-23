import { describe, it, expect } from 'vitest'
import { createAvailability } from './useAvailability.js'
import { ApiError } from '../services/apiError.js'

// Cada chamada fica pendente até o teste resolver/rejeitar: simula respostas fora de ordem.
function deferredFetch() {
  const calls = []
  const fetchDays = (from, to) => new Promise((resolve, reject) => calls.push({ from, to, resolve, reject }))
  return { fetchDays, calls }
}
const day = (date) => ({ date, slots: [{ start: '10:00', professional_id: 1 }] })
const dates = (av) => av.days.value.map((d) => d.date)

describe('createAvailability (respostas fora de ordem)', () => {
  it('resposta de serviço antigo que chega depois não sobrescreve a escolha atual', async () => {
    const { fetchDays, calls } = deferredFetch()
    const av = createAvailability({ fetchDays, today: () => '2030-01-01' })
    const first = av.load(true) // serviço A
    av.clear() // usuário trocou de serviço
    const second = av.load(true) // serviço B
    calls[1].resolve({ days: [day('2030-01-05')] }) // B chega primeiro
    expect(await second).toBe(true)
    calls[0].resolve({ days: [day('2030-01-02')] }) // A chega depois
    expect(await first).toBe(false)
    expect(dates(av)).toEqual(['2030-01-05'])
    expect(av.state.value).toBe('idle')
    expect(av.error.value).toBe('')
  })

  it('erro de busca antiga não altera o estado da busca atual', async () => {
    const { fetchDays, calls } = deferredFetch()
    const av = createAvailability({ fetchDays, today: () => '2030-01-01' })
    const first = av.load(true)
    av.clear()
    const second = av.load(true)
    calls[1].resolve({ days: [day('2030-01-05')] })
    await second
    calls[0].reject(new ApiError(0, 'network_error'))
    expect(await first).toBe(false)
    expect(av.state.value).toBe('idle')
    expect(av.error.value).toBe('')
    expect(dates(av)).toEqual(['2030-01-05'])
  })

  it('clear() com busca pendente descarta a resposta', async () => {
    const { fetchDays, calls } = deferredFetch()
    const av = createAvailability({ fetchDays, today: () => '2030-01-01' })
    const p = av.load(true)
    av.clear()
    calls[0].resolve({ days: [day('2030-01-02')] })
    expect(await p).toBe(false)
    expect(av.days.value).toEqual([])
    expect(av.state.value).toBe('idle')
  })
})

describe('createAvailability (mais datas com erro)', () => {
  it('erro ao carregar mais datas mantém as já carregadas, expõe o erro e a nova tentativa segue a janela certa', async () => {
    const { fetchDays, calls } = deferredFetch()
    const av = createAvailability({ fetchDays, today: () => '2030-01-01' })
    const p1 = av.load(true)
    calls[0].resolve({ days: [day('2030-01-02')] })
    await p1
    expect(av.windows.value).toBe(1)

    const p2 = av.load(false)
    calls[1].reject(new ApiError(0, 'network_error'))
    expect(await p2).toBe(false)
    expect(dates(av)).toEqual(['2030-01-02'])
    expect(av.state.value).toBe('error')
    expect(av.error.value).toMatch(/conexão/i)

    const p3 = av.load(false)
    expect(calls[2].from).toBe('2030-01-15') // a janela anterior (até 14/01) não avançou com a falha
    calls[2].resolve({ days: [day('2030-01-16')] })
    expect(await p3).toBe(true)
    expect(dates(av)).toEqual(['2030-01-02', '2030-01-16'])
    expect(av.state.value).toBe('idle')
    expect(av.error.value).toBe('')
  })
})
