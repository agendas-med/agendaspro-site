import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPixPayment } from './usePixPayment.js'
import { ApiError } from '../services/apiError.js'

const T0 = Date.parse('2030-01-01T12:00:00Z')
const view = (status, extra = {}) => ({ booking: { status, ...extra } })
const payment = (expiresAtMs) => ({ amount_cents: 1000, pix_copy_paste: 'pix-copia-e-cola', pix_qr_base64: 'qr', expires_at: new Date(expiresAtMs).toISOString() })

describe('createPixPayment', () => {
  let events
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(T0)
    events = []
  })
  afterEach(() => vi.useRealTimers())

  const make = (fetchStatus, expiresAtMs) =>
    createPixPayment({
      payment: payment(expiresAtMs),
      token: 'token-teste',
      fetchStatus,
      onEvent: (name, arg) => events.push([name, arg]),
    })

  it('zero do relógio local com o servidor ainda pendente nunca declara expiração', async () => {
    const fetchStatus = vi.fn(async () => view('pending_payment'))
    const pix = make(fetchStatus, T0 + 2000)
    pix.start()
    await vi.advanceTimersByTimeAsync(2000) // zerou: consulta imediata
    expect(pix.phase.value).toBe('verifying')
    await vi.advanceTimersByTimeAsync(120_000)
    expect(fetchStatus.mock.calls.length).toBeGreaterThanOrEqual(4)
    expect(pix.phase.value).toBe('verifying')
    expect(events.some(([name]) => name === 'expired')).toBe(false)
    pix.dispose()
  })

  it('prazo já vencido ao iniciar consulta o servidor na hora', async () => {
    const fetchStatus = vi.fn(async () => view('pending_payment'))
    const pix = make(fetchStatus, T0 - 60_000)
    pix.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchStatus).toHaveBeenCalledTimes(1)
    expect(pix.phase.value).toBe('verifying')
    expect(events).toEqual([])
    pix.dispose()
  })

  it('só expira quando o servidor diz (cancelled/payment_expired)', async () => {
    const fetchStatus = vi
      .fn()
      .mockResolvedValueOnce(view('pending_payment'))
      .mockResolvedValue(view('cancelled', { cancellation_reason: 'payment_expired' }))
    const pix = make(fetchStatus, T0 + 2000)
    pix.start()
    await vi.advanceTimersByTimeAsync(2000)
    expect(pix.phase.value).toBe('verifying')
    await vi.advanceTimersByTimeAsync(6000)
    expect(pix.phase.value).toBe('expired')
    expect(pix.expiredReason.value).toBe('payment_expired')
    expect(events).toEqual([['expired', 'payment_expired']])
  })

  it('pago confirmado pelo servidor emite confirmed e para de consultar', async () => {
    const fetchStatus = vi.fn(async () => view('confirmed'))
    const pix = make(fetchStatus, T0 + 600_000)
    pix.start()
    await vi.advanceTimersByTimeAsync(5000)
    expect(events).toEqual([['confirmed', { status: 'confirmed' }]])
    await vi.advanceTimersByTimeAsync(120_000)
    expect(fetchStatus).toHaveBeenCalledTimes(1)
  })

  it('404 no polling vira saída (unavailable) e não consulta mais', async () => {
    const fetchStatus = vi.fn().mockRejectedValue(new ApiError(404, 'not_found'))
    const pix = make(fetchStatus, T0 + 600_000)
    pix.start()
    await vi.advanceTimersByTimeAsync(5000)
    expect(pix.phase.value).toBe('unavailable')
    expect(events).toEqual([['unavailable', undefined]])
    await vi.advanceTimersByTimeAsync(120_000)
    expect(fetchStatus).toHaveBeenCalledTimes(1)
  })

  it('410 no botão "Já paguei" também vira saída; erro comum só mostra aviso', async () => {
    const fetchStatus = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(503, 'service_unavailable'))
      .mockRejectedValueOnce(new ApiError(410, 'token_expired'))
    const pix = make(fetchStatus, T0 + 600_000)
    pix.start()
    await pix.checkManual()
    expect(pix.phase.value).toBe('pending')
    expect(pix.checkError.value).toMatch(/Não foi possível consultar/)
    await pix.checkManual()
    expect(pix.phase.value).toBe('unavailable')
    expect(pix.checking.value).toBe(false)
    expect(events).toEqual([['unavailable', undefined]])
    pix.dispose()
  })

  it('erro de rede continua tentando e não encerra a tela', async () => {
    const fetchStatus = vi.fn().mockRejectedValue(new ApiError(0, 'network_error'))
    const pix = make(fetchStatus, T0 + 600_000)
    pix.start()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(fetchStatus.mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(pix.phase.value).toBe('pending')
    expect(events).toEqual([])
    pix.dispose()
  })
})
