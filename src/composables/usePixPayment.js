// Estado do pagamento do sinal por Pix (usado pelo PixPanel). Sem DOM: testável em node.
// Regra: o relógio do aparelho nunca declara expiração. Ao zerar, consulta o servidor; só o servidor encerra
// como expirado (cancelled/payment_expired). 404/410 são finais: a tela oferece saída (voltar a agendar).
import { ref, computed } from 'vue'
import { publicApi } from '../services/publicApi.js'
import { createStatusPoller, interpretPixStatus, isTerminalError, STEADY_POLL_MS } from '../lib/pixPolling.js'
import { createCountdown } from '../lib/countdown.js'

/**
 * @param {{
 *   payment: object, token: string, steadyMs?: number,
 *   fetchStatus?: (token:string)=>Promise<any>,
 *   onEvent?: (name:'confirmed'|'expired'|'cancelled'|'unavailable', arg?:any)=>void
 * }} o
 */
export function createPixPayment({
  payment,
  token,
  steadyMs = STEADY_POLL_MS,
  fetchStatus = (t) => publicApi.getBooking(t),
  onEvent = () => {},
}) {
  const live = ref({ ...payment }) // atualizado pelo polling (o Pix pode chegar depois da criação)
  const remaining = ref(null) // segundos; null = sem prazo informado
  const phase = ref('pending') // pending | verifying | expired | cancelled | unavailable
  const expiredReason = ref('payment_expired')
  const checking = ref(false)
  const checkError = ref('')
  const hasPix = computed(() => Boolean(live.value.pix_copy_paste))
  let countdown = null
  let poller = null
  let lastExpiresAt = null

  function stopAll() {
    poller?.stop()
    countdown?.stop()
  }

  function setupCountdown() {
    const at = live.value.expires_at
    if (at === lastExpiresAt && countdown) return
    lastExpiresAt = at
    countdown?.stop()
    countdown = createCountdown(at, {
      onTick: (r) => (remaining.value = r),
      onZero: () => {
        // Zero local não é prova: consulta o servidor e segue em 'verifying' até ele responder.
        if (phase.value === 'pending') {
          phase.value = 'verifying'
          poller?.checkNow()
        }
      },
    })
    countdown.start()
  }

  function finish(kind, reason) {
    stopAll()
    if (kind === 'expired') {
      expiredReason.value = reason || 'payment_expired'
      phase.value = 'expired'
      onEvent('expired', expiredReason.value)
    } else {
      phase.value = 'cancelled'
      onEvent('cancelled', reason)
    }
  }

  // 404/410 durante a consulta: não há mais como acompanhar; a tela mostra a saída.
  function lost() {
    stopAll()
    phase.value = 'unavailable'
    onEvent('unavailable')
  }

  // Retorna true para encerrar o polling.
  function onResult(view, manual = false) {
    const s = interpretPixStatus(view)
    if (s.kind === 'confirmed') {
      stopAll()
      onEvent('confirmed', s.booking)
      return true
    }
    if (s.kind === 'expired') {
      finish('expired', s.reason)
      return true
    }
    if (s.kind === 'cancelled') {
      finish('cancelled', s.reason)
      return true
    }
    if (s.kind === 'pending') {
      if (s.payment) {
        live.value = { ...live.value, ...s.payment }
        setupCountdown()
      }
      if (manual) checkError.value = 'Ainda não identificamos o pagamento. Pode levar alguns segundos após pagar.'
    }
    return false
  }

  function start() {
    poller = createStatusPoller({
      fetchStatus: () => fetchStatus(token),
      onResult: (v) => onResult(v),
      onError: (e, { terminal }) => {
        if (terminal) lost()
      },
      steadyMs,
    })
    setupCountdown()
    // Pix ainda não gerado (corrida documentada no core) ou prazo já vencido no relógio: consulta já.
    poller.start({ immediate: !hasPix.value || phase.value === 'verifying' })
  }

  async function checkManual() {
    if (checking.value || !poller) return
    checking.value = true
    checkError.value = ''
    try {
      const view = await fetchStatus(token)
      if (onResult(view, true) === true) return
    } catch (e) {
      if (isTerminalError(e)) return lost()
      checkError.value = 'Não foi possível consultar agora. Tente de novo em instantes.'
    } finally {
      checking.value = false
    }
  }

  function dispose() {
    stopAll()
  }

  return { live, hasPix, remaining, phase, expiredReason, checking, checkError, start, checkManual, dispose }
}
