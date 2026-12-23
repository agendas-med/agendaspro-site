// Busca de disponibilidade em janelas de 14 dias (página de agendamento e remarcação). Sem DOM: testável em node.
// Cada busca recebe uma geração. load() e clear() incrementam a geração: resposta, erro ou fim de busca de geração
// antiga é descartado e não altera o estado (troca de serviço/profissional no meio de uma busca não repovoa a lista).
import { ref } from 'vue'
import { addDays } from '../lib/datetime.js'
import { friendlyError } from '../services/apiError.js'

/**
 * @param {{ fetchDays:(from:string, to:string)=>Promise<{days:Array}>, today:()=>string }} o
 *   fetchDays deve capturar a escolha atual (serviço, profissional) no momento da chamada.
 */
export function createAvailability({ fetchDays, today }) {
  const days = ref([]) // [{date, slots:[{start, professional_id}]}] apenas dias com horários
  const state = ref('idle') // idle | loading | error
  const error = ref('') // mensagem da última falha aplicada
  const windows = ref(0) // janelas de 14 dias aplicadas
  let lastTo = '' // só avança em sucesso: a nova tentativa retoma a janela certa
  let gen = 0

  // Aplica uma janela se a geração ainda for a atual. Retorna false quando a resposta foi descartada.
  async function fetchWindow(reset, myGen) {
    const from = reset ? today() : addDays(lastTo, 1)
    const to = addDays(from, 13)
    const r = await fetchDays(from, to)
    if (myGen !== gen) return false
    lastTo = to
    windows.value = reset ? 1 : windows.value + 1
    const withSlots = (r.days || []).filter((d) => d.slots?.length)
    days.value = reset ? withSlots : [...days.value, ...withSlots]
    return true
  }

  // reset: recomeça de hoje (esvazia a lista antes). Não reset: carrega a janela seguinte.
  // Retorna true somente se o resultado foi aplicado (quem chama ajusta a data selecionada).
  async function load(reset = true) {
    const myGen = ++gen
    if (reset) {
      days.value = []
      windows.value = 0
    }
    state.value = 'loading'
    error.value = ''
    try {
      let ok = await fetchWindow(reset, myGen)
      let guard = 0
      // sem horários na primeira janela: procura nas duas seguintes
      while (ok && !days.value.length && windows.value < 3 && guard++ < 2) ok = await fetchWindow(false, myGen)
      if (myGen !== gen) return false
      state.value = 'idle'
      return ok
    } catch (e) {
      if (myGen !== gen) return false
      error.value = friendlyError(e)
      state.value = 'error'
      return false
    }
  }

  // Invalida a busca em curso e zera o estado (troca de serviço ou profissional).
  function clear() {
    gen += 1
    days.value = []
    windows.value = 0
    lastTo = ''
    state.value = 'idle'
    error.value = ''
  }

  return { days, state, error, windows, load, clear }
}
